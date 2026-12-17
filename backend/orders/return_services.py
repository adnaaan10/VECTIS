from decimal import Decimal, ROUND_HALF_UP
import logging

from django.db import IntegrityError, transaction
from django.db.models import Sum
from rest_framework.exceptions import NotFound, ValidationError

from common.services.cloudinary_service import delete_image, upload_image
from products.models import ProductVariant
from wallet.models import WalletTransaction

from .models import Order, OrderItem, ReturnRequest
from .services import _refund_cancelled_order_to_wallet

logger = logging.getLogger(__name__)


def validate_return_reason(reason):
    """Validate that a customer-provided return reason is a non-blank string."""
    if not isinstance(reason, str):
        raise ValidationError({
            "reason": "Return reason must be a valid string."
        })

    normalized_reason = reason.strip()
    if not normalized_reason:
        raise ValidationError({
            "reason": "Return reason is required."
        })

    return normalized_reason


def validate_return_eligibility(user, order_id, order_item_id, *, lock=False):
    """
    Validate customer return eligibility for an order item and return `(order, order_item)`.

    Each eligible return request covers the full remaining unreturned quantity of
    the order item (`order_item.quantity - order_item.returned_quantity`).

    Callers passing `lock=True` MUST invoke this function inside an active
    `transaction.atomic()` block so `select_for_update()` locks on `Order` and
    `OrderItem` are held through return creation.
    """
    if (
        user is None
        or not getattr(user, "is_authenticated", False)
        or getattr(user, "pk", None) is None
    ):
        raise ValidationError({
            "user": "A valid authenticated user is required."
        })

    order_queryset = (
        Order.objects.select_for_update() if lock else Order.objects
    )
    try:
        order = order_queryset.get(id=order_id, user=user)
    except (Order.DoesNotExist, ValueError, TypeError):
        raise ValidationError({
            "order": "Order not found."
        })

    if order.order_status != Order.OrderStatus.DELIVERED:
        raise ValidationError({
            "order": "Only delivered orders are eligible for return."
        })

    item_queryset = (
        OrderItem.objects.select_for_update() if lock else OrderItem.objects
    )
    try:
        order_item = item_queryset.get(id=order_item_id, order=order)
    except (OrderItem.DoesNotExist, ValueError, TypeError):
        raise ValidationError({
            "order_item": "Order item not found in this order."
        })

    if order_item.item_status != OrderItem.ItemStatus.ACTIVE:
        raise ValidationError({
            "order_item": "Cancelled items cannot be returned."
        })

    remaining_returnable_quantity = (
        order_item.quantity - order_item.returned_quantity
    )
    if remaining_returnable_quantity <= 0:
        raise ValidationError({
            "order_item": "This item has already been returned."
        })

    has_active_return = ReturnRequest.objects.filter(
        order_item=order_item,
        status__in=ReturnRequest.ACTIVE_STATUSES,
    ).exists()
    if has_active_return:
        raise ValidationError({
            "order_item": "An active return request already exists for this item."
        })

    return order, order_item


def _cleanup_uploaded_image(uploaded_image):
    """Best-effort cleanup for an uploaded return image after a failure."""
    if not uploaded_image:
        return

    public_id = uploaded_image.get("public_id")
    if not public_id:
        return

    try:
        delete_image(public_id)
    except Exception:
        logger.exception(
            "Failed to clean up uploaded return image: %s",
            public_id,
        )


def create_return_request(user, order_id, order_item_id, reason, image=None):
    """
    Validate eligibility, optionally upload a return image to Cloudinary,
    re-verify eligibility with row locks inside `transaction.atomic()`,
    and create a `ReturnRequest` with initial status `REQUESTED`.
    """
    normalized_reason = validate_return_reason(reason)

    # Pre-check eligibility without locks so invalid requests fail before uploading.
    validate_return_eligibility(
        user=user,
        order_id=order_id,
        order_item_id=order_item_id,
        lock=False,
    )

    uploaded_image = None
    if image is not None:
        uploaded_image = upload_image(
            image=image,
            folder="vectis/returns",
            transformation=[
                {
                    "width": 1200,
                    "height": 1200,
                    "crop": "limit",
                }
            ],
        )

    try:
        with transaction.atomic():
            order, order_item = validate_return_eligibility(
                user=user,
                order_id=order_id,
                order_item_id=order_item_id,
                lock=True,
            )

            return ReturnRequest.objects.create(
                order=order,
                order_item=order_item,
                reason=normalized_reason,
                image_public_id=(
                    uploaded_image["public_id"] if uploaded_image else None
                ),
                status=ReturnRequest.Status.REQUESTED,
            )
    except IntegrityError as exc:
        _cleanup_uploaded_image(uploaded_image)
        cause = exc.__cause__
        constraint_name = getattr(
            getattr(cause, "diag", None),
            "constraint_name",
            None,
        )
        if constraint_name == "unique_active_return_request_per_order_item":
            raise ValidationError({
                "order_item": "An active return request already exists for this item."
            })
        raise
    except Exception:
        _cleanup_uploaded_image(uploaded_image)
        raise


@transaction.atomic
def update_return_request_status(return_id, new_status):
    """
    Transition a REQUESTED ReturnRequest to APPROVED or REJECTED under a row lock.
    Does not process wallet refunds or restore product stock.
    """
    if new_status not in {
        ReturnRequest.Status.APPROVED,
        ReturnRequest.Status.REJECTED,
    }:
        raise ValidationError({
            "status": "Return request status can only be updated to APPROVED or REJECTED."
        })

    try:
        return_request = (
            ReturnRequest.objects
            .select_for_update()
            .get(id=return_id)
        )
    except ReturnRequest.DoesNotExist:
        raise NotFound({
            "return_request": "Return request not found."
        })

    if return_request.status == ReturnRequest.Status.APPROVED:
        raise ValidationError({
            "status": "This return request has already been approved."
        })

    if return_request.status == ReturnRequest.Status.REJECTED:
        raise ValidationError({
            "status": "This return request has already been rejected."
        })

    if return_request.status == ReturnRequest.Status.COMPLETED:
        raise ValidationError({
            "status": "Completed return requests cannot be updated."
        })

    if return_request.status != ReturnRequest.Status.REQUESTED:
        raise ValidationError({
            "status": "Only requested return requests can be reviewed."
        })

    return_request.status = new_status
    return_request.save(update_fields=["status", "updated_at"])

    return return_request


def _calculate_return_refund_amount(order, order_item, quantity_to_return):
    """
    Calculate the eligible net item refund after proportional coupon discount,
    excluding shipping charges and capped by remaining net item value.
    """
    if quantity_to_return <= 0:
        return Decimal("0.00")

    item_gross = order_item.unit_price * quantity_to_return
    if item_gross <= Decimal("0.00"):
        return Decimal("0.00")

    if order.discount_amount > Decimal("0.00") and order.subtotal > Decimal("0.00"):
        discount_share = (
            (item_gross * order.discount_amount) / order.subtotal
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        discount_share = min(discount_share, item_gross, order.discount_amount)
    else:
        discount_share = Decimal("0.00")

    net_item_amount = max(Decimal("0.00"), item_gross - discount_share)

    already_returned = (
        WalletTransaction.objects
        .filter(
            order=order,
            transaction_type=WalletTransaction.TransactionType.CREDIT,
            source=WalletTransaction.TransactionSource.RETURN_REFUND,
        )
        .aggregate(total=Sum("amount"))["total"]
        or Decimal("0.00")
    )
    remaining_items_net_cap = max(
        Decimal("0.00"),
        (order.subtotal - order.discount_amount) - already_returned,
    )

    return min(net_item_amount, remaining_items_net_cap)


@transaction.atomic
def complete_return_request(return_id):
    """
    Complete an APPROVED return request atomically:
    restore variant stock, update OrderItem.returned_quantity, issue any
    eligible wallet refund (RAZORPAY/WALLET only, mark_fully_refunded=False),
    and transition ReturnRequest.status to COMPLETED.
    """
    try:
        return_request = (
            ReturnRequest.objects
            .select_for_update()
            .get(id=return_id)
        )
    except ReturnRequest.DoesNotExist:
        raise NotFound({
            "return_request": "Return request not found."
        })

    if return_request.status == ReturnRequest.Status.COMPLETED:
        raise ValidationError({
            "status": "This return request has already been completed."
        })

    if return_request.status == ReturnRequest.Status.REQUESTED:
        raise ValidationError({
            "status": "Return request must be approved before completion."
        })

    if return_request.status == ReturnRequest.Status.REJECTED:
        raise ValidationError({
            "status": "Rejected return requests cannot be completed."
        })

    if return_request.status != ReturnRequest.Status.APPROVED:
        raise ValidationError({
            "status": "Only approved return requests can be completed."
        })

    order = (
        Order.objects
        .select_for_update()
        .get(id=return_request.order_id)
    )

    if order.order_status != Order.OrderStatus.DELIVERED:
        raise ValidationError({
            "order": "Only delivered orders can complete return requests."
        })

    try:
        order_item = (
            OrderItem.objects
            .select_for_update()
            .get(id=return_request.order_item_id, order=order)
        )
    except OrderItem.DoesNotExist:
        raise ValidationError({
            "order_item": "Order item not found in this order."
        })

    if order_item.item_status != OrderItem.ItemStatus.ACTIVE:
        raise ValidationError({
            "order_item": "Cancelled order items cannot be completed for return."
        })

    if (
        order_item.stock_reservation_status
        != OrderItem.StockReservationStatus.CONSUMED
    ):
        raise ValidationError({
            "stock": "Only shipped and delivered items can restore stock."
        })

    quantity_to_return = order_item.quantity - order_item.returned_quantity
    if quantity_to_return <= 0:
        raise ValidationError({
            "order_item": "This item has already been fully returned."
        })

    try:
        variant = (
            ProductVariant.objects
            .select_for_update(of=("self",))
            .get(id=order_item.variant_id)
        )
    except ProductVariant.DoesNotExist:
        raise ValidationError({
            "stock": "Product variant not found."
        })

    variant.stock_quantity += quantity_to_return
    variant.save(update_fields=["stock_quantity", "updated_at"])

    order_item.returned_quantity += quantity_to_return
    order_item.save(update_fields=["returned_quantity", "updated_at"])

    requested_refund = _calculate_return_refund_amount(
        order=order,
        order_item=order_item,
        quantity_to_return=quantity_to_return,
    )

    wallet_tx = None
    if requested_refund > Decimal("0.00"):
        wallet_tx = _refund_cancelled_order_to_wallet(
            order,
            requested_amount=requested_refund,
            source=WalletTransaction.TransactionSource.RETURN_REFUND,
            idempotency_key=f"return_refund:{return_request.id}",
            order_item=order_item,
            description=(
                f"Return refund for {order_item.product_name} "
                f"(order {order.order_number})"
            ),
            mark_fully_refunded=False,
        )

    return_request.status = ReturnRequest.Status.COMPLETED
    return_request.save(update_fields=["status", "updated_at"])

    return return_request, wallet_tx

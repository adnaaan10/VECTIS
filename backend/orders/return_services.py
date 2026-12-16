import logging

from django.db import IntegrityError, transaction
from rest_framework.exceptions import ValidationError

from common.services.cloudinary_service import delete_image, upload_image

from .models import Order, OrderItem, ReturnRequest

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

import logging

from django.db import transaction
from django.db.models import Sum
from rest_framework.exceptions import ValidationError

from decimal import Decimal, ROUND_HALF_UP
from cart.models import Cart, CartItem
from cart.services import validate_cart
from products.models import ProductVariant
from users.models import Address
from coupons.models import Coupon
from .models import CouponRedemption, Order,OrderItem,OrderAddress,Payment
from .utils import generate_order_number
from django.utils import timezone
from datetime import timedelta

from .razorpay_client import razorpay_client
from razorpay.errors import SignatureVerificationError

from checkout.services import (
    calculate_shipping_charge,
    calculate_coupon_discount,
)
from wallet.models import WalletTransaction
from wallet.services import credit_wallet, debit_wallet

logger = logging.getLogger(__name__)

def get_locked_cart_data(user):
    """
    Retrieve the user's cart and lock its items and product variants.
    Must be called inside transaction.atomic().
    """

    # 1. Lock the user's cart.
    cart = (
        Cart.objects
        .select_for_update()
        .filter(user=user)
        .first()
    )

    if not cart:
        raise ValidationError({
            "cart": "Your cart is empty."
        })

    # 2. Lock cart items.
    cart_items = list(
        CartItem.objects
        .select_for_update()
        .filter(cart=cart)
        .order_by("id")
    )

    if not cart_items:
        raise ValidationError({
            "cart": "Your cart is empty."
        })

    # 3. Lock all product variants in a consistent order.
    variant_ids = sorted({
        item.variant_id for item in cart_items
    })

    locked_variants = list(
        ProductVariant.objects
        .select_related(
            "product_colour__product",
            "product_colour__product__brand",
            "size",
        )
        .prefetch_related("product_colour__images")
        .select_for_update(
            of=(
                "self",
                "product_colour",
                "product_colour__product",
                "size",
            )
        )
        .filter(id__in=variant_ids)
        .order_by("id")
    )

    if len(locked_variants) != len(variant_ids):
        raise ValidationError({
            "cart": "One or more products are no longer available."
        })

    # 4. Validate cart after acquiring the variant locks.
    errors = validate_cart(cart)

    if errors:
        raise ValidationError({
            "cart": errors
        })

    return {
        "cart": cart,
        "cart_items": cart_items,
        "variants": {
            variant.id: variant
            for variant in locked_variants
        },
    }



def get_locked_address(user, address_id):
    """
    Retrieve and lock the selected delivery address.
    Must be called inside transaction.atomic().
    """

    try:
        address = (
            Address.objects
            .select_for_update()
            .get(
                id=address_id,
                user=user,
            )
        )
    except Address.DoesNotExist:
        raise ValidationError({
            "address_id": "Please select a valid delivery address."
        })

    return address



def get_locked_coupon(user, coupon_code):
    """
    Lock the coupon and check its total and per-user usage limits.
    Must be called inside transaction.atomic().
    """

    if not coupon_code:
        return None

    coupon = (
        Coupon.objects
        .select_for_update()
        .filter(code__iexact=coupon_code)
        .first()
    )

    if not coupon or not coupon.is_active or coupon.is_deleted:
        raise ValidationError({
            "coupon_code": "Invalid coupon code."
        })

    # Count redemptions from orders that have not been cancelled.
    redemptions = CouponRedemption.objects.filter(
        coupon=coupon,
    ).exclude(
        order__order_status=Order.OrderStatus.CANCELLED,
    )

    # Check total usage limit.
    if (
        coupon.total_usage_limit is not None
        and redemptions.count() >= coupon.total_usage_limit
    ):
        raise ValidationError({
            "coupon_code": "This coupon has reached its usage limit."
        })

    # Check per-user usage limit.
    if coupon.per_user_limit is not None:
        user_redemptions = redemptions.filter(
            order__user=user,
        )

        if user_redemptions.count() >= coupon.per_user_limit:
            raise ValidationError({
                "coupon_code": "You have already used this coupon the maximum number of times."
            })

    return coupon



def calculate_order_amounts(user, cart_items, variants, coupon_code=None):

    # 1. Calculate subtotal using locked variant data.
    subtotal = Decimal("0.00")

    for item in cart_items:
        variant = variants[item.variant_id]

        unit_price = (
            variant.price_override
            if variant.price_override is not None
            else variant.product_colour.product.selling_price
        )

        subtotal += unit_price * item.quantity

    # 2. Lock coupon and check usage limits.
    locked_coupon = get_locked_coupon(
        user=user,
        coupon_code=coupon_code,
    )

    # 3. Calculate shipping.
    shipping_charge = calculate_shipping_charge(subtotal)

    # 4. Calculate coupon discount.
    coupon, discount = calculate_coupon_discount(
        coupon_code=locked_coupon.code if locked_coupon else None,
        subtotal=subtotal,
        user=user
    )

    # 5. Calculate final amount.
    total_amount = subtotal + shipping_charge - discount

    return {
        "subtotal": subtotal,
        "coupon": coupon,
        "discount": discount,
        "shipping_charge": shipping_charge,
        "total_amount": total_amount,
    }



def build_order_item_data(cart_items, variants):

    order_items_data = []

    for item in cart_items:
        variant = variants[item.variant_id]

        product_colour = variant.product_colour
        product = product_colour.product

        # Find the primary product colour image.
        primary_image = next(
            (
                image
                for image in product_colour.images.all()
                if image.is_primary
            ),
            None,
        )

        # Determine the actual purchase price.
        unit_price = (
            variant.price_override
            if variant.price_override is not None
            else product.selling_price
        )

        order_items_data.append({
            "variant": variant,
            "product_name": product.name,
            "product_slug": product.slug,
            "product_model": product.model,
            "brand_name": product.brand.name,
            "variant_sku": variant.sku,
            "colour_name": product_colour.colour_name,
            "colour_code": product_colour.colour_code,
            "product_image_public_id": (
                primary_image.image_public_id
                if primary_image
                else None
            ),
            "size_uk": variant.size.size_uk,
            "quantity": item.quantity,
            "unit_price": unit_price,
            "total_price": unit_price * item.quantity,
        })

    return order_items_data




@transaction.atomic
def create_order(user,address_id,coupon_code=None,payment_method=Order.PaymentMethod.COD):

    if payment_method not in [
        Order.PaymentMethod.COD,
        Order.PaymentMethod.RAZORPAY,
        Order.PaymentMethod.WALLET,
    ]:
        raise ValidationError({
            "payment_method": "This payment method is not available yet."
        })

    # 1. Lock cart, cart items and product variants.
    cart_data = get_locked_cart_data(user)

    cart = cart_data["cart"]
    cart_items = cart_data["cart_items"]
    variants = cart_data["variants"]

    # 2. Lock and validate delivery address.
    address = get_locked_address(
        user=user,
        address_id=address_id,
    )

    # 3. Calculate final order amounts.
    amounts = calculate_order_amounts(
        user=user,
        cart_items=cart_items,
        variants=variants,
        coupon_code=coupon_code,
    )

    # 4. Prepare product snapshots.
    order_items_data = build_order_item_data(
        cart_items=cart_items,
        variants=variants,
    )

    # 5. Create the order.
    order = Order.objects.create(
        user=user,
        order_number=generate_order_number(),
        subtotal=amounts["subtotal"],
        discount_amount=amounts["discount"],
        shipping_charge=amounts["shipping_charge"],
        total_amount=amounts["total_amount"],
        payment_method=payment_method,
        payment_status=(
            Order.PaymentStatus.PAID
            if payment_method == Order.PaymentMethod.WALLET
            else Order.PaymentStatus.PENDING
        ),
        order_status=Order.OrderStatus.PLACED,
        stock_reservation_status=Order.StockReservationStatus.ACTIVE,
        reservation_expires_at=(
            timezone.now() + timedelta(minutes=10)
            if payment_method == Order.PaymentMethod.RAZORPAY
            else None
        ),
    )

    # 6. Create order items with purchase snapshots.
    OrderItem.objects.bulk_create([
        OrderItem(
            order=order,
            **item_data,
        )
        for item_data in order_items_data
    ])

    # 7. Create the delivery address snapshot.
    OrderAddress.objects.create(
        order=order,
        address_type=address.address_type,
        full_name=address.full_name,
        phone=address.phone,
        address_line_1=address.address_line_1,
        address_line_2=address.address_line_2,
        landmark=address.landmark,
        city=address.city,
        state=address.state,
        postal_code=address.postal_code,
        country=address.country,
    )

    # 8. Record coupon redemption.
    if amounts["coupon"]:
        CouponRedemption.objects.create(
            coupon=amounts["coupon"],
            order=order,
            discount_amount=amounts["discount"],
        )

    # 9. Reserve stock.
    for item in cart_items:
        variant = variants[item.variant_id]

        available_stock = variant.stock_quantity - variant.reserved_quantity

        if item.quantity > available_stock:
            raise ValidationError({
                "cart": f"{variant.product_colour.product.name}: only {available_stock} units are available."
            })

        variant.reserved_quantity += item.quantity
        variant.save(update_fields=["reserved_quantity", "updated_at"])

    # 10. Process wallet payment or create pending payment record.
    if payment_method == Order.PaymentMethod.WALLET:
        _, wallet_tx, _ = debit_wallet(
            user=user,
            amount=order.total_amount,
            source=WalletTransaction.TransactionSource.ORDER_PAYMENT,
            idempotency_key=f"order_payment:{order.id}",
            order=order,
            description=f"Payment for order {order.order_number}",
        )

        Payment.objects.create(
            order=order,
            payment_method=Payment.PaymentMethod.WALLET,
            transaction_id=str(wallet_tx.id),
            amount=amounts["total_amount"],
            status=Payment.PaymentStatus.SUCCESS,
            paid_at=timezone.now(),
        )
    else:
        Payment.objects.create(
            order=order,
            payment_method=payment_method,
            amount=amounts["total_amount"],
            status=Payment.PaymentStatus.PENDING,
        )

    # 11. Clear the purchased cart items.
    cart.items.all().delete()

    return order


@transaction.atomic
def ship_order(order_id):

    # 1. Lock the order.
    try:
        order = (
            Order.objects
            .select_for_update()
            .get(id=order_id)
        )
    except Order.DoesNotExist:
        raise ValidationError({
            "order": "Order not found."
        })

    # 2. Prevent duplicate stock deduction.
    if order.order_status == Order.OrderStatus.SHIPPED:
        return order

    # 3. Validate the order's current status.
    allowed_statuses = [
        Order.OrderStatus.PLACED,
        Order.OrderStatus.CONFIRMED,
        Order.OrderStatus.PROCESSING,
    ]

    if order.order_status not in allowed_statuses:
        raise ValidationError({
            "order": "This order cannot be shipped."
        })

    # 4. Lock order items.
    order_items = list(
        OrderItem.objects
        .select_for_update()
        .filter(order=order)
        .order_by("id")
    )

    if not order_items:
        raise ValidationError({
            "order": "This order has no items."
        })

    # 5. Get items whose stock is still reserved.
    active_items = [
        item for item in order_items
        if (
            item.item_status == OrderItem.ItemStatus.ACTIVE
            and item.stock_reservation_status == OrderItem.StockReservationStatus.ACTIVE
        )
    ]

    if not active_items:
        raise ValidationError({
            "order": "No active stock reservations are available."
        })

    # 6. Lock associated variants in a consistent order.
    variant_ids = sorted({
        item.variant_id for item in active_items
    })

    locked_variants = list(
        ProductVariant.objects
        .select_for_update(of=("self",))
        .filter(id__in=variant_ids)
        .order_by("id")
    )

    variants = {
        variant.id: variant
        for variant in locked_variants
    }

    if len(variants) != len(variant_ids):
        raise ValidationError({
            "order": "One or more product variants could not be found."
        })

    # 7. Deduct stock and consume reservations.
    for item in active_items:
        variant = variants[item.variant_id]

        if (
            variant.stock_quantity < item.quantity
            or variant.reserved_quantity < item.quantity
        ):
            raise ValidationError({
                "stock": f"Invalid stock reservation for {item.product_name}."
            })

        variant.stock_quantity -= item.quantity
        variant.reserved_quantity -= item.quantity

        variant.save(update_fields=[
            "stock_quantity",
            "reserved_quantity",
            "updated_at",
        ])

        item.stock_reservation_status = (
            OrderItem.StockReservationStatus.CONSUMED
        )

        item.save(update_fields=[
            "stock_reservation_status",
            "updated_at",
        ])

    # 8. Update order status.
    order.order_status = Order.OrderStatus.SHIPPED
    order.stock_reservation_status = (
        Order.StockReservationStatus.CONSUMED
    )

    order.save(update_fields=[
        "order_status",
        "stock_reservation_status",
        "updated_at",
    ])

    return order


@transaction.atomic
def update_order_status(order_id, new_status,cancellation_reason=None):

    # 1. Lock the order.
    try:
        order = (
            Order.objects
            .select_for_update()
            .get(id=order_id)
        )
    except Order.DoesNotExist:
        raise ValidationError({
            "order": "Order not found."
        })

    # 2. Allow repeated requests without processing twice.
    if order.order_status == new_status:
        return order

    # 3. Define allowed transitions.
    allowed_transitions = {
        Order.OrderStatus.PLACED: [
            Order.OrderStatus.CONFIRMED,
            Order.OrderStatus.CANCELLED,
        ],
        Order.OrderStatus.CONFIRMED: [
            Order.OrderStatus.PROCESSING,
            Order.OrderStatus.CANCELLED,
        ],
        Order.OrderStatus.PROCESSING: [
            Order.OrderStatus.SHIPPED,
            Order.OrderStatus.CANCELLED,
        ],
        Order.OrderStatus.SHIPPED: [
            Order.OrderStatus.DELIVERED,
        ],
        Order.OrderStatus.DELIVERED: [],
        Order.OrderStatus.CANCELLED: [],
    }

    # 4. Validate the transition before payment guards.
    if new_status not in allowed_transitions[order.order_status]:
        raise ValidationError({
            "order_status": (
                f"Cannot change order status from "
                f"{order.order_status} to {new_status}."
            )
        })

    # 5. Prevent unpaid Razorpay orders from advancing into fulfillment.
    if (
        order.payment_method == Order.PaymentMethod.RAZORPAY
        and order.payment_status != Order.PaymentStatus.PAID
        and new_status != Order.OrderStatus.CANCELLED
    ):
        raise ValidationError({
            "payment": "Razorpay payment must be completed before processing this order."
        })

    # 6. Handle shipment through the existing stock service.
    if new_status == Order.OrderStatus.SHIPPED:
        return ship_order(order_id=order.id)

    # 7. Cancellation requires stock-release and coupon-release logic.
    if new_status == Order.OrderStatus.CANCELLED:
        normalized_reason = (cancellation_reason or "").strip() or None
        return cancel_order(
            order_id=order.id,
            cancellation_reason=normalized_reason,
        )

    # 8. Update other statuses and sync pending COD payment on delivery.
    order.order_status = new_status
    update_fields = ["order_status", "updated_at"]

    if (
        new_status == Order.OrderStatus.DELIVERED
        and order.payment_method == Order.PaymentMethod.COD
    ):
        cod_payment = (
            Payment.objects
            .select_for_update()
            .filter(
                order=order,
                payment_method=Payment.PaymentMethod.COD,
                status=Payment.PaymentStatus.PENDING,
            )
            .order_by("-created_at")
            .first()
        )

        if cod_payment is None:
            raise ValidationError({
                "payment": "Pending COD payment record was not found."
            })
       
        cod_payment.status = Payment.PaymentStatus.SUCCESS
        cod_payment.paid_at = timezone.now()
        cod_payment.save(update_fields=[
            "status",
            "paid_at",
            "updated_at",
        ])

        if order.payment_status != Order.PaymentStatus.PAID:
            order.payment_status = Order.PaymentStatus.PAID
            update_fields.append("payment_status")

    order.save(update_fields=update_fields)

    return order



def _refund_cancelled_order_to_wallet(
    order,
    *,
    requested_amount,
    source,
    idempotency_key,
    order_item=None,
    description="",
    mark_fully_refunded=False,
):
    """
    Credit an eligible cancellation refund to the customer's wallet up to the
    remaining unrefunded paid amount, then update order payment_status.

    Must be called inside transaction.atomic() with the order locked.
    """
    if order.payment_method not in {
        Order.PaymentMethod.RAZORPAY,
        Order.PaymentMethod.WALLET,
    }:
        return None

    if order.payment_status not in {
        Order.PaymentStatus.PAID,
        Order.PaymentStatus.PARTIALLY_REFUNDED,
    }:
        return None

    normalized_requested = (
        Decimal("0.00")
        if requested_amount is None
        else Decimal(str(requested_amount))
    )

    if normalized_requested <= Decimal("0.00"):
        return None

    successful_paid = (
        Payment.objects
        .filter(
            order=order,
            status=Payment.PaymentStatus.SUCCESS,
        )
        .aggregate(total=Sum("amount"))["total"]
        or Decimal("0.00")
    )

    if successful_paid <= Decimal("0.00"):
        logger.warning(
            "Skipping wallet refund for order %s (%s): "
            "no successful Payment record found.",
            order.order_number,
            order.id,
        )
        return None

    eligible_paid = successful_paid

    if not mark_fully_refunded:
        eligible_paid = max(
            Decimal("0.00"),
            successful_paid - (order.shipping_charge or Decimal("0.00")),
        )

    refund_sources = [
        WalletTransaction.TransactionSource.ORDER_CANCELLATION_REFUND,
        WalletTransaction.TransactionSource.ITEM_CANCELLATION_REFUND,
        WalletTransaction.TransactionSource.RETURN_REFUND,
    ]

    already_refunded = (
        WalletTransaction.objects
        .filter(
            order=order,
            transaction_type=WalletTransaction.TransactionType.CREDIT,
            source__in=refund_sources,
        )
        .aggregate(total=Sum("amount"))["total"]
        or Decimal("0.00")
    )

    # Check whether this exact idempotency key was already used.
    existing_tx = WalletTransaction.objects.filter(
        idempotency_key=idempotency_key
    ).first()

    # Exclude the existing transaction when calculating the refund
    # amount that was originally eligible for this idempotency key.
    previous_refunds = already_refunded

    if existing_tx is not None:
        previous_refunds -= existing_tx.amount

    remaining_cap = max(
        Decimal("0.00"),
        eligible_paid - previous_refunds,
    )

    refund_amount = min(normalized_requested, remaining_cap)

    if refund_amount <= Decimal("0.00"):
        return None

    _, wallet_tx, created = credit_wallet(
        user=order.user,
        amount=refund_amount,
        source=source,
        idempotency_key=idempotency_key,
        order=order,
        order_item=order_item,
        description=description,
    )

    # A replay must not add the existing transaction to the refund
    # total a second time.
    if created:
        total_refunded = already_refunded + refund_amount
    else:
        total_refunded = already_refunded

    if (
        mark_fully_refunded
        and total_refunded >= eligible_paid
    ):
        target_payment_status = Order.PaymentStatus.REFUNDED
    else:
        target_payment_status = Order.PaymentStatus.PARTIALLY_REFUNDED

    if order.payment_status != target_payment_status:
        order.payment_status = target_payment_status
        order.save(update_fields=["payment_status", "updated_at"])

    return wallet_tx


@transaction.atomic
def cancel_order(order_id, cancellation_reason=None,user=None):

    # 1. Lock the order.
    order_queryset = Order.objects.select_for_update().filter(
        id=order_id
    )

    if user is not None:
        order_queryset = order_queryset.filter(user=user)

    try:
        order = order_queryset.get()
    except Order.DoesNotExist:
        raise ValidationError({
            "order": "Order not found."
        })

    # 2. Prevent duplicate cancellation.
    if order.order_status == Order.OrderStatus.CANCELLED:
        return order

    # 3. Validate cancellation eligibility.
    allowed_statuses = [
        Order.OrderStatus.PLACED,
        Order.OrderStatus.CONFIRMED,
        Order.OrderStatus.PROCESSING,
    ]

    if order.order_status not in allowed_statuses:
        raise ValidationError({
            "order": "This order cannot be cancelled."
        })

    # 4. Lock order items.
    order_items = list(
        OrderItem.objects
        .select_for_update()
        .filter(order=order)
        .order_by("id")
    )

    if not order_items:
        raise ValidationError({
            "order": "This order has no items."
        })

    # 5. Identify active stock reservations.
    items_to_release = [
        item for item in order_items
        if (
            item.item_status == OrderItem.ItemStatus.ACTIVE
            and item.stock_reservation_status == OrderItem.StockReservationStatus.ACTIVE
        )
    ]

    # A consumed reservation before shipment indicates inconsistent data.
    if any(
        item.stock_reservation_status == OrderItem.StockReservationStatus.CONSUMED
        for item in order_items
    ):
        raise ValidationError({
            "order": "Cannot cancel an order with consumed stock reservations."
        })

    # 6. Lock variants in a consistent order.
    variant_quantities = {}

    for item in items_to_release:
        variant_quantities[item.variant_id] = (
            variant_quantities.get(item.variant_id, 0) + item.quantity
        )

    locked_variants = list(
        ProductVariant.objects
        .select_for_update(of=("self",))
        .filter(id__in=sorted(variant_quantities))
        .order_by("id")
    )

    variants = {
        variant.id: variant
        for variant in locked_variants
    }

    if len(variants) != len(variant_quantities):
        raise ValidationError({
            "order": "One or more product variants could not be found."
        })

    # 7. Validate reserved quantities before changing anything.
    for variant_id, quantity in variant_quantities.items():
        variant = variants[variant_id]

        if variant.reserved_quantity < quantity:
            raise ValidationError({
                "stock": "Invalid stock reservation. Please contact support."
            })

    # 8. Retrieve the redemption without locking it.
    redemption = CouponRedemption.objects.filter(
        order=order
    ).first()

    if redemption:
        # Lock the coupon first.
        coupon = Coupon.objects.select_for_update().get(
            id=redemption.coupon_id
        )

        # Then lock the redemption.
        redemption = (
            CouponRedemption.objects
            .select_for_update(of=("self",))
            .filter(order=order, coupon=coupon)
            .first()
        )
    # 9. Release reserved stock.
    for variant_id, quantity in variant_quantities.items():
        variant = variants[variant_id]

        variant.reserved_quantity -= quantity

        variant.save(update_fields=[
            "reserved_quantity",
            "updated_at",
        ])

    # 10. Cancel order items and release their reservations.
    cancelled_at = timezone.now()

    for item in order_items:

        # Preserve previously cancelled items.
        if item.item_status == OrderItem.ItemStatus.CANCELLED:
            continue

        item.item_status = OrderItem.ItemStatus.CANCELLED
        item.stock_reservation_status = (
            OrderItem.StockReservationStatus.RELEASED
        )
        item.cancellation_reason = cancellation_reason
        item.cancelled_at = cancelled_at

        item.save(update_fields=[
            "item_status",
            "stock_reservation_status",
            "cancellation_reason",
            "cancelled_at",
            "updated_at",
        ])

    # 11. Cancel the order.
    order.order_status = Order.OrderStatus.CANCELLED
    order.stock_reservation_status = (
        Order.StockReservationStatus.RELEASED
    )
    order.cancellation_reason = cancellation_reason

    order.save(update_fields=[
        "order_status",
        "stock_reservation_status",
        "cancellation_reason",
        "updated_at",
    ])

    _invalidate_pending_razorpay_payments(
        order=order,
        failure_reason=cancellation_reason or "Order cancelled.",
    )

    _refund_cancelled_order_to_wallet(
        order,
        requested_amount=order.total_amount,
        source=WalletTransaction.TransactionSource.ORDER_CANCELLATION_REFUND,
        idempotency_key=f"order_cancel_refund:{order.id}",
        description=f"Full order cancellation refund for order {order.order_number}",
        mark_fully_refunded=True,
    )

    return order



@transaction.atomic
def cancel_order_item(user,order_id, item_id, cancellation_reason=None):

    # 1. Lock the order.
    try:
        order = (
            Order.objects
            .select_for_update()
            .get(id=order_id,user=user)
        )
    except Order.DoesNotExist:
        raise ValidationError({
            "order": "Order not found."
        })

    # 2. Lock the requested order item.
    try:
        item = (
            OrderItem.objects
            .select_for_update()
            .get(id=item_id, order=order)
        )
    except OrderItem.DoesNotExist:
        raise ValidationError({
            "item": "Order item not found."
        })


    # 3. Prevent duplicate cancellation.
    if item.item_status == OrderItem.ItemStatus.CANCELLED:
        return order
    

    # 4. Validate cancellation eligibility.
    allowed_statuses = [
        Order.OrderStatus.PLACED,
        Order.OrderStatus.CONFIRMED,
        Order.OrderStatus.PROCESSING,
    ]

    if order.order_status not in allowed_statuses:
        raise ValidationError({
            "order": "Items in this order cannot be cancelled."
        })


    # 5. Validate stock reservation.
    if item.stock_reservation_status != OrderItem.StockReservationStatus.ACTIVE:
        raise ValidationError({
            "item": "This item's stock reservation cannot be released."
        })

    # 6. Lock the product variant.
    try:
        variant = (
            ProductVariant.objects
            .select_for_update(of=("self",))
            .get(id=item.variant_id)
        )
    except ProductVariant.DoesNotExist:
        raise ValidationError({
            "stock": "Product variant not found."
        })

    if variant.reserved_quantity < item.quantity:
        raise ValidationError({
            "stock": "Invalid stock reservation. Please contact support."
        })

    # 7. Check whether this is the last active order item.
    remaining_active_items = (
        OrderItem.objects
        .filter(
            order=order,
            item_status=OrderItem.ItemStatus.ACTIVE,
        )
        .exclude(id=item.id)
        .exists()
    )

    # 8. Lock coupon records if the entire order will be cancelled.
    if not remaining_active_items:

        # Retrieve redemption without locking it.
        redemption = CouponRedemption.objects.filter(
            order=order
        ).first()

        if redemption:
            # Lock coupon first.
            coupon = Coupon.objects.select_for_update().get(
                id=redemption.coupon_id
            )

            # Then lock redemption.
            redemption = (
                CouponRedemption.objects
                .select_for_update(of=("self",))
                .filter(order=order, coupon=coupon)
                .first()
            )

    # 9. Release this item's reserved stock.
    variant.reserved_quantity -= item.quantity

    variant.save(update_fields=[
        "reserved_quantity",
        "updated_at",
    ])

    # 10. Cancel the item.
    item.item_status = OrderItem.ItemStatus.CANCELLED
    item.stock_reservation_status = (
        OrderItem.StockReservationStatus.RELEASED
    )
    item.cancellation_reason = cancellation_reason
    item.cancelled_at = timezone.now()

    item.save(update_fields=[
        "item_status",
        "stock_reservation_status",
        "cancellation_reason",
        "cancelled_at",
        "updated_at",
    ])

    # 11. Update order based on remaining active items.
    if not remaining_active_items:
        order.order_status = Order.OrderStatus.CANCELLED
        order.stock_reservation_status = (
            Order.StockReservationStatus.RELEASED
        )
        order.cancellation_reason = cancellation_reason

        order.save(update_fields=[
            "order_status",
            "stock_reservation_status",
            "cancellation_reason",
            "updated_at",
        ])

        _invalidate_pending_razorpay_payments(
            order=order,
            failure_reason=cancellation_reason or "Order cancelled.",
        )

        _refund_cancelled_order_to_wallet(
            order,
            requested_amount=order.total_amount,
            source=WalletTransaction.TransactionSource.ITEM_CANCELLATION_REFUND,
            idempotency_key=f"item_cancel_refund:{order.id}:{item.id}",
            order_item=item,
            description=(
                f"Final item cancellation refund for {item.product_name} "
                f"(order {order.order_number})"
            ),
            mark_fully_refunded=True,
        )

    else:
        # Preserve the original shipping charge for remaining items.
        previous_total = order.total_amount
        original_shipping_charge = order.shipping_charge

        # Recalculate subtotal and coupon discount.
        recalculate_order_amounts(order)

        # Restore the original shipping charge.
        order.shipping_charge = original_shipping_charge

        # Recalculate the final order total.
        order.total_amount = (
            order.subtotal
            + order.shipping_charge
            - order.discount_amount
        )

        order.save(update_fields=[
            "shipping_charge",
            "total_amount",
            "updated_at",
        ])

        if order.total_amount != previous_total:
            _invalidate_pending_razorpay_payments(
                order=order,
                failure_reason="Order total changed after item cancellation.",
            )

        refund_amount = max(Decimal("0.00"), previous_total - order.total_amount)
        _refund_cancelled_order_to_wallet(
            order,
            requested_amount=refund_amount,
            source=WalletTransaction.TransactionSource.ITEM_CANCELLATION_REFUND,
            idempotency_key=f"item_cancel_refund:{order.id}:{item.id}",
            order_item=item,
            description=(
                f"Item cancellation refund for {item.product_name} "
                f"(order {order.order_number})"
            ),
            mark_fully_refunded=False,
        )

    return order



def recalculate_order_amounts(order):

    #  Calculate subtotal from remaining active items.
    active_items = OrderItem.objects.filter(
        order=order,
        item_status=OrderItem.ItemStatus.ACTIVE,
    )

    subtotal = sum(
        (item.total_price for item in active_items),
        Decimal("0.00"),
    )

    #  Calculate shipping.
    shipping_charge = calculate_shipping_charge(subtotal)

    #  Retrieve the redemption without locking it.
    redemption = CouponRedemption.objects.filter(
        order=order
    ).first()

    discount = Decimal("0.00")

    if redemption:
        #  Lock the coupon first.
        coupon = (
            Coupon.objects
            .select_for_update()
            .get(id=redemption.coupon_id)
        )

        #  Then lock the redemption.
        redemption = (
            CouponRedemption.objects
            .select_for_update(of=("self",))
            .filter(order=order, coupon=coupon)
            .first()
        )

        if redemption:

            #  Remove coupon if minimum order amount is no longer met.
            if subtotal < coupon.minimum_order_amount:
                redemption.delete()

            else:
                #  Recalculate the existing coupon discount.
                if coupon.discount_type == Coupon.CouponMethod.PERCENTAGE:
                    discount = subtotal * coupon.discount_value / Decimal("100")

                    if coupon.maximum_discount is not None:
                        discount = min(discount, coupon.maximum_discount)

                else:
                    discount = coupon.discount_value

                discount = min(discount, subtotal)
                discount = discount.quantize(
                    Decimal("0.01"),
                    rounding=ROUND_HALF_UP,
                )

                redemption.discount_amount = discount
                redemption.save(update_fields=["discount_amount"])

    #  Update order amounts.
    order.subtotal = subtotal
    order.discount_amount = discount
    order.shipping_charge = shipping_charge
    order.total_amount = subtotal + shipping_charge - discount

    order.save(update_fields=[
        "subtotal",
        "discount_amount",
        "shipping_charge",
        "total_amount",
        "updated_at",
    ])



def _invalidate_pending_razorpay_payments(order, failure_reason):
    """
    Mark pending Razorpay payment attempts as FAILED and sync unpaid order
    payment_status without touching paid orders or successful payments.
    Must be called inside transaction.atomic() with the order locked.
    """
    if order.payment_method != Order.PaymentMethod.RAZORPAY:
        return

    if order.payment_status == Order.PaymentStatus.PAID:
        return

    payments = list(
        Payment.objects
        .select_for_update()
        .filter(
            order=order,
            payment_method=Payment.PaymentMethod.RAZORPAY,
        )
        .order_by("id")
    )

    if any(
        payment.status == Payment.PaymentStatus.SUCCESS
        for payment in payments
    ):
        return

    pending_ids = [
        payment.id
        for payment in payments
        if payment.status == Payment.PaymentStatus.PENDING
    ]

    if pending_ids:
        Payment.objects.filter(id__in=pending_ids).update(
            status=Payment.PaymentStatus.FAILED,
            failure_reason=failure_reason,
            updated_at=timezone.now(),
        )

    has_failed_payment = bool(pending_ids) or any(
        payment.status == Payment.PaymentStatus.FAILED
        for payment in payments
    )

    if (
        has_failed_payment
        and order.payment_status == Order.PaymentStatus.PENDING
    ):
        order.payment_status = Order.PaymentStatus.FAILED
        order.save(update_fields=[
            "payment_status",
            "updated_at",
        ])


@transaction.atomic
def expire_unpaid_razorpay_order(order_id):

    # 1. Lock the order.
    try:
        order = Order.objects.select_for_update().get(
            id=order_id,
            payment_method=Order.PaymentMethod.RAZORPAY,
        )
    except Order.DoesNotExist:
        return False

    # 2. Check reservation eligibility.
    if (
        order.order_status == Order.OrderStatus.CANCELLED
        or order.stock_reservation_status
        != Order.StockReservationStatus.ACTIVE
        or order.reservation_expires_at is None
        or order.reservation_expires_at > timezone.now()
    ):
        return False

    # 3. Lock all payment attempts for this order.
    payments = list(
        Payment.objects.select_for_update()
        .filter(order=order)
        .order_by("id")
    )

    # 4. Never release stock if payment succeeded.
    if (
        order.payment_status == Order.PaymentStatus.PAID
        or any(
            payment.status == Payment.PaymentStatus.SUCCESS
            for payment in payments
        )
    ):
        return False

    # 5. Cancel the order, release reserved stock, and sync unpaid payments.
    cancel_order(
        order_id=order.id,
        cancellation_reason="Payment reservation expired.",
    )

    return True



def create_razorpay_order(order, payment):
    """
    Create or recover a Razorpay order for a VECTIS payment.
    """

    if order.payment_method != Order.PaymentMethod.RAZORPAY:
        raise ValidationError({
            "payment": "This order does not use Razorpay."
        })

    if payment.order_id != order.id:
        raise ValidationError({
            "payment": "This payment does not belong to the specified order."
        })

    if payment.status != Payment.PaymentStatus.PENDING:
        raise ValidationError({
            "payment": "This payment attempt is not pending."
        })

    if payment.payment_method != Payment.PaymentMethod.RAZORPAY:
        raise ValidationError({
            "payment": "This payment does not use Razorpay."
        })

    if payment.amount <= 0:
        raise ValidationError({
            "payment": "Razorpay payment amount must be greater than zero."
        })

    if payment.amount != order.total_amount:
        raise ValidationError({
            "payment": "Payment amount does not match the current order total. Please retry payment."
        })

    amount_in_paise = int(payment.amount * 100)

    existing_orders = razorpay_client.order.all(
        {
        "receipt": str(payment.id),
        "count": 10,
        },
        timeout=(3.05,10)

    )
    
    matching_orders = existing_orders.get("items", [])

    if payment.razorpay_order_id:
        if (
            len(matching_orders) != 1
            or matching_orders[0].get("id") != payment.razorpay_order_id
        ):
            raise ValidationError({
                "payment": (
                    "The stored Razorpay order could not be recovered "
                    "reliably. Manual reconciliation is required."
                )
            })

    elif len(matching_orders) > 1:
        raise ValidationError({
            "payment": (
                "Multiple Razorpay orders found for this payment. "
                "Manual reconciliation is required."
            )
        })

    if matching_orders:
        razorpay_order = matching_orders[0]

        notes = razorpay_order.get("notes") or {}

        if (
            razorpay_order.get("amount") != amount_in_paise
            or razorpay_order.get("currency") != "INR"
            or notes.get("vectis_order_id") != str(order.id)
            or notes.get("vectis_payment_id") != str(payment.id)
        ):
            raise ValidationError({
                "payment": "Existing Razorpay order details do not match this payment."
            })

        if razorpay_order.get("status") == "paid":
            raise ValidationError({
                "payment": "This Razorpay order is already paid. Payment reconciliation is required."
            })

    else:
        razorpay_order = razorpay_client.order.create(
            {
                "amount": amount_in_paise,
                "currency": "INR",
                "receipt": str(payment.id),
                "notes": {
                    "vectis_order_id": str(order.id),
                    "vectis_payment_id": str(payment.id),
                },
            },
            timeout=(3.05,10)
        )

    payment.razorpay_order_id = razorpay_order["id"]
    payment.save(update_fields=["razorpay_order_id", "updated_at"])

    return razorpay_order


def verify_razorpay_signature(
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
):
    razorpay_client.utility.verify_payment_signature({
        "razorpay_order_id": razorpay_order_id,
        "razorpay_payment_id": razorpay_payment_id,
        "razorpay_signature": razorpay_signature,
    })



@transaction.atomic
def verify_razorpay_payment(
    user,
    order_id,
    razorpay_payment_id,
    razorpay_order_id,
    razorpay_signature,
):
    # 1. Lock the order and verify ownership.
    try:
        order = (
            Order.objects
            .select_for_update()
            .get(id=order_id, user=user)
        )
    except Order.DoesNotExist:
        raise ValidationError({
            "order": "Order not found."
        })

    # 2. Validate the payment method.
    if order.payment_method != Order.PaymentMethod.RAZORPAY:
        raise ValidationError({
            "payment": "This order does not use Razorpay."
        })

    # 3. Find and lock the corresponding payment.
    try:
        payment = (
            Payment.objects
            .select_for_update()
            .get(
                order=order,
                payment_method=Payment.PaymentMethod.RAZORPAY,
                razorpay_order_id=razorpay_order_id,
            )
        )
    except Payment.DoesNotExist:
        raise ValidationError({
            "payment": "No matching Razorpay payment was found."
        })

    # 4. Handle duplicate verification.
    if payment.status == Payment.PaymentStatus.SUCCESS:

        if payment.razorpay_payment_id == razorpay_payment_id:
            return order

        raise ValidationError({
            "payment": "This order has already been paid using another payment."
        })


    # 5. Verify the Razorpay signature.
    try:
        verify_razorpay_signature(
            razorpay_order_id=razorpay_order_id,
            razorpay_payment_id=razorpay_payment_id,
            razorpay_signature=razorpay_signature,
        )
    except SignatureVerificationError:
        raise ValidationError({
            "payment": "Invalid Razorpay payment signature."
        })

    # 6. Fetch the actual payment details from Razorpay.
    razorpay_payment = razorpay_client.payment.fetch(
        razorpay_payment_id,
        timeout=(3.05, 10),
    )

    # 7. Validate payment details.
    expected_amount = int(payment.amount * 100)

    if (
        razorpay_payment.get("order_id") != payment.razorpay_order_id
        or razorpay_payment.get("amount") != expected_amount
        or razorpay_payment.get("currency") != "INR"
    ):
        raise ValidationError({
            "payment": "Razorpay payment details do not match the order."
        })

    # 8. Ensure the payment has been captured.
    if razorpay_payment.get("status") != "captured":
        raise ValidationError({
            "payment": "The Razorpay payment has not been captured."
        })


    # 9. Check whether the stock reservation is still active.
    reservation_expired = (
        order.order_status == Order.OrderStatus.CANCELLED
        or order.stock_reservation_status
        != Order.StockReservationStatus.ACTIVE
        or order.reservation_expires_at is None
        or order.reservation_expires_at <= timezone.now()
    )


    # 10. Handle payment captured after reservation expiry.
    if reservation_expired:

        # Cancel the order if it is not already cancelled.
        if order.order_status != Order.OrderStatus.CANCELLED:
            cancel_order(
                order_id=order.id,
                cancellation_reason=(
                    "Payment captured after stock reservation expired."
                ),
            )

        payment.status = Payment.PaymentStatus.SUCCESS
        payment.razorpay_payment_id = razorpay_payment_id
        payment.failure_reason = None
        payment.paid_at = timezone.now()

        payment.save(update_fields=[
            "status",
            "razorpay_payment_id",
            "failure_reason",
            "paid_at",
            "updated_at",
        ])

        order.payment_status = Order.PaymentStatus.PAID
        order.save(update_fields=[
            "payment_status",
            "updated_at",
        ])

        order.refresh_from_db()

        _refund_cancelled_order_to_wallet(
            order,
            requested_amount=payment.amount,
            source=WalletTransaction.TransactionSource.ORDER_CANCELLATION_REFUND,
            idempotency_key=f"order_cancel_refund:{order.id}:{payment.id}",
            description=(
                f"Refund for Razorpay payment captured after reservation expiry "
                f"(order {order.order_number})"
            ),
            mark_fully_refunded=True,
        )

        return order

    # 11. Record normal successful payment.
    payment.status = Payment.PaymentStatus.SUCCESS
    payment.razorpay_payment_id = razorpay_payment_id
    payment.failure_reason = None
    payment.paid_at = timezone.now()

    payment.save(update_fields=[
        "status",
        "razorpay_payment_id",
        "failure_reason",
        "paid_at",
        "updated_at",
    ])

    order.payment_status = Order.PaymentStatus.PAID

    order.save(update_fields=[
        "payment_status",
        "updated_at",
    ])

    return order



@transaction.atomic
def mark_razorpay_payment_failed(
    user,
    order_id,
    razorpay_payment_id,
    razorpay_order_id,
):
    # 1. Lock the order and verify ownership.
    try:
        order = (
            Order.objects
            .select_for_update()
            .get(id=order_id, user=user)
        )
    except Order.DoesNotExist:
        raise ValidationError({
            "order": "Order not found."
        })

    # 2. Validate payment method.
    if order.payment_method != Order.PaymentMethod.RAZORPAY:
        raise ValidationError({
            "payment": "This order does not use Razorpay."
        })

    # 3. Find and lock the matching payment.
    try:
        payment = (
            Payment.objects
            .select_for_update()
            .get(
                order=order,
                payment_method=Payment.PaymentMethod.RAZORPAY,
                razorpay_order_id=razorpay_order_id,
            )
        )
    except Payment.DoesNotExist:
        raise ValidationError({
            "payment": "No matching Razorpay payment was found."
        })

    # 4. Never overwrite a successful payment.
    if payment.status == Payment.PaymentStatus.SUCCESS:
        raise ValidationError({
            "payment": "This payment has already succeeded."
        })

    # 5. Fetch actual payment details from Razorpay.
    razorpay_payment = razorpay_client.payment.fetch(
        razorpay_payment_id,
        timeout=(3.05, 10),
    )

    # 6. Validate payment details.
    expected_amount = int(payment.amount * 100)

    if (
        razorpay_payment.get("order_id") != payment.razorpay_order_id
        or razorpay_payment.get("amount") != expected_amount
        or razorpay_payment.get("currency") != "INR"
    ):
        raise ValidationError({
            "payment": "Razorpay payment details do not match the order."
        })

    # 7. Confirm actual failure status.
    if razorpay_payment.get("status") != "failed":
        raise ValidationError({
            "payment": "Razorpay has not confirmed this payment as failed."
        })

    # 8. Save failed payment attempt.
    payment.status = Payment.PaymentStatus.FAILED
    payment.razorpay_payment_id = razorpay_payment_id
    payment.failure_reason = (
        razorpay_payment.get("error_description")
        or "Razorpay payment failed."
    )

    payment.save(update_fields=[
        "status",
        "razorpay_payment_id",
        "failure_reason",
        "updated_at",
    ])

    # 9. Do not overwrite an order with another successful attempt.
    successful_payment_exists = Payment.objects.filter(
        order=order,
        status=Payment.PaymentStatus.SUCCESS,
    ).exists()

    if (
        not successful_payment_exists
        and order.order_status != Order.OrderStatus.CANCELLED
    ):
        order.payment_status = Order.PaymentStatus.FAILED

        order.save(update_fields=[
            "payment_status",
            "updated_at",
        ])

    return order




def retry_razorpay_payment(user, order_id):
    """
    Initialize a new Razorpay Checkout session for an existing VECTIS order.
    """
    expired_reservation = False

    with transaction.atomic():
        try:
            order = (
                Order.objects
                .select_for_update()
                .get(id=order_id, user=user)
            )
        except Order.DoesNotExist:
            raise ValidationError({
                "order": "Order not found."
            })

        # Validate payment method.
        if order.payment_method != Order.PaymentMethod.RAZORPAY:
            raise ValidationError({
                "payment": "This order does not use Razorpay."
            })

        # Validate order status.
        if order.order_status == Order.OrderStatus.CANCELLED:
            raise ValidationError({
                "order": "Cancelled orders cannot be paid."
            })

        # Validate payment status.
        if order.payment_status == Order.PaymentStatus.PAID:
            raise ValidationError({
                "payment": "This order has already been paid."
            })

        payments = list(
            Payment.objects
            .select_for_update()
            .filter(
                order=order,
                payment_method=Payment.PaymentMethod.RAZORPAY,
            )
            .order_by("-created_at")
        )

        if any(
            payment.status == Payment.PaymentStatus.SUCCESS
            for payment in payments
        ):
            raise ValidationError({
                "payment": "This order has already been paid."
            })

        # Validate stock reservation.
        if (
            order.stock_reservation_status
            != Order.StockReservationStatus.ACTIVE
            or order.reservation_expires_at is None
            or order.reservation_expires_at <= timezone.now()
        ):
            expired_reservation = True
        else:
            pending_payments = [
                payment for payment in payments
                if payment.status == Payment.PaymentStatus.PENDING
            ]

            if len(pending_payments) > 1:
                raise ValidationError({
                    "payment": "Multiple pending payment attempts found. Manual reconciliation is required."
                })

            if pending_payments:
                payment = pending_payments[0]
            else:
                payment = Payment.objects.create(
                    order=order,
                    payment_method=Payment.PaymentMethod.RAZORPAY,
                    amount=order.total_amount,
                    status=Payment.PaymentStatus.PENDING,
                )

                if order.payment_status != Order.PaymentStatus.PENDING:
                    order.payment_status = Order.PaymentStatus.PENDING
                    order.save(update_fields=["payment_status", "updated_at"])

            # Initialize or recover the Razorpay order.
            razorpay_order = create_razorpay_order(
                order=order,
                payment=payment,
            )

            return order, payment, razorpay_order

    if expired_reservation:
        # Run expiry outside the detection transaction so cancellation and
        # stock release commit idempotently with independent row locking.
        expire_unpaid_razorpay_order(order_id)

        refreshed_order = (
            Order.objects
            .filter(id=order_id, user=user)
            .first()
        )
        if (
            refreshed_order
            and refreshed_order.payment_status == Order.PaymentStatus.PAID
        ):
            raise ValidationError({
                "payment": "This order has already been paid."
            })

        raise ValidationError({
            "order": "The stock reservation has expired. Payment cannot be retried."
        })
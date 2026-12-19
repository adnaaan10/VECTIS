from decimal import Decimal, ROUND_HALF_UP
from django.db.models import Count, Q
from django.utils import timezone

from rest_framework.exceptions import ValidationError

from cart.models import Cart
from cart.services import validate_cart
from users.models import Address
from coupons.models import Coupon
from orders.models import CouponRedemption,Order


FREE_SHIPPING_THRESHOLD = Decimal("7000.00")
SHIPPING_CHARGE = Decimal("60.00")


def calculate_shipping_charge(subtotal):

    if subtotal >= FREE_SHIPPING_THRESHOLD:
        return Decimal("0.00")

    return SHIPPING_CHARGE


def calculate_cart_subtotal(cart):
    """Calculate the subtotal for all items in the given cart."""

    return sum(
        (
            (
                item.variant.price_override
                if item.variant.price_override is not None
                else item.variant.product_colour.product.selling_price
            ) * item.quantity
            for item in cart.items.all()
        ),
        Decimal("0.00"),
    )


def get_checkout_base_summary(user, address_id):

    # 1. Get the user's cart.
    cart = (
        Cart.objects
        .filter(user=user)
        .prefetch_related(
            "items__variant__product_colour__product",
            "items__variant__size",
        )
        .first()
    )

    if not cart:
        raise ValidationError({
            "cart": "Your cart is empty."
        })

    # 2. Validate all cart items.
    errors = validate_cart(cart)

    if errors:
        raise ValidationError({
            "cart": errors
        })

    # 3. Validate the selected delivery address.
    try:
        address = Address.objects.get(
            id=address_id,
            user=user
        )
    except Address.DoesNotExist:
        raise ValidationError({
            "address_id": "Please select a valid delivery address."
        })

    # 4. Calculate subtotal.
    subtotal = calculate_cart_subtotal(cart)

    # 5. Calculate shipping.
    shipping_charge = calculate_shipping_charge(subtotal)

    return {
        "cart": cart,
        "address": address,
        "subtotal": subtotal,
        "shipping_charge": shipping_charge,
    }


def calculate_coupon_discount_amount(coupon, subtotal):
    """Calculate the rounded coupon discount amount for a subtotal."""

    if coupon.discount_type == Coupon.CouponMethod.PERCENTAGE:
        discount = subtotal * coupon.discount_value / Decimal("100")

        # Apply maximum discount limit, if configured.
        if coupon.maximum_discount is not None:
            discount = min(discount, coupon.maximum_discount)
    else:
        discount = coupon.discount_value

    # Discount cannot exceed the subtotal.
    discount = min(discount, subtotal)

    return discount.quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP,
    )


def calculate_coupon_discount(coupon_code, subtotal, user):

    # No coupon applied.
    if not coupon_code:
        return None, Decimal("0.00")

    # Find an active, non-deleted coupon.
    coupon = Coupon.objects.filter(
        code__iexact=coupon_code,
        is_active=True,
        is_deleted=False,
    ).first()

    if not coupon:
        raise ValidationError({
            "coupon_code": "Invalid coupon code."
        })

    # Count non-cancelled redemptions for usage limit checks.
    redemptions = CouponRedemption.objects.filter(
        coupon=coupon,
    ).exclude(
        order__order_status=Order.OrderStatus.CANCELLED,
    )

    if (
        coupon.total_usage_limit is not None
        and redemptions.count() >= coupon.total_usage_limit
    ):
        raise ValidationError({
            "coupon_code": "This coupon has reached its usage limit."
        })

    if coupon.per_user_limit is not None:
        user_coupon_redemption_count = redemptions.filter(
            order__user=user,
        ).count()

        if user_coupon_redemption_count >= coupon.per_user_limit:
            raise ValidationError({
                "coupon_user_per_limit": "You have reached the usage limit for this coupon."
            })

    now = timezone.now()

    # Check coupon validity period.
    if now < coupon.start_date:
        raise ValidationError({
            "coupon_code": "This coupon is not available yet."
        })

    if now > coupon.expiry_date:
        raise ValidationError({
            "coupon_code": "This coupon has expired."
        })

    # Check minimum order amount.
    if subtotal < coupon.minimum_order_amount:
        raise ValidationError({
            "coupon_code": (
                f"Minimum order amount of "
                f"₹{coupon.minimum_order_amount} is required."
            )
        })

    discount = calculate_coupon_discount_amount(coupon, subtotal)

    return coupon, discount


def get_available_coupons(user):
    """Return eligible coupons and estimated discounts for the user's cart."""

    cart = (
        Cart.objects
        .filter(user=user)
        .prefetch_related(
            "items__variant__product_colour__product",
        )
        .first()
    )

    if not cart or not cart.items.exists():
        return {
            "subtotal": Decimal("0.00"),
            "coupons": [],
        }

    errors = validate_cart(cart)

    if errors:
        raise ValidationError({
            "cart": errors
        })

    subtotal = calculate_cart_subtotal(cart)
    now = timezone.now()

    candidate_coupons = list(
        Coupon.objects.filter(
            is_active=True,
            is_deleted=False,
            start_date__lte=now,
            expiry_date__gte=now,
            minimum_order_amount__lte=subtotal,
        )
    )

    if not candidate_coupons:
        return {
            "subtotal": subtotal,
            "coupons": [],
        }

    redemption_stats = (
        CouponRedemption.objects
        .filter(coupon__in=candidate_coupons)
        .exclude(order__order_status=Order.OrderStatus.CANCELLED)
        .values("coupon_id")
        .annotate(
            total_redemptions=Count("id"),
            user_redemptions=Count(
                "id",
                filter=Q(order__user=user),
            ),
        )
    )

    stats_by_coupon = {
        row["coupon_id"]: row
        for row in redemption_stats
    }

    eligible_coupons = []

    for coupon in candidate_coupons:
        stats = stats_by_coupon.get(coupon.id)
        total_redemptions = stats["total_redemptions"] if stats else 0
        user_redemptions = stats["user_redemptions"] if stats else 0

        if (
            coupon.total_usage_limit is not None
            and total_redemptions >= coupon.total_usage_limit
        ):
            continue

        if (
            coupon.per_user_limit is not None
            and user_redemptions >= coupon.per_user_limit
        ):
            continue

        estimated_discount = calculate_coupon_discount_amount(coupon, subtotal)
        remaining_user_uses = (
            coupon.per_user_limit - user_redemptions
            if coupon.per_user_limit is not None
            else None
        )

        eligible_coupons.append({
            "id": coupon.id,
            "code": coupon.code,
            "discount_type": coupon.discount_type,
            "discount_value": coupon.discount_value,
            "minimum_order_amount": coupon.minimum_order_amount,
            "maximum_discount": coupon.maximum_discount,
            "expiry_date": coupon.expiry_date,
            "estimated_discount": estimated_discount,
            "remaining_user_uses": remaining_user_uses,
        })

    eligible_coupons.sort(
        key=lambda item: (
            -item["estimated_discount"],
            item["expiry_date"],
            item["code"],
        )
    )

    return {
        "subtotal": subtotal,
        "coupons": eligible_coupons,
    }


def get_checkout_summary(user, address_id, coupon_code=None):

    # 1. Get cart, address, subtotal and shipping.
    summary = get_checkout_base_summary(
        user=user,
        address_id=address_id,
    )

    subtotal = summary["subtotal"]
    shipping_charge = summary["shipping_charge"]

    # 2. Validate coupon and calculate discount.
    coupon, discount = calculate_coupon_discount(
        coupon_code=coupon_code,
        subtotal=subtotal,
        user=user
    )

    # 3. Calculate final payable amount.
    total_amount = (
        subtotal
        + shipping_charge
        - discount
    )

    # 4. Return checkout summary.
    return {
        "cart": summary["cart"],
        "address": summary["address"],
        "subtotal": subtotal,
        "coupon": coupon,
        "discount": discount,
        "shipping_charge": shipping_charge,
        "total_amount": total_amount,
    }
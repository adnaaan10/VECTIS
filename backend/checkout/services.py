from decimal import Decimal,ROUND_HALF_UP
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
    subtotal = sum(
        (
            item.variant.price_override
            if item.variant.price_override is not None
            else item.variant.product_colour.product.selling_price
        ) * item.quantity
        for item in cart.items.all()
    )

    # 5. Calculate shipping.
    shipping_charge = calculate_shipping_charge(subtotal)

    return {
        "cart": cart,
        "address": address,
        "subtotal": subtotal,
        "shipping_charge": shipping_charge,
    }




def calculate_coupon_discount(coupon_code, subtotal,user):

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

    user_coupon_redemption_count = CouponRedemption.objects.filter(order__user=user,coupon=coupon).exclude(
        order__order_status=Order.OrderStatus.CANCELLED).count()

    if coupon.per_user_limit is not None and user_coupon_redemption_count >= coupon.per_user_limit:
        raise ValidationError({
            "coupon_user_per_limit":"You have reached the usage limit for this coupon."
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

    # Calculate discount.
    if coupon.discount_type == Coupon.CouponMethod.PERCENTAGE:

        discount = (
            subtotal * coupon.discount_value / Decimal("100")
        )

        # Apply maximum discount limit, if configured.
        if coupon.maximum_discount is not None:
            discount = min(
                discount,
                coupon.maximum_discount
            )

    else:
        discount = coupon.discount_value

    # Discount cannot exceed the subtotal.
    discount = min(discount, subtotal)

    discount = discount.quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP
    )

    return coupon, discount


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
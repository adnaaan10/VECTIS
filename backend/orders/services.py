from django.db import transaction
from rest_framework.exceptions import ValidationError

from decimal import Decimal, ROUND_HALF_UP
from cart.models import Cart, CartItem
from cart.services import validate_cart
from products.models import ProductVariant
from users.models import Address
from coupons.models import Coupon
from .models import CouponRedemption, Order,OrderItem,OrderAddress
from .utils import generate_order_number
from django.utils import timezone

from decimal import Decimal

from checkout.services import (
    calculate_shipping_charge,
    calculate_coupon_discount,
)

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

    if payment_method != Order.PaymentMethod.COD:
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
        payment_status=Order.PaymentStatus.PENDING,
        order_status=Order.OrderStatus.PLACED,
        stock_reservation_status=Order.StockReservationStatus.ACTIVE,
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
        coupon_code_count_per_user=CouponRedemption.objects.filter(order__user__email=user.email,coupon=amounts["coupon"]).count()
        coupon_limit=Coupon.objects.get(code=amounts["coupon"]).per_user_limit
        if coupon_code_count_per_user >= coupon_limit:
            raise ValidationError({
                "coupon_user_per_limit":"this coupons limit is over. u cant use this coupon anymore"
            })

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

    # 10. Clear the purchased cart items.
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

    # 4. Validate the transition.
    if new_status not in allowed_transitions[order.order_status]:
        raise ValidationError({
            "order_status": (
                f"Cannot change order status from "
                f"{order.order_status} to {new_status}."
            )
        })

    # 5. Handle shipment through the existing stock service.
    if new_status == Order.OrderStatus.SHIPPED:
        return ship_order(order_id=order.id)

    # 6. Cancellation requires stock-release and coupon-release logic.
    if new_status == Order.OrderStatus.CANCELLED:
        return cancel_order(order_id=order.id,cancellation_reason=cancellation_reason)

    # 7. Update other statuses.
    order.order_status = new_status
    order.save(update_fields=[
        "order_status",
        "updated_at",
    ])

    return order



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

    else:
        # Recalculate amounts for the remaining items.
        recalculate_order_amounts(order)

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
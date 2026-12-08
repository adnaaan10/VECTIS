from products.models import ProductVariant

def validate_cart(cart):
    errors = []

    cart_items = cart.items.select_related(
        "variant",
        "variant__size",
        "variant__product_colour",
        "variant__product_colour__product",
    )

    if not cart_items.exists():
        errors.append({
            "message": "Your cart is empty."
        })

        return errors

    for item in cart_items:
        variant = item.variant
        product_colour = variant.product_colour
        product = product_colour.product

        if variant.status != ProductVariant.Status.ACTIVE:
            errors.append({
                "item_id": str(item.id),
                "message": f"{product.name}: variant is unavailable."
            })

        if (
            product.status != product.Status.ACTIVE
            or product.is_deleted ):
            errors.append({
                "item_id": str(item.id),
                "message": f"{product.name}: product is unavailable."
            })


        if not product_colour.is_active:
            errors.append({
                "item_id": str(item.id),
                "message": f"{product.name}: selected colour is unavailable."
            })

        if not variant.size.is_active:
            errors.append({
                "item_id": str(item.id),
                "message": f"{product.name}: selected size is unavailable."
            })

        if item.quantity > variant.available_stock:
            errors.append({
                "item_id": str(item.id),
                "message": (
                    f"{product.name}: only "
                    f"{variant.available_stock} units are available."
                )
            })

        if item.quantity > 10:
            errors.append({
                "item_id": str(item.id),
                "message": f"{product.name}: maximum quantity is 10."
            })
    return errors

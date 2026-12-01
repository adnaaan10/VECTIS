from django.db import transaction
from django.shortcuts import get_object_or_404

from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from cart.models import Cart, CartItem
from cart.serializers import (
    CartSerializer,
    AddCartItemSerializer,
    UpdateCartItemSerializer,
)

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
        product = variant.product_colour.product

        if variant.status != ProductVariant.Status.ACTIVE:
            errors.append({
                "item_id": str(item.id),
                "message": f"{product.name}: variant is unavailable."
            })

        if product.status != "ACTIVE":
            errors.append({
                "item_id": str(item.id),
                "message": f"{product.name}: product is unavailable."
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


class CartView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        cart, created = Cart.objects.get_or_create(
            user=request.user
        )

        serializer = CartSerializer(cart)

        return Response(serializer.data)


    def delete(self, request):
        cart = Cart.objects.filter(user=request.user).first()

        if cart:
            cart.items.all().delete()

        return Response(status=status.HTTP_204_NO_CONTENT)



class CartValidationView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        cart = Cart.objects.filter(
            user=request.user
        ).first()

        if not cart:
            return Response({
                "is_valid": False,
                "errors": ["Your cart is empty."]
            })

        errors = validate_cart(cart)

        return Response({
            "is_valid": len(errors) == 0,
            "errors": errors
        })

    

class CartItemView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = AddCartItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        variant_id = serializer.validated_data["variant_id"]
        quantity = serializer.validated_data["quantity"]

        with transaction.atomic():
            variant = get_object_or_404(
                ProductVariant.objects.select_for_update(),
                id=variant_id,
                status=ProductVariant.Status.ACTIVE,
                product_colour__product__status="ACTIVE",
                size__is_active=True,
            )

            cart, _ = Cart.objects.get_or_create(user=request.user)

            cart_item, created = CartItem.objects.get_or_create(
                cart=cart,
                variant=variant,
                defaults={"quantity": quantity},
            )

            if not created:
                new_quantity = cart_item.quantity + quantity

                if new_quantity > 10:
                    raise ValidationError({
                        "quantity": "You can add a maximum of 10 units of this variant."
                    })

                cart_item.quantity = new_quantity

            if cart_item.quantity > variant.available_stock:
                raise ValidationError({
                    "quantity": (
                        f"Only {variant.available_stock} units are available."
                    )
                })

            if not created:
                cart_item.save(update_fields=["quantity"])

        return Response(
            CartSerializer(cart).data,
            status=status.HTTP_201_CREATED
        )


    def patch(self, request, item_id):
        serializer = UpdateCartItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        quantity = serializer.validated_data["quantity"]

        with transaction.atomic():
            cart_item = get_object_or_404(
                CartItem.objects.filter(cart__user=request.user),
                id=item_id
            )

            variant = ProductVariant.objects.select_for_update().get(
                id=cart_item.variant_id
            )

            cart_item = CartItem.objects.select_for_update().get(
                id=item_id,
                cart__user=request.user
            )

            product = variant.product_colour.product

            if variant.status != ProductVariant.Status.ACTIVE:
                raise ValidationError("This product variant is unavailable.")

            if product.status != "ACTIVE":
                raise ValidationError("This product is unavailable.")

            if not variant.size.is_active:
                raise ValidationError("This product size is unavailable.")

            if quantity > 10:
                raise ValidationError({
                    "quantity": "Maximum quantity allowed is 10."
                })

            if quantity > variant.available_stock:
                raise ValidationError({
                    "quantity": (
                        f"Only {variant.available_stock} units are available."
                    )
                })

            cart_item.quantity = quantity
            cart_item.save(update_fields=["quantity"])

            cart = cart_item.cart

        return Response(CartSerializer(cart).data)


    def delete(self, request, item_id):
        cart_item = get_object_or_404(
            CartItem.objects.filter(
                cart__user=request.user
            ),
            id=item_id
        )

        cart = cart_item.cart
        cart_item.delete()

        return Response(
            CartSerializer(cart).data,
            status=status.HTTP_200_OK
        )
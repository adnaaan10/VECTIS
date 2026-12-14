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
from .services import validate_cart



class CartView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        cart, created = Cart.objects.get_or_create(
            user=request.user
        )

        serializer = CartSerializer(cart)

        return Response(serializer.data)


    def delete(self, request):
        with transaction.atomic():
            cart = Cart.objects.select_for_update().filter(
                user=request.user
            ).first()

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
            # 1. Get and lock the user's cart first.
            cart, _ = Cart.objects.get_or_create(user=request.user)

            cart = Cart.objects.select_for_update().get(
                id=cart.id
            )

            # 2. Find or create the cart item.
            cart_item = CartItem.objects.select_for_update().filter(
                cart=cart,
                variant_id=variant_id,
            ).first()

            # 3. Lock the product variant.
            variant = get_object_or_404(
                ProductVariant.objects.select_for_update(),
                id=variant_id,
                status=ProductVariant.Status.ACTIVE,
                product_colour__is_active=True,
                product_colour__product__status="ACTIVE",
                product_colour__product__is_deleted=False,
                size__is_active=True,
            )

            if cart_item:
                new_quantity = cart_item.quantity + quantity

                if new_quantity > 10:
                    raise ValidationError({
                        "quantity": "You can only add a maximum of 10 units of this variant to the cart."
                    })

                cart_item.quantity = new_quantity
            else:
                cart_item = CartItem(
                    cart=cart,
                    variant=variant,
                    quantity=quantity,
                )

            if cart_item.quantity > variant.available_stock:
                raise ValidationError({
                    "quantity": f"Only {variant.available_stock} units are available."
                })

            cart_item.save()

        return Response(
            CartSerializer(cart).data,
            status=status.HTTP_201_CREATED
        )


    def patch(self, request, item_id):
        serializer = UpdateCartItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        quantity = serializer.validated_data["quantity"]

        with transaction.atomic():
            # 1. Lock the user's cart first.
            cart = get_object_or_404(
                Cart.objects.select_for_update(),
                user=request.user,
            )

            # 2. Retrieve the cart item.
            cart_item = get_object_or_404(
                CartItem.objects.select_for_update(),
                id=item_id,
                cart=cart,
            )

            # 3. Lock the product variant.
            variant = get_object_or_404(
                ProductVariant.objects.select_for_update(),
                id=cart_item.variant_id,
            )

            product = variant.product_colour.product

            if variant.status != ProductVariant.Status.ACTIVE:
                raise ValidationError("This product variant is unavailable.")

            if (
                product.status != product.Status.ACTIVE
                or product.is_deleted
            ):
                raise ValidationError("This product is unavailable.")

            if not variant.product_colour.is_active:
                raise ValidationError("This product colour is unavailable.")

            if not variant.size.is_active:
                raise ValidationError("This product size is unavailable.")

            if quantity > 10:
                raise ValidationError({
                    "quantity": "Maximum quantity allowed is 10."
                })

            if quantity > variant.available_stock:
                raise ValidationError({
                    "quantity": f"Only {variant.available_stock} units are available."
                })

            cart_item.quantity = quantity
            cart_item.save(update_fields=["quantity"])

        return Response(CartSerializer(cart).data)

    def delete(self, request, item_id):
        with transaction.atomic():
            # 1. Lock the user's cart first.
            cart = get_object_or_404(
                Cart.objects.select_for_update(),
                user=request.user,
            )

            # 2. Lock and retrieve the cart item.
            cart_item = get_object_or_404(
                CartItem.objects.select_for_update(),
                id=item_id,
                cart=cart,
            )

            cart_item.delete()

        return Response(
            CartSerializer(cart).data,
            status=status.HTTP_200_OK,
        )
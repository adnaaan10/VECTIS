from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status

from django.shortcuts import get_object_or_404

from .models import Wishlist, WishlistItem
from .serializers import (
    WishlistSerializer,
    AddWishlistItemSerializer)
from products.models import Product


class WishlistView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        wishlist, _ = Wishlist.objects.get_or_create(
            user=request.user
        )

        serializer = WishlistSerializer(wishlist)

        return Response(serializer.data)



class WishlistItemView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = AddWishlistItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        product_id = serializer.validated_data["product_id"]

        product = get_object_or_404(
            Product,
            id=product_id,
            status="ACTIVE"
        )

        wishlist, _ = Wishlist.objects.get_or_create(
            user=request.user
        )

        wishlist_item, created = WishlistItem.objects.get_or_create(
            wishlist=wishlist,
            product=product
        )

        return Response(
            WishlistSerializer(wishlist).data,
            status=(
                status.HTTP_201_CREATED
                if created
                else status.HTTP_200_OK
            )
        )


    def delete(self, request, item_id):
        wishlist_item = get_object_or_404(
            WishlistItem.objects.filter(
                wishlist__user=request.user
            ),
            id=item_id
        )

        wishlist = wishlist_item.wishlist
        wishlist_item.delete()

        return Response(
            WishlistSerializer(wishlist).data,
            status=status.HTTP_200_OK
        )
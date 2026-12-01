from rest_framework import serializers

from wishlist.models import Wishlist, WishlistItem
from products.serializers import PublicProductSerializer


class WishlistItemSerializer(serializers.ModelSerializer):

    product = PublicProductSerializer(read_only=True)

    class Meta:
        model = WishlistItem
        fields = [
            "id",
            "product",
            "added_at",
        ]


class WishlistSerializer(serializers.ModelSerializer):

    items = WishlistItemSerializer(many=True, read_only=True)

    class Meta:
        model = Wishlist
        fields = [
            "id",
            "items",
            "created_at",
            "updated_at",
        ]


class AddWishlistItemSerializer(serializers.Serializer):

    product_id = serializers.UUIDField()
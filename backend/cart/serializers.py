from rest_framework import serializers

from cart.models import Cart, CartItem
from products.models import Product, ProductColour
from products.serializers import PublicProductVariantSerializer
from cloudinary.utils import cloudinary_url


class CartProductSerializer(serializers.ModelSerializer):

    brand_name = serializers.CharField(
        source="brand.name",
        read_only=True
    )

    class Meta:
        model = Product

        fields = [
            "id",
            "name",
            "slug",
            "brand_name",
        ]


class CartColourSerializer(serializers.ModelSerializer):

    image_url = serializers.SerializerMethodField()

    class Meta:
        model = ProductColour

        fields = [
            "id",
            "colour_name",
            "colour_code",
            "image_url",
        ]

    def get_image_url(self, obj):
        images = list(obj.images.all())

        if not images:
            return None

        primary_image = next(
            (image for image in images if image.is_primary),
            images[0]
        )

        if not primary_image.image_public_id:
            return None

        return cloudinary_url(
            primary_image.image_public_id,
            secure=True
        )[0]


class CartItemSerializer(serializers.ModelSerializer):

    product = serializers.SerializerMethodField()
    colour = serializers.SerializerMethodField()
    variant = serializers.SerializerMethodField()
    item_subtotal = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = [
            "id",
            "product",
            "colour",
            "variant",
            "quantity",
            "item_subtotal",
            "added_at",
        ]

    def get_product(self, obj):
        product = obj.variant.product_colour.product

        return CartProductSerializer(product).data

    def get_colour(self, obj):
        return CartColourSerializer(
            obj.variant.product_colour
        ).data

    def get_variant(self, obj):
        return PublicProductVariantSerializer(
            obj.variant
        ).data

    def get_item_subtotal(self, obj):
        price = (
            obj.variant.price_override
            if obj.variant.price_override is not None
            else obj.variant.product_colour.product.selling_price
        )

        return price * obj.quantity


class CartSerializer(serializers.ModelSerializer):

    items = CartItemSerializer(many=True, read_only=True)
    subtotal = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = [
            "id",
            "items",
            "subtotal",
            "created_at",
            "updated_at",
        ]

    def get_subtotal(self, obj):
        return sum(
            (
                item.variant.price_override
                if item.variant.price_override is not None
                else item.variant.product_colour.product.selling_price
            ) * item.quantity
            for item in obj.items.all()
        )


class AddCartItemSerializer(serializers.Serializer):

    variant_id = serializers.UUIDField()

    quantity = serializers.IntegerField(
         min_value=1,
        max_value=10,
        default=1
    )


class UpdateCartItemSerializer(serializers.Serializer):

    quantity = serializers.IntegerField(
        min_value=1,
        max_value=10
    )
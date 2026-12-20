from rest_framework import serializers
import re
import cloudinary.utils

from PIL import Image, UnidentifiedImageError

from .models import (
    Product,
    ProductCategory,
    ProductColour,
    ProductColourImage,
    ProductVariant,
)

from catalog.models import Size
from catalog.serializers import PublicSizeSerializer,PublicCategorySerializer


class ProductSerializer(serializers.ModelSerializer):

    brand_name = serializers.CharField(
        source="brand.name",
        read_only=True
    )

    primary_image = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id",
            "brand",
            "brand_name",
            "name",
            "slug",
            "model",
            "short_description",
            "description",
            "regular_price",
            "selling_price",
            "upper_material",
            "sole_material",
            "country_of_origin",
            "status",
            "is_featured",
            "is_deleted",
            "created_at",
            "updated_at",
            "primary_image"
        ]
        read_only_fields = [
            "id",
            "slug",
            "status",
            "is_deleted",
            "created_at",
            "updated_at",
            "primary_image",
        ]


    def validate_name(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Product name cannot be empty."
            )

        return value


    def validate_brand(self, value):

        if not value.is_active:
            if self.instance is None or self.instance.brand_id != value.id:
                raise serializers.ValidationError(
                    "You cannot select an inactive brand."
                )

        return value

    

    def validate(self, attrs):

        regular_price = attrs.get(
            "regular_price",
            getattr(self.instance, "regular_price", None)
        )

        selling_price = attrs.get(
            "selling_price",
            getattr(self.instance, "selling_price", None)
        )

        if regular_price is not None and regular_price <= 0:
            raise serializers.ValidationError({
                "regular_price": "Regular price must be greater than zero."
            })

        if selling_price is not None and selling_price <= 0:
            raise serializers.ValidationError({
                "selling_price": "Selling price must be greater than zero."
            })

        if (
            regular_price is not None
            and selling_price is not None
            and selling_price > regular_price
        ):
            raise serializers.ValidationError({
                "selling_price": "Selling price cannot exceed regular price."
            })


        name = attrs.get("name",getattr(self.instance, "name", None))

        brand = attrs.get("brand",getattr(self.instance, "brand", None))

        if name and brand:
            products = Product.objects.filter(brand=brand,name__iexact=name)

            if self.instance:
                products = products.exclude(pk=self.instance.pk)

            if products.exists():
                raise serializers.ValidationError({
                    "name": "A product with this name already exists for this brand."
                })


        return attrs

    def get_primary_image(self, obj):
        for colour in obj.colours.all():
            for image in colour.images.all():
                if image.is_primary:
                    return cloudinary.utils.cloudinary_url(
                        image.image_public_id,
                        secure=True
                    )[0]

        return None



class ProductCategorySerializer(serializers.ModelSerializer):

    class Meta:
        model = ProductCategory
        fields = [
            "id",
            "product",
            "category",
        ]
        read_only_fields = ["id"]
        validators = []


    def validate_category(self, value):

        if not value.is_active:
            raise serializers.ValidationError(
                "You cannot assign an inactive category to a product."
            )

        return value


    def validate(self, attrs):

        product = attrs.get(
            "product",
            getattr(self.instance, "product", None)
        )

        category = attrs.get(
            "category",
            getattr(self.instance, "category", None)
        )

        if product and category:

            existing = ProductCategory.objects.filter(
                product=product,
                category=category
            )

            if self.instance:
                existing = existing.exclude(pk=self.instance.pk)

            if existing.exists():
                raise serializers.ValidationError({
                    "category": "This category is already assigned to this product."
                })

        return attrs



class ProductColourSerializer(serializers.ModelSerializer):

    class Meta:
        model = ProductColour
        fields = [
            "id",
            "product",
            "colour_name",
            "colour_code",
            "is_active",
            "created_at",
        ]

        read_only_fields = [
            "id",
            "created_at",
        ]
        validators =[]


    def validate_colour_name(self, value):

        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Colour name cannot be empty."
            )

        return value


    def validate_colour_code(self, value):

        if not re.fullmatch(r"#[0-9A-Fa-f]{6}", value):
            raise serializers.ValidationError(
                "Enter a valid hexadecimal colour code (e.g. #000000)."
            )

        return value.upper()


    def validate(self, attrs):

        product = attrs.get(
            "product",
            getattr(self.instance, "product", None)
        )

        colour_name = attrs.get(
            "colour_name",
            getattr(self.instance, "colour_name", None)
        )

        if product and colour_name:

            existing = ProductColour.objects.filter(
                product=product,
                colour_name__iexact=colour_name
            )

            if self.instance:
                existing = existing.exclude(pk=self.instance.pk)

            if existing.exists():
                raise serializers.ValidationError({
                    "colour_name": "This colour already exists for this product."
                })

        return attrs




class ProductColourImageSerializer(serializers.ModelSerializer):

    image = serializers.ImageField(
        write_only=True,
        required=True
    )

    image_url = serializers.SerializerMethodField()

    class Meta:
        model = ProductColourImage

        fields = [
            "id",
            "product_colour",
            "image",
            "image_url",
            "is_primary",
            "display_order",
            "created_at",
        ]

        read_only_fields = [
            "id",
            "image_url",
            "created_at",
        ]

        validators =[]

    def get_image_url(self, obj):

        if not obj.image_public_id:
            return None

        return cloudinary.utils.cloudinary_url(
            obj.image_public_id,
            secure=True
        )[0]


    def validate_image(self, value):

        if value is None:
            return value

        max_size = 5 * 1024 * 1024

        if value.size > max_size:
            raise serializers.ValidationError(
                "Image size must not exceed 5 MB."
            )

        try:
            image = Image.open(value)
            image.verify()

            image_format = image.format

        except (UnidentifiedImageError, OSError, ValueError):
            raise serializers.ValidationError(
                "Upload a valid image file."
            )

        allowed_formats = ["JPEG", "PNG", "WEBP"]

        if image_format not in allowed_formats:
            raise serializers.ValidationError(
                "Only JPG, JPEG, PNG and WEBP images are allowed."
            )

        value.seek(0)

        return value


    def validate(self, attrs):

        product_colour = attrs.get(
            "product_colour",
            self.instance.product_colour if self.instance else None
        )

        is_primary = attrs.get(
            "is_primary",
            self.instance.is_primary if self.instance else False
        )

        # Check duplicate primary only when creating a new image.
        if self.instance is None and is_primary and product_colour:

            queryset = ProductColourImage.objects.filter(
                product_colour=product_colour,
                is_primary=True
            )

            if queryset.exists():
                raise serializers.ValidationError({
                    "is_primary": (
                        "This product colour already has a primary image."
                    )
                })

        return attrs


class ProductColourImageReorderSerializer(serializers.Serializer):

    product_colour = serializers.UUIDField()

    image_ids = serializers.ListField(
        child=serializers.UUIDField(),
        allow_empty=False,
    )

    def validate_image_ids(self, value):
        if len(value) != len(set(value)):
            raise serializers.ValidationError(
                "Duplicate image IDs are not allowed."
            )

        return value


class ProductVariantSerializer(serializers.ModelSerializer):

    available_stock = serializers.ReadOnlyField()

    class Meta:
        model = ProductVariant

        fields = [
            "id",
            "product_colour",
            "size",
            "sku",
            "price_override",
            "stock_quantity",
            "reserved_quantity",
            "available_stock",
            "status",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "product_colour",
            "size",
            "sku",
            "reserved_quantity",
            "available_stock",
            "created_at",
            "updated_at",
        ]

        validators =[]


    def validate_price_override(self, value):

        if value is not None and value <= 0:
            raise serializers.ValidationError(
                "Price override must be greater than zero."
            )

        return value

    def validate_stock_quantity(self, value):
        if self.instance and value < self.instance.reserved_quantity:
            raise serializers.ValidationError(
                "Stock quantity cannot be less than reserved quantity."
            )

        return value

    def validate(self, attrs):

        if "status" in attrs:
            raise serializers.ValidationError({
                "status": "Use the dedicated status endpoint to change variant status."
            })

        return attrs



class ProductVariantBulkCreateSerializer(serializers.Serializer):
    sizes = serializers.PrimaryKeyRelatedField(
        queryset=Size.objects.filter(is_active=True),
        many=True,
    )

    def validate_sizes(self, value):
        if not value:
            raise serializers.ValidationError(
                "Select at least one size."
            )

        size_ids = [size.id for size in value]

        if len(size_ids) != len(set(size_ids)):
            raise serializers.ValidationError(
                "Duplicate sizes are not allowed."
            )

        return value



class PublicProductVariantSerializer(serializers.ModelSerializer):

    size = PublicSizeSerializer(read_only=True)

    available_stock = serializers.IntegerField(read_only=True)

    final_price = serializers.SerializerMethodField()

    is_available = serializers.SerializerMethodField()

    class Meta:
        model = ProductVariant
        fields = [
            "id",
            "size",
            "sku",
            "final_price",
            "available_stock",
            "is_available",
        ]

    def get_final_price(self, obj):
        return obj.price_override or obj.product_colour.product.selling_price

    def get_is_available(self, obj):
        return obj.available_stock > 0



class PublicProductColourImageSerializer(serializers.ModelSerializer):

    image_url = serializers.SerializerMethodField()

    class Meta:
        model = ProductColourImage
        fields = [
            "id",
            "image_url",
            "is_primary",
            "display_order",
        ]

    def get_image_url(self, obj):
        if not obj.image_public_id:
            return None

        return cloudinary.utils.cloudinary_url(
            obj.image_public_id,
            secure=True
        )[0]



class PublicProductColourSerializer(serializers.ModelSerializer):

    images = PublicProductColourImageSerializer(
        many=True,
        read_only=True
    )

    variants = PublicProductVariantSerializer(
        many=True,
        read_only=True
    )

    class Meta:
        model = ProductColour
        fields = [
            "id",
            "colour_name",
            "colour_code",
            "images",
            "variants",
        ]


class PublicProductCategorySerializer(serializers.ModelSerializer):
    category = PublicCategorySerializer(read_only=True)

    class Meta:
        model = ProductCategory
        fields = ["category"]

class PublicProductSerializer(serializers.ModelSerializer):

    brand_name = serializers.CharField(
        source="brand.name",
        read_only=True
    )

    categories = PublicProductCategorySerializer(
        source="product_categories",
        many=True,
        read_only=True
    )

    colours = PublicProductColourSerializer(
        many=True,
        read_only=True
    )

    discount_percentage = serializers.SerializerMethodField()

    primary_image = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id",
            "name",
            "slug",
            "brand_name",
            "model",
            "short_description",
            "description",
            "regular_price",
            "selling_price",
            "discount_percentage",
            "upper_material",
            "sole_material",
            "country_of_origin",
            "is_featured",
            "categories",
            "colours",
            "primary_image",
        ]

    def get_discount_percentage(self, obj):
        
        if not obj.regular_price or not obj.selling_price:
            return 0
        
        if obj.regular_price <= 0:
            return 0

        discount = (
            (obj.regular_price - obj.selling_price)
            / obj.regular_price
        ) * 100

        return round(discount)

    def get_primary_image(self, obj):
        for colour in obj.colours.all():
            for image in colour.images.all():
                if image.is_primary:
                    return cloudinary.utils.cloudinary_url(
                        image.image_public_id,
                        secure=True
                    )[0]

        return None



class FeaturedProductSerializer(PublicProductSerializer):

    class Meta(PublicProductSerializer.Meta):
        fields =[
            "id",
            "name",
            "brand_name",
            "model",
            "regular_price",
            "selling_price",
            "discount_percentage",
            "is_featured",
            "primary_image",
        ]


    
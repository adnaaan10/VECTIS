from rest_framework import serializers
from .models import Brand,Category,Size
from PIL import Image,UnidentifiedImageError
import cloudinary.utils


class BrandSerializer(serializers.ModelSerializer):

    logo = serializers.ImageField(
        write_only = True,
        required = False,
        allow_null =True
    )

    remove_logo = serializers.BooleanField(
        write_only=True,
        required=False,
        default=False
    )

    logo_url = serializers.SerializerMethodField()

    class Meta:
        model = Brand
        fields = [
            "id",
            "name",
            "logo",
            "logo_url",
            "remove_logo",
            "description",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "logo_url",
            "is_active",
            "created_at",
            "updated_at",
        ]


    def get_logo_url(self, obj):

        if not obj.logo_public_id:
            return None

        return cloudinary.utils.cloudinary_url(
            obj.logo_public_id,
            secure=True
        )[0]

    def validate_name(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Brand name cannot be empty."
            )

        queryset = Brand.objects.filter(name__iexact=value)

        # Exclude the current brand during updates.
        if self.instance:
            queryset = queryset.exclude(pk=self.instance.pk)

        if queryset.exists():
            raise serializers.ValidationError(
                "A brand with this name already exists."
            )

        return value

    def validate_logo(self, value):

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
                "Only JPG, JPEG, and WEBP images are allowed."
            )

        value.seek(0)

        return value


    def validate(self, attrs):
        if "logo" in attrs and attrs.get("remove_logo"):
            raise serializers.ValidationError(
                "You cannot upload and remove a logo at the same time."
            )

        return attrs


class BrandStatusSerializer(serializers.ModelSerializer):

    class Meta:
        model = Brand
        fields = ["is_active"]


class CategorySerializer(serializers.ModelSerializer):

    image = serializers.ImageField(
            write_only = True,
            required = False,
            allow_null =True
        )
    
    remove_image = serializers.BooleanField(
            write_only=True,
            required=False,
            default=False
        )
    
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = [
            "id",
            "name",
            "code",
            "image",
            "image_url",
            "remove_image",
            "description",
            "is_active",
            "created_at",
            "updated_at"
        ]

        read_only_fields = ["id","code","is_active","created_at","updated_at","image_url"]


    def get_image_url(self, obj):
    
            if not obj.image_public_id:
                return None
    
            return cloudinary.utils.cloudinary_url(
                obj.image_public_id,
                secure=True
            )[0]
    
    def validate_name(self,value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError("category name cannot be empty.")


        queryset = Category.objects.filter(name__iexact=value)

        if self.instance:
            queryset = queryset.exclude(
                pk = self.instance.pk
            )

        if queryset.exists():
            raise serializers.ValidationError("A category with this name already exist.")

        return value


    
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
                "Only JPG, JPEG, and WEBP images are allowed."
            )

        value.seek(0)

        return value


    def validate(self, attrs):
        if "image" in attrs and attrs.get("remove_image"):
            raise serializers.ValidationError(
                "You cannot upload and remove a category image at the same time."
            )

        return attrs


    def create(self, validated_data):

        name = validated_data["name"]

        special_code = {
            "turf":"TF"
        }

        base_code = special_code.get(
            name.lower(),
            "".join(
                word[0].upper()
                for word in name.split()
            ))

        code = base_code
        count = 0

        while Category.objects.filter(code=code).exists():
            count+=1
            code = f"{base_code}{count}"

        validated_data["code"] = code

        return super().create(validated_data)


class CategoryStatusSerializer(serializers.ModelSerializer):

    class Meta:
        model = Category
        fields = ["is_active"]



class SizeSerializer(serializers.ModelSerializer):

    class Meta:
        model = Size
        fields = [
            "id",
            "size_uk",
            "is_active",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "is_active",
            "created_at",
            "updated_at",
        ]

    def validate_size_uk(self, value):

        if value <= 0:
            raise serializers.ValidationError(
                "UK shoe size must be greater than zero."
            )

        queryset = Size.objects.filter(size_uk=value)

        if self.instance:
            queryset = queryset.exclude(
                pk=self.instance.pk
            )

        if queryset.exists():
            raise serializers.ValidationError(
                "This UK shoe size already exists."
            )

        return value


class SizeStatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = Size
        fields = ["is_active"]   




class PublicBrandSerializer(serializers.ModelSerializer):
    logo_url = serializers.SerializerMethodField()

    class Meta:
        model = Brand
        fields = [
            "id",
            "name",
            "logo_url",
            "description",
        ]

    def get_logo_url(self, obj):
        if not obj.logo_public_id:
            return None

        return cloudinary.utils.cloudinary_url(
            obj.logo_public_id,
            secure=True
        )[0]


class PublicCategorySerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = [
            "id",
            "name",
            "code",
            "image_url",
            "description",
        ]

    def get_image_url(self, obj):
        if not obj.image_public_id:
            return None

        return cloudinary.utils.cloudinary_url(
            obj.image_public_id,
            secure=True
        )[0]



class PublicSizeSerializer(serializers.ModelSerializer):

    class Meta:
        model = Size
        fields = [
            "id",
            "size_uk",
        ]
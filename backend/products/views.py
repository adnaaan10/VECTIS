from rest_framework import viewsets,mixins,generics
from rest_framework.permissions import IsAdminUser,AllowAny
from rest_framework.filters import SearchFilter, OrderingFilter

from django.utils.text import slugify
import uuid

from catalog.pagination import CatalogPagination
from .pagination import CustomerProductPagination

from rest_framework import status
from rest_framework.response import Response
from django.db import IntegrityError
from rest_framework.decorators import action
from django.shortcuts import get_object_or_404
from django.utils import timezone



from django.db.models import (
    Prefetch,
)


import logging

from .models import Product,ProductCategory,ProductColour,ProductColourImage,ProductVariant
from .serializers import (ProductSerializer,
                          ProductCategorySerializer,
                          ProductColourSerializer,
                          ProductColourImageSerializer,
                          ProductColourImageReorderSerializer,
                          ProductVariantSerializer,
                          ProductVariantBulkCreateSerializer,
                          PublicProductSerializer,
                          FeaturedProductSerializer,
                          )


from django.db import transaction

from rest_framework.parsers import MultiPartParser, FormParser, JSONParser

from common.services.cloudinary_service import (
    upload_image,
    delete_image,
)



logger = logging.getLogger(__name__)


class ProductViewSet(viewsets.ModelViewSet):

    serializer_class = ProductSerializer

    permission_classes = [IsAdminUser]

    http_method_names = [
        "get",
        "post",
        "patch",
        "head",
        "options",
    ]

    filter_backends = [SearchFilter, OrderingFilter]

    search_fields = [
        "name",
        "model",
        "slug",
        "brand__name",
    ]

    ordering_fields = [
        "name",
        "regular_price",
        "selling_price",
        "created_at",
        "updated_at",
    ]

    ordering = ["-created_at"]

    pagination_class = CatalogPagination


    def get_queryset(self):

        primary_images=ProductColourImage.objects.filter(is_primary=True)

        return Product.objects.select_related(
            "brand"
        ).filter(
            is_deleted=False
        ).prefetch_related(
            "colours",
            Prefetch("colours__images",queryset=primary_images)
        )


    def create(self, request, *args, **kwargs):

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            product = serializer.save()

        except IntegrityError:

            logger.exception(
                "Product creation failed due to database constraint."
            )

            return Response(
                {
                    "message": "A product with this name already exists for this brand."
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        except Exception:

            logger.exception("Product creation failed.")

            return Response(
                {
                    "message": "Unable to create product. Please try again."
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        response_serializer = self.get_serializer(product)

        return Response(
            {
                "message": "Product created successfully.",
                "product": response_serializer.data
            },
            status=status.HTTP_201_CREATED
        )


    @action(detail=True, methods=["patch"], url_path="soft-delete")
    def soft_delete(self, request, pk=None):

        product = self.get_object()

        product.is_deleted = True
        product.save(update_fields=["is_deleted", "updated_at"])

        logger.info("Product '%s' soft-deleted successfully.", product.name)

        return Response(
            {"message": "Product deleted successfully."},
            status=status.HTTP_200_OK
        )


    @action(detail=False, methods=["get"], url_path="deleted")
    def deleted_products(self, request):

        queryset = Product.objects.select_related("brand").filter(
            is_deleted=True
        )

        queryset = self.filter_queryset(queryset)

        page = self.paginate_queryset(queryset)

        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)

        serializer = self.get_serializer(queryset, many=True)

        return Response(serializer.data)


    @action(detail=True, methods=["patch"], url_path="restore")
    def restore(self, request, pk=None):

        try:
            product = Product.objects.get(
                pk=pk,
                is_deleted=True
            )
        except Product.DoesNotExist:
            return Response(
                {"message": "Deleted product not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        product.is_deleted = False
        product.save(update_fields=["is_deleted", "updated_at"])

        logger.info("Product '%s' restored successfully.", product.name)

        return Response(
            {"message": "Product restored successfully."},
            status=status.HTTP_200_OK
        )

    
    @action(detail=True, methods=["patch"], url_path="deactivate")
    def deactivate(self, request, pk=None):

        product = self.get_object()

        if product.status != Product.Status.ACTIVE:
            return Response(
                {"message": "Only active products can be deactivated."},
                status=status.HTTP_400_BAD_REQUEST
            )

        product.status = Product.Status.INACTIVE
        product.save(update_fields=["status", "updated_at"])

        logger.info("Product '%s' deactivated successfully.", product.name)

        return Response(
            {"message": "Product deactivated successfully."},
            status=status.HTTP_200_OK
        )

    
    def get_publish_errors(self, product):

        errors = {}

        # Check whether the brand is active
        if not product.brand.is_active:
            errors["brand"] = "The selected brand is inactive."

        # Check whether the product has at least one active category
        if not product.product_categories.filter(
            category__is_active=True
        ).exists():
            errors["categories"] = "Add at least one active category."

        # Get active colours
        active_colours = product.colours.filter(is_active=True)

        if not active_colours.exists():
            errors["colours"] = "Add at least one active colour."

        # Check images and primary images for every active colour
        for colour in active_colours:

            images = colour.images.all()

            if not images.exists():
                errors[f"colour_{colour.id}_images"] = (
                    f"Add at least one image for {colour.colour_name}."
                )

            elif images.filter(is_primary=True).count() != 1:
                errors[f"colour_{colour.id}_primary_image"] = (
                    f"Select exactly one primary image for {colour.colour_name}."
                )

        # Check whether at least one active variant exists
        has_active_variant = product.colours.filter(
            is_active=True,
            variants__status=ProductVariant.Status.ACTIVE,
            variants__size__is_active=True
        ).exists()

        if not has_active_variant:
            errors["variants"] = "Add at least one active variant with an active size."

        return errors



    @action(detail=True, methods=["patch"], url_path="publish")
    def publish(self, request, pk=None):

        product = self.get_object()

        if product.status != Product.Status.DRAFT:
            return Response(
                {"message": "Only draft products can be published."},
                status=status.HTTP_400_BAD_REQUEST
            )

        errors = self.get_publish_errors(product)

        if errors:
            return Response(
                {
                    "message": "Product is not ready for publishing.",
                    "errors": errors
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        product.status = Product.Status.ACTIVE
        product.save(update_fields=["status", "updated_at"])

        logger.info("Product '%s' published successfully.", product.name)

        return Response(
            {"message": "Product published successfully."},
            status=status.HTTP_200_OK
        )


        
    @action(detail=True, methods=["patch"], url_path="reactivate")
    def reactivate(self, request, pk=None):

        product = self.get_object()

        if product.status != Product.Status.INACTIVE:
            return Response(
                {"message": "Only inactive products can be reactivated."},
                status=status.HTTP_400_BAD_REQUEST
            )

        errors = self.get_publish_errors(product)

        if errors:
            return Response(
                {
                    "message": "Product is not ready for reactivation.",
                    "errors": errors
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        product.status = Product.Status.ACTIVE
        product.save(update_fields=["status", "updated_at"])

        logger.info("Product '%s' reactivated successfully.", product.name)

        return Response(
            {"message": "Product reactivated successfully."},
            status=status.HTTP_200_OK
        )





class ProductCategoryViewSet(viewsets.ModelViewSet):

    queryset = ProductCategory.objects.select_related(
        "product",
        "category"
    ).filter(product__is_deleted=False)

    serializer_class = ProductCategorySerializer
    permission_classes = [IsAdminUser]

    http_method_names = [
        "get",
        "post",
        "delete",
        "head",
        "options",
    ]

    filter_backends = [SearchFilter, OrderingFilter]

    search_fields = [
        "product__name",
        "category__name",
    ]

    ordering_fields = [
        "product__name",
        "category__name",
    ]

    pagination_class = CatalogPagination


    def get_queryset(self):
        queryset = super().get_queryset()

        product_id = self.request.query_params.get("product")

        if product_id:
            queryset = queryset.filter(product_id=product_id)

        return queryset




class ProductColourViewSet(viewsets.ModelViewSet):

    queryset = ProductColour.objects.select_related(
        "product"
    ).filter(
        product__is_deleted=False
    )

    serializer_class = ProductColourSerializer
    permission_classes = [IsAdminUser]

    http_method_names = [
        "get",
        "post",
        "patch",
        "head",
        "options",
    ]

    filter_backends = [SearchFilter, OrderingFilter]

    search_fields = [
        "colour_name",
        "product__name",
    ]

    ordering_fields = [
        "colour_name",
        "created_at",
    ]

    pagination_class = CatalogPagination

    def get_queryset(self):
        queryset = super().get_queryset()

        product_id = self.request.query_params.get("product")

        if product_id:
            queryset = queryset.filter(product_id=product_id)

        return queryset


    def update(self, request, *args, **kwargs):

        if "product" in request.data:
            return Response(
                {
                    "message": "You cannot change the product of an existing colour."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return super().update(request, *args, **kwargs)


    
class ProductColourImageViewSet(viewsets.ModelViewSet):

    queryset = ProductColourImage.objects.select_related(
        "product_colour",
        "product_colour__product"
    ).filter(
        product_colour__product__is_deleted=False
    )

    serializer_class = ProductColourImageSerializer
    permission_classes = [IsAdminUser]

    parser_classes = [MultiPartParser, FormParser, JSONParser]

    http_method_names = [
        "get",
        "post",
        "patch",
        "delete",
        "head",
        "options",
    ]

    filter_backends = [SearchFilter, OrderingFilter]

    search_fields = [
        "product_colour__colour_name",
        "product_colour__product__name",
    ]

    ordering_fields = [
        "display_order",
        "created_at",
    ]
    pagination_class = CatalogPagination


    def get_queryset(self):
        queryset = super().get_queryset()

        product_colour_id = self.request.query_params.get("product_colour")

        if product_colour_id:
            queryset = queryset.filter(
                product_colour_id=product_colour_id
            )

        return queryset


    def cleanup_uploaded_image(self, uploaded_image):
        if not uploaded_image:
            return

        try:
            delete_image(uploaded_image["public_id"])
        except Exception:
            logger.exception("Failed to clean up uploaded product colour image.")


    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        image = serializer.validated_data.pop("image")
        product_colour = serializer.validated_data["product_colour"]

        uploaded_image = None

        try:
            uploaded_image = upload_image(
                image=image,
                folder="vectis/products/colours",
                transformation=[
                    {
                        "width": 1200,
                        "height": 1200,
                        "crop": "limit",
                    }
                ],
            )

            with transaction.atomic():

                # Lock the parent colour to prevent concurrent first-image uploads.
                ProductColour.objects.select_for_update().get(
                    pk=product_colour.pk
                )

                has_images = ProductColourImage.objects.filter(
                    product_colour=product_colour
                ).exists()

                is_primary = serializer.validated_data.get(
                    "is_primary",
                    False
                )

                last_display_order = (
                    ProductColourImage.objects
                    .filter(product_colour=product_colour)
                    .order_by("-display_order")
                    .values_list("display_order", flat=True)
                    .first()
                )

                next_display_order = (
                    0 if last_display_order is None else last_display_order + 1
                )

                # Automatically make the first image primary.
                if not has_images:
                    is_primary = True

                product_colour_image = serializer.save(
                    image_public_id=uploaded_image["public_id"],
                    is_primary=is_primary,
                    display_order=next_display_order,
                )

            logger.info(
                "Product colour image uploaded successfully. Image ID: %s",
                product_colour_image.id,
            )

            return Response(
                {
                    "message": "Product colour image uploaded successfully.",
                    "image": self.get_serializer(product_colour_image).data,
                },
                status=status.HTTP_201_CREATED,
            )

        except IntegrityError:
            self.cleanup_uploaded_image(uploaded_image)
            logger.warning("Duplicate product colour image operation.")

            return Response(
                {"message": "Unable to save the product colour image."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        except Exception:
            self.cleanup_uploaded_image(uploaded_image)
            logger.exception("Failed to upload product colour image.")

            return Response(
                {
                    "message": (
                        "An error occurred while uploading the product colour image."
                    )
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


    def update(self, request, *args, **kwargs):

        partial = kwargs.pop("partial", False)

        if "product_colour" in request.data:
            return Response(
                {"message": "Changing the product colour is not allowed."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if "display_order" in request.data:
            return Response(
                {
                    "message": (
                        "Changing display order is not allowed. "
                        "Delete and upload the image again with the desired order."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        image = self.get_object()

        serializer = self.get_serializer(
            image,
            data=request.data,
            partial=partial,
        )
        serializer.is_valid(raise_exception=True)

        # Extract the new image separately from serializer data.
        new_image = serializer.validated_data.pop("image", None)

        uploaded_image = None
        old_public_id = None

        try:
            
            #  Lock images belonging to this colour.
            with transaction.atomic():

                images = ProductColourImage.objects.select_for_update().filter(
                    product_colour=image.product_colour
                )

                image = images.get(pk=image.pk)
                serializer.instance = image

                old_public_id = image.image_public_id


                # Upload replacement image if provided.
                if new_image is not None:
                    uploaded_image = upload_image(
                        new_image,
                        folder="vectis/products/colours",
                        transformation=[
                            {
                                "width": 1200,
                                "height": 1200,
                                "crop": "limit",
                            }
                        ],
                    )
                

                #  If this image is becoming primary, demote the old primary.
                if serializer.validated_data.get("is_primary") is True:
                    images.exclude(pk=image.pk).filter(
                        is_primary=True
                    ).update(is_primary=False)

                #  Update the existing record.
                updated_image = serializer.save(
                    image_public_id=(
                        uploaded_image["public_id"]
                        if uploaded_image
                        else old_public_id
                    )
                )

        except IntegrityError:

            self.cleanup_uploaded_image(uploaded_image)

            logger.exception(
                "Product colour image update failed due to database constraint."
            )

            return Response(
                {"message": "Unable to update image metadata."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        except Exception:

            self.cleanup_uploaded_image(uploaded_image)

            logger.exception("Product colour image update failed.")

            return Response(
                {"message": "Unable to update product colour image."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        # 5. Delete the old Cloudinary image after successful database update.
        if uploaded_image and old_public_id:

            try:
                result = delete_image(old_public_id)

                if result and result.get("result") not in ["ok", "not found"]:
                    logger.warning(
                        "Old product colour image deletion was not confirmed: %s",
                        old_public_id,
                    )

            except Exception:
                logger.exception(
                    "Image updated, but old Cloudinary image deletion failed: %s",
                    old_public_id,
                )

        # 6. Return updated image.
        response_serializer = self.get_serializer(updated_image)

        return Response(
            response_serializer.data,
            status=status.HTTP_200_OK,
        )


    @action(detail=False, methods=["post"], url_path="reorder")
    def reorder(self, request):

        serializer = ProductColourImageReorderSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        product_colour_id = serializer.validated_data["product_colour"]
        image_ids = serializer.validated_data["image_ids"]

        try:
            with transaction.atomic():

                # Lock the colour to prevent simultaneous reorder operations.
                product_colour = ProductColour.objects.select_for_update().get(
                    pk=product_colour_id,
                    product__is_deleted=False,
                )

                # Lock all images belonging to this colour.
                images = list(
                    ProductColourImage.objects.select_for_update().filter(
                        product_colour=product_colour
                    )
                )

                existing_ids = {image.id for image in images}

                if set(image_ids) != existing_ids:
                    return Response(
                        {
                            "message": (
                                "The submitted image IDs must include "
                                "all images belonging to this product colour."
                            )
                        },
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                # Move images temporarily to avoid unique display_order conflicts.
                max_order = max(
                    (image.display_order for image in images),
                    default=-1,
                )

                for index, image in enumerate(images):
                    image.display_order = max_order + index + 1

                ProductColourImage.objects.bulk_update(
                    images,
                    ["display_order"],
                )

                # Apply the requested order.
                images_by_id = {
                    image.id: image for image in images
                }

                for position, image_id in enumerate(image_ids):
                    images_by_id[image_id].display_order = position

                ProductColourImage.objects.bulk_update(
                    images,
                    ["display_order"],
                )

            return Response(
                {"message": "Product image order updated successfully."},
                status=status.HTTP_200_OK,
            )

        except ProductColour.DoesNotExist:
            return Response(
                {"message": "Product colour not found."},
                status=status.HTTP_404_NOT_FOUND,
            )



    def destroy(self, request, *args, **kwargs):
        image = self.get_object()
        public_id = image.image_public_id

        try:
            with transaction.atomic():
                product_colour = image.product_colour

                # Find the next image if the current image is primary.
                next_image = None

                if image.is_primary:
                    next_image = (
                        product_colour.images
                        .exclude(pk=image.pk)
                        .order_by("display_order", "created_at")
                        .first()
                    )

                # Delete the database record.
                image.delete()

                # Promote the next image if one exists.
                if next_image:
                    next_image.is_primary = True
                    next_image.save(update_fields=["is_primary"])

            # Delete from Cloudinary only after the database transaction succeeds.
            try:
                delete_image(public_id)
            except Exception:
                logger.exception(
                    "Product colour image deleted from database, "
                    "but Cloudinary cleanup failed. Public ID: %s",
                    public_id,
                )

            logger.info("Product colour image deleted successfully. ID: %s", image.id)

            return Response(
                {"message": "Product colour image deleted successfully."},
                status=status.HTTP_200_OK,
            )

        except Exception:
            logger.exception("Failed to delete product colour image. ID: %s", image.id)

            return Response(
                {"message": "An error occurred while deleting the product colour image."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class ProductVariantViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,):
    
    queryset = ProductVariant.objects.select_related(
        "product_colour",
        "product_colour__product",
        "product_colour__product__brand",
        "size",
    ).filter(
        product_colour__product__is_deleted=False
    )

    serializer_class = ProductVariantSerializer
    permission_classes = [IsAdminUser]

    http_method_names = [
        "get",
        "post",
        "patch",
        "head",
        "options",
    ]

    filter_backends = [SearchFilter, OrderingFilter]

    search_fields = [
        "sku",
        "product_colour__colour_name",
        "product_colour__product__name",
    ]

    ordering_fields = [
        "sku",
        "stock_quantity",
        "created_at",
    ]

    pagination_class = CatalogPagination    


    def get_queryset(self):
        queryset = super().get_queryset()

        colour_id = self.request.query_params.get("product_colour")

        if colour_id:
            queryset = queryset.filter(product_colour_id=colour_id)

        return queryset

    def generate_sku(self, product_colour, size):
        product = product_colour.product

        brand_code = slugify(product.brand.name).upper()
        product_code = slugify(product.slug).upper()
        colour_code = slugify(product_colour.colour_name).upper()
        size_code = slugify(str(size.size_uk)).upper()

        unique_code = uuid.uuid4().hex[:8].upper()

        sku_prefix = (
            f"VECT-{brand_code}-{product_code}-{colour_code}-{size_code}"
        )

        return f"{sku_prefix[:90]}-{unique_code}"


    @action(
        detail=False,
        methods=["post"],
        url_path="by-colour/(?P<colour_id>[^/.]+)",
    )
    def create_variants(self, request, colour_id=None):
        product_colour = get_object_or_404(
            ProductColour.objects.select_related(
                "product",
                "product__brand",
            ),
            pk=colour_id,
            product__is_deleted=False,
        )

        serializer = ProductVariantBulkCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        sizes = serializer.validated_data["sizes"]

        existing_size_ids = set(
            product_colour.variants.values_list("size_id", flat=True)
        )

        duplicate_sizes = [
            size.size_uk
            for size in sizes
            if size.id in existing_size_ids
        ]

        if duplicate_sizes:
            return Response(
                {
                    "message": "Some variants already exist for this colour.",
                    "duplicate_sizes": duplicate_sizes,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            with transaction.atomic():
                now = timezone.now()
                variants = []

                for size in sizes:
                    variants.append(
                        ProductVariant(
                            product_colour=product_colour,
                            size=size,
                            sku=self.generate_sku(product_colour, size),
                            created_at=now,
                            updated_at=now,
                        )
                    )

                created_variants = ProductVariant.objects.bulk_create(variants)

            logger.info(
                "%s variants created for product colour %s.",
                len(created_variants),
                product_colour.id,
            )

            return Response(
                {
                    "message": "Product variants created successfully.",
                    "variants": ProductVariantSerializer(
                        created_variants,
                        many=True,
                    ).data,
                },
                status=status.HTTP_201_CREATED,
            )

        except IntegrityError:
            logger.exception(
                "Database integrity error while creating variants for colour %s.",
                product_colour.id,
            )
            return Response(
                {"message": "Unable to create variants. Please try again."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        except Exception:
            logger.exception(
                "Failed to create variants for product colour %s.",
                product_colour.id,
            )
            return Response(
                {"message": "An error occurred while creating product variants."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


    @action(
        detail=True,
        methods=["patch"],
        url_path="status",
    )
    def change_status(self, request, pk=None):
        variant = self.get_object()

        new_status = request.data.get("status")

        if new_status not in ProductVariant.Status.values:
            return Response(
                {
                    "message": "Invalid status.",
                    "allowed_statuses": ProductVariant.Status.values,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if new_status == ProductVariant.Status.ACTIVE:
            if not variant.product_colour.is_active:
                return Response(
                    {"message": "Cannot activate a variant belonging to an inactive colour."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not variant.size.is_active:
                return Response(
                    {"message": "Cannot activate a variant with an inactive size."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        variant.status = new_status
        variant.save(update_fields=["status", "updated_at"])

        logger.info(
            "Product variant %s status changed to %s.",
            variant.id,
            new_status,
        )

        return Response(
            {
                "message": "Product variant status updated successfully.",
                "status": variant.status,
            },
            status=status.HTTP_200_OK,
        )




class PublicProductViewSet(viewsets.ReadOnlyModelViewSet):

    serializer_class = PublicProductSerializer

    permission_classes = [AllowAny]

    filter_backends = [SearchFilter, OrderingFilter]

    search_fields = [
        "name",
        "brand__name",
    ]

    ordering_fields = [
        "name",
        "selling_price",
        "created_at",
    ]

    ordering = ["-created_at"]

    pagination_class = CustomerProductPagination

    def get_queryset(self):

        active_categories = ProductCategory.objects.filter(
            category__is_active=True
        ).select_related("category")

        active_images = ProductColourImage.objects.order_by(
            "display_order",
            "created_at",
        )

        active_colour_variants = ProductVariant.objects.filter(
            status=ProductVariant.Status.ACTIVE,
            size__is_active=True,
        ).select_related("size")

        active_colours = ProductColour.objects.filter(
            is_active=True
        ).prefetch_related(
            Prefetch("images", queryset=active_images),
            Prefetch("variants", queryset=active_colour_variants),
        )

        queryset = Product.objects.select_related(
            "brand"
        ).prefetch_related(
            Prefetch(
                "product_categories",
                queryset=active_categories,
            ),
            Prefetch(
                "colours",
                queryset=active_colours,
            ),
        ).filter(
            status=Product.Status.ACTIVE,
            is_deleted=False,
            brand__is_active=True,
        )

        # Brand filter
        brand_id = self.request.query_params.get("brand")

        if brand_id:
            queryset = queryset.filter(
                brand_id=brand_id,
                brand__is_active=True,
            )
            
        # Category filter
        category_id = self.request.query_params.get("category")

        if category_id:
            queryset = queryset.filter(
                product_categories__category_id=category_id,
                product_categories__category__is_active=True,
            )

        # Minimum price filter
        min_price = self.request.query_params.get("min_price")

        if min_price:
            queryset = queryset.filter(
                selling_price__gte=min_price
            )

        # Maximum price filter
        max_price = self.request.query_params.get("max_price")

        if max_price:
            queryset = queryset.filter(
                selling_price__lte=max_price
            )

        return queryset.distinct()


class FeaturedProductView(generics.ListAPIView):

    permission_classes = [AllowAny]

    serializer_class = FeaturedProductSerializer

    ordering = ["-created_at"]

    def get_queryset(self):

        active_images=ProductColourImage.objects.filter(is_primary=True)

        queryset = Product.objects.filter(
            is_featured = True,
            status=Product.Status.ACTIVE,
            is_deleted=False
        ).prefetch_related(
            "colours",
            Prefetch("colours__images",queryset=active_images)
        )

        return queryset[:4]
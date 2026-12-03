from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAdminUser,AllowAny
from rest_framework.filters import SearchFilter,OrderingFilter
from rest_framework.parsers import MultiPartParser,FormParser,JSONParser

from .models import Brand,Category,Size
from .serializers import (BrandSerializer,BrandStatusSerializer,
                          CategorySerializer,CategoryStatusSerializer,
                          SizeSerializer,SizeStatusSerializer,
                          PublicBrandSerializer,PublicCategorySerializer
                          )
from .pagination import CatalogPagination

from django.db import transaction,IntegrityError
from common.services.cloudinary_service import upload_image,delete_image
import logging


logger = logging.getLogger(__name__)


class BrandViewSet(viewsets.ModelViewSet):
    queryset = Brand.objects.all()
    permission_classes = [IsAdminUser]

    parser_classes = [MultiPartParser,FormParser,JSONParser]

    http_method_names = ["get", "post", "put", "patch", "head", "options"]

    filter_backends = [SearchFilter,OrderingFilter]
    search_fields = ["name"]
    ordering_fields = ["name","created_at"]

    ordering = ["created_at"]

    pagination_class = CatalogPagination

    def get_serializer_class(self):

        if self.action == "change_status":
            return BrandStatusSerializer

        return BrandSerializer 


    def cleanup_uploaded_image(self, uploaded_image):

        if not uploaded_image:
            return

        try:
            delete_image(uploaded_image["public_id"])

        except Exception:
            logger.exception(
                "Failed to clean up uploaded brand image: %s",
                uploaded_image["public_id"]
            )

    def create(self, request, *args, **kwargs):

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        logo = serializer.validated_data.pop("logo", None)
        remove_logo = serializer.validated_data.pop("remove_logo", False)

        uploaded_image = None

        try:
            # 1. Upload logo if provided
            if logo:
                uploaded_image = upload_image(
                    logo,
                    folder="vectis/brands",
                    transformation=[
                        {
                            "width": 500,
                            "height": 500,
                            "crop": "limit",
                        }
                    ]
                )

            # 2. Save brand in database
            brand = serializer.save(
                logo_public_id=(
                    uploaded_image["public_id"]
                    if uploaded_image else None
                )
            )

        except IntegrityError:

            # 3. Clean up uploaded logo if database creation fails
            self.cleanup_uploaded_image(uploaded_image)

            logger.exception("Brand creation failed due to database constraint.")

            return Response(
                {
                    "message": "A brand with this name already exists."
                },
                status=status.HTTP_400_BAD_REQUEST
                )
        
        except Exception:

            # 4. Clean up uploaded logo if another operation fails
            self.cleanup_uploaded_image(uploaded_image)

            logger.exception("Brand creation failed.")

            return Response(
                {
                    "message": "Unable to create brand. Please try again."
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        # 5. Return created brand
        response_serializer = self.get_serializer(brand)

        return Response(
            {
                "message": "Brand created successfully.",
                "brand": response_serializer.data
            },
            status=status.HTTP_201_CREATED
        )



    
    def update(self, request, *args, **kwargs):

        partial = kwargs.pop("partial", False)

        # 1. Retrieve existing brand
        brand = self.get_object()

        # 2. Validate incoming data
        serializer = self.get_serializer(
            brand,
            data=request.data,
            partial=partial
        )

        serializer.is_valid(raise_exception=True)

        # 3. Extract logo-related fields
        logo = serializer.validated_data.pop("logo", None)
        remove_logo = serializer.validated_data.pop(
            "remove_logo", False
        )

        old_public_id = brand.logo_public_id
        uploaded_image = None

        try:
            # 4. Upload new logo if provided
            if logo is not None:
                uploaded_image = upload_image(
                    logo,
                    folder="vectis/brands",
                    transformation=[
                        {
                            "width": 500,
                            "height": 500,
                            "crop": "limit",
                        }
                    ]
                )

            # 5. Determine the new Cloudinary public ID
            if uploaded_image:
                new_public_id = uploaded_image["public_id"]

            elif remove_logo:
                new_public_id = None

            else:
                new_public_id = old_public_id

            # 6. Update database
            updated_brand = serializer.save(
                logo_public_id=new_public_id
            )

        except IntegrityError:

            self.cleanup_uploaded_image(uploaded_image)

            logger.exception(
                "Brand update failed due to database constraint."
            )

            return Response(
                {
                    "message": "A brand with this name already exists."
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        except Exception:

            self.cleanup_uploaded_image(uploaded_image)

            logger.exception("Brand update failed.")

            return Response(
                {
                    "message": "Unable to update brand. Please try again."
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        # 7. Delete old brand only after successful database update
        if old_public_id and old_public_id != new_public_id:

            try:
                result = delete_image(old_public_id)

                if result and result.get("result") not in ["ok", "not found"]:
                    logger.warning(
                        "Old brand image deletion was not confirmed: %s",
                        old_public_id
                    )

            except Exception:
                logger.exception(
                    "Brand updated, but old brand image deletion failed: %s",
                    old_public_id
                )

        # 8. Return updated brand
        response_serializer = self.get_serializer(updated_brand)

        return Response(
            {
                "message": "Brand updated successfully.",
                "brand": response_serializer.data
            },
            status=status.HTTP_200_OK
        )



    @action(
        detail=True,
        methods=["patch"],
        url_path="status"
    )
    def change_status(self, request, pk=None):

        brand = self.get_object()

        serializer = self.get_serializer(
            brand,
            data=request.data
        )

        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(
            {
                "message": "Brand status updated successfully.",
                "is_active": brand.is_active
            },
            status=status.HTTP_200_OK
        )



class CategoryViewSet(viewsets.ModelViewSet):

    queryset = Category.objects.all()
    permission_classes = [IsAdminUser]

    parser_classes = [MultiPartParser,FormParser,JSONParser]

    http_method_names = [
        "get", "post", "put", "patch", "head", "options"
    ]

    filter_backends = [SearchFilter, OrderingFilter]
    search_fields = ["name", "code"]
    ordering_fields = ["name", "created_at"]
    ordering = ["-created_at"]

    pagination_class = CatalogPagination

    def get_serializer_class(self):

        if self.action == "change_status":
            return CategoryStatusSerializer

        return CategorySerializer


    def cleanup_uploaded_image(self, uploaded_image):

        if not uploaded_image:
            return

        try:
            delete_image(uploaded_image["public_id"])

        except Exception:
            logger.exception(
                "Failed to clean up uploaded category image: %s",
                uploaded_image["public_id"]
            )


    def create(self, request, *args, **kwargs):
    
            serializer = self.get_serializer(data=request.data)
            serializer.is_valid(raise_exception=True)
    
            image = serializer.validated_data.pop("image", None)
            remove_image = serializer.validated_data.pop("remove_image", False)
    
            uploaded_image = None
    
            try:
                # 1. Upload category image if provided
                if image:
                    uploaded_image = upload_image(
                        image,
                        folder="vectis/categories",
                        transformation=[
                            {
                                "width": 500,
                                "height": 500,
                                "crop": "limit",
                            }
                        ]
                    )
    
                # 2. Save category in database
                category = serializer.save(
                    image_public_id=(
                        uploaded_image["public_id"]
                        if uploaded_image else None
                    )
                )
    
            except IntegrityError:
    
                # 3. Clean up uploaded category image if database creation fails
                self.cleanup_uploaded_image(uploaded_image)
    
                logger.exception("category creation failed due to database constraint.")
    
                return Response(
                    {
                        "message": "A category with this name already exists."
                    },
                    status=status.HTTP_400_BAD_REQUEST
                    )
            
            except Exception:
    
                # 4. Clean up uploaded category image if another operation fails
                self.cleanup_uploaded_image(uploaded_image)
    
                logger.exception("category creation failed.")
    
                return Response(
                    {
                        "message": "Unable to create category. Please try again."
                    },
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR
                )
    
            # 5. Return created category
            response_serializer = self.get_serializer(category)
    
            return Response(
                {
                    "message": "category created successfully.",
                    "category": response_serializer.data
                },
                status=status.HTTP_201_CREATED
            )


    
    def update(self, request, *args, **kwargs):

        partial = kwargs.pop("partial", False)

        # 1. Retrieve existing category
        category = self.get_object()

        # 2. Validate incoming data
        serializer = self.get_serializer(
            category,
            data=request.data,
            partial=partial
        )

        serializer.is_valid(raise_exception=True)

        # 3. Extract category-related fields
        image = serializer.validated_data.pop("image", None)
        remove_image = serializer.validated_data.pop(
            "remove_image", False
        )

        old_public_id = category.image_public_id
        uploaded_image = None

        try:
            # 4. Upload new category image if provided
            if image is not None:
                uploaded_image = upload_image(
                    image,
                    folder="vectis/categories",
                    transformation=[
                        {
                            "width": 500,
                            "height": 500,
                            "crop": "limit",
                        }
                    ]
                )

            # 5. Determine the new Cloudinary public ID
            if uploaded_image:
                new_public_id = uploaded_image["public_id"]

            elif remove_image:
                new_public_id = None

            else:
                new_public_id = old_public_id

            # 6. Update database
            updated_category = serializer.save(
                image_public_id=new_public_id
            )

        except IntegrityError:

            self.cleanup_uploaded_image(uploaded_image)

            logger.exception(
                "category update failed due to database constraint."
            )

            return Response(
                {
                    "message": "A category with this name already exists."
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        except Exception:

            self.cleanup_uploaded_image(uploaded_image)

            logger.exception("category update failed.")

            return Response(
                {
                    "message": "Unable to update category. Please try again."
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        # 7. Delete old category only after successful database update
        if old_public_id and old_public_id != new_public_id:

            try:
                result = delete_image(old_public_id)

                if result and result.get("result") not in ["ok", "not found"]:
                    logger.warning(
                        "Old category image deletion was not confirmed: %s",
                        old_public_id
                    )

            except Exception:
                logger.exception(
                    "category updated, but old category image deletion failed: %s",
                    old_public_id
                )

        # 8. Return updated category
        response_serializer = self.get_serializer(updated_category)

        return Response(
            {
                "message": "category updated successfully.",
                "category": response_serializer.data
            },
            status=status.HTTP_200_OK
        )

    @action(
        detail=True,
        methods=["patch"],
        url_path="status"
    )
    def change_status(self, request, pk=None):

        category = self.get_object()

        serializer = self.get_serializer(
            category,
            data=request.data
        )

        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(
            {
                "message": "Category status updated successfully.",
                "is_active": category.is_active
            },
            status=status.HTTP_200_OK
        )


class SizeViewSet(viewsets.ModelViewSet):
    queryset = Size.objects.all()
    permission_classes = [IsAdminUser]

    http_method_names = ["get","post","put","patch","head","options"]

    filter_backends = [SearchFilter,OrderingFilter]

    search_fields = ["size_uk"]
    ordering_fields = ["size_uk"]

    ordering = ["size_uk"]
    pagination_class = CatalogPagination

    def get_serializer_class(self):

        if self.action == "change_status":
            return SizeStatusSerializer
        
        return SizeSerializer

    @action(
        detail=True,
        methods=["patch"],
        url_path="status"
        )
    def change_status(self,request,pk=None):

        size = self.get_object()

        serializer = self.get_serializer(
            size,
            data = request.data
        )

        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(
            {
                "message":"Size status updated successfully.",
                "is_active":size.is_active
            },
            status=status.HTTP_200_OK
        )


class PublicBrandViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = PublicBrandSerializer
    permission_classes = [AllowAny]

    queryset = Brand.objects.filter(is_active=True).order_by("name")


class PublicCategoryViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = PublicCategorySerializer
    permission_classes = [AllowAny]

    queryset = Category.objects.filter(is_active=True).order_by("name")
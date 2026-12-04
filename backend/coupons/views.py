from rest_framework.viewsets import ModelViewSet
from .models import Coupon
from .serializers import CouponAdminSerializer,CouponStatusSerializer
from rest_framework.permissions import IsAdminUser
from catalog.pagination import CatalogPagination
from rest_framework.filters import SearchFilter,OrderingFilter

from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework import status

class CouponAdminViewSet(ModelViewSet):
    serializer_class = CouponAdminSerializer
    permission_classes = [IsAdminUser]
    pagination_class = CatalogPagination
    
    filter_backends = [SearchFilter,OrderingFilter]
    search_fields = ["code"]

    ordering_fields = [
        "code",
        "discount_value",
        "start_date",
        "expiry_date",
        "created_at",
    ]

    ordering = ["-created_at"]

    http_method_names = [
        "get", "post", "patch", "head", "options"
    ]


    def get_queryset(self):

        queryset = Coupon.objects.all()

        if (
            self.action == "list"
            and self.request.query_params.get("is_deleted") == "true"
        ):
            return queryset.filter(is_deleted=True)

        return queryset.filter(is_deleted=False)

    def get_serializer_class(self):
        if self.action == "change_status":
            return CouponStatusSerializer

        return CouponAdminSerializer


    @action(
        detail=True,
        methods=["patch"],
        url_path="status"
    )
    def change_status(self, request, pk=None):

        coupon = self.get_object()

        serializer = self.get_serializer(
            coupon,
            data=request.data
        )

        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(
            {
                "message": "Coupon status updated successfully.",
                "is_active": coupon.is_active
            },
            status=status.HTTP_200_OK
        )


    @action(
        detail=True,
        methods=["patch"],
        url_path="delete"
    )
    def soft_delete(self, request, pk=None):

        coupon = self.get_object()

        coupon.is_deleted = True
        coupon.is_active = False
        coupon.save(update_fields=["is_deleted", "is_active", "updated_at"])

        return Response(
            {
                "message": "Coupon deleted successfully."
            },
            status=status.HTTP_200_OK
        )



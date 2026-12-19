from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .serializers import (
    CheckoutSummarySerializer,
    CheckoutResponseSerializer,
    AvailableCouponsResponseSerializer,
)

from .services import (
    get_checkout_summary,
    get_available_coupons,
)


class CheckoutSummaryView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request):

        request_serializer = CheckoutSummarySerializer(
            data=request.data
        )

        request_serializer.is_valid(raise_exception=True)

        data = request_serializer.validated_data

        summary = get_checkout_summary(
            user=request.user,
            address_id=data["address_id"],
            coupon_code=data.get("coupon_code"),
        )

        response_data = {
            "items": summary["cart"].items.all(),
            "address": summary["address"],
            "subtotal": summary["subtotal"],
            "coupon": summary["coupon"],
            "discount": summary["discount"],
            "shipping_charge": summary["shipping_charge"],
            "total_amount": summary["total_amount"],
        }

        response_serializer = CheckoutResponseSerializer(
            instance=response_data
        )

        return Response(response_serializer.data)


class AvailableCouponsView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        available_coupons_data = get_available_coupons(user=request.user)

        response_serializer = AvailableCouponsResponseSerializer(
            instance=available_coupons_data
        )

        return Response(response_serializer.data)
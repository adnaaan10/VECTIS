from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated, IsAdminUser

from .serializers import CreateOrderSerializer,OrderStatusUpdateSerializer,OrderItemCancellationSerializer
from .services import create_order, update_order_status,cancel_order_item,cancel_order


class CreateOrderView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = CreateOrderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        order = create_order(
            user=request.user,
            address_id=serializer.validated_data["address_id"],
            coupon_code=serializer.validated_data.get("coupon_code") or None,
            payment_method=serializer.validated_data["payment_method"],
        )

        return Response(
            {
                "message": "Order placed successfully.",
                "order_id": str(order.id),
                "order_number": order.order_number,
                "total_amount": str(order.total_amount),
                "payment_method": order.payment_method,
                "payment_status": order.payment_status,
            },
            status=status.HTTP_201_CREATED,
        )


class OrderStatusUpdateView(APIView):
    permission_classes = [IsAdminUser]

    def patch(self, request, order_id):
        serializer = OrderStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        order = update_order_status(
            order_id=order_id,
            new_status=serializer.validated_data["order_status"],
            cancellation_reason=serializer.validated_data.get("cancellation_reason"),
        )

        return Response(
            {
                "message": "Order status updated successfully.",
                "order_id": str(order.id),
                "order_number": order.order_number,
                "order_status": order.order_status,
            },
            status=status.HTTP_200_OK,
        )


class CancelOrderItemView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, order_id, item_id):
        serializer = OrderItemCancellationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        order = cancel_order_item(
            user=request.user,
            order_id=order_id,
            item_id=item_id,
            cancellation_reason=serializer.validated_data.get(
                "cancellation_reason"
            ),
        )

        return Response(
            {
                "message": "Order item cancelled successfully.",
                "order_id": str(order.id),
                "order_number": order.order_number,
                "order_status": order.order_status,
            },
            status=status.HTTP_200_OK,
        )



class CancelOrderView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, order_id):
        serializer = OrderItemCancellationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        order = cancel_order(
            order_id=order_id,
            cancellation_reason=serializer.validated_data.get(
                "cancellation_reason"
            ),
            user=request.user,
        )

        return Response(
            {
                "message": "Order cancelled successfully.",
                "order_id": str(order.id),
                "order_number": order.order_number,
                "order_status": order.order_status,
            },
            status=status.HTTP_200_OK,
        )
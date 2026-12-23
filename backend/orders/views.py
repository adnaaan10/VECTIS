from django.db.models import Count
from rest_framework.filters import SearchFilter, OrderingFilter
from rest_framework.generics import ListAPIView
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated, IsAdminUser
from django.conf import settings
from rest_framework.exceptions import ValidationError

from .serializers import (
    CreateOrderSerializer,
    OrderStatusUpdateSerializer,
    OrderItemCancellationSerializer,
    CreateReturnRequestSerializer,
    ReturnRequestSerializer,
    CustomerReturnRequestListSerializer,
    OrderListSerializer,
    OrderDetailSerializer,
    AdminOrderListSerializer,
    AdminOrderDetailSerializer,
    AdminReturnRequestListSerializer,
    AdminReturnRequestDetailSerializer,
    AdminReturnRequestStatusUpdateSerializer,
    VerifyRazorpayPaymentSerializer,
    RazorpayPaymentFailureSerializer
)
from .return_services import (
    complete_return_request,
    create_return_request,
    update_return_request_status,
)
from .services import (
    create_order,
    update_order_status,
    cancel_order_item,
    cancel_order,
    create_razorpay_order,
    verify_razorpay_payment,
    retry_razorpay_payment,
    mark_razorpay_payment_failed)
from .models import Order, Payment, ReturnRequest
from .pagination import OrderPagination
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from .invoice_service import generate_order_invoice_pdf

import logging
import requests

from razorpay.errors import (
    BadRequestError,
    GatewayError,
    ServerError,
)

logger = logging.getLogger(__name__)

class ListCreateOrderView(APIView):
    permission_classes = [IsAuthenticated]


    def get(self, request):
        orders = (
            Order.objects
            .filter(user=request.user)
            .prefetch_related("items")
        )

        paginator = OrderPagination()
        page = paginator.paginate_queryset(orders, request, view=self)

        serializer = OrderListSerializer(page, many=True)

        return paginator.get_paginated_response(serializer.data)

    def post(self, request):
        serializer = CreateOrderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        order = create_order(
            user=request.user,
            address_id=serializer.validated_data["address_id"],
            coupon_code=serializer.validated_data.get("coupon_code") or None,
            payment_method=serializer.validated_data["payment_method"],
        )

        # Razorpay checkout initialization
        if order.payment_method == Order.PaymentMethod.RAZORPAY:
            payment = Payment.objects.filter(order=order,status=Payment.PaymentStatus.PENDING).order_by("-created_at").first()

            if payment is None:
                raise ValidationError({
                    "payment": "No pending payment attempt was found for this order."
                })
            
            try:
                razorpay_order = create_razorpay_order(
                    order=order,
                    payment=payment,
                )

            except (
                BadRequestError,
                GatewayError,
                ServerError,
                requests.exceptions.RequestException,
            ):
                logger.exception(
                    "Razorpay order creation failed for VECTIS order %s",
                    order.order_number,
                )

                return Response(
                    {
                        "message": (
                            "Unable to initialize payment right now. "
                            "Please try again later."
                        ),
                        "order_id": str(order.id),
                    },
                    status=status.HTTP_502_BAD_GATEWAY,
                )

            return Response(
                {
                    "message": "Order created. Complete the payment.",
                    "order_id": str(order.id),
                    "order_number": order.order_number,
                    "total_amount": str(order.total_amount),
                    "payment_method": order.payment_method,
                    "payment_status": order.payment_status,
                    "payment_id": str(payment.id),
                    "razorpay": {
                        "key_id": settings.RAZORPAY_KEY_ID,
                        "order_id": razorpay_order["id"],
                        "amount": razorpay_order["amount"],
                        "currency": razorpay_order["currency"],
                    },
                },
                status=status.HTTP_201_CREATED,
            )

        # Existing COD response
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



class VerifyRazorpayPaymentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, order_id):

        # 1. Validate the frontend data.
        serializer = VerifyRazorpayPaymentSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        data = serializer.validated_data

        # 2. Verify payment with Razorpay.
        try:
            order = verify_razorpay_payment(
                user=request.user,
                order_id=order_id,
                razorpay_payment_id=data["razorpay_payment_id"],
                razorpay_order_id=data["razorpay_order_id"],
                razorpay_signature=data["razorpay_signature"],
            )

        except (
            BadRequestError,
            GatewayError,
            ServerError,
            requests.exceptions.RequestException,
        ):
            logger.exception(
                "Razorpay payment verification failed for order %s",
                order_id,
            )

            return Response(
                {
                    "message": (
                        "Unable to verify payment right now. "
                        "Please try again."
                    )
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        # 3. Return the verification result.
        if order.order_status == Order.OrderStatus.CANCELLED:
            return Response(
                {
                    "message": (
                        "Payment was captured, but the stock reservation "
                        "expired. Please contact support for reconciliation."
                    ),
                    "order_id": str(order.id),
                    "order_number": order.order_number,
                    "payment_status": order.payment_status,
                    "order_status": order.order_status,
                },
                status=status.HTTP_200_OK,
            )

        return Response(
            {
                "message": "Payment verified successfully.",
                "order_id": str(order.id),
                "order_number": order.order_number,
                "payment_status": order.payment_status,
                "order_status": order.order_status,
            },
            status=status.HTTP_200_OK,
        )


class AdminOrderListView(ListAPIView):
    serializer_class = AdminOrderListSerializer
    permission_classes = [IsAdminUser]
    pagination_class = OrderPagination
    filter_backends = [SearchFilter, OrderingFilter]

    search_fields = [
        "order_number",
        "user__email",
        "user__first_name",
        "user__last_name",
        "user__phone",
        "shipping_address__full_name",
        "shipping_address__phone",
    ]

    ordering_fields = [
        "created_at",
        "total_amount",
        "order_status",
        "payment_status",
        "order_number",
    ]
    ordering = ["-created_at"]

    def get_queryset(self):
        queryset = (
            Order.objects
            .select_related("user", "shipping_address")
            .annotate(items_count=Count("items"))
        )

        order_status = (
            self.request.query_params.get("order_status", "").strip().upper()
        )
        if order_status and order_status != "ALL":
            if order_status not in Order.OrderStatus.values:
                raise ValidationError({
                    "order_status": "Invalid order status."
                })
            queryset = queryset.filter(order_status=order_status)

        payment_status = (
            self.request.query_params.get("payment_status", "").strip().upper()
        )
        if payment_status and payment_status != "ALL":
            if payment_status not in Order.PaymentStatus.values:
                raise ValidationError({
                    "payment_status": "Invalid payment status."
                })
            queryset = queryset.filter(payment_status=payment_status)

        return queryset


class AdminOrderDetailView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request, order_id):
        order = get_object_or_404(
            Order.objects
            .select_related(
                "user",
                "shipping_address",
                "coupon_redemption__coupon",
            )
            .prefetch_related("items", "payments"),
            id=order_id,
        )

        serializer = AdminOrderDetailSerializer(order)

        return Response(serializer.data, status=status.HTTP_200_OK)


class AdminReturnRequestListView(ListAPIView):
    serializer_class = AdminReturnRequestListSerializer
    permission_classes = [IsAdminUser]
    pagination_class = OrderPagination
    filter_backends = [SearchFilter, OrderingFilter]

    search_fields = [
        "order__order_number",
        "order__user__email",
        "order__user__first_name",
        "order__user__last_name",
        "order__user__phone",
        "order__shipping_address__full_name",
        "order__shipping_address__phone",
    ]

    ordering_fields = [
        "created_at",
        "updated_at",
        "status",
    ]
    ordering = ["-created_at", "-id"]

    def get_queryset(self):
        queryset = ReturnRequest.objects.select_related(
            "order",
            "order__user",
            "order__shipping_address",
            "order_item",
        )

        return_status = (
            self.request.query_params.get("status", "").strip().upper()
        )
        if return_status and return_status != "ALL":
            if return_status not in ReturnRequest.Status.values:
                raise ValidationError({
                    "status": "Invalid return request status."
                })
            queryset = queryset.filter(status=return_status)

        return queryset


class AdminReturnRequestDetailView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request, return_id):
        return_request = get_object_or_404(
            ReturnRequest.objects.select_related(
                "order",
                "order__user",
                "order__shipping_address",
                "order__coupon_redemption__coupon",
                "order_item",
            ),
            id=return_id,
        )

        serializer = AdminReturnRequestDetailSerializer(return_request)

        return Response(serializer.data, status=status.HTTP_200_OK)


class AdminReturnRequestStatusUpdateView(APIView):
    permission_classes = [IsAdminUser]

    def patch(self, request, return_id):
        serializer = AdminReturnRequestStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        return_request = update_return_request_status(
            return_id=return_id,
            new_status=serializer.validated_data["status"],
        )

        message = (
            "Return request approved successfully."
            if return_request.status == ReturnRequest.Status.APPROVED
            else "Return request rejected successfully."
        )

        return Response(
            {
                "message": message,
                "id": str(return_request.id),
                "order_id": str(return_request.order_id),
                "order_item_id": str(return_request.order_item_id),
                "status": return_request.status,
                "updated_at": return_request.updated_at,
            },
            status=status.HTTP_200_OK,
        )


class AdminReturnRequestCompleteView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request, return_id):
        return_request, wallet_tx = complete_return_request(
            return_id=return_id
        )

        return Response(
            {
                "message": "Return request completed successfully.",
                "id": str(return_request.id),
                "order_id": str(return_request.order_id),
                "order_item_id": str(return_request.order_item_id),
                "status": return_request.status,
                "refunded_amount": (
                    str(wallet_tx.amount) if wallet_tx is not None else None
                ),
                "wallet_transaction_id": (
                    str(wallet_tx.id) if wallet_tx is not None else None
                ),
                "updated_at": return_request.updated_at,
            },
            status=status.HTTP_200_OK,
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


class CreateReturnRequestView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request, order_id, item_id):
        serializer = CreateReturnRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            return_request = create_return_request(
                user=request.user,
                order_id=order_id,
                order_item_id=item_id,
                reason=serializer.validated_data["reason"],
                image=serializer.validated_data.get("image"),
            )
        except ValidationError:
            raise
        except Exception:
            logger.exception(
                "Return request submission failed for order %s item %s",
                order_id,
                item_id,
            )
            return Response(
                {
                    "message": "Unable to submit return request. Please try again."
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response(
            {
                "message": "Return request submitted successfully.",
                "return_request": ReturnRequestSerializer(return_request).data,
            },
            status=status.HTTP_201_CREATED,
        )


class CustomerReturnRequestListView(ListAPIView):
    serializer_class = CustomerReturnRequestListSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = OrderPagination

    def get_queryset(self):
        return (
            ReturnRequest.objects
            .filter(order__user=self.request.user)
            .select_related("order", "order_item")
            .order_by("-created_at", "-id")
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


class MyOrderDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, order_id):
        order = get_object_or_404(
            Order.objects
            .filter(user=request.user)
            .select_related("shipping_address")
            .prefetch_related("items"),
            id=order_id,
        )

        serializer = OrderDetailSerializer(order)

        return Response(serializer.data, status=status.HTTP_200_OK)


class DownloadOrderInvoiceView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, order_id):
        order = get_object_or_404(
            Order.objects
            .filter(user=request.user)
            .select_related(
                "user",
                "shipping_address",
                "coupon_redemption__coupon",
            )
            .prefetch_related("items", "payments"),
            id=order_id,
        )

        pdf_bytes = generate_order_invoice_pdf(order)
        filename = f"INV-{order.order_number}.pdf"

        response = HttpResponse(pdf_bytes, content_type="application/pdf")
        response["Content-Disposition"] = f'attachment; filename="{filename}"'
        return response



class RetryRazorpayPaymentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, order_id):
        try:
            order, payment, razorpay_order = retry_razorpay_payment(
                user=request.user,
                order_id=order_id,
            )

        except (
            BadRequestError,
            GatewayError,
            ServerError,
            requests.exceptions.RequestException,
        ):
            logger.exception(
                "Razorpay retry initialization failed for order %s",
                order_id,
            )

            return Response(
                {
                    "message": (
                        "Unable to initialize payment right now. "
                        "Please try again later."
                    ),
                    "order_id": str(order_id),
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response(
            {
                "message": "Payment initialized successfully.",
                "order_id": str(order.id),
                "order_number": order.order_number,
                "total_amount": str(order.total_amount),
                "payment_method": order.payment_method,
                "payment_status": order.payment_status,
                "payment_id": str(payment.id),
                "razorpay": {
                    "key_id": settings.RAZORPAY_KEY_ID,
                    "order_id": razorpay_order["id"],
                    "amount": razorpay_order["amount"],
                    "currency": razorpay_order["currency"],
                },
            },
            status=status.HTTP_200_OK,
        )



class RazorpayPaymentFailureView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, order_id):
        serializer = RazorpayPaymentFailureSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        try:
            order = mark_razorpay_payment_failed(
                user=request.user,
                order_id=order_id,
                razorpay_payment_id=serializer.validated_data[
                    "razorpay_payment_id"
                ],
                razorpay_order_id=serializer.validated_data[
                    "razorpay_order_id"
                ],
            )

        except (BadRequestError, GatewayError, ServerError):
            logger.exception(
                "Razorpay payment failure synchronization failed for order %s",
                order_id,
            )
            return Response(
                {
                    "message": "Unable to verify payment status with Razorpay."
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        except requests.RequestException:
            logger.exception(
                "Razorpay network error during payment failure synchronization for order %s",
                order_id,
            )
            return Response(
                {
                    "message": "Razorpay is temporarily unavailable."
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )
        
        return Response(
            {
                "message": "Payment failure status synchronized successfully.",
                "order_id": str(order.id),
                "payment_status": order.payment_status,
            },
            status=status.HTTP_200_OK,
        )
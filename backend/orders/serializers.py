from rest_framework import serializers
from .models import Order


class CreateOrderSerializer(serializers.Serializer):
    address_id = serializers.UUIDField()
    coupon_code = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=50,
    )
    payment_method = serializers.ChoiceField(
        choices=Order.PaymentMethod.choices,
        default=Order.PaymentMethod.COD,
    )


class OrderStatusUpdateSerializer(serializers.Serializer):
    order_status = serializers.ChoiceField(
        choices=Order.OrderStatus.choices
    )


class OrderStatusUpdateSerializer(serializers.Serializer):
    order_status = serializers.ChoiceField(
        choices=Order.OrderStatus.choices
    )
    cancellation_reason = serializers.CharField(
        required=False,
        allow_blank=True,
        trim_whitespace=True,
    )

class OrderItemCancellationSerializer(serializers.Serializer):
    cancellation_reason = serializers.CharField(
        required=False,
        allow_blank=True,
        trim_whitespace=True,
    )
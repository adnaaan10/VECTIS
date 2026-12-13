from rest_framework import serializers
from .models import Order,OrderItem,OrderAddress
from cloudinary.utils import cloudinary_url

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


class OrderListItemSerializer(serializers.ModelSerializer):

    product_image_url = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product_name",
            "product_slug",
            "brand_name",
            "product_model",
            "product_image_url",
            "colour_name",
            "colour_code",
            "size_uk",
            "quantity",
            "unit_price",
            "total_price",
            "item_status",
        ]

    def get_product_image_url(self, obj):
        if not obj.product_image_public_id:
            return None

        return cloudinary_url(
            obj.product_image_public_id,
            secure=True,
        )[0]


class OrderListSerializer(serializers.ModelSerializer):
    items = OrderListItemSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "subtotal",
            "discount_amount",
            "shipping_charge",
            "total_amount",
            "payment_method",
            "payment_status",
            "order_status",
            "created_at",
            "items",
        ]


class OrderDetailItemSerializer(serializers.ModelSerializer):

    product_image_url = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product_name",
            "product_slug",
            "product_model",
            "brand_name",
            "variant_sku",
            "product_image_url",
            "colour_name",
            "colour_code",
            "size_uk",
            "quantity",
            "returned_quantity",
            "unit_price",
            "total_price",
            "item_status",
            "cancellation_reason",
            "cancelled_at",
        ]

    def get_product_image_url(self, obj):
        if not obj.product_image_public_id:
            return None

        return cloudinary_url(
            obj.product_image_public_id,
            secure=True,
        )[0]


class OrderAddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderAddress
        fields = [
            "address_type",
            "full_name",
            "phone",
            "address_line_1",
            "address_line_2",
            "landmark",
            "city",
            "state",
            "postal_code",
            "country",
        ]


class OrderDetailSerializer(serializers.ModelSerializer):
    items = OrderDetailItemSerializer(many=True, read_only=True)
    shipping_address = OrderAddressSerializer(read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "subtotal",
            "discount_amount",
            "shipping_charge",
            "total_amount",
            "payment_method",
            "payment_status",
            "order_status",
            "stock_reservation_status",
            "reservation_expires_at",
            "cancellation_reason",
            "created_at",
            "updated_at",
            "items",
            "shipping_address",
        ]

        read_only_fields = [
            "stock_reservation_status",
            "reservation_expires_at",
        ]



class VerifyRazorpayPaymentSerializer(serializers.Serializer):
    razorpay_payment_id = serializers.CharField()
    razorpay_order_id = serializers.CharField()
    razorpay_signature = serializers.CharField()



class RazorpayPaymentFailureSerializer(serializers.Serializer):
    razorpay_payment_id = serializers.CharField(
        max_length=100
    )
    razorpay_order_id = serializers.CharField(
        max_length=100
    )

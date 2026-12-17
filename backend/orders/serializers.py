from PIL import Image, UnidentifiedImageError
from rest_framework import serializers
from cloudinary.utils import cloudinary_url

from .models import Order, OrderItem, OrderAddress, Payment, ReturnRequest
from .return_services import validate_return_reason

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


class AdminOrderListSerializer(serializers.ModelSerializer):
    customer_id = serializers.UUIDField(source="user.id", read_only=True)
    customer_name = serializers.SerializerMethodField()
    customer_email = serializers.EmailField(source="user.email", read_only=True)
    customer_phone = serializers.SerializerMethodField()
    items_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "customer_id",
            "customer_name",
            "customer_email",
            "customer_phone",
            "items_count",
            "subtotal",
            "discount_amount",
            "shipping_charge",
            "total_amount",
            "payment_method",
            "payment_status",
            "order_status",
            "created_at",
            "updated_at",
        ]

    def get_customer_name(self, obj):
        full_name = f"{obj.user.first_name} {obj.user.last_name}".strip()
        return full_name or obj.user.email

    def get_customer_phone(self, obj):
        if obj.user.phone:
            return obj.user.phone

        shipping_address = getattr(obj, "shipping_address", None)
        return shipping_address.phone if shipping_address else ""


class AdminOrderPaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = [
            "id",
            "payment_method",
            "status",
            "amount",
            "transaction_id",
            "razorpay_order_id",
            "razorpay_payment_id",
            "failure_reason",
            "paid_at",
            "created_at",
            "updated_at",
        ]


class AdminOrderDetailSerializer(serializers.ModelSerializer):
    customer = serializers.SerializerMethodField()
    coupon_code = serializers.SerializerMethodField()
    items = OrderDetailItemSerializer(many=True, read_only=True)
    shipping_address = OrderAddressSerializer(read_only=True, allow_null=True)
    payments = AdminOrderPaymentSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "customer",
            "subtotal",
            "discount_amount",
            "shipping_charge",
            "total_amount",
            "coupon_code",
            "payment_method",
            "payment_status",
            "order_status",
            "stock_reservation_status",
            "reservation_expires_at",
            "cancellation_reason",
            "created_at",
            "updated_at",
            "shipping_address",
            "items",
            "payments",
        ]

    def get_customer(self, obj):
        full_name = f"{obj.user.first_name} {obj.user.last_name}".strip()
        shipping_address = getattr(obj, "shipping_address", None)
        phone = obj.user.phone or (
            shipping_address.phone if shipping_address else ""
        )

        return {
            "id": str(obj.user.id),
            "name": full_name or obj.user.email,
            "email": obj.user.email,
            "phone": phone,
        }

    def get_coupon_code(self, obj):
        redemption = getattr(obj, "coupon_redemption", None)
        return (
            redemption.coupon.code
            if redemption and redemption.coupon
            else None
        )


class CreateReturnRequestSerializer(serializers.Serializer):
    reason = serializers.CharField(
        required=True,
        allow_blank=False,
        trim_whitespace=True,
    )
    image = serializers.ImageField(
        required=False,
        allow_null=True,
    )

    def validate_reason(self, value):
        try:
            return validate_return_reason(value)
        except serializers.ValidationError as exc:
            detail = exc.detail
            if isinstance(detail, dict) and "reason" in detail:
                raise serializers.ValidationError(detail["reason"])
            raise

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
        except (
            UnidentifiedImageError,
            Image.DecompressionBombError,
            OSError,
            ValueError,
        ):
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


class ReturnRequestSerializer(serializers.ModelSerializer):
    order_id = serializers.UUIDField(source="order.id", read_only=True)
    order_item_id = serializers.UUIDField(source="order_item.id", read_only=True)
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = ReturnRequest
        fields = [
            "id",
            "order_id",
            "order_item_id",
            "reason",
            "image_url",
            "status",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_image_url(self, obj):
        if not obj.image_public_id:
            return None

        return cloudinary_url(
            obj.image_public_id,
            secure=True,
        )[0]


class CustomerReturnRequestListSerializer(ReturnRequestSerializer):
    order_number = serializers.CharField(
        source="order.order_number",
        read_only=True,
    )
    order_item = OrderListItemSerializer(read_only=True)

    class Meta(ReturnRequestSerializer.Meta):
        fields = ReturnRequestSerializer.Meta.fields + [
            "order_number",
            "order_item",
        ]
        read_only_fields = fields


class AdminReturnOrderSummarySerializer(serializers.ModelSerializer):
    coupon_code = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "order_status",
            "payment_method",
            "payment_status",
            "subtotal",
            "discount_amount",
            "shipping_charge",
            "total_amount",
            "coupon_code",
        ]
        read_only_fields = fields

    def get_coupon_code(self, obj):
        redemption = getattr(obj, "coupon_redemption", None)
        return (
            redemption.coupon.code
            if redemption and redemption.coupon
            else None
        )


class AdminReturnRequestListSerializer(ReturnRequestSerializer):
    order_number = serializers.CharField(
        source="order.order_number",
        read_only=True,
    )
    customer = serializers.SerializerMethodField()
    order_item = OrderListItemSerializer(read_only=True)

    class Meta(ReturnRequestSerializer.Meta):
        fields = ReturnRequestSerializer.Meta.fields + [
            "order_number",
            "customer",
            "order_item",
        ]
        read_only_fields = fields

    def get_customer(self, obj):
        user = obj.order.user
        full_name = f"{user.first_name} {user.last_name}".strip()
        shipping_address = getattr(obj.order, "shipping_address", None)
        phone = user.phone or (
            shipping_address.phone if shipping_address else ""
        )

        return {
            "id": str(user.id),
            "name": full_name or user.email,
            "email": user.email,
            "phone": phone,
        }


class AdminReturnRequestDetailSerializer(AdminReturnRequestListSerializer):
    order_item = OrderDetailItemSerializer(read_only=True)
    order_summary = AdminReturnOrderSummarySerializer(
        source="order",
        read_only=True,
    )
    shipping_address = OrderAddressSerializer(
        source="order.shipping_address",
        read_only=True,
        allow_null=True,
    )

    class Meta(AdminReturnRequestListSerializer.Meta):
        fields = AdminReturnRequestListSerializer.Meta.fields + [
            "order_summary",
            "shipping_address",
        ]
        read_only_fields = fields


class AdminReturnRequestStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=[
            ReturnRequest.Status.APPROVED,
            ReturnRequest.Status.REJECTED,
        ]
    )

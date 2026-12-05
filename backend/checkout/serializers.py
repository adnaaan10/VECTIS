from rest_framework import serializers
from cart.serializers import CartItemSerializer
from users.serializers import AddressSerializer
from coupons.models import Coupon
from users.models import Address


class CheckoutSummarySerializer(serializers.Serializer):

    address_id = serializers.UUIDField()

    coupon_code = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True,
        max_length=50
    )

    def validate_coupon_code(self, value):
        if value is None:
            return None

        value = value.strip().upper()

        return value or None

    



class CheckoutCouponSerializer(serializers.ModelSerializer):

    class Meta:
        model = Coupon
        fields = [
            "code",
            "discount_type",
            "discount_value",
        ]


class CheckoutResponseSerializer(serializers.Serializer):

    items = CartItemSerializer(many=True)

    address = AddressSerializer()

    subtotal = serializers.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    coupon = CheckoutCouponSerializer(
        allow_null=True,
        required = False
    )

    discount = serializers.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    shipping_charge = serializers.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    total_amount = serializers.DecimalField(
        max_digits=10,
        decimal_places=2
    )
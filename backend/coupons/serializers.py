from rest_framework import serializers
from .models import Coupon,MAX_COUPON_DISCOUNT_PERCENTAGE

class CouponAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = Coupon
        fields = [
            "id",
            "code",
            "discount_type",
            "discount_value",
            "minimum_order_amount",
            "maximum_discount",
            "start_date",
            "expiry_date",
            "total_usage_limit",
            "per_user_limit",
            "is_active",
            "is_deleted",
            "created_at",
            "updated_at",
        ]

        read_only_fields =[
            "id",
            "is_active",
            "is_deleted",
            "created_at",
            "updated_at"
        ]


    def validate_code(self, value):

        value = value.strip().upper()

        if not value:
            raise serializers.ValidationError(
                "Coupon code cannot be empty."
            )

        queryset = Coupon.objects.filter(code__iexact=value)

        if self.instance:
            queryset = queryset.exclude(
                pk=self.instance.pk
            )

        if queryset.exists():
            raise serializers.ValidationError(
                "A coupon with this code already exists."
            )

        return value

    def validate_discount_value(self,value):
        if value <= 0:
            raise serializers.ValidationError("The discount value must be greater than 0")

        return value

    def validate_minimum_order_amount(self,value):
        if value < 0:
            raise serializers.ValidationError("The minimum order amount must be greater than or equal to 0.")

        return value

    def validate_maximum_discount(self,value):
        if value is not None and value <= 0:
            raise serializers.ValidationError("The maximum discount value must be greater than 0")

        return value

    def validate_total_usage_limit(self,value):
        if value is not None and value <= 0:
            raise serializers.ValidationError("The total usage limit must be greater than 0")

        return value


    def validate_per_user_limit(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError(
                "The per-user usage limit must be greater than 0."
            )
        return value

    

    def validate(self, attrs):

        # Get submitted values or existing instance values during updates.
        discount_type = attrs.get(
            "discount_type",
            getattr(self.instance, "discount_type", None)
        )

        maximum_discount = attrs.get(
            "maximum_discount",
            getattr(self.instance, "maximum_discount", None)
        )

        start_date = attrs.get(
            "start_date",
            getattr(self.instance, "start_date", None)
        )

        expiry_date = attrs.get(
            "expiry_date",
            getattr(self.instance, "expiry_date", None)
        )

        errors = {}

        if discount_type == Coupon.CouponMethod.PERCENTAGE:

            discount_value = attrs.get(
                "discount_value",
                getattr(self.instance, "discount_value", None)
            )

            if discount_value is not None and discount_value > MAX_COUPON_DISCOUNT_PERCENTAGE:
                errors["discount_value"] = (
                    f"Percentage discount cannot exceed {MAX_COUPON_DISCOUNT_PERCENTAGE}%."
                )

        elif discount_type == Coupon.CouponMethod.FIXED:

            if maximum_discount is not None:
                errors["maximum_discount"] = (
                    "Maximum discount is only applicable "
                    "to percentage coupons."
                )

        if (
            start_date
            and expiry_date
            and expiry_date < start_date
        ):
            errors["expiry_date"] = (
                "Expiry date must be after or equal to start date."
            )

        if errors:
            raise serializers.ValidationError(errors)

        return attrs



class CouponStatusSerializer(serializers.ModelSerializer):

    class Meta:
        model = Coupon
        fields = ["is_active"]
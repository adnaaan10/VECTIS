from django.db import models
import uuid
from django.db.models import Q
from django.db.models.functions import Lower
from django.core.exceptions import ValidationError


MAX_COUPON_DISCOUNT_PERCENTAGE = 80

class Coupon(models.Model):

    class CouponMethod(models.TextChoices):
        PERCENTAGE = "PERCENTAGE","Percentage"
        FIXED = "FIXED","Fixed Amount"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    code = models.CharField(max_length=50)

    discount_type = models.CharField(
        max_length=20,
        choices=CouponMethod.choices
    )

    discount_value = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    minimum_order_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )

    maximum_discount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True
    )

    start_date = models.DateTimeField()
    expiry_date = models.DateTimeField()

    total_usage_limit = models.PositiveIntegerField(
        null=True,
        blank=True
    )

    per_user_limit = models.PositiveIntegerField(
        null=True,
        blank=True
    )

    is_active = models.BooleanField(default=True)
    is_deleted = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                Lower("code"),
                name="unique_coupon_code_case_insensitive"
            ),
            models.CheckConstraint(
                condition=Q(discount_value__gt=0),
                name="coupon_discount_value_positive"
            ),
            models.CheckConstraint(
                condition=(
                    ~Q(discount_type="PERCENTAGE")
                    | Q(discount_value__lte=MAX_COUPON_DISCOUNT_PERCENTAGE)
                ),
                name="coupon_percentage_max_100"
            ),

            models.CheckConstraint(
                condition=Q(minimum_order_amount__gte=0),
                name="coupon_minimum_order_non_negative"
            ),

            models.CheckConstraint(
                condition=(
                    Q(maximum_discount__isnull=True)
                    | Q(maximum_discount__gt=0)
                ),
                name="coupon_maximum_discount_positive"
            ),

            models.CheckConstraint(
                condition=(
                    Q(total_usage_limit__isnull=True)
                    | Q(total_usage_limit__gt=0)
                ),
                name="coupon_total_limit_positive"
            ),

            models.CheckConstraint(
                condition=(
                    Q(per_user_limit__isnull=True)
                    | Q(per_user_limit__gt=0)
                ),
                name="coupon_user_limit_positive"
            ),

            models.CheckConstraint(
                condition=Q(expiry_date__gte=models.F("start_date")),
                name="coupon_expiry_after_start"
            ),

            models.CheckConstraint(
                condition=(
                    Q(discount_type="PERCENTAGE")
                    | Q(maximum_discount__isnull=True)
                ),
                name="coupon_max_discount_percentage_only"
            ),
        ]


    def save(self, *args,**kwargs):
        self.code = self.code.strip().upper()
        super().save(*args, **kwargs)


    
    def clean(self):
        errors = {}

        if self.code and not self.code.strip():
            errors["code"] = "Coupon code cannot be empty."

        if self.discount_type == self.CouponMethod.PERCENTAGE:
            if self.maximum_discount is not None and self.maximum_discount <= 0:
                errors["maximum_discount"] = (
                    "Maximum discount must be greater than zero."
                )

        elif self.discount_type == self.CouponMethod.FIXED:
            if self.maximum_discount is not None:
                errors["maximum_discount"] = (
                    "Maximum discount is only applicable to percentage coupons."
                )

        if (
            self.start_date
            and self.expiry_date
            and self.expiry_date < self.start_date
        ):
            errors["expiry_date"] = (
                "Expiry date must be after or equal to the start date."
            )

        if errors:
            raise ValidationError(errors)


    def __str__(self):
        return self.code
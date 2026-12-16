import uuid

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import F, Q
from coupons.models import Coupon

class Order(models.Model):

    class PaymentMethod(models.TextChoices):
        RAZORPAY = "RAZORPAY", "Razorpay"
        COD = "COD", "Cash on Delivery"
        WALLET = "WALLET", "Wallet"

    class PaymentStatus(models.TextChoices):
        PENDING = "PENDING", "Pending"
        PAID = "PAID", "Paid"
        FAILED = "FAILED", "Failed"
        PARTIALLY_REFUNDED = "PARTIALLY_REFUNDED", "Partially Refunded"
        REFUNDED = "REFUNDED", "Refunded"

    class OrderStatus(models.TextChoices):
        PLACED = "PLACED", "Placed"
        CONFIRMED = "CONFIRMED", "Confirmed"
        PROCESSING = "PROCESSING", "Processing"
        SHIPPED = "SHIPPED", "Shipped"
        DELIVERED = "DELIVERED", "Delivered"
        CANCELLED = "CANCELLED", "Cancelled"

    class StockReservationStatus(models.TextChoices):
        ACTIVE = "ACTIVE", "Active"
        RELEASED = "RELEASED", "Released"
        CONSUMED = "CONSUMED", "Consumed"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="orders",
    )

    order_number = models.CharField(
        max_length=30,
        unique=True,
    )

    subtotal = models.DecimalField(
        max_digits=12,
        decimal_places=2,
    )

    discount_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    shipping_charge = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    total_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
    )

    payment_method = models.CharField(
        max_length=20,
        choices=PaymentMethod.choices,
    )

    payment_status = models.CharField(
        max_length=25,
        choices=PaymentStatus.choices,
        default=PaymentStatus.PENDING,
    )

    order_status = models.CharField(
        max_length=20,
        choices=OrderStatus.choices,
        default=OrderStatus.PLACED,
    )

    reservation_expires_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    stock_reservation_status = models.CharField(
        max_length=10,
        choices=StockReservationStatus.choices,
        default=StockReservationStatus.ACTIVE,
    )

    cancellation_reason = models.TextField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=(
                    Q(subtotal__gte=0)
                    & Q(discount_amount__gte=0)
                    & Q(shipping_charge__gte=0)
                    & Q(total_amount__gte=0)
                ),
                name="order_amounts_non_negative",
            ),
            models.CheckConstraint(
                condition=Q(discount_amount__lte=F("subtotal")),
                name="order_discount_not_greater_than_subtotal",
            ),
            models.CheckConstraint(
                condition=Q(
                    total_amount=(
                        F("subtotal")
                        - F("discount_amount")
                        + F("shipping_charge")
                    )
                ),
                name="order_total_amount_valid",
            ),
        ]

    def __str__(self):
        return self.order_number




class OrderItem(models.Model):

    class ItemStatus(models.TextChoices):
        ACTIVE = "ACTIVE", "Active"
        CANCELLED = "CANCELLED", "Cancelled"

    class StockReservationStatus(models.TextChoices):
        ACTIVE = "ACTIVE", "Active"
        RELEASED = "RELEASED", "Released"
        CONSUMED = "CONSUMED", "Consumed"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="items",
    )

    variant = models.ForeignKey(
        "products.ProductVariant",
        on_delete=models.PROTECT,
        related_name="order_items",
    )

    # Product snapshots
    product_name = models.CharField(max_length=255)
    product_slug = models.SlugField(max_length=280)
    product_model = models.CharField(
        max_length=150,
        null=True,
        blank=True,
    )
    brand_name = models.CharField(max_length=150)
    variant_sku = models.CharField(max_length=100)
    colour_name = models.CharField(max_length=100)
    colour_code = models.CharField(max_length=7)
    product_image_public_id = models.CharField(
        max_length=255,
        null=True,
        blank=True,
    )
    size_uk = models.PositiveSmallIntegerField()

    # Purchase details
    quantity = models.PositiveIntegerField()
    returned_quantity = models.PositiveIntegerField(default=0)

    unit_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
    )

    total_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
    )

    # Item cancellation and inventory
    item_status = models.CharField(
        max_length=10,
        choices=ItemStatus.choices,
        default=ItemStatus.ACTIVE,
    )

    stock_reservation_status = models.CharField(
        max_length=10,
        choices=StockReservationStatus.choices,
        default=StockReservationStatus.ACTIVE,
    )

    cancellation_reason = models.TextField(
        null=True,
        blank=True,
    )

    cancelled_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(quantity__gt=0),
                name="order_item_quantity_positive",
            ),
            models.CheckConstraint(
                condition=Q(returned_quantity__lte=F("quantity")),
                name="order_item_returned_quantity_valid",
            ),
            models.CheckConstraint(
                condition=(
                    Q(unit_price__gte=0)
                    & Q(total_price__gte=0)
                ),
                name="order_item_prices_non_negative",
            ),
            models.CheckConstraint(
                condition=Q(
                    total_price=F("unit_price") * F("quantity")
                ),
                name="order_item_total_price_valid",
            ),
        ]

    def __str__(self):
        return f"{self.product_name} - {self.quantity}"




class OrderAddress(models.Model):

    class AddressType(models.TextChoices):
        HOME = "HOME", "Home"
        WORK = "WORK", "Work"
        OTHER = "OTHER", "Other"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    order = models.OneToOneField(
        Order,
        on_delete=models.CASCADE,
        related_name="shipping_address",
    )

    address_type = models.CharField(
        max_length=10,
        choices=AddressType.choices,
        default=AddressType.HOME,
    )

    full_name = models.CharField(max_length=100)
    phone = models.CharField(max_length=15)

    address_line_1 = models.CharField(max_length=255)
    address_line_2 = models.CharField(
        max_length=255,
        blank=True,
    )
    landmark = models.CharField(
        max_length=150,
        blank=True,
    )

    city = models.CharField(max_length=100)
    state = models.CharField(max_length=100)
    postal_code = models.CharField(max_length=10)
    country = models.CharField(
        max_length=100,
        default="India",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.full_name} - {self.order.order_number}"



class CouponRedemption(models.Model):

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    coupon = models.ForeignKey(
        Coupon,
        on_delete=models.PROTECT,
        related_name="redemptions",
    )

    order = models.OneToOneField(
        Order,
        on_delete=models.CASCADE,
        related_name="coupon_redemption",
    )

    discount_amount = models.DecimalField(max_digits=10, decimal_places=2)

    redeemed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-redeemed_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(discount_amount__gte=0),
                name="coupon_redemption_discount_positive",
            ),
        ]

    def __str__(self):
        return f"{self.coupon.code} - {self.order.order_number}"



class Payment(models.Model):

    class PaymentMethod(models.TextChoices):
        RAZORPAY = "RAZORPAY", "Razorpay"
        COD = "COD", "Cash on Delivery"
        WALLET = "WALLET", "Wallet"

    class PaymentStatus(models.TextChoices):
        PENDING = "PENDING", "Pending"
        SUCCESS = "SUCCESS", "Success"
        FAILED = "FAILED", "Failed"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.PROTECT,
        related_name="payments"
    )

    payment_method = models.CharField(
        max_length=20,
        choices=PaymentMethod.choices
    )

    transaction_id = models.CharField(
        max_length=255,
        null=True,
        blank=True
    )

    razorpay_order_id = models.CharField(
        max_length=255,
        unique=True,
        null=True,
        blank=True
    )

    razorpay_payment_id = models.CharField(
        max_length=255,
        unique=True,
        null=True,
        blank=True
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2
    )

    status = models.CharField(
        max_length=20,
        choices=PaymentStatus.choices,
        default=PaymentStatus.PENDING
    )

    failure_reason = models.TextField(
        null=True,
        blank=True
    )

    paid_at = models.DateTimeField(
        null=True,
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.order.order_number} - {self.payment_method} - {self.status}"


class ReturnRequest(models.Model):
    """
    Customer return request covering the full remaining unreturned quantity of
    an OrderItem (`order_item.quantity - order_item.returned_quantity`).
    Return request status is independent from Order payment and refund status.
    """

    class Status(models.TextChoices):
        REQUESTED = "REQUESTED", "Requested"
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"
        COMPLETED = "COMPLETED", "Completed"

    ACTIVE_STATUSES = (
        Status.REQUESTED,
        Status.APPROVED,
    )

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    order = models.ForeignKey(
        Order,
        on_delete=models.PROTECT,
        related_name="return_requests",
    )

    order_item = models.ForeignKey(
        OrderItem,
        on_delete=models.PROTECT,
        related_name="return_requests",
    )

    reason = models.TextField()

    image_public_id = models.CharField(
        max_length=255,
        null=True,
        blank=True,
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.REQUESTED,
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(
                fields=["status", "-created_at"],
                name="return_req_status_created_idx",
            ),
            models.Index(
                fields=["order", "-created_at"],
                name="return_req_order_created_idx",
            ),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["order_item"],
                condition=Q(status__in=["REQUESTED", "APPROVED"]),
                name="unique_active_return_request_per_order_item",
            ),
        ]

    @property
    def user(self):
        return self.order.user

    def clean(self):
        super().clean()

        errors = {}
        if self.order_id and self.order_item_id and self.order_item.order_id != self.order_id:
            errors["order_item"] = "Order item must belong to the specified order."

        if not (self.reason or "").strip():
            errors["reason"] = "Return reason is required."

        if errors:
            raise ValidationError(errors)

    def __str__(self):
        return f"ReturnRequest({self.order.order_number} - {self.order_item_id} - {self.status})"

import uuid
from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import F, Q


class Wallet(models.Model):
    """Customer wallet storing current available balance."""

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="wallet",
    )

    balance = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal("0.00"),
    )

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(balance__gte=0),
                name="wallet_balance_non_negative",
            ),
        ]

    def __str__(self):
        return f"Wallet ({self.user.email}) - {self.balance}"


class WalletTransactionQuerySet(models.QuerySet):
    """QuerySet blocking bulk mutations or deletions on wallet ledger rows."""

    def update(self, **kwargs):
        raise ValidationError(
            "Wallet transactions are immutable and cannot be updated."
        )

    def bulk_update(self, objs, fields, batch_size=None):
        raise ValidationError(
            "Wallet transactions are immutable and cannot be bulk updated."
        )

    def delete(self):
        raise ValidationError(
            "Wallet transactions are immutable and cannot be deleted."
        )


WalletTransactionManager = models.Manager.from_queryset(
    WalletTransactionQuerySet
)


class WalletTransaction(models.Model):
    """Immutable append-only credit/debit ledger entry for a customer wallet."""

    class TransactionType(models.TextChoices):
        CREDIT = "CREDIT", "Credit"
        DEBIT = "DEBIT", "Debit"

    class TransactionSource(models.TextChoices):
        ORDER_PAYMENT = "ORDER_PAYMENT", "Order Payment"
        ORDER_CANCELLATION_REFUND = (
            "ORDER_CANCELLATION_REFUND",
            "Order Cancellation Refund",
        )
        ITEM_CANCELLATION_REFUND = (
            "ITEM_CANCELLATION_REFUND",
            "Item Cancellation Refund",
        )
        RETURN_REFUND = "RETURN_REFUND", "Return Refund"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    wallet = models.ForeignKey(
        Wallet,
        on_delete=models.PROTECT,
        related_name="transactions",
    )

    transaction_type = models.CharField(
        max_length=10,
        choices=TransactionType.choices,
    )

    source = models.CharField(
        max_length=40,
        choices=TransactionSource.choices,
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
    )

    balance_before = models.DecimalField(
        max_digits=12,
        decimal_places=2,
    )

    balance_after = models.DecimalField(
        max_digits=12,
        decimal_places=2,
    )

    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="wallet_transactions",
    )

    order_item = models.ForeignKey(
        "orders.OrderItem",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="wallet_transactions",
    )

    idempotency_key = models.CharField(
        max_length=120,
        unique=True,
    )

    description = models.CharField(
        max_length=255,
        blank=True,
        default="",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    objects = WalletTransactionManager()

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(
                fields=["wallet", "-created_at"],
                name="wallet_tx_wallet_created_idx",
            ),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(amount__gt=0),
                name="wallet_tx_amount_positive",
            ),
            models.CheckConstraint(
                condition=Q(balance_before__gte=0) & Q(balance_after__gte=0),
                name="wallet_tx_balances_non_negative",
            ),
            models.CheckConstraint(
                condition=(
                    (
                        Q(transaction_type="CREDIT")
                        & Q(balance_after=F("balance_before") + F("amount"))
                    )
                    | (
                        Q(transaction_type="DEBIT")
                        & Q(balance_after=F("balance_before") - F("amount"))
                    )
                ),
                name="wallet_tx_balance_arithmetic_valid",
            ),
        ]

    def save(self, *args, **kwargs):
        # Application-level append-only guard; direct SQL updates remain outside ORM scope.
        if not self._state.adding:
            raise ValidationError(
                "Wallet transactions are immutable and cannot be modified."
            )

        if kwargs.get("force_update") or kwargs.get("update_fields") is not None:
            raise ValidationError(
                "Wallet transactions are immutable and cannot be updated."
            )

        kwargs["force_insert"] = True
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ValidationError(
            "Wallet transactions are immutable and cannot be deleted."
        )

    def __str__(self):
        return (
            f"{self.wallet.user.email} - {self.transaction_type} "
            f"{self.amount} ({self.source})"
        )

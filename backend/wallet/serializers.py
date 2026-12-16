from rest_framework import serializers

from .models import Wallet, WalletTransaction


class WalletSerializer(serializers.ModelSerializer):
    """Read-only serializer for the authenticated customer's wallet."""

    class Meta:
        model = Wallet
        fields = [
            "id",
            "balance",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class WalletTransactionSerializer(serializers.ModelSerializer):
    """Read-only serializer for customer wallet ledger entries."""

    class Meta:
        model = WalletTransaction
        fields = [
            "id",
            "transaction_type",
            "source",
            "amount",
            "balance_before",
            "balance_after",
            "description",
            "created_at",
        ]
        read_only_fields = fields

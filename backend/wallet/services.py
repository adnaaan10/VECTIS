from decimal import Decimal, InvalidOperation

from django.db import IntegrityError, transaction
from rest_framework.exceptions import ValidationError

from orders.models import Order, OrderItem

from .models import Wallet, WalletTransaction


ALLOWED_CREDIT_SOURCES = {
    WalletTransaction.TransactionSource.ORDER_CANCELLATION_REFUND,
    WalletTransaction.TransactionSource.ITEM_CANCELLATION_REFUND,
    WalletTransaction.TransactionSource.RETURN_REFUND,
}

ALLOWED_DEBIT_SOURCES = {
    WalletTransaction.TransactionSource.ORDER_PAYMENT,
}

MAX_WALLET_AMOUNT = Decimal("9999999999.99")
TWO_DECIMAL_PLACES = Decimal("0.01")
MAX_IDEMPOTENCY_KEY_LENGTH = 120
MAX_DESCRIPTION_LENGTH = 255


def _validate_user(user):
    """Ensure the supplied user is saved and authenticated."""
    user_state = getattr(user, "_state", None)
    if (
        user is None
        or not getattr(user, "is_authenticated", False)
        or getattr(user, "pk", None) is None
        or (user_state is not None and user_state.adding)
    ):
        raise ValidationError({
            "user": "A valid authenticated user is required."
        })

    return user


def _normalize_amount(amount):
    """Parse and validate a positive monetary amount with at most 2 decimals."""
    if amount is None or isinstance(amount, bool):
        raise ValidationError({
            "amount": "A valid positive amount is required."
        })

    raw_value = str(amount).strip()
    if not raw_value:
        raise ValidationError({
            "amount": "A valid positive amount is required."
        })

    try:
        parsed = Decimal(raw_value)
    except (InvalidOperation, ValueError, TypeError):
        raise ValidationError({
            "amount": "Amount must be a valid decimal number."
        })

    if not parsed.is_finite():
        raise ValidationError({
            "amount": "Amount must be a finite number."
        })

    if parsed <= Decimal("0.00"):
        raise ValidationError({
            "amount": "Amount must be greater than zero."
        })

    try:
        normalized = parsed.quantize(TWO_DECIMAL_PLACES)
    except InvalidOperation:
        raise ValidationError({
            "amount": "Amount exceeds the maximum supported wallet limit."
        })
        
    if parsed != normalized:
        raise ValidationError({
            "amount": "Amount cannot have more than two decimal places."
        })

    if normalized > MAX_WALLET_AMOUNT:
        raise ValidationError({
            "amount": "Amount exceeds the maximum supported wallet limit."
        })

    return normalized


def _validate_source(source, allowed_sources):
    """Validate that source is a supported choice for the requested operation."""
    if (
        source not in WalletTransaction.TransactionSource.values
        or source not in allowed_sources
    ):
        raise ValidationError({
            "source": "Invalid transaction source for this wallet operation."
        })

    return source


def _normalize_idempotency_key(idempotency_key):
    """Validate and normalize a non-empty idempotency key within schema bounds."""
    if not isinstance(idempotency_key, str):
        raise ValidationError({
            "idempotency_key": "A valid idempotency key is required."
        })

    normalized = idempotency_key.strip()
    if not normalized:
        raise ValidationError({
            "idempotency_key": "Idempotency key cannot be blank."
        })

    if len(normalized) > MAX_IDEMPOTENCY_KEY_LENGTH:
        raise ValidationError({
            "idempotency_key": (
                f"Idempotency key cannot exceed {MAX_IDEMPOTENCY_KEY_LENGTH} characters."
            )
        })

    return normalized


def _validate_order_references(user, order=None, order_item=None):
    """Validate saved state, ownership, and consistency of optional order links."""
    if order is not None:
        if (
            not isinstance(order, Order)
            or getattr(order, "pk", None) is None
            or order._state.adding
        ):
            raise ValidationError({
                "order": "A valid saved order is required."
            })

        if order.user_id != user.id:
            raise ValidationError({
                "order": "Order does not belong to the specified user."
            })

    if order_item is not None:
        if (
            not isinstance(order_item, OrderItem)
            or getattr(order_item, "pk", None) is None
            or order_item._state.adding
        ):
            raise ValidationError({
                "order_item": "A valid saved order item is required."
            })

        if order is not None and order_item.order_id != order.id:
            raise ValidationError({
                "order_item": "Order item does not belong to the specified order."
            })

        if order is None and order_item.order.user_id != user.id:
            raise ValidationError({
                "order_item": "Order item does not belong to the specified user."
            })


def _normalize_description(description):
    """Normalize optional ledger description to fit column constraints."""
    if description is None:
        return ""

    if not isinstance(description, str):
        raise ValidationError({
            "description": "Description must be a string."
        })

    return description.strip()[:MAX_DESCRIPTION_LENGTH]


def _assert_idempotent_match(
    existing_tx,
    wallet,
    expected_type,
    expected_source,
    expected_amount,
    order=None,
    order_item=None,
):
    """Reject reuse of an idempotency key with conflicting transaction details."""
    expected_order_id = order.id if order is not None else None
    expected_order_item_id = order_item.id if order_item is not None else None

    if (
        existing_tx.wallet_id != wallet.id
        or existing_tx.transaction_type != expected_type
        or existing_tx.source != expected_source
        or existing_tx.amount != expected_amount
        or existing_tx.order_id != expected_order_id
        or existing_tx.order_item_id != expected_order_item_id
    ):
        raise ValidationError({
            "idempotency_key": (
                "Idempotency key has already been used for a different transaction."
            )
        })


def get_or_create_wallet(user):
    """Retrieve or atomically provision a wallet for the specified user."""
    _validate_user(user)

    wallet = Wallet.objects.filter(user=user).first()
    if wallet is not None:
        return wallet

    try:
        with transaction.atomic():
            return Wallet.objects.create(user=user)
    except IntegrityError:
        existing = Wallet.objects.filter(user=user).first()
        if existing is not None:
            return existing
        raise


def _get_or_create_locked_wallet(user):
    """
    Retrieve and row-lock the user's wallet using select_for_update().

    Must be called inside an active transaction.atomic() block.
    """
    _validate_user(user)

    wallet = Wallet.objects.select_for_update().filter(user=user).first()
    if wallet is not None:
        return wallet

    try:
        with transaction.atomic():
            Wallet.objects.create(user=user)
    except IntegrityError:
        existing = Wallet.objects.select_for_update().filter(user=user).first()
        if existing is not None:
            return existing
        raise

    return Wallet.objects.select_for_update().get(user=user)


def _apply_wallet_transaction(
    *,
    user,
    amount,
    transaction_type,
    source,
    idempotency_key,
    order=None,
    order_item=None,
    description="",
):
    """
    Atomically apply a validated credit or debit and append an immutable ledger row.

    Must be called inside an active transaction.atomic() block because wallet
    locking relies on select_for_update().
    Returns (wallet, transaction, created).
    """
    if transaction_type not in WalletTransaction.TransactionType.values:
        raise ValidationError({
            "transaction_type": "Invalid wallet transaction type."
        })

    wallet = _get_or_create_locked_wallet(user)

    existing_tx = (
        WalletTransaction.objects
        .filter(idempotency_key=idempotency_key)
        .first()
    )
    if existing_tx is not None:
        _assert_idempotent_match(
            existing_tx=existing_tx,
            wallet=wallet,
            expected_type=transaction_type,
            expected_source=source,
            expected_amount=amount,
            order=order,
            order_item=order_item,
        )
        return wallet, existing_tx, False

    if not wallet.is_active:
        raise ValidationError({
            "wallet": "This wallet is inactive."
        })

    if (
        transaction_type == WalletTransaction.TransactionType.DEBIT
        and wallet.balance < amount
    ):
        raise ValidationError({
            "wallet": "Insufficient wallet balance."
        })

    balance_before = wallet.balance
    if transaction_type == WalletTransaction.TransactionType.CREDIT:
        balance_after = balance_before + amount
    else:
        balance_after = balance_before - amount

    if balance_after > MAX_WALLET_AMOUNT:
        raise ValidationError({
            "wallet": "Resulting wallet balance exceeds the maximum supported limit."
        })

    try:
        with transaction.atomic():
            wallet.balance = balance_after
            wallet.save(update_fields=["balance", "updated_at"])

            created_tx = WalletTransaction.objects.create(
                wallet=wallet,
                transaction_type=transaction_type,
                source=source,
                amount=amount,
                balance_before=balance_before,
                balance_after=balance_after,
                order=order,
                order_item=order_item,
                idempotency_key=idempotency_key,
                description=description,
            )

            return wallet, created_tx, True
    except IntegrityError:
        existing_tx = (
            WalletTransaction.objects
            .filter(idempotency_key=idempotency_key)
            .first()
        )
        if existing_tx is not None:
            _assert_idempotent_match(
                existing_tx=existing_tx,
                wallet=wallet,
                expected_type=transaction_type,
                expected_source=source,
                expected_amount=amount,
                order=order,
                order_item=order_item,
            )
            wallet.refresh_from_db()
            return wallet, existing_tx, False
        raise


@transaction.atomic
def credit_wallet(
    *,
    user,
    amount,
    source,
    idempotency_key,
    order=None,
    order_item=None,
    description="",
):
    """Validate inputs and atomically credit the customer's wallet."""
    _validate_user(user)
    normalized_amount = _normalize_amount(amount)
    _validate_source(source, ALLOWED_CREDIT_SOURCES)
    normalized_key = _normalize_idempotency_key(idempotency_key)
    _validate_order_references(user, order=order, order_item=order_item)
    normalized_description = _normalize_description(description)

    return _apply_wallet_transaction(
        user=user,
        amount=normalized_amount,
        transaction_type=WalletTransaction.TransactionType.CREDIT,
        source=source,
        idempotency_key=normalized_key,
        order=order,
        order_item=order_item,
        description=normalized_description,
    )


@transaction.atomic
def debit_wallet(
    *,
    user,
    amount,
    source,
    idempotency_key,
    order=None,
    order_item=None,
    description="",
):
    """Validate inputs and atomically debit the customer's wallet."""
    _validate_user(user)
    normalized_amount = _normalize_amount(amount)
    _validate_source(source, ALLOWED_DEBIT_SOURCES)
    normalized_key = _normalize_idempotency_key(idempotency_key)
    _validate_order_references(user, order=order, order_item=order_item)
    normalized_description = _normalize_description(description)

    return _apply_wallet_transaction(
        user=user,
        amount=normalized_amount,
        transaction_type=WalletTransaction.TransactionType.DEBIT,
        source=source,
        idempotency_key=normalized_key,
        order=order,
        order_item=order_item,
        description=normalized_description,
    )

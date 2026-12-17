from datetime import datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.db.models import Count, ExpressionWrapper, F, IntegerField, Sum
from django.db.models.functions import Coalesce, TruncDate
from django.utils import timezone

from orders.models import Order, Payment
from products.models import Product, ProductVariant
from users.models import User
from wallet.models import WalletTransaction

DASHBOARD_TIMEZONE = ZoneInfo("Asia/Kolkata")
SALES_OVERVIEW_DAYS = 7
LOW_STOCK_THRESHOLD = 5
LOW_STOCK_ALERT_LIMIT = 10
RECENT_ORDERS_LIMIT = 5

REFUND_TRANSACTION_SOURCES = (
    WalletTransaction.TransactionSource.ORDER_CANCELLATION_REFUND,
    WalletTransaction.TransactionSource.ITEM_CANCELLATION_REFUND,
    WalletTransaction.TransactionSource.RETURN_REFUND,
)


def _get_net_revenue():
    """
    Calculate total net revenue as successful Payment collections minus
    eligible order-linked wallet refund credits.
    """
    collected_payments = Payment.objects.filter(
        status=Payment.PaymentStatus.SUCCESS,
    ).aggregate(
        total=Coalesce(Sum("amount"), Decimal("0.00")),
    )["total"]

    refunded_amount = WalletTransaction.objects.filter(
        transaction_type=WalletTransaction.TransactionType.CREDIT,
        source__in=REFUND_TRANSACTION_SOURCES,
        order__isnull=False,
    ).aggregate(
        total=Coalesce(Sum("amount"), Decimal("0.00")),
    )["total"]

    return collected_payments - refunded_amount


def _get_summary_metrics(low_stock_count):
    """Build top-level KPI summary counts and net revenue."""
    return {
        "total_revenue": _get_net_revenue(),
        "total_orders": Order.objects.count(),
        "total_customers": User.objects.filter(role=User.Role.USER).count(),
        "total_products": Product.objects.filter(is_deleted=False).count(),
        "low_stock_count": low_stock_count,
    }


def _get_sales_overview():
    """
    Aggregate daily orders count and net revenue over the last 7 days in
    Asia/Kolkata, zero-filling dates with no activity.
    """
    today_ist = timezone.now().astimezone(DASHBOARD_TIMEZONE).date()
    start_date = today_ist - timedelta(days=SALES_OVERVIEW_DAYS - 1)
    start_dt = datetime.combine(start_date, time.min, tzinfo=DASHBOARD_TIMEZONE)
    end_dt = datetime.combine(
        today_ist + timedelta(days=1),
        time.min,
        tzinfo=DASHBOARD_TIMEZONE,
    )

    order_rows = (
        Order.objects.filter(
            created_at__gte=start_dt,
            created_at__lt=end_dt,
        )
        .annotate(day=TruncDate("created_at", tzinfo=DASHBOARD_TIMEZONE))
        .values("day")
        .annotate(orders_count=Count("id"))
        .order_by("day")
    )
    orders_by_day = {row["day"]: row["orders_count"] for row in order_rows}

    payment_rows = (
        Payment.objects.annotate(
            effective_paid_at=Coalesce("paid_at", "created_at"),
        )
        .filter(
            status=Payment.PaymentStatus.SUCCESS,
            effective_paid_at__gte=start_dt,
            effective_paid_at__lt=end_dt,
        )
        .annotate(day=TruncDate("effective_paid_at", tzinfo=DASHBOARD_TIMEZONE))
        .values("day")
        .annotate(total=Coalesce(Sum("amount"), Decimal("0.00")))
        .order_by("day")
    )
    payments_by_day = {row["day"]: row["total"] for row in payment_rows}

    refund_rows = (
        WalletTransaction.objects.filter(
            transaction_type=WalletTransaction.TransactionType.CREDIT,
            source__in=REFUND_TRANSACTION_SOURCES,
            order__isnull=False,
            created_at__gte=start_dt,
            created_at__lt=end_dt,
        )
        .annotate(day=TruncDate("created_at", tzinfo=DASHBOARD_TIMEZONE))
        .values("day")
        .annotate(total=Coalesce(Sum("amount"), Decimal("0.00")))
        .order_by("day")
    )
    refunds_by_day = {row["day"]: row["total"] for row in refund_rows}

    overview = []
    for offset in range(SALES_OVERVIEW_DAYS):
        day = start_date + timedelta(days=offset)
        day_payments = payments_by_day.get(day, Decimal("0.00"))
        day_refunds = refunds_by_day.get(day, Decimal("0.00"))
        overview.append({
            "date": day,
            "revenue": day_payments - day_refunds,
            "orders_count": orders_by_day.get(day, 0),
        })

    return overview


def _get_low_stock_alerts():
    """
    Return the total count and top 10 lowest-stock sellable active variants
    whose available stock (stock_quantity - reserved_quantity) is <= 5.
    """
    low_stock_queryset = (
        ProductVariant.objects.filter(
            status=ProductVariant.Status.ACTIVE,
            product_colour__is_active=True,
            size__is_active=True,
            product_colour__product__status=Product.Status.ACTIVE,
            product_colour__product__is_deleted=False,
            product_colour__product__brand__is_active=True,
        )
        .annotate(
            dashboard_available_stock=ExpressionWrapper(
                F("stock_quantity") - F("reserved_quantity"),
                output_field=IntegerField(),
            )
        )
        .filter(dashboard_available_stock__lte=LOW_STOCK_THRESHOLD)
    )

    low_stock_count = low_stock_queryset.count()
    low_stock_alerts = list(
        low_stock_queryset.select_related(
            "product_colour__product",
            "product_colour__product__brand",
            "size",
        )
        .order_by(
            "dashboard_available_stock",
            "product_colour__product__name",
            "sku",
        )[:LOW_STOCK_ALERT_LIMIT]
    )

    return low_stock_count, low_stock_alerts


def _get_recent_orders():
    """Fetch the 5 newest orders with customer details and item counts."""
    return list(
        Order.objects.select_related("user")
        .annotate(items_count=Count("items"))
        .order_by("-created_at", "-id")[:RECENT_ORDERS_LIMIT]
    )


def get_admin_dashboard_summary():
    """Aggregate all operational summary data for the admin dashboard."""
    low_stock_count, low_stock_alerts = _get_low_stock_alerts()

    return {
        "summary": _get_summary_metrics(low_stock_count=low_stock_count),
        "sales_overview": _get_sales_overview(),
        "low_stock_alerts": low_stock_alerts,
        "recent_orders": _get_recent_orders(),
    }

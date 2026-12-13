
from django.core.management.base import BaseCommand
from django.utils import timezone

from orders.models import Order
from orders.services import expire_unpaid_razorpay_order


class Command(BaseCommand):
    help = "Expire unpaid Razorpay orders and release reserved stock."

    def handle(self, *args, **options):

        expired_order_ids = list(
            Order.objects.filter(
                payment_method=Order.PaymentMethod.RAZORPAY,
                payment_status__in=[
                    Order.PaymentStatus.PENDING,
                    Order.PaymentStatus.FAILED,
                ],
                order_status__in=[
                    Order.OrderStatus.PLACED,
                    Order.OrderStatus.CONFIRMED,
                ],
                stock_reservation_status=(
                    Order.StockReservationStatus.ACTIVE
                ),
                reservation_expires_at__lte=timezone.now(),
            ).values_list("id", flat=True)
        )

        expired_count = 0

        for order_id in expired_order_ids:
            try:
                expired = expire_unpaid_razorpay_order(order_id)

                if expired:
                    expired_count += 1

            except Exception as exc:
                self.stderr.write(
                    self.style.ERROR(
                        f"Failed to expire order {order_id}: {exc}"
                    )
                )

        self.stdout.write(
            self.style.SUCCESS(
                f"Expired {expired_count} Razorpay order(s)."
            )
        )
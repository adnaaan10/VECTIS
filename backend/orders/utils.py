import uuid

from django.utils import timezone


def generate_order_number():
    date_part = timezone.localdate().strftime("%Y%m%d")
    random_part = uuid.uuid4().hex[:8].upper()

    return f"VCT-{date_part}-{random_part}"
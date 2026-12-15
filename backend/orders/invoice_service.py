import io
from decimal import Decimal, ROUND_HALF_UP
from xml.sax.saxutils import escape
from zoneinfo import ZoneInfo

from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from rest_framework.exceptions import ValidationError

from .models import Order, OrderItem, Payment


ELIGIBLE_INVOICE_PAYMENT_STATUSES = {
    Order.PaymentStatus.PAID,
    Order.PaymentStatus.PARTIALLY_REFUNDED,
    Order.PaymentStatus.REFUNDED,
}

INVOICE_TIMEZONE = ZoneInfo("Asia/Kolkata")


def _get_active_items(order):
    """Return active order items while preserving any prefetched cache."""
    return [
        item
        for item in order.items.all()
        if item.item_status == OrderItem.ItemStatus.ACTIVE
    ]


def validate_invoice_eligibility(order):
    """Validate whether an invoice can be generated for the given order."""
    if order.order_status == Order.OrderStatus.CANCELLED:
        raise ValidationError({
            "order": "Invoices are not available for cancelled orders."
        })

    active_items = _get_active_items(order)
    if not active_items:
        raise ValidationError({
            "order": "Invoices are not available for orders with no active items."
        })

    if order.payment_status not in ELIGIBLE_INVOICE_PAYMENT_STATUSES:
        raise ValidationError({
            "payment": "Invoice is available only after payment is completed."
        })

    return active_items


def _get_latest_successful_payment(order):
    """Return the latest Payment record with SUCCESS status, if any."""
    successful_payments = [
        payment
        for payment in order.payments.all()
        if payment.status == Payment.PaymentStatus.SUCCESS
    ]
    if not successful_payments:
        return None

    return max(
        successful_payments,
        key=lambda payment: (
            payment.paid_at or payment.created_at,
            payment.created_at,
        ),
    )


def _safe_text(value, default=""):
    """Escape dynamic text cleanly for safe use inside ReportLab Paragraphs."""
    if value is None:
        return escape(default)

    text = str(value).strip()
    if not text:
        return escape(default)

    return escape(text)


def _format_currency(amount):
    """Format monetary values using ASCII-safe Rs. prefix."""
    value = Decimal("0.00") if amount is None else Decimal(str(amount))
    quantized = value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return f"Rs. {quantized:,.2f}"


def _format_datetime(dt):
    """Format a datetime cleanly in IST (Asia/Kolkata), safely handling naive values."""
    if dt is None:
        return "N/A"

    if timezone.is_naive(dt):
        dt = timezone.make_aware(dt, timezone.get_current_timezone())

    local_dt = timezone.localtime(dt, INVOICE_TIMEZONE)
    return local_dt.strftime("%d %b %Y, %I:%M %p IST")


def _build_styles():
    """Create shared ReportLab paragraph styles for the invoice."""
    base_styles = getSampleStyleSheet()
    ink = colors.HexColor("#111827")
    muted = colors.HexColor("#4B5563")

    return {
        "brand": ParagraphStyle(
            "VectisBrand",
            parent=base_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=20,
            leading=24,
            textColor=ink,
            alignment=TA_LEFT,
        ),
        "brand_sub": ParagraphStyle(
            "VectisBrandSub",
            parent=base_styles["Normal"],
            fontName="Helvetica",
            fontSize=9,
            leading=12,
            textColor=muted,
            alignment=TA_LEFT,
        ),
        "invoice_title": ParagraphStyle(
            "InvoiceTitle",
            parent=base_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=16,
            leading=20,
            textColor=ink,
            alignment=TA_RIGHT,
        ),
        "invoice_sub": ParagraphStyle(
            "InvoiceSub",
            parent=base_styles["Normal"],
            fontName="Helvetica",
            fontSize=9,
            leading=12,
            textColor=muted,
            alignment=TA_RIGHT,
        ),
        "section_heading": ParagraphStyle(
            "SectionHeading",
            parent=base_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=9,
            leading=12,
            textColor=muted,
        ),
        "body": ParagraphStyle(
            "InvoiceBody",
            parent=base_styles["Normal"],
            fontName="Helvetica",
            fontSize=9,
            leading=13,
            textColor=ink,
        ),
        "body_muted": ParagraphStyle(
            "InvoiceBodyMuted",
            parent=base_styles["Normal"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=12,
            textColor=muted,
        ),
        "body_right": ParagraphStyle(
            "InvoiceBodyRight",
            parent=base_styles["Normal"],
            fontName="Helvetica",
            fontSize=9,
            leading=13,
            textColor=ink,
            alignment=TA_RIGHT,
        ),
        "body_bold": ParagraphStyle(
            "InvoiceBodyBold",
            parent=base_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=9.5,
            leading=13,
            textColor=ink,
        ),
        "body_bold_right": ParagraphStyle(
            "InvoiceBodyBoldRight",
            parent=base_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=9.5,
            leading=13,
            textColor=ink,
            alignment=TA_RIGHT,
        ),
        "table_header": ParagraphStyle(
            "TableHeader",
            parent=base_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=9,
            leading=12,
            textColor=colors.white,
            alignment=TA_LEFT,
        ),
        "table_header_right": ParagraphStyle(
            "TableHeaderRight",
            parent=base_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=9,
            leading=12,
            textColor=colors.white,
            alignment=TA_RIGHT,
        ),
    }


def _build_header_and_meta(order, content_width, styles):
    """Build the VECTIS invoice header and order metadata section."""
    invoice_number = f"INV-{order.order_number}"

    header_table = Table(
        [
            [
                [
                    Paragraph("VECTIS", styles["brand"]),
                    Paragraph("Official Order Invoice", styles["brand_sub"]),
                ],
                [
                    Paragraph("INVOICE", styles["invoice_title"]),
                    Paragraph(_safe_text(invoice_number), styles["invoice_sub"]),
                ],
            ]
        ],
        colWidths=[content_width * 0.55, content_width * 0.45],
    )
    header_table.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("TOPPADDING", (0, 0), (-1, -1), 0),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ])
    )

    meta_table = Table(
        [
            [
                Paragraph(
                    f"<b>Invoice Number:</b> {_safe_text(invoice_number)}",
                    styles["body"],
                ),
                Paragraph(
                    f"<b>Order Number:</b> {_safe_text(order.order_number)}",
                    styles["body"],
                ),
            ],
            [
                Paragraph(
                    f"<b>Order Date:</b> {_safe_text(_format_datetime(order.created_at))}",
                    styles["body"],
                ),
                Paragraph(
                    f"<b>Order Status:</b> {_safe_text(order.get_order_status_display())}",
                    styles["body"],
                ),
            ],
        ],
        colWidths=[content_width * 0.50, content_width * 0.50],
    )
    meta_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F9FAFB")),
            ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#E5E7EB")),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ])
    )

    return [
        header_table,
        HRFlowable(width="100%", thickness=1, color=colors.HexColor("#111827")),
        Spacer(1, 8),
        meta_table,
        Spacer(1, 12),
    ]


def _build_customer_and_address_section(order, shipping_address, content_width, styles):
    """Build side-by-side customer and shipping address blocks."""
    user = order.user
    full_name = f"{user.first_name} {user.last_name}".strip() or user.email
    fallback_phone = shipping_address.phone if shipping_address else ""
    customer_phone = user.phone or fallback_phone or "N/A"

    customer_lines = [
        Paragraph("BILLED TO", styles["section_heading"]),
        Spacer(1, 3),
        Paragraph(_safe_text(full_name), styles["body_bold"]),
        Paragraph(f"Email: {_safe_text(user.email, 'N/A')}", styles["body"]),
        Paragraph(f"Phone: {_safe_text(customer_phone, 'N/A')}", styles["body"]),
    ]

    address_lines = [
        Paragraph("SHIPPED TO", styles["section_heading"]),
        Spacer(1, 3),
    ]

    if shipping_address:
        city_state_parts = [
            part.strip()
            for part in [shipping_address.city, shipping_address.state]
            if part and part.strip()
        ]
        city_state_pin = ", ".join(city_state_parts)
        postal_code = (shipping_address.postal_code or "").strip()
        if postal_code:
            city_state_pin = (
                f"{city_state_pin} - {postal_code}"
                if city_state_pin
                else postal_code
            )

        address_lines.append(
            Paragraph(
                f"{_safe_text(shipping_address.full_name)} ({_safe_text(shipping_address.get_address_type_display())})",
                styles["body_bold"],
            )
        )
        address_lines.append(
            Paragraph(_safe_text(shipping_address.address_line_1), styles["body"])
        )
        if (shipping_address.address_line_2 or "").strip():
            address_lines.append(
                Paragraph(_safe_text(shipping_address.address_line_2), styles["body"])
            )
        if (shipping_address.landmark or "").strip():
            address_lines.append(
                Paragraph(
                    f"Landmark: {_safe_text(shipping_address.landmark)}",
                    styles["body"],
                )
            )
        if city_state_pin:
            address_lines.append(
                Paragraph(_safe_text(city_state_pin), styles["body"])
            )
        if (shipping_address.country or "").strip():
            address_lines.append(
                Paragraph(_safe_text(shipping_address.country), styles["body"])
            )
        address_lines.append(
            Paragraph(
                f"Phone: {_safe_text(shipping_address.phone, 'N/A')}",
                styles["body"],
            )
        )
    else:
        address_lines.append(
            Paragraph("Shipping address not available.", styles["body_muted"])
        )

    info_table = Table(
        [[customer_lines, address_lines]],
        colWidths=[content_width * 0.48, content_width * 0.52],
    )
    info_table.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#E5E7EB")),
            ("LINEBEFORE", (1, 0), (1, 0), 0.5, colors.HexColor("#E5E7EB")),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ])
    )

    return [info_table, Spacer(1, 14)]


def _build_items_table(active_items, content_width, styles):
    """Build the line-item table containing only ACTIVE order items."""
    rows = [
        [
            Paragraph("Item Details", styles["table_header"]),
            Paragraph("Qty", styles["table_header_right"]),
            Paragraph("Unit Price", styles["table_header_right"]),
            Paragraph("Line Total", styles["table_header_right"]),
        ]
    ]

    for item in active_items:
        brand_parts = [_safe_text(item.brand_name)]
        if (item.product_model or "").strip():
            brand_parts.append(_safe_text(item.product_model))
        brand_parts.append(f"SKU: {_safe_text(item.variant_sku)}")
        variant_meta = (
            f"{' | '.join(brand_parts)}<br/>"
            f"Colour: {_safe_text(item.colour_name)} | Size: UK {_safe_text(item.size_uk)}"
        )

        item_cell = [
            Paragraph(_safe_text(item.product_name), styles["body_bold"]),
            Paragraph(variant_meta, styles["body_muted"]),
        ]

        rows.append([
            item_cell,
            Paragraph(_safe_text(item.quantity), styles["body_right"]),
            Paragraph(_safe_text(_format_currency(item.unit_price)), styles["body_right"]),
            Paragraph(_safe_text(_format_currency(item.total_price)), styles["body_right"]),
        ])

    items_table = Table(
        rows,
        colWidths=[
            content_width * 0.52,
            content_width * 0.10,
            content_width * 0.19,
            content_width * 0.19,
        ],
        repeatRows=1,
    )
    items_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#111827")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E5E7EB")),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ])
    )

    return [items_table, Spacer(1, 12)]


def _build_totals_table(order, coupon_redemption, content_width, styles):
    """Build the persisted order totals summary block."""
    summary_rows = [
        [
            Paragraph("Subtotal", styles["body"]),
            Paragraph(_safe_text(_format_currency(order.subtotal)), styles["body_right"]),
        ],
        [
            Paragraph("Shipping Charge", styles["body"]),
            Paragraph(_safe_text(_format_currency(order.shipping_charge)), styles["body_right"]),
        ],
    ]

    if order.discount_amount > 0 or coupon_redemption:
        coupon_code = (
            coupon_redemption.coupon.code
            if coupon_redemption and getattr(coupon_redemption, "coupon", None)
            else None
        )
        discount_label = (
            f"Coupon Discount ({_safe_text(coupon_code)})"
            if coupon_code
            else "Coupon Discount"
        )
        summary_rows.append([
            Paragraph(discount_label, styles["body"]),
            Paragraph(
                _safe_text(f"-{_format_currency(order.discount_amount)}"),
                styles["body_right"],
            ),
        ])

    summary_rows.append([
        Paragraph("Total Payable", styles["body_bold"]),
        Paragraph(
            _safe_text(_format_currency(order.total_amount)),
            styles["body_bold_right"],
        ),
    ])

    totals_table = Table(
        summary_rows,
        colWidths=[content_width * 0.72, content_width * 0.28],
    )
    last_row = len(summary_rows) - 1
    totals_table.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#E5E7EB")),
            ("LINEABOVE", (0, last_row), (-1, last_row), 0.75, colors.HexColor("#111827")),
            ("BACKGROUND", (0, last_row), (-1, last_row), colors.HexColor("#F9FAFB")),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ])
    )

    return [totals_table, Spacer(1, 14)]


def _build_payment_section(order, successful_payment, content_width, styles):
    """Build the payment method, status, reference, and timestamp block."""
    if successful_payment:
        payment_reference = (
            successful_payment.razorpay_payment_id
            or successful_payment.transaction_id
            or "N/A"
        )
        payment_date = _format_datetime(
            successful_payment.paid_at or successful_payment.created_at
        )
    else:
        payment_reference = "N/A"
        payment_date = "N/A"

    payment_table = Table(
        [
            [
                Paragraph("PAYMENT INFORMATION", styles["section_heading"]),
                "",
            ],
            [
                Paragraph(
                    f"<b>Payment Method:</b> {_safe_text(order.get_payment_method_display())}",
                    styles["body"],
                ),
                Paragraph(
                    f"<b>Payment Status:</b> {_safe_text(order.get_payment_status_display())}",
                    styles["body"],
                ),
            ],
            [
                Paragraph(
                    f"<b>Payment Reference:</b> {_safe_text(payment_reference, 'N/A')}",
                    styles["body"],
                ),
                Paragraph(
                    f"<b>Payment Date:</b> {_safe_text(payment_date, 'N/A')}",
                    styles["body"],
                ),
            ],
        ],
        colWidths=[content_width * 0.55, content_width * 0.45],
    )
    payment_table.setStyle(
        TableStyle([
            ("SPAN", (0, 0), (1, 0)),
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F9FAFB")),
            ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#E5E7EB")),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ])
    )

    return [
        payment_table,
        Spacer(1, 14),
        Paragraph(
            "This is a computer-generated invoice for your VECTIS order.",
            styles["body_muted"],
        ),
    ]


def generate_order_invoice_pdf(order):
    """Validate eligibility and return generated invoice PDF bytes in memory."""
    active_items = validate_invoice_eligibility(order)
    shipping_address = getattr(order, "shipping_address", None)
    coupon_redemption = getattr(order, "coupon_redemption", None)
    successful_payment = _get_latest_successful_payment(order)
    styles = _build_styles()

    buffer = io.BytesIO()
    try:
        doc = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            leftMargin=18 * mm,
            rightMargin=18 * mm,
            topMargin=18 * mm,
            bottomMargin=18 * mm,
            title=f"Invoice INV-{order.order_number}",
            author="VECTIS",
        )

        story = []
        story.extend(_build_header_and_meta(order, doc.width, styles))
        story.extend(
            _build_customer_and_address_section(
                order,
                shipping_address,
                doc.width,
                styles,
            )
        )
        story.extend(_build_items_table(active_items, doc.width, styles))
        story.extend(
            _build_totals_table(order, coupon_redemption, doc.width, styles)
        )
        story.extend(
            _build_payment_section(order, successful_payment, doc.width, styles)
        )

        doc.build(story)
        pdf_bytes = buffer.getvalue()
        return pdf_bytes
    finally:
        buffer.close()

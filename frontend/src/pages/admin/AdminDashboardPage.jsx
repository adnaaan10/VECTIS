import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import {
    AlertCircle,
    AlertTriangle,
    ArrowRight,
    CheckCircle2,
    IndianRupee,
    Loader2,
    Package,
    RefreshCw,
    ShoppingCart,
    TrendingUp,
    Users,
} from "lucide-react";

import { getAdminDashboardSummary } from "../../services/AdminDashboardService/AdminDashboardService";
import { extractErrorMessage } from "../../utils/errors";

const ORDER_STATUS_STYLES = {
    PLACED: "bg-yellow-50 text-yellow-700",
    CONFIRMED: "bg-sky-50 text-sky-700",
    PROCESSING: "bg-indigo-50 text-indigo-700",
    SHIPPED: "bg-blue-50 text-blue-700",
    DELIVERED: "bg-green-50 text-green-700",
    CANCELLED: "bg-red-50 text-red-700",
};

const PAYMENT_STATUS_STYLES = {
    PENDING: "bg-amber-50 text-amber-700",
    PAID: "bg-green-50 text-green-700",
    FAILED: "bg-red-50 text-red-700",
    PARTIALLY_REFUNDED: "bg-purple-50 text-purple-700",
    REFUNDED: "bg-purple-50 text-purple-700",
};

const PAYMENT_METHOD_LABELS = {
    COD: "Cash on Delivery",
    RAZORPAY: "Razorpay",
    WALLET: "Wallet",
};

const formatCurrency = (value) => {
    const amount = Number(value || 0);
    const safeAmount = Number.isFinite(amount) ? amount : 0;
    const formatted = Math.abs(safeAmount).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
    return safeAmount < 0 ? `-₹${formatted}` : `₹${formatted}`;
};

const formatCompactCurrency = (value) => {
    const amount = Number(value || 0);
    const safeAmount = Number.isFinite(amount) ? amount : 0;
    const absAmount = Math.abs(safeAmount);
    const sign = safeAmount < 0 ? "-" : "";

    if (absAmount >= 100000) {
        return `${sign}₹${(absAmount / 100000).toFixed(1)}L`;
    }
    if (absAmount >= 1000) {
        return `${sign}₹${(absAmount / 1000).toFixed(1)}k`;
    }
    return `${sign}₹${absAmount.toFixed(0)}`;
};

const formatDateTime = (value) => {
    if (!value) return "—";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const formatShortDayLabel = (dateStr) => {
    if (!dateStr) return "—";
    const parts = String(dateStr).split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) {
        return dateStr;
    }

    const [year, month, day] = parts;
    const utcDate = new Date(Date.UTC(year, month - 1, day));
    return utcDate.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        timeZone: "UTC",
    });
};

const formatFullDayLabel = (dateStr) => {
    if (!dateStr) return "—";
    const parts = String(dateStr).split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) {
        return dateStr;
    }

    const [year, month, day] = parts;
    const utcDate = new Date(Date.UTC(year, month - 1, day));
    return utcDate.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    });
};

const formatStatusLabel = (value) => {
    if (!value) return "—";
    return value.replaceAll("_", " ");
};

const SalesOverviewSection = ({ salesOverview = [] }) => {
    const [activeIndex, setActiveIndex] = useState(null);

    if (!salesOverview.length) {
        return (
            <section className="rounded-sm border border-gray-200 bg-white">
                <div className="border-b border-gray-200 px-6 py-4">
                    <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                        Sales Overview (Last 7 Days)
                    </h2>
                </div>
                <p className="px-6 py-12 text-center text-sm text-gray-500">
                    No sales overview data available.
                </p>
            </section>
        );
    }

    const totalPeriodRevenue = salesOverview.reduce(
        (sum, point) => sum + Number(point.revenue || 0),
        0
    );
    const totalPeriodOrders = salesOverview.reduce(
        (sum, point) => sum + Number(point.orders_count || 0),
        0
    );

    const revenues = salesOverview.map((point) => Number(point.revenue || 0));
    const maxPositive = Math.max(0, ...revenues);
    const minNegative = Math.min(0, ...revenues);
    const span = maxPositive - minNegative;

    const svgWidth = 680;
    const svgHeight = 230;
    const padLeft = 64;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 38;
    const plotWidth = svgWidth - padLeft - padRight;
    const plotHeight = svgHeight - padTop - padBottom;

    const baselineY =
        span === 0
            ? padTop + plotHeight
            : padTop + (maxPositive / span) * plotHeight;

    const slotWidth = plotWidth / salesOverview.length;
    const barWidth = Math.min(44, slotWidth * 0.56);

    const yTicks =
        span === 0
            ? [0]
            : minNegative < 0
              ? maxPositive > 0
                  ? [maxPositive, 0, minNegative]
                  : [0, minNegative]
              : [maxPositive, maxPositive / 2, 0];

    const highlightedPoint =
        activeIndex !== null && salesOverview[activeIndex]
            ? salesOverview[activeIndex]
            : salesOverview[salesOverview.length - 1];

    return (
        <section className="rounded-sm border border-gray-200 bg-white">
            {/* Section header & 7-day totals */}
            <div className="flex flex-col gap-4 border-b border-gray-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <div className="flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-gray-500" />
                        <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                            Sales Overview (Last 7 Days · IST)
                        </h2>
                    </div>
                    <p className="mt-1 text-xs text-gray-500">
                        Daily net collections (successful payments minus refunds) and orders placed.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-6">
                    <div>
                        <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">
                            7-Day Revenue
                        </p>
                        <p
                            className={`mt-0.5 text-sm font-bold ${
                                totalPeriodRevenue < 0
                                    ? "text-red-600"
                                    : "text-gray-900"
                            }`}
                        >
                            {formatCurrency(totalPeriodRevenue)}
                        </p>
                    </div>

                    <div>
                        <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">
                            7-Day Orders
                        </p>
                        <p className="mt-0.5 text-sm font-bold text-gray-900">
                            {totalPeriodOrders}
                        </p>
                    </div>
                </div>
            </div>

            <div className="p-6">
                {/* Active / latest day callout */}
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-gray-100 bg-gray-50 px-4 py-2.5 text-xs">
                    <span className="font-semibold text-gray-700">
                        {formatFullDayLabel(highlightedPoint.date)}
                    </span>
                    <div className="flex flex-wrap items-center gap-4">
                        <span className="text-gray-600">
                            Revenue:{" "}
                            <strong
                                className={
                                    Number(highlightedPoint.revenue || 0) < 0
                                        ? "text-red-600"
                                        : "text-gray-900"
                                }
                            >
                                {formatCurrency(highlightedPoint.revenue)}
                            </strong>
                        </span>
                        <span className="text-gray-600">
                            Orders:{" "}
                            <strong className="text-gray-900">
                                {highlightedPoint.orders_count ?? 0}
                            </strong>
                        </span>
                    </div>
                </div>

                {/* SVG Bar Chart */}
                <div className="w-full overflow-x-auto">
                    <svg
                        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                        className="h-56 w-full min-w-[480px]"
                        role="img"
                        aria-label="7-day daily revenue bar chart"
                    >
                        {yTicks.map((tickValue, tickIdx) => {
                            const tickY =
                                span === 0
                                    ? baselineY
                                    : padTop +
                                      ((maxPositive - tickValue) / span) *
                                          plotHeight;
                            const isZero = tickValue === 0;
                            return (
                                <g key={`${tickIdx}-${tickValue}`}>
                                    <line
                                        x1={padLeft}
                                        y1={tickY}
                                        x2={svgWidth - padRight}
                                        y2={tickY}
                                        stroke={
                                            isZero ? "#9ca3af" : "#e5e7eb"
                                        }
                                        strokeWidth={isZero ? 1.25 : 1}
                                        strokeDasharray={
                                            isZero ? undefined : "3 3"
                                        }
                                    />
                                    <text
                                        x={padLeft - 8}
                                        y={tickY + 3.5}
                                        textAnchor="end"
                                        className="fill-gray-500 text-[10px]"
                                    >
                                        {formatCompactCurrency(tickValue)}
                                    </text>
                                </g>
                            );
                        })}

                        {salesOverview.map((point, index) => {
                            const value = Number(point.revenue || 0);
                            const slotX = padLeft + index * slotWidth;
                            const barX = slotX + (slotWidth - barWidth) / 2;

                            const rawHeight =
                                span === 0
                                    ? 0
                                    : (Math.abs(value) / span) * plotHeight;
                            const barHeight =
                                value === 0 ? 0 : Math.max(3, rawHeight);
                            const barY =
                                value >= 0
                                    ? baselineY - barHeight
                                    : baselineY;
                            const isNegative = value < 0;
                            const isActive = activeIndex === index;

                            const fillColor = isNegative
                                ? isActive
                                    ? "#b91c1c"
                                    : "#dc2626"
                                : isActive
                                  ? "#374151"
                                  : "#111827";

                            return (
                                <g
                                    key={point.date}
                                    tabIndex={0}
                                    role="img"
                                    aria-label={`${formatFullDayLabel(point.date)}: ${formatCurrency(point.revenue)}, ${point.orders_count ?? 0} orders`}
                                    onMouseEnter={() => setActiveIndex(index)}
                                    onMouseLeave={() => setActiveIndex(null)}
                                    onFocus={() => setActiveIndex(index)}
                                    onBlur={() => setActiveIndex(null)}
                                    className="outline-none"
                                >
                                    <rect
                                        x={slotX}
                                        y={padTop}
                                        width={slotWidth}
                                        height={plotHeight}
                                        fill="transparent"
                                    />

                                    {barHeight > 0 ? (
                                        <rect
                                            x={barX}
                                            y={barY}
                                            width={barWidth}
                                            height={barHeight}
                                            rx={2}
                                            fill={fillColor}
                                        />
                                    ) : (
                                        <line
                                            x1={barX}
                                            y1={baselineY}
                                            x2={barX + barWidth}
                                            y2={baselineY}
                                            stroke="#111827"
                                            strokeWidth={2}
                                        />
                                    )}

                                    <text
                                        x={slotX + slotWidth / 2}
                                        y={svgHeight - 16}
                                        textAnchor="middle"
                                        className="fill-gray-600 text-[10px] font-medium"
                                    >
                                        {formatShortDayLabel(point.date)}
                                    </text>
                                </g>
                            );
                        })}
                    </svg>
                </div>

                {/* Compact Daily Summary Row */}
                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-gray-100 pt-4 sm:grid-cols-4 lg:grid-cols-7">
                    {salesOverview.map((point, index) => {
                        const value = Number(point.revenue || 0);
                        const isSelected = activeIndex === index;
                        return (
                            <div
                                key={point.date}
                                onMouseEnter={() => setActiveIndex(index)}
                                onMouseLeave={() => setActiveIndex(null)}
                                className={`rounded-sm border p-2.5 text-xs transition-colors ${
                                    isSelected
                                        ? "border-black bg-gray-50"
                                        : "border-gray-200 bg-white"
                                }`}
                            >
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                    {formatShortDayLabel(point.date)}
                                </p>
                                <p
                                    className={`mt-1 font-bold ${
                                        value < 0
                                            ? "text-red-600"
                                            : "text-gray-900"
                                    }`}
                                >
                                    {formatCurrency(value)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-gray-500">
                                    {point.orders_count ?? 0}{" "}
                                    {point.orders_count === 1
                                        ? "order"
                                        : "orders"}
                                </p>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
};

const AdminDashboardPage = () => {
    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [reloadToken, setReloadToken] = useState(0);

    useEffect(() => {
        const controller = new AbortController();

        async function loadDashboard() {
            try {
                const { data } = await getAdminDashboardSummary({
                    signal: controller.signal,
                });

                if (controller.signal.aborted) {
                    return;
                }

                setDashboard(data);
                setError("");
                setLoading(false);
            } catch (err) {
                if (
                    axios.isCancel(err) ||
                    err?.code === "ERR_CANCELED" ||
                    controller.signal.aborted
                ) {
                    return;
                }

                setError(
                    extractErrorMessage(
                        err,
                        "Unable to load dashboard summary. Please try again."
                    )
                );
                setLoading(false);
            }
        }

        loadDashboard();

        return () => controller.abort();
    }, [reloadToken]);

    const handleRetry = () => {
        setLoading(true);
        setError("");
        setReloadToken((prev) => prev + 1);
    };

    const summary = dashboard?.summary || {};
    const salesOverview = Array.isArray(dashboard?.sales_overview)
        ? dashboard.sales_overview
        : [];
    const lowStockAlerts = Array.isArray(dashboard?.low_stock_alerts)
        ? dashboard.low_stock_alerts
        : [];
    const recentOrders = Array.isArray(dashboard?.recent_orders)
        ? dashboard.recent_orders
        : [];

    const lowStockCount = summary.low_stock_count ?? lowStockAlerts.length;

    const summaryCards = [
        {
            label: "Total Revenue",
            value: formatCurrency(summary.total_revenue),
            sublabel: "Net collected revenue",
            icon: IndianRupee,
            to: "/admin/orders",
            linkLabel: "View Orders",
        },
        {
            label: "Total Orders",
            value: (summary.total_orders ?? 0).toLocaleString("en-IN"),
            sublabel: "All orders placed",
            icon: ShoppingCart,
            to: "/admin/orders",
            linkLabel: "Manage Orders",
        },
        {
            label: "Total Customers",
            value: (summary.total_customers ?? 0).toLocaleString("en-IN"),
            sublabel: "Registered accounts",
            icon: Users,
            to: "/admin/customers",
            linkLabel: "View Customers",
        },
        {
            label: "Total Products",
            value: (summary.total_products ?? 0).toLocaleString("en-IN"),
            sublabel: "All non-deleted products",
            icon: Package,
            to: "/admin/products",
            linkLabel: "View Products",
        },
    ];

    return (
        <div className="mx-auto max-w-7xl">
            {/* Page Heading */}
            <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="font-heading text-3xl font-bold tracking-tight text-gray-900">
                        DASHBOARD
                    </h1>
                    <p className="mt-1 text-sm text-gray-500">
                        Operational overview of store revenue, orders, customers, and stock levels.
                    </p>
                </div>

                {!loading && (
                    <button
                        type="button"
                        onClick={handleRetry}
                        className="inline-flex items-center gap-2 self-start rounded-sm border border-gray-300 bg-white px-4 py-2 text-[11px] font-bold uppercase tracking-widest text-gray-700 transition-colors hover:border-black hover:text-black sm:self-auto"
                    >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Refresh
                    </button>
                )}
            </div>

            {error ? (
                <div className="rounded-sm border border-red-200 bg-red-50 p-8 text-center">
                    <AlertCircle className="mx-auto h-7 w-7 text-red-500" />
                    <p className="mt-3 text-sm font-semibold text-red-700">
                        {error}
                    </p>
                    <button
                        type="button"
                        onClick={handleRetry}
                        className="mt-4 inline-flex items-center gap-2 rounded-sm bg-black px-5 py-2.5 text-[11px] font-bold uppercase tracking-widest text-white hover:bg-gray-800"
                    >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Retry
                    </button>
                </div>
            ) : loading ? (
                <div className="flex items-center justify-center rounded-sm border border-gray-200 bg-white py-28 text-gray-500">
                    <Loader2 className="h-6 w-6 animate-spin" />
                </div>
            ) : (
                <div className="space-y-6">
                    {/* A. Summary Cards */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        {summaryCards.map((card) => {
                            const Icon = card.icon;
                            return (
                                <div
                                    key={card.label}
                                    className="flex flex-col justify-between rounded-sm border border-gray-200 bg-white p-5"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
                                                {card.label}
                                            </p>
                                            <p className="mt-2 font-heading text-2xl font-bold tracking-tight text-gray-900">
                                                {card.value}
                                            </p>
                                            <p className="mt-1 text-xs text-gray-500">
                                                {card.sublabel}
                                            </p>
                                        </div>

                                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-gray-200 bg-gray-50 text-gray-700">
                                            <Icon className="h-4 w-4" />
                                        </span>
                                    </div>

                                    <div className="mt-4 border-t border-gray-100 pt-3">
                                        <Link
                                            to={card.to}
                                            className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-gray-600 transition-colors hover:text-black"
                                        >
                                            {card.linkLabel}
                                            <ArrowRight className="h-3 w-3" />
                                        </Link>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* B. Sales Overview */}
                    <SalesOverviewSection salesOverview={salesOverview} />

                    {/* C. Low-Stock Alerts */}
                    <section className="rounded-sm border border-gray-200 bg-white">
                        <div className="flex flex-col gap-2 border-b border-gray-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-center gap-2.5">
                                <AlertTriangle className="h-4 w-4 text-amber-600" />
                                <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                                    Low-Stock Alerts
                                </h2>
                                <span
                                    className={`inline-flex rounded-sm px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                        lowStockCount > 0
                                            ? "bg-amber-50 text-amber-700"
                                            : "bg-green-50 text-green-700"
                                    }`}
                                >
                                    {lowStockCount}{" "}
                                    {lowStockCount === 1
                                        ? "variant"
                                        : "variants"}
                                </span>
                            </div>

                            <Link
                                to="/admin/products"
                                className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-gray-600 transition-colors hover:text-black"
                            >
                                Manage Products
                                <ArrowRight className="h-3 w-3" />
                            </Link>
                        </div>

                        {!lowStockAlerts.length ? (
                            <div className="px-6 py-12 text-center">
                                <CheckCircle2 className="mx-auto h-7 w-7 text-green-600" />
                                <p className="mt-2 text-sm font-semibold text-gray-700">
                                    All active variants are well stocked.
                                </p>
                                <p className="mt-1 text-xs text-gray-500">
                                    No sellable variants currently have 5 or fewer available units.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[900px] text-left">
                                    <thead>
                                        <tr className="border-b border-gray-200 bg-gray-50 text-[10px] uppercase tracking-widest text-gray-500">
                                            <th className="px-6 py-3 font-bold">
                                                Product / Brand
                                            </th>
                                            <th className="px-5 py-3 font-bold">
                                                Variant
                                            </th>
                                            <th className="px-5 py-3 font-bold">
                                                SKU
                                            </th>
                                            <th className="px-5 py-3 text-right font-bold">
                                                Stock
                                            </th>
                                            <th className="px-5 py-3 text-right font-bold">
                                                Reserved
                                            </th>
                                            <th className="px-5 py-3 font-bold">
                                                Available
                                            </th>
                                            <th className="px-6 py-3 text-right font-bold">
                                                Action
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-gray-100">
                                        {lowStockAlerts.map((variant) => {
                                            const available = Number(
                                                variant.available_stock ?? 0
                                            );
                                            const isOutOfStock = available <= 0;

                                            return (
                                                <tr
                                                    key={variant.variant_id}
                                                    className="transition-colors hover:bg-gray-50"
                                                >
                                                    <td className="px-6 py-3.5">
                                                        <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                                            {variant.brand_name ||
                                                                "—"}
                                                        </p>
                                                        <p className="text-sm font-semibold text-gray-900">
                                                            {variant.product_name ||
                                                                "—"}
                                                        </p>
                                                    </td>

                                                    <td className="px-5 py-3.5 text-xs text-gray-700">
                                                        <span>
                                                            {variant.colour_name ||
                                                                "—"}
                                                        </span>
                                                        {variant.size_uk !==
                                                            undefined &&
                                                            variant.size_uk !==
                                                                null && (
                                                                <span className="ml-2 text-gray-500">
                                                                    · UK{" "}
                                                                    {
                                                                        variant.size_uk
                                                                    }
                                                                </span>
                                                            )}
                                                    </td>

                                                    <td className="px-5 py-3.5 font-mono text-xs text-gray-600">
                                                        {variant.sku || "—"}
                                                    </td>

                                                    <td className="px-5 py-3.5 text-right text-xs font-semibold text-gray-700">
                                                        {variant.stock_quantity ??
                                                            0}
                                                    </td>

                                                    <td className="px-5 py-3.5 text-right text-xs text-gray-600">
                                                        {variant.reserved_quantity ??
                                                            0}
                                                    </td>

                                                    <td className="px-5 py-3.5">
                                                        <span
                                                            className={`inline-flex rounded-sm px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                                                                isOutOfStock
                                                                    ? "bg-red-50 text-red-700"
                                                                    : "bg-amber-50 text-amber-700"
                                                            }`}
                                                        >
                                                            {isOutOfStock
                                                                ? "0 · Out of Stock"
                                                                : `${available} available`}
                                                        </span>
                                                    </td>

                                                    <td className="px-6 py-3.5 text-right">
                                                        <Link
                                                            to={`/admin/products/${variant.product_id}/manage`}
                                                            className="inline-flex items-center gap-1 rounded-sm border border-gray-300 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-700 transition-colors hover:border-black hover:text-black"
                                                        >
                                                            Manage
                                                            <ArrowRight className="h-3 w-3" />
                                                        </Link>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    {/* D. Recent Orders */}
                    <section className="rounded-sm border border-gray-200 bg-white">
                        <div className="flex flex-col gap-2 border-b border-gray-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                            <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                                Recent Orders
                            </h2>

                            <Link
                                to="/admin/orders"
                                className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-gray-600 transition-colors hover:text-black"
                            >
                                View All Orders
                                <ArrowRight className="h-3 w-3" />
                            </Link>
                        </div>

                        {!recentOrders.length ? (
                            <div className="px-6 py-12 text-center">
                                <p className="text-sm font-semibold text-gray-700">
                                    No orders placed yet.
                                </p>
                                <p className="mt-1 text-xs text-gray-500">
                                    Recent customer orders will appear here once placed.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[960px] text-left">
                                    <thead>
                                        <tr className="border-b border-gray-200 bg-gray-50 text-[10px] uppercase tracking-widest text-gray-500">
                                            <th className="px-6 py-3 font-bold">
                                                Order
                                            </th>
                                            <th className="px-5 py-3 font-bold">
                                                Customer
                                            </th>
                                            <th className="px-5 py-3 font-bold">
                                                Items
                                            </th>
                                            <th className="px-5 py-3 font-bold">
                                                Total
                                            </th>
                                            <th className="px-5 py-3 font-bold">
                                                Payment
                                            </th>
                                            <th className="px-5 py-3 font-bold">
                                                Order Status
                                            </th>
                                            <th className="px-6 py-3 text-right font-bold">
                                                Action
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-gray-100">
                                        {recentOrders.map((order) => {
                                            const orderStatusStyle =
                                                ORDER_STATUS_STYLES[
                                                    order.order_status
                                                ] ||
                                                "bg-gray-100 text-gray-700";
                                            const paymentStatusStyle =
                                                PAYMENT_STATUS_STYLES[
                                                    order.payment_status
                                                ] ||
                                                "bg-gray-100 text-gray-700";

                                            return (
                                                <tr
                                                    key={order.id}
                                                    className="transition-colors hover:bg-gray-50"
                                                >
                                                    <td className="px-6 py-3.5">
                                                        <p className="text-sm font-bold text-gray-900">
                                                            {order.order_number ||
                                                                "—"}
                                                        </p>
                                                        <p className="mt-0.5 text-xs text-gray-500">
                                                            {formatDateTime(
                                                                order.created_at
                                                            )}
                                                        </p>
                                                    </td>

                                                    <td className="px-5 py-3.5">
                                                        <p className="text-sm font-semibold text-gray-900">
                                                            {order.customer_name ||
                                                                "—"}
                                                        </p>
                                                        <p className="mt-0.5 text-xs text-gray-500">
                                                            {order.customer_email ||
                                                                "—"}
                                                        </p>
                                                    </td>

                                                    <td className="px-5 py-3.5 text-xs font-medium text-gray-700">
                                                        {order.items_count ?? 0}{" "}
                                                        {order.items_count === 1
                                                            ? "item"
                                                            : "items"}
                                                    </td>

                                                    <td className="px-5 py-3.5 text-sm font-bold text-gray-900">
                                                        {formatCurrency(
                                                            order.total_amount
                                                        )}
                                                    </td>

                                                    <td className="px-5 py-3.5">
                                                        <p className="text-xs font-semibold text-gray-800">
                                                            {PAYMENT_METHOD_LABELS[
                                                                order
                                                                    .payment_method
                                                            ] ||
                                                                order.payment_method}
                                                        </p>
                                                        <span
                                                            className={`mt-1 inline-flex rounded-sm px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${paymentStatusStyle}`}
                                                        >
                                                            {formatStatusLabel(
                                                                order.payment_status
                                                            )}
                                                        </span>
                                                    </td>

                                                    <td className="px-5 py-3.5">
                                                        <span
                                                            className={`inline-flex rounded-sm px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${orderStatusStyle}`}
                                                        >
                                                            {formatStatusLabel(
                                                                order.order_status
                                                            )}
                                                        </span>
                                                    </td>

                                                    <td className="px-6 py-3.5 text-right">
                                                        <Link
                                                            to={`/admin/orders/${order.id}`}
                                                            className="inline-flex items-center gap-1 rounded-sm border border-gray-300 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-700 transition-colors hover:border-black hover:text-black"
                                                        >
                                                            View
                                                            <ArrowRight className="h-3 w-3" />
                                                        </Link>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </div>
            )}
        </div>
    );
};

export default AdminDashboardPage;

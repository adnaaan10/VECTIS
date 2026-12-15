import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import {
    AlertCircle,
    ArrowLeft,
    Loader2,
    RefreshCw,
} from "lucide-react";
import { toast } from "react-toastify";

import {
    getAdminOrderDetails,
    updateAdminOrderStatus,
} from "../../../services/AdminOrderService/AdminOrderService";
import SmartImage from "../../../components/common/SmartImage";
import CustomDropdown from "../../../components/common/CustomDropdown";
import ConfirmDialog from "../../../components/common/ConfirmDialog";

const ORDER_STATUS_STYLES = {
    PLACED: "bg-yellow-50 text-yellow-700",
    CONFIRMED: "bg-sky-50 text-sky-700",
    PROCESSING: "bg-indigo-50 text-indigo-700",
    SHIPPED: "bg-blue-50 text-blue-700",
    DELIVERED: "bg-green-50 text-green-700",
    CANCELLED: "bg-red-50 text-red-700",
};

const ORDER_PAYMENT_STATUS_STYLES = {
    PENDING: "bg-amber-50 text-amber-700",
    PAID: "bg-green-50 text-green-700",
    FAILED: "bg-red-50 text-red-700",
    PARTIALLY_REFUNDED: "bg-purple-50 text-purple-700",
    REFUNDED: "bg-purple-50 text-purple-700",
};

const ATTEMPT_STATUS_STYLES = {
    PENDING: "bg-amber-50 text-amber-700",
    SUCCESS: "bg-green-50 text-green-700",
    FAILED: "bg-red-50 text-red-700",
};

const PAYMENT_METHOD_LABELS = {
    COD: "Cash on Delivery",
    RAZORPAY: "Razorpay",
    WALLET: "Wallet",
};

const ALLOWED_TRANSITIONS = {
    PLACED: [
        { value: "CONFIRMED", label: "Confirmed" },
        { value: "CANCELLED", label: "Cancelled" },
    ],
    CONFIRMED: [
        { value: "PROCESSING", label: "Processing" },
        { value: "CANCELLED", label: "Cancelled" },
    ],
    PROCESSING: [
        { value: "SHIPPED", label: "Shipped" },
        { value: "CANCELLED", label: "Cancelled" },
    ],
    SHIPPED: [{ value: "DELIVERED", label: "Delivered" }],
    DELIVERED: [],
    CANCELLED: [],
};

const extractErrorMessage = (err, fallback) => {
    const data = err?.response?.data;
    if (!data) return fallback;
    if (typeof data === "string") return data.trim() || fallback;

    if (typeof data.detail === "string" && data.detail.trim()) {
        return data.detail.trim();
    }
    if (typeof data.message === "string" && data.message.trim()) {
        return data.message.trim();
    }

    if (typeof data === "object") {
        for (const value of Object.values(data).flat()) {
            if (typeof value === "string" && value.trim()) {
                return value.trim();
            }
            if (value && typeof value === "object") {
                const nested = Object.values(value).flat()[0];
                if (typeof nested === "string" && nested.trim()) {
                    return nested.trim();
                }
            }
        }
    }

    return fallback;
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

const formatCurrency = (value) => {
    return `₹${Number(value || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
};

const formatStatusLabel = (value) => {
    if (!value) return "—";
    return value.replaceAll("_", " ");
};

const AdminOrderDetailsPage = () => {
    const { orderId } = useParams();

    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notFound, setNotFound] = useState(false);
    const [reloadToken, setReloadToken] = useState(0);

    const [selectedStatus, setSelectedStatus] = useState("");
    const [cancellationReason, setCancellationReason] = useState("");
    const [updatingStatus, setUpdatingStatus] = useState(false);
    const [statusError, setStatusError] = useState("");
    const [showCancelConfirm, setShowCancelConfirm] = useState(false);

    const statusAbortControllerRef = useRef(null);

    useEffect(() => {
        return () => {
            statusAbortControllerRef.current?.abort();
            setUpdatingStatus(false);
        };
    }, [orderId]);

    useEffect(() => {
        const controller = new AbortController();

        const loadOrderDetails = async () => {
            try {
                const { data } = await getAdminOrderDetails(orderId, {
                    signal: controller.signal,
                });

                setOrder(data);
                setError("");
                setNotFound(false);
                setSelectedStatus("");
                setCancellationReason("");
                setStatusError("");
                setShowCancelConfirm(false);
                setLoading(false);
            } catch (err) {
                if (axios.isCancel(err) || err?.code === "ERR_CANCELED") {
                    return;
                }

                const statusCode = err?.response?.status;
                if (statusCode === 404) {
                    setNotFound(true);
                    setError("Order not found.");
                } else {
                    setNotFound(false);
                    setError(
                        extractErrorMessage(
                            err,
                            "Unable to load order details. Please try again."
                        )
                    );
                }

                setOrder(null);
                setLoading(false);
            }
        };

        loadOrderDetails();

        return () => controller.abort();
    }, [orderId, reloadToken]);

    const handleRetry = () => {
        setLoading(true);
        setError("");
        setNotFound(false);
        setReloadToken((prev) => prev + 1);
    };

    const isLoading = loading || (!error && order?.id !== orderId);

    const orderStatusStyle =
        ORDER_STATUS_STYLES[order?.order_status] || "bg-gray-100 text-gray-700";

    const paymentStatusStyle =
        ORDER_PAYMENT_STATUS_STYLES[order?.payment_status] ||
        "bg-gray-100 text-gray-700";

    const showReconciliationNotice =
        order?.order_status === "CANCELLED" && order?.payment_status === "PAID";

    const isTerminalStatus = ["DELIVERED", "CANCELLED"].includes(
        order?.order_status
    );

    const isUnpaidRazorpay =
        order?.payment_method === "RAZORPAY" &&
        order?.payment_status !== "PAID";

    const rawTransitions = ALLOWED_TRANSITIONS[order?.order_status] || [];
    const availableStatusOptions = isUnpaidRazorpay
        ? rawTransitions.filter((option) => option.value === "CANCELLED")
        : rawTransitions;

    const handleSelectedStatusChange = (value) => {
        setSelectedStatus(value);
        setStatusError("");
        if (value !== "CANCELLED") {
            setCancellationReason("");
        }
    };

    const executeStatusUpdate = async () => {
        if (updatingStatus || !selectedStatus) return;

        statusAbortControllerRef.current?.abort();
        const controller = new AbortController();
        statusAbortControllerRef.current = controller;

        setUpdatingStatus(true);
        setStatusError("");

        const payload = { order_status: selectedStatus };
        const trimmedReason = cancellationReason.trim();
        if (selectedStatus === "CANCELLED" && trimmedReason) {
            payload.cancellation_reason = trimmedReason;
        }

        try {
            const { data } = await updateAdminOrderStatus(orderId, payload, {
                signal: controller.signal,
            });

            if (controller.signal.aborted) return;

            try {
                const { data: refreshedOrder } = await getAdminOrderDetails(
                    orderId,
                    { signal: controller.signal }
                );

                if (controller.signal.aborted) return;

                setOrder(refreshedOrder);
                setSelectedStatus("");
                setCancellationReason("");
                setStatusError("");
                setShowCancelConfirm(false);
                toast.success(
                    data?.message || "Order status updated successfully."
                );
            } catch (refreshErr) {
                if (
                    axios.isCancel(refreshErr) ||
                    refreshErr?.code === "ERR_CANCELED" ||
                    controller.signal.aborted
                ) {
                    return;
                }

                const warningMessage =
                    "Status updated, but order details could not be refreshed. Please reload.";
                setSelectedStatus("");
                setCancellationReason("");
                setShowCancelConfirm(false);
                setStatusError(warningMessage);
                toast.warning(warningMessage);
            }
        } catch (err) {
            if (
                axios.isCancel(err) ||
                err?.code === "ERR_CANCELED" ||
                controller.signal.aborted
            ) {
                return;
            }

            const message = extractErrorMessage(
                err,
                "Failed to update order status."
            );
            setStatusError(message);
            toast.error(message);
        } finally {
            if (!controller.signal.aborted) {
                setUpdatingStatus(false);
            }
        }
    };

    const handleStatusSubmit = () => {
        if (updatingStatus || !selectedStatus) return;

        if (selectedStatus === "CANCELLED") {
            setShowCancelConfirm(true);
            return;
        }

        executeStatusUpdate();
    };

    const closeCancelDialog = () => {
        if (updatingStatus) return;
        setShowCancelConfirm(false);
    };

    return (
        <div className="mx-auto max-w-7xl">
            <div className="mb-6">
                <Link
                    to="/admin/orders"
                    className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-gray-500 transition-colors hover:text-black"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Orders
                </Link>
            </div>

            {error ? (
                <div className="rounded-sm border border-red-200 bg-red-50 p-8 text-center">
                    <AlertCircle className="mx-auto h-8 w-8 text-red-500" />

                    <p className="mt-3 text-sm font-semibold text-red-700">
                        {error}
                    </p>

                    <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                        <Link
                            to="/admin/orders"
                            className="rounded-sm border border-gray-300 bg-white px-4 py-2 text-[11px] font-bold uppercase tracking-widest text-gray-700 hover:border-black hover:text-black"
                        >
                            Back to Orders
                        </Link>

                        {!notFound && (
                            <button
                                type="button"
                                onClick={handleRetry}
                                className="inline-flex items-center gap-2 rounded-sm bg-black px-4 py-2 text-[11px] font-bold uppercase tracking-widest text-white hover:bg-gray-800"
                            >
                                <RefreshCw className="h-3.5 w-3.5" />
                                Retry
                            </button>
                        )}
                    </div>
                </div>
            ) : isLoading ? (
                <div className="flex items-center justify-center rounded-sm border border-gray-200 bg-white py-24 text-gray-500">
                    <Loader2 className="h-6 w-6 animate-spin" />
                </div>
            ) : (
                <>
                    {/* Header Card */}
                    <div className="rounded-sm border border-gray-200 bg-white p-6">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                            <div>
                                <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">
                                    Order Number
                                </p>

                                <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight text-gray-900 sm:text-xl">
                                    {order.order_number}
                                </h1>

                                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-500">
                                    <span>
                                        Placed: {formatDateTime(order.created_at)}
                                    </span>
                                    <span>
                                        Updated: {formatDateTime(order.updated_at)}
                                    </span>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-4">
                                <div className="flex flex-col gap-1">
                                    <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">
                                        Order Status
                                    </span>
                                    <span
                                        className={`inline-flex rounded-sm px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${orderStatusStyle}`}
                                    >
                                        {formatStatusLabel(order.order_status)}
                                    </span>
                                </div>

                                <div className="flex flex-col gap-1">
                                    <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">
                                        Payment Method
                                    </span>
                                    <span className="text-xs font-semibold text-gray-900">
                                        {PAYMENT_METHOD_LABELS[
                                            order.payment_method
                                        ] || order.payment_method}
                                    </span>
                                </div>

                                <div className="flex flex-col gap-1">
                                    <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">
                                        Payment Status
                                    </span>
                                    <span
                                        className={`inline-flex rounded-sm px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${paymentStatusStyle}`}
                                    >
                                        {formatStatusLabel(order.payment_status)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {showReconciliationNotice && (
                            <div className="mt-4 rounded-sm border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-800">
                                Payment was captured for this cancelled order. Reconciliation may be required.
                            </div>
                        )}

                        {order.cancellation_reason && (
                            <div className="mt-4 rounded-sm border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                                <span className="font-bold uppercase tracking-wider">
                                    Cancellation Reason:
                                </span>{" "}
                                {order.cancellation_reason}
                            </div>
                        )}
                    </div>

                    {/* Main Content Grid */}
                    <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_360px]">
                        {/* Left Column: Ordered Items & Payment Details */}
                        <div className="space-y-6">
                            {/* Ordered Items */}
                            <section className="rounded-sm border border-gray-200 bg-white">
                                <div className="border-b border-gray-200 px-6 py-4">
                                    <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                                        Ordered Items ({order.items?.length || 0})
                                    </h2>
                                </div>

                                {!order.items?.length ? (
                                    <p className="px-6 py-10 text-center text-sm text-gray-500">
                                        No items found for this order.
                                    </p>
                                ) : (
                                    <div className="divide-y divide-gray-100 px-6">
                                        {order.items.map((item) => (
                                            <div
                                                key={item.id}
                                                className="flex flex-col gap-4 py-5 sm:flex-row"
                                            >
                                                <div className="h-24 w-24 shrink-0 rounded-sm border border-gray-200 bg-gray-50">
                                                    <SmartImage
                                                        src={item.product_image_url}
                                                        alt={item.product_name}
                                                        className="h-full w-full object-contain p-2"
                                                    />
                                                </div>

                                                <div className="min-w-0 flex-1">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                                            {item.brand_name}
                                                        </span>

                                                        {item.item_status ===
                                                            "CANCELLED" && (
                                                                <span className="rounded-sm bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-700">
                                                                    Cancelled
                                                                </span>
                                                            )}
                                                    </div>

                                                    <h3 className="mt-1 text-sm font-bold text-gray-900">
                                                        {item.product_name}
                                                    </h3>

                                                    {item.product_model && (
                                                        <p className="mt-0.5 text-xs text-gray-500">
                                                            {item.product_model}
                                                        </p>
                                                    )}

                                                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
                                                        <span>
                                                            SKU: {item.variant_sku}
                                                        </span>
                                                        <span>
                                                            Size: UK {item.size_uk}
                                                        </span>
                                                        <span className="inline-flex items-center gap-1.5">
                                                            Colour:{" "}
                                                            {item.colour_code && (
                                                                <span
                                                                    className="inline-block h-3 w-3 rounded-full border border-gray-300"
                                                                    style={{
                                                                        backgroundColor:
                                                                            item.colour_code,
                                                                    }}
                                                                />
                                                            )}
                                                            {item.colour_name}
                                                        </span>
                                                        <span>
                                                            Qty: {item.quantity}
                                                        </span>
                                                        {item.returned_quantity >
                                                            0 && (
                                                                <span>
                                                                    Returned:{" "}
                                                                    {
                                                                        item.returned_quantity
                                                                    }
                                                                </span>
                                                            )}
                                                    </div>

                                                    {item.item_status ===
                                                        "CANCELLED" &&
                                                        (item.cancellation_reason ||
                                                            item.cancelled_at) && (
                                                            <p className="mt-2 text-xs text-red-600">
                                                                {item.cancellation_reason
                                                                    ? `Reason: ${item.cancellation_reason}`
                                                                    : "Item cancelled"}
                                                                {item.cancelled_at
                                                                    ? ` · ${formatDateTime(item.cancelled_at)}`
                                                                    : ""}
                                                            </p>
                                                        )}
                                                </div>

                                                <div className="sm:text-right">
                                                    <p className="text-sm font-bold text-gray-900">
                                                        {formatCurrency(
                                                            item.total_price
                                                        )}
                                                    </p>

                                                    <p className="mt-1 text-xs text-gray-500">
                                                        {formatCurrency(
                                                            item.unit_price
                                                        )}{" "}
                                                        / item
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </section>

                            {/* Payment Details & Payment Attempts */}
                            <section className="rounded-sm border border-gray-200 bg-white">
                                <div className="border-b border-gray-200 px-6 py-4">
                                    <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                                        Payment Details ({order.payments?.length || 0})
                                    </h2>
                                </div>

                                <div className="grid grid-cols-1 gap-3 border-b border-gray-100 px-6 py-4 sm:grid-cols-2">
                                    <div>
                                        <p className="text-xs text-gray-500">
                                            Stock Reservation Status
                                        </p>
                                        <p className="mt-1 text-sm font-semibold text-gray-900">
                                            {formatStatusLabel(order.stock_reservation_status)}
                                        </p>
                                    </div>

                                    {order.reservation_expires_at && (
                                        <div>
                                            <p className="text-xs text-gray-500">
                                                Reservation Expires At
                                            </p>
                                            <p className="mt-1 text-sm font-semibold text-gray-900">
                                                {formatDateTime(order.reservation_expires_at)}
                                            </p>
                                        </div>
                                    )}
                                </div>

                                {!order.payments?.length ? (
                                    <p className="px-6 py-10 text-center text-sm text-gray-500">
                                        No payment attempts recorded.
                                    </p>
                                ) : (
                                    <div className="divide-y divide-gray-100 px-6">
                                        {order.payments.map((payment) => {
                                            const attemptStyle =
                                                ATTEMPT_STATUS_STYLES[
                                                payment.status
                                                ] || "bg-gray-100 text-gray-700";

                                            return (
                                                <div
                                                    key={payment.id}
                                                    className="py-4"
                                                >
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <div className="flex items-center gap-2">
                                                            <span
                                                                className={`inline-flex rounded-sm px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${attemptStyle}`}
                                                            >
                                                                {formatStatusLabel(
                                                                    payment.status
                                                                )}
                                                            </span>

                                                            <span className="text-xs font-semibold text-gray-700">
                                                                {PAYMENT_METHOD_LABELS[
                                                                    payment
                                                                        .payment_method
                                                                ] ||
                                                                    payment.payment_method}
                                                            </span>
                                                        </div>

                                                        <span className="text-sm font-bold text-gray-900">
                                                            {formatCurrency(
                                                                payment.amount
                                                            )}
                                                        </span>
                                                    </div>

                                                    <dl className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                                                        <div>
                                                            <dt className="text-gray-500">
                                                                Attempted At
                                                            </dt>
                                                            <dd className="mt-0.5 font-medium text-gray-800">
                                                                {formatDateTime(
                                                                    payment.created_at
                                                                )}
                                                            </dd>
                                                        </div>

                                                        {payment.paid_at && (
                                                            <div>
                                                                <dt className="text-gray-500">
                                                                    Paid At
                                                                </dt>
                                                                <dd className="mt-0.5 font-medium text-gray-800">
                                                                    {formatDateTime(
                                                                        payment.paid_at
                                                                    )}
                                                                </dd>
                                                            </div>
                                                        )}

                                                        {payment.transaction_id && (
                                                            <div>
                                                                <dt className="text-gray-500">
                                                                    Transaction ID
                                                                </dt>
                                                                <dd className="mt-0.5 break-all font-mono text-gray-800">
                                                                    {
                                                                        payment.transaction_id
                                                                    }
                                                                </dd>
                                                            </div>
                                                        )}

                                                        {payment.razorpay_order_id && (
                                                            <div>
                                                                <dt className="text-gray-500">
                                                                    Razorpay Order ID
                                                                </dt>
                                                                <dd className="mt-0.5 break-all font-mono text-gray-800">
                                                                    {
                                                                        payment.razorpay_order_id
                                                                    }
                                                                </dd>
                                                            </div>
                                                        )}

                                                        {payment.razorpay_payment_id && (
                                                            <div>
                                                                <dt className="text-gray-500">
                                                                    Razorpay Payment ID
                                                                </dt>
                                                                <dd className="mt-0.5 break-all font-mono text-gray-800">
                                                                    {
                                                                        payment.razorpay_payment_id
                                                                    }
                                                                </dd>
                                                            </div>
                                                        )}
                                                    </dl>

                                                    {payment.failure_reason && (
                                                        <p className="mt-2 rounded-sm bg-red-50 px-3 py-2 text-xs text-red-700">
                                                            Failure Reason:{" "}
                                                            {
                                                                payment.failure_reason
                                                            }
                                                        </p>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </section>
                        </div>

                        {/* Right Column: Order Status, Customer, Shipping Address, Order Summary */}
                        <div className="space-y-6">
                            {/* Order Status Management */}
                            <section className="rounded-sm border border-gray-200 bg-white">
                                <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-6 py-4">
                                    <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                                        Order Status
                                    </h2>

                                    <span
                                        className={`inline-flex rounded-sm px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${orderStatusStyle}`}
                                    >
                                        {formatStatusLabel(order.order_status)}
                                    </span>
                                </div>

                                <div className="space-y-4 px-6 py-4">
                                    {isTerminalStatus ? (
                                        <p className="text-xs leading-relaxed text-gray-500">
                                            This order is{" "}
                                            {formatStatusLabel(
                                                order.order_status
                                            ).toLowerCase()}{" "}
                                            and cannot be updated further.
                                        </p>
                                    ) : (
                                        <>
                                            {isUnpaidRazorpay && (
                                                <div className="rounded-sm border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
                                                    Razorpay payment has not been completed yet. This order cannot progress until payment is paid; only cancellation is available.
                                                </div>
                                            )}

                                            <div>
                                                <p className="mb-2 text-xs font-medium text-gray-700">
                                                    Update Status
                                                </p>

                                                <CustomDropdown
                                                    value={selectedStatus}
                                                    onChange={
                                                        handleSelectedStatusChange
                                                    }
                                                    options={
                                                        availableStatusOptions
                                                    }
                                                    placeholder="Select next status"
                                                />
                                            </div>

                                            {selectedStatus === "CANCELLED" && (
                                                <div>
                                                    <label
                                                        htmlFor="adminCancellationReason"
                                                        className="mb-2 block text-xs font-medium text-gray-700"
                                                    >
                                                        Cancellation Reason (Optional)
                                                    </label>

                                                    <textarea
                                                        id="adminCancellationReason"
                                                        rows={3}
                                                        value={
                                                            cancellationReason
                                                        }
                                                        onChange={(event) =>
                                                            setCancellationReason(
                                                                event.target
                                                                    .value
                                                            )
                                                        }
                                                        disabled={
                                                            updatingStatus
                                                        }
                                                        placeholder="Enter reason for cancellation..."
                                                        className="w-full resize-none rounded-sm border border-gray-300 p-3 text-sm outline-none transition-colors focus:border-black disabled:bg-gray-100"
                                                    />
                                                </div>
                                            )}

                                            {statusError && (
                                                <p className="text-xs font-medium text-red-600">
                                                    {statusError}
                                                </p>
                                            )}

                                            <button
                                                type="button"
                                                onClick={handleStatusSubmit}
                                                disabled={
                                                    !selectedStatus ||
                                                    updatingStatus
                                                }
                                                className="w-full rounded-sm bg-black px-5 py-3 text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                {updatingStatus
                                                    ? "Updating..."
                                                    : "Update Status"}
                                            </button>
                                        </>
                                    )}
                                </div>
                            </section>

                            {/* Customer Information */}
                            <section className="rounded-sm border border-gray-200 bg-white">
                                <div className="border-b border-gray-200 px-6 py-4">
                                    <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                                        Customer Information
                                    </h2>
                                </div>

                                <div className="space-y-3 px-6 py-4 text-sm">
                                    <div>
                                        <p className="text-xs text-gray-500">
                                            Name
                                        </p>
                                        <p className="mt-0.5 font-semibold text-gray-900">
                                            {order.customer?.name || "—"}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs text-gray-500">
                                            Email
                                        </p>
                                        <p className="mt-0.5 break-all text-gray-700">
                                            {order.customer?.email || "—"}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs text-gray-500">
                                            Phone
                                        </p>
                                        <p className="mt-0.5 text-gray-700">
                                            {order.customer?.phone || "—"}
                                        </p>
                                    </div>
                                </div>
                            </section>

                            {/* Shipping Address */}
                            <section className="rounded-sm border border-gray-200 bg-white">
                                <div className="border-b border-gray-200 px-6 py-4">
                                    <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                                        Shipping Address
                                    </h2>
                                </div>

                                <div className="px-6 py-4">
                                    {!order.shipping_address ? (
                                        <p className="text-sm text-gray-500">
                                            No shipping address recorded.
                                        </p>
                                    ) : (
                                        <>
                                            <div className="flex items-center justify-between gap-2">
                                                <p className="text-sm font-bold text-gray-900">
                                                    {
                                                        order.shipping_address
                                                            .full_name
                                                    }
                                                </p>

                                                {order.shipping_address
                                                    .address_type && (
                                                        <span className="rounded-sm bg-gray-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gray-600">
                                                            {
                                                                order
                                                                    .shipping_address
                                                                    .address_type
                                                            }
                                                        </span>
                                                    )}
                                            </div>

                                            <div className="mt-2 space-y-1 text-sm leading-relaxed text-gray-600">
                                                <p>
                                                    {
                                                        order.shipping_address
                                                            .phone
                                                    }
                                                </p>
                                                <p>
                                                    {
                                                        order.shipping_address
                                                            .address_line_1
                                                    }
                                                </p>
                                                {order.shipping_address
                                                    .address_line_2 && (
                                                        <p>
                                                            {
                                                                order
                                                                    .shipping_address
                                                                    .address_line_2
                                                            }
                                                        </p>
                                                    )}
                                                {order.shipping_address
                                                    .landmark && (
                                                        <p>
                                                            {
                                                                order
                                                                    .shipping_address
                                                                    .landmark
                                                            }
                                                        </p>
                                                    )}
                                                <p>
                                                    {
                                                        order.shipping_address
                                                            .city
                                                    }
                                                    ,{" "}
                                                    {
                                                        order.shipping_address
                                                            .state
                                                    }{" "}
                                                    -{" "}
                                                    {
                                                        order.shipping_address
                                                            .postal_code
                                                    }
                                                </p>
                                                <p>
                                                    {
                                                        order.shipping_address
                                                            .country
                                                    }
                                                </p>
                                            </div>
                                        </>
                                    )}
                                </div>
                            </section>

                            {/* Order Summary */}
                            <section className="rounded-sm border border-gray-200 bg-white">
                                <div className="border-b border-gray-200 px-6 py-4">
                                    <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                                        Order Summary
                                    </h2>
                                </div>

                                <div className="space-y-3 px-6 py-4 text-sm">
                                    <div className="flex justify-between gap-4">
                                        <span className="text-gray-500">
                                            Subtotal
                                        </span>
                                        <span className="font-semibold text-gray-900">
                                            {formatCurrency(order.subtotal)}
                                        </span>
                                    </div>

                                    {order.coupon_code && (
                                        <div className="flex items-center justify-between gap-4">
                                            <span className="text-gray-500">
                                                Coupon
                                            </span>
                                            <span className="rounded-sm bg-gray-100 px-2 py-0.5 font-mono text-xs font-semibold text-gray-800">
                                                {order.coupon_code}
                                            </span>
                                        </div>
                                    )}

                                    <div className="flex justify-between gap-4">
                                        <span className="text-gray-500">
                                            Discount
                                        </span>
                                        <span className="font-semibold text-green-600">
                                            -
                                            {formatCurrency(
                                                order.discount_amount
                                            )}
                                        </span>
                                    </div>

                                    <div className="flex justify-between gap-4">
                                        <span className="text-gray-500">
                                            Shipping
                                        </span>
                                        <span className="font-semibold text-gray-900">
                                            {Number(order.shipping_charge) === 0
                                                ? "Free"
                                                : formatCurrency(
                                                    order.shipping_charge
                                                )}
                                        </span>
                                    </div>

                                    <div className="border-t border-gray-200 pt-3">
                                        <div className="flex justify-between gap-4">
                                            <span className="text-sm font-bold uppercase text-gray-900">
                                                Total Amount
                                            </span>
                                            <span className="text-lg font-bold text-gray-900">
                                                {formatCurrency(
                                                    order.total_amount
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </section>
                        </div>
                    </div>

                    <ConfirmDialog
                        open={showCancelConfirm}
                        title="Cancel Order?"
                        message={`Are you sure you want to cancel order ${order.order_number}? This will release reserved stock and cannot be undone.`}
                        confirmLabel="Confirm Cancellation"
                        danger={true}
                        busy={updatingStatus}
                        onCancel={closeCancelDialog}
                        onConfirm={executeStatusUpdate}
                    />
                </>
            )}
        </div>
    );
};

export default AdminOrderDetailsPage;

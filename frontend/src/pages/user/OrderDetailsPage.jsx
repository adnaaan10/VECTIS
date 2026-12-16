
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, LoaderCircle, RefreshCw, AlertCircle, Ban, RotateCcw, Download } from "lucide-react";
import { toast } from "react-toastify";

import AccountLayout from "../../components/user/profile/AccountLayout";
import orderService from "../../services/orderService/orderService";
import SmartImage from "../../components/common/SmartImage";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import ReturnRequestModal from "../../components/user/orders/ReturnRequestModal";
import loadRazorpayScript from "../../utils/razorpay";

const extractErrorMessage = (err, fallback) => {
    const data = err?.response?.data;
    if (!data) return fallback;

    const extractFromValue = (value) => {
        if (typeof value === "string") {
            return value.trim() || null;
        }
        if (Array.isArray(value)) {
            for (const item of value) {
                const extracted = extractFromValue(item);
                if (extracted) return extracted;
            }
            return null;
        }
        if (value && typeof value === "object") {
            const priorityKeys = [
                "detail",
                "message",
                "order",
                "order_item",
                "reason",
                "image",
                "payment",
                "error",
                "non_field_errors",
            ];
            for (const key of priorityKeys) {
                if (Object.prototype.hasOwnProperty.call(value, key)) {
                    const extracted = extractFromValue(value[key]);
                    if (extracted) return extracted;
                }
            }
            for (const nestedValue of Object.values(value)) {
                const extracted = extractFromValue(nestedValue);
                if (extracted) return extracted;
            }
        }
        return null;
    };

    return extractFromValue(data) || fallback;
};

const extractBlobErrorMessage = async (err, fallback) => {
    const data = err?.response?.data;
    if (data instanceof Blob) {
        try {
            const text = await data.text();
            const parsed = JSON.parse(text);
            return extractErrorMessage(
                { ...err, response: { ...err.response, data: parsed } },
                fallback
            );
        } catch {
            return fallback;
        }
    }

    return extractErrorMessage(err, fallback);
};

const formatDate = (date) => {
    return new Date(date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const formatPrice = (amount) => {
    return `₹${Number(amount).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
};

const OrderDetailsPage = () => {
    const { orderId } = useParams();

    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [cancellation, setCancellation] = useState({type: null,itemId: null});
    const [cancellationReason, setCancellationReason] = useState("");
    const [cancelling, setCancelling] = useState(false);
    const [retryingPayment, setRetryingPayment] = useState(false);
    const [paymentError, setPaymentError] = useState("");
    const [downloadingInvoice, setDownloadingInvoice] = useState(false);
    const [returnTargetItem, setReturnTargetItem] = useState(null);
    const [submittingReturn, setSubmittingReturn] = useState(false);
    const [returnSubmitError, setReturnSubmitError] = useState("");
    const [submittedReturnItemsByOrder, setSubmittedReturnItemsByOrder] = useState({});
    const [now, setNow] = useState(() => Date.now());

    const isMountedRef = useRef(false);
    const latestOrderRequestIdRef = useRef(0);
    const submittingReturnRef = useRef(false);

    const cancellableStatuses = ["PLACED", "CONFIRMED", "PROCESSING"];

    const canCancelOrder = cancellableStatuses.includes(order?.order_status);

    const reservationExpiresAtMs = order?.reservation_expires_at
        ? new Date(order.reservation_expires_at).getTime()
        : NaN;

    const canRetryPayment =
        order?.payment_method === "RAZORPAY" &&
        ["PENDING", "FAILED"].includes(order.payment_status) &&
        order.order_status !== "CANCELLED" &&
        order.stock_reservation_status === "ACTIVE" &&
        !Number.isNaN(reservationExpiresAtMs) &&
        reservationExpiresAtMs > now;

    const showReconciliationWarning =
        order?.order_status === "CANCELLED" &&
        order?.payment_status === "PAID";

    const hasActiveItems = order?.items?.some(
        (item) => item.item_status === "ACTIVE"
    );

    const canDownloadInvoice =
        order?.order_status !== "CANCELLED" &&
        Boolean(hasActiveItems) &&
        ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(
            order?.payment_status
        );

    const isDeliveredOrder = order?.order_status === "DELIVERED";

    const submittedReturnItemIds = order?.id
        ? submittedReturnItemsByOrder[order.id] || []
        : [];

    const canReturnItem = (item) => {
        const remainingReturnableQty = Math.max(
            0,
            Number(item?.quantity || 0) - Number(item?.returned_quantity || 0)
        );

        return (
            isDeliveredOrder &&
            item?.item_status === "ACTIVE" &&
            remainingReturnableQty > 0 &&
            !submittedReturnItemIds.includes(item.id)
        );
    };

    useEffect(() => {
        isMountedRef.current = true;
        const requestCounter = latestOrderRequestIdRef;

        return () => {
            isMountedRef.current = false;
            requestCounter.current += 1;
        };
    }, []);

    /* eslint-disable react-hooks/set-state-in-effect -- Reset return modal state when navigating to a different orderId. */
    useEffect(() => {
        setReturnTargetItem(null);
        setReturnSubmitError("");
    }, [orderId]);
    /* eslint-enable react-hooks/set-state-in-effect */

    useEffect(() => {
        if (
            order?.payment_method !== "RAZORPAY" ||
            !["PENDING", "FAILED"].includes(order?.payment_status) ||
            order?.order_status === "CANCELLED" ||
            order?.stock_reservation_status !== "ACTIVE" ||
            Number.isNaN(reservationExpiresAtMs)
        ) {
            return;
        }

        const intervalId = setInterval(() => {
            const current = Date.now();
            setNow(current);

            if (current >= reservationExpiresAtMs) {
                clearInterval(intervalId);
            }
        }, 1000);

        return () => clearInterval(intervalId);
    }, [
        order?.payment_method,
        order?.payment_status,
        order?.order_status,
        order?.stock_reservation_status,
        reservationExpiresAtMs,
    ]);

    const fetchOrderDetails = useCallback(async (isCancelled = () => false) => {
        const requestId = ++latestOrderRequestIdRef.current;

        try {
            setLoading(true);
            setError("");

            const data = await orderService.getOrderDetails(orderId);
            if (
                isCancelled() ||
                !isMountedRef.current ||
                requestId !== latestOrderRequestIdRef.current
            ) {
                return null;
            }

            setOrder(data);
            setNow(Date.now());
            return data;
        } catch (err) {
            if (
                isCancelled() ||
                !isMountedRef.current ||
                requestId !== latestOrderRequestIdRef.current
            ) {
                return null;
            }

            setOrder(null);
            setError(
                extractErrorMessage(
                    err,
                    "Unable to load order details. Please try again."
                )
            );
            return null;
        } finally {
            if (
                !isCancelled() &&
                isMountedRef.current &&
                requestId === latestOrderRequestIdRef.current
            ) {
                setLoading(false);
            }
        }
    }, [orderId]);

    const refreshOrderDetails = useCallback(async () => {
        const requestId = ++latestOrderRequestIdRef.current;

        try {
            const data = await orderService.getOrderDetails(orderId);

            if (
                !isMountedRef.current ||
                requestId !== latestOrderRequestIdRef.current
            ) {
                return null;
            }

            setOrder(data);
            setError("");
            setNow(Date.now());
            return data;
        } finally {
            if (
                isMountedRef.current &&
                requestId === latestOrderRequestIdRef.current
            ) {
                setLoading(false);
            }
        }
    }, [orderId]);

    const openCancellationDialog = (type, itemId = null) => {
        setCancellation({ type, itemId });
        setCancellationReason("");
    };

    const closeCancellationDialog = () => {
        if (cancelling) return;

        setCancellation({ type: null, itemId: null });
        setCancellationReason("");
    };

    const handleCancellation = async () => {
        try {
            setCancelling(true);

            if (cancellation.type === "ORDER") {
                await orderService.cancelOrder(orderId, cancellationReason);
            } else if (cancellation.type === "ITEM") {
                await orderService.cancelOrderItem(
                    orderId,
                    cancellation.itemId,
                    cancellationReason
                );
            }

            if (!isMountedRef.current) return;

            toast.success(
                cancellation.type === "ORDER"
                    ? "Order cancelled successfully."
                    : "Order item cancelled successfully."
            );

            closeCancellationDialog();
            await fetchOrderDetails();
        } catch (err) {
            toast.error(
                extractErrorMessage(err, "Unable to cancel. Please try again.")
            );
        } finally {
            if (isMountedRef.current) {
                setCancelling(false);
            }
        }
    };

    const openReturnModal = (item) => {
        setReturnTargetItem(item);
        setReturnSubmitError("");
    };

    const closeReturnModal = () => {
        if (submittingReturnRef.current) return;
        setReturnTargetItem(null);
        setReturnSubmitError("");
    };

    const handleSubmitReturn = async ({ reason, image }) => {
        if (!order?.id || !returnTargetItem || submittingReturnRef.current) {
            return;
        }

        const targetOrderId = order.id;
        const targetItemId = returnTargetItem.id;

        try {
            submittingReturnRef.current = true;
            setSubmittingReturn(true);
            setReturnSubmitError("");

            const data = await orderService.submitReturnRequest(
                targetOrderId,
                targetItemId,
                reason,
                image
            );

            if (!isMountedRef.current) return;

            setSubmittedReturnItemsByOrder((prev) => {
                const existing = prev[targetOrderId] || [];
                if (existing.includes(targetItemId)) return prev;

                return {
                    ...prev,
                    [targetOrderId]: [...existing, targetItemId],
                };
            });

            setReturnTargetItem(null);
            setReturnSubmitError("");

            toast.success(
                data?.message || "Return request submitted successfully."
            );

            try {
                await refreshOrderDetails();
            } catch (refreshErr) {
                console.error(
                    "Failed to refresh order after return request:",
                    refreshErr
                );
            }
        } catch (err) {
            if (!isMountedRef.current) return;

            const message = extractErrorMessage(
                err,
                "Unable to submit return request. Please try again."
            );
            setReturnSubmitError(message);
            toast.error(message);
        } finally {
            submittingReturnRef.current = false;
            if (isMountedRef.current) {
                setSubmittingReturn(false);
            }
        }
    };

    const handleDownloadInvoice = async () => {
        if (!order?.id || downloadingInvoice) return;

        let blobUrl = null;
        let link = null;

        try {
            setDownloadingInvoice(true);

            const { blob, filename } = await orderService.downloadOrderInvoice(
                order.id,
                order.order_number
            );

            if (!(blob instanceof Blob) || blob.size === 0) {
                throw new Error("Received empty invoice response.");
            }

            blobUrl = window.URL.createObjectURL(blob);
            link = document.createElement("a");
            link.href = blobUrl;
            link.download = filename;
            document.body.appendChild(link);
            link.click();

            if (!isMountedRef.current) return;

            toast.success("Invoice downloaded successfully.");
        } catch (err) {
            console.error("Failed to download invoice:", err);

            const message = await extractBlobErrorMessage(
                err,
                "Unable to download invoice. Please try again."
            );

            if (isMountedRef.current) {
                toast.error(message);
            }
        } finally {
            if (link && link.parentNode) {
                link.parentNode.removeChild(link);
            }
            if (blobUrl) {
                const urlToRevoke = blobUrl;
                setTimeout(() => window.URL.revokeObjectURL(urlToRevoke), 1000);
            }
            if (isMountedRef.current) {
                setDownloadingInvoice(false);
            }
        }
    };

    const handleRetryPayment = async () => {
        try {
            setRetryingPayment(true);
            setPaymentError("");

            const data = await orderService.retryRazorpayPayment(orderId);
            if (!isMountedRef.current) return;

            const isScriptLoaded = await loadRazorpayScript();
            if (!isMountedRef.current) return;

            if (!isScriptLoaded || !window.Razorpay) {
                setPaymentError(
                    "Unable to load Razorpay Checkout. Please try again."
                );
                setRetryingPayment(false);
                return;
            }

            if (!data.razorpay?.key_id || !data.razorpay?.order_id) {
                setPaymentError("Invalid payment initialization response.");
                setRetryingPayment(false);
                return;
            }

            let paymentHandled = false;
            let paymentFailedInModal = false;

            const options = {
                key: data.razorpay.key_id,
                amount: data.razorpay.amount,
                currency: data.razorpay.currency,
                name: "VECTIS",
                description: `Order ${order.order_number}`,
                order_id: data.razorpay.order_id,

                handler: async function (response) {
                    paymentHandled = true;

                    try {
                        const verifyResult =
                            await orderService.verifyRazorpayPayment(orderId, {
                                razorpay_payment_id: response.razorpay_payment_id,
                                razorpay_order_id: response.razorpay_order_id,
                                razorpay_signature: response.razorpay_signature,
                            });

                        let updatedOrder = null;
                        try {
                            updatedOrder = await refreshOrderDetails();
                        } catch (refreshErr) {
                            console.error(
                                "Failed to refresh order after verification:",
                                refreshErr
                            );
                        }

                        if (!isMountedRef.current) return;

                        const authoritativeOrderStatus =
                            updatedOrder?.order_status ??
                            verifyResult?.order_status;
                        const authoritativePaymentStatus =
                            updatedOrder?.payment_status ??
                            verifyResult?.payment_status;

                        if (
                            authoritativeOrderStatus === "CANCELLED" &&
                            authoritativePaymentStatus === "PAID"
                        ) {
                            const reconciliationMessage =
                                verifyResult?.message ||
                                "Payment was captured, but the stock reservation expired. Please contact support for reconciliation.";
                            setPaymentError(reconciliationMessage);
                            toast.warning(reconciliationMessage);
                        } else if (authoritativeOrderStatus === "CANCELLED") {
                            const cancelledMessage =
                                verifyResult?.message ||
                                "This order is cancelled and payment was not captured.";
                            setPaymentError(cancelledMessage);
                            toast.error(cancelledMessage);
                        } else {
                            setPaymentError("");
                            toast.success(
                                verifyResult?.message ||
                                    "Payment completed successfully."
                            );
                        }
                    } catch (err) {
                        console.error("Payment verification failed:", err);

                        if (isMountedRef.current) {
                            setPaymentError(
                                extractErrorMessage(
                                    err,
                                    "Payment verification failed. Please check your order details."
                                )
                            );
                        }
                    } finally {
                        if (isMountedRef.current) {
                            setRetryingPayment(false);
                        }
                    }
                },

                modal: {
                    ondismiss: async function () {
                        if (paymentHandled) return;

                        if (paymentFailedInModal) {
                            return;
                        }

                        if (isMountedRef.current) {
                            setPaymentError("");
                        }

                        try {
                            await refreshOrderDetails();
                        } catch (refreshErr) {
                            console.error(
                                "Failed to refresh order on modal dismiss:",
                                refreshErr
                            );
                        } finally {
                            if (isMountedRef.current) {
                                setRetryingPayment(false);
                            }
                        }
                    },
                },

                theme: {
                    color: "#000000",
                },
            };

            const razorpay = new window.Razorpay(options);

            razorpay.on("payment.failed", async function (response) {
                if (paymentHandled) return;
                paymentFailedInModal = true;

                const paymentId = response.error?.metadata?.payment_id;
                const razorpayOrderId = response.error?.metadata?.order_id;

                if (isMountedRef.current) {
                    setPaymentError(
                        response.error?.description ||
                        "Payment failed. Please try again."
                    );
                }

                try {
                    if (paymentId && razorpayOrderId) {
                        await orderService.markRazorpayPaymentFailed(orderId, {
                            razorpay_payment_id: paymentId,
                            razorpay_order_id: razorpayOrderId,
                        });
                    } else {
                        console.error("Razorpay failure metadata is missing.");
                    }
                } catch (err) {
                    console.error(
                        "Failed to synchronize payment failure:",
                        err.response?.data || err
                    );

                    if (isMountedRef.current) {
                        setPaymentError(
                            extractErrorMessage(
                                err,
                                "Payment failed, but we couldn't update its status. Please check your order details."
                            )
                        );
                    }
                } finally {
                    try {
                        await refreshOrderDetails();
                    } catch (refreshErr) {
                        console.error(
                            "Failed to refresh order after payment failure:",
                            refreshErr
                        );
                    } finally {
                        if (isMountedRef.current) {
                            setRetryingPayment(false);
                        }
                    }
                }
            });

            razorpay.open();

        } catch (err) {
            console.error("Retry payment failed:", err);

            if (isMountedRef.current) {
                setPaymentError(
                    extractErrorMessage(
                        err,
                        "Unable to retry payment. Please try again."
                    )
                );
            }

            try {
                await refreshOrderDetails();
            } catch (refreshErr) {
                console.error(
                    "Failed to refresh order after retry error:",
                    refreshErr
                );
            } finally {
                if (isMountedRef.current) {
                    setRetryingPayment(false);
                }
            }
        }
    };

    useEffect(() => {
        let ignore = false;
        fetchOrderDetails(() => ignore);
        return () => {
            ignore = true;
        };
    }, [fetchOrderDetails]);

    return (
        <AccountLayout
            breadcrumb="Order Details"
            heading="Order Details"
            description="View your order information and delivery details."
        >
            <div className="pt-6">
                {loading ? (
                    <div className="flex min-h-60 items-center justify-center">
                        <LoaderCircle className="h-7 w-7 animate-spin text-gray-500" />
                    </div>
                ) : error ? (
                    <div className="flex min-h-60 flex-col items-center justify-center text-center">
                        <AlertCircle className="h-8 w-8 text-red-500" />

                        <p className="mt-3 text-sm text-red-600">
                            {error}
                        </p>

                        <button
                            type="button"
                            onClick={() => fetchOrderDetails()}
                            className="mt-4 inline-flex items-center gap-2 bg-black px-5 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-gray-800"
                        >
                            <RefreshCw size={14} />
                            Try Again
                        </button>
                    </div>
                ) : (
                    <>
                        <Link
                            to="/account/orders"
                            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-500 hover:text-black"
                        >
                            <ArrowLeft size={14} />
                            Back to My Orders
                        </Link>
                        
                        <div className="flex flex-col gap-5 border border-gray-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                        {/* Order Information */}
                        <div className="min-w-0">
                            {/* Status Badges */}
                            <div className="mb-4 flex flex-wrap items-center gap-2">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                    Order
                                </span>

                                <span
                                    className={`inline-flex items-center px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                                        order.order_status === "CANCELLED"
                                            ? "bg-red-50 text-red-700"
                                            : order.order_status === "DELIVERED"
                                            ? "bg-green-50 text-green-700"
                                            : "bg-blue-50 text-blue-700"
                                    }`}
                                >
                                    {order.order_status?.replaceAll("_", " ")}
                                </span>

                                <span className="mx-1 h-4 w-px bg-gray-200" />

                                <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                    Payment
                                </span>

                                <span
                                    className={`inline-flex items-center px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                                        order.payment_status === "PAID"
                                            ? "bg-green-50 text-green-700"
                                            : order.payment_status === "FAILED"
                                            ? "bg-red-50 text-red-700"
                                            : order.payment_status === "REFUNDED" ||
                                            order.payment_status === "PARTIALLY_REFUNDED"
                                            ? "bg-purple-50 text-purple-700"
                                            : "bg-amber-50 text-amber-700"
                                    }`}
                                >
                                    {order.payment_status?.replaceAll("_", " ")}
                                </span>
                            </div>

                            {/* Order Number */}
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                Order Number
                            </p>

                            <h2 className="mt-1 break-all text-lg font-bold tracking-wide text-gray-900">
                                {order.order_number}
                            </h2>

                            <p className="mt-2 text-xs text-gray-500">
                                Placed on {formatDate(order.created_at)}
                            </p>
                            {showReconciliationWarning && (
                                <p className="mt-3 bg-amber-50 p-3 text-xs font-medium text-amber-800">
                                    Payment was captured, but the stock reservation expired and this order was cancelled. Please contact support for reconciliation.
                                </p>
                            )}
                            {paymentError && (
                                <p className="mt-2 text-sm text-red-600">
                                    {paymentError}
                                </p>
                            )}
                        </div>

                        {/* Action Buttons */}
                        <div className="flex shrink-0 flex-col gap-2 sm:min-w-44">
                            {canDownloadInvoice && (
                                <button
                                    type="button"
                                    onClick={handleDownloadInvoice}
                                    disabled={downloadingInvoice}
                                    className="inline-flex items-center justify-center gap-2 border border-black bg-white px-5 py-3 text-xs font-bold uppercase tracking-wider text-black transition-colors hover:bg-black hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {downloadingInvoice ? (
                                        <LoaderCircle size={14} className="animate-spin" />
                                    ) : (
                                        <Download size={14} />
                                    )}
                                    {downloadingInvoice
                                        ? "Preparing Invoice..."
                                        : "Download Invoice"}
                                </button>
                            )}

                            {canRetryPayment && (
                                <button
                                    type="button"
                                    onClick={handleRetryPayment}
                                    disabled={retryingPayment}
                                    className="inline-flex items-center justify-center gap-2 bg-black px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <RotateCcw size={14} />
                                    {retryingPayment ? "Processing..." : "Retry Payment"}
                                </button>
                            )}

                            {canCancelOrder && (
                                <button
                                    type="button"
                                    onClick={() => openCancellationDialog("ORDER")}
                                    className="inline-flex items-center justify-center gap-2 border border-red-200 px-5 py-3 text-xs font-bold uppercase tracking-wider text-red-600 transition-colors hover:border-red-600 hover:bg-red-50"
                                >
                                    <Ban size={14} />
                                    Cancel Order
                                </button>
                            )}
                        </div>
                    </div>
                        
                        {/* Ordered Items */}
                        <div className="mt-6 border border-gray-200">
                            <div className="border-b border-gray-200 p-5">
                                <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                                    Ordered Items ({order.items.length})
                                </h3>
                            </div>

                            <div className="divide-y divide-gray-200 px-5">
                                {order.items.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex flex-col gap-4 py-5 sm:flex-row"
                                    >
                                        <div className="h-24 w-24 shrink-0 bg-gray-100">
                                            <SmartImage
                                                src={item.product_image_url}
                                                alt={item.product_name}
                                                className="h-full w-full object-contain p-2"
                                            />
                                        </div>

                                        <div className="min-w-0 flex-1">
                                            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                                {item.brand_name}
                                            </p>

                                            <h4 className="mt-1 text-sm font-bold text-gray-900">
                                                {item.product_name}
                                            </h4>

                                            <p className="mt-1 text-xs text-gray-500">
                                                {item.product_model}
                                            </p>

                                            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                                                <span>Size: UK {item.size_uk}</span>
                                                <span>Qty: {item.quantity}</span>
                                                <span>Colour: {item.colour_name}</span>
                                            </div>

                                            {item.item_status === "CANCELLED" && (
                                                <span className="mt-3 inline-block bg-red-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-red-600">
                                                    Cancelled
                                                </span>
                                            )}

                                            {Number(item.returned_quantity || 0) > 0 && (
                                                <span className="mt-3 mr-2 inline-block bg-purple-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-purple-700">
                                                    Returned ({item.returned_quantity} of {item.quantity})
                                                </span>
                                            )}

                                            {submittedReturnItemIds.includes(item.id) && (
                                                <span className="mt-3 mr-2 inline-block bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                                                    Return Requested
                                                </span>
                                            )}

                                            {canCancelOrder && item.item_status === "ACTIVE" && (
                                                <button
                                                    type="button"
                                                    onClick={() => openCancellationDialog("ITEM", item.id)}
                                                    className="mt-3 inline-flex items-center gap-2 border border-red-200 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-red-600 transition-colors hover:border-red-600 hover:bg-red-50"
                                                >
                                                    <Ban size={12} />
                                                    Cancel Item
                                                </button>
                                            )}

                                            {canReturnItem(item) && (
                                                <button
                                                    type="button"
                                                    onClick={() => openReturnModal(item)}
                                                    className="mt-3 inline-flex items-center gap-2 border border-gray-300 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-gray-800 transition-colors hover:border-black hover:bg-gray-50"
                                                >
                                                    <RotateCcw size={12} />
                                                    Return Item
                                                </button>
                                            )}
                                        </div>

                                        <div className="sm:text-right">
                                            <p className="text-sm font-bold text-gray-900">
                                                {formatPrice(item.total_price)}
                                            </p>

                                            <p className="mt-1 text-xs text-gray-500">
                                                {formatPrice(item.unit_price)} / item
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Delivery Address */}
                        <div className="mt-6 border border-gray-200">
                            <div className="border-b border-gray-200 p-5">
                                <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                                    Delivery Address
                                </h3>
                            </div>

                            <div className="p-5">
                                <p className="text-sm font-bold text-gray-900">
                                    {order.shipping_address.full_name}
                                </p>

                                <div className="mt-2 space-y-1 text-sm leading-relaxed text-gray-600">
                                    <p>{order.shipping_address.phone}</p>
                                    <p>{order.shipping_address.address_line_1}</p>
                                    {order.shipping_address.landmark && (
                                        <p>{order.shipping_address.landmark}</p>
                                    )}
                                    <p>
                                        {order.shipping_address.city},{" "}
                                        {order.shipping_address.state} -{" "}
                                        {order.shipping_address.postal_code}
                                    </p>
                                </div>
                            </div>
                        </div>


                        {/* Order Summary */}
                        <div className="mt-6 border border-gray-200">
                            <div className="border-b border-gray-200 p-5">
                                <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                                    Order Summary
                                </h3>
                            </div>

                            <div className="space-y-4 p-5">
                                <div className="flex justify-between gap-4 text-sm">
                                    <span className="text-gray-500">Subtotal</span>
                                    <span className="font-semibold text-gray-900">
                                        {formatPrice(order.subtotal)}
                                    </span>
                                </div>

                                <div className="flex justify-between gap-4 text-sm">
                                    <span className="text-gray-500">Discount</span>
                                    <span className="font-semibold text-green-600">
                                        -{formatPrice(order.discount_amount)}
                                    </span>
                                </div>

                                <div className="flex justify-between gap-4 text-sm">
                                    <span className="text-gray-500">Shipping</span>
                                    <span className="font-semibold text-gray-900">
                                        {Number(order.shipping_charge) === 0
                                            ? "Free"
                                            : formatPrice(order.shipping_charge)}
                                    </span>
                                </div>

                                <div className="border-t border-gray-200 pt-4">
                                    <div className="flex justify-between gap-4">
                                        <span className="text-sm font-bold uppercase text-gray-900">
                                            Total Amount
                                        </span>
                                        <span className="text-lg font-bold text-gray-900">
                                            {formatPrice(order.total_amount)}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Payment Information */}
                        <div className="mt-6 border border-gray-200">
                            <div className="border-b border-gray-200 p-5">
                                <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                                    Payment Information
                                </h3>
                            </div>

                            <div className="space-y-4 p-5">
                                <div className="flex justify-between gap-4 text-sm">
                                    <span className="text-gray-500">Payment Method</span>
                                    <span className="font-semibold text-gray-900">
                                        {order.payment_method === "COD"
                                            ? "Cash on Delivery"
                                            : order.payment_method}
                                    </span>
                                </div>

                                <div className="flex justify-between gap-4 text-sm">
                                    <span className="text-gray-500">Payment Status</span>
                                    <span className="font-semibold text-gray-900">
                                        {order.payment_status?.replaceAll("_", " ")}
                                    </span>
                                </div>

                                <div className="flex justify-between gap-4 text-sm">
                                    <span className="text-gray-500">Order Status</span>
                                    <span className="font-semibold text-gray-900">
                                        {order.order_status?.replaceAll("_", " ")}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <ConfirmDialog
                            open={Boolean(cancellation.type)}
                            title={
                                cancellation.type === "ORDER"
                                    ? "Cancel Order?"
                                    : "Cancel Order Item?"
                            }
                            message={
                                cancellation.type === "ORDER"
                                    ? "Are you sure you want to cancel this entire order? This action cannot be undone."
                                    : "Are you sure you want to cancel this item? This action cannot be undone."
                            }
                            confirmLabel="Confirm Cancellation"
                            danger={true}
                            busy={cancelling}
                            onCancel={closeCancellationDialog}
                            onConfirm={handleCancellation}
                        >
                            <div>
                                <label
                                    htmlFor="cancellationReason"
                                    className="text-xs font-semibold uppercase tracking-wider text-gray-700"
                                >
                                    Cancellation Reason (Optional)
                                </label>

                                <textarea
                                    id="cancellationReason"
                                    rows={3}
                                    value={cancellationReason}
                                    onChange={(e) => setCancellationReason(e.target.value)}
                                    placeholder="Tell us why you want to cancel..."
                                    disabled={cancelling}
                                    className="mt-2 w-full resize-none border border-gray-300 p-3 text-sm outline-none transition-colors focus:border-black disabled:bg-gray-100"
                                />
                            </div>
                        </ConfirmDialog>

                        <ReturnRequestModal
                            key={returnTargetItem?.id || "closed"}
                            open={Boolean(returnTargetItem)}
                            item={returnTargetItem}
                            busy={submittingReturn}
                            submitError={returnSubmitError}
                            onClose={closeReturnModal}
                            onSubmit={handleSubmitReturn}
                        />
                    </>
                )}
            </div>
        </AccountLayout>
    );
};

export default OrderDetailsPage;

import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import {
    AlertCircle,
    ArrowLeft,
    CheckCircle2,
    ExternalLink,
    Loader2,
    RefreshCw,
} from "lucide-react";
import { toast } from "react-toastify";

import {
    completeAdminReturnRequest,
    getAdminReturnDetails,
    updateAdminReturnStatus,
} from "../../../services/AdminOrderService/AdminOrderService";
import SmartImage from "../../../components/common/SmartImage";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import { extractErrorMessage } from "../../../utils/errors";

const RETURN_STATUS_STYLES = {
    REQUESTED: "bg-yellow-50 text-yellow-700",
    APPROVED: "bg-blue-50 text-blue-700",
    REJECTED: "bg-red-50 text-red-700",
    COMPLETED: "bg-green-50 text-green-700",
};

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

const ACTION_DIALOG_CONFIG = {
    APPROVE: {
        title: "Approve Return Request",
        confirmLabel: "Approve Return",
        danger: false,
        nextStatus: "APPROVED",
        successFallback: "Return request approved successfully.",
        errorFallback: "Failed to approve return request.",
    },
    REJECT: {
        title: "Reject Return Request",
        confirmLabel: "Reject Return",
        danger: true,
        nextStatus: "REJECTED",
        successFallback: "Return request rejected successfully.",
        errorFallback: "Failed to reject return request.",
    },
    COMPLETE: {
        title: "Complete Return Request",
        confirmLabel: "Complete Return",
        danger: false,
        nextStatus: "COMPLETED",
        successFallback: "Return request completed successfully.",
        errorFallback: "Failed to complete return request.",
    },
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

const ReturnDetailsPage = () => {
    const { returnId } = useParams();

    const [returnRequest, setReturnRequest] = useState(null);
    const [loading, setLoading] = useState(true);
    const [errorState, setErrorState] = useState(null);
    const [reloadToken, setReloadToken] = useState(0);

    const [confirmActionState, setConfirmActionState] = useState(null);
    const [submittingAction, setSubmittingAction] = useState(null);
    const [actionErrorState, setActionErrorState] = useState(null);
    const [refreshWarningState, setRefreshWarningState] = useState(null);
    const [completionResult, setCompletionResult] = useState(null);

    const mutationInFlightRef = useRef(false);
    const isMountedRef = useRef(true);
    const activeReturnIdRef = useRef(returnId);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    useEffect(() => {
        activeReturnIdRef.current = returnId;
    }, [returnId]);

    useEffect(() => {
        const controller = new AbortController();

        const loadReturnDetails = async () => {
            try {
                const { data } = await getAdminReturnDetails(returnId, {
                    signal: controller.signal,
                });

                if (controller.signal.aborted) {
                    return;
                }

                setReturnRequest(data);
                setErrorState(null);
                setConfirmActionState(null);
                setActionErrorState(null);
                setRefreshWarningState(null);
                setLoading(false);
            } catch (err) {
                if (
                    axios.isCancel(err) ||
                    err?.code === "ERR_CANCELED" ||
                    controller.signal.aborted
                ) {
                    return;
                }

                if (err?.response?.status === 404) {
                    setErrorState({
                        returnId,
                        message: "Return request not found.",
                        notFound: true,
                    });
                } else {
                    setErrorState({
                        returnId,
                        message: extractErrorMessage(
                            err,
                            "Unable to load return request details. Please try again."
                        ),
                        notFound: false,
                    });
                }

                setReturnRequest(null);
                setLoading(false);
            }
        };

        loadReturnDetails();

        return () => controller.abort();
    }, [returnId, reloadToken]);

    const handleRetry = () => {
        setLoading(true);
        setErrorState(null);
        setReloadToken((prev) => prev + 1);
    };

    const activeError =
        errorState?.returnId === returnId ? errorState : null;
    const error = activeError?.message || "";
    const notFound = Boolean(activeError?.notFound);
    const isLoading = loading || (!activeError && returnRequest?.id !== returnId);

    const confirmAction =
        confirmActionState?.returnId === returnId
            ? confirmActionState.action
            : null;
    const actionError =
        actionErrorState?.returnId === returnId ? actionErrorState.message : "";
    const refreshWarning =
        refreshWarningState?.returnId === returnId
            ? refreshWarningState.message
            : "";
    const activeCompletionResult =
        completionResult?.returnId === returnId ? completionResult : null;

    const item = returnRequest?.order_item;
    const summary = returnRequest?.order_summary;
    const customer = returnRequest?.customer;
    const shippingAddress = returnRequest?.shipping_address;

    const orderedQty = item?.quantity ?? 0;
    const cumulativeReturnedQty = item?.returned_quantity ?? 0;
    const returnableQuantity = Math.max(
        0,
        Number(orderedQty) - Number(cumulativeReturnedQty)
    );
    const showReturnableQuantity =
        returnRequest?.status === "REQUESTED" ||
        returnRequest?.status === "APPROVED";

    const returnStatusStyle =
        RETURN_STATUS_STYLES[returnRequest?.status] ||
        "bg-gray-100 text-gray-700";
    const orderStatusStyle =
        ORDER_STATUS_STYLES[summary?.order_status] ||
        "bg-gray-100 text-gray-700";
    const paymentStatusStyle =
        PAYMENT_STATUS_STYLES[summary?.payment_status] ||
        "bg-gray-100 text-gray-700";

    const openActionConfirmation = (action) => {
        if (mutationInFlightRef.current || submittingAction) return;
        setActionErrorState(null);
        setConfirmActionState({ returnId, action });
    };

    const closeActionConfirmation = () => {
        if (submittingAction) return;
        setConfirmActionState(null);
    };

    const executeConfirmedAction = async () => {
        if (mutationInFlightRef.current || !confirmAction || !returnRequest) {
            return;
        }

        const action = confirmAction;
        const config = ACTION_DIALOG_CONFIG[action];
        const targetReturnId = returnId;
        const capturedQuantity = Math.max(
            0,
            Number(returnRequest.order_item?.quantity || 0) -
                Number(returnRequest.order_item?.returned_quantity || 0)
        );

        mutationInFlightRef.current = true;
        setSubmittingAction(action);
        setActionErrorState(null);
        setRefreshWarningState(null);

        try {
            let response;
            if (action === "APPROVE") {
                response = await updateAdminReturnStatus(targetReturnId, {
                    status: "APPROVED",
                });
            } else if (action === "REJECT") {
                response = await updateAdminReturnStatus(targetReturnId, {
                    status: "REJECTED",
                });
            } else {
                response = await completeAdminReturnRequest(targetReturnId);
            }

            const data = response?.data || {};
            const successMessage = data?.message || config.successFallback;

            if (isMountedRef.current) {
                if (action === "COMPLETE") {
                    setCompletionResult({
                        returnId: targetReturnId,
                        completedQuantity: capturedQuantity,
                        refundedAmount: data?.refunded_amount ?? null,
                        walletTransactionId:
                            data?.wallet_transaction_id ?? null,
                        message: successMessage,
                    });
                }

                if (activeReturnIdRef.current === targetReturnId) {
                    setReturnRequest((prev) =>
                        prev
                            ? {
                                  ...prev,
                                  status: data?.status || config.nextStatus,
                                  updated_at:
                                      data?.updated_at || prev.updated_at,
                                  order_item:
                                      action === "COMPLETE" && prev.order_item
                                          ? {
                                                ...prev.order_item,
                                                returned_quantity:
                                                    Number(
                                                        prev.order_item
                                                            .returned_quantity ||
                                                            0
                                                    ) + capturedQuantity,
                                            }
                                          : prev.order_item,
                              }
                            : prev
                    );
                    setConfirmActionState(null);
                }

                toast.success(successMessage);
            }

            try {
                const { data: refreshed } =
                    await getAdminReturnDetails(targetReturnId);

                if (
                    isMountedRef.current &&
                    activeReturnIdRef.current === targetReturnId
                ) {
                    setReturnRequest(refreshed);
                    setRefreshWarningState(null);
                }
            } catch {
                if (
                    isMountedRef.current &&
                    activeReturnIdRef.current === targetReturnId
                ) {
                    const warningMessage =
                        "Return request was updated, but latest details could not be refreshed. Please reload.";
                    setRefreshWarningState({
                        returnId: targetReturnId,
                        message: warningMessage,
                    });
                    toast.warning(warningMessage);
                }
            }
        } catch (err) {
            if (
                isMountedRef.current &&
                activeReturnIdRef.current === targetReturnId
            ) {
                const message = extractErrorMessage(err, config.errorFallback);
                setActionErrorState({
                    returnId: targetReturnId,
                    message,
                });
                setConfirmActionState(null);
                toast.error(message);
            }
        } finally {
            mutationInFlightRef.current = false;
            if (isMountedRef.current) {
                setSubmittingAction(null);
            }
        }
    };

    const getDialogMessage = () => {
        if (confirmAction === "APPROVE") {
            return "Approve this customer return request? Once approved, you can complete the return after receiving the item.";
        }
        if (confirmAction === "REJECT") {
            return "Reject this customer return request? The customer will see the request marked as rejected.";
        }
        if (confirmAction === "COMPLETE") {
            return `Complete this return for Returnable Qty (This Request): ${returnableQuantity}? This will restore item stock and credit any eligible wallet refund.`;
        }
        return "";
    };

    const activeDialog = confirmAction
        ? ACTION_DIALOG_CONFIG[confirmAction]
        : null;

    return (
        <div className="mx-auto max-w-7xl">
            {/* Back Link */}
            <div className="mb-6">
                <Link
                    to="/admin/returns"
                    className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gray-500 transition-colors hover:text-black"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Returns &amp; Refunds
                </Link>
            </div>

            {error && !isLoading ? (
                <div className="rounded-sm border border-red-200 bg-red-50 p-10 text-center">
                    <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
                    <h2 className="mt-3 font-heading text-lg font-bold text-gray-900">
                        {notFound
                            ? "Return Request Not Found"
                            : "Failed to Load Return Request"}
                    </h2>
                    <p className="mt-1 text-sm text-red-700">{error}</p>

                    <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                        {!notFound && (
                            <button
                                type="button"
                                onClick={handleRetry}
                                className="inline-flex items-center gap-2 rounded-sm bg-black px-5 py-2.5 text-xs font-bold uppercase tracking-widest text-white hover:bg-gray-800"
                            >
                                <RefreshCw className="h-3.5 w-3.5" />
                                Retry
                            </button>
                        )}

                        <Link
                            to="/admin/returns"
                            className="inline-flex items-center rounded-sm border border-gray-300 bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-widest text-gray-700 hover:bg-gray-50"
                        >
                            Return to List
                        </Link>
                    </div>
                </div>
            ) : isLoading ? (
                <div className="flex items-center justify-center rounded-sm border border-gray-200 bg-white py-24 text-gray-500">
                    <Loader2 className="h-6 w-6 animate-spin" />
                </div>
            ) : (
                <>
                    {/* Refresh Failure Warning */}
                    {refreshWarning && (
                        <div className="mb-4 flex items-center justify-between gap-4 rounded-sm border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
                            <span>{refreshWarning}</span>
                            <button
                                type="button"
                                onClick={handleRetry}
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-900 hover:bg-amber-100"
                            >
                                <RefreshCw className="h-3 w-3" />
                                Reload
                            </button>
                        </div>
                    )}

                    {/* Completion Summary Banner */}
                    {activeCompletionResult && (
                        <div className="mb-6 rounded-sm border border-green-200 bg-green-50 p-5">
                            <div className="flex items-start gap-3">
                                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-700" />
                                <div className="min-w-0 flex-1">
                                    <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-green-900">
                                        {activeCompletionResult.message}
                                    </h2>

                                    <dl className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                                        <div className="rounded-sm border border-green-200 bg-white/80 p-3">
                                            <dt className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                                Completed Qty (This Request)
                                            </dt>
                                            <dd className="mt-1 text-sm font-bold text-gray-900">
                                                {
                                                    activeCompletionResult.completedQuantity
                                                }
                                            </dd>
                                        </div>

                                        <div className="rounded-sm border border-green-200 bg-white/80 p-3">
                                            <dt className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                                Refunded Amount
                                            </dt>
                                            <dd className="mt-1 text-sm font-bold text-gray-900">
                                                {activeCompletionResult.refundedAmount !==
                                                    null &&
                                                activeCompletionResult.refundedAmount !==
                                                    undefined
                                                    ? formatCurrency(
                                                          activeCompletionResult.refundedAmount
                                                      )
                                                    : "No wallet refund issued"}
                                            </dd>
                                        </div>

                                        {activeCompletionResult.walletTransactionId && (
                                            <div className="rounded-sm border border-green-200 bg-white/80 p-3">
                                                <dt className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                                    Wallet Transaction ID
                                                </dt>
                                                <dd className="mt-1 break-all font-mono text-xs font-semibold text-gray-900">
                                                    {
                                                        activeCompletionResult.walletTransactionId
                                                    }
                                                </dd>
                                            </div>
                                        )}
                                    </dl>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Header Card */}
                    <div className="rounded-sm border border-gray-200 bg-white p-6">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                            <div>
                                <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">
                                    Return Request for Order
                                </p>

                                <div className="mt-1 flex flex-wrap items-center gap-3">
                                    <h1 className="font-heading text-2xl font-bold tracking-tight text-gray-900 sm:text-xl">
                                        {returnRequest.order_number || "—"}
                                    </h1>

                                    {returnRequest.order_id && (
                                        <Link
                                            to={`/admin/orders/${returnRequest.order_id}`}
                                            className="inline-flex items-center gap-1 rounded-sm border border-gray-200 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-700 hover:border-black hover:text-black"
                                        >
                                            View Order
                                            <ExternalLink className="h-3 w-3" />
                                        </Link>
                                    )}
                                </div>

                                <p className="mt-1 font-mono text-xs text-gray-500">
                                    Return ID: {returnRequest.id}
                                </p>

                                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-500">
                                    <span>
                                        Requested:{" "}
                                        {formatDateTime(
                                            returnRequest.created_at
                                        )}
                                    </span>
                                    <span>
                                        Updated:{" "}
                                        {formatDateTime(
                                            returnRequest.updated_at
                                        )}
                                    </span>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-5">
                                <div className="flex flex-col gap-1">
                                    <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">
                                        Return Status
                                    </span>
                                    <span
                                        className={`inline-flex rounded-sm px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${returnStatusStyle}`}
                                    >
                                        {formatStatusLabel(
                                            returnRequest.status
                                        )}
                                    </span>
                                </div>

                                {summary && (
                                    <>
                                        <div className="flex flex-col gap-1">
                                            <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">
                                                Order Status
                                            </span>
                                            <span
                                                className={`inline-flex rounded-sm px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${orderStatusStyle}`}
                                            >
                                                {formatStatusLabel(
                                                    summary.order_status
                                                )}
                                            </span>
                                        </div>

                                        <div className="flex flex-col gap-1">
                                            <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">
                                                Payment Status
                                            </span>
                                            <span
                                                className={`inline-flex rounded-sm px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${paymentStatusStyle}`}
                                            >
                                                {formatStatusLabel(
                                                    summary.payment_status
                                                )}
                                            </span>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Main Content Grid */}
                    <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_360px]">
                        {/* Left Column: Return Reason & Returned Product */}
                        <div className="space-y-6">
                            {/* Return Request Details */}
                            <section className="rounded-sm border border-gray-200 bg-white">
                                <div className="border-b border-gray-200 px-6 py-4">
                                    <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                                        Return Reason &amp; Description
                                    </h2>
                                </div>

                                <div className="space-y-5 px-6 py-5">
                                    <div>
                                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                            Customer Reason
                                        </p>
                                        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-gray-800">
                                            {returnRequest.reason ||
                                                "No reason provided."}
                                        </p>
                                    </div>

                                    {returnRequest.image_url && (
                                        <div>
                                            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                                Attached Image
                                            </p>

                                            <div className="mt-2 flex flex-col items-start gap-3 sm:flex-row sm:items-end">
                                                <a
                                                    href={
                                                        returnRequest.image_url
                                                    }
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="block h-44 w-44 overflow-hidden rounded-sm border border-gray-200 bg-gray-50"
                                                >
                                                    <SmartImage
                                                        src={
                                                            returnRequest.image_url
                                                        }
                                                        alt="Customer return attachment"
                                                        className="h-full w-full object-contain p-2"
                                                    />
                                                </a>

                                                <a
                                                    href={
                                                        returnRequest.image_url
                                                    }
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-700 hover:text-black"
                                                >
                                                    Open Full Image
                                                    <ExternalLink className="h-3.5 w-3.5" />
                                                </a>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </section>

                            {/* Returned Product Details */}
                            <section className="rounded-sm border border-gray-200 bg-white">
                                <div className="border-b border-gray-200 px-6 py-4">
                                    <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                                        Returned Product
                                    </h2>
                                </div>

                                {!item ? (
                                    <p className="px-6 py-10 text-center text-sm text-gray-500">
                                        Order item details are unavailable.
                                    </p>
                                ) : (
                                    <div className="px-6 py-5">
                                        <div className="flex flex-col gap-4 sm:flex-row">
                                            <div className="h-24 w-24 shrink-0 rounded-sm border border-gray-200 bg-gray-50">
                                                <SmartImage
                                                    src={item.product_image_url}
                                                    alt={
                                                        item.product_name ||
                                                        "Product"
                                                    }
                                                    className="h-full w-full object-contain p-2"
                                                />
                                            </div>

                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    {item.brand_name && (
                                                        <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                                            {item.brand_name}
                                                        </span>
                                                    )}

                                                    {item.item_status && (
                                                        <span className="rounded-sm bg-gray-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gray-700">
                                                            {formatStatusLabel(
                                                                item.item_status
                                                            )}
                                                        </span>
                                                    )}
                                                </div>

                                                <h3 className="mt-1 text-sm font-bold text-gray-900">
                                                    {item.product_name || "—"}
                                                </h3>

                                                {item.product_model && (
                                                    <p className="mt-0.5 text-xs text-gray-500">
                                                        {item.product_model}
                                                    </p>
                                                )}

                                                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
                                                    <span>
                                                        SKU:{" "}
                                                        {item.variant_sku ||
                                                            "—"}
                                                    </span>
                                                    {item.size_uk !==
                                                        undefined &&
                                                        item.size_uk !==
                                                            null && (
                                                            <span>
                                                                Size: UK{" "}
                                                                {item.size_uk}
                                                            </span>
                                                        )}
                                                    {item.colour_name && (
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
                                                    )}
                                                </div>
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

                                        {/* Quantity Breakdown */}
                                        <dl className="mt-5 grid grid-cols-1 gap-3 border-t border-gray-100 pt-4 text-xs sm:grid-cols-3">
                                            <div className="rounded-sm border border-gray-200 bg-gray-50 p-3">
                                                <dt className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                                    Ordered Qty
                                                </dt>
                                                <dd className="mt-1 text-sm font-bold text-gray-900">
                                                    {item.quantity ?? "—"}
                                                </dd>
                                            </div>

                                            {showReturnableQuantity && (
                                                <div className="rounded-sm border border-blue-200 bg-blue-50/70 p-3">
                                                    <dt className="text-[10px] font-semibold uppercase tracking-wider text-blue-700">
                                                        Returnable Qty (This
                                                        Request)
                                                    </dt>
                                                    <dd className="mt-1 text-sm font-bold text-blue-900">
                                                        {returnableQuantity}
                                                    </dd>
                                                </div>
                                            )}

                                            {returnRequest.status ===
                                                "COMPLETED" && (
                                                <div className="rounded-sm border border-gray-200 bg-gray-50 p-3">
                                                    <dt className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                                        Cumulative Returned Qty
                                                        (Item Total)
                                                    </dt>
                                                    <dd className="mt-1 text-sm font-bold text-gray-900">
                                                        {cumulativeReturnedQty}
                                                    </dd>
                                                </div>
                                            )}

                                            {returnRequest.status !==
                                                "COMPLETED" &&
                                                cumulativeReturnedQty > 0 && (
                                                    <div className="rounded-sm border border-gray-200 bg-gray-50 p-3">
                                                        <dt className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                                            Cumulative Returned
                                                            Qty (Item Total)
                                                        </dt>
                                                        <dd className="mt-1 text-sm font-bold text-gray-900">
                                                            {
                                                                cumulativeReturnedQty
                                                            }
                                                        </dd>
                                                    </div>
                                                )}
                                        </dl>

                                        {returnRequest.status === "COMPLETED" &&
                                            !activeCompletionResult && (
                                                <p className="mt-3 text-xs text-gray-500">
                                                    Cumulative Returned Qty
                                                    reflects the total returned
                                                    units across all completed
                                                    requests for this order
                                                    item.
                                                </p>
                                            )}
                                    </div>
                                )}
                            </section>
                        </div>

                        {/* Right Column: Actions, Customer, Order Summary & Address */}
                        <div className="space-y-6">
                            {/* Actions Card */}
                            <section className="rounded-sm border border-gray-200 bg-white">
                                <div className="border-b border-gray-200 px-6 py-4">
                                    <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                                        Return Actions
                                    </h2>
                                </div>

                                <div className="space-y-4 px-6 py-4">
                                    {returnRequest.status === "REQUESTED" ? (
                                        <>
                                            <p className="text-xs leading-relaxed text-gray-600">
                                                Review the customer reason and
                                                attached image, then approve or
                                                reject this return request.
                                            </p>

                                            <div className="flex flex-col gap-2.5">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        openActionConfirmation(
                                                            "APPROVE"
                                                        )
                                                    }
                                                    disabled={Boolean(
                                                        submittingAction
                                                    )}
                                                    className="w-full rounded-sm bg-black px-5 py-3 text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
                                                >
                                                    {submittingAction ===
                                                    "APPROVE"
                                                        ? "Approving..."
                                                        : "Approve Return"}
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        openActionConfirmation(
                                                            "REJECT"
                                                        )
                                                    }
                                                    disabled={Boolean(
                                                        submittingAction
                                                    )}
                                                    className="w-full rounded-sm border border-red-300 bg-white px-5 py-3 text-xs font-bold uppercase tracking-widest text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                                                >
                                                    {submittingAction ===
                                                    "REJECT"
                                                        ? "Rejecting..."
                                                        : "Reject Return"}
                                                </button>
                                            </div>
                                        </>
                                    ) : returnRequest.status === "APPROVED" ? (
                                        <>
                                            <p className="text-xs leading-relaxed text-gray-600">
                                                Once the returned item is
                                                received, complete this request
                                                to restore stock and process any
                                                eligible wallet refund.
                                            </p>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    openActionConfirmation(
                                                        "COMPLETE"
                                                    )
                                                }
                                                disabled={Boolean(
                                                    submittingAction
                                                )}
                                                className="w-full rounded-sm bg-black px-5 py-3 text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                {submittingAction === "COMPLETE"
                                                    ? "Completing..."
                                                    : "Complete Return"}
                                            </button>
                                        </>
                                    ) : (
                                        <p className="text-sm text-gray-500">
                                            This return request is{" "}
                                            <span className="font-semibold text-gray-800">
                                                {formatStatusLabel(
                                                    returnRequest.status
                                                )}
                                            </span>{" "}
                                            and no further actions are
                                            available.
                                        </p>
                                    )}

                                    {actionError && (
                                        <p className="text-xs font-medium text-red-600">
                                            {actionError}
                                        </p>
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
                                            {customer?.name || "—"}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs text-gray-500">
                                            Email
                                        </p>
                                        <p className="mt-0.5 break-all text-gray-700">
                                            {customer?.email || "—"}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs text-gray-500">
                                            Phone
                                        </p>
                                        <p className="mt-0.5 text-gray-700">
                                            {customer?.phone || "—"}
                                        </p>
                                    </div>
                                </div>
                            </section>

                            {/* Order Summary */}
                            <section className="rounded-sm border border-gray-200 bg-white">
                                <div className="border-b border-gray-200 px-6 py-4">
                                    <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                                        Order Summary
                                    </h2>
                                </div>

                                {!summary ? (
                                    <p className="px-6 py-4 text-sm text-gray-500">
                                        Order summary unavailable.
                                    </p>
                                ) : (
                                    <div className="space-y-3 px-6 py-4 text-sm">
                                        <div className="flex justify-between gap-4">
                                            <span className="text-gray-500">
                                                Payment Method
                                            </span>
                                            <span className="font-semibold text-gray-900">
                                                {PAYMENT_METHOD_LABELS[
                                                    summary.payment_method
                                                ] || summary.payment_method}
                                            </span>
                                        </div>

                                        <div className="flex justify-between gap-4">
                                            <span className="text-gray-500">
                                                Subtotal
                                            </span>
                                            <span className="font-semibold text-gray-900">
                                                {formatCurrency(
                                                    summary.subtotal
                                                )}
                                            </span>
                                        </div>

                                        {summary.coupon_code && (
                                            <div className="flex items-center justify-between gap-4">
                                                <span className="text-gray-500">
                                                    Coupon
                                                </span>
                                                <span className="rounded-sm bg-gray-100 px-2 py-0.5 font-mono text-xs font-semibold text-gray-800">
                                                    {summary.coupon_code}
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
                                                    summary.discount_amount
                                                )}
                                            </span>
                                        </div>

                                        <div className="flex justify-between gap-4">
                                            <span className="text-gray-500">
                                                Shipping
                                            </span>
                                            <span className="font-semibold text-gray-900">
                                                {Number(
                                                    summary.shipping_charge
                                                ) === 0
                                                    ? "Free"
                                                    : formatCurrency(
                                                          summary.shipping_charge
                                                      )}
                                            </span>
                                        </div>

                                        <div className="border-t border-gray-200 pt-3">
                                            <div className="flex justify-between gap-4">
                                                <span className="font-bold text-gray-900">
                                                    Order Total
                                                </span>
                                                <span className="text-base font-bold text-gray-900">
                                                    {formatCurrency(
                                                        summary.total_amount
                                                    )}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </section>

                            {/* Shipping Address */}
                            <section className="rounded-sm border border-gray-200 bg-white">
                                <div className="border-b border-gray-200 px-6 py-4">
                                    <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                                        Shipping Address
                                    </h2>
                                </div>

                                <div className="px-6 py-4">
                                    {!shippingAddress ? (
                                        <p className="text-sm text-gray-500">
                                            No shipping address recorded.
                                        </p>
                                    ) : (
                                        <>
                                            <div className="flex items-center justify-between gap-2">
                                                <p className="text-sm font-bold text-gray-900">
                                                    {shippingAddress.full_name}
                                                </p>

                                                {shippingAddress.address_type && (
                                                    <span className="rounded-sm bg-gray-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gray-600">
                                                        {
                                                            shippingAddress.address_type
                                                        }
                                                    </span>
                                                )}
                                            </div>

                                            <div className="mt-2 space-y-1 text-sm leading-relaxed text-gray-600">
                                                {shippingAddress.phone && (
                                                    <p>
                                                        {shippingAddress.phone}
                                                    </p>
                                                )}
                                                <p>
                                                    {
                                                        shippingAddress.address_line_1
                                                    }
                                                </p>
                                                {shippingAddress.address_line_2 && (
                                                    <p>
                                                        {
                                                            shippingAddress.address_line_2
                                                        }
                                                    </p>
                                                )}
                                                {shippingAddress.landmark && (
                                                    <p>
                                                        {
                                                            shippingAddress.landmark
                                                        }
                                                    </p>
                                                )}
                                                <p>
                                                    {shippingAddress.city},{" "}
                                                    {shippingAddress.state} -{" "}
                                                    {
                                                        shippingAddress.postal_code
                                                    }
                                                </p>
                                                <p>{shippingAddress.country}</p>
                                            </div>
                                        </>
                                    )}
                                </div>
                            </section>
                        </div>
                    </div>
                </>
            )}

            {/* Action Confirmation Dialog */}
            <ConfirmDialog
                open={Boolean(activeDialog)}
                title={activeDialog?.title}
                message={getDialogMessage()}
                confirmLabel={activeDialog?.confirmLabel}
                danger={activeDialog?.danger}
                busy={Boolean(submittingAction)}
                onCancel={closeActionConfirmation}
                onConfirm={executeConfirmedAction}
            />
        </div>
    );
};

export default ReturnDetailsPage;

import { useEffect, useRef, useState } from "react";
import axios from "axios";
import {
    AlertCircle,
    Check,
    LoaderCircle,
    TicketPercent,
    X,
} from "lucide-react";

import checkoutService from "../../../services/checkoutService/checkoutService";
import { extractErrorMessage } from "../../../utils/errors";

const FOCUSABLE_SELECTOR = [
    "button:not([disabled])",
    "[href]",
    "input:not([disabled])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "[tabindex]:not([tabindex='-1'])",
].join(", ");

const formatNumber = (value) => {
    const numeric = Number(value);
    if (Number.isNaN(numeric)) return "0";

    return Number.isInteger(numeric)
        ? numeric.toLocaleString("en-IN")
        : numeric.toLocaleString("en-IN", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
          });
};

const formatCurrency = (value) => {
    const numeric = Number(value);
    if (Number.isNaN(numeric)) return "0.00";

    return numeric.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
};

const formatExpiryDate = (value) => {
    if (!value) return "";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const buildCouponDescription = (coupon) => {
    if (coupon.discount_type === "PERCENTAGE") {
        return `Get ${formatNumber(coupon.discount_value)}% off your order.`;
    }

    return `Get ₹${formatNumber(coupon.discount_value)} off your order.`;
};

const AvailableCouponsDialog = ({
    onClose,
    onSelectCoupon,
    appliedCoupon = null,
    applying = false,
}) => {
    const dialogRef = useRef(null);
    const closeButtonRef = useRef(null);
    const abortControllerRef = useRef(null);

    const [coupons, setCoupons] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [retryCount, setRetryCount] = useState(0);

    useEffect(() => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }

        const controller = new AbortController();
        abortControllerRef.current = controller;

        const loadCoupons = async () => {
            try {
                const data = await checkoutService.getAvailableCoupons({
                    signal: controller.signal,
                });

                if (
                    controller.signal.aborted ||
                    abortControllerRef.current !== controller
                ) {
                    return;
                }

                setCoupons(Array.isArray(data?.coupons) ? data.coupons : []);
            } catch (err) {
                if (
                    axios.isCancel(err) ||
                    err?.code === "ERR_CANCELED" ||
                    err?.name === "CanceledError" ||
                    controller.signal.aborted ||
                    abortControllerRef.current !== controller
                ) {
                    return;
                }

                setCoupons([]);
                setError(
                    extractErrorMessage(
                        err,
                        "Unable to load available coupons."
                    )
                );
            } finally {
                if (abortControllerRef.current === controller) {
                    abortControllerRef.current = null;
                    setLoading(false);
                }
            }
        };

        loadCoupons();

        return () => {
            controller.abort();
            if (abortControllerRef.current === controller) {
                abortControllerRef.current = null;
            }
        };
    }, [retryCount]);

    useEffect(() => {
        const previouslyFocused = document.activeElement;

        if (closeButtonRef.current) {
            closeButtonRef.current.focus();
        } else {
            dialogRef.current?.focus();
        }

        return () => {
            if (
                previouslyFocused &&
                typeof previouslyFocused.focus === "function" &&
                document.contains(previouslyFocused)
            ) {
                previouslyFocused.focus();
            }
        };
    }, []);

    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                if (!applying) {
                    event.preventDefault();
                    onClose();
                }
                return;
            }

            if (event.key !== "Tab" || !dialogRef.current) return;

            const focusableElements = Array.from(
                dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR)
            ).filter((element) => element.offsetParent !== null);

            if (focusableElements.length === 0) {
                event.preventDefault();
                dialogRef.current.focus();
                return;
            }

            const firstElement = focusableElements[0];
            const lastElement = focusableElements[focusableElements.length - 1];
            const activeElement = document.activeElement;
            const isInsideDialog = dialogRef.current.contains(activeElement);

            if (event.shiftKey) {
                if (!isInsideDialog || activeElement === firstElement) {
                    event.preventDefault();
                    lastElement.focus();
                }
            } else if (!isInsideDialog || activeElement === lastElement) {
                event.preventDefault();
                firstElement.focus();
            }
        };

        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [applying, onClose]);

    const normalizedAppliedCoupon = appliedCoupon
        ? String(appliedCoupon).trim().toUpperCase()
        : null;

    const handleOverlayClick = (event) => {
        if (event.target === event.currentTarget && !applying) {
            onClose();
        }
    };

    const handleRetry = () => {
        if (loading) return;
        setLoading(true);
        setError("");
        setRetryCount((prev) => prev + 1);
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
            onMouseDown={handleOverlayClick}
        >
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="available-coupons-dialog-title"
                tabIndex={-1}
                className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-sm border border-gray-200 bg-white outline-none"
            >
                {/* Header */}
                <div className="flex items-start justify-between gap-3 border-b border-gray-200 p-6">
                    <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-800">
                            <TicketPercent className="h-5 w-5" />
                        </div>

                        <div>
                            <h3
                                id="available-coupons-dialog-title"
                                className="font-heading text-lg font-bold uppercase tracking-wide text-gray-900"
                            >
                                Available Coupons
                            </h3>
                            <p className="mt-1 text-xs text-gray-500">
                                Select an eligible coupon to apply to your order.
                            </p>
                        </div>
                    </div>

                    <button
                        ref={closeButtonRef}
                        type="button"
                        onClick={() => {
                            if (!applying) onClose();
                        }}
                        disabled={applying}
                        aria-label="Close available coupons modal"
                        className="p-1 text-gray-400 transition-colors hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Body */}
                <div className="overflow-y-auto p-6">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-12 text-center">
                            <LoaderCircle className="h-6 w-6 animate-spin text-gray-500" />
                            <p className="mt-3 text-xs font-medium uppercase tracking-wider text-gray-500">
                                Loading available coupons...
                            </p>
                        </div>
                    ) : error ? (
                        <div className="border border-red-200 bg-red-50 p-4 text-sm text-red-600">
                            <div className="flex items-start gap-3">
                                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                                <div className="min-w-0 flex-1">
                                    <p className="text-xs font-medium leading-relaxed text-red-700">
                                        {error}
                                    </p>

                                    <button
                                        type="button"
                                        onClick={handleRetry}
                                        disabled={loading}
                                        className="mt-3 inline-block text-xs font-bold uppercase tracking-wider text-red-700 underline underline-offset-4 hover:text-red-900 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        Retry
                                    </button>
                                </div>
                            </div>
                        </div>
                    ) : coupons.length === 0 ? (
                        <div className="border border-dashed border-gray-300 px-6 py-10 text-center">
                            <TicketPercent className="mx-auto h-9 w-9 text-gray-400" />

                            <h4 className="mt-3 text-sm font-bold uppercase tracking-wider text-gray-900">
                                No Available Coupons
                            </h4>

                            <p className="mt-2 text-xs leading-relaxed text-gray-500">
                                There are no eligible coupons for your current cart.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {coupons.map((coupon) => {
                                const isApplied =
                                    normalizedAppliedCoupon ===
                                    String(coupon.code || "").trim().toUpperCase();
                                const expiryText = formatExpiryDate(coupon.expiry_date);
                                const minOrder = Number(coupon.minimum_order_amount);
                                const maxDiscount =
                                    coupon.discount_type === "PERCENTAGE" &&
                                    coupon.maximum_discount !== null
                                        ? Number(coupon.maximum_discount)
                                        : null;
                                const remainingUses = coupon.remaining_user_uses;

                                return (
                                    <div
                                        key={coupon.id}
                                        className={`border p-4 transition-colors ${
                                            isApplied
                                                ? "border-black bg-gray-50"
                                                : "border-gray-200 hover:border-gray-400"
                                        }`}
                                    >
                                        <div className="flex items-start justify-between gap-4">
                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="border border-dashed border-gray-400 bg-gray-50 px-2.5 py-1 text-xs font-bold uppercase tracking-widest text-gray-900">
                                                        {coupon.code}
                                                    </span>

                                                    <span className="text-xs font-semibold text-green-700">
                                                        Save ₹{formatCurrency(coupon.estimated_discount)}
                                                    </span>
                                                </div>

                                                <p className="mt-2.5 text-sm font-medium text-gray-900">
                                                    {buildCouponDescription(coupon)}
                                                </p>

                                                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-500">
                                                    {minOrder > 0 && (
                                                        <span>
                                                            Min. order ₹{formatCurrency(coupon.minimum_order_amount)}
                                                        </span>
                                                    )}

                                                    {maxDiscount !== null && maxDiscount > 0 && (
                                                        <span>
                                                            Max discount ₹{formatCurrency(coupon.maximum_discount)}
                                                        </span>
                                                    )}

                                                    {expiryText && (
                                                        <span>Expires {expiryText}</span>
                                                    )}

                                                    {remainingUses !== null &&
                                                        remainingUses !== undefined && (
                                                            <span>
                                                                {remainingUses}{" "}
                                                                {remainingUses === 1
                                                                    ? "use"
                                                                    : "uses"}{" "}
                                                                left
                                                            </span>
                                                        )}
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (!applying && !isApplied) {
                                                        onSelectCoupon(coupon.code);
                                                    }
                                                }}
                                                disabled={applying || isApplied}
                                                className={`shrink-0 px-4 py-2 text-[11px] font-bold uppercase tracking-widest transition-colors disabled:cursor-not-allowed ${
                                                    isApplied
                                                        ? "inline-flex items-center gap-1 border border-gray-300 bg-white text-gray-700"
                                                        : "bg-black text-white hover:bg-gray-800 disabled:bg-gray-400"
                                                }`}
                                            >
                                                {isApplied ? (
                                                    <>
                                                        <Check className="h-3.5 w-3.5" />
                                                        Applied
                                                    </>
                                                ) : (
                                                    "Apply"
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

const AvailableCouponsModal = ({
    isOpen,
    onClose,
    onSelectCoupon,
    appliedCoupon = null,
    applying = false,
}) => {
    if (!isOpen) return null;

    return (
        <AvailableCouponsDialog
            onClose={onClose}
            onSelectCoupon={onSelectCoupon}
            appliedCoupon={appliedCoupon}
            applying={applying}
        />
    );
};

export default AvailableCouponsModal;

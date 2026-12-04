import { useEffect, useState } from "react";
import { X } from "lucide-react";

import Button from "../../common/Button";

// Convert backend ISO datetime into local datetime-local input format
const formatDateTimeLocal = (value) => {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    const pad = (number) => String(number).padStart(2, "0");

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const CouponForm = ({
    open,
    coupon = null,
    busy = false,
    onClose,
    onSubmit,
}) => {
    const [code, setCode] = useState("");
    const [discountType, setDiscountType] = useState("PERCENTAGE");
    const [discountValue, setDiscountValue] = useState("");
    const [minimumOrderAmount, setMinimumOrderAmount] = useState("");
    const [maximumDiscount, setMaximumDiscount] = useState("");
    const [startDate, setStartDate] = useState("");
    const [expiryDate, setExpiryDate] = useState("");
    const [totalUsageLimit, setTotalUsageLimit] = useState("");
    const [perUserLimit, setPerUserLimit] = useState("");

    const isEditing = Boolean(coupon);

    // Populate form when opening or changing the selected coupon
    useEffect(() => {
        if (!open) return;

        setCode(coupon?.code || "");
        setDiscountType(coupon?.discount_type || "PERCENTAGE");
        setDiscountValue(coupon?.discount_value ?? "");
        setMinimumOrderAmount(coupon?.minimum_order_amount ?? "");
        setMaximumDiscount(coupon?.maximum_discount ?? "");
        setStartDate(formatDateTimeLocal(coupon?.start_date));
        setExpiryDate(formatDateTimeLocal(coupon?.expiry_date));
        setTotalUsageLimit(coupon?.total_usage_limit ?? "");
        setPerUserLimit(coupon?.per_user_limit ?? "");
    }, [open, coupon]);

    if (!open) return null;

    const handleDiscountTypeChange = (event) => {
        const value = event.target.value;

        setDiscountType(value);

        if (value === "FIXED") {
            setMaximumDiscount("");
        }
    };

    const handleSubmit = (event) => {
        event.preventDefault();

        const couponData = {
            code: code.trim().toUpperCase(),
            discount_type: discountType,
            discount_value: discountValue,
            minimum_order_amount: minimumOrderAmount,
            maximum_discount:
                discountType === "PERCENTAGE" && maximumDiscount
                    ? maximumDiscount
                    : null,
            start_date: new Date(startDate).toISOString(),
            expiry_date: new Date(expiryDate).toISOString(),
            total_usage_limit: totalUsageLimit
                ? Number(totalUsageLimit)
                : null,
            per_user_limit: perUserLimit
                ? Number(perUserLimit)
                : null,
        };

        onSubmit(couponData);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 px-4 py-8">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="coupon-form-title"
                className="my-auto w-full max-w-lg rounded-sm border border-gray-200 bg-white p-6"
            >
                {/* Heading */}
                <div className="mb-6 flex items-center justify-between">
                    <div>
                        <h2
                            id="coupon-form-title"
                            className="font-heading text-xl font-bold text-gray-900"
                        >
                            {isEditing ? "EDIT COUPON" : "ADD COUPON"}
                        </h2>

                        <p className="mt-1 text-xs text-gray-500">
                            {isEditing
                                ? "Update coupon information."
                                : "Create a new discount coupon."}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={busy}
                        aria-label="Close form"
                        className="rounded-sm p-2 text-gray-500 hover:bg-gray-100 disabled:opacity-50"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">

                    {/* Coupon code */}
                    <div>
                        <label
                            htmlFor="coupon-code"
                            className="mb-2 block text-xs font-bold uppercase tracking-widest text-gray-700"
                        >
                            Coupon Code *
                        </label>

                        <input
                            id="coupon-code"
                            type="text"
                            value={code}
                            onChange={(event) => setCode(event.target.value)}
                            placeholder="e.g. VECTIS10"
                            maxLength={50}
                            required
                            disabled={busy}
                            className="w-full rounded-sm border border-gray-300 px-3 py-2.5 text-sm uppercase outline-none focus:border-black disabled:bg-gray-100"
                        />
                    </div>

                    {/* Discount type and value */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="discount-type"
                                className="mb-2 block text-xs font-bold uppercase tracking-widest text-gray-700"
                            >
                                Discount Type *
                            </label>

                            <select
                                id="discount-type"
                                value={discountType}
                                onChange={handleDiscountTypeChange}
                                required
                                disabled={busy}
                                className="w-full rounded-sm border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-black disabled:bg-gray-100"
                            >
                                <option value="PERCENTAGE">Percentage</option>
                                <option value="FIXED">Fixed Amount</option>
                            </select>
                        </div>

                        <div>
                            <label
                                htmlFor="discount-value"
                                className="mb-2 block text-xs font-bold uppercase tracking-widest text-gray-700"
                            >
                                Discount Value *
                            </label>

                            <input
                                id="discount-value"
                                type="number"
                                value={discountValue}
                                onChange={(event) =>
                                    setDiscountValue(event.target.value)
                                }
                                placeholder={
                                    discountType === "PERCENTAGE" ? "10" : "100"
                                }
                                min="0.01"
                                step="0.01"
                                required
                                disabled={busy}
                                className="w-full rounded-sm border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-black disabled:bg-gray-100"
                            />
                        </div>
                    </div>

                    {/* Minimum order amount */}
                    <div>
                        <label
                            htmlFor="minimum-order"
                            className="mb-2 block text-xs font-bold uppercase tracking-widest text-gray-700"
                        >
                            Minimum Order Amount *
                        </label>

                        <input
                            id="minimum-order"
                            type="number"
                            value={minimumOrderAmount}
                            onChange={(event) =>
                                setMinimumOrderAmount(event.target.value)
                            }
                            placeholder="e.g. 500"
                            min="0"
                            step="0.01"
                            required
                            disabled={busy}
                            className="w-full rounded-sm border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-black disabled:bg-gray-100"
                        />
                    </div>

                    {/* Maximum discount - percentage only */}
                    {discountType === "PERCENTAGE" && (
                        <div>
                            <label
                                htmlFor="maximum-discount"
                                className="mb-2 block text-xs font-bold uppercase tracking-widest text-gray-700"
                            >
                                Maximum Discount
                            </label>

                            <input
                                id="maximum-discount"
                                type="number"
                                value={maximumDiscount}
                                onChange={(event) =>
                                    setMaximumDiscount(event.target.value)
                                }
                                placeholder="e.g. 200 (optional)"
                                min="0.01"
                                step="0.01"
                                disabled={busy}
                                className="w-full rounded-sm border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-black disabled:bg-gray-100"
                            />
                        </div>
                    )}

                    {/* Validity period */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="coupon-start-date"
                                className="mb-2 block text-xs font-bold uppercase tracking-widest text-gray-700"
                            >
                                Start Date *
                            </label>

                            <input
                                id="coupon-start-date"
                                type="datetime-local"
                                value={startDate}
                                onChange={(event) =>
                                    setStartDate(event.target.value)
                                }
                                required
                                disabled={busy}
                                className="w-full rounded-sm border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-black disabled:bg-gray-100"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="coupon-expiry-date"
                                className="mb-2 block text-xs font-bold uppercase tracking-widest text-gray-700"
                            >
                                Expiry Date *
                            </label>

                            <input
                                id="coupon-expiry-date"
                                type="datetime-local"
                                value={expiryDate}
                                onChange={(event) =>
                                    setExpiryDate(event.target.value)
                                }
                                required
                                disabled={busy}
                                className="w-full rounded-sm border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-black disabled:bg-gray-100"
                            />
                        </div>
                    </div>

                    {/* Usage limits */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="total-usage-limit"
                                className="mb-2 block text-xs font-bold uppercase tracking-widest text-gray-700"
                            >
                                Total Usage Limit
                            </label>

                            <input
                                id="total-usage-limit"
                                type="number"
                                value={totalUsageLimit}
                                onChange={(event) =>
                                    setTotalUsageLimit(event.target.value)
                                }
                                placeholder="Unlimited"
                                min="1"
                                step="1"
                                disabled={busy}
                                className="w-full rounded-sm border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-black disabled:bg-gray-100"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="per-user-limit"
                                className="mb-2 block text-xs font-bold uppercase tracking-widest text-gray-700"
                            >
                                Per User Limit
                            </label>

                            <input
                                id="per-user-limit"
                                type="number"
                                value={perUserLimit}
                                onChange={(event) =>
                                    setPerUserLimit(event.target.value)
                                }
                                placeholder="Unlimited"
                                min="1"
                                step="1"
                                disabled={busy}
                                className="w-full rounded-sm border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-black disabled:bg-gray-100"
                            />
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
                        <Button
                            variant="secondary"
                            onClick={onClose}
                            disabled={busy}
                        >
                            Cancel
                        </Button>

                        <Button
                            type="submit"
                            disabled={
                                busy ||
                                !code.trim() ||
                                !discountValue ||
                                !minimumOrderAmount ||
                                !startDate ||
                                !expiryDate
                            }
                        >
                            {busy
                                ? "Saving..."
                                : isEditing
                                    ? "Update Coupon"
                                    : "Create Coupon"}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default CouponForm;

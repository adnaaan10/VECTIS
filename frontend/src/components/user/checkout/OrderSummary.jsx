import { useState } from "react";
import { TicketPercent } from "lucide-react";

import AvailableCouponsModal from "./AvailableCouponsModal";

const OrderSummary = ({
    summary,
    loading,
    summaryError,
    couponCode,
    couponError,
    appliedCoupon,
    couponLoading,
    onApplyCoupon,
    onRemoveCoupon,
    onCouponCodeChange,
    onPlaceOrder,
    placingOrder,
    verifyingPayment,
    paymentInProgress ,
    orderError,
}) => {
    const [isCouponsModalOpen, setIsCouponsModalOpen] = useState(false);

    const handleSelectCoupon = async (selectedCode) => {
        await onApplyCoupon(selectedCode);
        setIsCouponsModalOpen(false);
    };

    if (loading) {
        return (
            <div className="border border-gray-200 p-6">
                <p className="text-sm text-gray-500">
                    Loading order summary...
                </p>
            </div>
        );
    }


    if (summaryError) {
        return (
            <div className="border border-red-200 p-6">
                <p className="text-sm text-red-600">{summaryError}</p>
            </div>
        );
    }


    if (!summary) {
        return (
            <div className="border border-gray-200 p-6">
                <p className="text-sm text-gray-500">
                    Select a delivery address to view your order summary.
                </p>
            </div>
        );
    }

    return (
        <div className="border border-gray-200 p-6">
            <h2 className="mb-6 text-sm font-bold uppercase tracking-widest">
                Order Summary
            </h2>

            <div className="space-y-4">
                {summary.items.map((item) => (
                    <div key={item.id} className="flex justify-between gap-4">
                        <div>
                            <p className="text-sm font-medium">
                                {item.product_name}
                            </p>
                            <p className="text-xs text-gray-500">
                                Size: {item.size} · Qty: {item.quantity}
                            </p>
                        </div>

                        <p className="text-sm font-medium">
                            ₹{Number(item.item_subtotal).toFixed(2)}
                        </p>
                    </div>
                ))}
            </div>

            <div className="my-6 border-t border-gray-200" />

            {/* Coupon Section */}
            <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider">
                        Apply Coupon
                    </h3>

                    <button
                        type="button"
                        onClick={() => setIsCouponsModalOpen(true)}
                        disabled={
                            couponLoading ||
                            placingOrder ||
                            paymentInProgress ||
                            verifyingPayment
                        }
                        className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-600 underline underline-offset-4 transition-colors hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <TicketPercent className="h-3.5 w-3.5" />
                        View Available Coupons
                    </button>
                </div>

                <div className="flex gap-2">
                    <input
                        type="text"
                        value={couponCode}
                        onChange={(e) => {
                            onCouponCodeChange(e.target.value);
                        }}
                        placeholder="Enter coupon code"
                        disabled={!!appliedCoupon || couponLoading}
                        className="min-w-0 flex-1 border border-gray-300 px-3 py-3 text-xs uppercase outline-none focus:border-black disabled:bg-gray-100"
                    />

                    {appliedCoupon ? (
                        <button
                            type="button"
                            onClick={onRemoveCoupon}
                            disabled={couponLoading}
                            className="bg-red-600 px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-gray-400"
                        >
                            {couponLoading ? "Removing..." : "Remove"}
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={onApplyCoupon}
                            disabled={couponLoading}
                            className="bg-black px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-400"
                        >
                            {couponLoading ? "Applying..." : "Apply"}
                        </button>
                    )}

                </div>

                {couponError && (
                    <p className="mt-3 text-xs font-medium text-red-600">
                        {couponError}
                    </p>
                )
                }

                {appliedCoupon && (
                    <p className="mt-3 text-xs font-medium text-green-600">
                        Coupon {appliedCoupon} applied successfully.
                    </p>
                    
                )}

            </div>

            <div className="my-6 border-t border-gray-200" />

            <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                    <span className="text-gray-500">Subtotal</span>
                    <span>₹{Number(summary.subtotal).toFixed(2)}</span>
                </div>

                <div className="flex justify-between">
                    <span className="text-gray-500">Discount</span>
                    <span className="text-green-600">
                        -₹{Number(summary.discount).toFixed(2)}
                    </span>
                </div>

                <div className="flex justify-between">
                    <span className="text-gray-500">Shipping</span>
                    <span>
                        {Number(summary.shipping_charge) === 0
                            ? "FREE"
                            : `₹${Number(summary.shipping_charge).toFixed(2)}`}
                    </span>
                </div>
            </div>

            <div className="my-6 border-t border-gray-200" />

            <div className="flex justify-between font-bold">
                <span>Total</span>
                <span>₹{Number(summary.total_amount).toFixed(2)}</span>
            </div>

            <div className="mt-6">
                {orderError && (
                    <p className="mb-3 text-sm text-red-600">
                        {orderError}
                    </p>
                )}

                <button
                    type="button"
                    onClick={onPlaceOrder}
                    disabled={placingOrder || paymentInProgress || verifyingPayment}
                    className="w-full bg-black px-5 py-4 text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-400"
                >
                    {verifyingPayment
                        ? "Verifying Payment..."
                        : paymentInProgress
                            ? "Payment in Progress..."
                            : placingOrder
                                ? "Placing Order..."
                                : "Place Order"}
                </button>
            </div>

            <AvailableCouponsModal
                isOpen={isCouponsModalOpen}
                onClose={() => {
                    if (!couponLoading) {
                        setIsCouponsModalOpen(false);
                    }
                }}
                onSelectCoupon={handleSelectCoupon}
                appliedCoupon={appliedCoupon}
                applying={couponLoading}
            />
        </div>
    );
};

export default OrderSummary;

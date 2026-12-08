
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, LoaderCircle, RefreshCw, AlertCircle, X, Ban } from "lucide-react";
import { toast } from "react-toastify";

import AccountLayout from "../../components/user/profile/AccountLayout";
import orderService from "../../services/orderService/orderService";
import SmartImage from "../../components/common/SmartImage";
import ConfirmDialog from "../../components/common/ConfirmDialog";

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

    const cancellableStatuses = ["PLACED", "CONFIRMED", "PROCESSING"];

    const canCancelOrder = cancellableStatuses.includes(order?.order_status);


    const fetchOrderDetails = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const data = await orderService.getOrderDetails(orderId);
            setOrder(data);
        } catch (err) {
            setOrder(null);
            setError(
                err.response?.data?.detail ||
                "Unable to load order details. Please try again."
            );
        } finally {
            setLoading(false);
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

            toast.success(
                cancellation.type === "ORDER"
                    ? "Order cancelled successfully."
                    : "Order item cancelled successfully."
            );

            closeCancellationDialog();
            await fetchOrderDetails();
        } catch (err) {
            const errorData = err.response?.data;

            const errorMessage =
                errorData?.detail ||
                errorData?.order ||
                errorData?.item ||
                "Unable to cancel. Please try again.";

            toast.error(errorMessage);
        } finally {
            setCancelling(false);
        }
    };

    useEffect(() => {
        fetchOrderDetails();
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
                            onClick={fetchOrderDetails}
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
                        
                        <div className="flex items-center justify-between border border-gray-200 p-5">
                            <div className="mt-6">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                Order Number
                            </p>

                            <h2 className="mt-1 text-lg font-bold text-gray-900">
                                {order.order_number}
                            </h2>

                            <p className="mt-2 text-xs text-gray-500">
                                Placed on {formatDate(order.created_at)}
                            </p>
                        </div>

                        {canCancelOrder && (
                                <button
                                    type="button"
                                    onClick={() => openCancellationDialog("ORDER")}
                                    className="mt-4 inline-flex items-center gap-2 border border-red-200 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-red-600 transition-colors hover:border-red-600 hover:bg-red-50"
                                >
                                    <Ban size={14} />
                                    Cancel Order
                                </button>
                            )}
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
                    </>
                )}
            </div>
        </AccountLayout>
    );
};

export default OrderDetailsPage;

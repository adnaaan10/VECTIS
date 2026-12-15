import { Eye } from "lucide-react";

import TableActionButton from "../../common/admin/TableActionButton";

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

const OrderTable = ({ rows = [], onViewOrder }) => {
    if (!rows.length) {
        return (
            <div className="rounded-sm border border-gray-200 bg-white py-16 text-center">
                <p className="text-sm font-semibold text-gray-700">
                    No orders found
                </p>

                <p className="mt-1 text-xs text-gray-500">
                    Try adjusting your search or filters.
                </p>
            </div>
        );
    }

    return (
        <div className="overflow-x-auto rounded-sm border border-gray-200 bg-white">
            <table className="w-full min-w-[1100px] text-left">
                <thead>
                    <tr className="border-b border-gray-200 bg-gray-50 text-[10px] uppercase tracking-widest text-gray-500">
                        <th className="px-5 py-3 font-bold">Order</th>
                        <th className="px-5 py-3 font-bold">Customer</th>
                        <th className="px-5 py-3 font-bold">Items</th>
                        <th className="px-5 py-3 font-bold">Total</th>
                        <th className="px-5 py-3 font-bold">Payment</th>
                        <th className="px-5 py-3 font-bold">Order Status</th>
                        <th className="px-5 py-3 text-right font-bold">
                            Action
                        </th>
                    </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                    {rows.map((order) => {
                        const orderStatusStyle =
                            ORDER_STATUS_STYLES[order.order_status] ||
                            "bg-gray-100 text-gray-700";

                        const paymentStatusStyle =
                            PAYMENT_STATUS_STYLES[order.payment_status] ||
                            "bg-gray-100 text-gray-700";

                        return (
                            <tr
                                key={order.id}
                                className="transition-colors hover:bg-gray-50"
                            >
                                {/* Order number and timestamp */}
                                <td className="px-5 py-4">
                                    <p className="text-sm font-bold text-gray-900">
                                        {order.order_number}
                                    </p>

                                    <p className="mt-1 text-xs text-gray-500">
                                        {formatDateTime(order.created_at)}
                                    </p>
                                </td>

                                {/* Customer details */}
                                <td className="px-5 py-4">
                                    <p className="text-sm font-semibold text-gray-900">
                                        {order.customer_name || "—"}
                                    </p>

                                    <p className="mt-0.5 text-xs text-gray-600">
                                        {order.customer_email || "—"}
                                    </p>

                                    {order.customer_phone && (
                                        <p className="mt-0.5 text-xs text-gray-500">
                                            {order.customer_phone}
                                        </p>
                                    )}
                                </td>

                                {/* Item count */}
                                <td className="px-5 py-4 text-sm text-gray-700">
                                    {order.items_count}{" "}
                                    {order.items_count === 1 ? "item" : "items"}
                                </td>

                                {/* Total amount */}
                                <td className="px-5 py-4">
                                    <p className="text-sm font-semibold text-gray-900">
                                        {formatCurrency(order.total_amount)}
                                    </p>

                                    {Number(order.discount_amount) > 0 && (
                                        <p className="mt-0.5 text-[11px] text-green-600">
                                            Discount: -
                                            {formatCurrency(
                                                order.discount_amount
                                            )}
                                        </p>
                                    )}
                                </td>

                                {/* Payment method and status */}
                                <td className="px-5 py-4">
                                    <p className="text-xs font-medium text-gray-800">
                                        {PAYMENT_METHOD_LABELS[
                                            order.payment_method
                                        ] || order.payment_method}
                                    </p>

                                    <span
                                        className={`mt-1.5 inline-flex rounded-sm px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${paymentStatusStyle}`}
                                    >
                                        {formatStatusLabel(
                                            order.payment_status
                                        )}
                                    </span>
                                </td>

                                {/* Order status */}
                                <td className="px-5 py-4">
                                    <span
                                        className={`inline-flex rounded-sm px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${orderStatusStyle}`}
                                    >
                                        {formatStatusLabel(order.order_status)}
                                    </span>
                                </td>

                                {/* Actions */}
                                <td className="px-5 py-4">
                                    <div className="flex items-center justify-end">
                                        <TableActionButton
                                            icon={Eye}
                                            onClick={() => onViewOrder(order)}
                                        >
                                            View Details
                                        </TableActionButton>
                                    </div>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
};

export default OrderTable;

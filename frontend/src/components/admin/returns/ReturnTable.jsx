import { Eye, Image as ImageIcon } from "lucide-react";

import SmartImage from "../../common/SmartImage";
import TableActionButton from "../../common/admin/TableActionButton";

const RETURN_STATUS_STYLES = {
    REQUESTED: "bg-yellow-50 text-yellow-700",
    APPROVED: "bg-blue-50 text-blue-700",
    REJECTED: "bg-red-50 text-red-700",
    COMPLETED: "bg-green-50 text-green-700",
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

const ReturnTable = ({ rows = [], onViewReturn }) => {
    if (!rows.length) {
        return (
            <div className="rounded-sm border border-gray-200 bg-white py-16 text-center">
                <p className="text-sm font-semibold text-gray-700">
                    No return requests found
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
                        <th className="px-5 py-3 font-bold">Product</th>
                        <th className="px-5 py-3 font-bold">Reason</th>
                        <th className="px-5 py-3 font-bold">Status</th>
                        <th className="px-5 py-3 text-right font-bold">
                            Action
                        </th>
                    </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                    {rows.map((returnRequest) => {
                        const customer = returnRequest.customer;
                        const item = returnRequest.order_item;
                        const statusStyle =
                            RETURN_STATUS_STYLES[returnRequest.status] ||
                            "bg-gray-100 text-gray-700";

                        return (
                            <tr
                                key={returnRequest.id}
                                className="transition-colors hover:bg-gray-50"
                            >
                                {/* Order number and request timestamp */}
                                <td className="px-5 py-4">
                                    <p className="text-sm font-bold text-gray-900">
                                        {returnRequest.order_number || "—"}
                                    </p>

                                    <p className="mt-1 text-xs text-gray-500">
                                        {formatDateTime(
                                            returnRequest.created_at
                                        )}
                                    </p>
                                </td>

                                {/* Customer details */}
                                <td className="px-5 py-4">
                                    <p className="text-sm font-semibold text-gray-900">
                                        {customer?.name || "—"}
                                    </p>

                                    <p className="mt-0.5 text-xs text-gray-600">
                                        {customer?.email || "—"}
                                    </p>

                                    {customer?.phone && (
                                        <p className="mt-0.5 text-xs text-gray-500">
                                            {customer.phone}
                                        </p>
                                    )}
                                </td>

                                {/* Product & ordered item snapshot */}
                                <td className="px-5 py-4">
                                    <div className="flex items-start gap-3">
                                        <div className="h-12 w-12 shrink-0 rounded-sm border border-gray-200 bg-gray-50">
                                            <SmartImage
                                                src={item?.product_image_url}
                                                alt={
                                                    item?.product_name ||
                                                    "Product"
                                                }
                                                className="h-full w-full object-contain p-1"
                                            />
                                        </div>

                                        <div className="min-w-0">
                                            {item?.brand_name && (
                                                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                                    {item.brand_name}
                                                </p>
                                            )}

                                            <p className="truncate text-sm font-semibold text-gray-900">
                                                {item?.product_name || "—"}
                                            </p>

                                            <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-gray-500">
                                                {item?.colour_name && (
                                                    <span>
                                                        {item.colour_name}
                                                    </span>
                                                )}
                                                {item?.size_uk !== undefined &&
                                                    item?.size_uk !== null && (
                                                        <span>
                                                            UK {item.size_uk}
                                                        </span>
                                                    )}
                                                <span>
                                                    Ordered Qty:{" "}
                                                    {item?.quantity ?? "—"}
                                                </span>
                                            </div>

                                            {item?.total_price !==
                                                undefined && (
                                                <p className="mt-0.5 text-xs font-semibold text-gray-800">
                                                    {formatCurrency(
                                                        item.total_price
                                                    )}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </td>

                                {/* Customer return reason */}
                                <td className="max-w-xs px-5 py-4">
                                    <p className="line-clamp-2 text-xs text-gray-700">
                                        {returnRequest.reason || "—"}
                                    </p>

                                    {returnRequest.image_url && (
                                        <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                            <ImageIcon className="h-3 w-3" />
                                            Image attached
                                        </span>
                                    )}
                                </td>

                                {/* Return status */}
                                <td className="px-5 py-4">
                                    <span
                                        className={`inline-flex rounded-sm px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${statusStyle}`}
                                    >
                                        {formatStatusLabel(
                                            returnRequest.status
                                        )}
                                    </span>
                                </td>

                                {/* Actions */}
                                <td className="px-5 py-4">
                                    <div className="flex items-center justify-end">
                                        <TableActionButton
                                            icon={Eye}
                                            onClick={() =>
                                                onViewReturn(returnRequest)
                                            }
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

export default ReturnTable;

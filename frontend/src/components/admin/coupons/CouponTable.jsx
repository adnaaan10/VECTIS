
import {
    Pencil,
    Ban,
    CheckCircle2,
    Trash2,
    TicketPercent,
} from "lucide-react";

import StatusBadge from "../../common/admin/StatusBadge";
import TableActionButton from "../../common/admin/TableActionButton";

const formatDate = (value) => {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const formatCurrency = (value) => {
    return `₹${Number(value).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
};

const CouponTable = ({
    rows = [],
    busyId,
    onEdit,
    onToggleStatus,
    onDelete,
    isDeleted = false,
}) => {
    if (!rows.length) {
        return (
            <div className="rounded-sm border border-gray-200 bg-white py-16 text-center">
                <p className="text-sm font-semibold text-gray-700">
                    No coupons found
                </p>

                <p className="mt-1 text-xs text-gray-500">
                    Try adjusting your search or create a new coupon.
                </p>
            </div>
        );
    }

    return (
        <div className="overflow-x-auto rounded-sm border border-gray-200 bg-white">
            <table className="w-full min-w-[1100px] text-left">

                {/* Table heading */}
                <thead>
                    <tr className="border-b border-gray-200 bg-gray-50 text-[10px] uppercase tracking-widest text-gray-500">
                        <th className="px-5 py-3 font-bold">
                            Coupon
                        </th>

                        <th className="px-5 py-3 font-bold">
                            Discount
                        </th>

                        <th className="px-5 py-3 font-bold">
                            Minimum Order
                        </th>

                        <th className="px-5 py-3 font-bold">
                            Validity
                        </th>

                        <th className="px-5 py-3 font-bold">
                            Usage Limit
                        </th>

                        <th className="px-5 py-3 font-bold">
                            Status
                        </th>

                        <th className="px-5 py-3 text-right font-bold">
                            Actions
                        </th>
                    </tr>
                </thead>

                {/* Coupon records */}
                <tbody className="divide-y divide-gray-100">
                    {rows.map((coupon) => {
                        const busy = busyId === coupon.id;

                        const usageLimit = coupon.total_usage_limit
                            ? coupon.total_usage_limit
                            : "Unlimited";

                        const discount =
                            coupon.discount_type === "PERCENTAGE"
                                ? `${Number(coupon.discount_value)}%`
                                : formatCurrency(coupon.discount_value);

                        const expired = new Date(coupon.expiry_date) < new Date();
                        return (
                            <tr
                                key={coupon.id}
                                className="transition-colors hover:bg-gray-50"
                            >
                                {/* Coupon code */}
                                <td className="px-5 py-4">
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-gray-200 bg-gray-50">
                                            <TicketPercent className="h-5 w-5 text-gray-500" />
                                        </div>

                                        <div>
                                            <p className="text-sm font-bold text-gray-900">
                                                {coupon.code}
                                            </p>

                                            <p className="mt-1 text-[11px] text-gray-500">
                                                Per user: {coupon.per_user_limit || "Unlimited"}
                                            </p>
                                        </div>
                                    </div>
                                </td>

                                {/* Discount */}
                                <td className="px-5 py-4">
                                    <p className="text-sm font-semibold text-gray-900">
                                        {discount}
                                    </p>

                                    {coupon.discount_type === "PERCENTAGE" &&
                                        coupon.maximum_discount && (
                                            <p className="mt-1 text-[11px] text-gray-500">
                                                Max: {formatCurrency(coupon.maximum_discount)}
                                            </p>
                                        )}
                                </td>

                                {/* Minimum order */}
                                <td className="px-5 py-4 text-sm text-gray-700">
                                    {formatCurrency(coupon.minimum_order_amount)}
                                </td>

                                {/* Validity */}
                                <td className="px-5 py-4">
                                    <p className="text-xs font-medium text-gray-800">
                                        {formatDate(coupon.start_date)}
                                    </p>

                                    <p className="mt-1 text-xs text-gray-500">
                                        to {formatDate(coupon.expiry_date)}
                                    </p>
                                </td>

                                {/* Usage limit */}
                                <td className="px-5 py-4 text-sm text-gray-700">
                                    {usageLimit}
                                </td>

                                {/* Status */}
                                <td className="px-5 py-4">
                                    {isDeleted ? (
                                        <StatusBadge active={false} />
                                    ) : expired ? (
                                        <span className="inline-flex rounded-sm bg-orange-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-orange-700">
                                            Expired
                                        </span>
                                    ) : (
                                        <StatusBadge active={coupon.is_active} />
                                    )}
                                </td>

                                {/* Actions */}
                                <td className="px-5 py-4">
                                    {!isDeleted && (
                                        <div className="flex items-center justify-end gap-2">

                                            {/* Edit */}
                                            <TableActionButton
                                                icon={Pencil}
                                                onClick={() => onEdit(coupon)}
                                                disabled={busy}
                                            >
                                                Edit
                                            </TableActionButton>

                                            {/* Activate / Deactivate */}
                                            <TableActionButton
                                                icon={coupon.is_active ? Ban : CheckCircle2}
                                                variant={coupon.is_active ? "danger" : "primary"}
                                                onClick={() => onToggleStatus(coupon)}
                                                disabled={busy}
                                                loading={busy}
                                            >
                                                {coupon.is_active ? "Deactivate" : "Activate"}
                                            </TableActionButton>

                                            {/* Delete */}
                                            <TableActionButton
                                                icon={Trash2}
                                                variant="danger"
                                                onClick={() => onDelete(coupon)}
                                                disabled={busy}
                                            >
                                                Delete
                                            </TableActionButton>
                                        </div>
                                    )}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
};

export default CouponTable;

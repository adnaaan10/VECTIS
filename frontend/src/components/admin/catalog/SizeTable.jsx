
import { Pencil, Ban, CheckCircle2 } from "lucide-react";

import StatusBadge from "../../common/admin/StatusBadge";
import TableActionButton from "../../common/admin/TableActionButton";

const SizeTable = ({
    rows = [],
    busyId,
    onEdit,
    onToggleStatus,
}) => {
    if (!rows.length) {
        return (
            <div className="rounded-sm border border-gray-200 bg-white py-16 text-center">
                <p className="text-sm font-semibold text-gray-700">
                    No sizes found
                </p>

                <p className="mt-1 text-xs text-gray-500">
                    Try adjusting your search or add a new size.
                </p>
            </div>
        );
    }

    return (
        <div className="overflow-x-auto rounded-sm border border-gray-200 bg-white">
            <table className="w-full min-w-[600px] text-left">

                {/* Table heading */}
                <thead>
                    <tr className="border-b border-gray-200 bg-gray-50 text-[10px] uppercase tracking-widest text-gray-500">
                        <th className="px-5 py-3 font-bold">
                            UK Shoe Size
                        </th>

                        <th className="px-5 py-3 font-bold">
                            Status
                        </th>

                        <th className="px-5 py-3 text-right font-bold">
                            Actions
                        </th>
                    </tr>
                </thead>

                {/* Size records */}
                <tbody className="divide-y divide-gray-100">
                    {rows.map((size) => {
                        const busy = busyId === size.id;

                        return (
                            <tr
                                key={size.id}
                                className="transition-colors hover:bg-gray-50"
                            >
                                {/* UK shoe size */}
                                <td className="px-5 py-4">
                                    <span className="text-sm font-semibold text-gray-900">
                                        UK {size.size_uk}
                                    </span>
                                </td>

                                {/* Status */}
                                <td className="px-5 py-4">
                                    <StatusBadge active={size.is_active} />
                                </td>

                                {/* Actions */}
                                <td className="px-5 py-4">
                                    <div className="flex items-center justify-end gap-2">

                                        {/* Edit */}
                                        <TableActionButton
                                            icon={Pencil}
                                            onClick={() => onEdit(size)}
                                            disabled={busy}
                                        >
                                            Edit
                                        </TableActionButton>

                                        {/* Activate / Deactivate */}
                                        <TableActionButton
                                            icon={size.is_active ? Ban : CheckCircle2}
                                            variant={size.is_active ? "danger" : "primary"}
                                            onClick={() => onToggleStatus(size)}
                                            disabled={busy}
                                            loading={busy}
                                        >
                                            {size.is_active ? "Deactivate" : "Activate"}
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

export default SizeTable;

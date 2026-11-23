import { Pencil, Ban, CheckCircle2, ImageIcon } from "lucide-react";
import StatusBadge from "../../common/admin/StatusBadge";
import TableActionButton from "../../common/admin/TableActionButton";

const BrandTable = ({
    rows = [],
    busyId,
    onEdit,
    onToggleStatus,
}) => {
    if (!rows.length) {
        return (
            <div className="rounded-sm border border-gray-200 bg-white py-16 text-center">
                <p className="text-sm font-semibold text-gray-700">
                    No brands found
                </p>

                <p className="mt-1 text-xs text-gray-500">
                    Try adjusting your search or add a new brand.
                </p>
            </div>
        );
    }

    return (
        <div className="overflow-x-auto rounded-sm border border-gray-200 bg-white">
            <table className="w-full min-w-[750px] text-left">

                {/* Table heading */}
                <thead>
                    <tr className="border-b border-gray-200 bg-gray-50 text-[10px] uppercase tracking-widest text-gray-500">
                        <th className="px-5 py-3 font-bold">
                            Brand
                        </th>

                        <th className="px-5 py-3 font-bold">
                            Description
                        </th>

                        <th className="px-5 py-3 font-bold">
                            Status
                        </th>

                        <th className="px-5 py-3 text-right font-bold">
                            Actions
                        </th>
                    </tr>
                </thead>

                {/* Brand records */}
                <tbody className="divide-y divide-gray-100">
                    {rows.map((brand) => {
                        const busy = busyId === brand.id;

                        return (
                            <tr
                                key={brand.id}
                                className="transition-colors hover:bg-gray-50"
                            >
                                {/* Brand logo and name */}
                                <td className="px-5 py-4">
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-gray-200 bg-gray-50">
                                            {brand.logo_url ? (
                                                <img
                                                    src={brand.logo_url}
                                                    alt={`${brand.name} logo`}
                                                    className="h-full w-full object-contain p-1"
                                                />
                                            ) : (
                                                <ImageIcon className="h-5 w-5 text-gray-400" />
                                            )}
                                        </div>

                                        <span className="text-sm font-semibold text-gray-900">
                                            {brand.name}
                                        </span>
                                    </div>
                                </td>

                                {/* Description */}
                                <td className="max-w-xs px-5 py-4 text-sm text-gray-600">
                                    <p className="line-clamp-2">
                                        {brand.description || "—"}
                                    </p>
                                </td>

                                {/* Status */}
                                <td className="px-5 py-4">
                                    <StatusBadge active={brand.is_active} />
                                </td>

                                {/* Actions */}
                                <td className="px-5 py-4">
                                    <div className="flex items-center justify-end gap-2">

                                        {/* Edit */}

                                        <TableActionButton
                                            icon={Pencil}
                                            onClick={() => onEdit(brand)}
                                            disabled={busy}
                                        >
                                            Edit
                                        </TableActionButton>
                                        

                                        {/* Activate / Deactivate */}
                                        <TableActionButton
                                            icon={brand.is_active ? Ban : CheckCircle2}
                                            variant={brand.is_active ? "danger" : "primary"}
                                            onClick={() => onToggleStatus(brand)}
                                            disabled={busy}
                                            loading={busy}
                                        >
                                            {brand.is_active ? "Deactivate" : "Activate"}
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

export default BrandTable;

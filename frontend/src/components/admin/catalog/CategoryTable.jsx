
import {
    Pencil,
    Ban,
    CheckCircle2,
    ImageIcon,
} from "lucide-react";

import StatusBadge from "../../common/admin/StatusBadge";
import TableActionButton from "../../common/admin/TableActionButton";

const CategoryTable = ({
    rows = [],
    busyId,
    onEdit,
    onToggleStatus,
}) => {
    if (!rows.length) {
        return (
            <div className="rounded-sm border border-gray-200 bg-white py-16 text-center">
                <p className="text-sm font-semibold text-gray-700">
                    No categories found
                </p>

                <p className="mt-1 text-xs text-gray-500">
                    Try adjusting your search or add a new category.
                </p>
            </div>
        );
    }

    return (
        <div className="overflow-x-auto rounded-sm border border-gray-200 bg-white">
            <table className="w-full min-w-[850px] text-left">

                {/* Table heading */}
                <thead>
                    <tr className="border-b border-gray-200 bg-gray-50 text-[10px] uppercase tracking-widest text-gray-500">
                        <th className="px-5 py-3 font-bold">
                            Category
                        </th>

                        <th className="px-5 py-3 font-bold">
                            Code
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

                {/* Category records */}
                <tbody className="divide-y divide-gray-100">
                    {rows.map((category) => {
                        const busy = busyId === category.id;

                        return (
                            <tr
                                key={category.id}
                                className="transition-colors hover:bg-gray-50"
                            >
                                {/* Category image and name */}
                                <td className="px-5 py-4">
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-gray-200 bg-gray-50">
                                            {category.image_url ? (
                                                <img
                                                    src={category.image_url}
                                                    alt={`${category.name} category`}
                                                    className="h-full w-full object-contain p-1"
                                                />
                                            ) : (
                                                <ImageIcon className="h-5 w-5 text-gray-400" />
                                            )}
                                        </div>

                                        <span className="text-sm font-semibold text-gray-900">
                                            {category.name}
                                        </span>
                                    </div>
                                </td>

                                {/* Category code */}
                                <td className="px-5 py-4">
                                    <span className="rounded-sm bg-gray-100 px-2.5 py-1 text-xs font-bold tracking-wider text-gray-700">
                                        {category.code}
                                    </span>
                                </td>

                                {/* Description */}
                                <td className="max-w-xs px-5 py-4 text-sm text-gray-600">
                                    <p className="line-clamp-2">
                                        {category.description || "—"}
                                    </p>
                                </td>

                                {/* Status */}
                                <td className="px-5 py-4">
                                    <StatusBadge active={category.is_active} />
                                </td>

                                {/* Actions */}
                                <td className="px-5 py-4">
                                    <div className="flex items-center justify-end gap-2">

                                        {/* Edit */}

                                        <TableActionButton
                                            icon={Pencil}
                                            onClick={() => onEdit(category)}
                                            disabled={busy}
                                        >
                                            Edit
                                        </TableActionButton>

                                        {/* Activate / Deactivate */}

                                        <TableActionButton
                                            icon={category.is_active ? Ban : CheckCircle2}
                                            variant={category.is_active ? "danger" : "primary"}
                                            onClick={() => onToggleStatus(category)}
                                            disabled={busy}
                                            loading={busy}
                                        >
                                            {category.is_active ? "Deactivate" : "Activate"}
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

export default CategoryTable;


import { Save, Power } from "lucide-react";
import StatusBadge from "../../common/admin/StatusBadge";

const ProductVariantTable = ({
    variants = [],
    sizes = [],
    variantEdits = {},
    loadingVariants,
    handleVariantEdit,
    handleSaveVariant,
    handleVariantStatus,
}) => {
    if (loadingVariants) {
        return (
            <div className="rounded-sm border border-gray-200 bg-white px-6 py-16 text-center">
                <p className="text-sm text-gray-500">
                    Loading variants...
                </p>
            </div>
        );
    }

    if (variants.length === 0) {
        return (
            <div className="rounded-sm border border-gray-200 bg-white px-6 py-16 text-center">
                <h3 className="text-base font-semibold text-gray-800">
                    No variants found
                </h3>
                <p className="mt-2 text-sm text-gray-500">
                    Select sizes above to create variants for this colour.
                </p>
            </div>
        );
    }

    return (
        <div className="overflow-x-auto rounded-sm border border-gray-200 bg-white">
            <table className="w-full min-w-[950px] border-collapse text-left">
                <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                        {[
                            "Size",
                            "SKU",
                            "Stock",
                            "Reserved",
                            "Available",
                            "Price Override",
                            "Status",
                            "Actions",
                        ].map((heading) => (
                            <th
                                key={heading}
                                className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-gray-500"
                            >
                                {heading}
                            </th>
                        ))}
                    </tr>
                </thead>

                <tbody>
                    {variants.map((variant) => {
                        const size = sizes.find(
                            (item) => item.id === variant.size
                        );

                        const edits = variantEdits[variant.id] || {};

                        const hasChanges =
                            Object.keys(edits).length > 0;

                        return (
                            <tr
                                key={variant.id}
                                className="border-b border-gray-100 last:border-b-0 hover:bg-gray-50"
                            >
                                <td className="px-5 py-4 text-sm font-semibold text-gray-900">
                                    UK {size?.size_uk ?? "—"}
                                </td>

                                <td className="px-5 py-4 text-sm text-gray-500">
                                    {variant.sku}
                                </td>

                                <td className="px-5 py-4">
                                    <input
                                        type="number"
                                        min={variant.reserved_quantity}
                                        value={
                                            edits.stock_quantity ??
                                            variant.stock_quantity
                                        }
                                        onChange={(e) =>
                                            handleVariantEdit(
                                                variant.id,
                                                "stock_quantity",
                                                e.target.value === ""
                                                    ? ""
                                                    : Number(e.target.value)
                                            )
                                        }
                                        className="w-20 rounded-sm border border-gray-300 px-2 py-2 text-sm focus:border-gray-900 focus:outline-none"
                                    />
                                </td>

                                <td className="px-5 py-4 text-sm text-gray-500">
                                    {variant.reserved_quantity}
                                </td>

                                <td className="px-5 py-4 text-sm font-semibold text-gray-900">
                                    {variant.available_stock}
                                </td>

                                <td className="px-5 py-4">
                                    <input
                                        type="number"
                                        min="0.01"
                                        step="0.01"
                                        placeholder="Default"
                                        value={
                                            edits.price_override ??
                                            variant.price_override ??
                                            ""
                                        }
                                        onChange={(e) =>
                                            handleVariantEdit(
                                                variant.id,
                                                "price_override",
                                                e.target.value
                                            )
                                        }
                                        className="w-28 rounded-sm border border-gray-300 px-2 py-2 text-sm focus:border-gray-900 focus:outline-none"
                                    />
                                </td>

                                <td className="px-5 py-4">
                                    <StatusBadge active={variant.status === "ACTIVE"} />
                                </td>

                                <td className="px-5 py-4">
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleSaveVariant(variant)
                                            }
                                            disabled={!hasChanges}
                                            title="Save changes"
                                            className="rounded-sm border border-gray-300 p-2 text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
                                        >
                                            <Save className="h-4 w-4" />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleVariantStatus(variant)
                                            }
                                            title={
                                                variant.status === "ACTIVE"
                                                    ? "Deactivate variant"
                                                    : "Activate variant"
                                            }
                                            className="rounded-sm border border-gray-300 p-2 text-gray-700 transition hover:bg-gray-100"
                                        >
                                            <Power className="h-4 w-4" />
                                        </button>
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

export default ProductVariantTable;

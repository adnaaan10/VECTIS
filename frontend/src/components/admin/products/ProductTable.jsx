
import { Pencil, Trash2, Settings } from "lucide-react";

const formatPrice = (price) => {
    if (price === null || price === undefined) return "—";

    return `₹${Number(price).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
};

const statusStyles = {
    ACTIVE: "bg-green-100 text-green-700",
    DRAFT: "bg-amber-100 text-amber-700",
    INACTIVE: "bg-gray-100 text-gray-600",
};

const ProductTable = ({
    rows = [],
    onEdit,
    onDelete,
    onManage,
}) => {
    if (rows.length === 0) {
        return (
            <div className="rounded-sm border border-gray-200 bg-white px-6 py-16 text-center">
                <h3 className="text-base font-semibold text-gray-800">
                    No products found
                </h3>
                <p className="mt-2 text-sm text-gray-500">
                    Add a product or try a different search.
                </p>
            </div>
        );
    }

    return (
        <div className="overflow-x-auto rounded-sm border border-gray-200 bg-white">
            <table className="w-full min-w-[750px] border-collapse text-left">
                <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                        <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-gray-500">
                            Product
                        </th>
                        <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-gray-500">
                            Regular Price
                        </th>
                        <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-gray-500">
                            Selling Price
                        </th>
                        <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-gray-500">
                            Status
                        </th>
                        <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-gray-500 text-center">
                            Actions
                        </th>
                    </tr>
                </thead>

                <tbody>
                    {rows.map((product) => (
                        <tr
                            key={product.id}
                            className="border-b border-gray-100 last:border-b-0 hover:bg-gray-50"
                        >
                            {/* Product information */}
                            <td className="px-5 py-4">
                                <div className="flex items-center gap-3">
                                    {/* Product image */}
                                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-gray-200 bg-gray-50">
                                        {product.primary_image_url ? (
                                            <img
                                                src={product.primary_image_url}
                                                alt={product.name}
                                                className="h-full w-full object-contain"
                                            />
                                        ) : (
                                            <span className="text-[10px] text-gray-400">
                                                No image
                                            </span>
                                        )}
                                    </div>

                                    {/* Product details */}
                                    <div className="min-w-0">
                                        <p className="font-semibold text-gray-900">
                                            {product.name}
                                        </p>

                                        <p className="mt-1 text-xs text-gray-500">
                                            {product.brand_name || "—"}
                                            {product.model && ` · ${product.model}`}
                                        </p>

                                        {product.is_featured && (
                                            <span className="mt-1 inline-block text-[10px] font-bold uppercase tracking-wider text-amber-600">
                                                Featured
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </td>

                            {/* Regular price */}
                            <td className="px-5 py-4 text-sm text-gray-500">
                                {formatPrice(product.regular_price)}
                            </td>

                            {/* Selling price */}
                            <td className="px-5 py-4 text-sm font-semibold text-gray-900">
                                {formatPrice(product.selling_price)}
                            </td>

                            {/* Status */}
                            <td className="px-5 py-4">
                                <span
                                    className={`inline-flex rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${
                                        statusStyles[product.status] ||
                                        "bg-gray-100 text-gray-600"
                                    }`}
                                >
                                    {product.status || "UNKNOWN"}
                                </span>
                            </td>

                            {/* Actions */}
                            <td className="px-5 py-4">
                                <div className="flex items-center justify-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => onManage(product)}
                                        title="Manage product"
                                        aria-label={`Manage ${product.name}`}
                                        className="rounded-sm border border-blue-200 p-2 text-blue-700 transition hover:bg-blue-50"
                                    >
                                        <Settings className="h-4 w-4" />
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => onEdit(product)}
                                        title="Edit product"
                                        aria-label={`Edit ${product.name}`}
                                        className="rounded-sm border border-gray-300 p-2 text-gray-700 transition hover:bg-gray-100"
                                    >
                                        <Pencil className="h-4 w-4" />
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => onDelete(product)}
                                        title="Delete product"
                                        aria-label={`Delete ${product.name}`}
                                        className="rounded-sm border border-red-200 p-2 text-red-600 transition hover:bg-red-50"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default ProductTable;

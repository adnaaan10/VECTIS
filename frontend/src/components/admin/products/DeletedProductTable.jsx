
import { RotateCcw } from "lucide-react";

const formatPrice = (price) => {
    if (price === null || price === undefined) return "—";

    return `₹${Number(price).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
};

const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const DeletedProductTable = ({ rows = [], onRestore }) => {
    if (rows.length === 0) {
        return (
            <div className="rounded-sm border border-gray-200 bg-white px-6 py-16 text-center">
                <h3 className="text-base font-semibold text-gray-800">
                    No deleted products
                </h3>

                <p className="mt-2 text-sm text-gray-500">
                    Products you delete will appear here.
                </p>
            </div>
        );
    }

    return (
        <div className="overflow-x-auto rounded-sm border border-gray-200 bg-white">
            <table className="w-full min-w-[1000px] border-collapse text-left">
                <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                        <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-gray-500">
                            Product
                        </th>

                        <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-gray-500">
                            Brand
                        </th>

                        <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-gray-500">
                            Regular Price
                        </th>

                        <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-gray-500">
                            Selling Price
                        </th>

                        <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-gray-500">
                            Previous Status
                        </th>

                        <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-gray-500">
                            Created
                        </th>

                        <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-gray-500">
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
                            <td className="px-5 py-4">
                                <div>
                                    <p className="font-semibold text-gray-900">
                                        {product.name}
                                    </p>

                                    {product.model && (
                                        <p className="mt-1 text-xs text-gray-500">
                                            {product.model}
                                        </p>
                                    )}
                                </div>
                            </td>

                            <td className="px-5 py-4 text-sm text-gray-700">
                                {product.brand_name || "—"}
                            </td>

                            <td className="px-5 py-4 text-sm text-gray-500">
                                {formatPrice(product.regular_price)}
                            </td>

                            <td className="px-5 py-4 text-sm font-semibold text-gray-900">
                                {formatPrice(product.selling_price)}
                            </td>

                            <td className="px-5 py-4">
                                <span className="inline-flex rounded-full bg-gray-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-600">
                                    {product.status || "UNKNOWN"}
                                </span>
                            </td>

                            <td className="px-5 py-4 text-sm text-gray-500">
                                {formatDate(product.created_at)}
                            </td>

                            <td className="px-5 py-4">
                                <button
                                    type="button"
                                    onClick={() => onRestore(product)}
                                    title="Restore product"
                                    aria-label={`Restore ${product.name}`}
                                    className="inline-flex items-center gap-2 rounded-sm border border-green-200 px-3 py-2 text-xs font-semibold text-green-700 transition hover:border-green-500 hover:bg-green-50"
                                >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    Restore
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default DeletedProductTable;

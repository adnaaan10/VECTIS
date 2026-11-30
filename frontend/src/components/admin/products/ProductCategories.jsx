
import { useEffect, useState, useCallback } from "react";
import { toast } from "react-toastify";
import { Plus, Trash2 } from "lucide-react";

import {
    getProductCategories,
    assignProductCategory,
    removeProductCategory,
} from "../../../services/AdminProductService/AdminProductService";

import { getCategories } from "../../../services/AdminCatalogService/AdminCatalogService";
import ConfirmDialog from "../../common/ConfirmDialog";
import Button from "../../common/Button";

const ProductCategories = ({ productId }) => {
    const [assignedCategories, setAssignedCategories] = useState([]);
    const [availableCategories, setAvailableCategories] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState("");

    const [confirmOpen, setConfirmOpen] = useState(false);
    const [selectedAssignment, setSelectedAssignment] = useState(null);


    
    const fetchCategories = useCallback(async () => {
        try {
            setLoading(true);

            // Fetch all assigned categories and catalog categories.
            const [assignedResponse, firstCategoryResponse] = await Promise.all([
                getProductCategories(productId),
                getCategories({ page: 1 }),
            ]);

            const assignments = assignedResponse.data.results || [];
            let categories = [...(firstCategoryResponse.data.results || [])];

            // Fetch remaining category pages.
            let nextPage = 2;
            let nextUrl = firstCategoryResponse.data.next;

            while (nextUrl) {
                const response = await getCategories({ page: nextPage });

                categories = [
                    ...categories,
                    ...(response.data.results || []),
                ];

                nextUrl = response.data.next;
                nextPage += 1;
            }

            // Match assigned category IDs with catalog category IDs.
            const assignedCategoryIds = new Set(
                assignments.map((item) => item.category)
            );

            const assigned = categories
                .filter((category) => assignedCategoryIds.has(category.id))
                .map((category) => {
                    const assignment = assignments.find(
                        (item) => item.category === category.id
                    );

                    return {
                        ...category,
                        assignmentId: assignment.id,
                    };
                });

            const available = categories.filter(
                (category) =>
                    category.is_active &&
                    !assignedCategoryIds.has(category.id)
            );

            setAssignedCategories(assigned);
            setAvailableCategories(available);

        } catch (error) {
            console.error("Failed to fetch product categories:", error);
            toast.error("Unable to load product categories.");
        } finally {
            setLoading(false);
        }
    }, [productId]);

    useEffect(() => {
        fetchCategories();
    }, [fetchCategories]);


    const handleAddCategory = async () => {
        if (!selectedCategory || saving) return;

        try {
            setSaving(true);

            await assignProductCategory(productId, selectedCategory);

            toast.success("Category assigned successfully.");

            setSelectedCategory("");

            await fetchCategories();
        } catch (error) {
            const responseData = error?.response?.data;

            const message =
                responseData?.category?.[0] ||
                responseData?.detail ||
                "Unable to assign category.";

            toast.error(message);
        } finally {
            setSaving(false);
        }
    };



    const handleRemoveCategory = async () => {
        if (!selectedAssignment || saving) return;

        try {
            setSaving(true);

            await removeProductCategory(selectedAssignment.id);

            toast.success("Category removed successfully.");

            setConfirmOpen(false);
            setSelectedAssignment(null);

            await fetchCategories();
        } catch (error) {
            const message =
                error?.response?.data?.detail ||
                "Unable to remove category.";

            toast.error(message);
        } finally {
            setSaving(false);
        }
    };



    return (
        <div className="space-y-6">
            {/* Add Category */}
            <section className="rounded-sm border border-gray-200 bg-white p-6">
                <h2 className="font-heading text-lg font-bold text-gray-900">
                    Add Category
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                    Select an active category to assign to this product.
                </p>

                <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                    <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        disabled={loading || saving || availableCategories.length === 0}
                        className="min-w-0 flex-1 rounded-sm border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-gray-900 disabled:cursor-not-allowed disabled:bg-gray-50"
                    >
                        <option value="">Select a category</option>

                        {availableCategories.map((category) => (
                            <option key={category.id} value={category.id}>
                                {category.name} ({category.code})
                            </option>
                        ))}
                    </select>

                    <Button
                        onClick={handleAddCategory}
                        disabled={!selectedCategory || loading || saving}
                    >
                        <span className="flex items-center gap-2">
                            <Plus className="h-4 w-4" />
                            {saving ? "Adding..." : "Add Category"}
                        </span>
                    </Button>
                </div>

                {!loading && availableCategories.length === 0 && (
                    <p className="mt-3 text-sm text-gray-500">
                        All active categories have already been assigned.
                    </p>
                )}
            </section>

            {/* Assigned Categories */}

            <section className="rounded-sm border border-gray-200 bg-white p-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="font-heading text-lg font-bold text-gray-900">
                            Assigned Categories
                        </h2>
                        <p className="mt-1 text-sm text-gray-500">
                            Categories currently linked to this product.
                        </p>
                    </div>

                    <span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-medium text-gray-700">
                        {assignedCategories.length}
                    </span>
                </div>

                {loading ? (
                    <p className="mt-5 text-sm text-gray-500">
                        Loading categories...
                    </p>
                ) : assignedCategories.length === 0 ? (
                    <div className="mt-5 rounded-sm border border-dashed border-gray-300 p-8 text-center">
                        <p className="text-sm font-medium text-gray-700">
                            No categories assigned yet.
                        </p>
                        <p className="mt-1 text-sm text-gray-500">
                            Select a category above to get started.
                        </p>
                    </div>
                ) : (
                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {assignedCategories.map((category) => (
                            <div
                                key={category.assignmentId}
                                className="flex items-center justify-between gap-3 rounded-sm border border-gray-200 p-4"
                            >
                                <div className="flex min-w-0 items-center gap-3">
                                    {category.image_url ? (
                                        <img
                                            src={category.image_url}
                                            alt={category.name}
                                            className="h-12 w-12 rounded-sm object-cover"
                                        />
                                    ) : (
                                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-sm bg-gray-100 text-xs font-semibold text-gray-500">
                                            {category.code}
                                        </div>
                                    )}

                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-gray-900">
                                            {category.name}
                                        </p>
                                        <p className="text-xs text-gray-500">
                                            {category.code}
                                        </p>

                                        <span
                                            className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                                                category.is_active
                                                    ? "bg-green-50 text-green-700"
                                                    : "bg-gray-100 text-gray-500"
                                            }`}
                                        >
                                            {category.is_active ? "Active" : "Inactive"}
                                        </span>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedAssignment({
                                            id: category.assignmentId,
                                            name: category.name,
                                        });
                                        setConfirmOpen(true);
                                    }}
                                    disabled={saving}
                                    title="Remove category"
                                    className="shrink-0 rounded-sm p-2 text-gray-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </section>


            <ConfirmDialog
                open={confirmOpen}
                title="Remove Category"
                message={`Are you sure you want to remove "${selectedAssignment?.name}" from this product?`}
                confirmLabel="Remove"
                danger={true}
                busy={saving}
                onCancel={() => {
                    if (!saving) {
                        setConfirmOpen(false);
                        setSelectedAssignment(null);
                    }
                }}
                onConfirm={handleRemoveCategory}
            />

        </div>
    );
};

export default ProductCategories;

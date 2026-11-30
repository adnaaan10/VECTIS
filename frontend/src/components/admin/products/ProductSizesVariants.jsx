import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import ProductVariantTable from "./ProductVariantTable";
import ConfirmDialog from "../../common/ConfirmDialog";

import {
    getProductColours,
    getSizes,
    getProductVariants,
    createProductVariants,
    updateProductVariant,
    updateProductVariantStatus,
} from "../../../services/AdminProductService/AdminProductService";

const ProductSizesVariants = ({ productId }) => {
    const [colours, setColours] = useState([]);
    const [selectedColour, setSelectedColour] = useState(null);

    const [sizes, setSizes] = useState([]);
    const [variants, setVariants] = useState([]);
    const [selectedSizes, setSelectedSizes] = useState([]);
    const [variantEdits, setVariantEdits] = useState({});

    const [loadingColours, setLoadingColours] = useState(true);
    const [loadingSizes, setLoadingSizes] = useState(false);
    const [loadingVariants, setLoadingVariants] = useState(false);

    const [selectedVariantForStatus, setSelectedVariantForStatus] = useState(null);
    const [statusUpdatingId, setStatusUpdatingId] = useState(null);


    const fetchColours = useCallback(async () => {
        try {
            setLoadingColours(true);

            const response = await getProductColours(productId);

            const fetchedColours = response.data.results ?? response.data;

            setColours(fetchedColours);

            if (fetchedColours.length > 0) {
                setSelectedColour(fetchedColours[0]);
            } else {
                setSelectedColour(null);
            }
        } catch (error) {
            console.error("Failed to fetch product colours:", error);
            toast.error("Unable to load product colours.");
        } finally {
            setLoadingColours(false);
        }
    }, [productId]);

    const fetchSizes = useCallback(async () => {
        try {
            setLoadingSizes(true);

            const response = await getSizes();

            const fetchedSizes = response.data.results ?? response.data;

            setSizes(fetchedSizes);
        } catch (error) {
            console.error("Failed to fetch sizes:", error);
            toast.error("Unable to load sizes.");
        } finally {
            setLoadingSizes(false);
        }
    }, []);


    const fetchVariants = useCallback(async () => {
        if (!selectedColour) {
            setVariants([]);
            return;
        }

        try {
            setLoadingVariants(true);

            const response = await getProductVariants(selectedColour.id);

            const fetchedVariants = response.data.results ?? response.data;

            setVariants(fetchedVariants);
        } catch (error) {
            console.error("Failed to fetch product variants:", error);
            toast.error("Unable to load product variants.");
        } finally {
            setLoadingVariants(false);
        }
    }, [selectedColour]);


    useEffect(() => {
        fetchColours();
    }, [fetchColours]);

    useEffect(() => {
        fetchSizes();
    }, [fetchSizes]);

    useEffect(() => {
        fetchVariants();
    }, [fetchVariants]);


    const availableSizes = sizes.filter(
        (size) =>
            size.is_active &&
            !variants.some(
                (variant) => variant.size === size.id
            )
    );

    const handleSizeToggle = (sizeId) => {
        setSelectedSizes((prev) =>
            prev.includes(sizeId)
                ? prev.filter((id) => id !== sizeId)
                : [...prev, sizeId]
        );
    };

    const handleCreateVariants = async () => {
        if (!selectedColour) {
            toast.error("Please select a colour.");
            return;
        }

        if (selectedSizes.length === 0) {
            toast.error("Please select at least one size.");
            return;
        }

        try {
            await createProductVariants(
                selectedColour.id,
                selectedSizes
            );

            toast.success("Variants created successfully.");

            setSelectedSizes([]);
            await fetchVariants();
        } catch (error) {
            console.error("Failed to create variants:", error);

            const errorData = error.response?.data;

            toast.error(
                errorData?.message ||
                "Unable to create variants."
            );
        }
    };


    const handleVariantEdit = (variantId, field, value) => {
        setVariantEdits((prev) => ({
            ...prev,
            [variantId]: {
                ...prev[variantId],
                [field]: value,
            },
        }));
    };


    const handleSaveVariant = async (variant) => {
        const edits = variantEdits[variant.id];

        if (!edits || Object.keys(edits).length === 0) {
            return;
        }

        try {
            const payload = { ...edits };

            // An empty price override means use the product's regular price.
            if ("price_override" in payload && payload.price_override === "") {
                payload.price_override = null;
            }

            await updateProductVariant(variant.id, payload);

            toast.success("Variant updated successfully.");

            setVariantEdits((prev) => {
                const updated = { ...prev };
                delete updated[variant.id];
                return updated;
            });

            await fetchVariants();
        } catch (error) {
            console.error("Failed to update variant:", error);

            toast.error(
                error.response?.data?.message ||
                "Unable to update variant."
            );
        }
    };


    const handleVariantStatus = (variant) => {
        setSelectedVariantForStatus(variant);
    };

    const updateVariantStatus = async (variant) => {
        const newStatus =
            variant.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

        try {
            setStatusUpdatingId(variant.id);

            await updateProductVariantStatus(variant.id, newStatus);

            toast.success(`Variant ${newStatus.toLowerCase()} successfully.`);

            setSelectedVariantForStatus(null);

            await fetchVariants();
        } catch (error) {
            console.error("Failed to update variant status:", error);

            toast.error(
                error.response?.data?.message ||
                "Unable to update variant status."
            );
        } finally {
            setStatusUpdatingId(null);
        }
    };

    const handleConfirmVariantStatus = () => {
        if (selectedVariantForStatus) {
            updateVariantStatus(selectedVariantForStatus);
        }
    };

    return (
        <div>
            <h2 className="font-heading text-xl font-bold text-gray-900">
                Sizes & Variants
            </h2>

            <p className="mt-1 text-sm text-gray-500">
                Manage available sizes, stock and pricing for each product colour.
            </p>

            {loadingColours ? (
                <p className="mt-6 text-sm text-gray-500">
                    Loading colours...
                </p>
            ) : colours.length === 0 ? (
                <p className="mt-6 text-sm text-gray-500">
                    Add a product colour before managing sizes and variants.
                </p>
            ) : (
                <div className="mt-6">
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                        Select Colour
                    </label>

                    <select
                        value={selectedColour?.id || ""}
                        onChange={(e) => {
                            const colour = colours.find(
                                (item) => item.id === e.target.value
                            );

                            setSelectedColour(colour || null);
                        }}
                        className="w-full max-w-sm rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-gray-900 focus:outline-none"
                    >
                        {colours.map((colour) => (
                            <option key={colour.id} value={colour.id}>
                                {colour.colour_name}
                            </option>
                        ))}
                    </select>
                </div>
            )}

            <div className="mt-8">
                <h3 className="text-base font-semibold text-gray-900">
                    Add Sizes
                </h3>

                <p className="mt-1 text-sm text-gray-500">
                    Select sizes to create variants for this colour.
                </p>

                {loadingSizes || loadingVariants ? (
                    <p className="mt-4 text-sm text-gray-500">
                        Loading sizes...
                    </p>
                ) : availableSizes.length === 0 ? (
                    <p className="mt-4 text-sm text-gray-500">
                        No additional active sizes available.
                    </p>
                ) : (
                    <div className="mt-4 flex flex-wrap gap-3">
                        {availableSizes.map((size) => (
                            <label
                                key={size.id}
                                className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm"
                            >
                                <input
                                    type="checkbox"
                                    checked={selectedSizes.includes(size.id)}
                                    onChange={() => handleSizeToggle(size.id)}
                                    className="accent-gray-900"
                                />

                                UK {size.size_uk}
                            </label>
                        ))}
                    </div>
                )}

                <button
                    type="button"
                    onClick={handleCreateVariants}
                    disabled={
                        selectedSizes.length === 0 ||
                        loadingSizes ||
                        loadingVariants
                    }
                    className="mt-5 rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    Create Variants
                </button>
            </div>

            <div className="mt-10">
                <h3 className="text-base font-semibold text-gray-900">
                    Existing Variants
                </h3>
                <ProductVariantTable
                    variants={variants}
                    sizes={sizes}
                    variantEdits={variantEdits}
                    loadingVariants={loadingVariants}
                    statusUpdatingId={statusUpdatingId}
                    handleVariantEdit={handleVariantEdit}
                    handleSaveVariant={handleSaveVariant}
                    handleVariantStatus={handleVariantStatus}
                />

                <ConfirmDialog
                    open={Boolean(selectedVariantForStatus)}
                    title={
                        selectedVariantForStatus?.status === "ACTIVE"
                            ? "Deactivate Variant"
                            : "Activate Variant"
                    }
                    message={
                        selectedVariantForStatus?.status === "ACTIVE"
                            ? `Are you sure you want to deactivate the variant with SKU ${selectedVariantForStatus?.sku}?`
                            : `Are you sure you want to activate the variant with SKU ${selectedVariantForStatus?.sku}?`
                    }
                    confirmLabel={
                        selectedVariantForStatus?.status === "ACTIVE"
                            ? "Deactivate"
                            : "Activate"
                    }
                    danger={selectedVariantForStatus?.status === "ACTIVE"}
                    busy={statusUpdatingId !== null}
                    onCancel={() => setSelectedVariantForStatus(null)}
                    onConfirm={handleConfirmVariantStatus}
                />

            </div>
        </div>
    );
};

export default ProductSizesVariants;
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import Button from "../../common/Button";
import TableActionButton from "../../common/admin/TableActionButton";

import {
    getProductColours,
    addProductColour,
    updateProductColour,
} from "../../../services/AdminProductService/AdminProductService";

import ConfirmDialog from "../../common/ConfirmDialog";

const ProductColours = ({ productId }) => {
    const [colours, setColours] = useState([]);
    const [loading, setLoading] = useState(true);

    const [colourName, setColourName] = useState("");
    const [colourCode, setColourCode] = useState("#000000");
    const [saving, setSaving] = useState(false);

    const [editingColour, setEditingColour] = useState(null);

    const [confirmOpen, setConfirmOpen] = useState(false);
    const [selectedColour, setSelectedColour] = useState(null);

    const fetchColours = useCallback(async () => {
        try {
            setLoading(true);

            const response = await getProductColours(productId);

            setColours(response.data.results || []);
        } catch (error) {
            console.error("Failed to fetch product colours:", error);
            toast.error("Unable to load product colours.");
        } finally {
            setLoading(false);
        }
    }, [productId]);

    useEffect(() => {
        fetchColours();
    }, [fetchColours]);

    const handleAddColour = async () => {
        if (saving) return;

        const trimmedName = colourName.trim();

        if (!trimmedName) {
            toast.error("Please enter a colour name.");
            return;
        }

        if (!/^#[0-9A-Fa-f]{6}$/.test(colourCode)) {
            toast.error("Please enter a valid hex colour code.");
            return;
        }

        try {
            setSaving(true);

            await addProductColour(productId, {
                colour_name: trimmedName,
                colour_code: colourCode.toUpperCase(),
            });

            toast.success("Colour added successfully.");

            setColourName("");
            setColourCode("#000000");

            await fetchColours();
        } catch (error) {
            const responseData = error?.response?.data;

            const message =
                responseData?.colour_name?.[0] ||
                responseData?.colour_code?.[0] ||
                responseData?.detail ||
                responseData?.message ||
                "Unable to add colour.";

            toast.error(message);
        } finally {
            setSaving(false);
        }
    };


    const handleColourPickerChange = (value) => {
        setColourCode(value.toUpperCase());
    };

    const handleHexCodeChange = (value) => {
        setColourCode(value.toUpperCase());
    };

    const handleEditClick = (colour) => {
        setEditingColour(colour);
        setColourName(colour.colour_name);
        setColourCode(colour.colour_code);
    };

    const handleUpdateColour = async () => {
        if (!editingColour || saving) return;

        const trimmedName = colourName.trim();

        if (!trimmedName) {
            toast.error("Please enter a colour name.");
            return;
        }

        if (!/^#[0-9A-Fa-f]{6}$/.test(colourCode)) {
            toast.error("Please enter a valid hex colour code.");
            return;
        }

        try {
            setSaving(true);

            await updateProductColour(editingColour.id, {
                colour_name: trimmedName,
                colour_code: colourCode.toUpperCase(),
            });

            toast.success("Colour updated successfully.");

            setEditingColour(null);
            setColourName("");
            setColourCode("#000000");

            await fetchColours();
        } catch (error) {
            const responseData = error?.response?.data;

            const message =
                responseData?.colour_name?.[0] ||
                responseData?.colour_code?.[0] ||
                responseData?.detail ||
                responseData?.message ||
                "Unable to update colour.";

            toast.error(message);
        } finally {
            setSaving(false);
        }
    };

    const handleToggleColourStatus = async (colour) => {
        if (saving) return;

        const newStatus = !colour.is_active;

        try {
            setSaving(true);

            await updateProductColour(colour.id, {
                is_active: newStatus,
            });

            toast.success(
                newStatus
                    ? "Colour activated successfully."
                    : "Colour deactivated successfully."
            );

            await fetchColours();
        } catch (error) {
            const responseData = error?.response?.data;

            toast.error(
                responseData?.detail ||
                responseData?.message ||
                "Unable to update colour status."
            );
        } finally {
            setSaving(false);
        }
    };

    const handleStatusClick = (colour) => {
        setSelectedColour(colour);
        setConfirmOpen(true);
    };

    return (
        <div className="space-y-6">

            <section className="rounded-sm border border-gray-200 bg-white p-6">
                <h2 className="font-heading text-lg font-bold text-gray-900">
                    {editingColour ? "Edit Colour" : "Add Colour"}
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                    {editingColour ? "" : "Add a new colour to this product."} 
                </p>

                <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                    {/* Colour Name */}
                    <div>
                        <label
                            htmlFor="colourName"
                            className="mb-2 block text-sm font-medium text-gray-700"
                        >
                            Colour Name
                        </label>

                        <input
                            id="colourName"
                            type="text"
                            value={colourName}
                            onChange={(e) => setColourName(e.target.value)}
                            placeholder="e.g. Crimson Red"
                            maxLength={100}
                            className="w-full rounded-sm border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-gray-900"
                        />
                    </div>

                    {/* Colour Code */}
                    <div>
                        <label
                            htmlFor="colourCode"
                            className="mb-2 block text-sm font-medium text-gray-700"
                        >
                            Colour Code
                        </label>

                        <div className="flex items-center gap-3">
                            <input
                                type="color"
                                value={
                                    /^#[0-9A-F]{6}$/i.test(colourCode)
                                        ? colourCode
                                        : "#000000"
                                }
                                onChange={(e) =>
                                    handleColourPickerChange(e.target.value)
                                }
                                className="h-11 w-14 cursor-pointer rounded-sm border border-gray-300 bg-white p-1"
                                aria-label="Choose colour"
                            />

                            <input
                                id="colourCode"
                                type="text"
                                value={colourCode}
                                onChange={(e) =>
                                    handleHexCodeChange(e.target.value)
                                }
                                placeholder="#000000"
                                maxLength={7}
                                className="min-w-0 flex-1 rounded-sm border border-gray-300 px-3 py-2.5 text-sm uppercase outline-none focus:border-gray-900"
                            />
                        </div>

                        <p className="mt-1 text-xs text-gray-500">
                            Enter a 6-digit hexadecimal colour code.
                        </p>
                    </div>
                </div>

                <div className="mt-5 flex justify-end gap-3">
                    {editingColour && (
                        <Button
                            variant="secondary"
                            onClick={() => {
                                setEditingColour(null);
                                setColourName("");
                                setColourCode("#000000");
                            }}
                            disabled={saving}
                        >
                            Cancel
                        </Button>
                    )}

                    <Button
                        onClick={editingColour ? handleUpdateColour : handleAddColour}
                        disabled={saving || !colourName.trim()}
                    >
                        {saving
                            ? editingColour
                                ? "Updating..."
                                : "Adding..."
                            : editingColour
                                ? "Update Colour"
                                : "Add Colour"}
                    </Button>
                </div>

            </section>

            <section className="rounded-sm border border-gray-200 bg-white p-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="font-heading text-lg font-bold text-gray-900">
                            Assigned Colours
                        </h2>

                        <p className="mt-1 text-sm text-gray-500">
                            Colours currently linked to this product.
                        </p>
                    </div>

                    <span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-medium text-gray-700">
                        {colours.length}
                    </span>
                </div>

                {loading ? (
                    <p className="mt-5 text-sm text-gray-500">
                        Loading colours...
                    </p>
                ) : colours.length === 0 ? (
                    <div className="mt-5 rounded-sm border border-dashed border-gray-300 p-8 text-center">
                        <p className="text-sm font-medium text-gray-700">
                            No colours assigned yet.
                        </p>
                    </div>
                ) : (
                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {colours.map((colour) => (
                            <div
                                key={colour.id}
                                className="flex items-center justify-between gap-3 rounded-sm border border-gray-200 p-4"
                            >
                                <div className="flex min-w-0 items-center gap-3">
                                    <div
                                        className="h-12 w-12 shrink-0 rounded-sm border border-gray-200"
                                        style={{ backgroundColor: colour.colour_code }}
                                    />

                                    <div className="min-w-0">
                                        <p className="font-medium text-gray-900">
                                            {colour.colour_name}
                                        </p>
                                        <p className="text-sm text-gray-500">
                                            {colour.colour_code}
                                        </p>
                                        <span className="text-xs text-gray-500">
                                            {colour.is_active ? "Active" : "Inactive"}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-2">
                                    <TableActionButton
                                        onClick={() => handleEditClick(colour)}
                                        disabled={saving}
                                    >
                                        Edit
                                    </TableActionButton>

                                    <TableActionButton
                                        variant={colour.is_active ? "danger" : "primary"}
                                        onClick={() => handleStatusClick(colour)}
                                        disabled={saving}
                                    >
                                        {colour.is_active ? "Deactivate" : "Activate"}
                                    </TableActionButton>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            <ConfirmDialog
                open={confirmOpen}
                onCancel={() => {
                    setConfirmOpen(false);
                    setSelectedColour(null);
                }}
                onConfirm={async () => {
                    if (!selectedColour) return;

                    await handleToggleColourStatus(selectedColour);

                    setConfirmOpen(false);
                    setSelectedColour(null);
                }}
                title={
                    selectedColour?.is_active
                        ? "Deactivate Colour"
                        : "Activate Colour"
                }
                message={
                    selectedColour?.is_active
                        ? `Are you sure you want to deactivate "${selectedColour.colour_name}"?`
                        : `Are you sure you want to activate "${selectedColour?.colour_name}"?`
                }
                confirmLabel={
                    selectedColour?.is_active ? "Deactivate" : "Activate"
                }
                danger={selectedColour?.is_active ?? true}
                busy={saving}
            />

        </div>
    );
};

export default ProductColours;
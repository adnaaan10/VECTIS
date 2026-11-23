import { useEffect, useState } from "react";
import { ImagePlus, X } from "lucide-react";

import Button from "../../common/Button";

const BrandForm = ({
    open,
    brand = null,
    busy = false,
    onClose,
    onSubmit,
}) => {
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [logo, setLogo] = useState(null);
    const [removeLogo, setRemoveLogo] = useState(false);
    const [preview, setPreview] = useState("");

    const isEditing = Boolean(brand);

    // Populate form when opening or changing the selected brand
    useEffect(() => {
        if (!open) return;

        setName(brand?.name || "");
        setDescription(brand?.description || "");
        setLogo(null);
        setRemoveLogo(false);
        setPreview(brand?.logo_url || "");
    }, [open, brand]);

    // Clean up temporary preview URLs
    useEffect(() => {
        if (!logo) return;

        const objectUrl = URL.createObjectURL(logo);
        setPreview(objectUrl);

        return () => URL.revokeObjectURL(objectUrl);
    }, [logo]);

    if (!open) return null;

    const handleLogoChange = (event) => {
        const file = event.target.files?.[0];

        if (!file) return;

        setLogo(file);
        setRemoveLogo(false);

        // Allow selecting the same file again
        event.target.value = "";
    };

    const handleRemoveLogo = () => {
        setLogo(null);
        setPreview("");
        setRemoveLogo(true);
    };

    const handleSubmit = (event) => {
        event.preventDefault();

        const formData = new FormData();

        formData.append("name", name.trim());
        formData.append("description", description.trim());

        if (logo) {
            formData.append("logo", logo);
        }

        if (removeLogo) {
            formData.append("remove_logo", "true");
        }

        onSubmit(formData);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 px-4 py-8">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="brand-form-title"
                className="my-auto w-full max-w-lg rounded-sm border border-gray-200 bg-white p-6"
            >
                {/* Heading */}
                <div className="mb-6 flex items-center justify-between">
                    <div>
                        <h2
                            id="brand-form-title"
                            className="font-heading text-xl font-bold text-gray-900"
                        >
                            {isEditing ? "EDIT BRAND" : "ADD BRAND"}
                        </h2>

                        <p className="mt-1 text-xs text-gray-500">
                            {isEditing
                                ? "Update brand information."
                                : "Add a new football boot brand."}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={busy}
                        aria-label="Close form"
                        className="rounded-sm p-2 text-gray-500 hover:bg-gray-100 disabled:opacity-50"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">

                    {/* Brand name */}
                    <div>
                        <label
                            htmlFor="brand-name"
                            className="mb-2 block text-xs font-bold uppercase tracking-widest text-gray-700"
                        >
                            Brand Name *
                        </label>

                        <input
                            id="brand-name"
                            type="text"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            placeholder="Enter brand name"
                            maxLength={100}
                            required
                            disabled={busy}
                            className="w-full rounded-sm border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-black disabled:bg-gray-100"
                        />
                    </div>

                    {/* Description */}
                    <div>
                        <label
                            htmlFor="brand-description"
                            className="mb-2 block text-xs font-bold uppercase tracking-widest text-gray-700"
                        >
                            Description
                        </label>

                        <textarea
                            id="brand-description"
                            value={description}
                            onChange={(event) =>
                                setDescription(event.target.value)
                            }
                            placeholder="Enter brand description"
                            rows={4}
                            disabled={busy}
                            className="w-full resize-none rounded-sm border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-black disabled:bg-gray-100"
                        />
                    </div>

                    {/* Logo upload */}
                    <div>
                        <label className="mb-2 block text-xs font-bold uppercase tracking-widest text-gray-700">
                            Brand Logo
                        </label>

                        <div className="flex items-center gap-4">

                            {/* Logo preview */}
                            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-gray-200 bg-gray-50">
                                {preview ? (
                                    <img
                                        src={preview}
                                        alt="Brand logo preview"
                                        className="h-full w-full object-contain p-2"
                                    />
                                ) : (
                                    <ImagePlus className="h-7 w-7 text-gray-400" />
                                )}
                            </div>

                            <div className="flex flex-col items-start gap-2">
                                <label className="cursor-pointer rounded-sm border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50">
                                    Choose Image

                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        onChange={handleLogoChange}
                                        disabled={busy}
                                        className="hidden"
                                    />
                                </label>

                                <p className="text-[11px] text-gray-500">
                                    JPG, PNG or WEBP. Maximum 5 MB.
                                </p>

                                {preview && (
                                    <button
                                        type="button"
                                        onClick={handleRemoveLogo}
                                        disabled={busy}
                                        className="text-xs font-semibold text-red-600 hover:text-red-700 disabled:opacity-50"
                                    >
                                        Remove logo
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
                        <Button
                            variant="secondary"
                            onClick={onClose}
                            disabled={busy}
                        >
                            Cancel
                        </Button>

                        <Button
                            type="submit"
                            disabled={busy || !name.trim()}
                        >
                            {busy
                                ? "Saving..."
                                : isEditing
                                    ? "Update Brand"
                                    : "Create Brand"}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default BrandForm;

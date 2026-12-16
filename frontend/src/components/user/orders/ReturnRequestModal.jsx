import { useEffect, useRef, useState } from "react";
import { AlertCircle, LoaderCircle, RotateCcw, Upload, X } from "lucide-react";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const FOCUSABLE_SELECTOR = [
    "button:not([disabled])",
    "[href]",
    "input:not([disabled])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "[tabindex]:not([tabindex='-1'])",
].join(", ");

const ReturnRequestModal = ({
    open,
    item,
    busy = false,
    submitError = "",
    onClose,
    onSubmit,
}) => {
    const dialogRef = useRef(null);
    const reasonInputRef = useRef(null);
    const fileInputRef = useRef(null);

    const [reason, setReason] = useState("");
    const [selectedImage, setSelectedImage] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [fieldErrors, setFieldErrors] = useState({
        reason: "",
        image: "",
    });

    /* eslint-disable react-hooks/set-state-in-effect -- Keep object URL creation and cleanup in one effect tied to selectedImage. */
    useEffect(() => {
        if (!selectedImage) {
            setPreviewUrl(null);
            return undefined;
        }

        const objectUrl = URL.createObjectURL(selectedImage);
        setPreviewUrl(objectUrl);

        return () => {
            URL.revokeObjectURL(objectUrl);
        };
    }, [selectedImage]);
    /* eslint-enable react-hooks/set-state-in-effect */

    useEffect(() => {
        if (!open || !item) return undefined;

        const previouslyFocused = document.activeElement;
        if (reasonInputRef.current) {
            reasonInputRef.current.focus();
        } else {
            dialogRef.current?.focus();
        }

        return () => {
            if (
                previouslyFocused &&
                typeof previouslyFocused.focus === "function" &&
                document.contains(previouslyFocused)
            ) {
                previouslyFocused.focus();
            }
        };
    }, [open, item]);

    useEffect(() => {
        if (!open || !item) return undefined;

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                if (!busy) {
                    event.preventDefault();
                    onClose();
                }
                return;
            }

            if (event.key !== "Tab" || !dialogRef.current) return;

            const focusableElements = Array.from(
                dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR)
            ).filter((element) => element.offsetParent !== null);

            if (focusableElements.length === 0) {
                event.preventDefault();
                dialogRef.current.focus();
                return;
            }

            const firstElement = focusableElements[0];
            const lastElement = focusableElements[focusableElements.length - 1];
            const activeElement = document.activeElement;
            const isInsideDialog = dialogRef.current.contains(activeElement);

            if (event.shiftKey) {
                if (!isInsideDialog || activeElement === firstElement) {
                    event.preventDefault();
                    lastElement.focus();
                }
            } else if (!isInsideDialog || activeElement === lastElement) {
                event.preventDefault();
                firstElement.focus();
            }
        };

        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [open, item, busy, onClose]);

    if (!open || !item) return null;

    const remainingQuantity = Math.max(
        0,
        Number(item.quantity || 0) - Number(item.returned_quantity || 0)
    );

    const handleOverlayClick = (event) => {
        if (event.target === event.currentTarget && !busy) {
            onClose();
        }
    };

    const handleReasonChange = (event) => {
        const nextValue = event.target.value;
        setReason(nextValue);

        if (fieldErrors.reason && nextValue.trim()) {
            setFieldErrors((prev) => ({ ...prev, reason: "" }));
        }
    };

    const handleImageChange = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
            setSelectedImage(null);
            setFieldErrors((prev) => ({
                ...prev,
                image: "Only JPG, PNG and WEBP images are allowed.",
            }));
            event.target.value = "";
            return;
        }

        if (file.size > MAX_FILE_SIZE) {
            setSelectedImage(null);
            setFieldErrors((prev) => ({
                ...prev,
                image: "Image size must not exceed 5 MB.",
            }));
            event.target.value = "";
            return;
        }

        setFieldErrors((prev) => ({ ...prev, image: "" }));
        setSelectedImage(file);
    };

    const handleRemoveImage = () => {
        if (busy) return;

        setSelectedImage(null);
        setFieldErrors((prev) => ({ ...prev, image: "" }));

        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const handleFormSubmit = (event) => {
        event.preventDefault();
        if (busy) return;

        const trimmedReason = reason.trim();
        if (!trimmedReason) {
            setFieldErrors((prev) => ({
                ...prev,
                reason: "Please enter a return reason.",
            }));
            reasonInputRef.current?.focus();
            return;
        }

        onSubmit({
            reason: trimmedReason,
            image: selectedImage,
        });
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
            onMouseDown={handleOverlayClick}
        >
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="return-dialog-title"
                tabIndex={-1}
                className="w-full max-w-md rounded-sm border border-gray-200 bg-white p-6 outline-none"
            >
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-800">
                            <RotateCcw className="h-5 w-5" />
                        </div>

                        <div>
                            <h3
                                id="return-dialog-title"
                                className="font-heading text-lg font-bold text-gray-900"
                            >
                                Request Item Return
                            </h3>
                            <p className="mt-1 text-xs leading-relaxed text-gray-600">
                                {item.product_name} · {item.colour_name} · UK{" "}
                                {item.size_uk} · Qty {remainingQuantity}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={busy}
                        aria-label="Close return modal"
                        className="text-gray-400 transition-colors hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <X size={18} />
                    </button>
                </div>

                {submitError && (
                    <div className="mt-4 flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
                        <AlertCircle size={15} className="mt-0.5 shrink-0" />
                        <span>{submitError}</span>
                    </div>
                )}

                <form onSubmit={handleFormSubmit} className="mt-5 space-y-4">
                    <div>
                        <label
                            htmlFor="returnReason"
                            className="text-xs font-semibold uppercase tracking-wider text-gray-700"
                        >
                            Return Reason <span className="text-red-600">*</span>
                        </label>

                        <textarea
                            ref={reasonInputRef}
                            id="returnReason"
                            rows={3}
                            value={reason}
                            onChange={handleReasonChange}
                            placeholder="Explain why you want to return this item..."
                            disabled={busy}
                            className="mt-2 w-full resize-none border border-gray-300 p-3 text-sm outline-none transition-colors focus:border-black disabled:bg-gray-100"
                        />

                        {fieldErrors.reason && (
                            <p className="mt-1 text-xs text-red-600">
                                {fieldErrors.reason}
                            </p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="returnImage"
                            className="text-xs font-semibold uppercase tracking-wider text-gray-700"
                        >
                            Return Image (Optional)
                        </label>

                        <div className="mt-2">
                            <input
                                ref={fileInputRef}
                                id="returnImage"
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handleImageChange}
                                disabled={busy}
                                className="hidden"
                            />

                            {!selectedImage ? (
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={busy}
                                    className="flex w-full cursor-pointer items-center justify-center gap-2 border border-dashed border-gray-300 px-4 py-4 text-xs font-semibold uppercase tracking-wider text-gray-600 transition-colors hover:border-black hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <Upload size={14} />
                                    Upload JPG, PNG or WEBP (Max 5 MB)
                                </button>
                            ) : (
                                <div className="flex items-center justify-between gap-3 border border-gray-200 p-2.5">
                                    <div className="flex min-w-0 items-center gap-3">
                                        {previewUrl && (
                                            <img
                                                src={previewUrl}
                                                alt="Return preview"
                                                className="h-14 w-14 shrink-0 border border-gray-200 object-cover"
                                            />
                                        )}
                                        <div className="min-w-0">
                                            <p className="truncate text-xs font-semibold text-gray-900">
                                                {selectedImage.name}
                                            </p>
                                            <p className="mt-0.5 text-[11px] text-gray-500">
                                                {(selectedImage.size / (1024 * 1024)).toFixed(2)}{" "}
                                                MB
                                            </p>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleRemoveImage}
                                        disabled={busy}
                                        className="shrink-0 border border-gray-300 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-700 hover:border-black hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        Remove
                                    </button>
                                </div>
                            )}
                        </div>

                        {fieldErrors.image && (
                            <p className="mt-1 text-xs text-red-600">
                                {fieldErrors.image}
                            </p>
                        )}
                    </div>

                    <div className="mt-6 flex justify-end gap-3 pt-2">
                        <button
                            type="button"
                            onClick={() => {
                                if (!busy) onClose();
                            }}
                            disabled={busy}
                            className="rounded-sm border border-gray-300 px-4 py-2 text-[11px] font-bold uppercase tracking-widest text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            disabled={busy}
                            className="inline-flex items-center gap-2 rounded-sm bg-black px-4 py-2 text-[11px] font-bold uppercase tracking-widest text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {busy && <LoaderCircle size={13} className="animate-spin" />}
                            {busy ? "Submitting..." : "Submit Return"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ReturnRequestModal;

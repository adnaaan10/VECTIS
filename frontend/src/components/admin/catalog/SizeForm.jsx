
import { useEffect, useState } from "react";
import { Ruler, X } from "lucide-react";

import Button from "../../common/Button";

const SizeForm = ({
    open,
    size = null,
    busy = false,
    onClose,
    onSubmit,
}) => {
    const [sizeUk, setSizeUk] = useState("");

    const isEditing = Boolean(size);

    // Populate form when opening or changing the selected size
    useEffect(() => {
        if (!open) return;

        setSizeUk(size ? String(size.size_uk) : "");
    }, [open, size]);

    if (!open) return null;

    const handleSubmit = (event) => {
        event.preventDefault();

        const value = Number(sizeUk);

        if (!Number.isInteger(value) || value <= 0) {
            return;
        }

        onSubmit(value);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 px-4 py-8">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="size-form-title"
                className="my-auto w-full max-w-lg rounded-sm border border-gray-200 bg-white p-6"
            >
                {/* Heading */}
                <div className="mb-6 flex items-center justify-between">
                    <div>
                        <h2
                            id="size-form-title"
                            className="font-heading text-xl font-bold text-gray-900"
                        >
                            {isEditing ? "EDIT SIZE" : "ADD SIZE"}
                        </h2>

                        <p className="mt-1 text-xs text-gray-500">
                            {isEditing
                                ? "Update UK shoe size information."
                                : "Add a new UK football boot size."}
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

                    {/* UK shoe size */}
                    <div>
                        <label
                            htmlFor="size-uk"
                            className="mb-2 block text-xs font-bold uppercase tracking-widest text-gray-700"
                        >
                            UK Shoe Size *
                        </label>

                        <div className="relative">
                            <Ruler className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

                            <input
                                id="size-uk"
                                type="number"
                                min="1"
                                step="1"
                                value={sizeUk}
                                onChange={(event) =>
                                    setSizeUk(event.target.value)
                                }
                                placeholder="Enter UK shoe size"
                                required
                                disabled={busy}
                                className="w-full rounded-sm border border-gray-300 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-black disabled:bg-gray-100"
                            />
                        </div>

                        <p className="mt-2 text-[11px] text-gray-500">
                            Enter a positive whole number, for example 7, 8 or 9.
                        </p>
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
                            disabled={
                                busy ||
                                !sizeUk ||
                                !Number.isInteger(Number(sizeUk)) ||
                                Number(sizeUk) <= 0
                            }
                        >
                            {busy
                                ? "Saving..."
                                : isEditing
                                    ? "Update Size"
                                    : "Create Size"}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default SizeForm;

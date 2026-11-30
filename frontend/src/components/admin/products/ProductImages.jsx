import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import ImageCropper from "../../common/admin/ImageCropper";
import ImagePreviewModal from "../../common/admin/ImagePreviewModal";
import ConfirmDialog from "../../common/ConfirmDialog";
import SortableImageItem from "./SortableImageItem";

import {
    getProductColours,
    getProductColourImages,
    uploadProductColourImage,
    updateProductColourImage,
    deleteProductColourImage,
    reorderProductColourImages,
} from "../../../services/AdminProductService/AdminProductService";

import {
    DndContext,
    closestCenter,
    PointerSensor,
    useSensor,
    useSensors,
} from "@dnd-kit/core";

import {
    SortableContext,
    useSortable,
    rectSortingStrategy,
    arrayMove,
} from "@dnd-kit/sortable";

import { CSS } from "@dnd-kit/utilities";

const ProductImages = ({ productId }) => {
    const [colours, setColours] = useState([]);
    const [selectedColour, setSelectedColour] = useState(null);
    const [images, setImages] = useState([]);
    const [imageToDelete, setImageToDelete] = useState(null);

    const [selectedImage, setSelectedImage] = useState(null);
    const [showCropper, setShowCropper] = useState(false);
    const [croppedFile, setCroppedFile] = useState(null);
    const [showPreview, setShowPreview] = useState(false);
    const [croppedPreviewUrl, setCroppedPreviewUrl] = useState(null);
    const [previewImage, setPreviewImage] = useState(null);

    const [deletingImage, setDeletingImage] = useState(false);

    const [loadingColours, setLoadingColours] = useState(true);
    const [loadingImages, setLoadingImages] = useState(false);
    const [uploading, setUploading] = useState(false);


    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8,
            },
        })
    );

    const fetchColours = useCallback(async () => {
        try {
            setLoadingColours(true);

            const response = await getProductColours(productId);
            const results = response.data.results || [];

            setColours(results);

            if (results.length > 0) {
                setSelectedColour(results[0]);
            }
        } catch (error) {
            console.error("Failed to fetch product colours:", error);
            toast.error("Unable to load product colours.");
        } finally {
            setLoadingColours(false);
        }
    }, [productId]);

    const fetchImages = useCallback(async () => {
        if (!selectedColour) return;

        try {
            setLoadingImages(true);

            const response = await getProductColourImages(selectedColour.id);

            setImages(response.data.results || []);
        } catch (error) {
            console.error("Failed to fetch product colour images:", error);
            toast.error("Unable to load product images.");
        } finally {
            setLoadingImages(false);
        }
    }, [selectedColour]);


    const handleDragEnd = async ({ active, over }) => {
        if (!over || active.id === over.id) return;

        const oldImages = images;

        const oldIndex = images.findIndex(
            (image) => image.id === active.id
        );

        const newIndex = images.findIndex(
            (image) => image.id === over.id
        );

        if (oldIndex === -1 || newIndex === -1) return;

        const reorderedImages = arrayMove(
            images,
            oldIndex,
            newIndex
        ).map((image, index) => ({
            ...image,
            display_order: index,
        }));

        // Update the gallery immediately.
        setImages(reorderedImages);

        try {
            await reorderProductColourImages(
                selectedColour.id,
                reorderedImages.map((image) => image.id)
            );

            toast.success("Image order updated successfully.");
        } catch (error) {
            console.error("Failed to reorder product images:", error);

            // Restore the previous order if saving fails.
            setImages(oldImages);

            toast.error(
                error.response?.data?.message ||
                "Unable to update image order."
            );
        }
    };

    useEffect(() => {
        fetchColours();
    }, [fetchColours]);

    useEffect(() => {
        fetchImages();
    }, [fetchImages]);


    useEffect(() => {
        if (!croppedFile) {
            setCroppedPreviewUrl(null);
            return;
        }

        const previewUrl = URL.createObjectURL(croppedFile);

        setCroppedPreviewUrl(previewUrl);

        return () => {
            URL.revokeObjectURL(previewUrl);
        };
    }, [croppedFile]);


    const handleImageSelect = (event) => {
        const file = event.target.files?.[0];

        if (!file) return;

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            toast.error("Only JPEG, PNG, and WEBP images are allowed.");
            event.target.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            toast.error("Image size must not exceed 5 MB.");
            event.target.value = "";
            return;
        }

        const imageUrl = URL.createObjectURL(file);

        setSelectedImage(imageUrl);
        setShowCropper(true);

        event.target.value = "";
    };


    const handleCropComplete = (file) => {
        setCroppedFile(file);
        setShowCropper(false);
        setShowPreview(true);
    };

    const handleConfirmUpload = async () => {
        if (!croppedFile || !selectedColour) return;

        const formData = new FormData();

        formData.append("product_colour", selectedColour.id);
        formData.append("image", croppedFile);

        try {
            setUploading(true);

            await uploadProductColourImage(formData);

            toast.success("Product image uploaded successfully.");
            
            if (selectedImage) {
                URL.revokeObjectURL(selectedImage);
            }

            setSelectedImage(null);
            setCroppedFile(null);
            setShowPreview(false);

            await fetchImages();
        } catch (error) {
            console.error("Failed to upload product image:", error);

            const message =
                error.response?.data?.image?.[0] ||
                error.response?.data?.detail ||
                error.response?.data?.message ||
                "Unable to upload product image.";

            toast.error(message);
        } finally {
            setUploading(false);
        }
    };

    const handleSetPrimary = async (imageId) => {
        try {
            await updateProductColourImage(imageId, {
                is_primary: true,
            });

            toast.success("Primary image updated successfully.");

            await fetchImages();
        } catch (error) {
            console.error("Failed to update primary image:", error);

            const message =
                error.response?.data?.detail ||
                error.response?.data?.message ||
                error.response?.data?.is_primary?.[0] ||
                "Unable to update primary image.";

            toast.error(message);
        }
    };


    const handleDeleteImage = async () => {
        if (!imageToDelete) return;

        try {
            setDeletingImage(true);

            await deleteProductColourImage(imageToDelete.id);

            toast.success("Product image deleted successfully.");

            setImageToDelete(null);

            await fetchImages();
        } catch (error) {
            console.error("Failed to delete product image:", error);

            const message =
                error.response?.data?.detail ||
                error.response?.data?.message ||
                "Unable to delete product image.";

            toast.error(message);
        } finally {
            setDeletingImage(false);
        }
    };


    const handleCancelUpload = () => {
        if (selectedImage) {
            URL.revokeObjectURL(selectedImage);
        }

        setSelectedImage(null);
        setCroppedFile(null);
        setShowCropper(false);
        setShowPreview(false);
    };

    return (
        <div className="space-y-6">

            <section className="rounded-sm border border-gray-200 bg-white p-6">
                <h2 className="font-heading text-lg font-bold text-gray-900">
                    Select Product Colour
                </h2>

                {loadingColours ? (
                    <p className="mt-4 text-sm text-gray-500">
                        Loading colours...
                    </p>
                ) : colours.length === 0 ? (
                    <p className="mt-4 text-sm text-gray-500">
                        No colours assigned to this product yet.
                    </p>
                ) : (
                    <div className="mt-4 flex flex-wrap gap-3">
                        {colours.map((colour) => (
                            <button
                                key={colour.id}
                                type="button"
                                disabled={uploading || showCropper || showPreview}
                                onClick={() => setSelectedColour(colour)}
                                className={`rounded-sm border px-4 py-2 text-sm ${
                                    selectedColour?.id === colour.id
                                        ? "border-gray-900 bg-gray-100 font-semibold"
                                        : "border-gray-300 hover:bg-gray-50"
                                }`}
                            >
                                {colour.colour_name}
                            </button>
                        ))}
                    </div>
                )}
            </section>

            {selectedColour && (
                <section className="rounded-sm border border-gray-200 bg-white p-6">
                    <div className="flex items-center justify-between">
                        <h2 className="font-heading text-lg font-bold text-gray-900">
                            {selectedColour.colour_name} Images
                        </h2>

                        <label className="cursor-pointer rounded-sm bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800">
                            Upload Image

                            <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handleImageSelect}
                                className="hidden"
                            />
                        </label>
                    </div>

                    {loadingImages ? (
                        <p className="mt-4 text-sm text-gray-500">
                            Loading images...
                        </p>
                    ) : images.length === 0 ? (
                        <p className="mt-4 text-sm text-gray-500">
                            No images uploaded for this colour yet.
                        </p>
                    ) : (
                            <div className="mt-6">
                                <p className="mb-4 text-sm text-gray-500">
                                    {images.length} image(s) uploaded.
                                </p>

                                <DndContext
                                    sensors={sensors}
                                    collisionDetection={closestCenter}
                                    onDragEnd={handleDragEnd}
                                >
                                    <SortableContext
                                        items={images.map((image) => image.id)}
                                        strategy={rectSortingStrategy}
                                    >
                                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                                            {images.map((image) => (
                                                <SortableImageItem
                                                    key={image.id}
                                                    id={image.id}
                                                >
                                                    <div className="relative overflow-hidden rounded-sm border border-gray-200 bg-white">
                                                        <button
                                                            type="button"
                                                            onClick={() => setPreviewImage(image)}
                                                            className="block w-full cursor-zoom-in"
                                                        >
                                                            <img
                                                                src={image.image_url}
                                                                alt={`${selectedColour.colour_name} product`}
                                                                className="aspect-square w-full object-cover"
                                                            />
                                                        </button>

                                                        {image.is_primary && (
                                                            <span className="absolute left-2 top-2 rounded-sm bg-black px-2 py-1 text-xs font-semibold text-white">
                                                                Primary
                                                            </span>
                                                        )}

                                                        <div className="border-t border-gray-100 px-3 py-3">
                                                            <p className="text-xs text-gray-500">
                                                                Position: {image.display_order + 1}
                                                            </p>

                                                            <div className="mt-2">
                                                                {!image.is_primary ? (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleSetPrimary(image.id)}
                                                                        className="w-full rounded-sm border border-gray-300 px-2 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                                                                    >
                                                                        Set as Primary
                                                                    </button>
                                                                ) : (
                                                                    <div className="h-[34px]" />
                                                                )}
                                                            </div>

                                                            <button
                                                                type="button"
                                                                onClick={() => setImageToDelete(image)}
                                                                className="mt-2 w-full rounded-sm border border-red-300 px-2 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                                                            >
                                                                Delete Image
                                                            </button>
                                                        </div>
                                                    </div>
                                                </SortableImageItem>
                                            ))}
                                        </div>
                                    </SortableContext>
                                </DndContext>
                            </div>
                        )}
                </section>
            )}

            {showCropper && selectedImage && (
                <ImageCropper
                    image={selectedImage}
                    onCancel={handleCancelUpload}
                    onCropComplete={handleCropComplete}
                />
            )}


            {showPreview && croppedPreviewUrl && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
                    <div className="w-full max-w-lg rounded-sm bg-white p-6">
                        <h2 className="font-heading text-lg font-bold text-gray-900">
                            Preview Product Image
                        </h2>

                        <p className="mt-2 text-sm text-gray-500">
                            Review the cropped image before uploading.
                        </p>

                        <div className="mt-5 flex justify-center">
                            <img
                                src={croppedPreviewUrl}
                                alt="Cropped product preview"
                                className="h-72 w-72 rounded-sm border border-gray-200 object-contain"
                            />
                        </div>

                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={handleCancelUpload}
                                disabled={uploading}
                                className="rounded-sm border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                            >
                                Cancel Upload
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowPreview(false);
                                    setCroppedFile(null);
                                    setShowCropper(true);
                                }}
                                disabled={uploading}
                                className="rounded-sm border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                            >
                                Adjust Crop
                            </button>

                            <button
                                type="button"
                                onClick={handleConfirmUpload}
                                disabled={uploading}
                                className="rounded-sm bg-black px-4 py-2 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
                            >
                                {uploading ? "Uploading..." : "Confirm Upload"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <ConfirmDialog
                open={Boolean(imageToDelete)}
                title="Delete Product Image"
                message={`Are you sure you want to delete this image from ${selectedColour?.colour_name}? This action cannot be undone.`}
                confirmLabel="Delete Image"
                busy={deletingImage}
                onCancel={() => setImageToDelete(null)}
                onConfirm={handleDeleteImage}
            />

            <ImagePreviewModal
                image={previewImage}
                colourName={selectedColour?.colour_name}
                onClose={() => setPreviewImage(null)}
            />

        </div>
    );
};

export default ProductImages;
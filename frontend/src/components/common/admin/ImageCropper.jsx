
import { useState } from "react";
import Cropper from "react-easy-crop";
import cropImage from "../../../utils/cropImage";

const ImageCropper = ({ image, onCancel, onCropComplete }) => {
    const [crop, setCrop] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
    const [cropping, setCropping] = useState(false);

    const handleCropComplete = (_, croppedPixels) => {
        setCroppedAreaPixels(croppedPixels);
    };

    const handleCrop = async () => {
        if (!croppedAreaPixels || cropping) return;

        try {
            setCropping(true);

            const croppedFile = await cropImage(image, croppedAreaPixels);

            // Pass the cropped File to the parent component.
            // The parent will show the preview modal.
            onCropComplete(croppedFile);
        } catch (error) {
            console.error("Image cropping failed:", error);
        } finally {
            setCropping(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-xl rounded-sm bg-white p-6">
                <h2 className="font-heading text-lg font-bold text-gray-900">
                    Crop Image
                </h2>

                <div className="relative mt-5 h-80 w-full overflow-hidden bg-gray-900">
                    <Cropper
                        image={image}
                        crop={crop}
                        zoom={zoom}
                        aspect={1}
                        onCropChange={setCrop}
                        onZoomChange={setZoom}
                        onCropComplete={handleCropComplete}
                    />
                </div>

                <div className="mt-5">
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                        Zoom
                    </label>

                    <input
                        type="range"
                        min={1}
                        max={3}
                        step={0.1}
                        value={zoom}
                        onChange={(event) =>
                            setZoom(Number(event.target.value))
                        }
                        className="w-full"
                    />
                </div>

                <div className="mt-6 flex justify-end gap-3">
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={cropping}
                        className="rounded-sm border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        onClick={handleCrop}
                        disabled={!croppedAreaPixels || cropping}
                        className="rounded-sm bg-black px-4 py-2 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
                    >
                        {cropping ? "Cropping..." : "Crop Image"}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ImageCropper;

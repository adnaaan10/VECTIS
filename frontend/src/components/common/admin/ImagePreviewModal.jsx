
const ImagePreviewModal = ({ image, colourName, onClose }) => {
    if (!image) return null;

    return (
        <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
            onClick={onClose}
        >
            <div
                className="relative w-full max-w-3xl rounded-sm bg-white p-5"
                onClick={(event) => event.stopPropagation()}
            >
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="font-heading text-lg font-bold text-gray-900">
                            Image Preview
                        </h2>
                        <p className="mt-1 text-sm text-gray-500">
                            {colourName}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-sm px-3 py-1 text-xl text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                        aria-label="Close image preview"
                    >
                        &times;
                    </button>
                </div>

                <div className="mt-5 flex max-h-[70vh] justify-center overflow-hidden rounded-sm bg-gray-50">
                    <img
                        src={image.image_url}
                        alt={`${colourName} product`}
                        className="max-h-[70vh] max-w-full object-contain"
                    />
                </div>

                <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
                    <span>
                        Position: {image.display_order + 1}
                    </span>

                    {image.is_primary && (
                        <span className="rounded-sm bg-black px-3 py-1 text-xs font-semibold text-white">
                            Primary Image
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ImagePreviewModal;

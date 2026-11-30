
import { useState } from "react";

const ProductImageZoom = ({ imageUrl, alt = "Product image" }) => {
    const [position, setPosition] = useState({ x: 50, y: 50 });
    const [isZooming, setIsZooming] = useState(false);

    const handleMouseMove = (event) => {
        const rect = event.currentTarget.getBoundingClientRect();

        const x = ((event.clientX - rect.left) / rect.width) * 100;
        const y = ((event.clientY - rect.top) / rect.height) * 100;

        setPosition({ x, y });
    };

    return (
        <div
            className="relative aspect-square overflow-hidden rounded-xl bg-gray-100 cursor-zoom-in"
            onMouseEnter={() => setIsZooming(true)}
            onMouseLeave={() => setIsZooming(false)}
            onMouseMove={handleMouseMove}
        >
            {imageUrl && (
                <img
                    src={imageUrl}
                    alt={alt}
                    className="h-full w-full object-cover"
                />
            )}

            {isZooming && imageUrl && (
                <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                        backgroundImage: `url(${imageUrl})`,
                        backgroundRepeat: "no-repeat",
                        backgroundSize: "250%",
                        backgroundPosition: `${position.x}% ${position.y}%`,
                    }}
                />
            )}
        </div>
    );
};

export default ProductImageZoom;

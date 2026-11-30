
import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Loader2,Heart} from "lucide-react";

import { getPublicProductById } from "../../services/PublicCatalogService/publicCatalogService";
import ProductImageZoom from "../../components/common/ProductImageZoom";
import Breadcrumbs from "../../components/common/Breadcrumbs";

const ProductDetailPage = () => {
    const { productId } = useParams();

    const [product, setProduct] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [selectedImage, setSelectedImage] = useState(null);
    const [selectedColour, setSelectedColour] = useState(null);
    const [selectedVariant, setSelectedVariant] = useState(null);
    const [isWishlisted, setIsWishlisted] = useState(false);

    useEffect(() => {
        const fetchProduct = async () => {
            try {
                setLoading(true);
                setError("");
                setProduct(null)

                const data = await getPublicProductById(productId);

                setProduct(data);
            } catch (err) {
                if (err?.response?.status === 404) {
                    setError("This product does not exist or is no longer available.");
                } else {
                    setError("Unable to load this product. Please try again later.");
                }
                
            } finally {
                setLoading(false);
            }
        };

        setSelectedImage(null);
        fetchProduct();
    }, [productId]);

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center">
                <Loader2 className="h-7 w-7 animate-spin text-gray-500" />
            </div>
        );
    }

    if (error || !product) {
        return (
            <main className="flex min-h-[70vh] items-center justify-center px-6">
                <div className="max-w-md text-center">
                    <h1 className="text-2xl font-bold text-gray-900">
                        Product Not Available
                    </h1>

                    <p className="mt-3 text-sm leading-6 text-gray-500">
                        {error || "This product may have been removed or is no longer available."}
                    </p>

                    <Link
                        to="/boots"
                        className="mt-6 inline-flex rounded-full bg-black px-6 py-3 text-sm font-semibold text-white transition hover:bg-gray-800"
                    >
                        Browse Football Boots
                    </Link>
                </div>
            </main>
        );
    }


    const colours = product.colours || [];

    const activeColour =
        colours.find((colour) => colour.id === selectedColour) ||
        colours[0];

    const variants = activeColour?.variants || [];

    const images = activeColour?.images || [];

    const mainImage =
        selectedImage ||
        images.find((image) => image.is_primary)?.image_url ||
        images[0]?.image_url;

    return (
        <main className="min-h-screen bg-white px-6 py-12 lg:px-10">
            <div className="mx-auto max-w-7xl">
                <Breadcrumbs
                    items={[
                        { label: "Home", to: "/" },
                        { label: "Football Boots", to: "/boots" },
                        { label: product.name },
                    ]}
                />

                <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">

                    {/* Product Images */}
                    <div>
                        <ProductImageZoom
                            imageUrl={mainImage}
                            alt={product.name}
                        />

                        <div className="mt-4 grid grid-cols-4 gap-3">
                            {images.map((image) => (
                                <button
                                    key={image.id}
                                    type="button"
                                    onClick={() => setSelectedImage(image.image_url)}
                                    className={`aspect-square overflow-hidden rounded-lg border-2 ${
                                        mainImage === image.image_url
                                            ? "border-black"
                                            : "border-transparent"
                                    }`}
                                >
                                    <img
                                        src={image.image_url}
                                        alt={product.name}
                                        className="h-full w-full object-cover"
                                    />
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Product Information */}
                    <div>
                        <p className="text-sm text-gray-500">
                            {product.brand_name}
                        </p>

                        <div className="mt-2 flex items-start justify-between gap-4">
                            <h1 className="text-3xl font-bold">
                                {product.name}
                            </h1>

                            <button
                                type="button"
                                onClick={() => setIsWishlisted((prev) => !prev)}
                                aria-label={
                                    isWishlisted
                                        ? "Remove from wishlist"
                                        : "Add to wishlist"
                                }
                                className="rounded-full border border-gray-200 p-3 transition hover:bg-gray-100"
                            >
                                <Heart
                                    size={22}
                                    className={
                                        isWishlisted
                                            ? "fill-red-500 text-red-500"
                                            : "text-gray-700"
                                    }
                                />
                            </button>
                        </div>

                        <p className="mt-3 text-sm text-gray-500">
                            {product.model}
                        </p>

                        {/* Pricing */}
                        <div className="mt-6 flex items-center gap-3">
                            <span className="text-2xl font-bold">
                                ₹{Number(product.selling_price).toLocaleString("en-IN")}
                            </span>

                            {Number(product.regular_price) > Number(product.selling_price) && (
                                <>
                                    <span className="text-lg text-gray-400 line-through">
                                        ₹{Number(product.regular_price).toLocaleString("en-IN")}
                                    </span>

                                    <span className="rounded bg-red-50 px-2 py-1 text-sm font-semibold text-red-600">
                                        {product.discount_percentage}% OFF
                                    </span>
                                </>
                            )}
                        </div>

                        {/* Short Description */}
                        {product.short_description && (
                            <p className="mt-6 text-sm leading-7 text-gray-600">
                                {product.short_description}
                            </p>
                        )}


                        {/* Colour Selection */}
                        <div className="mt-8">
                            <h2 className="text-sm font-semibold">
                                Colour: {activeColour?.colour_name}
                            </h2>

                            <div className="mt-3 flex flex-wrap gap-3">
                                {colours.map((colour) => (
                                    <button
                                        key={colour.id}
                                        type="button"
                                        onClick={() => {
                                            setSelectedColour(colour.id);
                                            setSelectedImage(null);
                                            setSelectedVariant(null);
                                        }}
                                        title={colour.colour_name}
                                        aria-label={colour.colour_name}
                                        className={`h-9 w-9 rounded-full border-2 ${
                                            activeColour?.id === colour.id
                                                ? "border-black ring-2 ring-gray-300 ring-offset-2"
                                                : "border-gray-300"
                                        }`}
                                        style={{ backgroundColor: colour.colour_code }}
                                    />
                                ))}
                            </div>
                        </div>

                        {/* Size Selection */}
                        <div className="mt-8">
                            <h2 className="text-sm font-semibold">
                                Select Size (UK)
                            </h2>

                            <div className="mt-3 grid grid-cols-4 gap-3">
                                {variants.map((variant) => (
                                    <button
                                        key={variant.id}
                                        type="button"
                                        disabled={!variant.is_available}
                                        onClick={() => setSelectedVariant(variant)}
                                        className={`rounded-lg border px-4 py-3 text-sm font-medium transition ${
                                            !variant.is_available
                                                ? "cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400 line-through"
                                                : selectedVariant?.id === variant.id
                                                    ? "border-black bg-black text-white"
                                                    : "border-gray-300 hover:border-black"
                                        }`}
                                    >
                                        UK {variant.size.size_uk}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Selected Variant Details */}
                        {selectedVariant && (
                            <div className="mt-5 space-y-2">
                                <p className="text-lg font-semibold">
                                    ₹{Number(selectedVariant.final_price).toLocaleString("en-IN")}
                                </p>

                                <p className="text-sm text-green-700">
                                    {selectedVariant.available_stock} items available
                                </p>
                            </div>
                        )}

                        {/* Add to Cart */}
                        <button
                            type="button"
                            disabled={!selectedVariant}
                            onClick={() => {
                                if (!selectedVariant) return;

                                console.log("Selected Variant:", selectedVariant.id);
                            }}
                            className="mt-8 w-full rounded-full bg-black px-6 py-4 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-300"
                        >
                            Add to Cart
                        </button>

                        {/* Product Description */}
                        {product.description && (
                            <div className="mt-8 border-t border-gray-200 pt-6">
                                <h2 className="text-lg font-semibold">
                                    Product Description
                                </h2>

                                <p className="mt-3 text-sm leading-7 text-gray-600 whitespace-pre-line">
                                    {product.description}
                                </p>
                            </div>
                        )}

                        {/* Product Specifications */}
                        <div className="mt-8 border-t border-gray-200 pt-6">
                            <h2 className="text-lg font-semibold">
                                Specifications
                            </h2>

                            <dl className="mt-4 space-y-4 text-sm">
                                <div className="flex justify-between gap-4">
                                    <dt className="text-gray-500">Upper Material</dt>
                                    <dd className="font-medium text-gray-900">
                                        {product.upper_material || "—"}
                                    </dd>
                                </div>

                                <div className="flex justify-between gap-4">
                                    <dt className="text-gray-500">Sole Material</dt>
                                    <dd className="font-medium text-gray-900">
                                        {product.sole_material || "—"}
                                    </dd>
                                </div>

                                <div className="flex justify-between gap-4">
                                    <dt className="text-gray-500">Country of Origin</dt>
                                    <dd className="font-medium text-gray-900">
                                        {product.country_of_origin || "—"}
                                    </dd>
                                </div>
                            </dl>
                        </div>
                    </div>

                </div>
            </div>     
        </main>
    );
};

export default ProductDetailPage;

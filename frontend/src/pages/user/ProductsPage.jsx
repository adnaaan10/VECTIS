
import { useEffect, useState, useCallback, useRef } from "react";
import { Loader2, Search, X, SlidersHorizontal } from "lucide-react";

import ProductCard from "../../components/common/ProductCard";
import Pagination from "../../components/common/Pagination";
import CustomDropdown from "../../components/common/CustomDropdown";
import PriceFilter from "../../components/common/PriceFilter";
import SortDropdown from "../../components/common/SortDropdown";
import Breadcrumbs from "../../components/common/Breadcrumbs";
import { useSearchParams } from "react-router-dom";

import {
    getPublicProducts,
    getPublicCategories,
} from "../../services/PublicCatalogService/publicCatalogService";
import { extractErrorMessage } from "../../utils/errors";

const PAGE_SIZE = 9;

const ProductsPage = () => {
    const [searchParams] = useSearchParams();
    const [search, setSearch] = useState(searchParams.get("search") || "");
    const [debouncedSearch, setDebouncedSearch] = useState("");

    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState(searchParams.get("category") || "");
    const [selectedBrand, setSelectedBrand] = useState(searchParams.get("brand") || "");
    const [ordering, setOrdering] = useState("-created_at");

    const [minPrice, setMinPrice] = useState("");
    const [maxPrice, setMaxPrice] = useState("");

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [page, setPage] = useState(1);
    const [count, setCount] = useState(0);

    const requestId = useRef(0);

    useEffect(() => {
        const categoryFromUrl = searchParams.get("category") || "";
        const brandFromUrl = searchParams.get("brand") || "";
        const searchFromUrl = searchParams.get("search") || "";

        setSelectedCategory(categoryFromUrl);
        setSelectedBrand(brandFromUrl);
        setSearch(searchFromUrl);
    }, [searchParams]);

    // Debounce search input
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search.trim());
            setPage(1);
        }, 400);

        return () => clearTimeout(timer);
    }, [search]);

    // Fetch categories
    useEffect(() => {
        const fetchCategories = async () => {
            try {
                const data = await getPublicCategories();
                setCategories(data.results || data);
            } catch (err) {
                console.error("Failed to load categories:", err);
            }
        };

        fetchCategories();
    }, []);

    // Fetch products
    const fetchProducts = useCallback(async () => {
        const currentRequest = ++requestId.current;

        setLoading(true);
        setError("");

        try {
            const data = await getPublicProducts({
                search: debouncedSearch,
                category: selectedCategory,
                brand: selectedBrand,
                min_price: minPrice,
                max_price: maxPrice,
                ordering,
                page,
            });

            if (currentRequest !== requestId.current) return;

            const results = data.results || [];

            setProducts(results);
            setCount(data.count || 0);

            if (results.length === 0 && page > 1) {
                setPage(page - 1);
            }
        } catch (err) {
            if (currentRequest !== requestId.current) return;

            const message = extractErrorMessage(
                err,
                "Failed to load products."
            );

            setError(message);
        } finally {
            if (currentRequest === requestId.current) {
                setLoading(false);
            }
        }
    }, [
        debouncedSearch,
        selectedCategory,
        selectedBrand,
        minPrice,
        maxPrice,
        ordering,
        page,
    ]);

    useEffect(() => {
        if (search.trim() !== debouncedSearch) return;

        fetchProducts();
    }, [search, debouncedSearch, fetchProducts]);

    // Reset pagination when filters change
    useEffect(() => {
        setPage(1);
    }, [selectedCategory, selectedBrand, minPrice, maxPrice, ordering]);

    return (
        <main className="min-h-screen bg-white px-6 py-16 lg:px-10">

            <Breadcrumbs
                items={[
                    { label: "Home", to: "/" },
                    { label: "Football Boots" },
                ]}
            />

            {/* Page heading and search */}
            <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">

                {/* Heading - Left */}
                <div>
                    <h1 className="font-heading text-4xl font-bold">
                        FOOTBALL BOOTS
                    </h1>

                    <p className="mt-3 text-sm text-gray-500">
                        Explore our collection of football boots.
                    </p>
                </div>

                {/* Search - Right */}
                <div className="relative w-full md:max-w-xl md:flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

                    <input
                        type="text"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search by product, model or brand..."
                        className="w-full rounded-sm border border-gray-300 py-3 pl-9 pr-9 text-sm outline-none focus:border-black"
                    />

                    {search && (
                        <button
                            type="button"
                            onClick={() => setSearch("")}
                            aria-label="Clear search"
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                </div>
            </div>

            {/* Results count and sorting */}
            <div className="mb-6 flex flex-col gap-4 border-b border-gray-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-gray-500">
                    {count} products
                </p>

                <SortDropdown
                    value={ordering}
                    onChange={setOrdering}
                />
            </div>

            {/* Sidebar and products */}
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">

                {/* Filter sidebar */}
                <aside className="space-y-6">

                    <div className="flex items-center gap-2 border-b border-gray-200 pb-4">
                        <SlidersHorizontal className="h-4 w-4" />

                        <h2 className="text-sm font-bold uppercase tracking-wider">
                            Filters
                        </h2>
                    </div>

                    {/* Category filter */}
                    <section className="space-y-3">
                        <h3 className="text-sm font-semibold text-gray-900">
                            Category
                        </h3>

                        <CustomDropdown
                            value={selectedCategory}
                            onChange={setSelectedCategory}
                            placeholder="All Categories"
                            options={[
                                { value: "", label: "All Categories" },
                                ...categories.map((category) => ({
                                    value: category.id,
                                    label: category.name,
                                })),
                            ]}
                        />
                    </section>

                    <div className="border-b border-gray-200" />

                    {/* Price filter */}
                    <PriceFilter
                        minPrice={minPrice}
                        maxPrice={maxPrice}
                        onApply={({ min_price, max_price }) => {
                            setMinPrice(min_price);
                            setMaxPrice(max_price);
                        }}
                    />
                </aside>

                {/* Products section */}
                <section className="min-w-0">

                    {error ? (
                        <div className="rounded-sm border border-red-200 bg-red-50 p-6 text-center">
                            <p className="text-sm font-semibold text-red-700">
                                {error}
                            </p>

                            <button
                                type="button"
                                onClick={fetchProducts}
                                className="mt-3 rounded-sm bg-black px-4 py-2 text-[11px] font-bold uppercase tracking-widest text-white"
                            >
                                Retry
                            </button>
                        </div>
                    ) : loading ? (
                        <div className="flex items-center justify-center py-24 text-gray-500">
                            <Loader2 className="h-6 w-6 animate-spin" />
                        </div>
                    ) : products.length === 0 ? (
                        <p className="py-12 text-center text-sm text-gray-500">
                            No products found.
                        </p>
                    ) : (
                        <>
                            {/* Product cards */}
                            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                                {products.map((product) => (
                                    <ProductCard
                                        key={product.id}
                                        product={product}
                                    />
                                ))}
                            </div>

                            {/* Pagination */}
                            <div className="mt-8">
                                <Pagination
                                    page={page}
                                    totalPages={Math.ceil(count / PAGE_SIZE)}
                                    count={count}
                                    pageSize={PAGE_SIZE}
                                    label="products"
                                    onChange={(newPage) => {
                                        if (
                                            newPage >= 1 &&
                                            newPage <= Math.ceil(count / PAGE_SIZE)
                                        ) {
                                            setPage(newPage);
                                        }
                                    }}
                                />
                            </div>
                        </>
                    )}
                </section>
            </div>
        </main>
    );
};

export default ProductsPage;

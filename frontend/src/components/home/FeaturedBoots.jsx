
import { useEffect, useState } from "react";
import ProductCard from "../common/ProductCard";
import { getPublicProducts } from "../../services/PublicCatalogService/publicCatalogService";

const FeaturedBoots = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchFeaturedProducts = async () => {
      try {
        const data = await getPublicProducts();
        const featuredProducts = data.results.filter(
          (product) => product.is_featured
        );

        setProducts(featuredProducts.slice(0, 4));
      } catch (error) {
        console.error("Failed to load featured products:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchFeaturedProducts();
  }, []);

  return (
    <section className="bg-neutral-50 px-6 py-20 lg:px-10">
      <h2 className="mb-12 font-heading text-4xl font-bold">
        FEATURED BOOTS
      </h2>

      {loading ? (
        <p className="text-sm text-gray-500">Loading featured boots...</p>
      ) : products.length === 0 ? (
        <p className="text-sm text-gray-500">
          No featured boots available.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
};

export default FeaturedBoots;
  
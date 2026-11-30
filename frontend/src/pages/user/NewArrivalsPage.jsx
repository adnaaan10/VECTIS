
import { useEffect, useState } from "react";
import ProductCard from "../../components/common/ProductCard";
import { getPublicProducts } from "../../services/PublicCatalogService/publicCatalogService";
import Breadcrumbs from "../../components/common/Breadcrumbs";

const NewArrivalsPage = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchNewArrivals = async () => {
      try {
        const data = await getPublicProducts({
          ordering: "-created_at",
        });

        setProducts(data.results);
      } catch (error) {
        console.error("Failed to load new arrivals:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchNewArrivals();
  }, []);

  return (
    <main className="min-h-screen bg-white px-6 py-16 lg:px-10">
      
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "New Arrivals" },
        ]}
      />

      <div className="mb-12">
        <h1 className="font-heading text-4xl font-bold">
          FRESH ON THE PITCH
        </h1>

        <p className="mt-3 text-sm text-gray-500">
          Discover the latest football boots added to our collection.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-gray-500">
          Loading new arrivals...
        </p>
      ) : products.length === 0 ? (
        <p className="text-sm text-gray-500">
          No new arrivals available.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </main>
  );
};

export default NewArrivalsPage;

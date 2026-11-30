
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import ProductCard from "../common/ProductCard";
import { getPublicProducts } from "../../services/PublicCatalogService/publicCatalogService";

const FreshOnThePitch = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchNewArrivals = async () => {
      try {
        const data = await getPublicProducts({
          ordering: "-created_at",
        });

        setProducts(data.results.slice(0, 4));
      } catch (error) {
        console.error("Failed to load new arrivals:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchNewArrivals();
  }, []);

  return (
    <section className="bg-neutral-50 px-6 py-20 lg:px-10">
      <div className="mb-12 flex items-end justify-between">
        <h2 className="font-heading text-4xl font-bold">
          FRESH ON THE PITCH
        </h2>

        <Link
          to="/new-arrivals"
          className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-widest transition-all hover:gap-2"
        >
          View All
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      {loading ? (
        <p className="text-sm text-gray-500">Loading new arrivals...</p>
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
    </section>
  );
};

export default FreshOnThePitch;


import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { getPublicBrands } from "../../services/PublicCatalogService/publicCatalogService";

const BrandSection = () => {
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBrands = async () => {
      try {
        const data = await getPublicBrands();
        setBrands(data);
      } catch (error) {
        console.error("Failed to load brands:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchBrands();
  }, []);

  const getBrandVisibility = (index) => {
    if (index >= 5) return "hidden";
    if (index >= 3) return "hidden lg:flex";
    if (index >= 2) return "hidden sm:flex";
    return "flex";
  };

  return (
    <section className="bg-white px-6 py-20 lg:px-10">
      <div className="mb-12 flex items-center justify-between">
        <h2 className="font-heading text-4xl font-bold">
          SHOP YOUR FAVOURITE BRAND
        </h2>

        <Link
          to="/brands"
          className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider hover:gap-3 transition-all"
        >
          View All Brands
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {loading ? (
        <p className="text-sm text-gray-500">Loading brands...</p>
      ) : brands.length === 0 ? (
        <p className="text-sm text-gray-500">No brands available.</p>
      ) : (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
          {brands.map((brand, index) => (
            <Link
              key={brand.id}
              to={`/boots?brand=${brand.id}`}
              className={`${getBrandVisibility(index)} group flex-col items-center justify-center gap-4 rounded-sm border border-gray-200 bg-white p-8 transition-all duration-300 hover:-translate-y-1 hover:border-black hover:shadow-md`}
            >
              {brand.logo_url ? (
                <img
                  src={brand.logo_url}
                  alt={`${brand.name} logo`}
                  className="h-16 w-full object-contain"
                />
              ) : (
                <span className="font-heading text-lg font-bold">
                  {brand.name}
                </span>
              )}

              <span className="font-heading text-sm font-bold">
                {brand.name}
              </span>

              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          ))}
        </div>
      )}
    </section>
  );
};

export default BrandSection;

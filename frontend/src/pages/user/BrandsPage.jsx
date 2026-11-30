
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { getPublicBrands } from "../../services/PublicCatalogService/publicCatalogService";
import Breadcrumbs from "../../components/common/Breadcrumbs";

const BrandsPage = () => {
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

  return (
    <main className="min-h-screen bg-white px-6 py-16 lg:px-10">
      
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Brands" },
        ]}
      />

      <div className="mb-12">
        <h1 className="font-heading text-4xl font-bold">
          SHOP BY BRAND
        </h1>
        <p className="mt-3 text-sm text-gray-500">
          Explore football boots from your favourite brands.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-gray-500">Loading brands...</p>
      ) : brands.length === 0 ? (
        <p className="text-sm text-gray-500">No brands available.</p>
      ) : (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
          {brands.map((brand) => (
            <Link
              key={brand.id}
              to={`/boots?brand=${brand.id}`}
              className="group flex flex-col items-center justify-center gap-4 rounded-sm border border-gray-200 bg-white p-8 transition-all duration-300 hover:-translate-y-1 hover:border-black hover:shadow-md"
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
    </main>
  );
};

export default BrandsPage;


import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import SmartImage from "../../components/common/SmartImage";
import Breadcrumbs from "../../components/common/Breadcrumbs";
import { getPublicCategories } from "../../services/PublicCatalogService/publicCatalogService";

const CategoriesPage = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const data = await getPublicCategories();
        setCategories(data);
      } catch (error) {
        console.error("Failed to load categories:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchCategories();
  }, []);

  return (
    <main className="min-h-screen bg-white px-6 py-16 lg:px-10">
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Categories" },
        ]}
      />

      <div className="mb-12">
        <h1 className="font-heading text-4xl font-bold">
          SHOP BY SURFACE
        </h1>

        <p className="mt-3 text-sm text-gray-500">
          Find the right football boots for your playing surface.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-gray-500">Loading categories...</p>
      ) : categories.length === 0 ? (
        <p className="text-sm text-gray-500">
          No categories available.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((category) => (
            <Link
              key={category.id}
              to={`/boots?category=${category.id}`}
              className="group flex flex-col overflow-hidden rounded-sm border border-gray-200 transition-all duration-300 hover:-translate-y-1 hover:border-black hover:shadow-md"
            >
              <SmartImage
                src={category.image_url}
                alt={category.name}
                label={category.name}
                className="aspect-square w-full object-cover"
              />

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-heading text-base font-bold">
                    {category.name}
                  </h2>

                  <span className="text-xs text-gray-400">
                    {category.code}
                  </span>
                </div>

                <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-gray-500">
                  {category.description}
                </p>

                <div className="mt-auto flex items-center gap-2 pt-5 text-xs font-bold uppercase tracking-widest transition-all group-hover:gap-3">
                  Explore Boots
                  <ArrowRight className="h-4 w-4" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
};

export default CategoriesPage;

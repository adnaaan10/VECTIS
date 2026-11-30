
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import SmartImage from "../common/SmartImage";
import { getPublicCategories } from "../../services/PublicCatalogService/publicCatalogService";

const CategorySection = () => {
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

  const getCategoryVisibility = (index) => {
    if (index >= 5) return "hidden";
    if (index >= 3) return "hidden lg:flex";
    if (index >= 2) return "hidden sm:flex";
    return "flex";
  };

  return (
    <section className="bg-white px-6 py-20 lg:px-10">
      <div className="mb-12 flex items-center justify-between">
        <h2 className="font-heading text-4xl font-bold">
          FIND YOUR SURFACE
        </h2>

        <Link
          to="/categories"
          className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider transition-all hover:gap-3"
        >
          View All Categories
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {loading ? (
        <p className="text-sm text-gray-500">Loading categories...</p>
      ) : categories.length === 0 ? (
        <p className="text-sm text-gray-500">
          No categories available.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {categories.map((category, index) => (
            <Link
              key={category.id}
              to={`/boots?category=${category.id}`}
              className={`${getCategoryVisibility(index)} group h-full flex-col overflow-hidden rounded-sm border border-gray-200 transition-all duration-300 hover:-translate-y-1 hover:shadow-md`}
            >
              <SmartImage
                src={category.image_url}
                alt={category.name}
                label={category.name}
                className="aspect-square w-full object-cover"
              />

              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading text-sm font-bold">
                    {category.name}
                  </h3>

                  <span className="text-[10px] text-gray-400">
                    {category.code}
                  </span>
                </div>

                <p className="mt-2 line-clamp-3 min-h-[48px] text-[11px] leading-relaxed text-gray-500">
                  {category.description}
                </p>

                <div className="mt-auto flex items-center gap-1 pt-3 text-[10px] font-bold uppercase tracking-widest transition-all group-hover:gap-2">
                  Explore
                  <ArrowRight className="h-3 w-3" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
};

export default CategorySection;


import { useEffect, useState } from "react";

const PriceFilter = ({ onApply, minPrice = "", maxPrice = "" }) => {
    const [min, setMin] = useState(minPrice);
    const [max, setMax] = useState(maxPrice);

    // Keep local inputs synchronized with applied values
    useEffect(() => {
        setMin(minPrice);
        setMax(maxPrice);
    }, [minPrice, maxPrice]);

    const handleApply = () => {
        onApply({
            min_price: min,
            max_price: max,
        });
    };

    const handleClear = () => {
        setMin("");
        setMax("");

        onApply({
            min_price: "",
            max_price: "",
        });
    };

    return (
        <section className="w-full space-y-4">
            <h3 className="text-sm font-semibold text-gray-900">
                Price Range
            </h3>

            <div className="space-y-3">
                <div>
                    <label className="mb-1.5 block text-xs text-gray-500">
                        Minimum Price
                    </label>

                    <div className="flex items-center rounded-sm border border-gray-300 transition-colors focus-within:border-black">
                        <span className="border-r border-gray-200 px-3 py-2 text-sm text-gray-500">
                            ₹
                        </span>

                        <input
                            type="number"
                            min="0"
                            value={min}
                            onChange={(event) => setMin(event.target.value)}
                            placeholder="Enter minimum"
                            className="w-full min-w-0 px-3 py-2 text-sm outline-none"
                        />
                    </div>
                </div>

                <div>
                    <label className="mb-1.5 block text-xs text-gray-500">
                        Maximum Price
                    </label>

                    <div className="flex items-center rounded-sm border border-gray-300 transition-colors focus-within:border-black">
                        <span className="border-r border-gray-200 px-3 py-2 text-sm text-gray-500">
                            ₹
                        </span>

                        <input
                            type="number"
                            min="0"
                            value={max}
                            onChange={(event) => setMax(event.target.value)}
                            placeholder="Enter maximum"
                            className="w-full min-w-0 px-3 py-2 text-sm outline-none"
                        />
                    </div>
                </div>
            </div>

            <div className="flex items-center gap-3">

                <button
                    type="button"
                    onClick={handleClear}
                    className="text-xs font-semibold text-gray-500 transition-colors hover:text-black"
                >
                    Clear
                </button>

                <button
                    type="button"
                    onClick={handleApply}
                    className="flex-1 rounded-sm bg-black px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-gray-800"
                >
                    Apply
                </button>
            </div>
        </section>
    );
};

export default PriceFilter;

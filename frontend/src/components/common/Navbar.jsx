import { useState } from "react";
import { Link, useLocation, useNavigate  } from "react-router-dom";
import { Search, Heart, ShoppingBag, User, Menu, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { useWishlist } from "../../context/WishlistContext";

const links = [
  { label: "Home", to: "/" },
  { label: "All Boots", to: "/boots" },
  { label: "Brands", to: "/brands" },
  { label: "New Arrivals", to: "/new-arrivals" },
];

const Navbar = () => {
    const [open, setOpen] = useState(false);
    const { pathname } = useLocation();

    const [searchOpen, setSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");

    const {user} = useAuth();
    const { cartCount } = useCart();
    const { wishlistCount } = useWishlist();
    const navigate = useNavigate();

    const handleSearch = (event) => {
      event.preventDefault();

      const query = searchQuery.trim();

      if (!query) return;

      navigate(`/boots?search=${encodeURIComponent(query)}`);

      setSearchOpen(false);
      setSearchQuery("");
      setOpen(false);
    };

  return (
    <header className="sticky top-0 z-50 border-b border-gray-200 bg-white">
      <div className="flex h-16 items-center justify-between px-6 lg:px-10">
        {/* Logo */}
        <Link to="/" className="font-heading text-xl font-bold tracking-widest">
          VECTIS
        </Link>

        {/* Center links */}
        <nav className="hidden items-center gap-8 md:flex">
          {links.map((l) => {
            const active = pathname === l.to;
            return (
              <Link
                key={l.to}
                to={l.to}
                className={`text-[11px] font-semibold uppercase tracking-widest transition-colors ${
                  active ? "text-black" : "text-gray-500 hover:text-black"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        {/* Right icons */}
        <div className="flex items-center gap-4 text-gray-700">
            <button
                type="button"
                aria-label="Open search"
                onClick={() => setSearchOpen((value) => !value)}
                className="hover:text-black"
            >
                {searchOpen ? (
                    <X className="h-5 w-5" />
                ) : (
                    <Search className="h-5 w-5" />
                )}
            </button>
            <Link
                to="/wishlist"
                aria-label="Wishlist"
                className="relative hover:text-black"
            >
                <Heart className="h-5 w-5" />

                {wishlistCount > 0 && (
                    <span className="absolute -right-2 -top-2 flex h-4 w-4 items-center justify-center rounded-full bg-black text-[9px] font-bold text-white">
                        {wishlistCount > 99 ? "99+" : wishlistCount}
                    </span>
                )}
            </Link>
            <Link
                to="/cart"
                aria-label="Cart"
                className="relative hover:text-black"
            >
                <ShoppingBag className="h-5 w-5" />
                {cartCount > 0 && (
                    <span className="absolute -right-2 -top-2 flex h-4 w-4 items-center justify-center rounded-full bg-black text-[9px] font-bold text-white">
                        {cartCount > 99 ? "99+" : cartCount}
                    </span>
                )}
              </Link>
            {user ? (
                <Link
                    to="/account/profile"
                    aria-label="My Account"
                    className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-gray-200 bg-black text-white"
                >
                    {user.avatar_url ? (
                                <img
                                    src={user.avatar_url}
                                    alt="Profile"
                                    className="h-full w-full object-cover"
                                />
                            ) : (
                                <User className="h-4 w-4" />
                            )}
                        </Link>
                    ) : (
                        <Link
                            to="/login"
                            className="text-[10px] font-semibold uppercase tracking-widest text-gray-700 transition-colors hover:text-black"
                        >
                            Login
                        </Link>
            )}

          {/* Mobile toggle */}
          <button className="md:hidden" onClick={() => setOpen((v) => !v)} aria-label="Menu">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {searchOpen && (
            <form
                onSubmit={handleSearch}
                className="border-t border-gray-200 px-6 py-4 lg:px-10"
            >
                <div className="mx-auto flex max-w-3xl gap-3">
                    <input
                        type="text"
                        autoFocus
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                        placeholder="Search boots or brands..."
                        className="min-w-0 flex-1 border-b border-gray-300 py-2 text-sm outline-none focus:border-black"
                    />

                    <button
                        type="submit"
                        disabled={!searchQuery.trim()}
                        className="bg-black px-5 py-2 text-xs font-bold uppercase tracking-widest text-white disabled:opacity-40"
                    >
                        Search
                    </button>
                </div>
            </form>
        )}

      {/* Mobile menu */}
      {open && (
          <nav className="flex flex-col border-t border-gray-200 px-6 py-4 md:hidden">

              {/* Navigation links */}
              {links.map((l) => (
                  <Link
                      key={l.to}
                      to={l.to}
                      onClick={() => setOpen(false)}
                      className={`py-2 text-[11px] font-semibold uppercase tracking-widest ${
                          pathname === l.to
                              ? "text-black"
                              : "text-gray-500"
                      }`}
                  >
                      {l.label}
                  </Link>
              ))}

              {/* Authentication links */}
              <div className="mt-3 border-t border-gray-200 pt-3">

                {user ? (
                        <Link
                            to="/account/profile"
                            onClick={() => setOpen(false)}
                            className="block py-2 text-[11px] font-semibold uppercase tracking-widest text-gray-700"
                        >
                            My Account
                        </Link>
                    ) : (
                        <Link
                            to="/login"
                            onClick={() => setOpen(false)}
                            className="block py-2 text-[11px] font-semibold uppercase tracking-widest text-gray-700"
                        >
                            Login
                        </Link>
                )}

              </div>
          </nav>
      )}
    </header>
  );
};

export default Navbar;
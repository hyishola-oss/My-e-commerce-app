import { ChevronDown, Heart, LayoutDashboard, LogOut, Menu, Package, ShoppingCart, User, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { FREE_DELIVERY_FROM, SITE } from '../../config/site';
import { useApi } from '../../hooks/useApi';
import { useClickOutside } from '../../hooks/misc';
import { formatNaira } from '../../lib/format';
import { productService } from '../../services';
import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';
import { useWishlistStore } from '../../store/wishlistStore';
import { toast } from '../../store/toastStore';
import SearchBar from './SearchBar';

const navClass = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'text-brand-700' : 'text-slate-700 hover:text-brand-700'}`;

function Badge({ n }) {
  if (!n) return null;
  return <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-700 px-1 text-[10px] font-bold text-white">{n > 99 ? '99+' : n}</span>;
}

function CategoriesMenu({ categories }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useClickOutside(close);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:text-brand-700">
        Categories <ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-1 w-64 animate-fade-in rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
          {categories.map((c) => (
            <div key={c.id}>
              <Link onClick={close} to={`/shop?category=${c.slug}`} className="block rounded-lg px-3 py-2 text-sm font-semibold hover:bg-brand-50">{c.name}</Link>
              {c.children.map((k) => (
                <Link key={k.id} onClick={close} to={`/shop?category=${k.slug}`} className="block rounded-lg py-1.5 pl-7 pr-3 text-sm text-slate-600 hover:bg-slate-50 hover:text-brand-700">{k.name}</Link>
              ))}
            </div>
          ))}
          <Link onClick={close} to="/categories" className="mt-1 block border-t border-slate-100 px-3 pb-1 pt-2.5 text-sm font-medium text-brand-700">View all categories →</Link>
        </div>
      )}
    </div>
  );
}

function AccountMenu() {
  const user = useAuthStore((s) => s.user);
  const status = useAuthStore((s) => s.status);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useClickOutside(close);

  if (status !== 'authenticated') {
    return (
      <Link to="/login" className="flex items-center gap-2 rounded-full p-2 text-slate-700 hover:bg-slate-100 sm:px-3" aria-label="Log in">
        <User className="h-5 w-5" /><span className="hidden text-sm font-medium sm:inline">Log in</span>
      </Link>
    );
  }
  const item = 'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-slate-50';
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Account menu" className="flex items-center gap-2 rounded-full p-1.5 hover:bg-slate-100 sm:pr-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 text-sm font-bold text-white">{(user.fullName || user.email)[0].toUpperCase()}</span>
        <span className="hidden max-w-[110px] truncate text-sm font-medium sm:inline">{user.fullName?.split(' ')[0] || 'Account'}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-56 animate-fade-in rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
          <div className="border-b border-slate-100 px-3 pb-2 pt-1"><p className="truncate text-sm font-semibold">{user.fullName}</p><p className="truncate text-xs text-slate-500">{user.email}</p></div>
          <div className="pt-1">
            <Link onClick={close} to="/account" className={item}><User className="h-4 w-4" />My account</Link>
            <Link onClick={close} to="/account/orders" className={item}><Package className="h-4 w-4" />My orders</Link>
            <Link onClick={close} to="/wishlist" className={item}><Heart className="h-4 w-4" />Wishlist</Link>
            {user.role === 'admin' && <Link onClick={close} to="/admin" className={item}><LayoutDashboard className="h-4 w-4" />Admin dashboard</Link>}
            <button className={`${item} text-red-600`} onClick={async () => { close(); await logout(); toast.info('You have been logged out'); navigate('/'); }}>
              <LogOut className="h-4 w-4" />Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const cartCount = useCartStore((s) => s.cart.itemCount);
  const wishCount = useWishlistStore((s) => s.items.length);
  const { data } = useApi(() => productService.categories(), []);
  const categories = data?.categories ?? [];

  useEffect(() => { setMenuOpen(false); }, [location.pathname, location.search]);
  useEffect(() => { document.body.style.overflow = menuOpen ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [menuOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="bg-brand-900 py-1.5 text-center text-xs font-medium text-brand-50">
        Free delivery on orders over {formatNaira(FREE_DELIVERY_FROM)} · Call {SITE.phone}
      </div>
      <div className="container-page flex h-16 items-center gap-3 sm:gap-6">
        <button className="rounded-lg p-2 hover:bg-slate-100 lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu className="h-6 w-6" /></button>
        <Link to="/" className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-brand-800">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-white"><ShoppingCart className="h-[18px] w-[18px]" /></span>
          <span className="hidden sm:inline">{SITE.name}</span>
        </Link>
        <SearchBar className="mx-auto hidden max-w-xl flex-1 md:block" />
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Link to="/wishlist" className="relative rounded-full p-2 text-slate-700 hover:bg-slate-100" aria-label={`Wishlist, ${wishCount} items`}><Heart className="h-5 w-5" /><Badge n={wishCount} /></Link>
          <Link to="/cart" className="relative rounded-full p-2 text-slate-700 hover:bg-slate-100" aria-label={`Cart, ${cartCount} items`}><ShoppingCart className="h-5 w-5" /><Badge n={cartCount} /></Link>
          <AccountMenu />
        </div>
      </div>
      <nav className="hidden border-t border-slate-100 lg:block" aria-label="Main">
        <div className="container-page flex h-11 items-center gap-1">
          <NavLink to="/" end className={navClass}>Home</NavLink>
          <NavLink to="/shop" className={navClass}>Shop</NavLink>
          <CategoriesMenu categories={categories} />
          <NavLink to="/about" className={navClass}>About Us</NavLink>
          <NavLink to="/contact" className={navClass}>Contact Us</NavLink>
          <Link to="/shop?onSale=true" className="ml-auto rounded-lg px-3 py-1.5 text-sm font-semibold text-red-600 hover:bg-red-50">Special offers</Link>
        </div>
      </nav>

      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[85%] max-w-sm animate-slide-in flex-col overflow-y-auto bg-white p-5 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <span className="text-lg font-extrabold text-brand-800">{SITE.name}</span>
              <button onClick={() => setMenuOpen(false)} aria-label="Close menu" className="rounded-lg p-2 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <SearchBar className="mb-5" onDone={() => setMenuOpen(false)} />
            <div className="flex flex-col text-base font-medium">
              {[['/', 'Home'], ['/shop', 'Shop'], ['/categories', 'Categories'], ['/shop?onSale=true', 'Special offers'], ['/about', 'About Us'], ['/contact', 'Contact Us'], ['/wishlist', 'Wishlist'], ['/cart', 'Cart'], ['/account', 'My Account']].map(([to, label]) => (
                <Link key={to} to={to} className="rounded-lg px-3 py-3 hover:bg-slate-50">{label}</Link>
              ))}
            </div>
            {categories.length > 0 && (
              <div className="mt-4 border-t border-slate-100 pt-4">
                <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Shop by category</p>
                {categories.map((c) => <Link key={c.id} to={`/shop?category=${c.slug}`} className="block rounded-lg px-3 py-2.5 text-sm hover:bg-slate-50">{c.name}</Link>)}
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

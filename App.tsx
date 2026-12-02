import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { AdminDashboard } from './components/AdminDashboard';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { Header } from './components/Header';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartItem, Product, STORE_CATEGORIES } from './types/store';
import {
  buildOwnerChatUrl,
  OWNER_WHATSAPP_DISPLAY,
} from './utils/whatsapp';

type CollectionTab = 'all' | 'featured' | 'bestsellers' | 'new';

const CUSTOMER_REVIEWS = [
  {
    id: 'rev-1',
    name: 'Ananya Deshmukh',
    role: 'Interior Architect, Mumbai',
    piece: 'Kaveri Curved Bouclé Sofa',
    quote:
      'Replacing a rigid sectional with the Kaveri sofa transformed our client’s living room acoustic warmth. The solid walnut plinth arrived flawlessly finished, and the WhatsApp coordination made scheduling the 14th-floor lift effortless.',
  },
  {
    id: 'rev-2',
    name: 'Rohan Kulkarni',
    role: 'Principal Product Designer, Bengaluru',
    piece: 'Aravalli Solid Walnut Dining Table',
    quote:
      'After six months of searching for unveneered walnut, Veda Atelier delivered a matched six-seater plank table with zero visible joint gaps. Ordering directly via WhatsApp let us confirm the exact oil finish before dispatch.',
  },
  {
    id: 'rev-3',
    name: 'Meera Nair',
    role: 'Residential Homeowner, Kochi',
    piece: 'Aurelia Walnut Platform Bed',
    quote:
      'Our previous metal-frame bed creaked every night; the Aurelia king platform is completely silent, smells faintly of beeswax, and gives the entire bedroom a calm boutique-hotel proportion.',
  },
];

export default function App() {
  const [activeView, setActiveView] = useState<'store' | 'admin'>('store');
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productsError, setProductsError] = useState('');

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [collectionTab, setCollectionTab] = useState<CollectionTab>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const [pdpState, setPdpState] = useState<{
    product: Product | null;
    color?: string;
  }>({ product: null });

  const [toastMessage, setToastMessage] = useState('');

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    setProductsError('');
    try {
      const res = await fetch('/api/products');
      const data = await res.json();
      if (!res.ok) {
        setProductsError(data.error || 'Could not load furniture collection.');
        return;
      }
      setProducts(data.products || []);
    } catch {
      setProductsError('Unable to connect to the showroom catalog.');
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? '' : prev));
    }, 2600);
  };

  const handleAddToCart = (
    product: Product,
    selectedColor: string,
    quantity = 1
  ) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (it) =>
          it.product.id === product.id && it.selectedColor === selectedColor
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(25, next[idx].quantity + quantity),
        };
        return next;
      }
      return [...prev, { product, selectedColor, quantity }];
    });
    showToast(`Added ${product.name} to your bag`);
  };

  const handleBuyNow = (
    product: Product,
    selectedColor: string,
    quantity = 1
  ) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (it) =>
          it.product.id === product.id && it.selectedColor === selectedColor
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(25, next[idx].quantity + quantity),
        };
        return next;
      }
      return [...prev, { product, selectedColor, quantity }];
    });
    setCartOpen(false);
    setCheckoutOpen(true);
  };

  const handleUpdateCartQty = (
    productId: number,
    selectedColor: string,
    delta: number
  ) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (
            item.product.id === productId &&
            item.selectedColor === selectedColor
          ) {
            const nextQty = item.quantity + delta;
            return nextQty > 0 ? { ...item, quantity: Math.min(25, nextQty) } : null;
          }
          return item;
        })
        .filter((item): item is CartItem => item !== null)
    );
  };

  const handleRemoveCartItem = (productId: number, selectedColor: string) => {
    setCart((prev) =>
      prev.filter(
        (item) =>
          !(
            item.product.id === productId &&
            item.selectedColor === selectedColor
          )
      )
    );
  };

  const handleNavigateView = (view: 'store' | 'admin', sectionId?: string) => {
    setActiveView(view);
    if (view === 'store' && sectionId) {
      setTimeout(() => {
        if (sectionId === 'top') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          document
            .getElementById(sectionId)
            ?.scrollIntoView({ behavior: 'smooth' });
        }
      }, 60);
    } else if (view === 'admin') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesCategory =
        selectedCategory === 'All' || product.category === selectedCategory;

      const matchesTab =
        collectionTab === 'all' ||
        (collectionTab === 'featured' && product.isFeatured) ||
        (collectionTab === 'bestsellers' && product.isBestSeller) ||
        (collectionTab === 'new' && product.isNewArrival);

      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        product.shortDescription.toLowerCase().includes(q) ||
        product.material.toLowerCase().includes(q);

      return matchesCategory && matchesTab && matchesSearch;
    });
  }, [products, selectedCategory, collectionTab, searchQuery]);

  const ownerChatUrl = buildOwnerChatUrl();

  return (
    <div id="top" className="min-h-screen bg-[#F8F5F0] text-[#252525]">
      <Header
        cartCount={cartCount}
        activeView={activeView}
        onNavigateView={handleNavigateView}
        onOpenCart={() => setCartOpen(true)}
      />

      {activeView === 'admin' ? (
        <main>
          <AdminDashboard
            onBackToStore={() => handleNavigateView('store', 'top')}
            onProductsChanged={loadProducts}
          />
        </main>
      ) : (
        <main>
          {/* 1. HERO SHOWCASE */}
          <section className="mx-auto max-w-7xl px-4 pt-6 pb-14 sm:px-6 lg:px-8 lg:pt-10 lg:pb-20">
            <div className="relative overflow-hidden rounded-2xl border border-[#3B2920]/10 bg-[#251A14]">
              <img
                src="/src/assets/images/hero_living_room_1796131968213.jpg"
                alt="Sunlit architectural living room furnished with sculptural walnut and bouclé sofa"
                referrerPolicy="no-referrer"
                className="h-[480px] w-full object-cover object-center sm:h-[540px] lg:h-[600px]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#221711]/90 via-[#221711]/55 to-transparent"
              />

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-0 flex flex-col justify-end p-6 sm:p-10 lg:justify-center lg:p-14"
              >
                <div className="max-w-2xl">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D8C3A5]">
                    Handcrafted Solid Timber & Tailored Upholstery
                  </p>
                  <h1
                    style={{ textWrap: 'balance' }}
                    className="font-serif-display mt-3 text-[clamp(2.25rem,4.4vw,3.85rem)] font-semibold leading-[1.08] tracking-tight text-[#F8F5F0]"
                  >
                    Transform Your Home with Timeless Furniture.
                  </h1>
                  <p className="mt-4 max-w-xl text-base leading-relaxed text-[#F8F5F0]/88 sm:text-lg">
                    Discover furniture that combines comfort, quality, and modern design.
                  </p>

                  <div className="mt-7 flex flex-wrap items-center gap-3.5">
                    <a
                      href="#collection"
                      className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-lg bg-[#C49A55] px-6 py-3 text-sm font-semibold text-[#252525] transition-colors hover:bg-[#D5AD69]"
                    >
                      <span>Shop Now</span>
                      <ArrowRight className="h-4 w-4" />
                    </a>
                    <a
                      href={ownerChatUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#F8F5F0]/40 bg-[#251A14]/55 px-5 py-3 text-sm font-semibold text-[#F8F5F0] backdrop-blur-xs transition-colors hover:border-[#F8F5F0] hover:bg-[#251A14]/80"
                    >
                      <MessageCircle className="h-4 w-4 text-[#D8C3A5]" />
                      <span>Contact Owner</span>
                    </a>
                  </div>
                </div>
              </motion.div>
            </div>
          </section>

          {/* 2. PRODUCT COLLECTION & 8 CATEGORIES */}
          <section
            id="collection"
            className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14"
          >
            <div className="flex flex-col justify-between gap-6 border-b border-[#3B2920]/12 pb-6 lg:flex-row lg:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C49A55]">
                  The Showroom Catalog
                </p>
                <h2 className="font-serif-display mt-1.5 text-3xl font-semibold text-[#3B2920] sm:text-4xl">
                  Curated Pieces for Every Room
                </h2>
              </div>

              {/* Collection Spotlight Tabs + Search */}
              <div className="flex flex-wrap items-center gap-3">
                <div
                  role="tablist"
                  aria-label="Collection Highlights"
                  className="inline-flex rounded-lg border border-[#3B2920]/12 bg-white p-1"
                >
                  {(
                    [
                      { id: 'all', label: 'All Pieces' },
                      { id: 'featured', label: 'Featured' },
                      { id: 'bestsellers', label: 'Best Selling' },
                      { id: 'new', label: 'New Arrivals' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={collectionTab === tab.id}
                      onClick={() => setCollectionTab(tab.id)}
                      className={`min-h-[36px] cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                        collectionTab === tab.id
                          ? 'bg-[#3B2920] text-[#F8F5F0]'
                          : 'text-[#252525]/70 hover:text-[#3B2920]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#252525]/45" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search pieces..."
                    aria-label="Search furniture"
                    className="min-h-[42px] w-full rounded-lg border border-[#3B2920]/15 bg-white py-2 pl-9 pr-3 text-sm text-[#252525] focus:border-[#C49A55] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* 8 Category Filter Buttons */}
            <div
              aria-label="Product Categories"
              className="mt-6 flex items-center gap-2 overflow-x-auto pb-2"
            >
              {['All', ...STORE_CATEGORIES].map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`min-h-[40px] shrink-0 cursor-pointer whitespace-nowrap rounded-lg border px-4 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[#3B2920] bg-[#3B2920] text-[#F8F5F0]'
                        : 'border-[#3B2920]/15 bg-white text-[#3B2920] hover:border-[#3B2920]/40 hover:bg-[#EFE9DF]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {/* Product Grid */}
            {loadingProducts ? (
              <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-[420px] animate-pulse rounded-xl border border-[#3B2920]/10 bg-white/70"
                  />
                ))}
              </div>
            ) : productsError ? (
              <div className="mt-8 rounded-xl border border-[#B91C1C]/25 bg-white p-8 text-center">
                <p className="text-sm font-medium text-[#B91C1C]">
                  {productsError}
                </p>
                <button
                  type="button"
                  onClick={loadProducts}
                  className="mt-4 min-h-[40px] cursor-pointer rounded-lg bg-[#3B2920] px-5 py-2 text-xs font-semibold text-[#F8F5F0]"
                >
                  Retry Loading Catalog
                </button>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="mt-8 rounded-xl border border-[#3B2920]/12 bg-white p-12 text-center">
                <h3 className="font-serif-display text-2xl font-semibold text-[#3B2920]">
                  No pieces found in this view
                </h3>
                <p className="mt-2 text-sm text-[#252525]/70">
                  Try clearing your search or switching back to all categories.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('All');
                    setCollectionTab('all');
                    setSearchQuery('');
                  }}
                  className="mt-5 min-h-[42px] cursor-pointer rounded-lg bg-[#3B2920] px-5 py-2.5 text-xs font-semibold text-[#F8F5F0]"
                >
                  Show All Furniture
                </button>
              </div>
            ) : (
              <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onSelectProduct={(prod, color) =>
                      setPdpState({ product: prod, color })
                    }
                    onAddToCart={(prod, color) => handleAddToCart(prod, color, 1)}
                    onBuyNow={(prod, color) => handleBuyNow(prod, color, 1)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* 3. ABOUT US / CRAFTSMANSHIP & CUSTOMER REVIEWS */}
          <section
            id="about"
            className="border-y border-[#3B2920]/10 bg-[#F2ECE2]/70 py-16 lg:py-20"
          >
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-6">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C49A55]">
                    About Veda Atelier
                  </p>
                  <h2 className="font-serif-display mt-2 text-3xl font-semibold leading-tight text-[#3B2920] sm:text-4xl">
                    Built from Kiln-Dried Hardwood to Last Generations
                  </h2>
                  <p className="mt-4 text-base leading-relaxed text-[#252525]/80">
                    Every Veda Atelier piece begins in our joinery workshop with sustainably harvested American walnut, Burmese teak, and honed natural travertine. Rather than masking structural joints with staples or synthetic laminates, our master woodworkers craft interlocking mortise-and-tenon frames tailored to your room’s dimensions and finish preferences.
                  </p>

                  <dl className="mt-8 grid grid-cols-3 gap-4 border-t border-[#3B2920]/15 pt-6">
                    <div>
                      <dt className="text-xs text-[#252525]/65">Structural Warranty</dt>
                      <dd className="font-mono mt-1 text-xl font-semibold tabular-nums text-[#3B2920]">
                        5 Years
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#252525]/65">Delivery Reach</dt>
                      <dd className="font-mono mt-1 text-xl font-semibold tabular-nums text-[#3B2920]">
                        28 Cities
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#252525]/65">Craft Heritage</dt>
                      <dd className="font-mono mt-1 text-xl font-semibold tabular-nums text-[#3B2920]">
                        15+ Yrs
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="lg:col-span-6">
                  <div className="overflow-hidden rounded-2xl border border-[#3B2920]/12 bg-white">
                    <img
                      src="/src/assets/images/product_dining_table_1796131970129.jpg"
                      alt="Artisanal solid dark walnut six-seater dining table crafted by Veda Atelier"
                      referrerPolicy="no-referrer"
                      className="aspect-[4/3] w-full object-cover"
                    />
                  </div>
                </div>
              </div>

              {/* Customer Reviews */}
              <div id="reviews" className="mt-16 border-t border-[#3B2920]/12 pt-14">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C49A55]">
                      Client Homes
                    </p>
                    <h2 className="font-serif-display mt-1.5 text-3xl font-semibold text-[#3B2920]">
                      Verified Customer Reviews
                    </h2>
                  </div>
                  <p className="text-sm text-[#252525]/70">
                    4.9 / 5 average rating across bespoke residential commissions
                  </p>
                </div>

                <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
                  {CUSTOMER_REVIEWS.map((review) => (
                    <blockquote
                      key={review.id}
                      className="flex flex-col justify-between rounded-xl border border-[#3B2920]/10 bg-white p-6"
                    >
                      <p className="text-sm leading-relaxed text-[#252525]/85">
                        “{review.quote}”
                      </p>
                      <footer className="mt-6 border-t border-[#3B2920]/10 pt-4">
                        <p className="text-sm font-semibold text-[#3B2920]">
                          {review.name}
                        </p>
                        <p className="text-xs text-[#252525]/65">
                          {review.role} · {review.piece}
                        </p>
                      </footer>
                    </blockquote>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 4. CONTACT US & DIRECT WHATSAPP OWNER SECTION */}
          <section
            id="contact"
            className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20"
          >
            <div className="grid grid-cols-1 gap-8 rounded-2xl border border-[#3B2920]/12 bg-[#3B2920] p-8 text-[#F8F5F0] sm:p-12 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D8C3A5]">
                  Personal Consultation & Order Desk
                </p>
                <h2 className="font-serif-display mt-2 text-3xl font-semibold sm:text-4xl">
                  Speak Directly with Our Store Owner
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#F8F5F0]/80 sm:text-base">
                  Need fabric swatches, custom table sizing, or delivery scheduling before placing an order? Message our showroom owner directly on WhatsApp for personal assistance.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-6 text-sm text-[#D8C3A5]">
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-[#C49A55]" />
                    <span className="font-mono font-medium">
                      WhatsApp: {OWNER_WHATSAPP_DISPLAY}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-[#C49A55]" />
                    <span>Indiranagar Design District, Bengaluru</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row lg:col-span-5 lg:justify-end">
                <a
                  href={ownerChatUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#C49A55] px-6 py-3 text-sm font-semibold text-[#252525] transition-colors hover:bg-[#D5AD69]"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Chat on WhatsApp</span>
                </a>
                <a
                  href={buildOwnerChatUrl(
                    'Hello, I would like to speak with the Veda Atelier store owner regarding a custom furniture order.'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#D8C3A5]/45 px-6 py-3 text-sm font-semibold text-[#F8F5F0] transition-colors hover:bg-[#4B352A]"
                >
                  <Sparkles className="h-4 w-4 text-[#D8C3A5]" />
                  <span>Contact Owner</span>
                </a>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* FOOTER */}
      <footer className="border-t border-[#3B2920]/12 bg-[#EFE9DF] py-12 text-sm text-[#252525]/80">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
            <div className="md:col-span-2">
              <p className="font-serif-display text-2xl font-semibold text-[#3B2920]">
                Veda Atelier
              </p>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#252525]/70">
                Architectural solid wood furniture, stone coffee tables, and bespoke upholstery delivered across India with personal WhatsApp owner confirmation.
              </p>
              <p className="mt-3 font-mono text-xs text-[#3B2920]">
                Store Owner WhatsApp: {OWNER_WHATSAPP_DISPLAY}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#3B2920]">
                Categories
              </h3>
              <ul className="mt-3 grid grid-cols-2 gap-2 text-xs">
                {STORE_CATEGORIES.map((cat) => (
                  <li key={cat}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat);
                        setCollectionTab('all');
                        handleNavigateView('store', 'collection');
                      }}
                      className="cursor-pointer hover:text-[#3B2920] hover:underline"
                    >
                      {cat}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#3B2920]">
                Connect & Follow
              </h3>
              <ul className="mt-3 space-y-2 text-xs">
                <li>
                  <a
                    href={ownerChatUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#3B2920] hover:underline"
                  >
                    WhatsApp Concierge
                  </a>
                </li>
                <li>
                  <a
                    href="https://instagram.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#3B2920] hover:underline"
                  >
                    Instagram
                  </a>
                </li>
                <li>
                  <a
                    href="https://pinterest.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#3B2920] hover:underline"
                  >
                    Pinterest
                  </a>
                </li>
                <li>
                  <a
                    href="https://facebook.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#3B2920] hover:underline"
                  >
                    Facebook
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#3B2920]/10 pt-6 text-xs text-[#252525]/60">
            <p>© {new Date().getFullYear()} Veda Atelier. All rights reserved.</p>
            <button
              type="button"
              onClick={() => handleNavigateView('admin')}
              className="cursor-pointer font-medium text-[#3B2920] hover:underline"
            >
              Owner Admin Portal
            </button>
          </div>
        </div>
      </footer>

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-xl border border-[#3B2920]/15 bg-[#3B2920] px-4 py-3 text-sm text-[#F8F5F0] shadow-xl"
        >
          <Check className="h-4 w-4 text-[#C49A55]" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => {
              setToastMessage('');
              setCartOpen(true);
            }}
            className="cursor-pointer font-semibold text-[#C49A55] hover:underline"
          >
            View Bag
          </button>
        </div>
      )}

      {/* Modals & Drawers */}
      <ProductDetailModal
        product={pdpState.product}
        initialColor={pdpState.color}
        onClose={() => setPdpState({ product: null })}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onProceedToCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        items={cart}
        onClose={() => setCheckoutOpen(false)}
        onUpdateQuantity={handleUpdateCartQty}
        onClearCart={() => setCart([])}
      />
    </div>
  );
}

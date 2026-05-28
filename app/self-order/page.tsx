"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SelfOrderTopNav from "../../components/self-order/SelfOrderTopNav";
import { supabase } from "../../lib/supabase";

type Product = {
  id: number;
  name: string;
  category: string;
  price: number;
  stock: number;
  description: string;
  image_url?: string | null;
  is_active: boolean;
};

type CartExtra = {
  id: number;
  name: string;
  price: number;
};

type SelfOrderCartItem = {
  cartKey: string;
  product_id: number;
  product_name: string;
  category: string;
  price: number;
  qty: number;
  subtotal: number;
  sauce_option: string;
  extras: CartExtra[];
  notes: string;
  image_url?: string | null;
};

type SelfOrderBanner = {
  id: number;
  title?: string | null;
  subtitle?: string | null;
  image_url?: string | null;
  button_text?: string | null;
  button_link?: string | null;
  sort_order: number;
  is_active: boolean;
};

const sauceOptions = ["Sedang", "Pedas", "Manis"];

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(value);
}

function normalizeName(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function canUseSauce(product: Product) {
  return product.category !== "Minuman";
}

function canUseExtras(product: Product) {
  const name = normalizeName(product.name);

  return (
    product.category !== "Add On" &&
    product.category !== "Minuman" &&
    name !== "kebab oreo" &&
    name !== "burger coklat keju"
  );
}

function createCartKey(
  product: Product,
  sauce: string,
  extras: CartExtra[],
  notes: string
) {
  const extraKey = extras
    .map((extra) => extra.id)
    .sort((a, b) => a - b)
    .join("-");

  return `${product.id}|${sauce}|${extraKey}|${notes.trim().toLowerCase()}`;
}

function getCartFromStorage() {
  if (typeof window === "undefined") return [];

  const rawCart = localStorage.getItem("self_order_cart");

  if (!rawCart) return [];

  try {
    return JSON.parse(rawCart) as SelfOrderCartItem[];
  } catch {
    return [];
  }
}

function saveCartToStorage(cart: SelfOrderCartItem[]) {
  localStorage.setItem("self_order_cart", JSON.stringify(cart));
}

export default function SelfOrderPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [banners, setBanners] = useState<SelfOrderBanner[]>([]);
  const [activeBannerIndex, setActiveBannerIndex] = useState(0);
  const [cart, setCart] = useState<SelfOrderCartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("Semua");
  const [search, setSearch] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedSauce, setSelectedSauce] = useState("Sedang");
  const [selectedExtras, setSelectedExtras] = useState<CartExtra[]>([]);
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState("");

  const fetchProducts = async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("is_active", true)
      .order("category", { ascending: true })
      .order("name", { ascending: true });

    if (error) {
      alert("Gagal mengambil menu: " + error.message);
      setLoading(false);
      return;
    }

    setProducts((data as Product[]) || []);
    setLoading(false);
  };

  const fetchBanners = async () => {
    const { data, error } = await supabase
      .from("self_order_banners")
      .select("*")
      .eq("is_active", true)
      .in("sort_order", [1, 2])
      .order("sort_order", { ascending: true })
      .limit(2);

    if (error) {
      console.error("Gagal mengambil banner self order:", error.message);
      return;
    }

    setBanners((data as SelfOrderBanner[]) || []);
    setActiveBannerIndex(0);
  };

  useEffect(() => {
    fetchProducts();
    fetchBanners();
    setCart(getCartFromStorage());
  }, []);

  useEffect(() => {
    if (banners.length <= 1) return;

    const interval = window.setInterval(() => {
      setActiveBannerIndex((currentIndex) =>
        currentIndex + 1 >= banners.length ? 0 : currentIndex + 1
      );
    }, 4000);

    return () => {
      window.clearInterval(interval);
    };
  }, [banners.length]);

  const categories = useMemo(() => {
    return ["Semua", ...Array.from(new Set(products.map((p) => p.category)))];
  }, [products]);

  const addOnProducts = useMemo(() => {
    return products.filter((product) => product.category === "Add On");
  }, [products]);

  const filteredProducts = useMemo(() => {
    const keyword = search.toLowerCase();

    return products.filter((product) => {
      const matchCategory =
        selectedCategory === "Semua" || product.category === selectedCategory;

      const matchSearch =
        product.name.toLowerCase().includes(keyword) ||
        product.description?.toLowerCase().includes(keyword) ||
        product.category.toLowerCase().includes(keyword);

      return matchCategory && matchSearch;
    });
  }, [products, selectedCategory, search]);

  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.subtotal, 0);

  const openProductModal = (product: Product) => {
    if (product.category === "Minuman") {
      addProductToCart(product, "", [], 1, "");
      return;
    }

    setSelectedProduct(product);
    setSelectedSauce("Sedang");
    setSelectedExtras([]);
    setQty(1);
    setNotes("");
  };

  const toggleExtra = (extra: Product) => {
    setSelectedExtras((prev) => {
      const exists = prev.some((item) => item.id === extra.id);

      if (exists) {
        return prev.filter((item) => item.id !== extra.id);
      }

      return [...prev, { id: extra.id, name: extra.name, price: extra.price }];
    });
  };

  const addProductToCart = (
    product: Product,
    sauce: string,
    extras: CartExtra[],
    selectedQty: number,
    itemNotes: string
  ) => {
    const extraTotal = extras.reduce((sum, extra) => sum + extra.price, 0);
    const itemPrice = product.price + extraTotal;
    const cartKey = createCartKey(product, sauce, extras, itemNotes);

    const newItem: SelfOrderCartItem = {
      cartKey,
      product_id: product.id,
      product_name: product.name,
      category: product.category,
      price: itemPrice,
      qty: selectedQty,
      subtotal: itemPrice * selectedQty,
      sauce_option: sauce,
      extras,
      notes: itemNotes.trim(),
      image_url: product.image_url,
    };

    const nextCart = (() => {
      const existing = cart.find((item) => item.cartKey === cartKey);

      if (existing) {
        return cart.map((item) =>
          item.cartKey === cartKey
            ? {
                ...item,
                qty: item.qty + selectedQty,
                subtotal: item.price * (item.qty + selectedQty),
              }
            : item
        );
      }

      return [...cart, newItem];
    })();

    setCart(nextCart);
    saveCartToStorage(nextCart);
  };

  const handleAddSelectedProduct = () => {
    if (!selectedProduct) return;

    addProductToCart(
      selectedProduct,
      canUseSauce(selectedProduct) ? selectedSauce : "",
      canUseExtras(selectedProduct) ? selectedExtras : [],
      qty,
      notes
    );

    setSelectedProduct(null);
  };

  const renderBannerCard = (banner: SelfOrderBanner, index: number) => {
    const targetLink = banner.button_link?.trim() || "/self-order";
    const isActive = index === activeBannerIndex;

    return (
      <Link
        key={banner.id}
        href={targetLink}
        className={`block overflow-hidden rounded-3xl bg-slate-200 transition-all duration-500 ${
          isActive
            ? "opacity-100 shadow-2xl shadow-red-950/20"
            : "opacity-90 shadow-sm"
        }`}
      >
        <div className="aspect-[16/7] w-full">
          {banner.image_url ? (
            <img
              src={banner.image_url}
              alt="Banner self order"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-slate-200 text-sm font-bold text-slate-400">
              Banner belum diatur
            </div>
          )}
        </div>
      </Link>
    );
  };

  return (
    <main className="min-h-screen bg-slate-50 pb-28">
      <SelfOrderTopNav />

      <section className="mx-auto max-w-6xl px-4 py-6">
        {banners.length > 0 && (
          <div className="mb-6">
            <div className="md:hidden">
              {banners[activeBannerIndex] &&
                renderBannerCard(banners[activeBannerIndex], activeBannerIndex)}
            </div>

            <div className="hidden grid-cols-2 gap-4 md:grid">
              {banners.map((banner, index) => renderBannerCard(banner, index))}
            </div>

            {banners.length > 1 && (
              <div className="mt-4 flex justify-center gap-2">
                {banners.map((banner, index) => (
                  <button
                    key={banner.id}
                    onClick={() => setActiveBannerIndex(index)}
                    className={`h-2 rounded-full transition-all ${
                      activeBannerIndex === index
                        ? "w-8 bg-red-600"
                        : "w-2 bg-slate-300"
                    }`}
                    aria-label={`Banner ${index + 1}`}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mb-5 rounded-2xl bg-white p-4 shadow-sm">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kebab, burger, shawarma..."
            className="mb-4 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
          />

          <div className="flex gap-2 overflow-x-auto">
            {categories.map((category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold transition ${
                  selectedCategory === category
                    ? "bg-red-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl bg-white p-6 text-slate-500 shadow-sm">
            Memuat menu...
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => (
              <button
                key={product.id}
                onClick={() => openProductModal(product)}
                className="group overflow-hidden rounded-3xl bg-white text-left shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
              >
                <div className="relative h-44 bg-slate-100">
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-red-100 to-slate-200 text-5xl">
                      🌯
                    </div>
                  )}

                  <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-slate-700">
                    {product.category}
                  </span>
                </div>

                <div className="p-4">
                  <h3 className="font-black text-slate-900">{product.name}</h3>

                  <p className="mt-1 line-clamp-2 min-h-10 text-sm text-slate-500">
                    {product.description || "Menu tersedia di outlet."}
                  </p>

                  <div className="mt-4 flex items-center justify-between">
                    <p className="text-lg font-black text-red-600">
                      {formatRupiah(product.price)}
                    </p>

                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-red-600 text-xl font-black text-white transition group-hover:scale-110">
                      +
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {totalQty > 0 && (
        <Link
          href="/self-order/keranjang"
          className="fixed bottom-5 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 items-center justify-between rounded-2xl bg-red-600 px-5 py-4 text-white shadow-2xl shadow-red-600/30"
        >
          <div>
            <p className="text-sm font-bold">{totalQty} item di keranjang</p>
            <p className="text-xs text-red-100">Klik untuk checkout</p>
          </div>

          <p className="font-black">{formatRupiah(cartTotal)}</p>
        </Link>
      )}

      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 md:items-center">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-black text-slate-900">
                  {selectedProduct.name}
                </h2>
                <p className="text-sm text-slate-500">
                  {formatRupiah(selectedProduct.price)}
                </p>
              </div>

              <button
                onClick={() => setSelectedProduct(null)}
                className="rounded-full bg-slate-100 px-3 py-1 text-sm font-bold text-slate-600"
              >
                Tutup
              </button>
            </div>

            {canUseSauce(selectedProduct) && (
              <div className="mb-4">
                <p className="mb-2 text-sm font-bold text-slate-700">
                  Pilih Saus
                </p>

                <div className="grid grid-cols-3 gap-2">
                  {sauceOptions.map((sauce) => (
                    <button
                      key={sauce}
                      onClick={() => setSelectedSauce(sauce)}
                      className={`rounded-xl px-3 py-2 text-sm font-bold ${
                        selectedSauce === sauce
                          ? "bg-red-600 text-white"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {sauce}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {canUseExtras(selectedProduct) && (
              <div className="mb-4">
                <p className="mb-2 text-sm font-bold text-slate-700">
                  Pilih Extra
                </p>

                <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
                  {addOnProducts.map((extra) => {
                    const active = selectedExtras.some(
                      (item) => item.id === extra.id
                    );

                    return (
                      <button
                        key={extra.id}
                        onClick={() => toggleExtra(extra)}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-bold ${
                          active
                            ? "bg-red-50 text-red-700 ring-1 ring-red-200"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        <span>{extra.name}</span>
                        <span>{formatRupiah(extra.price)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mb-4">
              <p className="mb-2 text-sm font-bold text-slate-700">Jumlah</p>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setQty((value) => Math.max(1, value - 1))}
                  className="h-10 w-10 rounded-xl bg-slate-100 text-lg font-black"
                >
                  -
                </button>

                <span className="w-10 text-center text-lg font-black">
                  {qty}
                </span>

                <button
                  onClick={() => setQty((value) => value + 1)}
                  className="h-10 w-10 rounded-xl bg-slate-100 text-lg font-black"
                >
                  +
                </button>
              </div>
            </div>

            <div className="mb-5">
              <p className="mb-2 text-sm font-bold text-slate-700">
                Catatan Produk
              </p>

              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: jangan terlalu pedas, saus dipisah..."
                className="min-h-20 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-red-500"
              />
            </div>

            <button
              onClick={handleAddSelectedProduct}
              className="w-full rounded-2xl bg-red-600 py-4 font-black text-white hover:bg-red-500"
            >
              Tambah ke Keranjang
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Role = "kasir" | "admin" | "owner";

type AppUser = {
  id: number;
  full_name: string;
  username: string;
  role: Role;
};

type Product = {
  id: number;
  name: string;
  price: number;
  category: string;
  stock: number;
  description: string;
  image_url?: string;
};

type ExtraItem = {
  id: number;
  name: string;
  price: number;
};

type CartItem = Product & {
  cartKey: string;
  qty: number;
  sauceOption: string;
  extras: ExtraItem[];
  unitPrice: number;
};

type TodaySummary = {
  transactions: number;
  itemsSold: number;
  totalSales: number;
};

const sauceOptions = ["Sedang", "Pedas", "Manis"];

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(value);
}

function generateOrderNumber(type: "Dine In" | "Take Away") {
  const prefix = type === "Dine In" ? "DI" : "TA";
  const date = new Date();
  const yy = date.getFullYear().toString().slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const random = Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, "0");

  return `${prefix}-${yy}${mm}${dd}-${random}`;
}

function normalizeText(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function canUseSauce(product: Product) {
  return product.category !== "Minuman";
}

function canUseExtras(product: Product) {
  const name = normalizeText(product.name);

  return (
    product.category !== "Add On" &&
    product.category !== "Minuman" &&
    name !== "kebab oreo" &&
    name !== "burger coklat keju"
  );
}

function getProductEmoji(product: Product) {
  const emojiMap: Record<string, string> = {
    Kebab: "🥙",
    Burger: "🍔",
    Shawarma: "🌯",
    Minuman: "🥤",
    "Add On": "🍟",
    Promo: "🔥",
    default: "🍽️",
  };

  return emojiMap[product.category] || emojiMap.default;
}

export default function Home() {
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paidAmount, setPaidAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [userLoading, setUserLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("Semua Menu");
  const [searchQuery, setSearchQuery] = useState("");
  const [orderType, setOrderType] = useState<"Dine In" | "Take Away">(
    "Take Away"
  );
  const [orderNumber, setOrderNumber] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "qris" | "debit">(
    "cash"
  );
  const [todaySummary, setTodaySummary] = useState<TodaySummary>({
    transactions: 0,
    itemsSold: 0,
    totalSales: 0,
  });
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedSauce, setSelectedSauce] = useState("Sedang");
  const [selectedExtraIds, setSelectedExtraIds] = useState<number[]>([]);

  const canManage =
    currentUser?.role === "admin" || currentUser?.role === "owner";

  const fetchCurrentUser = async () => {
    setUserLoading(true);

    const response = await fetch("/api/me");

    if (!response.ok) {
      window.location.href = "/login";
      return null;
    }

    const user = (await response.json()) as AppUser;
    setCurrentUser(user);
    setUserLoading(false);

    return user;
  };

  const fetchProducts = async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("is_active", true)
      .order("category", { ascending: true })
      .order("name", { ascending: true });

    if (error) {
      alert("Gagal mengambil produk: " + error.message);
      setLoading(false);
      return;
    }

    setProducts(data || []);
    setLoading(false);
  };

  const fetchTodaySummary = async (user: AppUser) => {
    const startDate = new Date();
    startDate.setHours(0, 0, 0, 0);

    const endDate = new Date();
    endDate.setHours(23, 59, 59, 999);

    let query = supabase
      .from("transactions")
      .select("id,total,cashier_id,transaction_items(qty)")
      .gte("created_at", startDate.toISOString())
      .lte("created_at", endDate.toISOString());

    if (user.role === "kasir") {
      query = query.eq("cashier_id", user.id);
    }

    const { data, error } = await query;

    if (error) {
      setTodaySummary({
        transactions: 0,
        itemsSold: 0,
        totalSales: 0,
      });
      return;
    }

    const rows = data || [];

    const totalSales = rows.reduce((sum, trx) => {
      return sum + Number(trx.total || 0);
    }, 0);

    const itemsSold = rows.reduce((sum, trx) => {
      const items = trx.transaction_items || [];

      const itemQty = items.reduce((itemSum: number, item: { qty: number }) => {
        return itemSum + Number(item.qty || 0);
      }, 0);

      return sum + itemQty;
    }, 0);

    setTodaySummary({
      transactions: rows.length,
      itemsSold,
      totalSales,
    });
  };

  useEffect(() => {
    const init = async () => {
      const user = await fetchCurrentUser();
      await fetchProducts();

      if (user) {
        await fetchTodaySummary(user);
      }
    };

    init();
  }, []);

  useEffect(() => {
    setOrderNumber(generateOrderNumber(orderType));
  }, [orderType]);

  const closeProductOptions = () => {
    setSelectedProduct(null);
    setSelectedSauce("Sedang");
    setSelectedExtraIds([]);
  };

  useEffect(() => {
    if (!selectedProduct) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeProductOptions();
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleEscape);
    };
  }, [selectedProduct]);

  const categories = [
    "Semua Menu",
    ...Array.from(new Set(products.map((product) => product.category))),
  ];

  const addOnProducts = products.filter(
    (product) => product.category === "Add On"
  );

  const filteredProducts = products.filter((product) => {
    const matchCategory =
      selectedCategory === "Semua Menu" ||
      product.category === selectedCategory;

    const keyword = searchQuery.toLowerCase();

    const matchSearch =
      searchQuery === "" ||
      product.name.toLowerCase().includes(keyword) ||
      product.description?.toLowerCase().includes(keyword);

    return matchCategory && matchSearch;
  });

  const openProductOptions = (product: Product) => {
    if (!canUseSauce(product) && !canUseExtras(product)) {
      addConfiguredItem(product, "", []);
      return;
    }

    setSelectedProduct(product);
    setSelectedSauce(canUseSauce(product) ? "Sedang" : "");
    setSelectedExtraIds([]);
  };

  const toggleExtra = (extraId: number) => {
    setSelectedExtraIds((prev) =>
      prev.includes(extraId)
        ? prev.filter((id) => id !== extraId)
        : [...prev, extraId]
    );
  };

  const addConfiguredItem = (
    product: Product,
    sauceOption: string,
    extras: ExtraItem[]
  ) => {
    const extraIdsKey = extras
      .map((extra) => extra.id)
      .sort((a, b) => a - b)
      .join("-");

    const sauceKey = sauceOption || "tanpa-saus";
    const cartKey = `${product.id}-${sauceKey}-${extraIdsKey || "no-extra"}`;
    const extraTotal = extras.reduce((sum, extra) => sum + extra.price, 0);
    const unitPrice = product.price + extraTotal;

    setCart((prev) => {
      const existing = prev.find((item) => item.cartKey === cartKey);

      if (existing) {
        return prev.map((item) =>
          item.cartKey === cartKey ? { ...item, qty: item.qty + 1 } : item
        );
      }

      return [
        ...prev,
        {
          ...product,
          cartKey,
          qty: 1,
          sauceOption,
          extras,
          unitPrice,
        },
      ];
    });
  };

  const handleAddSelectedProduct = () => {
    if (!selectedProduct) return;

    const selectedExtras = addOnProducts
      .filter((extra) => selectedExtraIds.includes(extra.id))
      .map((extra) => ({
        id: extra.id,
        name: extra.name,
        price: extra.price,
      }));

    addConfiguredItem(selectedProduct, selectedSauce, selectedExtras);
    closeProductOptions();
  };

  const increaseQty = (cartKey: string) => {
    setCart((prev) =>
      prev.map((item) =>
        item.cartKey === cartKey ? { ...item, qty: item.qty + 1 } : item
      )
    );
  };

  const decreaseQty = (cartKey: string) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey ? { ...item, qty: item.qty - 1 } : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const removeItem = (cartKey: string) => {
    setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
  };

  const subtotal = cart.reduce(
    (sum, item) => sum + item.unitPrice * item.qty,
    0
  );

  const total = subtotal;
  const change = Number(paidAmount || 0) - total;

  const handleQuickPay = (amount: number) => {
    setPaidAmount(String(amount));
  };

  const handleLogout = async () => {
    await fetch("/api/logout", {
      method: "POST",
    });

    window.location.href = "/login";
  };

  const handleCheckout = async () => {
    if (!currentUser) {
      alert("Session pengguna belum terbaca. Silakan login ulang.");
      window.location.href = "/login";
      return;
    }

    if (cart.length === 0) {
      alert("Keranjang masih kosong.");
      return;
    }

    if (Number(paidAmount) < total) {
      alert("Uang bayar kurang.");
      return;
    }

    const invoiceNo = `INV-${Date.now()}`;

    const { data: transaction, error: transactionError } = await supabase
      .from("transactions")
      .insert({
        invoice_no: invoiceNo,
        total: total,
        paid_amount: Number(paidAmount),
        change_amount: change,
        payment_method: paymentMethod,
        cashier_id: currentUser.id,
        cashier_name: currentUser.full_name,
      })
      .select()
      .single();

    if (transactionError) {
      alert("Gagal menyimpan transaksi: " + transactionError.message);
      return;
    }

    const items = cart.map((item) => ({
      transaction_id: transaction.id,
      product_id: item.id,
      product_name: item.name,
      price: item.unitPrice,
      qty: item.qty,
      subtotal: item.unitPrice * item.qty,
      sauce_option: item.sauceOption || "",
      extras: item.extras,
      notes: "",
    }));

    const { error: itemsError } = await supabase
      .from("transaction_items")
      .insert(items);

    if (itemsError) {
      alert("Gagal menyimpan item transaksi: " + itemsError.message);
      return;
    }

    setCart([]);
    setPaidAmount("");
    window.location.href = `/struk/${transaction.id}`;
  };

  const selectedProductCanUseSauce = selectedProduct
    ? canUseSauce(selectedProduct)
    : false;

  const selectedProductCanUseExtras = selectedProduct
    ? canUseExtras(selectedProduct)
    : false;

  const selectedExtras = addOnProducts.filter((extra) =>
    selectedExtraIds.includes(extra.id)
  );

  const selectedExtraTotal = selectedExtras.reduce(
    (sum, extra) => sum + extra.price,
    0
  );

  const selectedProductTotal = selectedProduct
    ? selectedProduct.price + selectedExtraTotal
    : 0;

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="flex flex-col lg:flex-row">
        <aside className="w-full border-r border-gray-800 bg-gray-900/50 p-5 lg:sticky lg:top-0 lg:min-h-screen lg:w-72">
          <div className="mb-8 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-red-600">
              <span className="text-xl">🌯</span>
            </div>

            <div>
              <h1 className="text-xl font-bold text-white">Kebab House</h1>
              <p className="text-xs text-gray-400">Project Kasir POS</p>
            </div>
          </div>

          <div className="mb-8 space-y-3">
            <details open className="group rounded-2xl bg-gray-800/30 p-3">
              <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold uppercase tracking-wider text-gray-400">
                <span>Menu Kategori</span>
                <span className="transition group-open:rotate-180">⌄</span>
              </summary>

              <ul className="mt-3 space-y-1">
                {categories.map((category) => (
                  <li key={category}>
                    <button
                      onClick={() => setSelectedCategory(category)}
                      className={`flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-left transition-all ${
                        selectedCategory === category
                          ? "bg-orange-600 text-white shadow-lg shadow-orange-600/20"
                          : "text-gray-300 hover:bg-gray-800"
                      }`}
                    >
                      <span className="text-lg">
                        {category === "Semua Menu" && "📋"}
                        {category === "Kebab" && "🥙"}
                        {category === "Burger" && "🍔"}
                        {category === "Shawarma" && "🌯"}
                        {category === "Minuman" && "🥤"}
                        {category === "Add On" && "🍟"}
                        {category === "Promo" && "🔥"}
                        {![
                          "Semua Menu",
                          "Kebab",
                          "Burger",
                          "Shawarma",
                          "Minuman",
                          "Add On",
                          "Promo",
                        ].includes(category) && "🍽️"}
                      </span>

                      <span className="font-medium">{category}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </details>

            {canManage && (
              <details className="group rounded-2xl bg-gray-800/30 p-3">
                <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold uppercase tracking-wider text-gray-400">
                  <span>Pengaturan</span>
                  <span className="transition group-open:rotate-180">⌄</span>
                </summary>

                <div className="mt-3 space-y-2">
                  <a
                    href="/produk"
                    className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-300 hover:bg-gray-800 hover:text-white"
                  >
                    <span>🍱</span>
                    <span>Pengaturan Produk</span>
                  </a>

                  {currentUser?.role === "owner" && (
                    <a
                      href="/pengaturan/pegawai"
                      className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-300 hover:bg-gray-800 hover:text-white"
                    >
                      <span>👥</span>
                      <span>Pegawai</span>
                    </a>
                  )}

                  <a
                    href="/pengaturan/invoice"
                    className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-300 hover:bg-gray-800 hover:text-white"
                  >
                    <span>🧾</span>
                    <span>Pengaturan Invoice</span>
                  </a>

                  <div className="my-2 border-t border-gray-700" />

                  <a
                    href="/export/penjualan"
                    className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-300 hover:bg-gray-800 hover:text-white"
                  >
                    <span>📤</span>
                    <span>Export Data Penjualan</span>
                  </a>

                  <a
                    href="/export/produk-terjual"
                    className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-300 hover:bg-gray-800 hover:text-white"
                  >
                    <span>📦</span>
                    <span>Export Penjualan Produk</span>
                  </a>

                  <a
                    href="/export/produk"
                    className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-300 hover:bg-gray-800 hover:text-white"
                  >
                    <span>🗂️</span>
                    <span>Export Data Produk</span>
                  </a>

                  <div className="my-2 border-t border-gray-700" />

                  <a
                    href="/rekap/harian"
                    className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-300 hover:bg-gray-800 hover:text-white"
                  >
                    <span>📅</span>
                    <span>Rekap Harian</span>
                  </a>

                  <a
                    href="/rekap/bulanan"
                    className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-300 hover:bg-gray-800 hover:text-white"
                  >
                    <span>🗓️</span>
                    <span>Rekap Bulanan</span>
                  </a>
                </div>
              </details>
            )}
          </div>

          <div className="mb-4 rounded-2xl bg-gray-800/50 p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
              👤 Akun Login
            </h3>

            {userLoading ? (
              <p className="text-sm text-gray-400">Memuat akun...</p>
            ) : (
              <div className="space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-gray-400">Nama</span>
                  <span className="text-right font-semibold text-white">
                    {currentUser?.full_name}
                  </span>
                </div>

                <div className="flex justify-between gap-3">
                  <span className="text-gray-400">Role</span>
                  <span className="font-bold uppercase text-orange-400">
                    {currentUser?.role}
                  </span>
                </div>

                <button
                  onClick={handleLogout}
                  className="mt-3 w-full rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-500"
                >
                  🚪 Logout
                </button>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-gray-800/50 p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
              📊 Ringkasan Hari Ini
            </h3>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-400">Transaksi</span>
                <span className="font-semibold">
                  {todaySummary.transactions}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-gray-400">Item Terjual</span>
                <span className="font-semibold">{todaySummary.itemsSold}</span>
              </div>

              <div className="flex justify-between border-t border-gray-700 pt-2">
                <span className="text-gray-400">Total Penjualan</span>
                <span className="font-bold text-orange-400">
                  {formatRupiah(todaySummary.totalSales)}
                </span>
              </div>
            </div>
          </div>
        </aside>

        <main className="flex-1 p-5 lg:p-6">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                🔍
              </span>

              <input
                type="text"
                placeholder="Cari menu (nama atau deskripsi)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-2xl border border-gray-700 bg-gray-800 py-3 pl-11 pr-4 text-white placeholder:text-gray-500 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
              />
            </div>

            <div className="flex gap-2">
              {canManage && (
                <>
                  <a
                    href="/produk"
                    className="rounded-xl bg-gray-800 px-4 py-2.5 text-sm font-semibold text-gray-200 transition hover:bg-gray-700"
                  >
                    🍱 Produk
                  </a>

                  <a
                    href="/riwayat"
                    className="rounded-xl bg-gray-800 px-4 py-2.5 text-sm font-semibold text-gray-200 transition hover:bg-gray-700"
                  >
                    📜 Riwayat
                  </a>
                </>
              )}

              <button
                onClick={handleLogout}
                className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-500"
              >
                🚪 Logout
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex h-96 items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent"></div>
                <p className="text-gray-400">Memuat menu...</p>
              </div>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3">
              {filteredProducts.map((product) => (
                <button
                  key={product.id}
                  onClick={() => openProductOptions(product)}
                  className="group relative overflow-hidden rounded-2xl bg-gray-800/50 text-left transition-all duration-300 hover:-translate-y-1 hover:bg-gray-800 hover:shadow-xl hover:shadow-orange-500/10"
                >
                  <div className="relative h-40 w-full overflow-hidden bg-gradient-to-br from-gray-700 to-gray-800">
                    {product.image_url ? (
                      <div
                        className="h-full w-full bg-cover bg-center transition-transform duration-300 group-hover:scale-105"
                        style={{
                          backgroundImage: `url(${product.image_url})`,
                        }}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-6xl">
                        {getProductEmoji(product)}
                      </div>
                    )}

                    {product.category === "Promo" && (
                      <span className="absolute left-2 top-2 rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-bold uppercase text-black">
                        Promo
                      </span>
                    )}
                  </div>

                  <div className="p-4">
                    <div className="mb-1 flex items-start justify-between gap-2">
                      <h3 className="font-bold text-white">{product.name}</h3>

                      <span className="rounded-full bg-gray-700 px-2 py-0.5 text-[10px] text-gray-300">
                        {product.category}
                      </span>
                    </div>

                    <p className="mb-3 line-clamp-2 text-xs text-gray-400">
                      {product.description ||
                        "Nikmati kelezatan menu spesial kami"}
                    </p>

                    <div className="flex items-center justify-between">
                      <span className="text-lg font-extrabold text-orange-400">
                        {formatRupiah(product.price)}
                      </span>

                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-500 text-white transition group-hover:bg-orange-600">
                        +
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </main>

        <aside className="w-full border-l border-gray-800 bg-gray-900/30 p-5 lg:sticky lg:top-0 lg:h-screen lg:w-96 lg:overflow-y-auto">
          <div className="mb-5 flex gap-3 rounded-2xl bg-gray-800 p-1">
            <button
              onClick={() => setOrderType("Take Away")}
              className={`flex-1 rounded-xl py-2 text-center font-semibold transition ${
                orderType === "Take Away"
                  ? "bg-orange-600 text-white shadow-md"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              🥡 Take Away
            </button>

            <button
              onClick={() => setOrderType("Dine In")}
              className={`flex-1 rounded-xl py-2 text-center font-semibold transition ${
                orderType === "Dine In"
                  ? "bg-orange-600 text-white shadow-md"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              🍽️ Dine In
            </button>
          </div>

          <div className="mb-5 rounded-xl bg-gray-800 p-3 text-center">
            <p className="text-xs text-gray-400">No. Pesanan</p>
            <p className="font-mono text-lg font-bold tracking-wider text-orange-400">
              {orderNumber}
            </p>
          </div>

          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold">Pesanan</h2>
            <span className="rounded-full bg-orange-600 px-2.5 py-0.5 text-xs font-bold">
              {cart.length} item
            </span>
          </div>

          <div className="max-h-[320px] space-y-3 overflow-y-auto pr-1">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-xl bg-gray-800/30 py-10 text-center">
                <span className="text-4xl">🛒</span>
                <p className="text-sm text-gray-400">Keranjang kosong</p>
                <p className="text-xs text-gray-500">Klik menu untuk menambah</p>
              </div>
            ) : (
              cart.map((item) => (
                <div
                  key={item.cartKey}
                  className="flex items-start gap-3 rounded-xl bg-gray-800 p-3"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-700 text-lg">
                    {item.category === "Minuman"
                      ? "🥤"
                      : item.category === "Add On"
                      ? "🍟"
                      : "🍔"}
                  </div>

                  <div className="flex-1">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium text-white">{item.name}</p>

                        {item.sauceOption && (
                          <p className="mt-1 text-xs text-gray-400">
                            Saus: {" "}
                            <span className="text-orange-300">
                              {item.sauceOption}
                            </span>
                          </p>
                        )}

                        {item.extras.length > 0 && (
                          <p className="mt-1 text-xs text-gray-400">
                            Extra: {" "}
                            <span className="text-orange-300">
                              {item.extras.map((extra) => extra.name).join(", ")}
                            </span>
                          </p>
                        )}

                        <p className="mt-1 text-xs text-orange-400">
                          {formatRupiah(item.unitPrice)}
                        </p>
                      </div>

                      <button
                        onClick={() => removeItem(item.cartKey)}
                        className="text-red-400 transition hover:text-red-300"
                      >
                        ✕
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => decreaseQty(item.cartKey)}
                          className="flex h-7 w-7 items-center justify-center rounded-md bg-gray-700 font-bold text-white"
                        >
                          -
                        </button>

                        <span className="w-5 text-center text-white">
                          {item.qty}
                        </span>

                        <button
                          onClick={() => increaseQty(item.cartKey)}
                          className="flex h-7 w-7 items-center justify-center rounded-md bg-gray-700 font-bold text-white"
                        >
                          +
                        </button>
                      </div>

                      <span className="font-semibold text-white">
                        {formatRupiah(item.unitPrice * item.qty)}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="mt-5 border-t border-gray-700 pt-4">
            <div className="mb-2 flex justify-between text-sm">
              <span className="text-gray-400">Subtotal</span>
              <span className="text-white">{formatRupiah(subtotal)}</span>
            </div>

            <div className="mb-4 flex justify-between text-2xl font-bold">
              <span>Total</span>
              <span className="text-orange-500">{formatRupiah(total)}</span>
            </div>

            <div className="mb-3">
              <p className="mb-2 text-xs font-semibold text-gray-400">
                METODE PEMBAYARAN
              </p>

              <div className="flex gap-2">
                {(["cash", "qris", "debit"] as const).map((method) => (
                  <button
                    key={method}
                    onClick={() => setPaymentMethod(method)}
                    className={`flex-1 rounded-xl py-2 text-sm font-medium transition ${
                      paymentMethod === method
                        ? "bg-orange-600 text-white"
                        : "bg-gray-800 text-gray-400 hover:bg-gray-700"
                    }`}
                  >
                    {method === "cash" && "💵 Cash"}
                    {method === "qris" && "📱 QRIS"}
                    {method === "debit" && "💳 Debit"}
                  </button>
                ))}
              </div>
            </div>

            <label className="mb-1 block text-sm font-medium text-gray-300">
              Uang Bayar
            </label>

            <input
              type="number"
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
              placeholder="Masukkan nominal"
              className="mb-3 w-full rounded-xl border border-gray-600 bg-gray-800 px-4 py-2.5 text-white outline-none placeholder:text-gray-500 focus:border-orange-500"
            />

            <div className="mb-3 grid grid-cols-3 gap-2">
              {[20000, 50000, 100000].map((amount) => (
                <button
                  key={amount}
                  onClick={() => handleQuickPay(amount)}
                  className="rounded-xl bg-gray-800 py-2 text-sm font-semibold text-white transition hover:bg-gray-700"
                >
                  {formatRupiah(amount)}
                </button>
              ))}
            </div>

            <div className="mb-4 flex justify-between rounded-xl bg-gray-800 p-3">
              <span className="text-gray-300">Kembalian</span>

              <span
                className={`font-bold ${
                  change >= 0 ? "text-green-400" : "text-red-400"
                }`}
              >
                {formatRupiah(change > 0 ? change : 0)}
              </span>
            </div>

            <button
              onClick={handleCheckout}
              disabled={cart.length === 0}
              className="w-full rounded-xl bg-gradient-to-r from-orange-600 to-red-600 py-3 font-bold text-white transition-all hover:from-orange-700 hover:to-red-700 disabled:opacity-50"
            >
              ✅ Checkout & Cetak Struk
            </button>
          </div>
        </aside>
      </div>

      {selectedProduct && (
        <div
          onClick={closeProductOptions}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-gray-700 bg-gray-900 p-5 shadow-2xl"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-orange-400">
                  Atur Pesanan
                </p>

                <h2 className="mt-1 text-2xl font-black text-white">
                  {selectedProduct.name}
                </h2>

                <p className="mt-1 text-sm text-gray-400">
                  {selectedProduct.description || "Pilih opsi pesanan."}
                </p>
              </div>

              <button
                onClick={closeProductOptions}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-800 text-white hover:bg-gray-700"
              >
                ✕
              </button>
            </div>

            <div className="mb-5 rounded-2xl bg-gray-800 p-4">
              <div className="flex justify-between">
                <span className="text-gray-400">Harga menu</span>
                <span className="font-bold text-white">
                  {formatRupiah(selectedProduct.price)}
                </span>
              </div>

              <div className="mt-2 flex justify-between">
                <span className="text-gray-400">Extra</span>
                <span className="font-bold text-white">
                  {formatRupiah(selectedExtraTotal)}
                </span>
              </div>

              <div className="mt-3 flex justify-between border-t border-gray-700 pt-3 text-lg">
                <span className="font-bold text-white">Total per item</span>
                <span className="font-black text-orange-400">
                  {formatRupiah(selectedProductTotal)}
                </span>
              </div>
            </div>

            {selectedProductCanUseSauce && (
              <div className="mb-5">
                <h3 className="mb-3 font-bold text-white">Pilih Saus</h3>

                <div className="grid grid-cols-3 gap-2">
                  {sauceOptions.map((sauce) => (
                    <button
                      key={sauce}
                      onClick={() => setSelectedSauce(sauce)}
                      className={`rounded-xl border px-3 py-3 text-sm font-bold transition ${
                        selectedSauce === sauce
                          ? "border-orange-500 bg-orange-600 text-white"
                          : "border-gray-700 bg-gray-800 text-gray-300 hover:bg-gray-700"
                      }`}
                    >
                      {sauce}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {selectedProductCanUseExtras && (
              <div className="mb-5">
                <h3 className="mb-3 font-bold text-white">Pilih Extra</h3>

                {addOnProducts.length === 0 ? (
                  <p className="rounded-xl bg-gray-800 p-4 text-sm text-gray-400">
                    Belum ada produk kategori Add On.
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {addOnProducts.map((extra) => (
                      <button
                        key={extra.id}
                        onClick={() => toggleExtra(extra.id)}
                        className={`rounded-xl border p-3 text-left transition ${
                          selectedExtraIds.includes(extra.id)
                            ? "border-orange-500 bg-orange-600/20"
                            : "border-gray-700 bg-gray-800 hover:bg-gray-700"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-white">{extra.name}</p>
                            <p className="text-sm text-orange-300">
                              {formatRupiah(extra.price)}
                            </p>
                          </div>

                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                              selectedExtraIds.includes(extra.id)
                                ? "bg-orange-500 text-white"
                                : "bg-gray-700 text-gray-400"
                            }`}
                          >
                            ✓
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {!selectedProductCanUseExtras &&
              selectedProduct.category !== "Minuman" && (
                <p className="mb-5 rounded-xl bg-gray-800 p-3 text-sm text-gray-400">
                  Produk ini tidak memiliki opsi extra.
                </p>
              )}

            {selectedProduct.category === "Minuman" && (
              <p className="mb-5 rounded-xl bg-gray-800 p-3 text-sm text-gray-400">
                Minuman langsung ditambahkan tanpa pilihan saus dan extra.
              </p>
            )}

            <button
              onClick={handleAddSelectedProduct}
              className="w-full rounded-2xl bg-gradient-to-r from-orange-600 to-red-600 py-4 font-black text-white transition hover:from-orange-700 hover:to-red-700"
            >
              Tambah ke Keranjang
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

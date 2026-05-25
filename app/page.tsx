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
  // Fallback tetap ada untuk placeholder gambar, tapi tidak akan ditampilkan sebagai emoji di UI karena kita menghapus emoji di tempat lain.
  // Namun untuk konsistensi, kita gunakan teks sederhana.
  const map: Record<string, string> = {
    Kebab: "🌯",
    Burger: "🍔",
    Shawarma: "🌯",
    Minuman: "🥤",
    "Add On": "🍟",
    Promo: "🔥",
    default: "🍽️",
  };
  return map[product.category] || map.default;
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
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  const canManage = currentUser?.role === "admin" || currentUser?.role === "owner";
  const isOwner = currentUser?.role === "owner";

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
      setTodaySummary({ transactions: 0, itemsSold: 0, totalSales: 0 });
      return;
    }

    const rows = data || [];
    const totalSales = rows.reduce((sum, trx) => sum + Number(trx.total || 0), 0);
    const itemsSold = rows.reduce((sum, trx) => {
      const items = trx.transaction_items || [];
      const itemQty = items.reduce((acc: number, item: { qty: number }) => acc + Number(item.qty || 0), 0);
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
      if (event.key === "Escape") closeProductOptions();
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

  const addOnProducts = products.filter((product) => product.category === "Add On");

  const filteredProducts = products.filter((product) => {
    const matchCategory =
      selectedCategory === "Semua Menu" || product.category === selectedCategory;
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
      prev.includes(extraId) ? prev.filter((id) => id !== extraId) : [...prev, extraId]
    );
  };

  const addConfiguredItem = (product: Product, sauceOption: string, extras: ExtraItem[]) => {
    const extraIdsKey = extras.map((extra) => extra.id).sort((a, b) => a - b).join("-");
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
      .map((extra) => ({ id: extra.id, name: extra.name, price: extra.price }));
    addConfiguredItem(selectedProduct, selectedSauce, selectedExtras);
    closeProductOptions();
  };

  const increaseQty = (cartKey: string) => {
    setCart((prev) =>
      prev.map((item) => (item.cartKey === cartKey ? { ...item, qty: item.qty + 1 } : item))
    );
  };

  const decreaseQty = (cartKey: string) => {
    setCart((prev) =>
      prev
        .map((item) => (item.cartKey === cartKey ? { ...item, qty: item.qty - 1 } : item))
        .filter((item) => item.qty > 0)
    );
  };

  const removeItem = (cartKey: string) => {
    setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
  };

  const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
  const total = subtotal;
  const change = Number(paidAmount || 0) - total;

  const handleQuickPay = (amount: number) => {
    setPaidAmount(String(amount));
  };

  const handleLogout = async () => {
    await fetch("/api/logout", { method: "POST" });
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

    const { error: itemsError } = await supabase.from("transaction_items").insert(items);
    if (itemsError) {
      alert("Gagal menyimpan item transaksi: " + itemsError.message);
      return;
    }

    setCart([]);
    setPaidAmount("");
    window.location.href = `/struk/${transaction.id}`;
  };

  const selectedProductCanUseSauce = selectedProduct ? canUseSauce(selectedProduct) : false;
  const selectedProductCanUseExtras = selectedProduct ? canUseExtras(selectedProduct) : false;
  const selectedExtras = addOnProducts.filter((extra) => selectedExtraIds.includes(extra.id));
  const selectedExtraTotal = selectedExtras.reduce((sum, extra) => sum + extra.price, 0);
  const selectedProductTotal = selectedProduct ? selectedProduct.price + selectedExtraTotal : 0;

  // Ikon minimalis (SVG sederhana)
  const IconDashboard = () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
    </svg>
  );
  const IconKasir = () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-1.5 6M17 13l1.5 6M9 21h6M12 17v4" />
    </svg>
  );
  const IconRiwayat = () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
    </svg>
  );
  const IconProduk = () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
    </svg>
  );
  const IconInvoice = () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  );
  const IconPegawai = () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
    </svg>
  );
  const IconLogout = () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
    </svg>
  );
  const IconUser = () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
    </svg>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex flex-col lg:flex-row">
        {/* Sidebar */}
        <aside
          className={`border-r border-gray-200 bg-white transition-all duration-300 lg:sticky lg:top-0 lg:min-h-screen ${
            sidebarOpen ? "w-72 p-5" : "w-0 overflow-hidden p-0"
          }`}
        >
          <div className="mb-8 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
              {/* Logo minimalis */}
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-800">Kebab Blasan 5</h1>
              <p className="text-xs text-gray-500">Project Kasir POS</p>
            </div>
          </div>

          {/* Menu Navigasi Utama */}
          <nav className="mb-6 space-y-1">
            <a
              href="/rekap/harian"
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-gray-700 hover:bg-gray-100"
            >
              <IconDashboard />
              <span>Dashboard Analitycs</span>
            </a>
            <a
              href="/"
              className="flex items-center gap-3 rounded-lg bg-blue-50 px-3 py-2 text-blue-700"
            >
              <IconKasir />
              <span>Kasir</span>
            </a>
            <a
              href="/riwayat"
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-gray-700 hover:bg-gray-100"
            >
              <IconRiwayat />
              <span>Riwayat</span>
            </a>
            {canManage && (
              <a
                href="/produk"
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-gray-700 hover:bg-gray-100"
              >
                <IconProduk />
                <span>Produk</span>
              </a>
            )}
            {canManage && (
              <a
                href="/pengaturan/invoice"
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-gray-700 hover:bg-gray-100"
              >
                <IconInvoice />
                <span>Pengaturan Invoice</span>
              </a>
            )}
            {isOwner && (
              <a
                href="/pengaturan/pegawai"
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-gray-700 hover:bg-gray-100"
              >
                <IconPegawai />
                <span>Pegawai</span>
              </a>
            )}
          </nav>

          {/* Ringkasan Hari Ini */}
          <div className="rounded-xl bg-gray-50 p-4 mb-4">
            <h3 className="mb-3 text-sm font-semibold text-gray-700">Ringkasan Hari Ini</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Transaksi</span>
                <span className="font-semibold text-gray-800">{todaySummary.transactions}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Item Terjual</span>
                <span className="font-semibold text-gray-800">{todaySummary.itemsSold}</span>
              </div>
              <div className="flex justify-between border-t border-gray-200 pt-2">
                <span className="text-gray-500">Total Penjualan</span>
                <span className="font-bold text-blue-600">{formatRupiah(todaySummary.totalSales)}</span>
              </div>
            </div>
          </div>

          {/* Dropdown Akun di bagian bawah sidebar */}
          <div className="mt-auto pt-4 border-t border-gray-200">
            <div className="relative">
              <button
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-gray-700 hover:bg-gray-100"
              >
                <div className="flex items-center gap-3">
                  <IconUser />
                  <span className="text-sm font-medium">
                    {userLoading ? "Memuat..." : currentUser?.full_name || "Akun"}
                  </span>
                </div>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {userDropdownOpen && (
                <div className="absolute bottom-full left-0 right-0 mb-2 rounded-lg border border-gray-200 bg-white shadow-lg">
                  <div className="p-3 border-b border-gray-100">
                    <p className="text-sm font-semibold text-gray-800">{currentUser?.full_name}</p>
                    <p className="text-xs text-gray-500 uppercase">{currentUser?.role}</p>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 rounded-b-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                  >
                    <IconLogout />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-5 lg:p-6">
          {/* Header dengan search, kategori dropdown, dan tombol toggle sidebar */}
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 items-center gap-2">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 lg:mr-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" />
                </svg>
              </button>
              <div className="relative flex-1">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </span>
                <input
                  type="text"
                  placeholder="Cari menu (nama atau deskripsi)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white py-3 pl-11 pr-4 text-gray-800 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 focus:border-blue-500 focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Product Grid */}
          {loading ? (
            <div className="flex h-96 items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent"></div>
                <p className="text-gray-500">Memuat menu...</p>
              </div>
            </div>
          ) : (
            <div
              className={`grid gap-5 ${
                sidebarOpen
                  ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                  : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
              }`}
            >
              {filteredProducts.map((product) => (
                <button
                  key={product.id}
                  onClick={() => openProductOptions(product)}
                  className="group relative overflow-hidden rounded-xl border border-gray-200 bg-white text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="relative h-40 w-full overflow-hidden bg-gray-100">
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-5xl text-gray-400">
                        {/* Placeholder tanpa emoji, gunakan teks sederhana */}
                        <span className="text-4xl">🍽️</span>
                      </div>
                    )}
                    {product.category === "Promo" && (
                      <span className="absolute left-2 top-2 rounded-full bg-blue-500 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        Promo
                      </span>
                    )}
                  </div>
                  <div className="p-4">
                    <div className="mb-1 flex items-start justify-between gap-2">
                      <h3 className="font-bold text-gray-800">{product.name}</h3>
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] text-gray-600">
                        {product.category}
                      </span>
                    </div>
                    <p className="mb-3 line-clamp-2 text-xs text-gray-500">
                      {product.description || "Nikmati kelezatan menu spesial kami"}
                    </p>
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-extrabold text-blue-600">
                        {formatRupiah(product.price)}
                      </span>
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-white transition group-hover:bg-blue-700">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </main>

        {/* Cart Panel (kanan) */}
        <aside className="w-full border-l border-gray-200 bg-white p-5 lg:sticky lg:top-0 lg:h-screen lg:w-96 lg:overflow-y-auto">
          <div className="mb-5 flex gap-3 rounded-xl bg-gray-100 p-1">
            <button
              onClick={() => setOrderType("Take Away")}
              className={`flex-1 rounded-lg py-2 text-center font-semibold transition ${
                orderType === "Take Away"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-gray-600 hover:text-gray-800"
              }`}
            >
              Take Away
            </button>
            <button
              onClick={() => setOrderType("Dine In")}
              className={`flex-1 rounded-lg py-2 text-center font-semibold transition ${
                orderType === "Dine In"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-gray-600 hover:text-gray-800"
              }`}
            >
              Dine In
            </button>
          </div>

          <div className="mb-5 rounded-xl bg-gray-50 p-3 text-center">
            <p className="text-xs text-gray-500">No. Pesanan</p>
            <p className="font-mono text-lg font-bold tracking-wider text-blue-600">
              {orderNumber}
            </p>
          </div>

          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-800">Pesanan</h2>
            <span className="rounded-full bg-blue-600 px-2.5 py-0.5 text-xs font-bold text-white">
              {cart.length} item
            </span>
          </div>

          <div className="max-h-[320px] space-y-3 overflow-y-auto pr-1">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-xl bg-gray-50 py-10 text-center">
                <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-1.5 6M17 13l1.5 6M9 21h6M12 17v4" />
                </svg>
                <p className="text-sm text-gray-500">Keranjang kosong</p>
                <p className="text-xs text-gray-400">Klik menu untuk menambah</p>
              </div>
            ) : (
              cart.map((item) => (
                <div key={item.cartKey} className="flex items-start gap-3 rounded-xl bg-gray-50 p-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-200 text-lg text-gray-700">
                    {/* Placeholder tanpa emoji */}
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                  </div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium text-gray-800">{item.name}</p>
                        {item.sauceOption && (
                          <p className="mt-1 text-xs text-gray-500">
                            Saus: <span className="text-blue-600">{item.sauceOption}</span>
                          </p>
                        )}
                        {item.extras.length > 0 && (
                          <p className="mt-1 text-xs text-gray-500">
                            Extra:{" "}
                            <span className="text-blue-600">
                              {item.extras.map((extra) => extra.name).join(", ")}
                            </span>
                          </p>
                        )}
                        <p className="mt-1 text-xs text-blue-600">{formatRupiah(item.unitPrice)}</p>
                      </div>
                      <button onClick={() => removeItem(item.cartKey)} className="text-red-500 transition hover:text-red-700">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => decreaseQty(item.cartKey)}
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-gray-300 bg-white font-bold text-gray-700"
                        >
                          -
                        </button>
                        <span className="w-5 text-center text-gray-800">{item.qty}</span>
                        <button
                          onClick={() => increaseQty(item.cartKey)}
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-gray-300 bg-white font-bold text-gray-700"
                        >
                          +
                        </button>
                      </div>
                      <span className="font-semibold text-gray-800">
                        {formatRupiah(item.unitPrice * item.qty)}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="mt-5 border-t border-gray-200 pt-4">
            <div className="mb-2 flex justify-between text-sm">
              <span className="text-gray-500">Subtotal</span>
              <span className="text-gray-800">{formatRupiah(subtotal)}</span>
            </div>
            <div className="mb-4 flex justify-between text-2xl font-bold">
              <span className="text-gray-800">Total</span>
              <span className="text-blue-600">{formatRupiah(total)}</span>
            </div>

            <div className="mb-3">
              <p className="mb-2 text-xs font-semibold text-gray-500">METODE PEMBAYARAN</p>
              <div className="flex gap-2">
                {(["cash", "qris", "debit"] as const).map((method) => (
                  <button
                    key={method}
                    onClick={() => setPaymentMethod(method)}
                    className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${
                      paymentMethod === method
                        ? "bg-blue-600 text-white"
                        : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    {method === "cash" && "Cash"}
                    {method === "qris" && "QRIS"}
                    {method === "debit" && "Debit"}
                  </button>
                ))}
              </div>
            </div>

            <label className="mb-1 block text-sm font-medium text-gray-700">Uang Bayar</label>
            <input
              type="number"
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
              placeholder="Masukkan nominal"
              className="mb-3 w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-gray-800 outline-none placeholder:text-gray-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />

            <div className="mb-3 grid grid-cols-3 gap-2">
              {[20000, 50000, 100000].map((amount) => (
                <button
                  key={amount}
                  onClick={() => handleQuickPay(amount)}
                  className="rounded-lg border border-gray-300 bg-white py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                >
                  {formatRupiah(amount)}
                </button>
              ))}
            </div>

            <div className="mb-4 flex justify-between rounded-lg bg-gray-50 p-3">
              <span className="text-gray-600">Kembalian</span>
              <span className={`font-bold ${change >= 0 ? "text-green-600" : "text-red-600"}`}>
                {formatRupiah(change > 0 ? change : 0)}
              </span>
            </div>

            <button
              onClick={handleCheckout}
              disabled={cart.length === 0}
              className="w-full rounded-lg bg-blue-600 py-3 font-bold text-white transition-all hover:bg-blue-700 disabled:opacity-50"
            >
              Checkout & Cetak Struk
            </button>
          </div>
        </aside>
      </div>

      {/* Modal Pilihan Saus dan Extra */}
      {selectedProduct && (
        <div
          onClick={closeProductOptions}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-blue-600">Atur Pesanan</p>
                <h2 className="mt-1 text-2xl font-black text-gray-800">{selectedProduct.name}</h2>
                <p className="mt-1 text-sm text-gray-500">
                  {selectedProduct.description || "Pilih opsi pesanan."}
                </p>
              </div>
              <button
                onClick={closeProductOptions}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="mb-5 rounded-xl bg-gray-50 p-4">
              <div className="flex justify-between">
                <span className="text-gray-600">Harga menu</span>
                <span className="font-bold text-gray-800">{formatRupiah(selectedProduct.price)}</span>
              </div>
              <div className="mt-2 flex justify-between">
                <span className="text-gray-600">Extra</span>
                <span className="font-bold text-gray-800">{formatRupiah(selectedExtraTotal)}</span>
              </div>
              <div className="mt-3 flex justify-between border-t border-gray-200 pt-3 text-lg">
                <span className="font-bold text-gray-800">Total per item</span>
                <span className="font-black text-blue-600">{formatRupiah(selectedProductTotal)}</span>
              </div>
            </div>

            {selectedProductCanUseSauce && (
              <div className="mb-5">
                <h3 className="mb-3 font-bold text-gray-800">Pilih Saus</h3>
                <div className="grid grid-cols-3 gap-2">
                  {sauceOptions.map((sauce) => (
                    <button
                      key={sauce}
                      onClick={() => setSelectedSauce(sauce)}
                      className={`rounded-lg border px-3 py-3 text-sm font-bold transition ${
                        selectedSauce === sauce
                          ? "border-blue-500 bg-blue-600 text-white"
                          : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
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
                <h3 className="mb-3 font-bold text-gray-800">Pilih Extra</h3>
                {addOnProducts.length === 0 ? (
                  <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-500">
                    Belum ada produk kategori Add On.
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {addOnProducts.map((extra) => (
                      <button
                        key={extra.id}
                        onClick={() => toggleExtra(extra.id)}
                        className={`rounded-lg border p-3 text-left transition ${
                          selectedExtraIds.includes(extra.id)
                            ? "border-blue-500 bg-blue-50"
                            : "border-gray-300 bg-white hover:bg-gray-50"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-gray-800">{extra.name}</p>
                            <p className="text-sm text-blue-600">{formatRupiah(extra.price)}</p>
                          </div>
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                              selectedExtraIds.includes(extra.id)
                                ? "bg-blue-600 text-white"
                                : "bg-gray-200 text-gray-500"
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

            {!selectedProductCanUseExtras && selectedProduct.category !== "Minuman" && (
              <p className="mb-5 rounded-xl bg-gray-50 p-3 text-sm text-gray-500">
                Produk ini tidak memiliki opsi extra.
              </p>
            )}

            {selectedProduct.category === "Minuman" && (
              <p className="mb-5 rounded-xl bg-gray-50 p-3 text-sm text-gray-500">
                Minuman langsung ditambahkan tanpa pilihan saus dan extra.
              </p>
            )}

            <button
              onClick={handleAddSelectedProduct}
              className="w-full rounded-xl bg-blue-600 py-4 font-black text-white transition hover:bg-blue-700"
            >
              Tambah ke Keranjang
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
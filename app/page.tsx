"use client";

import { useEffect, useState, useRef } from "react";
import { supabase } from "../lib/supabase";

type AppUser = {
  id: number;
  full_name: string;
  username: string;
  role: "kasir" | "admin" | "owner";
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
  itemNote: string;
};

const sauceOptions = ["Sedang", "Pedas", "Manis"];

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(value);
}

function generateOrderNumber() {
  const date = new Date();
  const yy = date.getFullYear().toString().slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const random = Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, "0");
  return `TA-${yy}${mm}${dd}-${random}`;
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

export default function Home() {
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Semua Menu");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedSauce, setSelectedSauce] = useState("Sedang");
  const [selectedExtraIds, setSelectedExtraIds] = useState<number[]>([]);
  const [openNoteKeys, setOpenNoteKeys] = useState<string[]>([]);
  const [generalNote, setGeneralNote] = useState("");
  const [paymentMode, setPaymentMode] = useState<"cash" | "qris" | "split">("cash");
  const [paidAmount, setPaidAmount] = useState("");
  const [cashAmount, setCashAmount] = useState("");
  const [qrisAmount, setQrisAmount] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerNameTouched, setCustomerNameTouched] = useState(false);

  // State untuk modal pilihan cetak
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [lastTransactionId, setLastTransactionId] = useState<number | null>(null);

  const canManage = currentUser?.role === "admin" || currentUser?.role === "owner";

  useEffect(() => {
    const init = async () => {
      const userResponse = await fetch("/api/me");
      if (userResponse.ok) {
        const user = (await userResponse.json()) as AppUser;
        setCurrentUser(user);
      }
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
    init();
  }, []);

  useEffect(() => {
    setOrderNumber(generateOrderNumber());
  }, []);

  useEffect(() => {
    if (!selectedProduct) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedProduct(null);
        setSelectedSauce("Sedang");
        setSelectedExtraIds([]);
      }
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleEscape);
    };
  }, [selectedProduct]);

  const categories = ["Semua Menu", ...Array.from(new Set(products.map((product) => product.category)))];
  const addOnProducts = products.filter((product) => product.category === "Add On");

  const filteredProducts = products.filter((product) => {
    const matchCategory = selectedCategory === "Semua Menu" || product.category === selectedCategory;
    const keyword = searchQuery.toLowerCase();
    const matchSearch =
      searchQuery === "" ||
      product.name.toLowerCase().includes(keyword) ||
      product.description?.toLowerCase().includes(keyword);
    return matchCategory && matchSearch;
  });

  const addConfiguredItem = (product: Product, sauceOption: string, extras: ExtraItem[]) => {
    const extraIdsKey = extras.map((extra) => extra.id).sort((a, b) => a - b).join("-");
    const cartKey = `${product.id}-${sauceOption || "tanpa-saus"}-${extraIdsKey || "no-extra"}`;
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
          itemNote: "",
        },
      ];
    });
  };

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

  const handleAddSelectedProduct = () => {
    if (!selectedProduct) return;
    const selectedExtras = addOnProducts
      .filter((extra) => selectedExtraIds.includes(extra.id))
      .map((extra) => ({ id: extra.id, name: extra.name, price: extra.price }));
    addConfiguredItem(selectedProduct, selectedSauce, selectedExtras);
    setSelectedProduct(null);
    setSelectedSauce("Sedang");
    setSelectedExtraIds([]);
  };

  const updateCartItemNote = (cartKey: string, note: string) => {
    setCart((prev) =>
      prev.map((item) => (item.cartKey === cartKey ? { ...item, itemNote: note } : item))
    );
  };

  const toggleNoteBox = (cartKey: string) => {
    setOpenNoteKeys((prev) =>
      prev.includes(cartKey) ? prev.filter((key) => key !== cartKey) : [...prev, cartKey]
    );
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
    setOpenNoteKeys((prev) => prev.filter((key) => key !== cartKey));
  };

  const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
  const effectivePaid =
    paymentMode === "split"
      ? Number(cashAmount || 0) + Number(qrisAmount || 0)
      : Number(paidAmount || 0);
  const change = effectivePaid - subtotal;

  const handleQuickPay = (amount: number) => {
    if (paymentMode === "split") return;
    setPaidAmount(String(amount));
  };

  const applySplitEvenly = () => {
    const half = Math.floor(subtotal / 2);
    setCashAmount(String(half));
    setQrisAmount(String(subtotal - half));
  };

  // Fungsi cetak via iframe (tanpa redirect)
  const printViaIframe = (url: string) => {
    const iframe = document.createElement("iframe");
    iframe.style.position = "absolute";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "none";
    document.body.appendChild(iframe);
    iframe.src = url;
    iframe.onload = () => {
      setTimeout(() => {
        iframe.contentWindow?.print();
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 1000);
      }, 500);
    };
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
    if (!customerName.trim()) {
      alert("Nama konsumen wajib diisi!");
      setCustomerNameTouched(true);
      return;
    }
    if (effectivePaid < subtotal) {
      alert("Pembayaran belum mencukupi.");
      return;
    }

    const invoiceNo = `INV-${Date.now()}`;
    const { data: transaction, error: transactionError } = await supabase
      .from("transactions")
      .insert({
        invoice_no: invoiceNo,
        total: subtotal,
        paid_amount: effectivePaid,
        change_amount: change,
        payment_method: paymentMode,
        cashier_id: currentUser.id,
        cashier_name: currentUser.full_name,
        general_note: generalNote,
        customer_name: customerName.trim(),
        cash_amount:
          paymentMode === "split"
            ? Number(cashAmount || 0)
            : paymentMode === "cash"
            ? Number(paidAmount || 0)
            : 0,
        qris_amount:
          paymentMode === "split"
            ? Number(qrisAmount || 0)
            : paymentMode === "qris"
            ? Number(paidAmount || 0)
            : 0,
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
      notes: item.itemNote || "",
    }));

    const { error: itemsError } = await supabase.from("transaction_items").insert(items);
    if (itemsError) {
      alert("Gagal menyimpan item transaksi: " + itemsError.message);
      return;
    }

    // Bersihkan keranjang & form
    setCart([]);
    setPaidAmount("");
    setCashAmount("");
    setQrisAmount("");
    setGeneralNote("");
    setCustomerName("");
    setCustomerNameTouched(false);
    // Simpan ID transaksi untuk cetak
    setLastTransactionId(transaction.id);
    // Tampilkan modal pilihan cetak
    setShowPrintModal(true);
  };

  // Fungsi untuk mencetak sesuai opsi
  const handlePrintOption = (option: "struk" | "dapur" | "both") => {
    if (!lastTransactionId) return;
    const strukUrl = `/struk/${lastTransactionId}`;
    const dapurUrl = `/struk-kitchen/${lastTransactionId}`;
    if (option === "struk") {
      printViaIframe(strukUrl);
    } else if (option === "dapur") {
      printViaIframe(dapurUrl);
    } else if (option === "both") {
      printViaIframe(strukUrl);
      // Beri jeda sedikit agar tidak bentrok
      setTimeout(() => {
        printViaIframe(dapurUrl);
      }, 1000);
    }
    setShowPrintModal(false);
    setLastTransactionId(null);
    // Reset order number untuk transaksi baru
    setOrderNumber(generateOrderNumber());
  };

  const selectedProductCanUseSauce = selectedProduct ? canUseSauce(selectedProduct) : false;
  const selectedProductCanUseExtras = selectedProduct ? canUseExtras(selectedProduct) : false;
  const selectedExtras = addOnProducts.filter((extra) => selectedExtraIds.includes(extra.id));
  const selectedExtraTotal = selectedExtras.reduce((sum, extra) => sum + extra.price, 0);
  const selectedProductTotal = selectedProduct ? selectedProduct.price + selectedExtraTotal : 0;

  const customerNameInputClass = `mb-3 w-full rounded-lg border bg-white px-4 py-2.5 text-gray-800 outline-none placeholder:text-gray-400 focus:ring-1 focus:ring-blue-500 ${
    customerNameTouched && !customerName.trim()
      ? "border-red-500 focus:border-red-500"
      : "border-gray-300 focus:border-blue-500"
  }`;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex flex-col lg:flex-row">
        <main className="flex-1 p-5 lg:p-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-3xl font-black text-gray-900">DAFTAR MENU</h1>
            <div className="flex flex-wrap gap-3">
              <a
                href="/rekap/harian"
                className="rounded-xl bg-white px-4 py-3 font-bold text-gray-800 shadow-sm hover:bg-gray-50"
              >
                Dashboard Analytics
              </a>
              <a
                href="/riwayat"
                className="rounded-xl bg-white px-4 py-3 font-bold text-gray-800 shadow-sm hover:bg-gray-50"
              >
                Riwayat
              </a>
              {canManage && (
                <a
                  href="/produk"
                  className="rounded-xl bg-white px-4 py-3 font-bold text-gray-800 shadow-sm hover:bg-gray-50"
                >
                  Produk
                </a>
              )}
            </div>
          </div>

          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">🔎</span>
              <input
                type="text"
                placeholder="Cari menu (nama atau deskripsi)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-gray-300 bg-white py-3 pl-11 pr-4 text-gray-800 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-700 focus:border-blue-500 focus:outline-none"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="flex h-96 items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent"></div>
                <p className="text-gray-500">Memuat menu...</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {filteredProducts.map((product) => (
                <button
                  key={product.id}
                  onClick={() => openProductOptions(product)}
                  className="group overflow-hidden rounded-2xl border border-gray-200 bg-white text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="h-40 w-full overflow-hidden bg-gray-100">
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-4xl text-gray-400">
                        🍽️
                      </div>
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
                        +
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </main>

        <aside className="w-full border-l border-gray-200 bg-white p-5 lg:sticky lg:top-0 lg:h-screen lg:w-96 lg:overflow-y-auto">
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

          <div className="max-h-[300px] space-y-3 overflow-y-auto pr-1">
            {cart.length === 0 ? (
              <div className="rounded-xl bg-gray-50 p-6 text-center text-sm text-gray-500">
                Keranjang kosong
              </div>
            ) : (
              cart.map((item) => {
                const noteOpen = openNoteKeys.includes(item.cartKey);
                return (
                  <div key={item.cartKey} className="rounded-xl bg-gray-50 p-3">
                    <div className="flex items-start justify-between gap-3">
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
                        <p className="mt-1 text-xs text-blue-600">
                          {formatRupiah(item.unitPrice)}
                        </p>
                      </div>
                      <button
                        onClick={() => removeItem(item.cartKey)}
                        className="text-red-500 hover:text-red-700"
                      >
                        ×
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
                      <button
                        onClick={() => toggleNoteBox(item.cartKey)}
                        className="rounded-md border border-gray-300 bg-white px-3 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                      >
                        Catatan
                      </button>
                    </div>

                    {noteOpen && (
                      <textarea
                        value={item.itemNote}
                        onChange={(e) => updateCartItemNote(item.cartKey, e.target.value)}
                        placeholder="Catatan item..."
                        className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                        rows={2}
                      />
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="mt-4 border-t border-gray-200 pt-4">
            <div className="mb-2 flex justify-between text-sm">
              <span className="text-gray-500">Subtotal</span>
              <span className="text-gray-800">{formatRupiah(subtotal)}</span>
            </div>
            <div className="mb-4 flex justify-between text-2xl font-bold">
              <span className="text-gray-800">Total</span>
              <span className="text-blue-600">{formatRupiah(subtotal)}</span>
            </div>

            <label className="mb-1 block text-sm font-medium text-gray-700">
              Keterangan umum
            </label>
            <textarea
              value={generalNote}
              onChange={(e) => setGeneralNote(e.target.value)}
              placeholder="Catatan umum untuk pesanan ini..."
              className="mb-3 w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-gray-800 outline-none placeholder:text-gray-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              rows={3}
            />

            <label className="mb-1 block text-sm font-medium text-gray-700">
              Nama Konsumen <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => {
                setCustomerName(e.target.value);
                if (customerNameTouched && e.target.value.trim()) {
                  setCustomerNameTouched(false);
                }
              }}
              onBlur={() => setCustomerNameTouched(true)}
              placeholder="Masukkan nama pelanggan"
              className={customerNameInputClass}
            />
            {customerNameTouched && !customerName.trim() && (
              <p className="mt-1 text-xs text-red-500">Nama konsumen wajib diisi</p>
            )}

            <div className="mb-3">
              <p className="mb-2 text-xs font-semibold text-gray-500">METODE PEMBAYARAN</p>
              <div className="grid grid-cols-3 gap-2">
                {(["cash", "qris", "split"] as const).map((method) => (
                  <button
                    key={method}
                    onClick={() => setPaymentMode(method)}
                    className={`rounded-lg py-2 text-sm font-medium transition ${
                      paymentMode === method
                        ? "bg-blue-600 text-white"
                        : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    {method === "cash" && "Cash"}
                    {method === "qris" && "QRIS"}
                    {method === "split" && "Split Bill"}
                  </button>
                ))}
              </div>
            </div>

            {paymentMode === "split" ? (
              <div className="mb-3 space-y-3 rounded-xl bg-gray-50 p-3">
                <button
                  onClick={applySplitEvenly}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-gray-50"
                >
                  Bagi 50:50
                </button>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    Cash
                  </label>
                  <input
                    type="number"
                    value={cashAmount}
                    onChange={(e) => setCashAmount(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 outline-none focus:border-blue-500"
                    placeholder="Nominal cash"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    QRIS
                  </label>
                  <input
                    type="number"
                    value={qrisAmount}
                    onChange={(e) => setQrisAmount(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 outline-none focus:border-blue-500"
                    placeholder="Nominal QRIS"
                  />
                </div>
              </div>
            ) : (
              <>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Uang Bayar
                </label>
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
              </>
            )}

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

      {/* Modal Popup Pilihan Cetak */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="mb-4 text-xl font-bold text-gray-800">Pilih Cetak</h3>
            <div className="flex flex-col gap-3">
              <button
                onClick={() => handlePrintOption("both")}
                className="rounded-lg bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700"
              >
                Cetak 1 Struk + 1 Dapur
              </button>
              <button
                onClick={() => handlePrintOption("dapur")}
                className="rounded-lg bg-orange-500 py-3 font-semibold text-white hover:bg-orange-600"
              >
                Cetak 1 Order (Dapur)
              </button>
              <button
                onClick={() => handlePrintOption("struk")}
                className="rounded-lg bg-green-600 py-3 font-semibold text-white hover:bg-green-700"
              >
                Cetak 1 Struk (Pelanggan)
              </button>
              <button
                onClick={() => {
                  setShowPrintModal(false);
                  setLastTransactionId(null);
                  setOrderNumber(generateOrderNumber());
                }}
                className="rounded-lg border border-gray-300 bg-white py-3 font-semibold text-gray-700 hover:bg-gray-50"
              >
                Cetak Nanti
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal pilihan produk */}
      {selectedProduct && (
        <div
          onClick={() => {
            setSelectedProduct(null);
            setSelectedSauce("Sedang");
            setSelectedExtraIds([]);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
                  Atur Pesanan
                </p>
                <h2 className="mt-1 text-2xl font-black text-gray-800">
                  {selectedProduct.name}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {selectedProduct.description || "Pilih opsi pesanan."}
                </p>
              </div>
              <button
                onClick={() => {
                  setSelectedProduct(null);
                  setSelectedSauce("Sedang");
                  setSelectedExtraIds([]);
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200"
              >
                ×
              </button>
            </div>

            <div className="mb-5 rounded-xl bg-gray-50 p-4">
              <div className="flex justify-between">
                <span className="text-gray-600">Harga menu</span>
                <span className="font-bold text-gray-800">
                  {formatRupiah(selectedProduct.price)}
                </span>
              </div>
              <div className="mt-2 flex justify-between">
                <span className="text-gray-600">Extra</span>
                <span className="font-bold text-gray-800">
                  {formatRupiah(selectedExtraTotal)}
                </span>
              </div>
              <div className="mt-3 flex justify-between border-t border-gray-200 pt-3 text-lg">
                <span className="font-bold text-gray-800">Total per item</span>
                <span className="font-black text-blue-600">
                  {formatRupiah(selectedProductTotal)}
                </span>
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
                            <p className="text-sm text-blue-600">
                              {formatRupiah(extra.price)}
                            </p>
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
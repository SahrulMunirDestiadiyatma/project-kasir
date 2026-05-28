"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "../../../lib/supabase";

type Role = "kasir" | "admin" | "owner";

type AppUser = {
  id: number;
  full_name: string;
  username: string;
  role: Role;
};

type EmployeeUser = AppUser & {
  is_active?: boolean;
};

type ExtraItem = {
  id: number;
  name: string;
  price: number;
};

type TransactionItem = {
  id: number;
  product_name: string;
  price: number;
  qty: number;
  subtotal: number;
  sauce_option?: string | null;
  extras?: ExtraItem[] | null;
};

type Transaction = {
  id: number;
  invoice_no: string;
  total: number;
  paid_amount: number;
  change_amount: number;
  payment_method: string;
  cashier_id?: number | null;
  cashier_name?: string | null;
  created_at: string;
  order_source?: string | null;
  order_status?: string | null;
  delivery_method?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  completed_at?: string | null;
  transaction_items: TransactionItem[];
};

type ProductSummary = {
  product_name: string;
  qty: number;
  total: number;
};

type CashierSummary = {
  cashier_id: string;
  cashier_name: string;
  transactions: number;
  total: number;
};

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(value);
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getTodayInputValue() {
  const date = new Date();
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");

  return `${yyyy}-${mm}-${dd}`;
}

function getDateRange(startDateValue: string, endDateValue: string) {
  const start = new Date(`${startDateValue}T00:00:00`);
  const end = new Date(`${endDateValue}T23:59:59.999`);

  return {
    start: start.toISOString(),
    end: end.toISOString(),
  };
}

function isOnlineTransaction(trx: Transaction) {
  return trx.order_source === "online";
}

function getOnlineStatus(trx: Transaction) {
  return trx.order_status || "menunggu konfirmasi";
}

function isCountedAsSales(trx: Transaction) {
  if (!isOnlineTransaction(trx)) return true;

  return getOnlineStatus(trx) === "selesai";
}

function getStatusLabel(status: string) {
  if (status === "selesai") return "Selesai";
  if (status === "sedang diproses") return "Sedang Diproses";
  return "Menunggu Konfirmasi";
}

function getStatusBadgeClass(status: string) {
  if (status === "selesai") return "bg-green-100 text-green-700";
  if (status === "sedang diproses") return "bg-yellow-100 text-yellow-700";
  return "bg-red-100 text-red-700";
}

export default function RekapHarianPage() {
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [users, setUsers] = useState<EmployeeUser[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [startDate, setStartDate] = useState(getTodayInputValue());
  const [endDate, setEndDate] = useState(getTodayInputValue());
  const [selectedCashier, setSelectedCashier] = useState("semua");
  const [loading, setLoading] = useState(true);
  const [userLoading, setUserLoading] = useState(true);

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

  const fetchUsers = async (user?: AppUser | null) => {
    if (!user) return;

    if (user.role === "kasir") {
      setUsers([{ ...user, is_active: true }]);
      return;
    }

    const { data, error } = await supabase
      .from("app_users")
      .select("id, full_name, username, role, is_active")
      .eq("is_active", true)
      .order("role", { ascending: true })
      .order("full_name", { ascending: true });

    if (error) {
      alert("Gagal mengambil daftar pegawai: " + error.message);
      setUsers([]);
      return;
    }

    setUsers((data || []) as EmployeeUser[]);
  };

  const fetchTransactions = async (
    startValue: string,
    endValue: string,
    user?: AppUser | null
  ) => {
    if (!startValue || !endValue) {
      alert("Tanggal awal dan tanggal akhir wajib diisi.");
      return;
    }

    if (new Date(startValue) > new Date(endValue)) {
      alert("Tanggal awal tidak boleh lebih besar dari tanggal akhir.");
      return;
    }

    setLoading(true);

    const range = getDateRange(startValue, endValue);

    let query = supabase
      .from("transactions")
      .select("*, transaction_items(*)")
      .is("deleted_at", null)
      .gte("created_at", range.start)
      .lte("created_at", range.end)
      .order("created_at", { ascending: false });

    if (user?.role === "kasir") {
      query = query.eq("cashier_id", user.id);
    }

    const { data, error } = await query;

    if (error) {
      alert("Gagal mengambil rekap penjualan: " + error.message);
      setTransactions([]);
      setLoading(false);
      return;
    }

    setTransactions((data || []) as Transaction[]);
    setLoading(false);
  };

  useEffect(() => {
    const init = async () => {
      const user = await fetchCurrentUser();

      if (user) {
        await fetchUsers(user);
        await fetchTransactions(startDate, endDate, user);
      }
    };

    init();
  }, []);

  const cashierOptions = useMemo(() => {
    return users.map((user) => ({
      id: String(user.id),
      name: `${user.full_name} (${user.role})`,
    }));
  }, [users]);

  const filteredTransactions = useMemo(() => {
    if (selectedCashier === "semua") {
      return transactions;
    }

    return transactions.filter((trx) => {
      const cashierId = trx.cashier_id ? String(trx.cashier_id) : "tanpa-kasir";
      return cashierId === selectedCashier;
    });
  }, [transactions, selectedCashier]);

  const countedTransactions = useMemo(() => {
    return filteredTransactions.filter(isCountedAsSales);
  }, [filteredTransactions]);

  const onlineTransactions = useMemo(() => {
    return filteredTransactions.filter(isOnlineTransaction);
  }, [filteredTransactions]);

  const onlineNewOrders = useMemo(() => {
    return onlineTransactions.filter(
      (trx) => getOnlineStatus(trx) === "menunggu konfirmasi"
    );
  }, [onlineTransactions]);

  const onlineProcessingOrders = useMemo(() => {
    return onlineTransactions.filter(
      (trx) => getOnlineStatus(trx) === "sedang diproses"
    );
  }, [onlineTransactions]);

  const onlineCompletedOrders = useMemo(() => {
    return onlineTransactions.filter((trx) => getOnlineStatus(trx) === "selesai");
  }, [onlineTransactions]);

  const totalTransactions = countedTransactions.length;

  const totalSales = countedTransactions.reduce((sum, trx) => {
    return sum + Number(trx.total || 0);
  }, 0);

  const totalPaid = countedTransactions.reduce((sum, trx) => {
    return sum + Number(trx.paid_amount || 0);
  }, 0);

  const totalChange = countedTransactions.reduce((sum, trx) => {
    return sum + Number(trx.change_amount || 0);
  }, 0);

  const totalItems = countedTransactions.reduce((sum, trx) => {
    const items = trx.transaction_items || [];

    const itemQty = items.reduce((itemSum, item) => {
      return itemSum + Number(item.qty || 0);
    }, 0);

    return sum + itemQty;
  }, 0);

  const averageTransaction =
    totalTransactions > 0 ? Math.round(totalSales / totalTransactions) : 0;

  const paymentSummary = useMemo(() => {
    const result = {
      cash: 0,
      qris: 0,
      debit: 0,
      lainnya: 0,
    };

    countedTransactions.forEach((trx) => {
      const method = trx.payment_method || "lainnya";

      if (method === "cash") result.cash += Number(trx.total || 0);
      else if (method === "qris") result.qris += Number(trx.total || 0);
      else if (method === "debit") result.debit += Number(trx.total || 0);
      else result.lainnya += Number(trx.total || 0);
    });

    return result;
  }, [countedTransactions]);

  const productSummary = useMemo(() => {
    const map = new Map<string, ProductSummary>();

    countedTransactions.forEach((trx) => {
      trx.transaction_items?.forEach((item) => {
        const current = map.get(item.product_name) || {
          product_name: item.product_name,
          qty: 0,
          total: 0,
        };

        current.qty += Number(item.qty || 0);
        current.total += Number(item.subtotal || 0);

        map.set(item.product_name, current);
      });
    });

    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [countedTransactions]);

  const cashierSummary = useMemo(() => {
    const map = new Map<string, CashierSummary>();

    countedTransactions.forEach((trx) => {
      const source = trx.order_source || "pos";
      const id = source === "online" ? "online" : trx.cashier_id ? String(trx.cashier_id) : "tanpa-kasir";
      const name = source === "online" ? "Pesanan Online" : trx.cashier_name || "Kasir lama";

      const current = map.get(id) || {
        cashier_id: id,
        cashier_name: name,
        transactions: 0,
        total: 0,
      };

      current.transactions += 1;
      current.total += Number(trx.total || 0);

      map.set(id, current);
    });

    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [countedTransactions]);

  const handleRefresh = () => {
    fetchTransactions(startDate, endDate, currentUser);
  };

  const handleThisWeek = () => {
    const today = new Date();
    const day = today.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(today);
    monday.setDate(today.getDate() + diffToMonday);

    const yyyy = monday.getFullYear();
    const mm = String(monday.getMonth() + 1).padStart(2, "0");
    const dd = String(monday.getDate()).padStart(2, "0");

    setStartDate(`${yyyy}-${mm}-${dd}`);
    setEndDate(getTodayInputValue());
  };

  const handleThisMonth = () => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, "0");

    setStartDate(`${yyyy}-${mm}-01`);
    setEndDate(getTodayInputValue());
  };

  const handleToday = () => {
    const today = getTodayInputValue();
    setStartDate(today);
    setEndDate(today);
  };

  return (
    <main className="min-h-screen bg-[#f8fafc] text-slate-900">
      <section className="min-h-screen">
        <div className="mx-auto max-w-[1740px] px-6 py-8 lg:px-12">
          <header className="mb-8 flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
            <div>
              <p className="mb-3 text-sm font-semibold uppercase tracking-[0.22em] text-blue-600">
                REKAP PENJUALAN
              </p>
              <h1 className="text-4xl font-black tracking-tight text-slate-900 md:text-5xl">
                Dashboard Analytics
              </h1>
              <p className="mt-4 text-lg text-slate-500">
                Penjualan dihitung dari transaksi POS dan pesanan online yang sudah selesai.
              </p>
            </div>

            <div className="flex flex-wrap gap-4">
              <Link
                href="/"
                className="rounded-2xl border border-slate-200 bg-white px-8 py-4 text-base font-bold text-slate-800 shadow-sm transition hover:border-blue-200 hover:text-blue-600"
              >
                Kasir
              </Link>

              <Link
                href="/riwayat"
                className="rounded-2xl border border-slate-200 bg-white px-8 py-4 text-base font-bold text-slate-800 shadow-sm transition hover:border-blue-200 hover:text-blue-600"
              >
                Riwayat
              </Link>
            </div>
          </header>

          <section className="mb-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-6 flex flex-wrap gap-3">
              <button
                onClick={handleToday}
                className="rounded-xl border border-blue-100 bg-blue-50 px-7 py-4 text-base font-bold text-blue-600 transition hover:bg-blue-100"
              >
                Hari Ini
              </button>
              <button
                onClick={handleThisWeek}
                className="rounded-xl border border-slate-200 bg-white px-7 py-4 text-base font-bold text-slate-600 transition hover:border-blue-200 hover:text-blue-600"
              >
                Minggu Ini
              </button>
              <button
                onClick={handleThisMonth}
                className="rounded-xl border border-slate-200 bg-white px-7 py-4 text-base font-bold text-slate-600 transition hover:border-blue-200 hover:text-blue-600"
              >
                Bulan Ini
              </button>
            </div>

            <div className="grid gap-6 xl:grid-cols-[1fr_1fr_1fr_220px]">
              <div>
                <label className="mb-3 block text-sm font-semibold text-slate-500">
                  Tanggal Awal
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-16 w-full rounded-2xl border border-slate-200 bg-white px-6 text-lg font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-3 block text-sm font-semibold text-slate-500">
                  Tanggal Akhir
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-16 w-full rounded-2xl border border-slate-200 bg-white px-6 text-lg font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-3 block text-sm font-semibold text-slate-500">
                  Filter Kasir
                </label>
                <select
                  value={selectedCashier}
                  onChange={(e) => setSelectedCashier(e.target.value)}
                  disabled={currentUser?.role === "kasir"}
                  className="h-16 w-full rounded-2xl border border-slate-200 bg-white px-6 text-lg font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100 disabled:opacity-60"
                >
                  <option value="semua">Semua Kasir</option>
                  {cashierOptions.map((cashier) => (
                    <option key={cashier.id} value={cashier.id}>
                      {cashier.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <button
                  onClick={handleRefresh}
                  className="h-16 w-full rounded-2xl bg-blue-600 px-6 text-lg font-black text-white shadow-lg shadow-blue-200 transition hover:bg-blue-700"
                >
                  Terapkan
                </button>
              </div>
            </div>
          </section>

          {userLoading || loading ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center text-slate-500 shadow-sm">
              Memuat dashboard analytics...
            </div>
          ) : (
            <>
              <section className="mb-7 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
                <div className="relative overflow-hidden rounded-3xl border border-blue-100 bg-blue-50 p-7 shadow-sm">
                  <div className="absolute -bottom-10 right-0 h-28 w-56 rounded-tl-full bg-blue-100/60" />
                  <div className="relative flex items-center gap-5">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100 text-2xl text-blue-600">
                      Rp
                    </div>
                    <div>
                      <p className="text-lg font-medium text-slate-500">
                        Total Penjualan
                      </p>
                      <p className="mt-1 text-3xl font-black tracking-wider text-blue-600">
                        {formatRupiah(totalSales)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="relative overflow-hidden rounded-3xl border border-emerald-100 bg-emerald-50 p-7 shadow-sm">
                  <div className="absolute -bottom-10 right-0 h-28 w-56 rounded-tl-full bg-emerald-100/70" />
                  <div className="relative flex items-center gap-5">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-3xl text-emerald-600">
                      ▰
                    </div>
                    <div>
                      <p className="text-lg font-medium text-slate-500">
                        Total Transaksi
                      </p>
                      <p className="mt-1 text-3xl font-black text-emerald-600">
                        {totalTransactions}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="relative overflow-hidden rounded-3xl border border-violet-100 bg-violet-50 p-7 shadow-sm">
                  <div className="absolute -bottom-10 right-0 h-28 w-56 rounded-tl-full bg-violet-100/70" />
                  <div className="relative flex items-center gap-5">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-100 text-3xl text-violet-600">
                      ◈
                    </div>
                    <div>
                      <p className="text-lg font-medium text-slate-500">
                        Item Terjual
                      </p>
                      <p className="mt-1 text-3xl font-black text-violet-600">
                        {totalItems}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="relative overflow-hidden rounded-3xl border border-orange-100 bg-orange-50 p-7 shadow-sm">
                  <div className="absolute -bottom-10 right-0 h-28 w-56 rounded-tl-full bg-orange-100/70" />
                  <div className="relative flex items-center gap-5">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-100 text-3xl text-orange-600">
                      ▣
                    </div>
                    <div>
                      <p className="text-lg font-medium text-slate-500">
                        Rata-Rata Transaksi
                      </p>
                      <p className="mt-1 text-3xl font-black text-orange-600">
                        {formatRupiah(averageTransaction)}
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              <section className="mb-7 grid gap-6 md:grid-cols-3">
                <div className="rounded-3xl border border-red-100 bg-red-50 p-6 shadow-sm">
                  <p className="text-base font-bold text-red-700">
                    Pesanan Online Baru
                  </p>
                  <p className="mt-2 text-4xl font-black text-red-700">
                    {onlineNewOrders.length}
                  </p>
                  <p className="mt-2 text-sm text-red-700/80">
                    Belum dihitung sebagai penjualan.
                  </p>
                </div>

                <div className="rounded-3xl border border-yellow-100 bg-yellow-50 p-6 shadow-sm">
                  <p className="text-base font-bold text-yellow-700">
                    Sedang Diproses
                  </p>
                  <p className="mt-2 text-4xl font-black text-yellow-700">
                    {onlineProcessingOrders.length}
                  </p>
                  <p className="mt-2 text-sm text-yellow-700/80">
                    Belum dihitung sebagai penjualan.
                  </p>
                </div>

                <div className="rounded-3xl border border-green-100 bg-green-50 p-6 shadow-sm">
                  <p className="text-base font-bold text-green-700">
                    Online Selesai
                  </p>
                  <p className="mt-2 text-4xl font-black text-green-700">
                    {onlineCompletedOrders.length}
                  </p>
                  <p className="mt-2 text-sm text-green-700/80">
                    Sudah masuk total penjualan.
                  </p>
                </div>
              </section>

              <section className="mb-7 grid gap-6 xl:grid-cols-[1fr_1fr_1.1fr]">
                <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
                  <div className="mb-7 flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-600">
                      ▬
                    </div>
                    <h2 className="text-2xl font-black text-slate-900">
                      Metode Pembayaran
                    </h2>
                  </div>

                  <div className="space-y-4 text-base">
                    <div className="flex justify-between border-b border-slate-100 pb-3">
                      <span className="text-slate-500">Cash</span>
                      <span className="font-black text-slate-900">
                        {formatRupiah(paymentSummary.cash)}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-3">
                      <span className="text-slate-500">QRIS</span>
                      <span className="font-black text-slate-900">
                        {formatRupiah(paymentSummary.qris)}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-3">
                      <span className="text-slate-500">Debit</span>
                      <span className="font-black text-slate-900">
                        {formatRupiah(paymentSummary.debit)}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-3">
                      <span className="text-slate-500">Lainnya</span>
                      <span className="font-black text-slate-900">
                        {formatRupiah(paymentSummary.lainnya)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 text-lg">
                      <span className="font-black text-blue-600">Total</span>
                      <span className="font-black text-blue-600">
                        {formatRupiah(totalSales)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
                  <div className="mb-7 flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-50 text-xl text-violet-600">
                      ↗
                    </div>
                    <h2 className="text-2xl font-black text-slate-900">
                      Ringkasan Kas
                    </h2>
                  </div>

                  <div className="space-y-5 text-base">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Total Bayar Diterima</span>
                      <span className="font-bold text-slate-900">
                        {formatRupiah(totalPaid)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Total Kembalian</span>
                      <span className="font-bold text-slate-900">
                        {formatRupiah(totalChange)}
                      </span>
                    </div>
                    <div className="border-t border-dashed border-slate-200 pt-7" />
                    <div className="flex justify-between text-lg">
                      <span className="font-black text-slate-800">Net Sales</span>
                      <span className="font-black text-blue-600">
                        {formatRupiah(totalSales)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
                  <div className="mb-7 flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-600">
                      ◌
                    </div>
                    <h2 className="text-2xl font-black text-slate-900">
                      Performa Kasir
                    </h2>
                  </div>

                  {cashierSummary.length === 0 ? (
                    <p className="rounded-2xl bg-slate-50 p-5 text-slate-500">
                      Belum ada transaksi yang dihitung.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {cashierSummary.map((cashier) => (
                        <div
                          key={cashier.cashier_id}
                          className="rounded-2xl border border-blue-100 bg-blue-50/60 p-5"
                        >
                          <div className="flex justify-between gap-4">
                            <span className="text-lg font-black text-slate-900">
                              {cashier.cashier_name}
                            </span>
                            <span className="font-black text-blue-600">
                              {formatRupiah(cashier.total)}
                            </span>
                          </div>
                          <p className="mt-2 text-sm font-medium text-slate-500">
                            {cashier.transactions} transaksi
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              <section className="mb-7 rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
                <h2 className="mb-6 text-2xl font-black text-slate-900">
                  Produk Terjual
                </h2>

                {productSummary.length === 0 ? (
                  <p className="rounded-2xl bg-slate-50 p-5 text-slate-500">
                    Belum ada produk terjual dari transaksi yang dihitung.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] text-base">
                      <thead>
                        <tr className="border-b border-slate-100 text-left text-sm uppercase tracking-wider text-slate-400">
                          <th className="py-4">Produk</th>
                          <th className="py-4 text-right">Qty</th>
                          <th className="py-4 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {productSummary.map((product) => (
                          <tr
                            key={product.product_name}
                            className="border-b border-slate-100"
                          >
                            <td className="py-4 font-bold text-slate-800">
                              {product.product_name}
                            </td>
                            <td className="py-4 text-right font-semibold text-slate-600">
                              {product.qty}
                            </td>
                            <td className="py-4 text-right font-black text-blue-600">
                              {formatRupiah(product.total)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {(onlineNewOrders.length > 0 || onlineProcessingOrders.length > 0) && (
                <section className="mb-7 rounded-3xl border border-yellow-200 bg-yellow-50 p-7 shadow-sm">
                  <div className="mb-5 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                    <div>
                      <h2 className="text-2xl font-black text-slate-900">
                        Pesanan Online Belum Masuk Penjualan
                      </h2>
                      <p className="text-sm text-slate-600">
                        Pesanan ini belum dihitung sampai statusnya menjadi selesai.
                      </p>
                    </div>
                    <Link
                      href="/pesanan-online"
                      className="w-fit rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-700"
                    >
                      Buka Pesanan Online
                    </Link>
                  </div>

                  <div className="space-y-3">
                    {[...onlineNewOrders, ...onlineProcessingOrders].map((trx) => {
                      const status = getOnlineStatus(trx);

                      return (
                        <div
                          key={trx.id}
                          className="rounded-2xl border border-yellow-100 bg-white p-4"
                        >
                          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                            <div>
                              <p className="font-black text-slate-900">
                                {trx.invoice_no}
                              </p>
                              <p className="mt-1 text-sm text-slate-500">
                                {formatDateTime(trx.created_at)} · {trx.customer_name || "Konsumen"}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-full px-3 py-1 text-xs font-black ${getStatusBadgeClass(status)}`}
                              >
                                {getStatusLabel(status)}
                              </span>
                              <span className="font-black text-slate-900">
                                {formatRupiah(trx.total)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              <section className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
                <h2 className="mb-6 text-2xl font-black text-slate-900">
                  Detail Transaksi Terhitung
                </h2>

                {countedTransactions.length === 0 ? (
                  <p className="rounded-2xl bg-slate-50 p-5 text-slate-500">
                    Belum ada transaksi yang dihitung pada rentang tanggal ini.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {countedTransactions.map((trx) => {
                      const online = isOnlineTransaction(trx);
                      const status = getOnlineStatus(trx);

                      return (
                        <div
                          key={trx.id}
                          className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
                        >
                          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-lg font-black text-slate-900">
                                  {trx.invoice_no}
                                </p>

                                {online && (
                                  <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-black text-white">
                                    Pesanan Online
                                  </span>
                                )}

                                {online && (
                                  <span
                                    className={`rounded-full px-3 py-1 text-xs font-black ${getStatusBadgeClass(status)}`}
                                  >
                                    {getStatusLabel(status)}
                                  </span>
                                )}
                              </div>

                              <p className="mt-1 text-sm text-slate-500">
                                {formatDateTime(trx.created_at)}
                              </p>

                              <p className="mt-2 text-sm text-slate-500">
                                {online ? "Sumber" : "Kasir"}: {" "}
                                <span className="font-bold text-slate-900">
                                  {online ? "Self Order" : trx.cashier_name || "Kasir lama"}
                                </span>
                              </p>

                              {online && trx.customer_name && (
                                <p className="mt-1 text-sm text-slate-500">
                                  Konsumen: {" "}
                                  <span className="font-bold text-slate-900">
                                    {trx.customer_name}
                                  </span>
                                </p>
                              )}
                            </div>

                            <div className="text-left xl:text-right">
                              <p className="text-2xl font-black text-blue-600">
                                {formatRupiah(trx.total)}
                              </p>
                              <p className="mt-1 text-sm font-bold uppercase text-slate-400">
                                {trx.payment_method}
                              </p>
                              <Link
                                href={`/struk/${trx.id}`}
                                className="mt-3 inline-block rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-700"
                              >
                                Lihat Struk
                              </Link>
                            </div>
                          </div>

                          <div className="mt-5 grid gap-3 xl:grid-cols-2">
                            {trx.transaction_items?.map((item) => (
                              <div
                                key={item.id}
                                className="rounded-2xl bg-slate-50 p-4 text-sm"
                              >
                                <div className="flex justify-between gap-4">
                                  <div>
                                    <p className="font-black text-slate-800">
                                      {item.product_name}
                                    </p>
                                    <p className="mt-1 text-slate-500">
                                      {item.qty} x {formatRupiah(item.price)}
                                    </p>
                                    {item.sauce_option && (
                                      <p className="mt-1 text-xs font-bold text-blue-600">
                                        Saus: {item.sauce_option}
                                      </p>
                                    )}
                                    {item.extras && item.extras.length > 0 && (
                                      <p className="mt-1 text-xs font-bold text-orange-500">
                                        Extra: {" "}
                                        {item.extras.map((extra) => extra.name).join(", ")}
                                      </p>
                                    )}
                                  </div>
                                  <p className="font-black text-slate-900">
                                    {formatRupiah(item.subtotal)}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

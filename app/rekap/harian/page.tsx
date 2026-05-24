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
  transaction_items: TransactionItem[];
};

type EmployeeUser = AppUser & {
  is_active?: boolean;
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
      setUsers([
        {
          ...user,
          is_active: true,
        },
      ]);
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

  const totalTransactions = filteredTransactions.length;

  const totalSales = filteredTransactions.reduce((sum, trx) => {
    return sum + Number(trx.total || 0);
  }, 0);

  const totalPaid = filteredTransactions.reduce((sum, trx) => {
    return sum + Number(trx.paid_amount || 0);
  }, 0);

  const totalChange = filteredTransactions.reduce((sum, trx) => {
    return sum + Number(trx.change_amount || 0);
  }, 0);

  const totalItems = filteredTransactions.reduce((sum, trx) => {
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

    filteredTransactions.forEach((trx) => {
      const method = trx.payment_method || "lainnya";

      if (method === "cash") result.cash += Number(trx.total || 0);
      else if (method === "qris") result.qris += Number(trx.total || 0);
      else if (method === "debit") result.debit += Number(trx.total || 0);
      else result.lainnya += Number(trx.total || 0);
    });

    return result;
  }, [filteredTransactions]);

  const productSummary = useMemo(() => {
    const map = new Map<string, ProductSummary>();

    filteredTransactions.forEach((trx) => {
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
  }, [filteredTransactions]);

  const cashierSummary = useMemo(() => {
    const map = new Map<string, CashierSummary>();

    filteredTransactions.forEach((trx) => {
      const id = trx.cashier_id ? String(trx.cashier_id) : "tanpa-kasir";
      const name = trx.cashier_name || "Kasir lama";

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
  }, [filteredTransactions]);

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
    <main className="min-h-screen bg-black p-5 text-white">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-orange-400">
              Rekap Penjualan
            </p>
            <h1 className="text-3xl font-black">Rekap Harian</h1>
            <p className="mt-1 text-sm text-gray-400">
              Data transaksi berdasarkan rentang tanggal dan kasir.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/"
              className="rounded-xl bg-gray-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-gray-700"
            >
              Kasir
            </Link>

            <Link
              href="/riwayat"
              className="rounded-xl bg-gray-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-gray-700"
            >
              Riwayat
            </Link>
          </div>
        </header>

        <section className="mb-6 rounded-2xl border border-gray-800 bg-gray-900/60 p-4">
          <div className="mb-3 flex flex-wrap gap-2">
            <button
              onClick={handleToday}
              className="rounded-xl bg-gray-800 px-4 py-2 text-sm font-bold text-white hover:bg-gray-700"
            >
              Hari Ini
            </button>

            <button
              onClick={handleThisWeek}
              className="rounded-xl bg-gray-800 px-4 py-2 text-sm font-bold text-white hover:bg-gray-700"
            >
              Minggu Ini
            </button>

            <button
              onClick={handleThisMonth}
              className="rounded-xl bg-gray-800 px-4 py-2 text-sm font-bold text-white hover:bg-gray-700"
            >
              Bulan Ini
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-[1fr_1fr_1fr_auto]">
            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-300">
                Tanggal Awal
              </label>

              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-gray-700 bg-gray-800 px-4 py-3 text-white outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-300">
                Tanggal Akhir
              </label>

              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-gray-700 bg-gray-800 px-4 py-3 text-white outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-300">
                Filter Kasir
              </label>

              <select
                value={selectedCashier}
                onChange={(e) => setSelectedCashier(e.target.value)}
                disabled={currentUser?.role === "kasir"}
                className="w-full rounded-xl border border-gray-700 bg-gray-800 px-4 py-3 text-white outline-none focus:border-orange-500 disabled:opacity-60"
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
                className="w-full rounded-xl bg-orange-600 px-5 py-3 font-bold text-white hover:bg-orange-500"
              >
                Terapkan
              </button>
            </div>
          </div>
        </section>

        {userLoading || loading ? (
          <div className="rounded-2xl bg-gray-900 p-8 text-center text-gray-400">
            Memuat rekap penjualan...
          </div>
        ) : (
          <>
            <section className="mb-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-2xl border border-gray-800 bg-gray-900 p-5">
                <p className="text-sm text-gray-400">Total Penjualan</p>
                <p className="mt-2 text-2xl font-black text-orange-400">
                  {formatRupiah(totalSales)}
                </p>
              </div>

              <div className="rounded-2xl border border-gray-800 bg-gray-900 p-5">
                <p className="text-sm text-gray-400">Total Transaksi</p>
                <p className="mt-2 text-2xl font-black">{totalTransactions}</p>
              </div>

              <div className="rounded-2xl border border-gray-800 bg-gray-900 p-5">
                <p className="text-sm text-gray-400">Item Terjual</p>
                <p className="mt-2 text-2xl font-black">{totalItems}</p>
              </div>

              <div className="rounded-2xl border border-gray-800 bg-gray-900 p-5">
                <p className="text-sm text-gray-400">Rata-Rata Transaksi</p>
                <p className="mt-2 text-2xl font-black">
                  {formatRupiah(averageTransaction)}
                </p>
              </div>
            </section>

            <section className="mb-6 grid gap-4 lg:grid-cols-3">
              <div className="rounded-2xl border border-gray-800 bg-gray-900 p-5">
                <h2 className="mb-4 text-lg font-bold">Metode Pembayaran</h2>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Cash</span>
                    <span className="font-bold">
                      {formatRupiah(paymentSummary.cash)}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-400">QRIS</span>
                    <span className="font-bold">
                      {formatRupiah(paymentSummary.qris)}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-400">Debit</span>
                    <span className="font-bold">
                      {formatRupiah(paymentSummary.debit)}
                    </span>
                  </div>

                  <div className="flex justify-between border-t border-gray-700 pt-3">
                    <span className="text-gray-400">Lainnya</span>
                    <span className="font-bold">
                      {formatRupiah(paymentSummary.lainnya)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-gray-800 bg-gray-900 p-5">
                <h2 className="mb-4 text-lg font-bold">Ringkasan Kas</h2>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Total Bayar Diterima</span>
                    <span className="font-bold">{formatRupiah(totalPaid)}</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-400">Total Kembalian</span>
                    <span className="font-bold">
                      {formatRupiah(totalChange)}
                    </span>
                  </div>

                  <div className="flex justify-between border-t border-gray-700 pt-3">
                    <span className="text-gray-400">Net Sales</span>
                    <span className="font-bold text-orange-400">
                      {formatRupiah(totalSales)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-gray-800 bg-gray-900 p-5">
                <h2 className="mb-4 text-lg font-bold">Performa Kasir</h2>

                {cashierSummary.length === 0 ? (
                  <p className="text-sm text-gray-400">Belum ada transaksi.</p>
                ) : (
                  <div className="space-y-3">
                    {cashierSummary.map((cashier) => (
                      <div
                        key={cashier.cashier_id}
                        className="rounded-xl bg-gray-800 p-3"
                      >
                        <div className="flex justify-between gap-3">
                          <span className="font-semibold">
                            {cashier.cashier_name}
                          </span>
                          <span className="font-bold text-orange-400">
                            {formatRupiah(cashier.total)}
                          </span>
                        </div>

                        <p className="mt-1 text-xs text-gray-400">
                          {cashier.transactions} transaksi
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <section className="mb-6 rounded-2xl border border-gray-800 bg-gray-900 p-5">
              <h2 className="mb-4 text-lg font-bold">Produk Terjual</h2>

              {productSummary.length === 0 ? (
                <p className="text-sm text-gray-400">
                  Belum ada produk terjual.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-sm">
                    <thead>
                      <tr className="border-b border-gray-800 text-left text-gray-400">
                        <th className="py-3">Produk</th>
                        <th className="py-3 text-right">Qty</th>
                        <th className="py-3 text-right">Total</th>
                      </tr>
                    </thead>

                    <tbody>
                      {productSummary.map((product) => (
                        <tr
                          key={product.product_name}
                          className="border-b border-gray-800"
                        >
                          <td className="py-3 font-semibold">
                            {product.product_name}
                          </td>
                          <td className="py-3 text-right">{product.qty}</td>
                          <td className="py-3 text-right font-bold text-orange-400">
                            {formatRupiah(product.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-gray-800 bg-gray-900 p-5">
              <h2 className="mb-4 text-lg font-bold">Detail Transaksi</h2>

              {filteredTransactions.length === 0 ? (
                <p className="text-sm text-gray-400">
                  Belum ada transaksi pada rentang tanggal ini.
                </p>
              ) : (
                <div className="space-y-3">
                  {filteredTransactions.map((trx) => (
                    <div
                      key={trx.id}
                      className="rounded-2xl border border-gray-800 bg-gray-950 p-4"
                    >
                      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div>
                          <p className="font-bold">{trx.invoice_no}</p>
                          <p className="text-sm text-gray-400">
                            {formatDateTime(trx.created_at)}
                          </p>
                          <p className="mt-1 text-sm text-gray-400">
                            Kasir: {" "}
                            <span className="font-semibold text-white">
                              {trx.cashier_name || "Kasir lama"}
                            </span>
                          </p>
                        </div>

                        <div className="text-left md:text-right">
                          <p className="text-xl font-black text-orange-400">
                            {formatRupiah(trx.total)}
                          </p>
                          <p className="text-sm uppercase text-gray-400">
                            {trx.payment_method}
                          </p>

                          <Link
                            href={`/struk/${trx.id}`}
                            className="mt-2 inline-block rounded-xl bg-gray-800 px-4 py-2 text-sm font-bold hover:bg-gray-700"
                          >
                            Lihat Struk
                          </Link>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-2 md:grid-cols-2">
                        {trx.transaction_items?.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl bg-gray-900 p-3 text-sm"
                          >
                            <div className="flex justify-between gap-3">
                              <div>
                                <p className="font-semibold">
                                  {item.product_name}
                                </p>
                                <p className="text-gray-400">
                                  {item.qty} x {formatRupiah(item.price)}
                                </p>
                                {item.sauce_option && (
                                  <p className="text-xs text-orange-300">
                                    Saus: {item.sauce_option}
                                  </p>
                                )}
                                {item.extras && item.extras.length > 0 && (
                                  <p className="text-xs text-orange-300">
                                    Extra: {item.extras.map((extra) => extra.name).join(", ")}
                                  </p>
                                )}
                              </div>

                              <p className="font-bold">
                                {formatRupiah(item.subtotal)}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

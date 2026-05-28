"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

// ========== TIPE DATA ==========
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
  notes?: string | null;
};

type Transaction = {
  id: number;
  invoice_no: string;
  total: number;
  paid_amount: number;
  change_amount: number;
  payment_method: string;
  created_at: string;
  customer_name?: string | null;
  general_note?: string | null;
  deleted_at?: string | null;
  deleted_by?: string | null;
  delete_reason?: string | null;
  transaction_items: TransactionItem[];
};

// ========== FUNGSI PEMBANTU ==========
function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(value);
}

function formatDateTime(value: string) {
  const date = new Date(value);

  return `${date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })}, ${date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

function getLocalDateString(timestamp: string): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getPaymentBadgeColor(method: string) {
  const m = method.toLowerCase();
  if (m === "cash") return "bg-emerald-50 text-emerald-700 border-emerald-100";
  if (m === "qris") return "bg-blue-50 text-blue-700 border-blue-100";
  if (m === "split") return "bg-amber-50 text-amber-700 border-amber-100";
  return "bg-slate-50 text-slate-600 border-slate-100";
}

// ========== KOMPONEN UTAMA ==========
export default function RiwayatPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [filtered, setFiltered] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const [searchInvoice, setSearchInvoice] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedMethod, setSelectedMethod] = useState("Semua Metode");

  const currentUserRole = "owner";
  const isOwner = currentUserRole === "owner";

  const fetchTransactions = async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("transactions")
      .select("*, transaction_items(*)")
      .is("deleted_at", null)
      .order("created_at", { ascending: false });

    if (error) {
      alert("Gagal mengambil riwayat: " + error.message);
      setLoading(false);
      return;
    }

    const safeData = (data || []) as Transaction[];

    setTransactions(safeData);
    setFiltered(safeData);
    setLoading(false);
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  useEffect(() => {
    let result = [...transactions];

    if (searchInvoice.trim()) {
      result = result.filter((trx) =>
        trx.invoice_no.toLowerCase().includes(searchInvoice.toLowerCase())
      );
    }

    if (selectedDate) {
      result = result.filter(
        (trx) => getLocalDateString(trx.created_at) === selectedDate
      );
    }

    if (selectedMethod !== "Semua Metode") {
      result = result.filter(
        (trx) => trx.payment_method.toLowerCase() === selectedMethod.toLowerCase()
      );
    }

    setFiltered(result);
  }, [searchInvoice, selectedDate, selectedMethod, transactions]);

  const resetFilters = () => {
    setSearchInvoice("");
    setSelectedDate("");
    setSelectedMethod("Semua Metode");
  };

  const toggleExpand = (id: number) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const handleDeleteTransaction = async (
    transactionId: number,
    invoiceNo: string
  ) => {
    if (!isOwner) {
      alert("Akses ditolak. Hanya owner yang bisa menghapus transaksi.");
      return;
    }

    const confirmDelete = window.confirm(
      `Yakin ingin menghapus permanen transaksi ${invoiceNo}? Data tidak bisa dikembalikan.`
    );

    if (!confirmDelete) return;

    const { error: itemsError } = await supabase
      .from("transaction_items")
      .delete()
      .eq("transaction_id", transactionId);

    if (itemsError) {
      alert("Gagal menghapus item transaksi: " + itemsError.message);
      return;
    }

    const { error: transactionError } = await supabase
      .from("transactions")
      .delete()
      .eq("id", transactionId);

    if (transactionError) {
      alert("Gagal menghapus transaksi: " + transactionError.message);
      return;
    }

    alert("Transaksi berhasil dihapus permanen.");
    setExpandedId(null);
    fetchTransactions();
  };

  return (
    <main className="min-h-screen bg-slate-50/50 p-6">
      <div className="mx-auto max-w-5xl">
        {/* HEADER */}
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Riwayat Transaksi
              </h1>
            </div>
            <p className="text-sm text-slate-500">
              Daftar transaksi yang sudah masuk ke database.
            </p>
          </div>

          <div className="flex gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm shadow-slate-200/50 ring-1 ring-slate-200 transition-all hover:bg-slate-50 hover:text-slate-900"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
              Kembali ke Kasir
            </Link>

            <Link
              href="/produk"
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-slate-900/20 transition-all hover:bg-slate-800"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>
              Kelola Produk
            </Link>
          </div>
        </div>

        {/* FILTER */}
        <div className="mb-8 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm shadow-slate-200/30">
          <div className="mb-4 flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
            <span className="text-sm font-semibold text-slate-700">Filter & Pencarian</span>
          </div>

          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-[180px] flex-1">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Nomor Invoice
              </label>
              <div className="relative">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                <input
                  type="text"
                  value={searchInvoice}
                  onChange={(e) => setSearchInvoice(e.target.value)}
                  placeholder="Cari INV-..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-9 pr-4 text-sm text-slate-700 outline-none transition-all placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div className="w-[180px]">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Tanggal
              </label>
              <div className="relative">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-9 pr-3 text-sm text-slate-700 outline-none transition-all focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div className="w-[180px]">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Metode Bayar
              </label>
              <div className="relative">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>
                <select
                  value={selectedMethod}
                  onChange={(e) => setSelectedMethod(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-9 pr-8 text-sm text-slate-700 outline-none transition-all focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-100"
                >
                  <option value="Semua Metode">Semua Metode</option>
                  <option value="cash">CASH</option>
                  <option value="qris">QRIS</option>
                  <option value="split">Split Bill</option>
                </select>
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"><path d="m6 9 6 6 6-6"/></svg>
              </div>
            </div>

            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
              Reset
            </button>
          </div>
        </div>

        {/* DAFTAR TRANSAKSI */}
        {loading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-100 bg-white py-16 shadow-sm">
            <div className="mb-3 h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-blue-500" />
            <p className="text-sm font-medium text-slate-500">Memuat riwayat transaksi...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-100 bg-white py-16 shadow-sm">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            </div>
            <p className="text-sm font-semibold text-slate-600">Tidak ada transaksi yang sesuai</p>
            <p className="mt-1 text-xs text-slate-400">Coba ubah filter atau pencarian Anda</p>
          </div>
        ) : (
          <div className="space-y-5">
            {filtered.map((trx) => {
              const isExpanded = expandedId === trx.id;
              const hasCustomer =
                trx.customer_name && trx.customer_name.trim() !== "";
              const hasGeneralNote =
                trx.general_note && trx.general_note.trim() !== "";

              return (
                <div
                  key={trx.id}
                  className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm shadow-slate-200/20 transition-shadow hover:shadow-md hover:shadow-slate-200/30"
                >
                  {/* HEADER KARTU */}
                  <div className="p-6">
                    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="mb-3 flex flex-wrap items-center gap-2">
                          <div className="flex items-center gap-2">
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/></svg>
                            </div>
                            <h2 className="text-lg font-bold text-slate-900">
                              {trx.invoice_no}
                            </h2>
                          </div>

                          <span className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-semibold capitalize ${getPaymentBadgeColor(trx.payment_method)}`}>
                            {trx.payment_method === "split" ? "Split Bill" : trx.payment_method}
                          </span>

                          {hasCustomer && (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                              {trx.customer_name}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 text-sm text-slate-500">
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                          {formatDateTime(trx.created_at)}
                        </div>

                        {hasGeneralNote && (
                          <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50/50 px-3 py-2 text-xs text-amber-700">
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                            <span className="italic">{trx.general_note}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col items-start md:items-end gap-3">
                        <div>
                          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Total</p>
                          <p className="text-2xl font-extrabold tracking-tight text-slate-900">
                            {formatRupiah(trx.total)}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Link
                            href={`/struk/${trx.id}`}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-slate-900/20 transition-all hover:bg-slate-800"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/><line x1="10" x2="8" y1="9" y2="9"/></svg>
                            Lihat Struk
                          </Link>

                          <Link
                            href={`/struk-kitchen/${trx.id}`}
                            target="_blank"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-orange-500/20 transition-all hover:bg-orange-600"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9V2h3v19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2Z"/><path d="M18 9V2h-3v19a2 2 0 0 0 2 2h3a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-2Z"/></svg>
                            Dapur
                          </Link>

                          {isOwner && (
                            <button
                              onClick={() =>
                                handleDeleteTransaction(trx.id, trx.invoice_no)
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl border border-red-100 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-600 transition-all hover:bg-red-100 hover:text-red-700"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                              Hapus
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* TOMBOL DROPDOWN ITEM */}
                  <button
                    onClick={() => toggleExpand(trx.id)}
                    className="flex w-full items-center justify-between border-t border-slate-100 bg-slate-50/60 px-6 py-3.5 text-left text-sm font-semibold text-slate-600 transition-all hover:bg-slate-100/80"
                  >
                    <span className="flex items-center gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/></svg>
                      Daftar Item ({trx.transaction_items?.length || 0})
                    </span>
                    <svg 
                      xmlns="http://www.w3.org/2000/svg" 
                      width="16" 
                      height="16" 
                      viewBox="0 0 24 24" 
                      fill="none" 
                      stroke="currentColor" 
                      strokeWidth="2" 
                      strokeLinecap="round" 
                      strokeLinejoin="round"
                      className={`text-slate-400 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
                    >
                      <path d="m6 9 6 6 6-6"/>
                    </svg>
                  </button>

                  {/* DAFTAR ITEM */}
                  {isExpanded && (
                    <div className="border-t border-slate-100 px-6 py-5">
                      <div className="space-y-3">
                        {trx.transaction_items?.map((item) => {
                          const extras = item.extras || [];
                          const hasItemNote =
                            item.notes && item.notes.trim() !== "";

                          return (
                            <div key={item.id} className="overflow-hidden rounded-xl border border-slate-100 bg-white">
                              {/* Main Item */}
                              <div className="p-4">
                                <div className="flex items-start justify-between gap-4">
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                      <p className="font-bold text-slate-800">
                                        {item.product_name}
                                      </p>
                                      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-500">
                                        {item.qty}x
                                      </span>
                                    </div>

                                    {item.sauce_option && (
                                      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>
                                        Saus: <span className="font-medium text-slate-700">{item.sauce_option}</span>
                                      </div>
                                    )}

                                    {hasItemNote && (
                                      <div className="mt-1.5 flex items-start gap-1.5 text-xs text-slate-400">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                                        <span className="italic">{item.notes}</span>
                                      </div>
                                    )}
                                  </div>

                                  <div className="text-right shrink-0">
                                    <p className="text-sm font-bold text-slate-800">
                                      {formatRupiah(item.subtotal)}
                                    </p>
                                    <p className="text-[11px] text-slate-400">
                                      {formatRupiah(item.price)} / item
                                    </p>
                                  </div>
                                </div>
                              </div>

                              {/* Extras */}
                              {extras.length > 0 && (
                                <div className="border-t border-dashed border-slate-100 bg-slate-50/50 px-4 py-3">
                                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Extra</p>
                                  <div className="space-y-2">
                                    {extras.map((extra) => (
                                      <div
                                        key={extra.id}
                                        className="flex items-center justify-between gap-4"
                                      >
                                        <div className="flex items-center gap-2">
                                          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-blue-400"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
                                          <span className="text-sm font-medium text-slate-700">{extra.name}</span>
                                        </div>
                                        <span className="text-sm font-semibold text-slate-600">
                                          {formatRupiah(extra.price)}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* RINGKASAN PEMBAYARAN */}
                  <div className="grid grid-cols-1 gap-px border-t border-slate-100 bg-slate-100 md:grid-cols-3">
                    <div className="flex items-center justify-between bg-white p-4 md:flex-col md:items-start md:justify-center md:gap-1">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Dibayar</p>
                      <p className="text-base font-bold text-slate-800">
                        {formatRupiah(trx.paid_amount)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between bg-white p-4 md:flex-col md:items-start md:justify-center md:gap-1">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Kembalian</p>
                      <p className="text-base font-bold text-slate-800">
                        {formatRupiah(trx.change_amount)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between bg-white p-4 md:flex-col md:items-start md:justify-center md:gap-1">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Metode</p>
                      <span className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-xs font-bold capitalize ${getPaymentBadgeColor(trx.payment_method)}`}>
                        {trx.payment_method === "split" ? "Split Bill" : trx.payment_method}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
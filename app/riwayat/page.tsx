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

// ========== KOMPONEN UTAMA ==========
export default function RiwayatPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [filtered, setFiltered] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const [searchInvoice, setSearchInvoice] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedMethod, setSelectedMethod] = useState("Semua Metode");

  // Untuk sekarang akses dibuat owner.
  // Nanti kalau sistem login sudah final, bagian ini bisa diganti ambil dari data user login.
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

    const reason = window.prompt(
      `Masukkan alasan menghapus transaksi ${invoiceNo}:`
    );

    if (!reason || reason.trim() === "") {
      alert("Penghapusan dibatalkan. Alasan wajib diisi.");
      return;
    }

    const confirmDelete = window.confirm(
      `Yakin ingin menghapus transaksi ${invoiceNo}? Transaksi akan disembunyikan dari riwayat.`
    );

    if (!confirmDelete) return;

    const { error } = await supabase
      .from("transactions")
      .update({
        deleted_at: new Date().toISOString(),
        deleted_by: "Owner",
        delete_reason: reason.trim(),
      })
      .eq("id", transactionId);

    if (error) {
      alert("Gagal menghapus transaksi: " + error.message);
      return;
    }

    alert("Transaksi berhasil dihapus.");
    setExpandedId(null);
    fetchTransactions();
  };

  return (
    <main className="min-h-screen bg-slate-100 p-6">
      <div className="mx-auto max-w-5xl">
        {/* HEADER */}
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">
              Riwayat Transaksi
            </h1>
            <p className="text-slate-500">
              Daftar transaksi yang sudah masuk ke database.
            </p>
          </div>

          <div className="flex gap-3">
            <Link
              href="/"
              className="rounded-xl bg-orange-500 px-4 py-3 font-bold text-white shadow hover:bg-orange-600"
            >
              Kembali ke Kasir
            </Link>

            <Link
              href="/produk"
              className="rounded-xl bg-slate-900 px-4 py-3 font-bold text-white shadow hover:bg-slate-800"
            >
              Kelola Produk
            </Link>
          </div>
        </div>

        {/* FILTER */}
        <div className="mb-6 rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-[180px] flex-1">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Cari berdasarkan nomor invoice...
              </label>

              <input
                type="text"
                value={searchInvoice}
                onChange={(e) => setSearchInvoice(e.target.value)}
                placeholder="INV-..."
                className="w-full rounded-xl border border-slate-300 px-4 py-2 text-sm focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div className="w-[180px]">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Pilih tanggal
              </label>

              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-4 py-2 text-sm focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div className="w-[180px]">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Metode Pembayaran
              </label>

              <select
                value={selectedMethod}
                onChange={(e) => setSelectedMethod(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-4 py-2 text-sm focus:border-orange-500 focus:outline-none"
              >
                <option value="Semua Metode">Semua Metode</option>
                <option value="cash">CASH</option>
                <option value="qris">QRIS</option>
                <option value="split">Split Bill</option>
              </select>
            </div>

            <button
              onClick={resetFilters}
              className="rounded-xl bg-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-300"
            >
              Reset Filter
            </button>
          </div>
        </div>

        {/* DAFTAR TRANSAKSI */}
        {loading ? (
          <div className="rounded-2xl bg-white p-6 text-center shadow-sm">
            Memuat riwayat...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl bg-white p-6 text-center text-slate-500 shadow-sm">
            Tidak ada transaksi yang sesuai.
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((trx) => {
              const isExpanded = expandedId === trx.id;
              const hasCustomer =
                trx.customer_name && trx.customer_name.trim() !== "";
              const hasGeneralNote =
                trx.general_note && trx.general_note.trim() !== "";

              return (
                <div
                  key={trx.id}
                  className="overflow-hidden rounded-2xl bg-white shadow-sm"
                >
                  {/* HEADER KARTU */}
                  <div className="border-b border-slate-200 p-5">
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-bold text-slate-900">
                            {trx.invoice_no}
                          </h2>

                          {hasCustomer && (
                            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
                              {trx.customer_name}
                            </span>
                          )}
                        </div>

                        <p className="text-sm text-slate-500">
                          {formatDateTime(trx.created_at)}
                        </p>

                        {hasCustomer && (
                          <p className="mt-1 text-xs text-slate-500">
                            Nama Konsumen:{" "}
                            <span className="font-medium">
                              {trx.customer_name}
                            </span>
                          </p>
                        )}

                        {hasGeneralNote && (
                          <p className="mt-1 text-xs italic text-slate-400">
                            Catatan: {trx.general_note}
                          </p>
                        )}
                      </div>

                      <div className="text-left md:text-right">
                        <p className="text-sm text-slate-500">Total</p>

                        <p className="text-xl font-bold text-slate-900">
                          {formatRupiah(trx.total)}
                        </p>

                        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:justify-end">
                          <Link
                            href={`/struk/${trx.id}`}
                            className="inline-block rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800"
                          >
                            Lihat Struk
                          </Link>

                          <Link
                            href={`/struk-kitchen/${trx.id}`}
                            target="_blank"
                            className="inline-block rounded-xl bg-orange-500 px-4 py-2 text-sm font-bold text-white hover:bg-orange-600"
                          >
                            Cetak ke Dapur
                          </Link>

                          {isOwner && (
                            <button
                              onClick={() =>
                                handleDeleteTransaction(trx.id, trx.invoice_no)
                              }
                              className="inline-block rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700"
                            >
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
                    className="flex w-full items-center justify-between bg-slate-50 px-5 py-3 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-100"
                  >
                    <span>
                      🧾 Daftar Item ({trx.transaction_items?.length || 0})
                    </span>
                    <span>{isExpanded ? "▲" : "▼"}</span>
                  </button>

                  {/* DAFTAR ITEM */}
                  {isExpanded && (
                    <div className="space-y-3 border-t border-slate-200 p-5">
                      {trx.transaction_items?.map((item) => {
                        const extras = item.extras || [];
                        const hasItemNote =
                          item.notes && item.notes.trim() !== "";

                        return (
                          <div key={item.id}>
                            <div className="rounded-xl bg-slate-50 p-3 text-sm">
                              <div className="flex justify-between gap-4">
                                <div className="flex-1">
                                  <div className="flex flex-wrap items-baseline gap-2">
                                    <p className="font-semibold text-slate-800">
                                      {item.product_name}
                                    </p>

                                    <p className="text-xs text-slate-400">
                                      {item.qty} x {formatRupiah(item.price)}
                                    </p>
                                  </div>

                                  {item.sauce_option && (
                                    <p className="mt-1 text-xs text-slate-500">
                                      Saus:{" "}
                                      <span className="font-medium text-slate-700">
                                        {item.sauce_option}
                                      </span>
                                    </p>
                                  )}

                                  {hasItemNote && (
                                    <p className="mt-1 text-xs italic text-slate-400">
                                      Catatan: {item.notes}
                                    </p>
                                  )}
                                </div>

                                <p className="font-bold text-slate-800">
                                  {formatRupiah(item.subtotal)}
                                </p>
                              </div>
                            </div>

                            {extras.map((extra) => (
                              <div
                                key={extra.id}
                                className="ml-4 mt-2 rounded-xl bg-slate-50 p-3 text-sm"
                              >
                                <div className="flex justify-between gap-4">
                                  <div className="flex-1">
                                    <div className="flex flex-wrap items-baseline gap-2">
                                      <p className="font-medium text-slate-700">
                                        Extra: {extra.name}
                                      </p>

                                      <p className="text-xs text-slate-400">
                                        1 x {formatRupiah(extra.price)}
                                      </p>
                                    </div>
                                  </div>

                                  <p className="font-bold text-slate-800">
                                    {formatRupiah(extra.price)}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* RINGKASAN PEMBAYARAN */}
                  <div className="grid grid-cols-1 gap-3 border-t border-slate-200 bg-slate-50 p-5 md:grid-cols-3">
                    <div>
                      <p className="text-sm text-slate-500">Bayar</p>
                      <p className="text-lg font-bold text-slate-800">
                        {formatRupiah(trx.paid_amount)}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm text-slate-500">Kembalian</p>
                      <p className="text-lg font-bold text-slate-800">
                        {formatRupiah(trx.change_amount)}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm text-slate-500">Metode</p>
                      <p className="text-lg font-bold uppercase text-slate-800">
                        {trx.payment_method === "split"
                          ? "Split Bill"
                          : trx.payment_method}
                      </p>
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
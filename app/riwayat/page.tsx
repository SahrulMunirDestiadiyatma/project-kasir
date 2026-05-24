"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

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
  transaction_items: TransactionItem[];
};

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function RiwayatPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTransactions = async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("transactions")
      .select("*, transaction_items(*)")
      .order("created_at", { ascending: false });

    if (error) {
      alert("Gagal mengambil riwayat: " + error.message);
      setLoading(false);
      return;
    }

    setTransactions((data || []) as Transaction[]);
    setLoading(false);
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  return (
    <main className="min-h-screen bg-slate-100 p-6">
      <div className="mx-auto max-w-5xl">
        <header className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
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
              className="rounded-xl bg-orange-500 px-4 py-3 font-bold text-white hover:bg-orange-600"
            >
              Kembali ke Kasir
            </Link>

            <Link
              href="/produk"
              className="rounded-xl bg-slate-900 px-4 py-3 font-bold text-white hover:bg-slate-800"
            >
              Kelola Produk
            </Link>
          </div>
        </header>

        {loading ? (
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            Memuat riwayat...
          </div>
        ) : transactions.length === 0 ? (
          <div className="rounded-2xl bg-white p-6 text-center text-slate-500 shadow-sm">
            Belum ada transaksi.
          </div>
        ) : (
          <div className="space-y-4">
            {transactions.map((trx) => (
              <div key={trx.id} className="rounded-2xl bg-white p-5 shadow-sm">
                <div className="mb-4 flex flex-col gap-3 border-b pb-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <h2 className="font-bold text-slate-900">
                      {trx.invoice_no}
                    </h2>
                    <p className="text-sm text-slate-500">
                      {formatDate(trx.created_at)}
                    </p>
                  </div>

                  <div className="text-left md:text-right">
                    <p className="text-sm text-slate-500">Total</p>
                    <p className="text-xl font-bold text-orange-600">
                      {formatRupiah(trx.total)}
                    </p>

                    <Link
                      href={`/struk/${trx.id}`}
                      className="mt-3 inline-block rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800"
                    >
                      Lihat Struk
                    </Link>
                  </div>
                </div>

                <div className="space-y-2">
                  {trx.transaction_items?.map((item) => {
                    const extras = item.extras || [];

                    return (
                      <div
                        key={item.id}
                        className="rounded-xl bg-slate-50 p-3 text-sm"
                      >
                        <div className="flex justify-between gap-4">
                          <div>
                            <p className="font-semibold text-slate-800">
                              {item.product_name}
                            </p>

                            <p className="text-slate-500">
                              {item.qty} x {formatRupiah(item.price)}
                            </p>

                            {item.sauce_option && (
                              <p className="mt-1 text-xs text-slate-500">
                                Saus:{" "}
                                <span className="font-semibold text-slate-700">
                                  {item.sauce_option}
                                </span>
                              </p>
                            )}

                            {extras.length > 0 && (
                              <div className="mt-1 text-xs text-slate-500">
                                <p>Extra:</p>

                                <div className="mt-1 flex flex-wrap gap-1">
                                  {extras.map((extra) => (
                                    <span
                                      key={extra.id}
                                      className="rounded-full bg-orange-100 px-2 py-1 font-semibold text-orange-700"
                                    >
                                      {extra.name} +{" "}
                                      {formatRupiah(extra.price)}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>

                          <p className="font-bold text-slate-800">
                            {formatRupiah(item.subtotal)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 grid gap-2 text-sm md:grid-cols-3">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-slate-500">Bayar</p>
                    <p className="font-bold">
                      {formatRupiah(trx.paid_amount)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-slate-500">Kembalian</p>
                    <p className="font-bold">
                      {formatRupiah(trx.change_amount)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-slate-500">Metode</p>
                    <p className="font-bold uppercase">
                      {trx.payment_method}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
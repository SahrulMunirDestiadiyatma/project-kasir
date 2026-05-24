"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "../../../lib/supabase";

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

export default function StrukPage() {
  const params = useParams();
  const id = params.id as string;

  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchTransaction = async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("transactions")
      .select("*, transaction_items(*)")
      .eq("id", id)
      .single();

    if (error) {
      alert("Gagal mengambil struk: " + error.message);
      setLoading(false);
      return;
    }

    setTransaction(data);
    setLoading(false);
  };

  useEffect(() => {
    if (id) {
      fetchTransaction();
    }
  }, [id]);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-100 p-6">
        <div className="mx-auto max-w-md rounded-2xl bg-white p-6 shadow-sm">
          Memuat struk...
        </div>
      </main>
    );
  }

  if (!transaction) {
    return (
      <main className="min-h-screen bg-slate-100 p-6">
        <div className="mx-auto max-w-md rounded-2xl bg-white p-6 shadow-sm">
          Struk tidak ditemukan.
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-6 print:bg-white print:p-0">
      <div className="mx-auto max-w-md">
        <div className="mb-4 flex gap-3 print:hidden">
          <Link
            href="/"
            className="rounded-xl bg-white px-4 py-3 font-bold text-slate-800 shadow-sm"
          >
            Kasir
          </Link>

          <Link
            href="/riwayat"
            className="rounded-xl bg-white px-4 py-3 font-bold text-slate-800 shadow-sm"
          >
            Riwayat
          </Link>

          <button
            onClick={() => window.print()}
            className="rounded-xl bg-orange-500 px-4 py-3 font-bold text-white shadow-sm hover:bg-orange-600"
          >
            Cetak Struk
          </button>
        </div>

        <section className="rounded-2xl bg-white p-6 shadow-sm print:rounded-none print:shadow-none">
          <div className="border-b border-dashed pb-4 text-center">
            <h1 className="text-2xl font-bold text-slate-900">KEBAB HOUSE</h1>
            <p className="text-sm text-slate-500">Struk Pembayaran</p>
          </div>

          <div className="border-b border-dashed py-4 text-sm">
            <div className="flex justify-between gap-4">
              <span>No Invoice</span>
              <span className="text-right font-semibold">
                {transaction.invoice_no}
              </span>
            </div>

            <div className="mt-2 flex justify-between gap-4">
              <span>Tanggal</span>
              <span className="text-right">{formatDate(transaction.created_at)}</span>
            </div>

            <div className="mt-2 flex justify-between gap-4">
              <span>Metode</span>
              <span className="uppercase">{transaction.payment_method}</span>
            </div>
          </div>

          <div className="border-b border-dashed py-4">
            {transaction.transaction_items.map((item) => {
              const extras = item.extras || [];

              return (
                <div key={item.id} className="mb-4 text-sm last:mb-0">
                  <div className="flex justify-between gap-4 font-semibold">
                    <span>{item.product_name}</span>
                    <span>{formatRupiah(item.subtotal)}</span>
                  </div>

                  <div className="mt-1 text-slate-500">
                    {item.qty} x {formatRupiah(item.price)}
                  </div>

                  {item.sauce_option && (
                    <div className="mt-1 text-xs text-slate-500">
                      Saus:{" "}
                      <span className="font-semibold text-slate-700">
                        {item.sauce_option}
                      </span>
                    </div>
                  )}

                  {extras.length > 0 && (
                    <div className="mt-1 text-xs text-slate-500">
                      Extra:
                      <ul className="mt-1 space-y-0.5 pl-3">
                        {extras.map((extra) => (
                          <li key={extra.id} className="flex justify-between">
                            <span>+ {extra.name}</span>
                            <span>{formatRupiah(extra.price)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="space-y-2 border-b border-dashed py-4 text-sm">
            <div className="flex justify-between">
              <span>Total</span>
              <span className="font-bold">{formatRupiah(transaction.total)}</span>
            </div>

            <div className="flex justify-between">
              <span>Bayar</span>
              <span>{formatRupiah(transaction.paid_amount)}</span>
            </div>

            <div className="flex justify-between">
              <span>Kembalian</span>
              <span>{formatRupiah(transaction.change_amount)}</span>
            </div>
          </div>

          <div className="pt-4 text-center text-sm text-slate-500">
            <p>Terima kasih sudah berbelanja.</p>
            <p>Silakan datang kembali.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
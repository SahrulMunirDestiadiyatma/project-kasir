"use client";

import { useEffect, useState } from "react";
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
  created_at: string;
  customer_name?: string | null;
  general_note?: string | null;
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

export default function KitchenStrukPage() {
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
      console.error("Error:", error);
      alert("Gagal mengambil pesanan: " + error.message);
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
      <div className="min-h-screen bg-slate-100 p-6">
        <div className="mx-auto max-w-md rounded-2xl bg-white p-6 text-center">
          Memuat pesanan...
        </div>
      </div>
    );
  }

  if (!transaction) {
    return (
      <div className="min-h-screen bg-slate-100 p-6">
        <div className="mx-auto max-w-md rounded-2xl bg-white p-6 text-center">
          Pesanan tidak ditemukan.
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-6 print:bg-white print:p-0">
      <div className="mx-auto max-w-md">
        {/* Tombol cetak (hanya di layar) */}
        <div className="mb-4 flex justify-center print:hidden">
          <button
            onClick={() => window.print()}
            className="rounded-xl bg-orange-500 px-6 py-3 font-bold text-white shadow hover:bg-orange-600"
          >
            🖨️ Cetak ke Dapur
          </button>
        </div>

        {/* Konten struk (ukuran 80mm saat print) */}
        <section className="rounded-2xl bg-white p-4 shadow-sm print:rounded-none print:shadow-none print:p-3">
          <style jsx global>{`
            @media print {
              body {
                margin: 0;
                padding: 0;
                background: white;
              }
              main {
                max-width: 80mm;
                margin: 0 auto;
                font-size: 12px;
              }
              .rounded-2xl {
                border-radius: 0 !important;
              }
              .shadow-sm {
                box-shadow: none !important;
              }
            }
          `}</style>

          {/* Header */}
          <div className="border-b border-dashed pb-3 text-center">
            <h1 className="text-2xl font-black text-slate-900">KEBAB HOUSE</h1>
            <p className="text-sm font-semibold text-slate-700">PESANAN DAPUR</p>
            <p className="mt-1 text-xs text-slate-500">{formatDate(transaction.created_at)}</p>
            <p className="text-xs font-mono text-slate-500">{transaction.invoice_no}</p>
          </div>

          {/* Nama Konsumen */}
          {transaction.customer_name && (
            <div className="border-b border-dashed py-3">
              <p className="text-sm font-bold text-slate-800">Konsumen:</p>
              <p className="text-base font-semibold text-slate-900">{transaction.customer_name}</p>
            </div>
          )}

          {/* Catatan Umum */}
          {transaction.general_note && (
            <div className="border-b border-dashed py-3">
              <p className="text-sm font-bold text-slate-800">Catatan Umum:</p>
              <p className="text-base italic text-slate-700">{transaction.general_note}</p>
            </div>
          )}

          {/* Daftar Item */}
          <div className="border-b border-dashed py-3">
            <p className="mb-2 text-sm font-bold text-slate-800">Detail Pesanan:</p>
            <div className="space-y-4">
              {transaction.transaction_items.map((item) => {
                const extras = item.extras || [];
                const hasItemNote = item.notes && item.notes.trim() !== "";

                return (
                  <div key={item.id} className="border-b border-gray-100 pb-3 last:border-0">
                    <div className="flex justify-between items-baseline gap-2">
                      <span className="text-lg font-bold text-slate-900">
                        {item.product_name}
                      </span>
                      <span className="text-base font-semibold text-orange-600">
                        x{item.qty}
                      </span>
                    </div>

                    {item.sauce_option && (
                      <div className="mt-1 text-sm text-slate-700">
                        🔥 Saus: <span className="font-semibold">{item.sauce_option}</span>
                      </div>
                    )}

                    {extras.length > 0 && (
                      <div className="mt-1 text-sm text-slate-700">
                        ➕ Extra:{" "}
                        {extras.map((extra) => extra.name).join(", ")}
                      </div>
                    )}

                    {hasItemNote && (
                      <div className="mt-1 text-sm italic text-blue-700">
                        📝 Catatan: {item.notes}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer */}
          <div className="pt-3 text-center text-xs text-slate-500">
            ✨ Mohon segera disiapkan ✨
          </div>
        </section>
      </div>
    </main>
  );
}
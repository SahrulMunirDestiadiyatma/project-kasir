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
  payment_method: string;
  delivery_method?: string | null;
  order_source?: string | null;
  order_status?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_city?: string | null;
  customer_district?: string | null;
  customer_detail_address?: string | null;
  customer_note?: string | null;
  general_note?: string | null;
  order_note?: string | null;
  note?: string | null;
  created_at: string;
  transaction_items: TransactionItem[];
};

function formatDate(value: string) {
  return new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getGeneralNote(transaction: Transaction) {
  const noteCandidates = [
    transaction.customer_note,
    transaction.general_note,
    transaction.order_note,
    transaction.note,
  ];

  const note = noteCandidates.find((item) => item && item.trim());

  return note?.trim() || "";
}

export default function KitchenReceiptPage() {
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
      alert("Gagal mengambil struk dapur: " + error.message);
      setLoading(false);
      return;
    }

    setTransaction(data as Transaction);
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
          Memuat struk dapur...
        </div>
      </main>
    );
  }

  if (!transaction) {
    return (
      <main className="min-h-screen bg-slate-100 p-6">
        <div className="mx-auto max-w-md rounded-2xl bg-white p-6 shadow-sm">
          Struk dapur tidak ditemukan.
        </div>
      </main>
    );
  }

  const isOnlineOrder = transaction.order_source === "online";
  const deliveryMethod = transaction.delivery_method || "PICKUP";
  const generalNote = getGeneralNote(transaction);

  return (
    <main className="min-h-screen bg-slate-100 p-6 print:bg-white print:p-0">
      <div className="mx-auto max-w-md">
        <div className="mb-4 flex gap-3 print:hidden">
          <Link
            href="/pesanan-online"
            className="rounded-xl bg-white px-4 py-3 font-bold text-slate-800 shadow-sm"
          >
            Pesanan Online
          </Link>

          <button
            onClick={() => window.print()}
            className="rounded-xl bg-red-600 px-4 py-3 font-bold text-white shadow-sm hover:bg-red-500"
          >
            Cetak Dapur
          </button>
        </div>

        <section className="rounded-2xl bg-white p-6 shadow-sm print:rounded-none print:shadow-none">
          <div className="border-b border-dashed pb-4 text-center">
            <h1 className="text-2xl font-black text-slate-900">
              STRUK DAPUR
            </h1>

            <p className="mt-1 text-sm font-bold text-slate-700">
              Kebab Blasan 5
            </p>

            {isOnlineOrder && (
              <p className="mt-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-black text-white">
                PESANAN ONLINE
              </p>
            )}
          </div>

          <div className="border-b border-dashed py-4 text-sm">
            <div className="flex justify-between gap-4">
              <span>No Invoice</span>
              <span className="text-right font-bold">
                {transaction.invoice_no}
              </span>
            </div>

            <div className="mt-2 flex justify-between gap-4">
              <span>Tanggal</span>
              <span className="text-right">
                {formatDate(transaction.created_at)}
              </span>
            </div>

            <div className="mt-2 flex justify-between gap-4">
              <span>Pengiriman</span>
              <span className="font-bold">{deliveryMethod}</span>
            </div>

            {transaction.customer_name && (
              <div className="mt-2 flex justify-between gap-4">
                <span>Konsumen</span>
                <span className="text-right font-bold">
                  {transaction.customer_name}
                </span>
              </div>
            )}

            {transaction.customer_phone && (
              <div className="mt-2 flex justify-between gap-4">
                <span>WA</span>
                <span className="text-right">{transaction.customer_phone}</span>
              </div>
            )}
          </div>

          {deliveryMethod === "KURIR" && (
            <div className="border-b border-dashed py-4 text-sm">
              <p className="font-black text-slate-900">Alamat Kurir</p>
              <p className="mt-1 text-slate-700">
                {transaction.customer_detail_address || "-"}
              </p>
              <p className="text-slate-600">
                {transaction.customer_district || "-"},{" "}
                {transaction.customer_city || "-"}
              </p>
            </div>
          )}

          {generalNote && (
            <div className="border-b border-dashed py-4">
              <p className="text-base font-black text-red-600">
                CATATAN PESANAN
              </p>
              <p className="mt-2 rounded-lg bg-red-50 p-3 text-sm font-black leading-relaxed text-slate-900">
                {generalNote}
              </p>
            </div>
          )}

          <div className="border-b border-dashed py-4">
            {transaction.transaction_items.map((item) => {
              const extras = item.extras || [];

              return (
                <div key={item.id} className="mb-5 last:mb-0">
                  <div className="flex justify-between gap-4">
                    <p className="text-lg font-black text-slate-900">
                      {item.qty}x {item.product_name}
                    </p>
                  </div>

                  {item.sauce_option && (
                    <p className="mt-1 text-sm font-bold text-slate-700">
                      Saus: {item.sauce_option}
                    </p>
                  )}

                  {extras.length > 0 && (
                    <div className="mt-1 text-sm text-slate-700">
                      <p className="font-bold">Extra:</p>
                      <ul className="ml-4 list-disc">
                        {extras.map((extra) => (
                          <li key={extra.id}>{extra.name}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {item.notes && (
                    <p className="mt-2 rounded-lg bg-slate-100 p-2 text-sm font-bold text-slate-700">
                      Catatan item: {item.notes}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-4 text-center text-xs font-bold text-slate-500">
            <p>Untuk dapur. Tidak diberikan ke konsumen.</p>
          </div>
        </section>
      </div>
    </main>
  );
}

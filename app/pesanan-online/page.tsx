"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import OnlineOrderConfirmModal from "../../components/pos/OnlineOrderConfirmModal";
import { supabase } from "../../lib/supabase";

type PrintMode = "both" | "receipt" | "kitchen";
type OrderSection = "new" | "processing" | "completed";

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

type OnlineOrder = {
  id: number;
  invoice_no: string;
  total: number;
  paid_amount: number;
  change_amount: number;
  payment_method: string;
  created_at: string;
  order_source: string;
  order_status: string;
  delivery_method: string;
  customer_name: string;
  customer_phone: string;
  customer_city: string;
  customer_district: string;
  customer_detail_address: string;
  customer_note: string;
  confirmed_at: string | null;
  confirmed_by: string | null;
  completed_at?: string | null;
  transaction_items: TransactionItem[];
};

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string | null) {
  if (!value) return "-";

  return new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getStatusLabel(status: string) {
  if (status === "selesai") return "Selesai";
  if (status === "sedang diproses") return "Sedang Diproses";
  return "Menunggu Konfirmasi";
}

function getStatusClass(status: string) {
  if (status === "selesai") return "bg-green-100 text-green-700";
  if (status === "sedang diproses") return "bg-yellow-100 text-yellow-700";
  return "bg-red-100 text-red-700";
}

function getSectionCardClass(section: OrderSection) {
  if (section === "completed") {
    return "border-green-200 bg-white";
  }

  if (section === "processing") {
    return "border-yellow-200 bg-white";
  }

  return "border-red-200 bg-white";
}

export default function PesananOnlinePage() {
  const [orders, setOrders] = useState<OnlineOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<OnlineOrder | null>(null);

  const fetchOrders = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
    }

    const { data, error } = await supabase
      .from("transactions")
      .select("*, transaction_items(*)")
      .eq("order_source", "online")
      .order("created_at", { ascending: false });

    if (error) {
      if (showLoading) {
        alert("Gagal mengambil pesanan online: " + error.message);
        setLoading(false);
      }
      return;
    }

    setOrders((data as OnlineOrder[]) || []);

    if (showLoading) {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();

    const interval = window.setInterval(() => {
      fetchOrders(false);
    }, 5000);

    const handleFocus = () => {
      fetchOrders(false);
    };

    window.addEventListener("focus", handleFocus);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
    };
  }, [fetchOrders]);

  const newOrders = useMemo(() => {
    return orders.filter((order) => {
      const status = order.order_status || "menunggu konfirmasi";
      return !order.confirmed_at || status === "menunggu konfirmasi";
    });
  }, [orders]);

  const processingOrders = useMemo(() => {
    return orders.filter((order) => {
      const status = order.order_status || "menunggu konfirmasi";
      return Boolean(order.confirmed_at) && status === "sedang diproses";
    });
  }, [orders]);

  const completedOrders = useMemo(() => {
    return orders.filter((order) => {
      const status = order.order_status || "menunggu konfirmasi";
      return Boolean(order.confirmed_at) && status === "selesai";
    });
  }, [orders]);

  const handleConfirmOrder = async (mode: PrintMode) => {
    if (!selectedOrder) return;

    setConfirming(true);

    const { error } = await supabase
      .from("transactions")
      .update({
        confirmed_at: new Date().toISOString(),
        confirmed_by: "Kasir",
        order_status: "sedang diproses",
        completed_at: null,
      })
      .eq("id", selectedOrder.id);

    if (error) {
      alert("Gagal mengonfirmasi pesanan: " + error.message);
      setConfirming(false);
      return;
    }

    if (mode === "both" || mode === "receipt") {
      window.open(`/struk/${selectedOrder.id}`, "_blank");
    }

    if (mode === "both" || mode === "kitchen") {
      window.open(`/struk-kitchen/${selectedOrder.id}`, "_blank");
    }

    setSelectedOrder(null);
    setConfirming(false);
    fetchOrders(false);
  };

  const handleUpdateStatus = async (
    transactionId: number,
    status: "sedang diproses" | "selesai"
  ) => {
    const payload =
      status === "selesai"
        ? {
            order_status: "selesai",
            completed_at: new Date().toISOString(),
          }
        : {
            order_status: "sedang diproses",
            completed_at: null,
          };

    const { error } = await supabase
      .from("transactions")
      .update(payload)
      .eq("id", transactionId);

    if (error) {
      alert("Gagal mengubah status pesanan: " + error.message);
      return;
    }

    fetchOrders(false);
  };

  const handlePrintReceipt = (orderId: number) => {
    window.open(`/struk/${orderId}`, "_blank");
  };

  const handlePrintKitchen = (orderId: number) => {
    window.open(`/struk-kitchen/${orderId}`, "_blank");
  };

  const renderOrderCard = (order: OnlineOrder, section: OrderSection) => {
    const status = order.order_status || "menunggu konfirmasi";
    const deliveryMethod = order.delivery_method || "PICKUP";

    return (
      <div
        key={order.id}
        className={`rounded-2xl border p-5 shadow-sm ${getSectionCardClass(
          section
        )}`}
      >
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-black text-slate-900">
                {order.invoice_no}
              </h2>

              <span
                className={`rounded-full px-3 py-1 text-xs font-black ${getStatusClass(
                  status
                )}`}
              >
                {getStatusLabel(status)}
              </span>
            </div>

            <p className="mt-1 text-sm text-slate-500">
              Masuk: {formatDate(order.created_at)}
            </p>

            {order.confirmed_at && (
              <p className="mt-1 text-sm text-slate-500">
                Dikonfirmasi: {formatDate(order.confirmed_at)}
              </p>
            )}

            {order.completed_at && (
              <p className="mt-1 text-sm text-slate-500">
                Selesai: {formatDate(order.completed_at)}
              </p>
            )}

            <p className="mt-2 text-sm font-semibold text-slate-700">
              {order.customer_name || "Konsumen"}
            </p>

            <p className="text-sm text-slate-500">
              WA: {order.customer_phone || "-"}
            </p>
          </div>

          <div className="text-left md:text-right">
            <p className="text-sm text-slate-500">Total</p>
            <p className="text-2xl font-black text-red-600">
              {formatRupiah(order.total)}
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          {order.transaction_items?.map((item) => {
            const extras = item.extras || [];

            return (
              <div key={item.id} className="rounded-xl bg-slate-50 p-3 text-sm">
                <div className="flex justify-between gap-4">
                  <div>
                    <p className="font-bold text-slate-900">
                      {item.product_name}
                    </p>

                    <p className="text-slate-500">
                      {item.qty} x {formatRupiah(item.price)}
                    </p>

                    {item.sauce_option && (
                      <p className="text-xs text-slate-500">
                        Saus: {item.sauce_option}
                      </p>
                    )}

                    {extras.length > 0 && (
                      <p className="text-xs text-slate-500">
                        Extra: {extras.map((extra) => extra.name).join(", ")}
                      </p>
                    )}

                    {item.notes && (
                      <p className="text-xs text-slate-500">
                        Catatan: {item.notes}
                      </p>
                    )}
                  </div>

                  <p className="font-bold text-slate-900">
                    {formatRupiah(item.subtotal)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs text-slate-500">Metode Pengiriman</p>
            <p className="font-bold text-slate-900">{deliveryMethod}</p>
          </div>

          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs text-slate-500">Pembayaran</p>
            <p className="font-bold uppercase text-slate-900">
              {order.payment_method || "cash"}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs text-slate-500">Status Pesanan</p>
            <p className="font-bold capitalize text-slate-900">
              {getStatusLabel(status)}
            </p>
          </div>
        </div>

        {deliveryMethod === "KURIR" && (
          <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm">
            <p className="font-bold text-slate-900">Alamat Pengiriman</p>
            <p className="mt-1 text-slate-600">
              {order.customer_detail_address || "-"}
            </p>
            <p className="text-slate-500">
              {order.customer_district || "-"}, {order.customer_city || "-"}
            </p>
          </div>
        )}

        {order.customer_note && (
          <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm">
            <p className="font-bold text-slate-900">Catatan Konsumen</p>
            <p className="mt-1 text-slate-600">{order.customer_note}</p>
          </div>
        )}

        <div className="mt-4 flex flex-col gap-3 md:flex-row md:flex-wrap">
          {section === "new" && (
            <button
              onClick={() => setSelectedOrder(order)}
              className="rounded-xl bg-red-600 px-4 py-3 font-bold text-white hover:bg-red-500"
            >
              Konfirmasi Pesanan
            </button>
          )}

          {section === "processing" && (
            <button
              onClick={() => handleUpdateStatus(order.id, "selesai")}
              className="rounded-xl bg-green-600 px-4 py-3 font-bold text-white hover:bg-green-500"
            >
              Selesai
            </button>
          )}

          {(section === "processing" || section === "completed") && (
            <>
              <button
                onClick={() => handlePrintReceipt(order.id)}
                className="rounded-xl bg-slate-900 px-4 py-3 font-bold text-white hover:bg-slate-800"
              >
                Cetak Struk
              </button>

              <button
                onClick={() => handlePrintKitchen(order.id)}
                className="rounded-xl bg-slate-100 px-4 py-3 font-bold text-slate-800 hover:bg-slate-200"
              >
                Cetak Dapur
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  const renderSection = (
    title: string,
    description: string,
    count: number,
    badgeClass: string,
    emptyText: string,
    content: React.ReactNode
  ) => {
    return (
      <section>
        <div className="mb-3 flex flex-col gap-2 border-t border-slate-200 pt-6 first:border-t-0 first:pt-0 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-xl font-black text-slate-900">{title}</h2>
            <p className="text-sm text-slate-500">{description}</p>
          </div>

          <span className={`w-fit rounded-full px-3 py-1 text-sm font-black ${badgeClass}`}>
            {count} pesanan
          </span>
        </div>

        {count === 0 ? (
          <div className="rounded-2xl bg-white p-6 text-center text-slate-500 shadow-sm">
            {emptyText}
          </div>
        ) : (
          <div className="space-y-4">{content}</div>
        )}
      </section>
    );
  };

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6">
          <h1 className="text-3xl font-black text-slate-900">
            Pesanan Online
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola pesanan self order dari konsumen berdasarkan status pesanan.
          </p>
        </header>

        <div className="mb-6 grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-sm font-bold text-slate-500">Pesanan Baru</p>
            <p className="mt-1 text-3xl font-black text-red-600">
              {newOrders.length}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-sm font-bold text-slate-500">Sedang Diproses</p>
            <p className="mt-1 text-3xl font-black text-yellow-600">
              {processingOrders.length}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-sm font-bold text-slate-500">Selesai</p>
            <p className="mt-1 text-3xl font-black text-green-600">
              {completedOrders.length}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl bg-white p-6 text-slate-500 shadow-sm">
            Memuat pesanan online...
          </div>
        ) : (
          <div className="space-y-8">
            {renderSection(
              "Pesanan Baru",
              "Pesanan yang masuk dari konsumen dan belum dikonfirmasi kasir.",
              newOrders.length,
              "bg-red-100 text-red-700",
              "Belum ada pesanan online baru.",
              newOrders.map((order) => renderOrderCard(order, "new"))
            )}

            {renderSection(
              "Sedang Diproses",
              "Pesanan yang sudah dikonfirmasi dan sedang disiapkan.",
              processingOrders.length,
              "bg-yellow-100 text-yellow-700",
              "Belum ada pesanan yang sedang diproses.",
              processingOrders.map((order) => renderOrderCard(order, "processing"))
            )}

            {renderSection(
              "Selesai",
              "Pesanan yang sudah selesai dibuat dan bisa dicetak ulang.",
              completedOrders.length,
              "bg-green-100 text-green-700",
              "Belum ada pesanan selesai.",
              completedOrders.map((order) => renderOrderCard(order, "completed"))
            )}
          </div>
        )}

        <OnlineOrderConfirmModal
          open={!!selectedOrder}
          invoiceNo={selectedOrder?.invoice_no || ""}
          loading={confirming}
          onClose={() => setSelectedOrder(null)}
          onConfirm={handleConfirmOrder}
        />
      </div>
    </main>
  );
}

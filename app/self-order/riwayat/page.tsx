"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import SelfOrderTopNav from "../../../components/self-order/SelfOrderTopNav";
import { supabase } from "../../../lib/supabase";

type CartExtra = {
  id: number;
  name: string;
  price: number;
};

type TransactionItem = {
  id: number;
  product_id: number;
  product_name: string;
  price: number;
  qty: number;
  subtotal: number;
  sauce_option?: string | null;
  extras?: CartExtra[] | null;
  notes?: string | null;
};

type OnlineOrder = {
  id: number;
  invoice_no: string;
  total: number;
  payment_method: string;
  delivery_method: string;
  order_status: string;
  customer_phone: string;
  customer_name: string;
  created_at: string;
  self_order_customer_id?: number | null;
  transaction_items: TransactionItem[];
};

type CustomerStorage = {
  id?: number;
  full_name?: string;
  phone?: string;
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

function getStoredCustomer() {
  if (typeof window === "undefined") return null;

  const rawCustomer = localStorage.getItem("self_order_customer");

  if (!rawCustomer) return null;

  try {
    return JSON.parse(rawCustomer) as CustomerStorage;
  } catch {
    return null;
  }
}

function getStatusStyle(status: string) {
  if (status === "selesai") {
    return "bg-green-100 text-green-700";
  }

  if (status === "sedang diproses") {
    return "bg-yellow-100 text-yellow-700";
  }

  return "bg-red-100 text-red-700";
}

function getStatusLabel(status: string) {
  if (status === "selesai") return "Selesai";
  if (status === "sedang diproses") return "Sedang Diproses";
  return "Menunggu Konfirmasi";
}

export default function SelfOrderHistoryPage() {
  const router = useRouter();

  const [customer, setCustomer] = useState<CustomerStorage | null>(null);
  const [orders, setOrders] = useState<OnlineOrder[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = useCallback(
    async (customerId: number, showLoading = true) => {
      if (showLoading) {
        setLoading(true);
      }

      const { data, error } = await supabase
        .from("transactions")
        .select("*, transaction_items(*)")
        .eq("order_source", "online")
        .eq("self_order_customer_id", customerId)
        .order("created_at", { ascending: false });

      if (error) {
        if (showLoading) {
          alert("Gagal mengambil riwayat pesanan: " + error.message);
          setLoading(false);
        }

        return;
      }

      setOrders((data as OnlineOrder[]) || []);

      if (showLoading) {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const storedCustomer = getStoredCustomer();

    if (!storedCustomer?.id) {
      router.push("/self-order/login");
      return;
    }

    setCustomer(storedCustomer);
    fetchOrders(storedCustomer.id);

    const interval = window.setInterval(() => {
      fetchOrders(storedCustomer.id!, false);
    }, 5000);

    const handleFocus = () => {
      fetchOrders(storedCustomer.id!, false);
    };

    window.addEventListener("focus", handleFocus);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
    };
  }, [fetchOrders, router]);

  const handleBuyAgain = (order: OnlineOrder) => {
    const cart = order.transaction_items.map((item, index) => {
      const extras = Array.isArray(item.extras) ? item.extras : [];

      return {
        cartKey: `repeat-${Date.now()}-${item.id}-${index}`,
        product_id: item.product_id,
        product_name: item.product_name,
        category: "",
        price: item.price,
        qty: item.qty,
        subtotal: item.subtotal,
        sauce_option: item.sauce_option || "",
        extras,
        notes: item.notes || "",
        image_url: "",
      };
    });

    localStorage.setItem("self_order_cart", JSON.stringify(cart));
    router.push("/self-order/keranjang");
  };

  return (
    <main className="min-h-screen bg-slate-50 pb-10">
      <SelfOrderTopNav />

      <section className="mx-auto max-w-5xl px-4 py-6">
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-3xl font-black text-slate-900">
              Riwayat Pesanan
            </h1>
            <p className="text-sm text-slate-500">
              Riwayat pesanan otomatis berdasarkan akun yang sedang login.
            </p>
          </div>

          <a
            href="https://wa.me/6285955114644"
            target="_blank"
            className="rounded-2xl bg-green-600 px-5 py-3 text-center font-black text-white hover:bg-green-500"
          >
            Hubungi WhatsApp
          </a>
        </div>

        {customer && (
          <div className="mb-6 rounded-3xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold text-slate-500">Akun Konsumen</p>
            <p className="mt-1 text-lg font-black text-slate-900">
              {customer.full_name || "Konsumen"}
            </p>
            <p className="text-sm text-slate-500">{customer.phone || "-"}</p>
          </div>
        )}

        {loading ? (
          <div className="rounded-3xl bg-white p-6 text-slate-500 shadow-sm">
            Memuat riwayat pesanan...
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-3xl bg-white p-10 text-center shadow-sm">
            <p className="text-lg font-bold text-slate-900">
              Belum ada riwayat pesanan.
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Pesanan yang dibuat menggunakan akun ini akan tampil di sini.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const status = order.order_status || "menunggu konfirmasi";

              return (
                <div
                  key={order.id}
                  className="rounded-3xl bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 md:flex-row md:items-start md:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-black text-slate-900">
                          {order.invoice_no}
                        </h2>

                        <span
                          className={`rounded-full px-3 py-1 text-xs font-black ${getStatusStyle(
                            status
                          )}`}
                        >
                          {getStatusLabel(status)}
                        </span>
                      </div>

                      <p className="mt-1 text-sm text-slate-500">
                        {formatDate(order.created_at)}
                      </p>

                      <p className="mt-2 text-sm text-slate-500">
                        {order.delivery_method || "PICKUP"} ·{" "}
                        {(order.payment_method || "cash").toUpperCase()}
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
                      const extras = Array.isArray(item.extras) ? item.extras : [];

                      return (
                        <div
                          key={item.id}
                          className="rounded-2xl bg-slate-50 p-3 text-sm"
                        >
                          <div className="flex justify-between gap-4">
                            <div>
                              <p className="font-black text-slate-900">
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

                            <p className="font-black text-slate-900">
                              {formatRupiah(item.subtotal)}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-4 flex flex-col gap-3 md:flex-row">
                    <button
                      onClick={() => handleBuyAgain(order)}
                      className="rounded-2xl bg-red-600 px-5 py-3 font-black text-white hover:bg-red-500"
                    >
                      Beli Lagi
                    </button>

                    <a
                      href="https://wa.me/6285955114644"
                      target="_blank"
                      className="rounded-2xl bg-green-600 px-5 py-3 text-center font-black text-white hover:bg-green-500"
                    >
                      WhatsApp
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

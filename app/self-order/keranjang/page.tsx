"use client";

import { useEffect, useState } from "react";
import AddressModal from "../../../components/self-order/AddressModal";
import { useRouter } from "next/navigation";
import SelfOrderTopNav from "../../../components/self-order/SelfOrderTopNav";
import { supabase } from "../../../lib/supabase";

type CartExtra = {
  id: number;
  name: string;
  price: number;
};

type SelfOrderCartItem = {
  cartKey: string;
  product_id: number;
  product_name: string;
  category: string;
  price: number;
  qty: number;
  subtotal: number;
  sauce_option: string;
  extras: CartExtra[];
  notes: string;
  image_url?: string | null;
};

type CustomerForm = {
  id?: number;
  full_name: string;
  phone: string;
  city: string;
  district: string;
  detail_address: string;
};

type CustomerAddress = {
  id: number;
  customer_id: number;
  label: string;
  full_name: string;
  phone: string;
  city: string;
  district: string;
  detail_address: string;
  is_default: boolean;
};

const cityOptions = [
  "Mataram",
  "Lombok Barat",
  "Lombok Tengah",
  "Lombok Timur",
  "Lombok Utara",
];

const emptyCustomer: CustomerForm = {
  full_name: "",
  phone: "",
  city: "Mataram",
  district: "",
  detail_address: "",
};

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(value);
}

function getCartFromStorage() {
  if (typeof window === "undefined") return [];

  const rawCart = localStorage.getItem("self_order_cart");

  if (!rawCart) return [];

  try {
    return JSON.parse(rawCart) as SelfOrderCartItem[];
  } catch {
    return [];
  }
}

function saveCartToStorage(cart: SelfOrderCartItem[]) {
  localStorage.setItem("self_order_cart", JSON.stringify(cart));
}

function getCustomerFromStorage() {
  if (typeof window === "undefined") return emptyCustomer;

  const rawCustomer = localStorage.getItem("self_order_customer");

  if (!rawCustomer) return emptyCustomer;

  try {
    return { ...emptyCustomer, ...JSON.parse(rawCustomer) } as CustomerForm;
  } catch {
    return emptyCustomer;
  }
}

function saveCustomerToStorage(customer: CustomerForm) {
  localStorage.setItem("self_order_customer", JSON.stringify(customer));
}

export default function SelfOrderCartPage() {
  const router = useRouter();

  const [cart, setCart] = useState<SelfOrderCartItem[]>([]);
  const [customer, setCustomer] = useState<CustomerForm>(emptyCustomer);
  const [deliveryMethod, setDeliveryMethod] = useState<"PICKUP" | "KURIR">(
    "PICKUP"
  );
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "QRIS">("CASH");
  const [orderNote, setOrderNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [qrisError, setQrisError] = useState(false);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
const [addressModalOpen, setAddressModalOpen] = useState(false);

const fetchCustomerAddresses = async (customerId: number) => {
  const { data, error } = await supabase
    .from("self_order_customer_addresses")
    .select("*")
    .eq("customer_id", customerId)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    alert("Gagal mengambil alamat tersimpan: " + error.message);
    return;
  }

  const rows = (data as CustomerAddress[]) || [];
  setAddresses(rows);

  const defaultAddress = rows.find((address) => address.is_default) || rows[0];

  if (defaultAddress) {
    setSelectedAddressId(defaultAddress.id);

    setCustomer((prev) => ({
      ...prev,
      full_name: defaultAddress.full_name || prev.full_name,
      phone: defaultAddress.phone || prev.phone,
      city: defaultAddress.city || prev.city,
      district: defaultAddress.district || prev.district,
      detail_address: defaultAddress.detail_address || prev.detail_address,
    }));
  }
};

const handleSelectAddress = (value: string) => {
  const addressId = Number(value);
  setSelectedAddressId(addressId);

  const selectedAddress = addresses.find((address) => address.id === addressId);

  if (!selectedAddress) return;

  const nextCustomer = {
    ...customer,
    full_name: selectedAddress.full_name,
    phone: selectedAddress.phone,
    city: selectedAddress.city,
    district: selectedAddress.district,
    detail_address: selectedAddress.detail_address,
  };

  setCustomer(nextCustomer);
  saveCustomerToStorage(nextCustomer);
};

const handleAddressSaved = (address: CustomerAddress) => {
  setAddresses((prev) => [address, ...prev]);
  setSelectedAddressId(address.id);

  const nextCustomer = {
    ...customer,
    full_name: address.full_name,
    phone: address.phone,
    city: address.city,
    district: address.district,
    detail_address: address.detail_address,
  };

  setCustomer(nextCustomer);
  saveCustomerToStorage(nextCustomer);
};

  useEffect(() => {
  const storedCustomer = getCustomerFromStorage();

  setCart(getCartFromStorage());
  setCustomer(storedCustomer);

  if (storedCustomer.id) {
    fetchCustomerAddresses(storedCustomer.id);
  }
}, []);

  const total = cart.reduce((sum, item) => sum + item.subtotal, 0);
  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);

  const updateQty = (cartKey: string, nextQty: number) => {
    if (nextQty < 1) return;

    setCart((prev) => {
      const nextCart = prev.map((item) =>
        item.cartKey === cartKey
          ? {
              ...item,
              qty: nextQty,
              subtotal: item.price * nextQty,
            }
          : item
      );

      saveCartToStorage(nextCart);
      return nextCart;
    });
  };

  const removeItem = (cartKey: string) => {
    setCart((prev) => {
      const nextCart = prev.filter((item) => item.cartKey !== cartKey);
      saveCartToStorage(nextCart);
      return nextCart;
    });
  };

  const handleSubmitOrder = async () => {
    if (cart.length === 0) {
      alert("Keranjang masih kosong.");
      return;
    }

    if (!customer.id) {
  alert("Silakan login atau daftar akun terlebih dahulu sebelum membuat pesanan.");
  router.push("/self-order/login");
  return;
}

    if (!customer.full_name.trim()) {
      alert("Nama wajib diisi.");
      return;
    }

    if (!customer.phone.trim()) {
      alert("Nomor WhatsApp wajib diisi.");
      return;
    }

    if (deliveryMethod === "KURIR") {
      if (!customer.city || !customer.district.trim() || !customer.detail_address.trim()) {
        alert("Alamat pengiriman wajib lengkap untuk metode KURIR.");
        return;
      }
    }

    if (orderNote.length > 500) {
      alert("Catatan maksimal 500 huruf.");
      return;
    }

    setSubmitting(true);

    const invoiceNo = `ONL-${Date.now()}`;

    saveCustomerToStorage(customer);

    const { data: transaction, error: transactionError } = await supabase
      .from("transactions")
      .insert({
        invoice_no: invoiceNo,
        self_order_customer_id: customer.id,
        total,
        paid_amount: total,
        change_amount: 0,
        payment_method: paymentMethod.toLowerCase(),
        order_source: "online",
        order_status: "menunggu konfirmasi",
        delivery_method: deliveryMethod,
        customer_name: customer.full_name.trim(),
        customer_phone: customer.phone.trim(),
        customer_city: deliveryMethod === "KURIR" ? customer.city : "",
        customer_district:
          deliveryMethod === "KURIR" ? customer.district.trim() : "",
        customer_detail_address:
          deliveryMethod === "KURIR" ? customer.detail_address.trim() : "",
        customer_note: orderNote.trim(),
      })
      .select()
      .single();

    if (transactionError) {
      alert("Gagal membuat pesanan: " + transactionError.message);
      setSubmitting(false);
      return;
    }

    const items = cart.map((item) => ({
      transaction_id: transaction.id,
      product_id: item.product_id,
      product_name: item.product_name,
      price: item.price,
      qty: item.qty,
      subtotal: item.subtotal,
      sauce_option: item.sauce_option,
      extras: item.extras,
      notes: item.notes,
    }));

    const { error: itemsError } = await supabase
      .from("transaction_items")
      .insert(items);

    if (itemsError) {
      alert("Pesanan utama tersimpan, tapi item gagal disimpan: " + itemsError.message);
      setSubmitting(false);
      return;
    }

    localStorage.removeItem("self_order_cart");
    setCart([]);
    setSubmitting(false);
    router.push("/self-order/riwayat");
  };

  return (
    <main className="min-h-screen bg-slate-50 pb-10">
      <SelfOrderTopNav />

      <section className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-6">
          <h1 className="text-3xl font-black text-slate-900">Keranjang</h1>
          <p className="text-sm text-slate-500">
            Periksa pesanan, alamat, pembayaran, dan metode pengiriman.
          </p>
        </div>

        {cart.length === 0 ? (
          <div className="rounded-3xl bg-white p-10 text-center shadow-sm">
            <p className="text-lg font-bold text-slate-900">
              Keranjang masih kosong.
            </p>
            <button
              onClick={() => router.push("/self-order")}
              className="mt-4 rounded-2xl bg-red-600 px-5 py-3 font-bold text-white hover:bg-red-500"
            >
              Pilih Menu
            </button>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            <section className="space-y-4 lg:col-span-2">
              {cart.map((item) => {
                const extras = Array.isArray(item.extras) ? item.extras : [];

                return (
                  <div
                    key={item.cartKey}
                    className="rounded-3xl bg-white p-4 shadow-sm"
                  >
                    <div className="flex gap-4">
                      <div className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-slate-100">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.product_name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-4xl">
                            🌯
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h2 className="font-black text-slate-900">
                              {item.product_name}
                            </h2>

                            <p className="text-sm text-slate-500">
                              {formatRupiah(item.price)}
                            </p>
                          </div>

                          <button
                            onClick={() => removeItem(item.cartKey)}
                            className="text-sm font-bold text-red-500"
                          >
                            Hapus
                          </button>
                        </div>

                        {item.sauce_option && (
                          <p className="mt-2 text-xs text-slate-500">
                            Saus:{" "}
                            <span className="font-bold text-slate-700">
                              {item.sauce_option}
                            </span>
                          </p>
                        )}

                        {extras.length > 0 && (
                          <p className="mt-1 text-xs text-slate-500">
                            Extra: {extras.map((extra) => extra.name).join(", ")}
                          </p>
                        )}

                        {item.notes && (
                          <p className="mt-1 text-xs text-slate-500">
                            Catatan: {item.notes}
                          </p>
                        )}

                        <div className="mt-4 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() =>
                                updateQty(item.cartKey, item.qty - 1)
                              }
                              className="h-9 w-9 rounded-xl bg-slate-100 text-lg font-black"
                            >
                              -
                            </button>

                            <span className="w-8 text-center font-black">
                              {item.qty}
                            </span>

                            <button
                              onClick={() =>
                                updateQty(item.cartKey, item.qty + 1)
                              }
                              className="h-9 w-9 rounded-xl bg-slate-100 text-lg font-black"
                            >
                              +
                            </button>
                          </div>

                          <p className="font-black text-red-600">
                            {formatRupiah(item.subtotal)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>

            <aside className="h-fit rounded-3xl bg-white p-5 shadow-sm lg:sticky lg:top-24">
              <h2 className="text-xl font-black text-slate-900">
                Checkout
              </h2>

              <div className="mt-4 space-y-4">
                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-700">
                    Nama
                  </label>
                  <input
                    value={customer.full_name}
                    onChange={(e) =>
                      setCustomer({ ...customer, full_name: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
                    placeholder="Nama lengkap"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-700">
                    No WhatsApp
                  </label>
                  <input
                    value={customer.phone}
                    onChange={(e) =>
                      setCustomer({ ...customer, phone: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
                    placeholder="08xxxxxxxxxx"
                  />
                </div>

                <div>
                  <p className="mb-2 text-sm font-bold text-slate-700">
                    Metode Pengiriman
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    {(["PICKUP", "KURIR"] as const).map((method) => (
                      <button
                        key={method}
                        onClick={() => setDeliveryMethod(method)}
                        className={`rounded-xl px-3 py-3 text-sm font-black ${
                          deliveryMethod === method
                            ? "bg-red-600 text-white"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {method === "PICKUP" ? "Pickup" : "Kurir"}
                      </button>
                    ))}
                  </div>
                </div>

                {deliveryMethod === "KURIR" && (
  <div className="space-y-3 rounded-2xl bg-slate-50 p-4">
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-sm font-black text-slate-900">
          Alamat Pengiriman
        </p>
        <p className="text-xs text-slate-500">
          Pilih alamat tersimpan atau tambahkan alamat baru.
        </p>
      </div>

      <button
        type="button"
        onClick={() => {
          if (!customer.id) {
            alert("Silakan login atau daftar akun terlebih dahulu.");
            router.push("/self-order/login");
            return;
          }

          setAddressModalOpen(true);
        }}
        className="rounded-xl bg-red-600 px-3 py-2 text-xs font-black text-white hover:bg-red-500"
      >
        Tambahkan Alamat
      </button>
    </div>

    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm">
  <p className="font-black text-amber-900">
    Ongkir dibayar langsung ke kurir
  </p>

  <div className="mt-2 space-y-1 text-amber-800">
    <div className="flex items-center justify-between gap-3">
      <span>Area Mataram</span>
      <span className="font-black">Rp 10.000</span>
      <span>Area Lobar</span>
      <span className="font-black">Rp 15.000 - 25.000</span>
    </div>
  </div>
</div>

    {addresses.length > 0 && (
      <div>
        <label className="mb-2 block text-sm font-bold text-slate-700">
          Alamat Tersimpan
        </label>

        <select
          value={selectedAddressId || ""}
          onChange={(e) => handleSelectAddress(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-red-500"
        >
          {addresses.map((address) => (
            <option key={address.id} value={address.id}>
              {address.label} - {address.district}, {address.city}
              {address.is_default ? " (Utama)" : ""}
            </option>
          ))}
        </select>
      </div>
    )}

    <div>
      <label className="mb-2 block text-sm font-bold text-slate-700">
        Kota/Kabupaten
      </label>
      <select
        value={customer.city}
        onChange={(e) =>
          setCustomer({ ...customer, city: e.target.value })
        }
        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-red-500"
      >
        {cityOptions.map((city) => (
          <option key={city} value={city}>
            {city}
          </option>
        ))}
      </select>
    </div>

    <div>
      <label className="mb-2 block text-sm font-bold text-slate-700">
        Kecamatan
      </label>
      <input
        value={customer.district}
        onChange={(e) =>
          setCustomer({
            ...customer,
            district: e.target.value,
          })
        }
        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-red-500"
        placeholder="Contoh: Selaparang"
      />
    </div>

    <div>
      <label className="mb-2 block text-sm font-bold text-slate-700">
        Detail Alamat
      </label>
      <textarea
        value={customer.detail_address}
        onChange={(e) =>
          setCustomer({
            ...customer,
            detail_address: e.target.value,
          })
        }
        className="min-h-20 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-red-500"
        placeholder="Nama jalan, nomor rumah, patokan..."
      />
    </div>
  </div>
)}

                <div>
                  <p className="mb-2 text-sm font-bold text-slate-700">
                    Metode Pembayaran
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    {(["CASH", "QRIS"] as const).map((method) => (
                      <button
                        key={method}
                        onClick={() => setPaymentMethod(method)}
                        className={`rounded-xl px-3 py-3 text-sm font-black ${
                          paymentMethod === method
                            ? "bg-red-600 text-white"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {method}
                      </button>
                    ))}
                  </div>

                  {paymentMethod === "QRIS" && (
                    <div className="mt-3 rounded-2xl bg-slate-50 p-4 text-center">
                      {!qrisError ? (
                        <img
                          src="/qris.png"
                          alt="QRIS Kebab Blasan 5"
                          onError={() => setQrisError(true)}
                          className="mx-auto h-40 w-40 rounded-xl border border-slate-200 bg-white object-contain p-2"
                        />
                      ) : (
                        <p className="text-sm font-bold text-slate-500">
                          Gambar QRIS belum tersedia. Tambahkan file qris.png di
                          folder public.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-700">
                    Catatan Pesanan
                  </label>
                  <textarea
                    value={orderNote}
                    onChange={(e) => setOrderNote(e.target.value)}
                    maxLength={500}
                    className="min-h-24 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
                    placeholder="Catatan maksimal 500 huruf"
                  />
                  <p className="mt-1 text-right text-xs text-slate-400">
                    {orderNote.length}/500
                  </p>
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <div className="mb-2 flex justify-between text-sm">
                    <span className="text-slate-500">Total Item</span>
                    <span className="font-bold">{totalQty}</span>
                  </div>

                  <div className="flex justify-between text-xl font-black">
                    <span>Total</span>
                    <span className="text-red-600">{formatRupiah(total)}</span>
                  </div>
                </div>

                <button
                  onClick={handleSubmitOrder}
                  disabled={submitting}
                  className="w-full rounded-2xl bg-red-600 py-4 font-black text-white hover:bg-red-500 disabled:opacity-60"
                >
                  {submitting ? "Memproses..." : "Pesan Sekarang"}
                </button>
              </div>
            </aside>
          </div>
        )}
      </section>
      <AddressModal
  open={addressModalOpen}
  customerId={customer.id || null}
  defaultFullName={customer.full_name}
  defaultPhone={customer.phone}
  onClose={() => setAddressModalOpen(false)}
  onSaved={handleAddressSaved}
/>
    </main>
  );
}
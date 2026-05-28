"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import SelfOrderTopNav from "../../../components/self-order/SelfOrderTopNav";
import AddressModal from "../../../components/self-order/AddressModal";
import { supabase } from "../../../lib/supabase";
import { hashSelfOrderPassword } from "../../../lib/self-order-auth";

type Customer = {
  id: number;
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

function getStoredCustomer() {
  if (typeof window === "undefined") return null;

  const rawCustomer = localStorage.getItem("self_order_customer");

  if (!rawCustomer) return null;

  try {
    return JSON.parse(rawCustomer) as Customer;
  } catch {
    return null;
  }
}

export default function SelfOrderAccountPage() {
  const router = useRouter();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [profileForm, setProfileForm] = useState({
    full_name: "",
    phone: "",
    city: "Mataram",
    district: "",
    detail_address: "",
  });

  const [passwordForm, setPasswordForm] = useState({
    new_password: "",
    confirm_password: "",
  });

  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const fetchCustomer = async (storedCustomer: Customer) => {
    setLoading(true);

    const { data, error } = await supabase
      .from("self_order_customers")
      .select("*")
      .eq("id", storedCustomer.id)
      .single();

    if (error) {
      alert("Gagal mengambil data akun: " + error.message);
      setLoading(false);
      return;
    }

    const nextCustomer = {
      id: data.id,
      full_name: data.full_name,
      phone: data.phone,
      city: data.city,
      district: data.district,
      detail_address: data.detail_address,
    };

    setCustomer(nextCustomer);
    setProfileForm({
      full_name: nextCustomer.full_name || "",
      phone: nextCustomer.phone || "",
      city: nextCustomer.city || "Mataram",
      district: nextCustomer.district || "",
      detail_address: nextCustomer.detail_address || "",
    });

    localStorage.setItem("self_order_customer", JSON.stringify(nextCustomer));
    setLoading(false);
  };

  const fetchAddresses = async (customerId: number) => {
    const { data, error } = await supabase
      .from("self_order_customer_addresses")
      .select("*")
      .eq("customer_id", customerId)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      alert("Gagal mengambil alamat: " + error.message);
      return;
    }

    setAddresses((data as CustomerAddress[]) || []);
  };

  useEffect(() => {
    const storedCustomer = getStoredCustomer();

    if (!storedCustomer?.id) {
      router.push("/self-order/login");
      return;
    }

    setCustomer(storedCustomer);
    fetchCustomer(storedCustomer);
    fetchAddresses(storedCustomer.id);
  }, [router]);

  const handleUpdateProfile = async () => {
    if (!customer) return;

    if (!profileForm.full_name.trim()) {
      alert("Nama wajib diisi.");
      return;
    }

    if (!profileForm.phone.trim()) {
      alert("Nomor WhatsApp wajib diisi.");
      return;
    }

    if (
      !profileForm.city ||
      !profileForm.district.trim() ||
      !profileForm.detail_address.trim()
    ) {
      alert("Alamat utama wajib lengkap.");
      return;
    }

    setSavingProfile(true);

    const payload = {
      full_name: profileForm.full_name.trim(),
      phone: profileForm.phone.trim(),
      city: profileForm.city,
      district: profileForm.district.trim(),
      detail_address: profileForm.detail_address.trim(),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("self_order_customers")
      .update(payload)
      .eq("id", customer.id)
      .select()
      .single();

    if (error) {
      alert("Gagal menyimpan profil: " + error.message);
      setSavingProfile(false);
      return;
    }

    const nextCustomer = {
      id: data.id,
      full_name: data.full_name,
      phone: data.phone,
      city: data.city,
      district: data.district,
      detail_address: data.detail_address,
    };

    setCustomer(nextCustomer);
    localStorage.setItem("self_order_customer", JSON.stringify(nextCustomer));

    alert("Profil berhasil diperbarui.");
    setSavingProfile(false);
  };

  const handleUpdatePassword = async () => {
    if (!customer) return;

    if (!passwordForm.new_password.trim()) {
      alert("Password baru wajib diisi.");
      return;
    }

    if (passwordForm.new_password.length < 6) {
      alert("Password minimal 6 karakter.");
      return;
    }

    if (passwordForm.new_password !== passwordForm.confirm_password) {
      alert("Konfirmasi password tidak sama.");
      return;
    }

    setSavingPassword(true);

    const passwordHash = await hashSelfOrderPassword(
      customer.phone,
      passwordForm.new_password
    );

    const { error } = await supabase
      .from("self_order_customers")
      .update({
        password_hash: passwordHash,
        updated_at: new Date().toISOString(),
      })
      .eq("id", customer.id);

    if (error) {
      alert("Gagal mengubah password: " + error.message);
      setSavingPassword(false);
      return;
    }

    setPasswordForm({
      new_password: "",
      confirm_password: "",
    });

    alert("Password berhasil diperbarui.");
    setSavingPassword(false);
  };

  const handleAddressSaved = async (address: CustomerAddress) => {
    if (!customer) return;

    await fetchAddresses(customer.id);

    if (address.is_default) {
      await fetchCustomer(customer);
    }
  };

  const handleSetDefaultAddress = async (address: CustomerAddress) => {
    if (!customer) return;

    await supabase
      .from("self_order_customer_addresses")
      .update({ is_default: false })
      .eq("customer_id", customer.id);

    const { error } = await supabase
      .from("self_order_customer_addresses")
      .update({
        is_default: true,
        updated_at: new Date().toISOString(),
      })
      .eq("id", address.id);

    if (error) {
      alert("Gagal menjadikan alamat utama: " + error.message);
      return;
    }

    const { data, error: updateCustomerError } = await supabase
      .from("self_order_customers")
      .update({
        full_name: address.full_name,
        phone: address.phone,
        city: address.city,
        district: address.district,
        detail_address: address.detail_address,
        updated_at: new Date().toISOString(),
      })
      .eq("id", customer.id)
      .select()
      .single();

    if (updateCustomerError) {
      alert("Alamat utama tersimpan, tapi profil gagal diperbarui.");
      fetchAddresses(customer.id);
      return;
    }

    const nextCustomer = {
      id: data.id,
      full_name: data.full_name,
      phone: data.phone,
      city: data.city,
      district: data.district,
      detail_address: data.detail_address,
    };

    setCustomer(nextCustomer);
    setProfileForm({
      full_name: nextCustomer.full_name,
      phone: nextCustomer.phone,
      city: nextCustomer.city,
      district: nextCustomer.district,
      detail_address: nextCustomer.detail_address,
    });

    localStorage.setItem("self_order_customer", JSON.stringify(nextCustomer));
    fetchAddresses(customer.id);
  };

  const handleDeleteAddress = async (addressId: number) => {
    const confirmDelete = confirm("Hapus alamat ini?");

    if (!confirmDelete) return;

    const { error } = await supabase
      .from("self_order_customer_addresses")
      .delete()
      .eq("id", addressId);

    if (error) {
      alert("Gagal menghapus alamat: " + error.message);
      return;
    }

    setAddresses((prev) => prev.filter((address) => address.id !== addressId));
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50">
        <SelfOrderTopNav />

        <section className="mx-auto max-w-6xl px-4 py-10">
          <div className="rounded-3xl bg-white p-6 text-slate-500 shadow-sm">
            Memuat akun...
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 pb-10">
      <SelfOrderTopNav />

      <section className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-6">
          <h1 className="text-3xl font-black text-slate-900">Akun Saya</h1>
          <p className="text-sm text-slate-500">
            Kelola profil, password, dan alamat pengiriman.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <section className="space-y-6 lg:col-span-2">
            <div className="rounded-3xl bg-white p-5 shadow-sm">
              <h2 className="text-xl font-black text-slate-900">
                Profil Konsumen
              </h2>

              <div className="mt-5 grid gap-4">
                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-700">
                    Nama
                  </label>
                  <input
                    value={profileForm.full_name}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        full_name: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-700">
                    No WhatsApp
                  </label>
                  <input
                    value={profileForm.phone}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        phone: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
                  />
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="mb-4 text-sm font-black text-slate-900">
                    Alamat Utama
                  </p>

                  <div className="grid gap-4">
                    <div>
                      <label className="mb-2 block text-sm font-bold text-slate-700">
                        Kota/Kabupaten
                      </label>
                      <select
                        value={profileForm.city}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            city: e.target.value,
                          })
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
                        value={profileForm.district}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            district: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-red-500"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-bold text-slate-700">
                        Detail Alamat
                      </label>
                      <textarea
                        value={profileForm.detail_address}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            detail_address: e.target.value,
                          })
                        }
                        className="min-h-24 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-red-500"
                      />
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleUpdateProfile}
                  disabled={savingProfile}
                  className="rounded-2xl bg-red-600 py-4 font-black text-white hover:bg-red-500 disabled:opacity-60"
                >
                  {savingProfile ? "Menyimpan..." : "Simpan Profil"}
                </button>
              </div>
            </div>

            <div className="rounded-3xl bg-white p-5 shadow-sm">
              <h2 className="text-xl font-black text-slate-900">
                Ubah Password
              </h2>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-700">
                    Password Baru
                  </label>
                  <input
                    type="password"
                    value={passwordForm.new_password}
                    onChange={(e) =>
                      setPasswordForm({
                        ...passwordForm,
                        new_password: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
                    placeholder="Minimal 6 karakter"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-700">
                    Konfirmasi Password
                  </label>
                  <input
                    type="password"
                    value={passwordForm.confirm_password}
                    onChange={(e) =>
                      setPasswordForm({
                        ...passwordForm,
                        confirm_password: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
                    placeholder="Ulangi password"
                  />
                </div>
              </div>

              <button
                onClick={handleUpdatePassword}
                disabled={savingPassword}
                className="mt-5 rounded-2xl bg-slate-900 px-5 py-4 font-black text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {savingPassword ? "Menyimpan..." : "Ubah Password"}
              </button>
            </div>
          </section>

          <aside className="h-fit rounded-3xl bg-white p-5 shadow-sm lg:sticky lg:top-24">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-black text-slate-900">
                  Alamat Tersimpan
                </h2>
                <p className="text-sm text-slate-500">
                  Gunakan alamat ini saat checkout kurir.
                </p>
              </div>

              <button
                onClick={() => setAddressModalOpen(true)}
                className="rounded-xl bg-red-600 px-3 py-2 text-xs font-black text-white hover:bg-red-500"
              >
                Tambah
              </button>
            </div>

            <div className="mt-5 space-y-3">
              {addresses.length === 0 ? (
                <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
                  Belum ada alamat tambahan.
                </div>
              ) : (
                addresses.map((address) => (
                  <div
                    key={address.id}
                    className="rounded-2xl border border-slate-200 p-4"
                  >
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <p className="font-black text-slate-900">
                        {address.label}
                      </p>

                      {address.is_default && (
                        <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-black text-green-700">
                          Utama
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-bold text-slate-700">
                      {address.full_name}
                    </p>

                    <p className="text-sm text-slate-500">{address.phone}</p>

                    <p className="mt-2 text-sm text-slate-600">
                      {address.detail_address}
                    </p>

                    <p className="text-sm text-slate-500">
                      {address.district}, {address.city}
                    </p>

                    <div className="mt-4 flex flex-col gap-2">
                      {!address.is_default && (
                        <button
                          onClick={() => handleSetDefaultAddress(address)}
                          className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-black text-white hover:bg-slate-800"
                        >
                          Jadikan Utama
                        </button>
                      )}

                      <button
                        onClick={() => handleDeleteAddress(address.id)}
                        className="rounded-xl bg-red-50 px-4 py-2 text-sm font-black text-red-600 hover:bg-red-100"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      </section>

      <AddressModal
        open={addressModalOpen}
        customerId={customer?.id || null}
        defaultFullName={customer?.full_name || ""}
        defaultPhone={customer?.phone || ""}
        onClose={() => setAddressModalOpen(false)}
        onSaved={handleAddressSaved}
      />
    </main>
  );
}

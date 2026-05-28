"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SelfOrderTopNav from "../../../components/self-order/SelfOrderTopNav";
import { supabase } from "../../../lib/supabase";
import { hashSelfOrderPassword } from "../../../lib/self-order-auth";

const cityOptions = [
  "Mataram",
  "Lombok Barat",
  "Lombok Tengah",
  "Lombok Timur",
  "Lombok Utara",
];

export default function SelfOrderRegisterPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    password: "",
    confirm_password: "",
    city: "Mataram",
    district: "",
    detail_address: "",
  });

  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!form.full_name.trim()) {
      alert("Nama wajib diisi.");
      return;
    }

    if (!form.phone.trim()) {
      alert("Nomor WhatsApp wajib diisi.");
      return;
    }

    if (!form.password.trim()) {
      alert("Password wajib diisi.");
      return;
    }

    if (form.password.length < 6) {
      alert("Password minimal 6 karakter.");
      return;
    }

    if (form.password !== form.confirm_password) {
      alert("Konfirmasi password tidak sama.");
      return;
    }

    if (!form.city || !form.district.trim() || !form.detail_address.trim()) {
      alert("Alamat wajib dilengkapi.");
      return;
    }

    setLoading(true);

    const passwordHash = await hashSelfOrderPassword(
      form.phone,
      form.password
    );

    const payload = {
      full_name: form.full_name.trim(),
      phone: form.phone.trim(),
      password_hash: passwordHash,
      city: form.city,
      district: form.district.trim(),
      detail_address: form.detail_address.trim(),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("self_order_customers")
      .upsert(payload, { onConflict: "phone" })
      .select()
      .single();

    if (error) {
      alert("Gagal daftar akun: " + error.message);
      setLoading(false);
      return;
    }

    const customer = {
      id: data.id,
      full_name: data.full_name,
      phone: data.phone,
      city: data.city,
      district: data.district,
      detail_address: data.detail_address,
    };

    localStorage.setItem("self_order_customer", JSON.stringify(customer));
    localStorage.setItem(
      "self_order_customer_session",
      JSON.stringify({
        id: data.id,
        full_name: data.full_name,
        phone: data.phone,
      })
    );

    setLoading(false);
    router.push("/self-order");
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <SelfOrderTopNav />

      <section className="mx-auto max-w-2xl px-4 py-10">
        <div className="rounded-3xl bg-white p-6 shadow-sm">
          <h1 className="text-3xl font-black text-slate-900">
            Daftar Akun Konsumen
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Data ini akan otomatis digunakan saat checkout.
          </p>

          <div className="mt-6 grid gap-4">
            <div>
              <label className="mb-2 block text-sm font-bold text-slate-700">
                Nama
              </label>

              <input
                value={form.full_name}
                onChange={(e) =>
                  setForm({ ...form, full_name: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
                placeholder="Nama lengkap"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold text-slate-700">
                No Telpon/WhatsApp
              </label>

              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
                placeholder="08xxxxxxxxxx"
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-bold text-slate-700">
                  Password
                </label>

                <input
                  type="password"
                  value={form.password}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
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
                  value={form.confirm_password}
                  onChange={(e) =>
                    setForm({ ...form, confirm_password: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
                  placeholder="Ulangi password"
                />
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="mb-4 text-sm font-black text-slate-900">
                Alamat
              </p>

              <div className="grid gap-4">
                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-700">
                    Kota/Kabupaten
                  </label>

                  <select
                    value={form.city}
                    onChange={(e) =>
                      setForm({ ...form, city: e.target.value })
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
                    value={form.district}
                    onChange={(e) =>
                      setForm({ ...form, district: e.target.value })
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
                    value={form.detail_address}
                    onChange={(e) =>
                      setForm({ ...form, detail_address: e.target.value })
                    }
                    className="min-h-24 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-red-500"
                    placeholder="Nama jalan, nomor rumah, patokan..."
                  />
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={handleRegister}
            disabled={loading}
            className="mt-5 w-full rounded-2xl bg-red-600 py-4 font-black text-white hover:bg-red-500 disabled:opacity-60"
          >
            {loading ? "Menyimpan..." : "Daftar Akun"}
          </button>

          <p className="mt-5 text-center text-sm text-slate-500">
            Sudah punya akun?{" "}
            <Link
              href="/self-order/login"
              className="font-black text-red-600"
            >
              Login di sini
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
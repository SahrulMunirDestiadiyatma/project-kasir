"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SelfOrderTopNav from "../../../components/self-order/SelfOrderTopNav";
import { supabase } from "../../../lib/supabase";
import { hashSelfOrderPassword } from "../../../lib/self-order-auth";

export default function SelfOrderLoginPage() {
  const router = useRouter();

  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!phone.trim()) {
      alert("Nomor WhatsApp wajib diisi.");
      return;
    }

    if (!password.trim()) {
      alert("Password wajib diisi.");
      return;
    }

    setLoading(true);

    const { data, error } = await supabase
      .from("self_order_customers")
      .select("*")
      .eq("phone", phone.trim())
      .maybeSingle();

    if (error) {
      alert("Gagal login: " + error.message);
      setLoading(false);
      return;
    }

    if (!data) {
      alert("Nomor WhatsApp belum terdaftar. Silakan daftar akun dulu.");
      setLoading(false);
      return;
    }

    if (!data.password_hash) {
      alert("Akun ini belum punya password. Silakan daftar ulang untuk membuat password.");
      setLoading(false);
      return;
    }

    const passwordHash = await hashSelfOrderPassword(phone, password);

    if (passwordHash !== data.password_hash) {
      alert("Password salah.");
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

      <section className="mx-auto max-w-md px-4 py-10">
        <div className="rounded-3xl bg-white p-6 shadow-sm">
          <h1 className="text-3xl font-black text-slate-900">
            Login Konsumen
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Masuk menggunakan nomor WhatsApp dan password.
          </p>

          <div className="mt-6">
            <label className="mb-2 block text-sm font-bold text-slate-700">
              No WhatsApp
            </label>

            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
              placeholder="08xxxxxxxxxx"
            />
          </div>

          <div className="mt-4">
            <label className="mb-2 block text-sm font-bold text-slate-700">
              Password
            </label>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
              placeholder="Masukkan password"
            />
          </div>

          <button
            onClick={handleLogin}
            disabled={loading}
            className="mt-5 w-full rounded-2xl bg-red-600 py-4 font-black text-white hover:bg-red-500 disabled:opacity-60"
          >
            {loading ? "Memeriksa..." : "Login"}
          </button>

          <p className="mt-5 text-center text-sm text-slate-500">
            Belum punya akun?{" "}
            <Link
              href="/self-order/daftar"
              className="font-black text-red-600"
            >
              Daftar di sini
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
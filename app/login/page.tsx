"use client";

import { useState } from "react";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!username.trim() || !password.trim()) {
      alert("Username dan password wajib diisi.");
      return;
    }

    setLoading(true);

    const response = await fetch("/api/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ username, password }),
    });

    const result = await response.json();

    setLoading(false);

    if (!response.ok) {
      alert(result.message || "Login gagal.");
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const next = params.get("next") || "/";

    window.location.href = next;
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#07090d] p-6 text-white">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-[#10141d] p-8 shadow-2xl">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-red-600 text-3xl">
            🔐
          </div>

          <h1 className="text-3xl font-black">Login Sistem Kasir</h1>
          <p className="mt-2 text-sm text-slate-400">
            Masuk menggunakan akun kasir, admin, atau owner.
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-300">
              Username
            </label>

            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-red-500"
              placeholder="Contoh: kasir1"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-300">
              Password
            </label>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-red-500"
              placeholder="Masukkan password"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-red-600 py-3 font-black text-white transition hover:bg-red-500 disabled:opacity-60"
          >
            {loading ? "Memproses..." : "Masuk"}
          </button>
        </form>

        <div className="mt-6 rounded-2xl bg-slate-900 p-4 text-xs text-slate-400">
          <p>Kasir 1: kasir1 / kasir123</p>
          <p>Kasir 2: kasir2 / kasir456</p>
          <p>Admin: admin / admin123</p>
          <p>Owner: owner / owner123</p>
        </div>
      </div>
    </main>
  );
}
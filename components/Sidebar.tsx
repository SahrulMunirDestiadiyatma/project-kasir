"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { supabase } from "../lib/supabase";

type Role = "kasir" | "admin" | "owner";

type AppUser = {
  id: number;
  full_name: string;
  username: string;
  role: Role;
};

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(value);
}

export default function Sidebar() {
  const pathname = usePathname();
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [summary, setSummary] = useState({
    transactions: 0,
    itemsSold: 0,
    totalSales: 0,
  });
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isOpen, setIsOpen] = useState(true);

  const canManage = currentUser?.role === "admin" || currentUser?.role === "owner";

  useEffect(() => {
    const fetchCurrentUser = async () => {
      const response = await fetch("/api/me");
      if (!response.ok) return;
      const user = (await response.json()) as AppUser;
      setCurrentUser(user);
    };

    const fetchSummary = async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const { data } = await supabase
        .from("transactions")
        .select("id,total,transaction_items(qty)")
        .gte("created_at", startDate.toISOString())
        .lte("created_at", endDate.toISOString());

      const rows = data || [];
      const totalSales = rows.reduce((sum, trx) => sum + Number(trx.total || 0), 0);
      const itemsSold = rows.reduce((sum, trx) => {
        const items = trx.transaction_items || [];
        const itemQty = items.reduce(
          (acc: number, item: { qty: number }) => acc + Number(item.qty || 0),
          0
        );
        return sum + itemQty;
      }, 0);

      setSummary({
        transactions: rows.length,
        itemsSold,
        totalSales,
      });
    };

    fetchCurrentUser();
    fetchSummary();
  }, []);

  const handleLogout = async () => {
    await fetch("/api/logout", { method: "POST" });
    window.location.href = "/login";
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed left-0 top-6 z-50 hidden rounded-r-2xl bg-blue-600 px-3 py-3 text-white shadow-lg lg:flex"
        aria-label="Tampilkan sidebar"
      >
        ☰
      </button>
    );
  }

  return (
    <aside className="relative hidden min-h-screen w-72 shrink-0 border-r border-gray-200 bg-white p-5 lg:block">
      <button
        onClick={() => setIsOpen(false)}
        className="absolute -right-3 top-6 z-50 hidden h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 shadow-sm lg:flex"
        aria-label="Sembunyikan sidebar"
      >
        ‹
      </button>

      <div className="mb-8 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
          +
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-800">Kebab Blasan 5</h1>
        </div>
      </div>

      <nav className="mb-6 space-y-1">
        <Link
          href="/rekap/harian"
          className={`flex items-center gap-3 rounded-lg px-3 py-2 transition ${
            pathname === "/rekap/harian"
              ? "bg-blue-50 text-blue-700"
              : "text-gray-700 hover:bg-gray-100"
          }`}
        >
          <span>Dashboard Analytics</span>
        </Link>

        <Link
          href="/"
          className={`flex items-center gap-3 rounded-lg px-3 py-2 transition ${
            pathname === "/"
              ? "bg-blue-50 text-blue-700"
              : "text-gray-700 hover:bg-gray-100"
          }`}
        >
          <span>Kasir</span>
        </Link>

        <Link
          href="/riwayat"
          className={`flex items-center gap-3 rounded-lg px-3 py-2 transition ${
            pathname.startsWith("/riwayat")
              ? "bg-blue-50 text-blue-700"
              : "text-gray-700 hover:bg-gray-100"
          }`}
        >
          <span>Riwayat</span>
        </Link>

        {canManage && (
          <Link
            href="/produk"
            className={`flex items-center gap-3 rounded-lg px-3 py-2 transition ${
              pathname.startsWith("/produk")
                ? "bg-blue-50 text-blue-700"
                : "text-gray-700 hover:bg-gray-100"
            }`}
          >
            <span>Produk</span>
          </Link>
        )}
      </nav>

      <div className="rounded-xl bg-gray-50 p-4">
        <h3 className="mb-3 text-sm font-semibold text-gray-700">Ringkasan Hari Ini</h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-500">Transaksi</span>
            <span className="font-semibold text-gray-800">{summary.transactions}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Item Terjual</span>
            <span className="font-semibold text-gray-800">{summary.itemsSold}</span>
          </div>
          <div className="flex justify-between border-t border-gray-200 pt-2">
            <span className="text-gray-500">Total Penjualan</span>
            <span className="font-bold text-blue-600">{formatRupiah(summary.totalSales)}</span>
          </div>
        </div>
      </div>

      <div className="mt-6 border-t border-gray-200 pt-4">
        <button
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-gray-700 hover:bg-gray-100"
        >
          <div className="text-left">
            <p className="text-sm font-medium">Akun</p>
            <p className="text-xs text-gray-500">
              {currentUser?.full_name || currentUser?.username || "Akun"}
            </p>
          </div>
          <span className="text-gray-400">⌄</span>
        </button>

        {dropdownOpen && (
          <div className="mt-2 rounded-lg border border-gray-200 bg-white shadow-lg">
            <div className="border-b border-gray-100 p-3">
              <p className="text-sm font-semibold text-gray-800">
                {currentUser?.full_name || currentUser?.username || "Akun"}
              </p>
            </div>
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-b-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
            >
              <span>Logout</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
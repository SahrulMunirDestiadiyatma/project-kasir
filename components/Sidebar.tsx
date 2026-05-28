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
type BrandSettings = {
  brand_name: string;
  tagline: string;
  pos_logo_url: string | null;
  self_order_logo_url: string | null;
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
const [pendingOnlineOrders, setPendingOnlineOrders] = useState(0);
const [dropdownOpen, setDropdownOpen] = useState(false);
const [isOpen, setIsOpen] = useState(true);
const [brandSettings, setBrandSettings] = useState<BrandSettings>({
  brand_name: "Kebab Blasan 5",
  tagline: "Juaranya Kebab Nusantara",
  pos_logo_url: "",
  self_order_logo_url: "",
});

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

    const { data, error } = await supabase
      .from("transactions")
      .select("id,total,order_source,order_status,transaction_items(qty)")
      .is("deleted_at", null)
      .gte("created_at", startDate.toISOString())
      .lte("created_at", endDate.toISOString());

    if (error) {
      console.error("Gagal mengambil ringkasan sidebar:", error.message);
      return;
    }

    const rows = data || [];

    const countedRows = rows.filter((trx: any) => {
      const source = trx.order_source || "pos";
      const status = trx.order_status || "selesai";

      if (source !== "online") return true;

      return status === "selesai";
    });

    const totalSales = countedRows.reduce((sum, trx) => {
      return sum + Number(trx.total || 0);
    }, 0);

    const itemsSold = countedRows.reduce((sum, trx) => {
      const items = trx.transaction_items || [];

      const itemQty = items.reduce(
        (acc: number, item: { qty: number }) => acc + Number(item.qty || 0),
        0
      );

      return sum + itemQty;
    }, 0);

    setSummary({
      transactions: countedRows.length,
      itemsSold,
      totalSales,
    });
  };

  const fetchPendingOnlineOrders = async () => {
    const { count, error } = await supabase
      .from("transactions")
      .select("id", { count: "exact", head: true })
      .eq("order_source", "online")
      .is("confirmed_at", null);

    if (!error) {
      setPendingOnlineOrders(count || 0);
    }
  };

  const fetchBrandSettings = async () => {
    const { data, error } = await supabase
      .from("brand_settings")
      .select("brand_name, tagline, pos_logo_url, self_order_logo_url")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      console.error("Gagal mengambil pengaturan brand:", error.message);
      return;
    }

    if (data) {
      setBrandSettings({
        brand_name: data.brand_name || "Kebab Blasan 5",
        tagline: data.tagline || "Juaranya Kebab Nusantara",
        pos_logo_url: data.pos_logo_url || "",
        self_order_logo_url: data.self_order_logo_url || "",
      });
    }
  };

  fetchCurrentUser();
  fetchSummary();
  fetchPendingOnlineOrders();
  fetchBrandSettings();

  const interval = window.setInterval(() => {
    fetchSummary();
    fetchPendingOnlineOrders();
  }, 5000);

  const handleFocus = () => {
    fetchSummary();
    fetchPendingOnlineOrders();
    fetchBrandSettings();
  };

  window.addEventListener("focus", handleFocus);

  return () => {
    window.clearInterval(interval);
    window.removeEventListener("focus", handleFocus);
  };
}, []);

  const handleLogout = async () => {
    await fetch("/api/logout", { method: "POST" });
    window.location.href = "/login";
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed left-0 top-6 z-50 hidden rounded-r-xl bg-blue-600 px-3 py-3 text-white shadow-lg shadow-blue-600/20 transition-all duration-300 hover:bg-blue-700 hover:pr-4 lg:flex"
        aria-label="Tampilkan sidebar"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><path d="M9 3v18"/></svg>
      </button>
    );
  }

  return (
    <aside className="relative hidden min-h-screen w-72 shrink-0 flex-col border-r border-slate-100 bg-white lg:flex">
      {/* Toggle Button */}
      <button
        onClick={() => setIsOpen(false)}
        className="absolute -right-3 top-8 z-50 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 shadow-sm transition-all duration-200 hover:border-blue-200 hover:text-blue-600"
        aria-label="Sembunyikan sidebar"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
      </button>

      <div className="flex flex-1 flex-col px-5 py-6">
        {/* Logo */}
        <div className="mb-8 flex items-center gap-3 pl-1">
  <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow-lg shadow-blue-500/25">
    {brandSettings.pos_logo_url ? (
      <img
        src={brandSettings.pos_logo_url}
        alt={brandSettings.brand_name}
        className="h-full w-full object-cover"
      />
    ) : (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 9h18v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Z" />
        <path d="m3 9 2.45-4.9A2 2 0 0 1 7.24 3h9.52a2 2 0 0 1 1.8 1.1L21 9" />
        <path d="M12 3v13" />
      </svg>
    )}
  </div>

  <div>
    <h1 className="text-lg font-bold tracking-tight text-slate-800">
      {brandSettings.brand_name}
    </h1>
    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
      Point of Sale
    </p>
  </div>
</div>

        {/* Navigation */}
        <nav className="mb-6 space-y-1">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Menu Utama</p>

          <Link
            href="/rekap/harian"
            className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
              pathname === "/rekap/harian"
                ? "bg-blue-50 text-blue-700 shadow-sm shadow-blue-100"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            <span className={`flex h-5 w-5 items-center justify-center rounded-md transition-colors ${pathname === "/rekap/harian" ? "text-blue-600" : "text-slate-400 group-hover:text-slate-600"}`}>
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>
            </span>
            <span>Dashboard Analytics</span>
            {pathname === "/rekap/harian" && (
              <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-500" />
            )}
          </Link>

          <Link
            href="/"
            className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
              pathname === "/"
                ? "bg-blue-50 text-blue-700 shadow-sm shadow-blue-100"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            <span className={`flex h-5 w-5 items-center justify-center rounded-md transition-colors ${pathname === "/" ? "text-blue-600" : "text-slate-400 group-hover:text-slate-600"}`}>
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
            </span>
            <span>Kasir</span>
            {pathname === "/" && (
              <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-500" />
            )}
          </Link>
<Link
  href="/pesanan-online"
  className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
    pathname.startsWith("/pesanan-online")
      ? "bg-blue-50 text-blue-700 shadow-sm shadow-blue-100"
      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
  }`}
>
  <span
    className={`flex h-5 w-5 items-center justify-center rounded-md transition-colors ${
      pathname.startsWith("/pesanan-online")
        ? "text-blue-600"
        : "text-slate-400 group-hover:text-slate-600"
    }`}
  >
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 15V6" />
      <path d="M18.5 18.5 21 21" />
      <path d="M3 3h18v3H3z" />
      <path d="M5 6v11a2 2 0 0 0 2 2h8" />
      <circle cx="17" cy="17" r="3" />
    </svg>
  </span>

  <span>Pesanan Online</span>

  {pendingOnlineOrders > 0 ? (
    <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
      {pendingOnlineOrders > 9 ? "9+" : pendingOnlineOrders}
    </span>
  ) : (
    pathname.startsWith("/pesanan-online") && (
      <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-500" />
    )
  )}
</Link>
          <Link
            href="/riwayat"
            className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
              pathname.startsWith("/riwayat")
                ? "bg-blue-50 text-blue-700 shadow-sm shadow-blue-100"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            <span className={`flex h-5 w-5 items-center justify-center rounded-md transition-colors ${pathname.startsWith("/riwayat") ? "text-blue-600" : "text-slate-400 group-hover:text-slate-600"}`}>
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
            </span>
            <span>Riwayat</span>
            {pathname.startsWith("/riwayat") && (
              <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-500" />
            )}
          </Link>

          {canManage && (
            <Link
              href="/produk"
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                pathname.startsWith("/produk")
                  ? "bg-blue-50 text-blue-700 shadow-sm shadow-blue-100"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <span className={`flex h-5 w-5 items-center justify-center rounded-md transition-colors ${pathname.startsWith("/produk") ? "text-blue-600" : "text-slate-400 group-hover:text-slate-600"}`}>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>
              </span>
              <span>Produk</span>
              {pathname.startsWith("/produk") && (
                <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-500" />
              )}
            </Link>
          )}
          {canManage && (
  <Link
    href="/pengaturan/brand"
    className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
      pathname.startsWith("/pengaturan/brand")
        ? "bg-blue-50 text-blue-700 shadow-sm shadow-blue-100"
        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
    }`}
  >
    <span
      className={`flex h-5 w-5 items-center justify-center rounded-md transition-colors ${
        pathname.startsWith("/pengaturan/brand")
          ? "text-blue-600"
          : "text-slate-400 group-hover:text-slate-600"
      }`}
    >
      ⚙
    </span>

    <span>Pengaturan Brand</span>

    {pathname.startsWith("/pengaturan/brand") && (
      <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-500" />
    )}
  </Link>
)}
{canManage && (
  <Link
    href="/pengaturan/banner"
    className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
      pathname.startsWith("/pengaturan/banner")
        ? "bg-blue-50 text-blue-700 shadow-sm shadow-blue-100"
        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
    }`}
  >
    <span
      className={`flex h-5 w-5 items-center justify-center rounded-md transition-colors ${
        pathname.startsWith("/pengaturan/banner")
          ? "text-blue-600"
          : "text-slate-400 group-hover:text-slate-600"
      }`}
    >
      🖼
    </span>

    <span>Pengaturan Banner</span>

    {pathname.startsWith("/pengaturan/banner") && (
      <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-500" />
    )}
  </Link>
)}
        </nav>

        {/* Summary Card */}
        <div className="mb-6 rounded-2xl border border-slate-100 bg-gradient-to-br from-slate-50/80 to-blue-50/40 p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
            </div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">Ringkasan Hari Ini</h3>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Transaksi</span>
              <span className="rounded-lg bg-white px-2 py-0.5 text-sm font-bold text-slate-700 shadow-sm">{summary.transactions}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Item Terjual</span>
              <span className="rounded-lg bg-white px-2 py-0.5 text-sm font-bold text-slate-700 shadow-sm">{summary.itemsSold}</span>
            </div>
            <div className="border-t border-slate-200/60 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Total Penjualan</span>
                <span className="text-sm font-extrabold text-blue-600">{formatRupiah(summary.totalSales)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1" />

        {/* Account Section */}
        <div className="border-t border-slate-100 pt-4">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all duration-200 hover:bg-slate-50"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-slate-100 to-slate-200 text-sm font-bold text-slate-600">
              {(currentUser?.full_name || currentUser?.username || "A").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-800">
                {currentUser?.full_name || currentUser?.username || "Akun"}
              </p>
              <p className="truncate text-[11px] font-medium text-slate-400 capitalize">
                {currentUser?.role || "Pengguna"}
              </p>
            </div>
            <svg 
              xmlns="http://www.w3.org/2000/svg" 
              width="14" 
              height="14" 
              viewBox="0 0 24 24" 
              fill="none" 
              stroke="currentColor" 
              strokeWidth="2" 
              strokeLinecap="round" 
              strokeLinejoin="round"
              className={`shrink-0 text-slate-400 transition-transform duration-200 ${dropdownOpen ? "rotate-180" : ""}`}
            >
              <path d="m6 9 6 6 6-6"/>
            </svg>
          </button>

          {dropdownOpen && (
            <div className="mt-2 overflow-hidden rounded-xl border border-slate-100 bg-white shadow-xl shadow-slate-200/50">
              <div className="border-b border-slate-50 px-4 py-3">
                <p className="text-sm font-semibold text-slate-800">
                  {currentUser?.full_name || currentUser?.username || "Akun"}
                </p>
                <p className="text-[11px] text-slate-400">{currentUser?.username}</p>
              </div>
              <button
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-red-500 transition-colors hover:bg-red-50"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { supabase } from "../../lib/supabase";

type StoredCustomer = {
  id?: number;
  full_name: string;
  phone: string;
  city?: string;
  district?: string;
  detail_address?: string;
};

type BrandSettings = {
  brand_name: string;
  tagline: string;
  pos_logo_url: string | null;
  self_order_logo_url: string | null;
};

const navItems = [
  { label: "Daftar Menu", href: "/self-order" },
  { label: "Keranjang", href: "/self-order/keranjang" },
  { label: "Riwayat Pesanan", href: "/self-order/riwayat" },
];

function getStoredCustomer() {
  if (typeof window === "undefined") return null;

  const rawCustomer = localStorage.getItem("self_order_customer");

  if (!rawCustomer) return null;

  try {
    return JSON.parse(rawCustomer) as StoredCustomer;
  } catch {
    return null;
  }
}

export default function SelfOrderTopNav() {
  const pathname = usePathname();

  const [customer, setCustomer] = useState<StoredCustomer | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [brandSettings, setBrandSettings] = useState<BrandSettings>({
    brand_name: "Kebab Blasan 5",
    tagline: "Juaranya Kebab Nusantara",
    pos_logo_url: "",
    self_order_logo_url: "",
  });

  const fetchBrandSettings = async () => {
    const { data, error } = await supabase
      .from("brand_settings")
      .select("brand_name, tagline, pos_logo_url, self_order_logo_url")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      console.error("Gagal mengambil pengaturan brand self order:", error.message);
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

  useEffect(() => {
    setCustomer(getStoredCustomer());
    setAccountOpen(false);
    fetchBrandSettings();

    const handleFocus = () => {
      fetchBrandSettings();
      setCustomer(getStoredCustomer());
    };

    window.addEventListener("focus", handleFocus);

    return () => {
      window.removeEventListener("focus", handleFocus);
    };
  }, [pathname]);

  const handleLogout = () => {
    localStorage.removeItem("self_order_customer");
    localStorage.removeItem("self_order_customer_session");
    setCustomer(null);
    setAccountOpen(false);
    window.location.href = "/self-order/login";
  };

  const selfOrderLogo =
    brandSettings.self_order_logo_url || brandSettings.pos_logo_url || "";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between">
        <Link href="/self-order" className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl bg-red-600 text-xl text-white shadow-lg shadow-red-600/20">
            {selfOrderLogo ? (
              <img
                src={selfOrderLogo}
                alt={brandSettings.brand_name}
                className="h-full w-full object-cover"
              />
            ) : (
              <span>🌯</span>
            )}
          </div>

          <div>
            <h1 className="text-lg font-black text-slate-900">
              {brandSettings.brand_name}
            </h1>
            <p className="text-xs font-medium text-slate-500">
              {brandSettings.tagline}
            </p>
          </div>
        </Link>

        <nav className="flex items-center gap-2 overflow-x-auto">
          {navItems.map((item) => {
            const isActive =
              item.href === "/self-order"
                ? pathname === item.href
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold transition ${
                  isActive
                    ? "bg-red-600 text-white shadow-md shadow-red-600/20"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setAccountOpen((value) => !value)}
              className={`flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold transition ${
                accountOpen ||
                pathname.startsWith("/self-order/login") ||
                pathname.startsWith("/self-order/daftar") ||
                pathname.startsWith("/self-order/akun")
                  ? "bg-red-600 text-white shadow-md shadow-red-600/20"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <span>{customer?.full_name ? customer.full_name : "Akun"}</span>
              <span
                className={`text-xs transition ${
                  accountOpen ? "rotate-180" : ""
                }`}
              >
                ▼
              </span>
            </button>

            {accountOpen && (
              <div className="absolute right-0 z-50 mt-3 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                {customer ? (
                  <>
                    <div className="border-b border-slate-100 px-4 py-4">
                      <p className="text-sm font-black text-slate-900">
                        {customer.full_name}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {customer.phone}
                      </p>
                    </div>

                    <Link
                      href="/self-order/akun"
                      className="block px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Akun Saya
                    </Link>

                    <Link
                      href="/self-order/riwayat"
                      className="block px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Riwayat Pesanan
                    </Link>

                    <Link
                      href="/self-order/keranjang"
                      className="block px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Keranjang
                    </Link>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full border-t border-slate-100 px-4 py-3 text-left text-sm font-black text-red-600 hover:bg-red-50"
                    >
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <div className="border-b border-slate-100 px-4 py-4">
                      <p className="text-sm font-black text-slate-900">
                        Akun Konsumen
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Login untuk menyimpan alamat dan melihat riwayat pesanan.
                      </p>
                    </div>

                    <Link
                      href="/self-order/login"
                      className="block px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Login
                    </Link>

                    <Link
                      href="/self-order/daftar"
                      className="block px-4 py-3 text-sm font-black text-red-600 hover:bg-red-50"
                    >
                      Daftar Akun
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
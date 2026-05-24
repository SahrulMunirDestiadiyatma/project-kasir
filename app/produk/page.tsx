"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

type Product = {
  id: number;
  name: string;
  category: string;
  price: number;
  stock: number;
  description: string;
  image_url: string;
  is_active: boolean;
};

const emptyForm = {
  name: "",
  category: "Kebab",
  price: "",
  stock: "100",
  description: "",
  image_url: "",
};

const categories = [
  "Kebab",
  "Burger",
  "Shawarma",
  "Add On",
  "Promo",
  "Minuman",
];

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(value);
}

export default function ProdukPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");

  const fetchProducts = async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("products")
      .select("*")
      .order("category", { ascending: true })
      .order("name", { ascending: true });

    if (error) {
      alert("Gagal mengambil produk: " + error.message);
      setLoading(false);
      return;
    }

    setProducts(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.name.trim()) {
      alert("Nama produk wajib diisi.");
      return;
    }

    if (!form.price || Number(form.price) <= 0) {
      alert("Harga produk wajib diisi.");
      return;
    }

    setSaving(true);

    const payload = {
      name: form.name.trim(),
      category: form.category,
      price: Number(form.price),
      stock: Number(form.stock || 0),
      description: form.description.trim(),
      image_url: form.image_url.trim(),
      is_active: true,
    };

    if (editingId) {
      const { error } = await supabase
        .from("products")
        .update(payload)
        .eq("id", editingId);

      if (error) {
        alert("Gagal mengedit produk: " + error.message);
        setSaving(false);
        return;
      }

      alert("Produk berhasil diedit.");
    } else {
      const { error } = await supabase.from("products").insert(payload);

      if (error) {
        alert("Gagal menambah produk: " + error.message);
        setSaving(false);
        return;
      }

      alert("Produk berhasil ditambahkan.");
    }

    setSaving(false);
    resetForm();
    fetchProducts();
  };

  const handleEdit = (product: Product) => {
    setEditingId(product.id);
    setForm({
      name: product.name || "",
      category: product.category || "Kebab",
      price: String(product.price || ""),
      stock: String(product.stock || 0),
      description: product.description || "",
      image_url: product.image_url || "",
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleActive = async (product: Product) => {
    const confirmText = product.is_active
      ? `Nonaktifkan produk "${product.name}"?`
      : `Aktifkan lagi produk "${product.name}"?`;

    if (!confirm(confirmText)) return;

    const { error } = await supabase
      .from("products")
      .update({ is_active: !product.is_active })
      .eq("id", product.id);

    if (error) {
      alert("Gagal mengubah status produk: " + error.message);
      return;
    }

    fetchProducts();
  };

  const filteredProducts = products.filter((product) => {
    const keyword = search.toLowerCase();

    return (
      product.name.toLowerCase().includes(keyword) ||
      product.category.toLowerCase().includes(keyword) ||
      product.description?.toLowerCase().includes(keyword)
    );
  });

  return (
    <main className="min-h-screen bg-[#07090d] p-4 text-white md:p-6">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-black">Kelola Produk</h1>
            <p className="text-sm text-slate-400">
              Tambah, edit, aktifkan, dan nonaktifkan menu kasir.
            </p>
          </div>

          <div className="flex gap-3">
            <Link
              href="/"
              className="rounded-xl bg-slate-800 px-4 py-3 font-bold text-white hover:bg-slate-700"
            >
              Kasir
            </Link>

            <Link
              href="/riwayat"
              className="rounded-xl bg-slate-800 px-4 py-3 font-bold text-white hover:bg-slate-700"
            >
              Riwayat
            </Link>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-3">
          <section className="rounded-2xl border border-slate-800 bg-[#10141d] p-5 shadow-xl lg:col-span-1">
            <h2 className="mb-4 text-xl font-bold">
              {editingId ? "Edit Produk" : "Tambah Produk"}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-300">
                  Nama Produk
                </label>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-red-500"
                  placeholder="Contoh: Kebab Special"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-300">
                  Kategori
                </label>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-red-500"
                >
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-300">
                    Harga
                  </label>
                  <input
                    type="number"
                    value={form.price}
                    onChange={(e) =>
                      setForm({ ...form, price: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-red-500"
                    placeholder="15000"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-300">
                    Stok
                  </label>
                  <input
                    type="number"
                    value={form.stock}
                    onChange={(e) =>
                      setForm({ ...form, stock: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-red-500"
                    placeholder="100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-300">
                  Deskripsi
                </label>
                <textarea
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  className="min-h-24 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-red-500"
                  placeholder="Isi: daging sapi, sayur, saus, mayo..."
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-300">
                  URL Gambar
                </label>
                <input
                  value={form.image_url}
                  onChange={(e) =>
                    setForm({ ...form, image_url: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-red-500"
                  placeholder="https://..."
                />
                <p className="mt-2 text-xs text-slate-500">
                  Untuk sekarang pakai link gambar dulu. Upload langsung kita
                  buat setelah ini.
                </p>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-red-600 py-3 font-black text-white transition hover:bg-red-500 disabled:opacity-60"
              >
                {saving
                  ? "Menyimpan..."
                  : editingId
                  ? "Simpan Perubahan"
                  : "Tambah Produk"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="w-full rounded-xl bg-slate-800 py-3 font-bold text-white hover:bg-slate-700"
                >
                  Batal Edit
                </button>
              )}
            </form>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-[#10141d] p-5 shadow-xl lg:col-span-2">
            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-xl font-bold">Daftar Produk</h2>
                <p className="text-sm text-slate-400">
                  Produk aktif akan tampil di halaman kasir.
                </p>
              </div>

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-red-500 md:w-80"
                placeholder="Cari produk..."
              />
            </div>

            {loading ? (
              <div className="rounded-xl bg-slate-900 p-6 text-slate-400">
                Memuat produk...
              </div>
            ) : (
              <div className="space-y-3">
                {filteredProducts.map((product) => (
                  <div
                    key={product.id}
                    className={`grid gap-4 rounded-2xl border p-4 md:grid-cols-[80px_1fr_auto] ${
                      product.is_active
                        ? "border-slate-800 bg-slate-950"
                        : "border-slate-800 bg-slate-900 opacity-60"
                    }`}
                  >
                    <div className="h-20 w-20 overflow-hidden rounded-xl bg-slate-800">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-3xl">
                          🌯
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-white">
                          {product.name}
                        </h3>

                        <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-bold text-slate-300">
                          {product.category}
                        </span>

                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            product.is_active
                              ? "bg-green-500/20 text-green-300"
                              : "bg-red-500/20 text-red-300"
                          }`}
                        >
                          {product.is_active ? "Aktif" : "Nonaktif"}
                        </span>
                      </div>

                      <p className="font-black text-red-400">
                        {formatRupiah(product.price)}
                      </p>

                      <p className="mt-1 text-sm text-slate-400">
                        Stok: {product.stock}
                      </p>

                      <p className="mt-2 text-sm text-slate-500">
                        {product.description || "Belum ada deskripsi."}
                      </p>
                    </div>

                    <div className="flex flex-row gap-2 md:flex-col">
                      <button
                        onClick={() => handleEdit(product)}
                        className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-bold hover:bg-slate-700"
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => toggleActive(product)}
                        className={`rounded-xl px-4 py-2 text-sm font-bold ${
                          product.is_active
                            ? "bg-red-600 hover:bg-red-500"
                            : "bg-green-600 hover:bg-green-500"
                        }`}
                      >
                        {product.is_active ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    </div>
                  </div>
                ))}

                {filteredProducts.length === 0 && (
                  <div className="rounded-xl bg-slate-900 p-6 text-center text-slate-400">
                    Produk tidak ditemukan.
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
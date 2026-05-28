"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "../../../lib/supabase";

type BrandSettings = {
  id: number;
  brand_name: string;
  tagline: string;
  pos_logo_url: string | null;
  self_order_logo_url: string | null;
  updated_at?: string | null;
};

const BRAND_ASSET_BUCKET = "brand-assets";

const defaultForm = {
  brand_name: "Kebab Blasan 5",
  tagline: "Juaranya Kebab Nusantara",
  pos_logo_url: "",
  self_order_logo_url: "",
};

function createSafeFileName(type: "pos" | "self-order", file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
  return `brand/${type}-logo-${Date.now()}.${extension}`;
}

export default function BrandSettingsPage() {
  const [form, setForm] = useState(defaultForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [posLogoFile, setPosLogoFile] = useState<File | null>(null);
  const [selfOrderLogoFile, setSelfOrderLogoFile] = useState<File | null>(null);
  const [posPreview, setPosPreview] = useState("");
  const [selfOrderPreview, setSelfOrderPreview] = useState("");

  const fetchSettings = async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("brand_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      alert("Gagal mengambil pengaturan brand: " + error.message);
      setLoading(false);
      return;
    }

    if (data) {
      const settings = data as BrandSettings;
      setForm({
        brand_name: settings.brand_name || defaultForm.brand_name,
        tagline: settings.tagline || defaultForm.tagline,
        pos_logo_url: settings.pos_logo_url || "",
        self_order_logo_url: settings.self_order_logo_url || "",
      });
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const validateImageFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      alert("File harus berupa gambar.");
      return false;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Ukuran gambar maksimal 5 MB.");
      return false;
    }

    return true;
  };

  const handlePosLogoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!validateImageFile(file)) {
      e.target.value = "";
      return;
    }

    setPosLogoFile(file);
    setPosPreview(URL.createObjectURL(file));
  };

  const handleSelfOrderLogoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!validateImageFile(file)) {
      e.target.value = "";
      return;
    }

    setSelfOrderLogoFile(file);
    setSelfOrderPreview(URL.createObjectURL(file));
  };

  const uploadBrandLogo = async (type: "pos" | "self-order", file: File) => {
    const filePath = createSafeFileName(type, file);

    const { error } = await supabase.storage
      .from(BRAND_ASSET_BUCKET)
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type,
      });

    if (error) {
      throw new Error(error.message);
    }

    const { data } = supabase.storage
      .from(BRAND_ASSET_BUCKET)
      .getPublicUrl(filePath);

    return data.publicUrl;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!form.brand_name.trim()) {
      alert("Nama brand wajib diisi.");
      return;
    }

    setSaving(true);

    let nextPosLogoUrl = form.pos_logo_url.trim();
    let nextSelfOrderLogoUrl = form.self_order_logo_url.trim();

    try {
      if (posLogoFile) {
        nextPosLogoUrl = await uploadBrandLogo("pos", posLogoFile);
      }

      if (selfOrderLogoFile) {
        nextSelfOrderLogoUrl = await uploadBrandLogo("self-order", selfOrderLogoFile);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Upload gambar gagal.";
      alert("Gagal upload foto brand: " + message);
      setSaving(false);
      return;
    }

    const payload = {
      id: 1,
      brand_name: form.brand_name.trim(),
      tagline: form.tagline.trim(),
      pos_logo_url: nextPosLogoUrl,
      self_order_logo_url: nextSelfOrderLogoUrl,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from("brand_settings")
      .upsert(payload, { onConflict: "id" });

    if (error) {
      alert("Gagal menyimpan pengaturan brand: " + error.message);
      setSaving(false);
      return;
    }

    setForm({
      brand_name: payload.brand_name,
      tagline: payload.tagline,
      pos_logo_url: payload.pos_logo_url,
      self_order_logo_url: payload.self_order_logo_url,
    });
    setPosLogoFile(null);
    setSelfOrderLogoFile(null);
    setPosPreview("");
    setSelfOrderPreview("");
    setSaving(false);
    alert("Pengaturan brand berhasil disimpan.");
  };

  const posLogo = posPreview || form.pos_logo_url;
  const selfOrderLogo = selfOrderPreview || form.self_order_logo_url;

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 md:p-6">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-2 text-sm font-bold uppercase tracking-[0.2em] text-blue-600">
              Pengaturan
            </p>
            <h1 className="text-3xl font-black tracking-tight text-slate-900 md:text-4xl">
              Profil Brand
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Atur foto profil brand untuk sistem POS dan halaman self order.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/"
              className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 shadow-sm hover:border-blue-200 hover:text-blue-600"
            >
              Kasir
            </Link>
            <Link
              href="/self-order"
              className="rounded-2xl bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-slate-800"
            >
              Self Order
            </Link>
          </div>
        </header>

        {loading ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-slate-500 shadow-sm">
            Memuat pengaturan brand...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-3">
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-1">
              <h2 className="text-xl font-black text-slate-900">
                Identitas Brand
              </h2>

              <div className="mt-5 space-y-4">
                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-700">
                    Nama Brand
                  </label>
                  <input
                    value={form.brand_name}
                    onChange={(e) => setForm({ ...form, brand_name: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                    placeholder="Kebab Blasan 5"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-700">
                    Tagline
                  </label>
                  <input
                    value={form.tagline}
                    onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                    placeholder="Juaranya Kebab Nusantara"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="mt-6 w-full rounded-2xl bg-blue-600 py-4 font-black text-white shadow-lg shadow-blue-200 hover:bg-blue-700 disabled:opacity-60"
              >
                {saving ? "Menyimpan..." : "Simpan Pengaturan"}
              </button>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
              <h2 className="text-xl font-black text-slate-900">
                Foto Profil Brand
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Foto disimpan ke Supabase Storage dan URL-nya masuk ke tabel brand_settings.
              </p>

              <div className="mt-6 grid gap-5 md:grid-cols-2">
                <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
                  <p className="mb-4 text-sm font-black uppercase tracking-wider text-slate-500">
                    Sistem POS
                  </p>

                  <div className="mb-4 flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm">
                    <div className="h-20 w-20 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                      {posLogo ? (
                        <img
                          src={posLogo}
                          alt="Logo POS"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-3xl text-slate-400">
                          🛍️
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="font-black text-slate-900">{form.brand_name}</p>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Point of Sale
                      </p>
                    </div>
                  </div>

                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePosLogoChange}
                    className="block w-full cursor-pointer rounded-xl border border-slate-200 bg-white text-sm text-slate-600 file:mr-3 file:border-0 file:bg-blue-600 file:px-4 file:py-3 file:text-sm file:font-bold file:text-white hover:file:bg-blue-700"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      setPosLogoFile(null);
                      setPosPreview("");
                      setForm({ ...form, pos_logo_url: "" });
                    }}
                    className="mt-3 text-sm font-bold text-red-600 hover:text-red-700"
                  >
                    Hapus foto POS
                  </button>
                </div>

                <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
                  <p className="mb-4 text-sm font-black uppercase tracking-wider text-slate-500">
                    Self Order
                  </p>

                  <div className="mb-4 flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm">
                    <div className="h-20 w-20 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                      {selfOrderLogo ? (
                        <img
                          src={selfOrderLogo}
                          alt="Logo Self Order"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-3xl text-slate-400">
                          🌯
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="font-black text-slate-900">{form.brand_name}</p>
                      <p className="text-xs font-bold text-slate-400">
                        {form.tagline || "Tagline brand"}
                      </p>
                    </div>
                  </div>

                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleSelfOrderLogoChange}
                    className="block w-full cursor-pointer rounded-xl border border-slate-200 bg-white text-sm text-slate-600 file:mr-3 file:border-0 file:bg-blue-600 file:px-4 file:py-3 file:text-sm file:font-bold file:text-white hover:file:bg-blue-700"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      setSelfOrderLogoFile(null);
                      setSelfOrderPreview("");
                      setForm({ ...form, self_order_logo_url: "" });
                    }}
                    className="mt-3 text-sm font-bold text-red-600 hover:text-red-700"
                  >
                    Hapus foto self order
                  </button>
                </div>
              </div>
            </section>
          </form>
        )}
      </div>
    </main>
  );
}

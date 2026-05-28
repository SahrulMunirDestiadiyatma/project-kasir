"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "../../../lib/supabase";

type BannerSlot = {
  id?: number;
  slot: 1 | 2;
  image_url: string;
  button_link: string;
};

const BANNER_BUCKET = "self-order-banners";

function createSafeFileName(slot: 1 | 2, file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
  return `banners/banner-${slot}-${Date.now()}.${extension}`;
}

function defaultSlot(slot: 1 | 2): BannerSlot {
  return {
    slot,
    image_url: "",
    button_link: "/self-order",
  };
}

export default function PengaturanBannerPage() {
  const [slotOne, setSlotOne] = useState<BannerSlot>(defaultSlot(1));
  const [slotTwo, setSlotTwo] = useState<BannerSlot>(defaultSlot(2));
  const [slotOneFile, setSlotOneFile] = useState<File | null>(null);
  const [slotTwoFile, setSlotTwoFile] = useState<File | null>(null);
  const [slotOnePreview, setSlotOnePreview] = useState("");
  const [slotTwoPreview, setSlotTwoPreview] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchBanners = async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("self_order_banners")
      .select("id, image_url, button_link, sort_order")
      .in("sort_order", [1, 2])
      .order("sort_order", { ascending: true });

    if (error) {
      alert("Gagal mengambil banner: " + error.message);
      setLoading(false);
      return;
    }

    const banners = data || [];
    const bannerOne = banners.find((banner) => Number(banner.sort_order) === 1);
    const bannerTwo = banners.find((banner) => Number(banner.sort_order) === 2);

    setSlotOne({
      id: bannerOne?.id,
      slot: 1,
      image_url: bannerOne?.image_url || "",
      button_link: bannerOne?.button_link || "/self-order",
    });

    setSlotTwo({
      id: bannerTwo?.id,
      slot: 2,
      image_url: bannerTwo?.image_url || "",
      button_link: bannerTwo?.button_link || "/self-order",
    });

    setSlotOneFile(null);
    setSlotTwoFile(null);
    setSlotOnePreview("");
    setSlotTwoPreview("");
    setLoading(false);
  };

  useEffect(() => {
    fetchBanners();
  }, []);

  const validateImageFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      alert("File harus berupa gambar.");
      return false;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Ukuran banner maksimal 5 MB.");
      return false;
    }

    return true;
  };

  const handleImageChange = (
    slot: 1 | 2,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!validateImageFile(file)) {
      e.target.value = "";
      return;
    }

    if (slot === 1) {
      setSlotOneFile(file);
      setSlotOnePreview(URL.createObjectURL(file));
    } else {
      setSlotTwoFile(file);
      setSlotTwoPreview(URL.createObjectURL(file));
    }
  };

  const uploadBannerImage = async (slot: 1 | 2, file: File) => {
    const filePath = createSafeFileName(slot, file);

    const { error } = await supabase.storage
      .from(BANNER_BUCKET)
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type,
      });

    if (error) {
      throw new Error(error.message);
    }

    const { data } = supabase.storage.from(BANNER_BUCKET).getPublicUrl(filePath);
    return data.publicUrl;
  };

  const saveSlot = async (slot: BannerSlot, file: File | null) => {
    let imageUrl = slot.image_url;

    if (file) {
      imageUrl = await uploadBannerImage(slot.slot, file);
    }

    const payload = {
      title: "",
      subtitle: "",
      image_url: imageUrl,
      button_text: "",
      button_link: slot.button_link.trim() || "/self-order",
      sort_order: slot.slot,
      is_active: Boolean(imageUrl),
      updated_at: new Date().toISOString(),
    };

    if (slot.id) {
      const { error } = await supabase
        .from("self_order_banners")
        .update(payload)
        .eq("id", slot.id);

      if (error) throw new Error(error.message);
      return;
    }

    const { error } = await supabase.from("self_order_banners").insert(payload);
    if (error) throw new Error(error.message);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      await saveSlot(slotOne, slotOneFile);
      await saveSlot(slotTwo, slotTwoFile);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Gagal menyimpan banner.";
      alert("Gagal menyimpan banner: " + message);
      setSaving(false);
      return;
    }

    await fetchBanners();
    setSaving(false);
    alert("Banner self order berhasil disimpan.");
  };

  const handleClearSlot = (slot: 1 | 2) => {
    if (slot === 1) {
      setSlotOne({ ...slotOne, image_url: "" });
      setSlotOneFile(null);
      setSlotOnePreview("");
      return;
    }

    setSlotTwo({ ...slotTwo, image_url: "" });
    setSlotTwoFile(null);
    setSlotTwoPreview("");
  };

  const renderSlot = (
    slot: BannerSlot,
    setSlot: (value: BannerSlot) => void,
    preview: string,
    onFileChange: (e: ChangeEvent<HTMLInputElement>) => void
  ) => {
    const currentImage = preview || slot.image_url;

    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black text-slate-900">
              Banner {slot.slot}
            </h2>
            <p className="text-sm text-slate-500">
              Hanya gambar. Klik banner akan menuju link tujuan.
            </p>
          </div>

          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-600">
            Slot {slot.slot}/2
          </span>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
          <div className="aspect-[16/7] w-full">
            {currentImage ? (
              <img
                src={currentImage}
                alt={`Banner ${slot.slot}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-sm font-bold text-slate-400">
                Belum ada gambar
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label className="mb-2 block text-sm font-bold text-slate-700">
              Upload Gambar
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={onFileChange}
              className="block w-full cursor-pointer rounded-xl border border-slate-200 bg-white text-sm text-slate-600 file:mr-3 file:border-0 file:bg-blue-600 file:px-4 file:py-3 file:text-sm file:font-bold file:text-white hover:file:bg-blue-700"
            />
            <p className="mt-2 text-xs text-slate-400">
              Rekomendasi rasio 16:7. Maksimal 5 MB.
            </p>
          </div>

          <div>
            <label className="mb-2 block text-sm font-bold text-slate-700">
              Redirect ketika banner diklik
            </label>
            <input
              value={slot.button_link}
              onChange={(e) => setSlot({ ...slot, button_link: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              placeholder="/self-order atau /self-order/keranjang"
            />
          </div>

          <button
            type="button"
            onClick={() => handleClearSlot(slot.slot)}
            className="rounded-xl bg-red-50 px-4 py-3 text-sm font-black text-red-600 hover:bg-red-100"
          >
            Kosongkan banner ini
          </button>
        </div>
      </div>
    );
  };

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 md:p-6">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-2 text-sm font-bold uppercase tracking-[0.2em] text-blue-600">
              Pengaturan
            </p>
            <h1 className="text-3xl font-black tracking-tight text-slate-900 md:text-4xl">
              Banner Self Order
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Maksimal 2 banner. Tidak ada teks di halaman self order, hanya gambar dan redirect.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/self-order"
              className="rounded-2xl bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-slate-800"
            >
              Lihat Self Order
            </Link>
          </div>
        </header>

        {loading ? (
          <div className="rounded-3xl bg-white p-8 text-slate-500 shadow-sm">
            Memuat pengaturan banner...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-2">
              {renderSlot(slotOne, setSlotOne, slotOnePreview, (e) => handleImageChange(1, e))}
              {renderSlot(slotTwo, setSlotTwo, slotTwoPreview, (e) => handleImageChange(2, e))}
            </div>

            <div className="sticky bottom-4 rounded-3xl border border-slate-200 bg-white/95 p-4 shadow-2xl backdrop-blur">
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-2xl bg-blue-600 py-4 font-black text-white shadow-lg shadow-blue-200 hover:bg-blue-700 disabled:opacity-60"
              >
                {saving ? "Menyimpan..." : "Simpan 2 Banner"}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}

"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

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

type AddressModalProps = {
  open: boolean;
  customerId?: number | null;
  defaultFullName?: string;
  defaultPhone?: string;
  onClose: () => void;
  onSaved: (address: CustomerAddress) => void;
};

const cityOptions = [
  "Mataram",
  "Lombok Barat",
  "Lombok Tengah",
  "Lombok Timur",
  "Lombok Utara",
];

export default function AddressModal({
  open,
  customerId,
  defaultFullName = "",
  defaultPhone = "",
  onClose,
  onSaved,
}: AddressModalProps) {
  const [form, setForm] = useState({
    label: "Rumah",
    full_name: defaultFullName,
    phone: defaultPhone,
    city: "Mataram",
    district: "",
    detail_address: "",
    is_default: false,
  });

  const [saving, setSaving] = useState(false);

  useEffect(() => {
  if (!open) return;

  setForm((prev) => ({
    ...prev,
    full_name: defaultFullName,
    phone: defaultPhone,
  }));
}, [open, defaultFullName, defaultPhone]);

  if (!open) return null;

  const handleSave = async () => {
    if (!customerId) {
      alert("Silakan login atau daftar akun terlebih dahulu.");
      return;
    }

    if (!form.label.trim()) {
      alert("Label alamat wajib diisi.");
      return;
    }

    if (!form.full_name.trim()) {
      alert("Nama penerima wajib diisi.");
      return;
    }

    if (!form.phone.trim()) {
      alert("Nomor WhatsApp wajib diisi.");
      return;
    }

    if (!form.city || !form.district.trim() || !form.detail_address.trim()) {
      alert("Alamat wajib lengkap.");
      return;
    }

    setSaving(true);

    if (form.is_default) {
      await supabase
        .from("self_order_customer_addresses")
        .update({ is_default: false })
        .eq("customer_id", customerId);
    }

    const payload = {
      customer_id: customerId,
      label: form.label.trim(),
      full_name: form.full_name.trim(),
      phone: form.phone.trim(),
      city: form.city,
      district: form.district.trim(),
      detail_address: form.detail_address.trim(),
      is_default: form.is_default,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("self_order_customer_addresses")
      .insert(payload)
      .select()
      .single();

    if (error) {
      alert("Gagal menyimpan alamat: " + error.message);
      setSaving(false);
      return;
    }

    if (form.is_default) {
      await supabase
        .from("self_order_customers")
        .update({
          full_name: form.full_name.trim(),
          phone: form.phone.trim(),
          city: form.city,
          district: form.district.trim(),
          detail_address: form.detail_address.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", customerId);
    }

    setSaving(false);
    onSaved(data as CustomerAddress);
    onClose();

    setForm({
      label: "Rumah",
      full_name: defaultFullName,
      phone: defaultPhone,
      city: "Mataram",
      district: "",
      detail_address: "",
      is_default: false,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 md:items-center">
      <div className="w-full max-w-lg rounded-3xl bg-white p-5 shadow-2xl">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black text-slate-900">
              Tambahkan Alamat
            </h2>
            <p className="text-sm text-slate-500">
              Alamat ini bisa dipilih saat checkout metode kurir.
            </p>
          </div>

          <button
            onClick={onClose}
            className="rounded-full bg-slate-100 px-3 py-1 text-sm font-bold text-slate-600"
          >
            Tutup
          </button>
        </div>

        <div className="grid gap-4">
          <div>
            <label className="mb-2 block text-sm font-bold text-slate-700">
              Label Alamat
            </label>
            <input
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
              placeholder="Rumah, Kantor, Kos"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-bold text-slate-700">
                Nama Penerima
              </label>
              <input
                value={form.full_name}
                onChange={(e) =>
                  setForm({ ...form, full_name: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
                placeholder="Nama penerima"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold text-slate-700">
                No WhatsApp
              </label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
                placeholder="08xxxxxxxxxx"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-bold text-slate-700">
              Kota/Kabupaten
            </label>
            <select
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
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
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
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
              className="min-h-24 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
              placeholder="Nama jalan, nomor rumah, patokan..."
            />
          </div>

          <label className="flex items-center gap-3 rounded-2xl bg-slate-50 p-4 text-sm font-bold text-slate-700">
            <input
              type="checkbox"
              checked={form.is_default}
              onChange={(e) =>
                setForm({ ...form, is_default: e.target.checked })
              }
              className="h-4 w-4"
            />
            Jadikan alamat utama
          </label>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="mt-5 w-full rounded-2xl bg-red-600 py-4 font-black text-white hover:bg-red-500 disabled:opacity-60"
        >
          {saving ? "Menyimpan..." : "Simpan Alamat"}
        </button>
      </div>
    </div>
  );
}
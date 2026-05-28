"use client";

type PrintMode = "both" | "receipt" | "kitchen";

type OnlineOrderConfirmModalProps = {
  open: boolean;
  invoiceNo: string;
  loading: boolean;
  onClose: () => void;
  onConfirm: (mode: PrintMode) => void;
};

export default function OnlineOrderConfirmModal({
  open,
  invoiceNo,
  loading,
  onClose,
  onConfirm,
}: OnlineOrderConfirmModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <h2 className="text-xl font-black text-slate-900">
          Konfirmasi Pesanan
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          Pilih jenis cetak untuk pesanan {invoiceNo}.
        </p>

        <div className="mt-5 space-y-3">
          <button
            disabled={loading}
            onClick={() => onConfirm("both")}
            className="w-full rounded-xl bg-red-600 px-4 py-3 font-bold text-white hover:bg-red-500 disabled:opacity-60"
          >
            Cetak 1 Struk + 1 Dapur
          </button>

          <button
            disabled={loading}
            onClick={() => onConfirm("receipt")}
            className="w-full rounded-xl bg-slate-900 px-4 py-3 font-bold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            Cetak 1 Struk
          </button>

          <button
            disabled={loading}
            onClick={() => onConfirm("kitchen")}
            className="w-full rounded-xl bg-slate-100 px-4 py-3 font-bold text-slate-800 hover:bg-slate-200 disabled:opacity-60"
          >
            Cetak 1 Dapur
          </button>
        </div>

        <button
          disabled={loading}
          onClick={onClose}
          className="mt-4 w-full rounded-xl border border-slate-200 px-4 py-3 font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
        >
          Batal
        </button>
      </div>
    </div>
  );
}
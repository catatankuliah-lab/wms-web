/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect, useCallback, useMemo, useContext } from "react";
import { Icon } from "@iconify/react";
import DashboardLayout from "../../../components/layout/DashboardLayout";
import api from "../../../services/api";
import { AuthContext } from "../../../context/AuthContext";

const ENDPOINT = "/packaging-types";

const formatDateTime = (val) => {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
};

const formatWeightKg = (val) => {
  if (val === undefined || val === null || val === "") return "-";
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  return `${num.toLocaleString("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  })} kg`;
};

const pickText = (obj, keys, fallback = "") => {
  if (!obj) return fallback;
  for (const key of keys) {
    const parts = key.split(".");
    let cur = obj;
    for (const p of parts) {
      cur = cur?.[p];
    }
    if (typeof cur === "string" && cur.trim() !== "") {
      return cur.trim();
    }
    if (typeof cur === "number") {
      return String(cur);
    }
  }
  return fallback;
};

const extractList = (resData) => {
  const p = resData || {};
  if (Array.isArray(p.data)) return p.data;
  if (Array.isArray(p.rows)) return p.rows;
  if (Array.isArray(p)) return p;
  return [];
};

const EMPTY_FORM = {
  code: "",
  name: "",
  weight_kg: ""
};

export default function PackagingTypeIndexPage() {
  const { permissions } = useContext(AuthContext);
  const { canCreate, canEdit, canDelete } =
    permissions.getModuleAccess("packaging_types");
  const hasRowActions = canEdit || canDelete;

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Server-Side DataTable State
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // Modal Detail, Form & Konfirmasi Hapus State
  const [detailRow, setDetailRow] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  useEffect(() => {
    if (!feedback.message) return;
    const timer = setTimeout(() => {
      setFeedback({ type: "", message: "" });
    }, 4000);
    return () => clearTimeout(timer);
  }, [feedback.message]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchPackagingTypes = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = { page, limit };
      if (searchQuery) params.search = searchQuery;

      const res = await api.get(ENDPOINT, { params });
      const payload = res.data || {};
      const meta = payload.meta || payload.pagination || {};
      const list = extractList(payload);

      const total = Number(
        payload.totalData ??
          payload.total ??
          meta.totalData ??
          meta.total ??
          list.length
      );

      const pages = Number(
        payload.totalPages ??
          meta.totalPages ??
          (Math.ceil(total / limit) || 1)
      );

      setRows(list);
      setTotalItems(total);
      setTotalPages(Math.max(1, pages));
    } catch (err) {
      setRows([]);
      setTotalItems(0);
      setTotalPages(1);
      setError(
        err.response?.data?.message ||
          err.message ||
          "Gagal memuat data Jenis Kemasan dari server."
      );
    } finally {
      setLoading(false);
    }
  }, [page, limit, searchQuery]);

  useEffect(() => {
    fetchPackagingTypes();
  }, [fetchPackagingTypes]);

  const avgWeightInPage = useMemo(() => {
    const validWeights = rows
      .map((r) => Number(r.weight_kg))
      .filter((n) => !Number.isNaN(n) && n >= 0);
    if (validWeights.length === 0) return "-";
    const avg =
      validWeights.reduce((acc, cur) => acc + cur, 0) / validWeights.length;
    return formatWeightKg(avg);
  }, [rows]);

  const openAddModal = () => {
    if (!canCreate) return;
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFeedback({ type: "", message: "" });
    setFormOpen(true);
  };

  const openEditModal = (row, e) => {
    e?.stopPropagation();
    if (!canEdit) return;
    setEditingId(row.id);
    setForm({
      code: pickText(row, ["code"], ""),
      name: pickText(row, ["name"], ""),
      weight_kg:
        row.weight_kg !== undefined && row.weight_kg !== null
          ? String(row.weight_kg)
          : ""
    });
    setFeedback({ type: "", message: "" });
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingId ? !canEdit : !canCreate) return;
    setSubmitting(true);
    setFeedback({ type: "", message: "" });

    const cleanCode = form.code.trim().toUpperCase();
    const cleanName = form.name.trim();
    const label = cleanName || cleanCode;

    const payload = {
      code: cleanCode,
      name: cleanName,
      weight_kg: Number(form.weight_kg)
    };

    try {
      if (editingId) {
        await api.put(`${ENDPOINT}/${editingId}`, payload);
        setFeedback({
          type: "success",
          message: `Jenis Kemasan "${label}" berhasil diubah.`
        });
      } else {
        await api.post(ENDPOINT, payload);
        setFeedback({
          type: "success",
          message: `Jenis Kemasan "${label}" berhasil ditambahkan.`
        });
      }
      setFormOpen(false);
      await fetchPackagingTypes();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menyimpan data Jenis Kemasan."
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openDeleteConfirm = (row, e) => {
    e?.stopPropagation();
    if (!canDelete) return;
    setDeleteTarget(row);
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !canDelete) return;
    const label = pickText(deleteTarget, ["name", "code"], "data ini");

    setDeleting(true);
    setFeedback({ type: "", message: "" });
    try {
      await api.delete(`${ENDPOINT}/${deleteTarget.id}`);
      setFeedback({
        type: "success",
        message: `Jenis Kemasan "${label}" berhasil dihapus.`
      });
      if (detailRow?.id === deleteTarget.id) setDetailRow(null);
      setDeleteTarget(null);
      await fetchPackagingTypes();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menghapus data Jenis Kemasan."
      });
    } finally {
      setDeleting(false);
    }
  };

  const startIndex = totalItems === 0 ? 0 : (page - 1) * limit + 1;
  const endIndex = Math.min(page * limit, totalItems);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Floating Toast Notifikasi */}
        {feedback.message && (
          <div className="fixed top-5 right-5 z-[60] max-w-sm w-full pointer-events-auto">
            <div
              className={`flex items-start gap-3 p-4 rounded-xl shadow-lg border text-xs sm:text-sm ${
                feedback.type === "error"
                  ? "bg-red-50 border-red-200 text-red-800 dark:bg-red-950/95 dark:border-red-800 dark:text-red-200"
                  : "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/95 dark:border-emerald-800 dark:text-emerald-200"
              }`}
            >
              <Icon
                icon={
                  feedback.type === "error"
                    ? "solar:close-circle-bold"
                    : "solar:check-circle-bold"
                }
                width="20"
                height="20"
                className="shrink-0 mt-0.5"
              />
              <div className="flex-1 font-medium leading-snug">
                {feedback.message}
              </div>
              <button
                type="button"
                onClick={() => setFeedback({ type: "", message: "" })}
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <Icon icon="solar:close-circle-linear" width="18" height="18" />
              </button>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white">
              Jenis Kemasan
            </h1>
            <p className="text-xs md:text-sm text-slate-500 mt-0.5">
              {canCreate || canEdit
                ? "Kelola master jenis kemasan dan bobot standar per kemasan (kg) untuk operasional WRMS."
                : "Lihat referensi jenis kemasan dan bobot standar per kemasan (kg)."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchPackagingTypes}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs md:text-sm font-medium bg-white dark:bg-card border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer"
            >
              <Icon
                icon="solar:refresh-linear"
                width="16"
                height="16"
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>

            {canCreate && (
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs md:text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs cursor-pointer"
              >
                <Icon icon="solar:add-circle-linear" width="17" height="17" />
                Tambah Jenis Kemasan
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-4 rounded-xl text-sm">
            {error}
          </div>
        )}

        {/* Ringkasan */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">Total Jenis Kemasan</div>
            <div className="text-2xl font-bold mt-1">
              {totalItems.toLocaleString("id-ID")}
            </div>
          </div>
          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">
              Rata-Rata Bobot (Halaman Ini)
            </div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">
              {avgWeightInPage}
            </div>
          </div>
          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">Halaman Aktif</div>
            <div className="text-2xl font-bold text-indigo-600 mt-1">
              {page} / {totalPages}
            </div>
          </div>
        </div>

        {/* Tabel */}
        <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <span>Tampil:</span>
                <div className="relative inline-flex items-center">
                  <select
                    value={limit}
                    onChange={(e) => {
                      setLimit(Number(e.target.value));
                      setPage(1);
                    }}
                    className="appearance-none pl-2.5 pr-8 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-medium focus:outline-none"
                  >
                    {[10, 20, 50, 100].map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                  <Icon
                    icon="solar:alt-arrow-down-linear"
                    width="14"
                    height="14"
                    className="pointer-events-none absolute right-2.5 text-slate-400"
                  />
                </div>
              </label>
            </div>

            <div className="w-full lg:w-80">
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari kode atau nama jenis kemasan..."
                className="w-full px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Memuat data Jenis Kemasan...
            </div>
          ) : rows.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-400">
              {canCreate
                ? 'Belum ada data Jenis Kemasan. Klik "Tambah Jenis Kemasan" untuk membuat data baru.'
                : "Belum ada data Jenis Kemasan."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] uppercase text-slate-500">
                    <th className="py-3 px-4 w-12">#</th>
                    <th className="py-3 px-4">Kode</th>
                    <th className="py-3 px-4">Nama Jenis Kemasan</th>
                    <th className="py-3 px-4">Bobot (kg)</th>
                    {hasRowActions && <th className="py-3 px-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {rows.map((row, idx) => {
                    const code = pickText(row, ["code"], "-");
                    const name = pickText(row, ["name"], "-");
                    const rowNumber = (page - 1) * limit + idx + 1;

                    return (
                      <tr
                        key={row.id || code || rowNumber}
                        onClick={() => setDetailRow(row)}
                        className="hover:bg-indigo-50/40 dark:hover:bg-slate-900/40 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 text-xs text-slate-400">
                          {rowNumber}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                          {code}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-slate-100">
                          {name}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                          {formatWeightKg(row.weight_kg)}
                        </td>
                        {hasRowActions && (
                          <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={(e) => openEditModal(row, e)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 cursor-pointer"
                              >
                                <Icon icon="solar:pen-linear" width="14" height="14" />
                                Edit
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={(e) => openDeleteConfirm(row, e)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-950/50 dark:text-red-300 cursor-pointer"
                              >
                                <Icon
                                  icon="solar:trash-bin-trash-linear"
                                  width="14"
                                  height="14"
                                />
                                Hapus
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Footer Pagination */}
          <div className="p-4 border-t border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-500">
            <div>
              Menampilkan{" "}
              <strong className="text-slate-800 dark:text-slate-200">
                {startIndex.toLocaleString("id-ID")}
              </strong>{" "}
              –{" "}
              <strong className="text-slate-800 dark:text-slate-200">
                {endIndex.toLocaleString("id-ID")}
              </strong>{" "}
              dari{" "}
              <strong className="text-slate-800 dark:text-slate-200">
                {totalItems.toLocaleString("id-ID")}
              </strong>{" "}
              data
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage(1)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Awal
              </button>
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Sebelumnya
              </button>
              <span className="px-3 py-1.5 font-semibold text-slate-700 dark:text-slate-200">
                Hal {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Berikutnya
              </button>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => setPage(totalPages)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Akhir
              </button>
            </div>
          </div>
        </div>

        {/* Modal Form Tambah / Edit */}
        {(canCreate || canEdit) && formOpen && (
          <div
            onClick={() => !submitting && setFormOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">
                  {editingId ? "Edit Jenis Kemasan" : "Tambah Jenis Kemasan"}
                </h3>
                <button
                  type="button"
                  onClick={() => !submitting && setFormOpen(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <Icon icon="solar:close-circle-linear" width="22" height="22" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Kode Jenis Kemasan *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value })}
                      placeholder="Contoh: KRG-50KG"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 uppercase font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Bobot Standar (kg) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={form.weight_kg}
                      onChange={(e) =>
                        setForm({ ...form, weight_kg: e.target.value })
                      }
                      placeholder="Contoh: 50"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">
                    Nama Jenis Kemasan *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Contoh: Karung Plastik 50 kg"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setFormOpen(false)}
                    className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                  >
                    {submitting ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Konfirmasi Hapus Custom */}
        {canDelete && deleteTarget && (
          <div
            onClick={() => !deleting && setDeleteTarget(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-sm p-6 shadow-xl space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                  <Icon
                    icon="solar:danger-triangle-linear"
                    width="22"
                    height="22"
                  />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Hapus Jenis Kemasan?
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Data{" "}
                    <strong className="text-slate-800 dark:text-slate-200">
                      {pickText(deleteTarget, ["name", "code"], "ini")}
                    </strong>{" "}
                    akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={confirmDelete}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white cursor-pointer disabled:opacity-50"
                >
                  <Icon
                    icon="solar:trash-bin-trash-linear"
                    width="15"
                    height="15"
                  />
                  {deleting ? "Menghapus..." : "Ya, Hapus"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Detail */}
        {detailRow && (
          <div
            onClick={() => setDetailRow(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 shadow-xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {pickText(detailRow, ["code"], "KEMASAN")}
                  </span>
                  <h3 className="text-base font-bold mt-0.5">
                    {pickText(detailRow, ["name"], "-")}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailRow(null)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <Icon icon="solar:close-circle-linear" width="22" height="22" />
                </button>
              </div>

              <div className="space-y-2.5 text-xs border-t border-slate-100 dark:border-slate-800 pt-3">
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">Bobot Standar</span>
                  <span className="font-mono font-semibold text-right">
                    {formatWeightKg(detailRow.weight_kg)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">Dibuat</span>
                  <span className="text-right">
                    {formatDateTime(detailRow.created_at)}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                {canEdit && (
                  <button
                    type="button"
                    onClick={(e) => {
                      const target = detailRow;
                      setDetailRow(null);
                      openEditModal(target, e);
                    }}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-50 text-amber-700 hover:bg-amber-100 cursor-pointer"
                  >
                    Edit
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDetailRow(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
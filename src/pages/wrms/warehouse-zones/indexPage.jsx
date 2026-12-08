/* eslint-disable react-hooks/set-state-in-effect */
import {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  useContext
} from "react";
import { Icon } from "@iconify/react";
import DashboardLayout from "../../../components/layout/DashboardLayout";
import api from "../../../services/api";
import { AuthContext, ROLE_BASE_PATHS } from "../../../context/AuthContext";

const ENDPOINT = "/warehouse-zones";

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

const formatNumber = (val, suffix = "") => {
  if (val === undefined || val === null || val === "") return "-";
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  return `${num.toLocaleString("id-ID")}${suffix}`;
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

const PURPOSE_OPTIONS = [
  { value: "STORAGE", label: "STORAGE (Penyimpanan)" },
  { value: "QC_QUARANTINE", label: "QC_QUARANTINE (Karantina QC)" },
  { value: "FUMIGATION", label: "FUMIGATION (Fumigasi)" },
  { value: "DISPATCH", label: "DISPATCH (Pengiriman / Muat)" }
];

const PURPOSE_BADGE_MAP = {
  STORAGE:
    "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
  QC_QUARANTINE:
    "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  FUMIGATION:
    "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300",
  DISPATCH:
    "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300"
};

const STATUS_OPTIONS = ["ACTIVE", "MAINTENANCE", "INACTIVE"];

const STATUS_BADGE_MAP = {
  ACTIVE:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  MAINTENANCE:
    "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  INACTIVE:
    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
};

const STAPEL_STATUS_BADGE_MAP = {
  EMPTY:
    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  PARTIAL:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  FULL:
    "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
  FUMIGATION:
    "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300",
  LOCKED:
    "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300"
};

function AsyncSearchableSelect({
  label,
  placeholder = "Pilih data...",
  searchPlaceholder = "Ketik untuk mencari...",
  emptyText = "Tidak ada data yang cocok.",
  value = "",
  selectedLabel = "",
  onSelectOption,
  disabled = false,
  required = false,
  fetchOptions,
  getOptionLabel,
  getOptionSubLabel
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState([]);
  const [loadingOpts, setLoadingOpts] = useState(false);
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const runSearch = useCallback(
    async (qText) => {
      if (!fetchOptions) return;
      setLoadingOpts(true);
      try {
        const list = await fetchOptions(qText.trim());
        setOptions(Array.isArray(list) ? list : []);
      } catch {
        setOptions([]);
      } finally {
        setLoadingOpts(false);
      }
    },
    [fetchOptions]
  );

  useEffect(() => {
    if (!open || disabled) return;
    const t = setTimeout(() => {
      runSearch(query);
    }, 200);
    return () => clearTimeout(t);
  }, [open, disabled, query, runSearch]);

  const openDropdown = () => {
    if (disabled) return;
    setOpen(true);
    setQuery("");
    runSearch("");
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);
  };

  return (
    <div ref={containerRef} className="relative">
      {label && (
        <label className="block text-xs font-medium mb-1 text-slate-700 dark:text-slate-300">
          {label} {required && "*"}
        </label>
      )}

      <div className="relative flex items-center">
        <button
          type="button"
          disabled={disabled}
          onClick={() => (open ? setOpen(false) : openDropdown())}
          className="w-full text-left px-3 py-2 pr-14 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 truncate cursor-pointer"
        >
          {selectedLabel ? (
            <span className="text-slate-800 dark:text-slate-100 font-medium">
              {selectedLabel}
            </span>
          ) : (
            <span className="text-slate-400">
              {disabled ? "Pilih induk terlebih dahulu..." : placeholder}
            </span>
          )}
        </button>

        {value && !disabled && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectOption(null);
              setQuery("");
            }}
            title="Hapus pilihan"
            className="absolute right-8 text-slate-400 hover:text-red-500 cursor-pointer"
          >
            <Icon icon="solar:close-circle-linear" width="15" height="15" />
          </button>
        )}

        <button
          type="button"
          disabled={disabled}
          onClick={() => (open ? setOpen(false) : openDropdown())}
          className="absolute right-3 text-slate-400 hover:text-slate-600 cursor-pointer"
        >
          <Icon icon="solar:alt-arrow-down-linear" width="16" height="16" />
        </button>
      </div>

      {open && !disabled && (
        <div className="absolute z-40 mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-card shadow-lg overflow-hidden">
          <div className="p-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
            <div className="relative flex items-center">
              <Icon
                icon="solar:magnifer-linear"
                width="14"
                height="14"
                className="absolute left-2.5 text-slate-400 pointer-events-none"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <Icon icon="solar:close-circle-linear" width="14" height="14" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {loadingOpts ? (
              <div className="px-3 py-2.5 text-xs text-slate-400">
                Mencari data...
              </div>
            ) : options.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-slate-400">{emptyText}</div>
            ) : (
              options.map((opt) => {
                const mainText = getOptionLabel ? getOptionLabel(opt) : opt.name;
                const subText = getOptionSubLabel ? getOptionSubLabel(opt) : opt.code;
                const isSelected = String(opt.id) === String(value);

                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onSelectOption(opt);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 hover:bg-indigo-50/70 dark:hover:bg-slate-800/70 cursor-pointer ${
                      isSelected
                        ? "bg-indigo-50 dark:bg-indigo-950/40 font-semibold text-indigo-700 dark:text-indigo-300"
                        : ""
                    }`}
                  >
                    <span className="truncate">{mainText}</span>
                    {subText && (
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {subText}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const EMPTY_FORM = {
  warehouse_unit_id: "",
  warehouse_unit_name: "",
  code: "",
  name: "",
  purpose: "STORAGE",
  max_capacity_kg: "",
  status: "ACTIVE"
};

export default function WarehouseZoneIndexPage() {
  const { permissions } = useContext(AuthContext);
  const { canCreate, canEdit, canDelete } =
    permissions.getModuleAccess("warehouse_zones");
  const hasRowActions = canEdit || canDelete;
  const isUnitScoped = Boolean(permissions?.scopedUnitId);
  const basePath = ROLE_BASE_PATHS[permissions.role] || "/super-admin";

  const initialUnitFilter = useMemo(() => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams(window.location.search);
    return params.get("warehouse_unit_id") || "";
  }, []);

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
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [purposeFilter, setPurposeFilter] = useState("ALL");
  const [unitFilterId, setUnitFilterId] = useState(initialUnitFilter);
  const [unitFilterName, setUnitFilterName] = useState("");

  // Modal Detail + Child Stapels State
  const [detailRow, setDetailRow] = useState(null);
  const [detailStapels, setDetailStapels] = useState([]);
  const [loadingStapels, setLoadingStapels] = useState(false);
  const [selectedStapelDetail, setSelectedStapelDetail] = useState(null);

  // Modal Form & Konfirmasi Hapus State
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

  useEffect(() => {
    if (!initialUnitFilter) return;
    api
      .get(`/warehouse-units/${initialUnitFilter}`)
      .then((res) => {
        const d = res.data?.data || res.data || {};
        if (d.name) setUnitFilterName(d.name);
      })
      .catch(() => {});
  }, [initialUnitFilter]);

  const fetchZones = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = { page, limit };
      if (searchQuery) params.search = searchQuery;
      if (statusFilter !== "ALL") params.status = statusFilter;
      if (purposeFilter !== "ALL") params.purpose = purposeFilter;
      if (unitFilterId) params.warehouse_unit_id = unitFilterId;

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
          "Gagal memuat data Zona Gudang dari server."
      );
    } finally {
      setLoading(false);
    }
  }, [page, limit, searchQuery, statusFilter, purposeFilter, unitFilterId]);

  useEffect(() => {
    fetchZones();
  }, [fetchZones]);

  // Buka detail zona + muat detail zona & daftar stapel di dalamnya
  const openDetailModal = async (row) => {
    setDetailRow(row);
    setSelectedStapelDetail(null);
    setDetailStapels([]);
    setLoadingStapels(true);

    try {
      const [detailRes, stapelsRes] = await Promise.allSettled([
        api.get(`${ENDPOINT}/${row.id}`),
        api.get("/stapels", {
          params: { zone_id: row.id, page: 1, limit: 200 }
        })
      ]);

      if (detailRes.status === "fulfilled") {
        const detailData =
          detailRes.value.data?.data || detailRes.value.data || {};
        setDetailRow((prev) =>
          prev ? { ...prev, ...detailData } : detailData
        );
      }

      if (stapelsRes.status === "fulfilled") {
        setDetailStapels(extractList(stapelsRes.value.data));
      } else {
        setDetailStapels([]);
      }
    } finally {
      setLoadingStapels(false);
    }
  };

  const fetchWarehouseUnits = useCallback(async (q) => {
    const params = { page: 1, limit: 100 };
    if (q) params.search = q;
    const res = await api.get("/warehouse-units", { params });
    return extractList(res?.data);
  }, []);

  const resolveUnitLabel = (row) =>
    pickText(row, ["warehouseUnit.name", "warehouseUnit.code"], "-");

  const detailStapelsSummary = useMemo(() => {
    const totalStapels = detailStapels.length;
    let totalStockKg = 0;
    let totalStockBags = 0;
    let totalCapacityKg = 0;

    for (const s of detailStapels) {
      if (s.current_stock_kg !== undefined && s.current_stock_kg !== null) {
        const n = Number(s.current_stock_kg);
        if (!Number.isNaN(n)) totalStockKg += n;
      }
      if (s.current_stock_bags !== undefined && s.current_stock_bags !== null) {
        const b = Number(s.current_stock_bags);
        if (!Number.isNaN(b)) totalStockBags += b;
      }
      if (s.max_capacity_kg !== undefined && s.max_capacity_kg !== null) {
        const c = Number(s.max_capacity_kg);
        if (!Number.isNaN(c)) totalCapacityKg += c;
      }
    }

    return {
      totalStapels,
      totalStockKg,
      totalStockBags,
      totalCapacityKg
    };
  }, [detailStapels]);

  const pageSummary = useMemo(() => {
    let activeCount = 0;
    let totalCapKg = 0;
    for (const r of rows) {
      if (String(r.status || "ACTIVE").toUpperCase() === "ACTIVE") {
        activeCount += 1;
      }
      if (
        r.max_capacity_kg !== undefined &&
        r.max_capacity_kg !== null &&
        r.max_capacity_kg !== ""
      ) {
        const n = Number(r.max_capacity_kg);
        if (!Number.isNaN(n)) totalCapKg += n;
      }
    }
    return { activeCount, totalCapKg };
  }, [rows]);

  const openAddModal = () => {
    if (!canCreate) return;
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      warehouse_unit_id: unitFilterId || permissions?.scopedUnitId || "",
      warehouse_unit_name: unitFilterName || ""
    });
    setFeedback({ type: "", message: "" });
    setFormOpen(true);
  };

  const openEditModal = (row, e) => {
    e?.stopPropagation();
    if (!canEdit) return;
    setEditingId(row.id);

    setForm({
      warehouse_unit_id: pickText(
        row,
        ["warehouse_unit_id", "warehouseUnit.id"],
        ""
      ),
      warehouse_unit_name:
        resolveUnitLabel(row) === "-" ? "" : resolveUnitLabel(row),
      code: pickText(row, ["code"], ""),
      name: pickText(row, ["name"], ""),
      purpose: String(row.purpose || "STORAGE").toUpperCase(),
      max_capacity_kg:
        row.max_capacity_kg !== undefined && row.max_capacity_kg !== null
          ? String(row.max_capacity_kg)
          : "",
      status: String(row.status || "ACTIVE").toUpperCase()
    });
    setFeedback({ type: "", message: "" });
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingId ? !canEdit : !canCreate) return;
    setFeedback({ type: "", message: "" });

    if (!form.warehouse_unit_id) {
      setFeedback({
        type: "error",
        message: "Unit gudang induk (warehouse_unit_id) wajib dipilih."
      });
      return;
    }

    setSubmitting(true);
    const cleanCode = form.code.trim().toUpperCase();
    const cleanName = form.name.trim();
    const label = cleanName || cleanCode;

    const payload = {
      warehouse_unit_id: form.warehouse_unit_id,
      code: cleanCode,
      name: cleanName,
      purpose: form.purpose,
      max_capacity_kg:
        form.max_capacity_kg === "" ? null : Number(form.max_capacity_kg),
      status: form.status
    };

    try {
      if (editingId) {
        await api.put(`${ENDPOINT}/${editingId}`, payload);
        setFeedback({
          type: "success",
          message: `Zona Gudang "${label}" berhasil diubah.`
        });
      } else {
        await api.post(ENDPOINT, payload);
        setFeedback({
          type: "success",
          message: `Zona Gudang "${label}" berhasil ditambahkan.`
        });
      }
      setFormOpen(false);
      await fetchZones();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menyimpan data Zona Gudang."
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
        message: `Zona Gudang "${label}" berhasil dihapus.`
      });
      if (detailRow?.id === deleteTarget.id) {
        setDetailRow(null);
        setSelectedStapelDetail(null);
      }
      setDeleteTarget(null);
      await fetchZones();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menghapus data Zona Gudang."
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
              Zona Gudang
            </h1>
            <p className="text-xs md:text-sm text-slate-500 mt-0.5">
              {canCreate || canEdit
                ? "Kelola zona penyimpanan, karantina QC, fumigasi, dan area muat per unit gudang serta stapel di dalamnya."
                : "Lihat daftar zona penyimpanan, karantina QC, fumigasi, dan area muat per unit gudang."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchZones}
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
                Tambah Zona Gudang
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
            <div className="text-xs text-slate-500">Total Zona Gudang</div>
            <div className="text-2xl font-bold mt-1">
              {totalItems.toLocaleString("id-ID")}
            </div>
          </div>
          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">Aktif (Halaman Ini)</div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">
              {pageSummary.activeCount}
            </div>
          </div>
          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">Kapasitas Halaman Ini</div>
            <div className="text-2xl font-bold text-indigo-600 mt-1 font-mono">
              {pageSummary.totalCapKg > 0
                ? `${pageSummary.totalCapKg.toLocaleString("id-ID")} kg`
                : "-"}
            </div>
          </div>
        </div>

        {/* Tabel Utama */}
        <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-50 dark:bg-slate-900 text-xs">
                {[
                  { key: "ALL", label: "Semua" },
                  ...STATUS_OPTIONS.map((st) => ({ key: st, label: st }))
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setStatusFilter(tab.key);
                      setPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                      statusFilter === tab.key
                        ? "bg-white dark:bg-card text-indigo-600 dark:text-indigo-400 shadow-2xs font-semibold"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative inline-flex items-center">
                <select
                  value={purposeFilter}
                  onChange={(e) => {
                    setPurposeFilter(e.target.value);
                    setPage(1);
                  }}
                  className="appearance-none pl-3 pr-9 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  <option value="ALL">Semua Fungsi Zona</option>
                  {PURPOSE_OPTIONS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.value}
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

              {!isUnitScoped && (
                <div className="w-52">
                  <AsyncSearchableSelect
                    placeholder="Filter Unit Gudang..."
                    searchPlaceholder="Cari unit gudang..."
                    emptyText="Unit gudang tidak ditemukan."
                    value={unitFilterId}
                    selectedLabel={unitFilterName}
                    fetchOptions={fetchWarehouseUnits}
                    onSelectOption={(opt) => {
                      setUnitFilterId(opt ? String(opt.id) : "");
                      setUnitFilterName(opt ? opt.name || opt.code || "" : "");
                      setPage(1);
                    }}
                    getOptionLabel={(opt) => opt.name}
                    getOptionSubLabel={(opt) => opt.code}
                  />
                </div>
              )}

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

            <div className="w-full lg:w-64">
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari kode atau nama zona..."
                className="w-full px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Memuat data Zona Gudang...
            </div>
          ) : rows.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-400">
              {canCreate
                ? 'Belum ada data Zona Gudang. Klik "Tambah Zona Gudang" untuk membuat data baru.'
                : "Belum ada data Zona Gudang."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] uppercase text-slate-500">
                    <th className="py-3 px-4 w-12">#</th>
                    <th className="py-3 px-4">Kode</th>
                    <th className="py-3 px-4">Nama Zona</th>
                    <th className="py-3 px-4">Unit Gudang</th>
                    <th className="py-3 px-4">Fungsi Zona</th>
                    <th className="py-3 px-4">Kapasitas</th>
                    <th className="py-3 px-4">Status</th>
                    {hasRowActions && <th className="py-3 px-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {rows.map((row, idx) => {
                    const code = pickText(row, ["code"], "-");
                    const name = pickText(row, ["name"], "-");
                    const purpose = String(
                      row.purpose || "STORAGE"
                    ).toUpperCase();
                    const status = String(row.status || "ACTIVE").toUpperCase();
                    const rowNumber = (page - 1) * limit + idx + 1;

                    return (
                      <tr
                        key={row.id || code || rowNumber}
                        onClick={() => openDetailModal(row)}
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
                        <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {resolveUnitLabel(row)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              PURPOSE_BADGE_MAP[purpose] ||
                              "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                            }`}
                          >
                            {purpose}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap">
                          {formatNumber(row.max_capacity_kg, " kg")}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              STATUS_BADGE_MAP[status] ||
                              "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                            }`}
                          >
                            {status}
                          </span>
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
                  {editingId ? "Edit Zona Gudang" : "Tambah Zona Gudang"}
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
                <AsyncSearchableSelect
                  label="Unit Gudang Induk"
                  required
                  placeholder="Pilih Unit Gudang..."
                  searchPlaceholder="Ketik kode atau nama unit gudang..."
                  emptyText="Unit Gudang tidak ditemukan."
                  value={form.warehouse_unit_id}
                  selectedLabel={form.warehouse_unit_name}
                  fetchOptions={fetchWarehouseUnits}
                  onSelectOption={(opt) =>
                    setForm((prev) => ({
                      ...prev,
                      warehouse_unit_id: opt ? String(opt.id) : "",
                      warehouse_unit_name: opt
                        ? opt.name || opt.code || ""
                        : ""
                    }))
                  }
                  getOptionLabel={(opt) => opt.name}
                  getOptionSubLabel={(opt) => opt.code}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Kode Zona *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value })}
                      placeholder="Contoh: ZN-A1"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 uppercase font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Status
                    </label>
                    <div className="relative flex items-center">
                      <select
                        value={form.status}
                        onChange={(e) =>
                          setForm({ ...form, status: e.target.value })
                        }
                        className="w-full appearance-none pl-3 pr-10 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <Icon
                        icon="solar:alt-arrow-down-linear"
                        width="16"
                        height="16"
                        className="pointer-events-none absolute right-3.5 text-slate-400"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">
                    Nama Zona Gudang *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Contoh: Zona Penyimpanan Beras Blok A1"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Fungsi Zona (Purpose)
                    </label>
                    <div className="relative flex items-center">
                      <select
                        value={form.purpose}
                        onChange={(e) =>
                          setForm({ ...form, purpose: e.target.value })
                        }
                        className="w-full appearance-none pl-3 pr-10 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                      >
                        {PURPOSE_OPTIONS.map((p) => (
                          <option key={p.value} value={p.value}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                      <Icon
                        icon="solar:alt-arrow-down-linear"
                        width="16"
                        height="16"
                        className="pointer-events-none absolute right-3.5 text-slate-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Kapasitas Maksimal (kg)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.max_capacity_kg}
                      onChange={(e) =>
                        setForm({ ...form, max_capacity_kg: e.target.value })
                      }
                      placeholder="Contoh: 750000"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>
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
                    Hapus Zona Gudang?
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

        {/* Modal Detail Zona + Mini Summary Stapel + Daftar Stapel */}
        {detailRow && (
          <div
            onClick={() => {
              setDetailRow(null);
              setSelectedStapelDetail(null);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-3xl p-6 shadow-xl space-y-5 max-h-[90vh] overflow-y-auto"
            >
              {/* Header Detail */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {pickText(detailRow, ["code"], "ZONA GUDANG")}
                    </span>
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        STATUS_BADGE_MAP[
                          String(detailRow.status || "ACTIVE").toUpperCase()
                        ] ||
                        "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      {String(detailRow.status || "ACTIVE").toUpperCase()}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold mt-0.5">
                    {pickText(detailRow, ["name"], "-")}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDetailRow(null);
                    setSelectedStapelDetail(null);
                  }}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <Icon icon="solar:close-circle-linear" width="22" height="22" />
                </button>
              </div>

              {/* Informasi Utama Zona */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-t border-slate-100 dark:border-slate-800 pt-3.5">
                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Unit Gudang Induk</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {resolveUnitLabel(detailRow)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Fungsi Zona (Purpose)</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {String(detailRow.purpose || "STORAGE").toUpperCase()}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Kapasitas Maksimal Zona</div>
                  <div className="font-mono font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {formatNumber(detailRow.max_capacity_kg, " kg")}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Diperbarui</div>
                  <div className="font-medium text-slate-700 dark:text-slate-200 mt-0.5">
                    {formatDateTime(
                      detailRow.updated_at || detailRow.created_at
                    )}
                  </div>
                </div>
              </div>

              {/* Mini Summary Stapel di Dalam Zona Ini */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">Total Stapel</div>
                  <div className="text-base font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                    {loadingStapels
                      ? "..."
                      : `${detailStapelsSummary.totalStapels} Stapel`}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">
                    Stok Aktif di Zona
                  </div>
                  <div className="text-base font-bold text-emerald-600 mt-0.5 font-mono">
                    {loadingStapels
                      ? "..."
                      : `${detailStapelsSummary.totalStockKg.toLocaleString(
                          "id-ID"
                        )} kg`}
                  </div>
                  {!loadingStapels && (
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {detailStapelsSummary.totalStockBags.toLocaleString(
                        "id-ID"
                      )}{" "}
                      kemasan
                    </div>
                  )}
                </div>
                <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">
                    Total Kapasitas Stapel
                  </div>
                  <div className="text-base font-bold text-indigo-600 dark:text-indigo-400 mt-0.5 font-mono">
                    {loadingStapels
                      ? "..."
                      : detailStapelsSummary.totalCapacityKg > 0
                      ? `${detailStapelsSummary.totalCapacityKg.toLocaleString(
                          "id-ID"
                        )} kg`
                      : "-"}
                  </div>
                </div>
              </div>

              {/* Daftar Stapel di Dalam Zona Ini */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Stapel di Dalam Zona Ini ({detailStapels.length})
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Klik salah satu baris stapel untuk melihat koordinat denah &amp; stok stapel.
                    </p>
                  </div>

                  <a
                    href={`${basePath}/stapels?zone_id=${detailRow.id}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                  >
                    Kelola Stapel
                    <Icon icon="solar:arrow-right-linear" width="14" height="14" />
                  </a>
                </div>

                {loadingStapels ? (
                  <div className="py-6 text-center text-xs text-slate-400">
                    Memuat daftar stapel...
                  </div>
                ) : detailStapels.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-400 text-center">
                    Belum ada stapel terdaftar di dalam zona ini.
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden max-h-60 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase text-slate-500">
                        <tr>
                          <th className="py-2.5 px-3">Kode Stapel</th>
                          <th className="py-2.5 px-3">Nama</th>
                          <th className="py-2.5 px-3">Grid</th>
                          <th className="py-2.5 px-3">Stok / Kapasitas</th>
                          <th className="py-2.5 px-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {detailStapels.map((st) => {
                          const sStatus = String(
                            st.status || "EMPTY"
                          ).toUpperCase();
                          const isSelected = selectedStapelDetail?.id === st.id;

                          return (
                            <tr
                              key={st.id || st.code}
                              onClick={() =>
                                setSelectedStapelDetail(isSelected ? null : st)
                              }
                              className={`cursor-pointer transition-colors ${
                                isSelected
                                  ? "bg-indigo-50/80 dark:bg-indigo-950/40"
                                  : "hover:bg-slate-50 dark:hover:bg-slate-900/40"
                              }`}
                            >
                              <td className="py-2.5 px-3 font-mono font-semibold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                                {st.code || "-"}
                              </td>
                              <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-100">
                                {st.name || "-"}
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                R{st.grid_row ?? "-"}·C{st.grid_col ?? "-"}
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {formatNumber(st.current_stock_kg ?? 0, " kg")} /{" "}
                                {formatNumber(st.max_capacity_kg, " kg")}
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                    STAPEL_STATUS_BADGE_MAP[sStatus] ||
                                    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                  }`}
                                >
                                  {sStatus}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {selectedStapelDetail && (
                  <div className="p-3.5 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-900/60 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-indigo-900 dark:text-indigo-200">
                        Detail Stapel: {selectedStapelDetail.code}
                        {selectedStapelDetail.name
                          ? ` — ${selectedStapelDetail.name}`
                          : ""}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedStapelDetail(null)}
                        className="text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <Icon
                          icon="solar:close-circle-linear"
                          width="17"
                          height="17"
                        />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-[11px]">
                      <div>
                        <span className="text-slate-400 block">
                          Koordinat &amp; Span
                        </span>
                        <span className="font-mono font-medium text-slate-700 dark:text-slate-200">
                          Row {selectedStapelDetail.grid_row ?? "-"}, Col{" "}
                          {selectedStapelDetail.grid_col ?? "-"} (
                          {selectedStapelDetail.row_span ?? 1}×
                          {selectedStapelDetail.col_span ?? 1})
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">
                          Stok Aktif (kg / karung)
                        </span>
                        <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatNumber(
                            selectedStapelDetail.current_stock_kg ?? 0,
                            " kg"
                          )}{" "}
                          /{" "}
                          {formatNumber(
                            selectedStapelDetail.current_stock_bags ?? 0,
                            " karung"
                          )}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">
                          Kapasitas Maksimal
                        </span>
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                          {formatNumber(
                            selectedStapelDetail.max_capacity_kg,
                            " kg"
                          )}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">
                          Batas Susun (Layers)
                        </span>
                        <span className="font-mono text-slate-700 dark:text-slate-200">
                          {selectedStapelDetail.max_layers ?? "-"}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {canEdit && (
                  <button
                    type="button"
                    onClick={(e) => {
                      const target = detailRow;
                      setDetailRow(null);
                      setSelectedStapelDetail(null);
                      openEditModal(target, e);
                    }}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-50 text-amber-700 hover:bg-amber-100 cursor-pointer"
                  >
                    Edit Zona
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setDetailRow(null);
                    setSelectedStapelDetail(null);
                  }}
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
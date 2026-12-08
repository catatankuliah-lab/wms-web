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
import CameraStreamPlayer from "../../../components/cctv/CameraStreamPlayer";
import api from "../../../services/api";
import { AuthContext } from "../../../context/AuthContext";

const ENDPOINT = "/cctv-cameras";
const DEMO_HLS_URL = "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8";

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

const COVERAGE_OPTIONS = [
  { value: "INDOOR_UNIT", label: "INDOOR_UNIT (Dalam Unit)" },
  { value: "UNIT_PERIMETER", label: "UNIT_PERIMETER (Keliling Unit)" },
  { value: "GATE_ACCESS", label: "GATE_ACCESS (Gerbang / Akses)" },
  { value: "WEIGHBRIDGE", label: "WEIGHBRIDGE (Jembatan Timbang)" },
  { value: "COMPLEX_AREA", label: "COMPLEX_AREA (Area Kompleks)" }
];

const PROTOCOL_OPTIONS = [
  "RTSP",
  "HLS",
  "WEBRTC",
  "ONVIF",
  "SNAPSHOT_URL"
];

const STATUS_OPTIONS = ["ONLINE", "OFFLINE", "MAINTENANCE"];

const STATUS_BADGE_MAP = {
  ONLINE:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  OFFLINE:
    "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300",
  MAINTENANCE:
    "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
};

const COVERAGE_BADGE_MAP = {
  INDOOR_UNIT:
    "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
  UNIT_PERIMETER:
    "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
  GATE_ACCESS:
    "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  WEIGHBRIDGE:
    "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300",
  COMPLEX_AREA:
    "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300"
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
  complex_id: "",
  complex_name: "",
  warehouse_unit_id: "",
  warehouse_unit_name: "",
  code: "",
  name: "",
  zone_label: "",
  coverage_type: "INDOOR_UNIT",
  stream_protocol: "HLS",
  stream_url: "",
  snapshot_url: "",
  nvr_channel: "",
  latitude: "",
  longitude: "",
  status: "ONLINE"
};

export default function CctvCameraIndexPage() {
  const { permissions } = useContext(AuthContext);
  const { canCreate, canEdit, canDelete } =
    permissions.getModuleAccess("cctv_cameras");
  const hasRowActions = canEdit || canDelete;
  const isUnitScoped = Boolean(permissions?.scopedUnitId);

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [displayMode, setDisplayMode] = useState("TABLE");

  // Server-Side DataTable State
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [coverageFilter, setCoverageFilter] = useState("ALL");
  const [complexFilterId, setComplexFilterId] = useState("");
  const [complexFilterName, setComplexFilterName] = useState("");
  const [unitFilterId, setUnitFilterId] = useState("");
  const [unitFilterName, setUnitFilterName] = useState("");

  // Modal Detail State
  const [detailRow, setDetailRow] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [testOverrideUrl, setTestOverrideUrl] = useState("");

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

  const fetchCameras = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = { page, limit };
      if (searchQuery) params.search = searchQuery;
      if (statusFilter !== "ALL") params.status = statusFilter;
      if (coverageFilter !== "ALL") params.coverage_type = coverageFilter;
      if (complexFilterId) params.complex_id = complexFilterId;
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
          "Gagal memuat data Kamera CCTV dari server."
      );
    } finally {
      setLoading(false);
    }
  }, [
    page,
    limit,
    searchQuery,
    statusFilter,
    coverageFilter,
    complexFilterId,
    unitFilterId
  ]);

  useEffect(() => {
    fetchCameras();
  }, [fetchCameras]);

  const openDetailModal = async (row) => {
    setDetailRow(row);
    setTestOverrideUrl("");
    setReloadKey((k) => k + 1);

    try {
      const res = await api.get(`${ENDPOINT}/${row.id}`);
      const d = res.data?.data || res.data || {};
      setDetailRow((prev) => (prev ? { ...prev, ...d } : d));
    } catch {
      // tetap tampilkan data dari row tabel
    }
  };

  const fetchComplexes = useCallback(async (q) => {
    const params = { page: 1, limit: 100 };
    if (q) params.search = q;
    const res = await api.get("/warehouse-complexes", { params });
    return extractList(res?.data);
  }, []);

  const fetchUnitsForFilter = useCallback(
    async (q) => {
      const params = { page: 1, limit: 100 };
      if (q) params.search = q;
      if (complexFilterId) params.complex_id = complexFilterId;
      const res = await api.get("/warehouse-units", { params });
      return extractList(res?.data);
    },
    [complexFilterId]
  );

  const fetchUnitsForForm = useCallback(
    async (q) => {
      if (!form.complex_id) return [];
      const params = { page: 1, limit: 100, complex_id: form.complex_id };
      if (q) params.search = q;
      const res = await api.get("/warehouse-units", { params });
      return extractList(res?.data);
    },
    [form.complex_id]
  );

  const resolveComplexLabel = (row) =>
    pickText(row, ["complex.name", "complex.code"], "-");

  const resolveUnitLabel = (row) =>
    pickText(
      row,
      ["warehouseUnit.name", "warehouseUnit.code"],
      "Area Kompleks"
    );

  const pageSummary = useMemo(() => {
    let onlineCount = 0;
    let issueCount = 0;
    for (const r of rows) {
      const st = String(r.status || "ONLINE").toUpperCase();
      if (st === "ONLINE") onlineCount += 1;
      else issueCount += 1;
    }
    return { onlineCount, issueCount };
  }, [rows]);

  const openAddModal = () => {
    if (!canCreate) return;
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      complex_id: complexFilterId || "",
      complex_name: complexFilterName || "",
      warehouse_unit_id: complexFilterId ? unitFilterId : "",
      warehouse_unit_name: complexFilterId ? unitFilterName : ""
    });
    setFeedback({ type: "", message: "" });
    setFormOpen(true);
  };

  const openEditModal = (row, e) => {
    e?.stopPropagation();
    if (!canEdit) return;
    setEditingId(row.id);

    setForm({
      complex_id: pickText(row, ["complex_id", "complex.id"], ""),
      complex_name:
        resolveComplexLabel(row) === "-" ? "" : resolveComplexLabel(row),
      warehouse_unit_id: pickText(
        row,
        ["warehouse_unit_id", "warehouseUnit.id"],
        ""
      ),
      warehouse_unit_name:
        resolveUnitLabel(row) === "Area Kompleks"
          ? ""
          : resolveUnitLabel(row),
      code: pickText(row, ["code"], ""),
      name: pickText(row, ["name"], ""),
      zone_label: pickText(row, ["zone_label"], ""),
      coverage_type: String(row.coverage_type || "INDOOR_UNIT").toUpperCase(),
      stream_protocol: String(row.stream_protocol || "HLS").toUpperCase(),
      stream_url: pickText(row, ["stream_url"], ""),
      snapshot_url: pickText(row, ["snapshot_url"], ""),
      nvr_channel: pickText(row, ["nvr_channel"], ""),
      latitude:
        row.latitude !== undefined && row.latitude !== null
          ? String(row.latitude)
          : "",
      longitude:
        row.longitude !== undefined && row.longitude !== null
          ? String(row.longitude)
          : "",
      status: String(row.status || "ONLINE").toUpperCase()
    });
    setFeedback({ type: "", message: "" });
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingId ? !canEdit : !canCreate) return;
    setFeedback({ type: "", message: "" });

    if (!form.complex_id) {
      setFeedback({
        type: "error",
        message: "Kompleks pergudangan induk (complex_id) wajib dipilih."
      });
      return;
    }

    setSubmitting(true);
    const cleanCode = form.code.trim().toUpperCase();
    const cleanName = form.name.trim();
    const label = cleanName ? `${cleanCode} — ${cleanName}` : cleanCode;

    const payload = {
      complex_id: form.complex_id,
      warehouse_unit_id: form.warehouse_unit_id || null,
      code: cleanCode,
      name: cleanName,
      zone_label: form.zone_label.trim() || null,
      coverage_type: form.coverage_type,
      stream_protocol: form.stream_protocol,
      stream_url: form.stream_url.trim() || null,
      snapshot_url: form.snapshot_url.trim() || null,
      nvr_channel: form.nvr_channel.trim()
        ? form.nvr_channel.trim().toUpperCase()
        : null,
      latitude: form.latitude === "" ? null : Number(form.latitude),
      longitude: form.longitude === "" ? null : Number(form.longitude),
      status: form.status
    };

    try {
      if (editingId) {
        await api.put(`${ENDPOINT}/${editingId}`, payload);
        setFeedback({
          type: "success",
          message: `Kamera CCTV "${label}" berhasil diubah.`
        });
      } else {
        await api.post(ENDPOINT, payload);
        setFeedback({
          type: "success",
          message: `Kamera CCTV "${label}" berhasil ditambahkan.`
        });
      }
      setFormOpen(false);
      await fetchCameras();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menyimpan data Kamera CCTV."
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
        message: `Kamera CCTV "${label}" berhasil dihapus.`
      });
      if (detailRow?.id === deleteTarget.id) setDetailRow(null);
      setDeleteTarget(null);
      await fetchCameras();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menghapus data Kamera CCTV."
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyText = async (text, label) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setFeedback({
        type: "success",
        message: `${label} berhasil disalin ke clipboard.`
      });
    } catch {
      setFeedback({
        type: "error",
        message: `Gagal menyalin ${label}.`
      });
    }
  };

  const startIndex = totalItems === 0 ? 0 : (page - 1) * limit + 1;
  const endIndex = Math.min(page * limit, totalItems);
  const displayedStreamUrl = testOverrideUrl || detailRow?.stream_url || "";

  return (
    <DashboardLayout>
      <div className="space-y-6">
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
              Kamera CCTV
            </h1>
            <p className="text-xs md:text-sm text-slate-500 mt-0.5">
              {canCreate || canEdit
                ? "Kelola titik pemasangan kamera CCTV, area pantauan, channel NVR, protokol stream, dan koordinat lokasi."
                : "Pantau titik pemasangan kamera CCTV dan putar live stream maupun snapshot area gudang."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-white dark:bg-card text-xs">
              <button
                type="button"
                onClick={() => setDisplayMode("TABLE")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                  displayMode === "TABLE"
                    ? "bg-indigo-600 text-white font-semibold"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900"
                }`}
              >
                <Icon icon="solar:list-linear" width="15" height="15" />
                Tabel
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode("GRID")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                  displayMode === "GRID"
                    ? "bg-indigo-600 text-white font-semibold"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900"
                }`}
              >
                <Icon icon="solar:videocamera-linear" width="15" height="15" />
                Titik Kamera
              </button>
            </div>

            <button
              type="button"
              onClick={fetchCameras}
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
                Tambah Kamera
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
            <div className="text-xs text-slate-500">Total Titik Kamera</div>
            <div className="text-2xl font-bold mt-1">
              {totalItems.toLocaleString("id-ID")}
            </div>
          </div>
          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">ONLINE (Halaman Ini)</div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">
              {pageSummary.onlineCount}
            </div>
          </div>
          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">
              OFFLINE / MAINTENANCE (Halaman Ini)
            </div>
            <div className="text-2xl font-bold text-amber-600 mt-1">
              {pageSummary.issueCount}
            </div>
          </div>
        </div>

        {/* Kontainer Utama */}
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
                    className={`px-2.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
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
                  value={coverageFilter}
                  onChange={(e) => {
                    setCoverageFilter(e.target.value);
                    setPage(1);
                  }}
                  className="appearance-none pl-3 pr-9 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  <option value="ALL">Semua Area Pantauan</option>
                  {COVERAGE_OPTIONS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.value}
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
                <>
                  <div className="w-48">
                    <AsyncSearchableSelect
                      placeholder="Filter Kompleks..."
                      searchPlaceholder="Cari kompleks..."
                      emptyText="Kompleks tidak ditemukan."
                      value={complexFilterId}
                      selectedLabel={complexFilterName}
                      fetchOptions={fetchComplexes}
                      onSelectOption={(opt) => {
                        setComplexFilterId(opt ? String(opt.id) : "");
                        setComplexFilterName(opt ? opt.name || opt.code || "" : "");
                        setUnitFilterId("");
                        setUnitFilterName("");
                        setPage(1);
                      }}
                      getOptionLabel={(opt) => opt.name}
                      getOptionSubLabel={(opt) => opt.code}
                    />
                  </div>

                  <div className="w-48">
                    <AsyncSearchableSelect
                      placeholder="Filter Unit Gudang..."
                      searchPlaceholder="Cari unit..."
                      emptyText="Unit tidak ditemukan."
                      value={unitFilterId}
                      selectedLabel={unitFilterName}
                      fetchOptions={fetchUnitsForFilter}
                      onSelectOption={(opt) => {
                        setUnitFilterId(opt ? String(opt.id) : "");
                        setUnitFilterName(opt ? opt.name || opt.code || "" : "");
                        setPage(1);
                      }}
                      getOptionLabel={(opt) => opt.name}
                      getOptionSubLabel={(opt) => opt.code}
                    />
                  </div>
                </>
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
                placeholder="Cari kode, nama, zona, NVR..."
                className="w-full px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Memuat data Kamera CCTV...
            </div>
          ) : rows.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-400">
              {canCreate
                ? 'Belum ada data Kamera CCTV. Klik "Tambah Kamera" untuk membuat titik kamera baru.'
                : "Belum ada data Kamera CCTV."}
            </div>
          ) : displayMode === "GRID" ? (
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {rows.map((row) => {
                const st = String(row.status || "ONLINE").toUpperCase();
                const cov = String(
                  row.coverage_type || "INDOOR_UNIT"
                ).toUpperCase();
                const proto = String(
                  row.stream_protocol || "HLS"
                ).toUpperCase();

                return (
                  <div
                    key={row.id || row.code}
                    onClick={() => openDetailModal(row)}
                    className="p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 hover:border-indigo-400 dark:hover:border-indigo-700 transition-all cursor-pointer flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                            {row.code}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {proto}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                            STATUS_BADGE_MAP[st] ||
                            "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {st}
                        </span>
                      </div>

                      <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-white">
                          {row.name}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {resolveComplexLabel(row)} • {resolveUnitLabel(row)}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            COVERAGE_BADGE_MAP[cov] ||
                            "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {cov}
                        </span>
                        {row.zone_label && (
                          <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-[10px] text-slate-600 dark:text-slate-300">
                            Titik: {row.zone_label}
                          </span>
                        )}
                        {row.nvr_channel && (
                          <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-[10px] font-mono text-slate-500">
                            CH {row.nvr_channel}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2.5 border-t border-slate-200/70 dark:border-slate-800 text-[11px]">
                      <span className="text-slate-400">
                        {formatDateTime(row.last_seen_at)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openDetailModal(row);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 cursor-pointer font-medium"
                        >
                          <Icon icon="solar:play-circle-linear" width="13" height="13" />
                          Live
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={(e) => openEditModal(row, e)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 cursor-pointer"
                          >
                            <Icon icon="solar:pen-linear" width="13" height="13" />
                            Edit
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={(e) => openDeleteConfirm(row, e)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-950/50 dark:text-red-300 cursor-pointer"
                          >
                            <Icon
                              icon="solar:trash-bin-trash-linear"
                              width="13"
                              height="13"
                            />
                            Hapus
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] uppercase text-slate-500">
                    <th className="py-3 px-4 w-12">#</th>
                    <th className="py-3 px-4">Kode</th>
                    <th className="py-3 px-4">Nama Titik Kamera</th>
                    <th className="py-3 px-4">Kompleks &amp; Unit</th>
                    <th className="py-3 px-4">Area &amp; Titik</th>
                    <th className="py-3 px-4">Stream &amp; NVR</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {rows.map((row, idx) => {
                    const code = pickText(row, ["code"], "-");
                    const name = pickText(row, ["name"], "-");
                    const status = String(row.status || "ONLINE").toUpperCase();
                    const cov = String(
                      row.coverage_type || "INDOOR_UNIT"
                    ).toUpperCase();
                    const proto = String(
                      row.stream_protocol || "HLS"
                    ).toUpperCase();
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
                        <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                          <div className="font-medium text-slate-700 dark:text-slate-200">
                            {resolveComplexLabel(row)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {resolveUnitLabel(row)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              COVERAGE_BADGE_MAP[cov] ||
                              "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {cov}
                          </span>
                          {row.zone_label && (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {row.zone_label}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          <div>{proto}</div>
                          {row.nvr_channel && (
                            <div className="text-[10px] text-slate-400">
                              NVR: {row.nvr_channel}
                            </div>
                          )}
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
                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openDetailModal(row);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 cursor-pointer"
                          >
                            <Icon icon="solar:play-circle-linear" width="14" height="14" />
                            Live Stream
                          </button>
                          {hasRowActions && canEdit && (
                            <button
                              type="button"
                              onClick={(e) => openEditModal(row, e)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 cursor-pointer"
                            >
                              <Icon icon="solar:pen-linear" width="14" height="14" />
                              Edit
                            </button>
                          )}
                          {hasRowActions && canDelete && (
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
              className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">
                  {editingId ? "Edit Kamera CCTV" : "Tambah Kamera CCTV"}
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
                  <AsyncSearchableSelect
                    label="Kompleks Gudang Induk"
                    required
                    placeholder="Pilih Kompleks Gudang..."
                    searchPlaceholder="Ketik kode atau nama kompleks..."
                    emptyText="Kompleks Gudang tidak ditemukan."
                    value={form.complex_id}
                    selectedLabel={form.complex_name}
                    fetchOptions={fetchComplexes}
                    onSelectOption={(opt) =>
                      setForm((prev) => ({
                        ...prev,
                        complex_id: opt ? String(opt.id) : "",
                        complex_name: opt ? opt.name || opt.code || "" : "",
                        warehouse_unit_id: "",
                        warehouse_unit_name: ""
                      }))
                    }
                    getOptionLabel={(opt) => opt.name}
                    getOptionSubLabel={(opt) => opt.code}
                  />

                  <AsyncSearchableSelect
                    label="Unit Gudang (Opsional)"
                    placeholder="Pilih Unit Gudang..."
                    searchPlaceholder="Ketik kode atau nama unit..."
                    emptyText="Unit Gudang tidak ditemukan di kompleks ini."
                    value={form.warehouse_unit_id}
                    selectedLabel={form.warehouse_unit_name}
                    disabled={!form.complex_id}
                    fetchOptions={fetchUnitsForForm}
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
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Kode Kamera *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value })}
                      placeholder="Contoh: CAM-U01-01"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 uppercase font-mono"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium mb-1">
                      Nama Titik Pantau Kamera *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Contoh: Kamera Depan Stapel A-01"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Area Pantauan *
                    </label>
                    <div className="relative flex items-center">
                      <select
                        value={form.coverage_type}
                        onChange={(e) =>
                          setForm({ ...form, coverage_type: e.target.value })
                        }
                        className="w-full appearance-none pl-3 pr-9 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                      >
                        {COVERAGE_OPTIONS.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.value}
                          </option>
                        ))}
                      </select>
                      <Icon
                        icon="solar:alt-arrow-down-linear"
                        width="15"
                        height="15"
                        className="pointer-events-none absolute right-3 text-slate-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Label Titik / Zona
                    </label>
                    <input
                      type="text"
                      value={form.zone_label}
                      onChange={(e) =>
                        setForm({ ...form, zone_label: e.target.value })
                      }
                      placeholder="Contoh: Blok A / Pintu 1"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Status Konektivitas
                    </label>
                    <div className="relative flex items-center">
                      <select
                        value={form.status}
                        onChange={(e) =>
                          setForm({ ...form, status: e.target.value })
                        }
                        className="w-full appearance-none pl-3 pr-9 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <Icon
                        icon="solar:alt-arrow-down-linear"
                        width="15"
                        height="15"
                        className="pointer-events-none absolute right-3 text-slate-400"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 space-y-3">
                  <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    Konfigurasi Stream &amp; NVR
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Protokol Stream *
                      </label>
                      <div className="relative flex items-center">
                        <select
                          value={form.stream_protocol}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              stream_protocol: e.target.value
                            })
                          }
                          className="w-full appearance-none pl-3 pr-9 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                        >
                          {PROTOCOL_OPTIONS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                        <Icon
                          icon="solar:alt-arrow-down-linear"
                          width="15"
                          height="15"
                          className="pointer-events-none absolute right-3 text-slate-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Channel NVR
                      </label>
                      <input
                        type="text"
                        value={form.nvr_channel}
                        onChange={(e) =>
                          setForm({ ...form, nvr_channel: e.target.value })
                        }
                        placeholder="Contoh: CH-01"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 uppercase font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Stream URL
                    </label>
                    <input
                      type="text"
                      value={form.stream_url}
                      onChange={(e) =>
                        setForm({ ...form, stream_url: e.target.value })
                      }
                      placeholder="Contoh: https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Snapshot URL (Opsional)
                    </label>
                    <input
                      type="text"
                      value={form.snapshot_url}
                      onChange={(e) =>
                        setForm({ ...form, snapshot_url: e.target.value })
                      }
                      placeholder="Contoh: https://.../snapshot.jpg"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Latitude (-90 s/d 90)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="-90"
                      max="90"
                      value={form.latitude}
                      onChange={(e) =>
                        setForm({ ...form, latitude: e.target.value })
                      }
                      placeholder="Contoh: -6.9765"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Longitude (-180 s/d 180)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="-180"
                      max="180"
                      value={form.longitude}
                      onChange={(e) =>
                        setForm({ ...form, longitude: e.target.value })
                      }
                      placeholder="Contoh: 108.4832"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 font-mono"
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
                    Hapus Kamera CCTV?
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

        {/* Modal Detail Kamera CCTV */}
        {detailRow && (
          <div
            onClick={() => setDetailRow(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl p-6 shadow-xl space-y-5 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {pickText(detailRow, ["code"], "KAMERA CCTV")}
                    </span>
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        STATUS_BADGE_MAP[
                          String(detailRow.status || "ONLINE").toUpperCase()
                        ] || "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {String(detailRow.status || "ONLINE").toUpperCase()}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold mt-0.5">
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

              <div className="p-3.5 rounded-2xl bg-slate-950 text-white border border-slate-800 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono text-slate-400">
                    {String(
                      testOverrideUrl ? "HLS" : detailRow.stream_protocol || "HLS"
                    ).toUpperCase()}{" "}
                    {detailRow.nvr_channel
                      ? `• Channel ${detailRow.nvr_channel}`
                      : ""}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setTestOverrideUrl((prev) =>
                            prev ? "" : DEMO_HLS_URL
                          );
                          setReloadKey((k) => k + 1);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-semibold cursor-pointer"
                      >
                        {testOverrideUrl ? "Pakai URL Asli" : "Tes HLS Demo"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setReloadKey((k) => k + 1)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-medium cursor-pointer"
                    >
                      <Icon icon="solar:refresh-linear" width="12" height="12" />
                      Muat Ulang
                    </button>
                  </div>
                </div>

                <CameraStreamPlayer
                  protocol={testOverrideUrl ? "HLS" : detailRow.stream_protocol}
                  streamUrl={displayedStreamUrl}
                  snapshotUrl={detailRow.snapshot_url}
                  reloadKey={reloadKey}
                />

                {displayedStreamUrl && (
                  <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                    <span className="font-mono text-slate-400 truncate">
                      {displayedStreamUrl}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(displayedStreamUrl, "Stream URL")
                      }
                      className="shrink-0 px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer"
                    >
                      Salin URL
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-t border-slate-100 dark:border-slate-800 pt-3.5">
                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Kompleks Gudang</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {resolveComplexLabel(detailRow)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Unit Gudang</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {resolveUnitLabel(detailRow)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Area Pantauan</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {String(
                      detailRow.coverage_type || "INDOOR_UNIT"
                    ).toUpperCase()}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Label Titik / Zona</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {pickText(detailRow, ["zone_label"], "-")}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Koordinat Lokasi</div>
                  <div className="font-mono text-[11px] text-slate-700 dark:text-slate-200 mt-0.5">
                    {detailRow.latitude !== null &&
                    detailRow.latitude !== undefined &&
                    detailRow.longitude !== null &&
                    detailRow.longitude !== undefined
                      ? `${detailRow.latitude}, ${detailRow.longitude}`
                      : "-"}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Terakhir Terlihat</div>
                  <div className="font-medium text-slate-700 dark:text-slate-200 mt-0.5">
                    {formatDateTime(detailRow.last_seen_at)}
                  </div>
                </div>

                <div className="sm:col-span-2 flex justify-between items-center text-[11px] text-slate-400 px-1">
                  <span>Diperbarui</span>
                  <span>
                    {formatDateTime(
                      detailRow.updated_at || detailRow.created_at
                    )}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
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
                    Edit Kamera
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
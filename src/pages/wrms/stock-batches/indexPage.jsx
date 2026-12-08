/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect, useCallback, useMemo, useRef, useContext } from "react";
import { Icon } from "@iconify/react";
import DashboardLayout from "../../../components/layout/DashboardLayout";
import api from "../../../services/api";
import { AuthContext } from "../../../context/AuthContext";

const ENDPOINT = "/stock-batches";

const formatDateOnly = (val) => {
  if (!val) return "-";
  const str = String(val).slice(0, 10);
  const d = new Date(`${str}T00:00:00`);
  if (Number.isNaN(d.getTime())) return str;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};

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
  return `${num.toLocaleString("id-ID", { maximumFractionDigits: 2 })}${suffix}`;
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
  if (Array.isArray(p.items)) return p.items;
  if (Array.isArray(p)) return p;
  return [];
};

const STATUS_OPTIONS = ["AVAILABLE", "RESERVED", "DEPLETED", "LOCKED"];
const QUALITY_STATUS_OPTIONS = ["PASSED", "HOLD", "REJECTED"];

const STATUS_BADGE_MAP = {
  AVAILABLE:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  RESERVED:
    "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  DEPLETED:
    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  LOCKED:
    "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300"
};

const QUALITY_BADGE_MAP = {
  PASSED:
    "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
  HOLD:
    "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  REJECTED:
    "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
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
              <div className="px-3 py-2.5 text-xs text-slate-400">
                {emptyText}
              </div>
            ) : (
              options.map((opt) => {
                const mainText = getOptionLabel ? getOptionLabel(opt) : opt.name;
                const subText = getOptionSubLabel
                  ? getOptionSubLabel(opt)
                  : opt.code;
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

export default function StockBatchIndexPage() {
  const { permissions } = useContext(AuthContext);
  const isQc = Boolean(permissions?.isQc);
  const isWeighClerk = Boolean(permissions?.isWeighClerk);
  const isSecurity = Boolean(permissions?.isSecurity);

  const initialStapelFilter = useMemo(() => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams(window.location.search);
    return params.get("stapel_id") || "";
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
  const [qualityFilter, setQualityFilter] = useState("ALL");
  const [allocationMethod, setAllocationMethod] = useState("FEFO");
  const [availableOnly, setAvailableOnly] = useState(false);

  const [stapelFilterId, setStapelFilterId] = useState(initialStapelFilter);
  const [stapelFilterLabel, setStapelFilterLabel] = useState("");
  const [commodityFilterId, setCommodityFilterId] = useState("");
  const [commodityFilterName, setCommodityFilterName] = useState("");

  // Modal Detail State
  const [detailRow, setDetailRow] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!initialStapelFilter) return;
    api
      .get(`/stapels/${initialStapelFilter}`)
      .then((res) => {
        const d = res.data?.data || res.data || {};
        if (d.code || d.name) {
          setStapelFilterLabel(d.name ? `${d.code} - ${d.name}` : d.code);
        }
      })
      .catch(() => {});
  }, [initialStapelFilter]);

  const fetchBatches = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = { page, limit };
      if (searchQuery) params.search = searchQuery;
      if (stapelFilterId) params.stapel_id = stapelFilterId;
      if (commodityFilterId) params.commodity_id = commodityFilterId;

      if (availableOnly) {
        params.available_only = "true";
      } else {
        if (statusFilter !== "ALL") params.status = statusFilter;
        if (qualityFilter !== "ALL") params.quality_status = qualityFilter;
      }

      if (allocationMethod) {
        params.allocation_method = allocationMethod;
      }

      const res = await api.get(ENDPOINT, { params });
      const payload = res.data || {};
      const list = extractList(payload);

      const total = Number(payload.totalData ?? payload.total ?? list.length);
      const pages = Number(
        payload.totalPages ?? (Math.ceil(total / limit) || 1)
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
          "Gagal memuat data Batch Stok dari server."
      );
    } finally {
      setLoading(false);
    }
  }, [
    page,
    limit,
    searchQuery,
    stapelFilterId,
    commodityFilterId,
    availableOnly,
    statusFilter,
    qualityFilter,
    allocationMethod
  ]);

  useEffect(() => {
    fetchBatches();
  }, [fetchBatches]);

  const openDetailModal = async (row) => {
    setDetailRow(row);
    setLoadingDetail(true);
    try {
      const res = await api.get(`${ENDPOINT}/${row.id}`);
      const detailData = res.data?.data || res.data || {};
      setDetailRow((prev) => (prev ? { ...prev, ...detailData } : detailData));
    } catch {
      // Tetap tampilkan data baris awal jika fetch detail gagal
    } finally {
      setLoadingDetail(false);
    }
  };

  // Fetchers untuk AsyncSearchableSelect
  const fetchStapels = useCallback(async (q) => {
    const params = { page: 1, limit: 100 };
    if (q) params.search = q;
    const res = await api.get("/stapels", { params });
    return extractList(res?.data);
  }, []);

  const fetchCommodities = useCallback(async (q) => {
    const params = { page: 1, limit: 100 };
    if (q) params.search = q;
    const res = await api.get("/commodities", { params });
    return extractList(res?.data);
  }, []);

  const resolveStapelLabel = (row) =>
    pickText(row, ["stapel.code", "stapel.name"], "-");

  const resolveZoneUnitLabel = (row) => {
    const zoneName = pickText(row, ["stapel.zone.name", "stapel.zone.code"], "");
    const unitName = pickText(
      row,
      ["stapel.zone.warehouseUnit.name", "stapel.zone.warehouseUnit.code"],
      ""
    );
    if (zoneName && unitName) return `${zoneName} • ${unitName}`;
    return zoneName || unitName || "-";
  };

  const resolveCommodityLabel = (row) =>
    pickText(row, ["commodity.name", "commodity.code"], "-");

  const resolvePackagingLabel = (row) =>
    pickText(row, ["packagingType.name", "packagingType.code"], "-");

  const resolveCounterpartyLabel = (row) =>
    pickText(row, ["counterparty.name", "counterparty.code"], "-");

  const pageSummary = useMemo(() => {
    let totalKg = 0;
    let totalBags = 0;
    let availableCount = 0;
    let holdOrRejectedCount = 0;

    for (const r of rows) {
      totalKg += Number(r.qty_kg || 0);
      totalBags += Number(r.qty_bags || 0);
      const st = String(r.status || "").toUpperCase();
      const qs = String(r.quality_status || "").toUpperCase();
      if (st === "AVAILABLE") {
        availableCount += 1;
      }
      if (qs === "HOLD" || qs === "REJECTED") {
        holdOrRejectedCount += 1;
      }
    }

    return { totalKg, totalBags, availableCount, holdOrRejectedCount };
  }, [rows]);

  const startIndex = totalItems === 0 ? 0 : (page - 1) * limit + 1;
  const endIndex = Math.min(page * limit, totalItems);

  const pageTitleSuffix = isQc
    ? " — Pemantauan Mutu Batch"
    : isWeighClerk
    ? " — Cek Stok & Timbang Batch"
    : isSecurity
    ? " — Monitoring Batch Gudang"
    : "";

  const pageDescription = isQc
    ? "Pantau status mutu (PASSED/HOLD/REJECTED), tanggal masuk & kadaluarsa (FEFO/FIFO), serta kondisi batch per stapel."
    : isWeighClerk
    ? "Pantau sisa berat (kg) & karung per batch serta kesiapan alokasi keluar (FEFO/FIFO) untuk proses penimbangan."
    : isSecurity
    ? "Pantau lokasi stapel, komoditas, dan status batch stok yang tersimpan di area gudang."
    : "Pantau stok per batch/lot komoditas yang terbentuk dan bergerak dari transaksi pemasukan (Inbound) serta pengeluaran (Outbound).";

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white">
              Batch Stok{pageTitleSuffix}
            </h1>
            <p className="text-xs md:text-sm text-slate-500 mt-0.5">
              {pageDescription}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchBatches}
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
            <div className="text-xs text-slate-500">Total Batch Stok</div>
            <div className="text-2xl font-bold mt-1">
              {totalItems.toLocaleString("id-ID")}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {isQc
                ? `${pageSummary.holdOrRejectedCount.toLocaleString("id-ID")} batch HOLD/REJECTED di halaman ini`
                : `${pageSummary.availableCount.toLocaleString("id-ID")} batch AVAILABLE di halaman ini`}
            </div>
          </div>

          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">
              Total Stok Aktif (Halaman Ini)
            </div>
            <div className="text-2xl font-bold text-emerald-600 mt-1 font-mono">
              {pageSummary.totalKg.toLocaleString("id-ID")} kg
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {pageSummary.totalBags.toLocaleString("id-ID")} kemasan
            </div>
          </div>

          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">Metode Urutan</div>
            <div className="text-2xl font-bold text-indigo-600 mt-1">
              {allocationMethod}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Hal {page} dari {totalPages}
            </div>
          </div>
        </div>

        {/* Kontainer Tabel Utama */}
        <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Filter Status Batch */}
              <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-50 dark:bg-slate-900 text-xs">
                {[
                  { key: "ALL", label: "Semua" },
                  ...STATUS_OPTIONS.map((st) => ({ key: st, label: st }))
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    disabled={availableOnly && tab.key !== "ALL"}
                    onClick={() => {
                      setStatusFilter(tab.key);
                      setPage(1);
                    }}
                    className={`px-2.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer disabled:opacity-40 ${
                      statusFilter === tab.key && !availableOnly
                        ? "bg-white dark:bg-card text-indigo-600 dark:text-indigo-400 shadow-2xs font-semibold"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Filter Quality Status */}
              <div className="relative inline-flex items-center text-xs">
                <select
                  disabled={availableOnly}
                  value={qualityFilter}
                  onChange={(e) => {
                    setQualityFilter(e.target.value);
                    setPage(1);
                  }}
                  className="appearance-none pl-3 pr-8 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-medium focus:outline-none disabled:opacity-50"
                >
                  <option value="ALL">Semua Mutu</option>
                  {QUALITY_STATUS_OPTIONS.map((q) => (
                    <option key={q} value={q}>
                      Mutu: {q}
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

              {/* Urutan FIFO / FEFO */}
              <div className="relative inline-flex items-center text-xs">
                <select
                  value={allocationMethod}
                  onChange={(e) => {
                    setAllocationMethod(e.target.value);
                    setPage(1);
                  }}
                  className="appearance-none pl-3 pr-8 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-medium focus:outline-none"
                >
                  <option value="FEFO">Urut: FEFO (Exp. Terdekat)</option>
                  <option value="FIFO">Urut: FIFO (Masuk Terawal)</option>
                </select>
                <Icon
                  icon="solar:alt-arrow-down-linear"
                  width="14"
                  height="14"
                  className="pointer-events-none absolute right-2.5 text-slate-400"
                />
              </div>

              {/* Toggle Siap Keluar (available_only) */}
              {!isSecurity && (
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
                  <input
                    type="checkbox"
                    checked={availableOnly}
                    onChange={(e) => {
                      setAvailableOnly(e.target.checked);
                      setPage(1);
                    }}
                    className="w-3.5 h-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Siap Keluar</span>
                </label>
              )}

              <div className="w-44">
                <AsyncSearchableSelect
                  placeholder="Filter Stapel..."
                  searchPlaceholder="Cari stapel..."
                  emptyText="Stapel tidak ditemukan."
                  value={stapelFilterId}
                  selectedLabel={stapelFilterLabel}
                  fetchOptions={fetchStapels}
                  onSelectOption={(opt) => {
                    setStapelFilterId(opt ? String(opt.id) : "");
                    setStapelFilterLabel(
                      opt ? (opt.name ? `${opt.code} - ${opt.name}` : opt.code) : ""
                    );
                    setPage(1);
                  }}
                  getOptionLabel={(opt) =>
                    opt.name ? `${opt.code} - ${opt.name}` : opt.code
                  }
                  getOptionSubLabel={(opt) => opt.status}
                />
              </div>

              <div className="w-44">
                <AsyncSearchableSelect
                  placeholder="Filter Komoditi..."
                  searchPlaceholder="Cari komoditi..."
                  emptyText="Komoditi tidak ditemukan."
                  value={commodityFilterId}
                  selectedLabel={commodityFilterName}
                  fetchOptions={fetchCommodities}
                  onSelectOption={(opt) => {
                    setCommodityFilterId(opt ? String(opt.id) : "");
                    setCommodityFilterName(opt ? opt.name || opt.code || "" : "");
                    setPage(1);
                  }}
                  getOptionLabel={(opt) => opt.name}
                  getOptionSubLabel={(opt) => opt.code}
                />
              </div>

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
                    {[10, 20, 50, 100, 200].map((size) => (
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
                placeholder="Cari kode batch..."
                className="w-full px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Memuat data Batch Stok...
            </div>
          ) : rows.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Belum ada data Batch Stok yang tercatat dari transaksi gudang.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] uppercase text-slate-500">
                    <th className="py-3 px-4 w-12">#</th>
                    <th className="py-3 px-4">Kode Batch</th>
                    <th className="py-3 px-4">Stapel &amp; Lokasi</th>
                    <th className="py-3 px-4">Komoditi &amp; Kemasan</th>
                    <th className="py-3 px-4">Tgl Masuk / Exp</th>
                    <th className="py-3 px-4">Sisa Stok</th>
                    <th className="py-3 px-4">Mutu &amp; Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {rows.map((row, idx) => {
                    const batchCode = pickText(row, ["batch_code"], "-");
                    const status = String(
                      row.status || "AVAILABLE"
                    ).toUpperCase();
                    const qualityStatus = String(
                      row.quality_status || "PASSED"
                    ).toUpperCase();
                    const rowNumber = (page - 1) * limit + idx + 1;

                    return (
                      <tr
                        key={row.id || batchCode || rowNumber}
                        onClick={() => openDetailModal(row)}
                        className="hover:bg-indigo-50/40 dark:hover:bg-slate-900/40 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 text-xs text-slate-400">
                          {rowNumber}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                            {batchCode}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {resolveCounterpartyLabel(row)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                          <div className="font-medium text-slate-800 dark:text-slate-100">
                            {resolveStapelLabel(row)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {resolveZoneUnitLabel(row)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          <div className="font-semibold text-slate-800 dark:text-slate-100">
                            {resolveCommodityLabel(row)}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {resolvePackagingLabel(row)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          <div>Masuk: {formatDateOnly(row.received_date)}</div>
                          <div className="text-[10px] text-slate-400">
                            Exp: {formatDateOnly(row.expired_date)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap">
                          <div>{formatNumber(row.qty_kg ?? 0, " kg")}</div>
                          <div className="text-[10px] text-slate-400">
                            {formatNumber(row.qty_bags ?? 0, " karung")}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex flex-col gap-1">
                            <span
                              className={`inline-block w-fit px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                                STATUS_BADGE_MAP[status] ||
                                "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {status}
                            </span>
                            <span
                              className={`inline-block w-fit px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                                QUALITY_BADGE_MAP[qualityStatus] ||
                                "bg-sky-100 text-sky-700"
                              }`}
                            >
                              {qualityStatus}
                            </span>
                          </div>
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

        {/* Modal Detail Batch Stok */}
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
                      {pickText(detailRow, ["batch_code"], "BATCH")}
                    </span>
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        STATUS_BADGE_MAP[
                          String(detailRow.status || "AVAILABLE").toUpperCase()
                        ] || "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {String(detailRow.status || "AVAILABLE").toUpperCase()}
                    </span>
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        QUALITY_BADGE_MAP[
                          String(
                            detailRow.quality_status || "PASSED"
                          ).toUpperCase()
                        ] || "bg-sky-100 text-sky-700"
                      }`}
                    >
                      {String(detailRow.quality_status || "PASSED").toUpperCase()}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold mt-0.5">
                    {resolveCommodityLabel(detailRow)}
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

              {loadingDetail ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  Memuat detail batch stok...
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-t border-slate-100 dark:border-slate-800 pt-3.5">
                  <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                    <div className="text-[11px] text-slate-400">Stapel</div>
                    <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                      {resolveStapelLabel(detailRow)}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                    <div className="text-[11px] text-slate-400">
                      Zona &amp; Unit Gudang
                    </div>
                    <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                      {resolveZoneUnitLabel(detailRow)}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                    <div className="text-[11px] text-slate-400">
                      Jenis Kemasan
                    </div>
                    <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                      {resolvePackagingLabel(detailRow)}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                    <div className="text-[11px] text-slate-400">
                      Rekanan Pemasok
                    </div>
                    <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                      {resolveCounterpartyLabel(detailRow)}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                    <div className="text-[11px] text-slate-400">
                      Tanggal Masuk &amp; Kadaluarsa
                    </div>
                    <div className="font-mono font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                      {formatDateOnly(detailRow.received_date)} →{" "}
                      {formatDateOnly(detailRow.expired_date)}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                    <div className="text-[11px] text-slate-400">
                      Sisa Kuantitas
                    </div>
                    <div className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {formatNumber(detailRow.qty_kg ?? 0, " kg")} •{" "}
                      {formatNumber(detailRow.qty_bags ?? 0, " karung")}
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
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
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
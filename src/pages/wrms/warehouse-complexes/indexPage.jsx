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

const ENDPOINT = "/warehouse-complexes";

const formatDate = (val) => {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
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

const getUnitCapacityKg = (unit) => {
  const raw =
    unit?.max_capacity_kg ??
    unit?.capacity_kg ??
    unit?.default_max_capacity_kg ??
    unit?.unitType?.default_max_capacity_kg;
  if (raw === undefined || raw === null || raw === "") return null;
  const num = Number(raw);
  return Number.isNaN(num) ? null : num;
};

const STATUS_BADGE_MAP = {
  ACTIVE:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  FULL:
    "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
  MAINTENANCE:
    "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  INACTIVE:
    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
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
          className="w-full text-left px-3 py-2 pr-14 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 truncate cursor-pointer disabled:cursor-not-allowed"
        >
          {selectedLabel ? (
            <span className="text-slate-800 dark:text-slate-100 font-medium">
              {selectedLabel}
            </span>
          ) : (
            <span className="text-slate-400">
              {disabled ? "Terkunci / pilih induk dahulu..." : placeholder}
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
          className="absolute right-3 text-slate-400 hover:text-slate-600 cursor-pointer disabled:cursor-not-allowed"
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
  code: "",
  name: "",
  bulog_branch_id: "",
  bulog_branch_name: "",
  contract_number: "",
  contract_start_at: "",
  contract_end_at: "",
  regency_id: "",
  regency_name: "",
  district_id: "",
  district_name: "",
  village_id: "",
  village_name: "",
  street_address: "",
  head_user_id: "",
  head_user_name: "",
  status: "ACTIVE"
};

export default function WarehouseComplexIndexPage() {
  const { permissions } = useContext(AuthContext);
  const { canCreate, canEdit, canDelete } =
    permissions.getModuleAccess("warehouse_complexes");
  const hasRowActions = canEdit || canDelete;
  const isComplexHead = Boolean(permissions?.isComplexHead);
  const basePath = ROLE_BASE_PATHS[permissions.role] || "/super-admin";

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

  // Modal Detail + Child Units State
  const [detailRow, setDetailRow] = useState(null);
  const [detailUnits, setDetailUnits] = useState([]);
  const [loadingUnits, setLoadingUnits] = useState(false);
  const [selectedUnitDetail, setSelectedUnitDetail] = useState(null);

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

  const fetchComplexes = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = { page, limit };
      if (searchQuery) params.search = searchQuery;
      if (statusFilter !== "ALL") params.status = statusFilter;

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
          "Gagal memuat data Kompleks Gudang dari server."
      );
    } finally {
      setLoading(false);
    }
  }, [page, limit, searchQuery, statusFilter]);

  useEffect(() => {
    fetchComplexes();
  }, [fetchComplexes]);

  // Buka detail kompleks + muat detail kompleks & daftar unit gudang di bawahnya
  const openDetailModal = async (row) => {
    setDetailRow(row);
    setSelectedUnitDetail(null);
    setDetailUnits([]);
    setLoadingUnits(true);

    try {
      const [detailRes, unitsRes] = await Promise.allSettled([
        api.get(`${ENDPOINT}/${row.id}`),
        api.get("/warehouse-units", {
          params: { complex_id: row.id, page: 1, limit: 100 }
        })
      ]);

      if (detailRes.status === "fulfilled") {
        const detailData =
          detailRes.value.data?.data || detailRes.value.data || {};
        setDetailRow((prev) =>
          prev ? { ...prev, ...detailData } : detailData
        );
      }

      if (unitsRes.status === "fulfilled") {
        setDetailUnits(extractList(unitsRes.value.data));
      } else {
        setDetailUnits([]);
      }
    } finally {
      setLoadingUnits(false);
    }
  };

  // Fetchers untuk AsyncSearchableSelect
  const fetchBranches = useCallback(async (q) => {
    const params = { page: 1, limit: 100 };
    if (q) params.search = q;
    const res = await api.get("/bulog-branches", { params });
    return extractList(res?.data);
  }, []);

  const fetchHeadUsers = useCallback(async (q) => {
    const params = { page: 1, limit: 100 };
    if (q) params.search = q;
    const res = await api.get("/users", { params });
    return extractList(res?.data);
  }, []);

  const fetchRegencies = useCallback(async (q) => {
    const params = { level: "REGENCY", page: 1, limit: 100 };
    if (q) params.search = q;
    const res = await api.get("/regions", { params });
    return extractList(res?.data);
  }, []);

  const fetchDistrictsByRegency = useCallback(
    async (q) => {
      if (!form.regency_id) return [];
      const params = {
        level: "DISTRICT",
        parent_id: form.regency_id,
        page: 1,
        limit: 100
      };
      if (q) params.search = q;
      const res = await api.get("/regions", { params });
      return extractList(res?.data);
    },
    [form.regency_id]
  );

  const fetchVillagesByDistrict = useCallback(
    async (q) => {
      if (!form.district_id) return [];
      const params = {
        level: "VILLAGE",
        parent_id: form.district_id,
        page: 1,
        limit: 100
      };
      if (q) params.search = q;
      const res = await api.get("/regions", { params });
      return extractList(res?.data);
    },
    [form.district_id]
  );

  const resolveBranchLabel = (row) =>
    pickText(
      row,
      ["bulogBranch.name", "bulogBranch.code", "bulog_branch.name"],
      "-"
    );

  const resolveRegionLabel = (row) =>
    pickText(row, ["region.name", "region.code"], "-");

  const resolveHeadLabel = (row) =>
    pickText(
      row,
      [
        "headUser.name",
        "headUser.username",
        "headUser.email",
        "head_user.name"
      ],
      "-"
    );

  // Ringkasan agregat untuk unit gudang di dalam modal detail
  const detailUnitsSummary = useMemo(() => {
    const totalUnits = detailUnits.length;
    let activeUnits = 0;
    let totalCapacityKg = 0;
    let totalStockKg = 0;

    for (const u of detailUnits) {
      const st = String(u.status || "ACTIVE").toUpperCase();
      if (st === "ACTIVE") activeUnits += 1;
      const cap = getUnitCapacityKg(u);
      if (cap !== null) totalCapacityKg += cap;
      if (u.current_stock_kg !== undefined && u.current_stock_kg !== null) {
        const stk = Number(u.current_stock_kg);
        if (!Number.isNaN(stk)) totalStockKg += stk;
      }
    }

    return {
      totalUnits,
      activeUnits,
      totalCapacityKg,
      totalStockKg,
      totalCapacityTon: totalCapacityKg / 1000
    };
  }, [detailUnits]);

  const activeInPage = useMemo(
    () =>
      rows.filter(
        (r) => String(r.status || "ACTIVE").toUpperCase() === "ACTIVE"
      ).length,
    [rows]
  );

  const openAddModal = () => {
    if (!canCreate) return;
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFeedback({ type: "", message: "" });
    setFormOpen(true);
  };

  const openEditModal = async (row, e) => {
    e?.stopPropagation();
    if (!canEdit) return;
    setEditingId(row.id);
    setFeedback({ type: "", message: "" });

    const existingRegId = pickText(row, ["region_id", "region.id"], "");
    let regencyId = "";
    let regencyName = "";
    let districtId = "";
    let districtName = "";
    let villageId = "";
    let villageName = "";

    if (existingRegId) {
      try {
        const res = await api.get(`/regions/${existingRegId}`);
        const regObj = res.data?.data || res.data || {};
        const lvl = String(regObj.level || "").toUpperCase();

        if (lvl === "VILLAGE") {
          villageId = String(regObj.id);
          villageName = regObj.name || "";
          if (regObj.parent) {
            districtId = String(regObj.parent.id || regObj.parent_id || "");
            districtName = regObj.parent.name || "";
            if (districtId) {
              const dRes = await api.get(`/regions/${districtId}`);
              const dObj = dRes.data?.data || dRes.data || {};
              if (dObj.parent) {
                regencyId = String(dObj.parent.id || dObj.parent_id || "");
                regencyName = dObj.parent.name || "";
              }
            }
          }
        } else if (lvl === "DISTRICT") {
          districtId = String(regObj.id);
          districtName = regObj.name || "";
          if (regObj.parent) {
            regencyId = String(regObj.parent.id || regObj.parent_id || "");
            regencyName = regObj.parent.name || "";
          }
        } else if (lvl === "REGENCY") {
          regencyId = String(regObj.id);
          regencyName = regObj.name || "";
        }
      } catch {
        regencyId = String(existingRegId);
        regencyName = pickText(row, ["region.name"], "");
      }
    }

    setForm({
      code: pickText(row, ["code"], ""),
      name: pickText(row, ["name"], ""),
      bulog_branch_id: pickText(
        row,
        ["bulog_branch_id", "bulogBranch.id", "bulog_branch.id"],
        ""
      ),
      bulog_branch_name:
        resolveBranchLabel(row) === "-" ? "" : resolveBranchLabel(row),
      contract_number: pickText(row, ["contract_number"], ""),
      contract_start_at: row.contract_start_at
        ? String(row.contract_start_at).slice(0, 10)
        : "",
      contract_end_at: row.contract_end_at
        ? String(row.contract_end_at).slice(0, 10)
        : "",
      regency_id: regencyId,
      regency_name: regencyName,
      district_id: districtId,
      district_name: districtName,
      village_id: villageId,
      village_name: villageName,
      street_address: pickText(row, ["street_address"], ""),
      head_user_id: pickText(
        row,
        ["head_user_id", "headUser.id", "head_user.id"],
        ""
      ),
      head_user_name:
        resolveHeadLabel(row) === "-" ? "" : resolveHeadLabel(row),
      status: String(row.status || "ACTIVE").toUpperCase()
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingId ? !canEdit : !canCreate) return;
    setFeedback({ type: "", message: "" });

    const finalRegionId =
      form.village_id || form.district_id || form.regency_id || "";

    if (!form.bulog_branch_id) {
      setFeedback({
        type: "error",
        message: "Kancab BULOG wajib dipilih."
      });
      return;
    }
    if (!finalRegionId) {
      setFeedback({
        type: "error",
        message: "Wilayah (Kab/Kota, Kecamatan, atau Desa) wajib dipilih."
      });
      return;
    }

    setSubmitting(true);
    const cleanCode = form.code.trim().toUpperCase();
    const cleanName = form.name.trim();
    const label = cleanName || cleanCode;

    const payload = {
      code: cleanCode,
      name: cleanName,
      bulog_branch_id: form.bulog_branch_id,
      contract_number: form.contract_number.trim() || null,
      contract_start_at: form.contract_start_at || null,
      contract_end_at: form.contract_end_at || null,
      region_id: finalRegionId,
      street_address: form.street_address.trim(),
      head_user_id: form.head_user_id || null,
      status: form.status
    };

    try {
      if (editingId) {
        await api.put(`${ENDPOINT}/${editingId}`, payload);
        setFeedback({
          type: "success",
          message: `Kompleks Gudang "${label}" berhasil diubah.`
        });
      } else {
        await api.post(ENDPOINT, payload);
        setFeedback({
          type: "success",
          message: `Kompleks Gudang "${label}" berhasil ditambahkan.`
        });
      }
      setFormOpen(false);
      await fetchComplexes();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menyimpan data Kompleks Gudang."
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
        message: `Kompleks Gudang "${label}" berhasil dihapus.`
      });
      if (detailRow?.id === deleteTarget.id) {
        setDetailRow(null);
        setSelectedUnitDetail(null);
      }
      setDeleteTarget(null);
      await fetchComplexes();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menghapus data Kompleks Gudang."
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
              Kompleks Gudang
            </h1>
            <p className="text-xs md:text-sm text-slate-500 mt-0.5">
              {canCreate || canEdit
                ? "Kelola kompleks pergudangan per Kancab BULOG, kontrak pengelolaan, wilayah, alamat, dan unit gudang di bawahnya."
                : "Lihat informasi kompleks pergudangan per Kancab BULOG, kontrak pengelolaan, wilayah, dan unit gudang di bawahnya."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchComplexes}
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
                Tambah Kompleks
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
            <div className="text-xs text-slate-500">Total Kompleks Gudang</div>
            <div className="text-2xl font-bold mt-1">
              {totalItems.toLocaleString("id-ID")}
            </div>
          </div>
          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">Aktif (Halaman Ini)</div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">
              {activeInPage}
            </div>
          </div>
          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">Halaman Aktif</div>
            <div className="text-2xl font-bold text-indigo-600 mt-1">
              {page} / {totalPages}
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
                  { key: "ACTIVE", label: "Aktif" },
                  { key: "INACTIVE", label: "Nonaktif" }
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
                placeholder="Cari kode, nama kompleks, no. kontrak..."
                className="w-full px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Memuat data Kompleks Gudang...
            </div>
          ) : rows.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-400">
              {canCreate
                ? 'Belum ada data Kompleks Gudang. Klik "Tambah Kompleks" untuk membuat data baru.'
                : "Belum ada data Kompleks Gudang."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] uppercase text-slate-500">
                    <th className="py-3 px-4 w-12">#</th>
                    <th className="py-3 px-4">Kode</th>
                    <th className="py-3 px-4">Nama Kompleks</th>
                    <th className="py-3 px-4">Kancab BULOG</th>
                    <th className="py-3 px-4">Kepala Kompleks</th>
                    <th className="py-3 px-4">No. Kontrak</th>
                    <th className="py-3 px-4">Wilayah</th>
                    <th className="py-3 px-4">Status</th>
                    {hasRowActions && <th className="py-3 px-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {rows.map((row, idx) => {
                    const code = pickText(row, ["code"], "-");
                    const name = pickText(row, ["name"], "-");
                    const contractNo = pickText(row, ["contract_number"], "-");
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
                          {resolveBranchLabel(row)}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {resolveHeadLabel(row)}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {contractNo}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {resolveRegionLabel(row)}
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
              className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">
                  {editingId
                    ? "Edit Kompleks Gudang"
                    : "Tambah Kompleks Gudang"}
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
                      Kode Kompleks *
                    </label>
                    <input
                      type="text"
                      required
                      disabled={isComplexHead}
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value })}
                      placeholder="Contoh: KMP-BDR-01"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 uppercase font-mono disabled:opacity-60 disabled:cursor-not-allowed"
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
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="INACTIVE">INACTIVE</option>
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
                    Nama Kompleks Gudang *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Contoh: Kompleks Pergudangan Bandorasawetan"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <AsyncSearchableSelect
                    label="Kancab BULOG"
                    required
                    disabled={isComplexHead}
                    placeholder="Pilih Kancab BULOG..."
                    searchPlaceholder="Ketik kode atau nama kancab..."
                    emptyText="Kancab BULOG tidak ditemukan."
                    value={form.bulog_branch_id}
                    selectedLabel={form.bulog_branch_name}
                    fetchOptions={fetchBranches}
                    onSelectOption={(opt) =>
                      setForm((prev) => ({
                        ...prev,
                        bulog_branch_id: opt ? String(opt.id) : "",
                        bulog_branch_name: opt ? opt.name || opt.code || "" : ""
                      }))
                    }
                    getOptionLabel={(opt) => opt.name}
                    getOptionSubLabel={(opt) => opt.code}
                  />

                  <AsyncSearchableSelect
                    label="Kepala Kompleks (Opsional)"
                    disabled={isComplexHead}
                    placeholder="Pilih penanggung jawab..."
                    searchPlaceholder="Ketik nama, username, atau email..."
                    emptyText="User tidak ditemukan."
                    value={form.head_user_id}
                    selectedLabel={form.head_user_name}
                    fetchOptions={fetchHeadUsers}
                    onSelectOption={(opt) =>
                      setForm((prev) => ({
                        ...prev,
                        head_user_id: opt ? String(opt.id) : "",
                        head_user_name: opt
                          ? opt.name || opt.username || opt.email || ""
                          : ""
                      }))
                    }
                    getOptionLabel={(opt) => opt.name || opt.username || opt.email}
                    getOptionSubLabel={(opt) => opt.role || opt.email}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      No. Kontrak
                    </label>
                    <input
                      type="text"
                      value={form.contract_number}
                      onChange={(e) =>
                        setForm({ ...form, contract_number: e.target.value })
                      }
                      placeholder="Contoh: KTR/2026/001"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Mulai Kontrak
                    </label>
                    <input
                      type="date"
                      value={form.contract_start_at}
                      onChange={(e) =>
                        setForm({ ...form, contract_start_at: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Berakhir Kontrak
                    </label>
                    <input
                      type="date"
                      value={form.contract_end_at}
                      onChange={(e) =>
                        setForm({ ...form, contract_end_at: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>
                </div>

                {/* Cascading Async Searchable Wilayah: REGENCY -> DISTRICT -> VILLAGE */}
                <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 space-y-3">
                  <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    Wilayah Lokasi Kompleks * (Klik lalu ketik di kotak cari)
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <AsyncSearchableSelect
                      label="Kabupaten / Kota"
                      placeholder="Pilih kab/kota..."
                      searchPlaceholder="Ketik nama kab/kota..."
                      emptyText="Kabupaten/Kota tidak ditemukan."
                      value={form.regency_id}
                      selectedLabel={form.regency_name}
                      fetchOptions={fetchRegencies}
                      onSelectOption={(opt) =>
                        setForm((prev) => ({
                          ...prev,
                          regency_id: opt ? String(opt.id) : "",
                          regency_name: opt ? opt.name || "" : "",
                          district_id: "",
                          district_name: "",
                          village_id: "",
                          village_name: ""
                        }))
                      }
                      getOptionLabel={(opt) => opt.name}
                      getOptionSubLabel={(opt) => opt.code}
                    />

                    <AsyncSearchableSelect
                      label="Kecamatan"
                      placeholder="Pilih kecamatan..."
                      searchPlaceholder="Ketik nama kecamatan..."
                      emptyText="Kecamatan tidak ditemukan di kab/kota ini."
                      value={form.district_id}
                      selectedLabel={form.district_name}
                      disabled={!form.regency_id}
                      fetchOptions={fetchDistrictsByRegency}
                      onSelectOption={(opt) =>
                        setForm((prev) => ({
                          ...prev,
                          district_id: opt ? String(opt.id) : "",
                          district_name: opt ? opt.name || "" : "",
                          village_id: "",
                          village_name: ""
                        }))
                      }
                      getOptionLabel={(opt) => opt.name}
                      getOptionSubLabel={(opt) => opt.code}
                    />

                    <AsyncSearchableSelect
                      label="Desa / Kelurahan"
                      placeholder="Pilih desa..."
                      searchPlaceholder="Ketik nama desa..."
                      emptyText="Desa/Kelurahan tidak ditemukan di kecamatan ini."
                      value={form.village_id}
                      selectedLabel={form.village_name}
                      disabled={!form.district_id}
                      fetchOptions={fetchVillagesByDistrict}
                      onSelectOption={(opt) =>
                        setForm((prev) => ({
                          ...prev,
                          village_id: opt ? String(opt.id) : "",
                          village_name: opt ? opt.name || "" : ""
                        }))
                      }
                      getOptionLabel={(opt) => opt.name}
                      getOptionSubLabel={(opt) => opt.code}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">
                    Alamat Pusat Kompleks *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={form.street_address}
                    onChange={(e) =>
                      setForm({ ...form, street_address: e.target.value })
                    }
                    placeholder="Alamat jalan lengkap lokasi kompleks pergudangan"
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
                    Hapus Kompleks Gudang?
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

        {/* Modal Detail Kompleks + Mini Summary Kapasitas + Daftar Unit Gudang */}
        {detailRow && (
          <div
            onClick={() => {
              setDetailRow(null);
              setSelectedUnitDetail(null);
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
                      {pickText(detailRow, ["code"], "KOMPLEKS")}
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
                    setSelectedUnitDetail(null);
                  }}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <Icon icon="solar:close-circle-linear" width="22" height="22" />
                </button>
              </div>

              {/* Informasi Utama Kompleks */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-t border-slate-100 dark:border-slate-800 pt-3.5">
                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Kancab BULOG</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {resolveBranchLabel(detailRow)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Kepala Kompleks</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {resolveHeadLabel(detailRow)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">No. Kontrak</div>
                  <div className="font-mono font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {pickText(detailRow, ["contract_number"], "-")}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Periode Kontrak</div>
                  <div className="font-medium text-slate-800 dark:text-slate-100 mt-0.5">
                    {detailRow.contract_start_at || detailRow.contract_end_at
                      ? `${formatDate(detailRow.contract_start_at)} – ${formatDate(
                          detailRow.contract_end_at
                        )}`
                      : "-"}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Wilayah</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {resolveRegionLabel(detailRow)}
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

                <div className="sm:col-span-2 p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400 mb-0.5">Alamat Pusat Kompleks</div>
                  <p className="text-slate-600 dark:text-slate-300">
                    {pickText(detailRow, ["street_address"], "-")}
                  </p>
                </div>
              </div>

              {/* Mini Summary Kapasitas Kompleks (Agregat Unit di Bawahnya) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">Total Unit Gudang</div>
                  <div className="text-base font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                    {loadingUnits
                      ? "..."
                      : `${detailUnitsSummary.totalUnits} Unit`}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">
                    Total Kapasitas Maksimal
                  </div>
                  <div className="text-base font-bold text-indigo-600 dark:text-indigo-400 mt-0.5 font-mono">
                    {loadingUnits
                      ? "..."
                      : detailUnitsSummary.totalCapacityKg > 0
                      ? `${detailUnitsSummary.totalCapacityKg.toLocaleString(
                          "id-ID"
                        )} kg`
                      : "-"}
                  </div>
                  {!loadingUnits && detailUnitsSummary.totalCapacityKg > 0 && (
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      Stok Aktif:{" "}
                      {detailUnitsSummary.totalStockKg.toLocaleString("id-ID")}{" "}
                      kg ({detailUnitsSummary.totalCapacityTon.toLocaleString(
                        "id-ID",
                        { maximumFractionDigits: 2 }
                      )}{" "}
                      Ton)
                    </div>
                  )}
                </div>
                <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">Unit Aktif</div>
                  <div className="text-base font-bold text-emerald-600 mt-0.5">
                    {loadingUnits
                      ? "..."
                      : `${detailUnitsSummary.activeUnits} / ${detailUnitsSummary.totalUnits} Aktif`}
                  </div>
                </div>
              </div>

              {/* Daftar Unit Gudang di Bawah Kompleks Ini */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Unit Gudang di Bawah Kompleks Ini ({detailUnits.length})
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Klik salah satu baris unit untuk melihat detail spesifikasi unit gudang.
                    </p>
                  </div>

                  <a
                    href={`${basePath}/warehouse-units?complex_id=${detailRow.id}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                  >
                    Kelola Unit Gudang
                    <Icon icon="solar:arrow-right-linear" width="14" height="14" />
                  </a>
                </div>

                {loadingUnits ? (
                  <div className="py-6 text-center text-xs text-slate-400">
                    Memuat daftar unit gudang...
                  </div>
                ) : detailUnits.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-400 text-center">
                    Belum ada unit gudang yang terdaftar di kompleks ini.
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden max-h-60 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase text-slate-500">
                        <tr>
                          <th className="py-2.5 px-3">Kode Unit</th>
                          <th className="py-2.5 px-3">Nama Unit Gudang</th>
                          <th className="py-2.5 px-3">Tipe Unit</th>
                          <th className="py-2.5 px-3">Kapasitas</th>
                          <th className="py-2.5 px-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {detailUnits.map((unit) => {
                          const uStatus = String(
                            unit.status || "ACTIVE"
                          ).toUpperCase();
                          const capKg = getUnitCapacityKg(unit);
                          const isSelectedUnit =
                            selectedUnitDetail?.id === unit.id;

                          return (
                            <tr
                              key={unit.id || unit.code}
                              onClick={() =>
                                setSelectedUnitDetail(
                                  isSelectedUnit ? null : unit
                                )
                              }
                              className={`cursor-pointer transition-colors ${
                                isSelectedUnit
                                  ? "bg-indigo-50/80 dark:bg-indigo-950/40"
                                  : "hover:bg-slate-50 dark:hover:bg-slate-900/40"
                              }`}
                            >
                              <td className="py-2.5 px-3 font-mono font-semibold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                                {unit.code || "-"}
                              </td>
                              <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-100">
                                {unit.name || "-"}
                              </td>
                              <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {pickText(unit, ["unitType.name", "unitType.code"], "-")}
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {capKg !== null
                                  ? `${capKg.toLocaleString("id-ID")} kg`
                                  : "-"}
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                    STATUS_BADGE_MAP[uStatus] ||
                                    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                  }`}
                                >
                                  {uStatus}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Panel Sub-Detail Unit Gudang yang Diklik */}
                {selectedUnitDetail && (
                  <div className="p-3.5 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-900/60 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-indigo-900 dark:text-indigo-200">
                        Detail Unit: {selectedUnitDetail.code} —{" "}
                        {selectedUnitDetail.name}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedUnitDetail(null)}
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
                        <span className="text-slate-400 block">Tipe Unit</span>
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          {pickText(
                            selectedUnitDetail,
                            ["unitType.name", "unitType.code"],
                            "-"
                          )}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Stok Aktif</span>
                        <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatNumber(
                            selectedUnitDetail.current_stock_kg ?? 0,
                            " kg"
                          )}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">
                          Kapasitas Maksimal
                        </span>
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                          {formatNumber(
                            getUnitCapacityKg(selectedUnitDetail),
                            " kg"
                          )}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">PIC Unit</span>
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          {pickText(
                            selectedUnitDetail,
                            [
                              "picUser.name",
                              "picUser.username",
                              "picUser.email"
                            ],
                            "-"
                          )}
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
                      setSelectedUnitDetail(null);
                      openEditModal(target, e);
                    }}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-50 text-amber-700 hover:bg-amber-100 cursor-pointer"
                  >
                    Edit Kompleks
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setDetailRow(null);
                    setSelectedUnitDetail(null);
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
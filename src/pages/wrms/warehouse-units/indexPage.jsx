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

const ENDPOINT = "/warehouse-units";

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

const getZoneCapacityKg = (zone) => {
  const raw = zone?.max_capacity_kg ?? zone?.capacity_kg;
  if (raw === undefined || raw === null || raw === "") return null;
  const num = Number(raw);
  return Number.isNaN(num) ? null : num;
};

const STATUS_OPTIONS = ["ACTIVE", "FULL", "MAINTENANCE", "INACTIVE"];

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
  code: "",
  name: "",
  complex_id: "",
  complex_name: "",
  unit_type_id: "",
  unit_type_name: "",
  bulog_branch_id: "",
  bulog_branch_name: "",
  regency_id: "",
  regency_name: "",
  district_id: "",
  district_name: "",
  village_id: "",
  village_name: "",
  street_address: "",
  postal_code: "",
  max_capacity_kg: "",
  current_stock_kg: "0",
  pic_user_id: "",
  pic_user_name: "",
  latitude: "",
  longitude: "",
  geofence_radius_m: "100",
  status: "ACTIVE"
};

export default function WarehouseUnitIndexPage() {
  const { permissions } = useContext(AuthContext);
  const { canCreate, canEdit, canDelete } =
    permissions.getModuleAccess("warehouse_units");
  const hasRowActions = canEdit || canDelete;
  const isUnitHead = Boolean(permissions?.isUnitHead);
  const basePath = ROLE_BASE_PATHS[permissions.role] || "/super-admin";

  const initialComplexFilter = useMemo(() => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams(window.location.search);
    return (
      params.get("complex_id") || params.get("warehouse_complex_id") || ""
    );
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
  const [complexFilterId, setComplexFilterId] = useState(initialComplexFilter);
  const [complexFilterName, setComplexFilterName] = useState("");

  // Modal Detail + Child Zones State
  const [detailRow, setDetailRow] = useState(null);
  const [detailZones, setDetailZones] = useState([]);
  const [loadingZones, setLoadingZones] = useState(false);
  const [selectedZoneDetail, setSelectedZoneDetail] = useState(null);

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
    if (!initialComplexFilter) return;
    api
      .get(`/warehouse-complexes/${initialComplexFilter}`)
      .then((res) => {
        const d = res.data?.data || res.data || {};
        if (d.name) setComplexFilterName(d.name);
      })
      .catch(() => {});
  }, [initialComplexFilter]);

  const fetchUnits = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = { page, limit };
      if (searchQuery) params.search = searchQuery;
      if (statusFilter !== "ALL") params.status = statusFilter;
      if (complexFilterId) params.complex_id = complexFilterId;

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
          "Gagal memuat data Unit Gudang dari server."
      );
    } finally {
      setLoading(false);
    }
  }, [page, limit, searchQuery, statusFilter, complexFilterId]);

  useEffect(() => {
    fetchUnits();
  }, [fetchUnits]);

  // Buka detail unit + muat detail relasi & daftar zona gudang di dalamnya
  const openDetailModal = async (row) => {
    setDetailRow(row);
    setSelectedZoneDetail(null);
    setDetailZones([]);
    setLoadingZones(true);

    try {
      const [detailRes, zonesRes] = await Promise.allSettled([
        api.get(`${ENDPOINT}/${row.id}`),
        api.get("/warehouse-zones", {
          params: { warehouse_unit_id: row.id, page: 1, limit: 100 }
        })
      ]);

      if (detailRes.status === "fulfilled") {
        const detailData =
          detailRes.value.data?.data || detailRes.value.data || {};
        setDetailRow((prev) =>
          prev ? { ...prev, ...detailData } : detailData
        );
      }

      if (zonesRes.status === "fulfilled") {
        setDetailZones(extractList(zonesRes.value.data));
      } else {
        setDetailZones([]);
      }
    } finally {
      setLoadingZones(false);
    }
  };

  // Fetchers untuk AsyncSearchableSelect
  const fetchComplexes = useCallback(async (q) => {
    const params = { page: 1, limit: 100 };
    if (q) params.search = q;
    const res = await api.get("/warehouse-complexes", { params });
    return extractList(res?.data);
  }, []);

  const fetchUnitTypes = useCallback(async (q) => {
    const params = { page: 1, limit: 100 };
    if (q) params.search = q;
    const res = await api.get("/warehouse-unit-types", { params });
    return extractList(res?.data);
  }, []);

  const fetchBranches = useCallback(async (q) => {
    const params = { page: 1, limit: 100 };
    if (q) params.search = q;
    const res = await api.get("/bulog-branches", { params });
    return extractList(res?.data);
  }, []);

  const fetchPicUsers = useCallback(async (q) => {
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

  const resolveComplexLabel = (row) =>
    pickText(row, ["complex.name", "complex.code"], "-");

  const resolveUnitTypeLabel = (row) =>
    pickText(row, ["unitType.name", "unitType.code"], "-");

  const resolveBranchLabel = (row) =>
    pickText(row, ["bulogBranch.name", "bulogBranch.code"], "-");

  const resolveRegionLabel = (row) =>
    pickText(row, ["region.name", "region.code"], "-");

  const resolvePicLabel = (row) =>
    pickText(
      row,
      ["picUser.name", "picUser.username", "picUser.email"],
      "-"
    );

  const resolveRowZoneCount = (row) => {
    const nested = row.warehouse_zones || row.warehouseZones || row.zones;
    if (Array.isArray(nested)) return nested.length;
    const rawCount =
      row.zone_count ?? row.zones_count ?? row.warehouse_zones_count;
    if (rawCount !== undefined && rawCount !== null && rawCount !== "") {
      const n = Number(rawCount);
      return Number.isNaN(n) ? null : n;
    }
    return null;
  };

  // Ringkasan agregat zona di dalam modal detail unit
  const detailZonesSummary = useMemo(() => {
    const totalZones = detailZones.length;
    let activeZones = 0;
    let totalZoneCapacityKg = 0;

    for (const z of detailZones) {
      const st = String(z.status || "ACTIVE").toUpperCase();
      if (st === "ACTIVE") activeZones += 1;
      const cap = getZoneCapacityKg(z);
      if (cap !== null) totalZoneCapacityKg += cap;
    }

    return {
      totalZones,
      activeZones,
      totalZoneCapacityKg
    };
  }, [detailZones]);

  const pageSummary = useMemo(() => {
    let activeCount = 0;
    let totalCapKg = 0;
    for (const r of rows) {
      if (String(r.status || "ACTIVE").toUpperCase() === "ACTIVE") {
        activeCount += 1;
      }
      if (r.max_capacity_kg !== undefined && r.max_capacity_kg !== null) {
        const cap = Number(r.max_capacity_kg);
        if (!Number.isNaN(cap)) totalCapKg += cap;
      }
    }
    return { activeCount, totalCapKg };
  }, [rows]);

  const openAddModal = () => {
    if (!canCreate) return;
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      complex_id: complexFilterId || "",
      complex_name: complexFilterName || ""
    });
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
      complex_id: pickText(row, ["complex_id", "complex.id"], ""),
      complex_name:
        resolveComplexLabel(row) === "-" ? "" : resolveComplexLabel(row),
      unit_type_id: pickText(row, ["unit_type_id", "unitType.id"], ""),
      unit_type_name:
        resolveUnitTypeLabel(row) === "-" ? "" : resolveUnitTypeLabel(row),
      bulog_branch_id: pickText(
        row,
        ["bulog_branch_id", "bulogBranch.id"],
        ""
      ),
      bulog_branch_name:
        resolveBranchLabel(row) === "-" ? "" : resolveBranchLabel(row),
      regency_id: regencyId,
      regency_name: regencyName,
      district_id: districtId,
      district_name: districtName,
      village_id: villageId,
      village_name: villageName,
      street_address: pickText(row, ["street_address"], ""),
      postal_code: pickText(row, ["postal_code"], ""),
      max_capacity_kg:
        row.max_capacity_kg !== undefined && row.max_capacity_kg !== null
          ? String(row.max_capacity_kg)
          : "",
      current_stock_kg:
        row.current_stock_kg !== undefined && row.current_stock_kg !== null
          ? String(row.current_stock_kg)
          : "0",
      pic_user_id: pickText(row, ["pic_user_id", "picUser.id"], ""),
      pic_user_name:
        resolvePicLabel(row) === "-" ? "" : resolvePicLabel(row),
      latitude:
        row.latitude !== undefined && row.latitude !== null
          ? String(row.latitude)
          : "",
      longitude:
        row.longitude !== undefined && row.longitude !== null
          ? String(row.longitude)
          : "",
      geofence_radius_m:
        row.geofence_radius_m !== undefined && row.geofence_radius_m !== null
          ? String(row.geofence_radius_m)
          : "100",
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

    if (!form.complex_id) {
      setFeedback({
        type: "error",
        message: "Kompleks pergudangan (complex_id) wajib dipilih."
      });
      return;
    }
    if (!form.unit_type_id) {
      setFeedback({
        type: "error",
        message: "Tipe unit gudang (unit_type_id) wajib dipilih."
      });
      return;
    }
    if (!finalRegionId) {
      setFeedback({
        type: "error",
        message: "Wilayah unit gudang (region_id) wajib dipilih."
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
      complex_id: form.complex_id,
      unit_type_id: form.unit_type_id,
      bulog_branch_id: form.bulog_branch_id || null,
      region_id: finalRegionId,
      street_address: form.street_address.trim(),
      postal_code: form.postal_code.trim() || null,
      max_capacity_kg: Number(form.max_capacity_kg),
      current_stock_kg:
        form.current_stock_kg === "" ? 0 : Number(form.current_stock_kg),
      pic_user_id: form.pic_user_id || null,
      latitude: form.latitude === "" ? null : Number(form.latitude),
      longitude: form.longitude === "" ? null : Number(form.longitude),
      geofence_radius_m:
        form.geofence_radius_m === "" ? 100 : Number(form.geofence_radius_m),
      status: form.status
    };

    try {
      if (editingId) {
        await api.put(`${ENDPOINT}/${editingId}`, payload);
        setFeedback({
          type: "success",
          message: `Unit Gudang "${label}" berhasil diubah.`
        });
      } else {
        await api.post(ENDPOINT, payload);
        setFeedback({
          type: "success",
          message: `Unit Gudang "${label}" berhasil ditambahkan.`
        });
      }
      setFormOpen(false);
      await fetchUnits();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menyimpan data Unit Gudang."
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
        message: `Unit Gudang "${label}" berhasil dihapus.`
      });
      if (detailRow?.id === deleteTarget.id) {
        setDetailRow(null);
        setSelectedZoneDetail(null);
      }
      setDeleteTarget(null);
      await fetchUnits();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menghapus data Unit Gudang."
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
              Unit Gudang
            </h1>
            <p className="text-xs md:text-sm text-slate-500 mt-0.5">
              {isUnitHead
                ? "Lihat detail unit gudang Anda serta perbarui informasi operasional unit dan zona di dalamnya."
                : "Kelola bangunan unit gudang, kapasitas maksimal, stok aktif, PIC unit, geofence, dan zona di dalamnya."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchUnits}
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
                Tambah Unit Gudang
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
            <div className="text-xs text-slate-500">Total Unit Gudang</div>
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
            <div className="text-xs text-slate-500">
              Kapasitas Halaman Ini
            </div>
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
                {[{ key: "ALL", label: "Semua" }, ...STATUS_OPTIONS.map((st) => ({
                  key: st,
                  label: st
                }))].map((tab) => (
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

              {!isUnitHead && (
                <div className="w-56">
                  <AsyncSearchableSelect
                    placeholder="Filter Kompleks Gudang..."
                    searchPlaceholder="Cari kompleks..."
                    emptyText="Kompleks tidak ditemukan."
                    value={complexFilterId}
                    selectedLabel={complexFilterName}
                    fetchOptions={fetchComplexes}
                    onSelectOption={(opt) => {
                      setComplexFilterId(opt ? String(opt.id) : "");
                      setComplexFilterName(opt ? opt.name || opt.code || "" : "");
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

            <div className="w-full lg:w-72">
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari kode, nama unit, alamat..."
                className="w-full px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Memuat data Unit Gudang...
            </div>
          ) : rows.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-400">
              {canCreate
                ? 'Belum ada data Unit Gudang. Klik "Tambah Unit Gudang" untuk membuat data baru.'
                : "Belum ada data Unit Gudang."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] uppercase text-slate-500">
                    <th className="py-3 px-4 w-12">#</th>
                    <th className="py-3 px-4">Kode</th>
                    <th className="py-3 px-4">Nama Unit Gudang</th>
                    <th className="py-3 px-4">Kompleks</th>
                    <th className="py-3 px-4">Tipe Unit</th>
                    <th className="py-3 px-4">Stok / Kapasitas</th>
                    <th className="py-3 px-4">PIC Unit</th>
                    <th className="py-3 px-4">Status</th>
                    {hasRowActions && <th className="py-3 px-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {rows.map((row, idx) => {
                    const code = pickText(row, ["code"], "-");
                    const name = pickText(row, ["name"], "-");
                    const zoneCount = resolveRowZoneCount(row);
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
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-800 dark:text-slate-100">
                            {name}
                          </div>
                          {zoneCount !== null && (
                            <span className="inline-flex items-center gap-1 mt-0.5 text-[10px] text-slate-400">
                              <Icon
                                icon="solar:layers-minimalistic-linear"
                                width="12"
                                height="12"
                              />
                              {zoneCount} Zona
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {resolveComplexLabel(row)}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {resolveUnitTypeLabel(row)}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap">
                          <div>
                            {formatNumber(row.current_stock_kg ?? 0, " kg")}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Max: {formatNumber(row.max_capacity_kg, " kg")}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {resolvePicLabel(row)}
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
                  {editingId ? "Edit Unit Gudang" : "Tambah Unit Gudang"}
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
                      Kode Unit Gudang *
                    </label>
                    <input
                      type="text"
                      required
                      disabled={isUnitHead}
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value })}
                      placeholder="Contoh: GD-PPA-01"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 uppercase font-mono disabled:opacity-60"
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
                    Nama Unit Gudang *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Contoh: Unit Gudang 01"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <AsyncSearchableSelect
                    label="Kompleks Gudang"
                    required
                    disabled={isUnitHead}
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
                        complex_name: opt ? opt.name || opt.code || "" : ""
                      }))
                    }
                    getOptionLabel={(opt) => opt.name}
                    getOptionSubLabel={(opt) => opt.code}
                  />

                  <AsyncSearchableSelect
                    label="Tipe Unit Gudang"
                    required
                    placeholder="Pilih Tipe Unit..."
                    searchPlaceholder="Ketik kode atau nama tipe..."
                    emptyText="Tipe Unit Gudang tidak ditemukan."
                    value={form.unit_type_id}
                    selectedLabel={form.unit_type_name}
                    fetchOptions={fetchUnitTypes}
                    onSelectOption={(opt) =>
                      setForm((prev) => ({
                        ...prev,
                        unit_type_id: opt ? String(opt.id) : "",
                        unit_type_name: opt ? opt.name || opt.code || "" : "",
                        max_capacity_kg:
                          !prev.max_capacity_kg &&
                          opt?.default_max_capacity_kg
                            ? String(opt.default_max_capacity_kg)
                            : prev.max_capacity_kg
                      }))
                    }
                    getOptionLabel={(opt) => opt.name}
                    getOptionSubLabel={(opt) => opt.code}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <AsyncSearchableSelect
                    label="PIC Unit Gudang (Opsional)"
                    placeholder="Pilih PIC unit..."
                    searchPlaceholder="Ketik nama, username, atau email..."
                    emptyText="User tidak ditemukan."
                    value={form.pic_user_id}
                    selectedLabel={form.pic_user_name}
                    fetchOptions={fetchPicUsers}
                    onSelectOption={(opt) =>
                      setForm((prev) => ({
                        ...prev,
                        pic_user_id: opt ? String(opt.id) : "",
                        pic_user_name: opt
                          ? opt.name || opt.username || opt.email || ""
                          : ""
                      }))
                    }
                    getOptionLabel={(opt) => opt.name || opt.username || opt.email}
                    getOptionSubLabel={(opt) => opt.role || opt.email}
                  />

                  <AsyncSearchableSelect
                    label="Override Kancab BULOG (Opsional)"
                    disabled={isUnitHead}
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
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Kapasitas Maksimal (kg) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={form.max_capacity_kg}
                      onChange={(e) =>
                        setForm({ ...form, max_capacity_kg: e.target.value })
                      }
                      placeholder="Contoh: 3000000"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Stok Aktif (kg)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.current_stock_kg}
                      onChange={(e) =>
                        setForm({ ...form, current_stock_kg: e.target.value })
                      }
                      placeholder="0"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>
                </div>

                {/* Wilayah: REGENCY -> DISTRICT -> VILLAGE */}
                <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 space-y-3">
                  <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    Wilayah Unit Gudang * (Klik lalu ketik di kotak cari)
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

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium mb-1">
                      Alamat Jalan / Blok Unit *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.street_address}
                      onChange={(e) =>
                        setForm({ ...form, street_address: e.target.value })
                      }
                      placeholder="Contoh: Jl. Raya Kompleks Gudang Blok A"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Kode Pos
                    </label>
                    <input
                      type="text"
                      value={form.postal_code}
                      onChange={(e) =>
                        setForm({ ...form, postal_code: e.target.value })
                      }
                      placeholder="Contoh: 45511"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 font-mono"
                    />
                  </div>
                </div>

                {/* Koordinat & Geofence FMS */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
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

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Radius Geofence (m)
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      value={form.geofence_radius_m}
                      onChange={(e) =>
                        setForm({ ...form, geofence_radius_m: e.target.value })
                      }
                      placeholder="100"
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
                    Hapus Unit Gudang?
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

        {/* Modal Detail Unit Gudang + Mini Summary Zona + Daftar Zona Gudang */}
        {detailRow && (
          <div
            onClick={() => {
              setDetailRow(null);
              setSelectedZoneDetail(null);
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
                      {pickText(detailRow, ["code"], "UNIT GUDANG")}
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
                    setSelectedZoneDetail(null);
                  }}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <Icon icon="solar:close-circle-linear" width="22" height="22" />
                </button>
              </div>

              {/* Informasi Utama Unit */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-t border-slate-100 dark:border-slate-800 pt-3.5">
                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Kompleks Gudang</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {resolveComplexLabel(detailRow)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Tipe Unit Gudang</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {resolveUnitTypeLabel(detailRow)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Stok Aktif</div>
                  <div className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {formatNumber(detailRow.current_stock_kg ?? 0, " kg")}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Kapasitas Maksimal</div>
                  <div className="font-mono font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {formatNumber(detailRow.max_capacity_kg, " kg")}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">PIC Unit</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {resolvePicLabel(detailRow)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Kancab BULOG</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {resolveBranchLabel(detailRow)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Wilayah &amp; Kode Pos</div>
                  <div className="font-medium text-slate-800 dark:text-slate-100 mt-0.5">
                    {resolveRegionLabel(detailRow)}
                    {detailRow.postal_code ? ` (${detailRow.postal_code})` : ""}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Geofence &amp; Koordinat</div>
                  <div className="font-mono text-[11px] text-slate-700 dark:text-slate-200 mt-0.5">
                    Radius: {formatNumber(detailRow.geofence_radius_m ?? 100, " m")}
                    {detailRow.latitude !== null &&
                    detailRow.latitude !== undefined &&
                    detailRow.longitude !== null &&
                    detailRow.longitude !== undefined
                      ? ` (${detailRow.latitude}, ${detailRow.longitude})`
                      : ""}
                  </div>
                </div>

                <div className="sm:col-span-2 p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400 mb-0.5">Alamat Jalan / Blok</div>
                  <p className="text-slate-600 dark:text-slate-300">
                    {pickText(detailRow, ["street_address"], "-")}
                  </p>
                </div>

                <div className="sm:col-span-2 flex justify-between items-center text-[11px] text-slate-400 px-1">
                  <span>Diperbarui</span>
                  <span>
                    {formatDateTime(detailRow.updated_at || detailRow.created_at)}
                  </span>
                </div>
              </div>

              {/* Mini Summary Zona di Dalam Unit Ini */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">
                    Total Zona Gudang
                  </div>
                  <div className="text-base font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                    {loadingZones
                      ? "..."
                      : `${detailZonesSummary.totalZones} Zona`}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">
                    Total Kapasitas Zona
                  </div>
                  <div className="text-base font-bold text-indigo-600 dark:text-indigo-400 mt-0.5 font-mono">
                    {loadingZones
                      ? "..."
                      : detailZonesSummary.totalZoneCapacityKg > 0
                      ? `${detailZonesSummary.totalZoneCapacityKg.toLocaleString(
                          "id-ID"
                        )} kg`
                      : "-"}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">Zona Aktif</div>
                  <div className="text-base font-bold text-emerald-600 mt-0.5">
                    {loadingZones
                      ? "..."
                      : `${detailZonesSummary.activeZones} / ${detailZonesSummary.totalZones} Aktif`}
                  </div>
                </div>
              </div>

              {/* Daftar Zona Gudang di Dalam Unit Ini */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Zona Gudang di Dalam Unit Ini ({detailZones.length})
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Klik salah satu baris zona untuk melihat detail fungsi &amp; kapasitas zona.
                    </p>
                  </div>

                  <a
                    href={`${basePath}/warehouse-zones?warehouse_unit_id=${detailRow.id}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                  >
                    Kelola Zona Gudang
                    <Icon icon="solar:arrow-right-linear" width="14" height="14" />
                  </a>
                </div>

                {loadingZones ? (
                  <div className="py-6 text-center text-xs text-slate-400">
                    Memuat daftar zona gudang...
                  </div>
                ) : detailZones.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-400 text-center">
                    Belum ada zona gudang yang terdaftar di dalam unit ini.
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden max-h-60 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase text-slate-500">
                        <tr>
                          <th className="py-2.5 px-3">Kode Zona</th>
                          <th className="py-2.5 px-3">Nama Zona</th>
                          <th className="py-2.5 px-3">Fungsi (Purpose)</th>
                          <th className="py-2.5 px-3">Kapasitas</th>
                          <th className="py-2.5 px-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {detailZones.map((zone) => {
                          const zStatus = String(
                            zone.status || "ACTIVE"
                          ).toUpperCase();
                          const zPurpose = String(
                            zone.purpose || "STORAGE"
                          ).toUpperCase();
                          const zCapKg = getZoneCapacityKg(zone);
                          const isSelectedZone =
                            selectedZoneDetail?.id === zone.id;

                          return (
                            <tr
                              key={zone.id || zone.code}
                              onClick={() =>
                                setSelectedZoneDetail(
                                  isSelectedZone ? null : zone
                                )
                              }
                              className={`cursor-pointer transition-colors ${
                                isSelectedZone
                                  ? "bg-indigo-50/80 dark:bg-indigo-950/40"
                                  : "hover:bg-slate-50 dark:hover:bg-slate-900/40"
                              }`}
                            >
                              <td className="py-2.5 px-3 font-mono font-semibold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                                {zone.code || "-"}
                              </td>
                              <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-100">
                                {zone.name || "-"}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                    PURPOSE_BADGE_MAP[zPurpose] ||
                                    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                  }`}
                                >
                                  {zPurpose}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {zCapKg !== null
                                  ? `${zCapKg.toLocaleString("id-ID")} kg`
                                  : "-"}
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                    STATUS_BADGE_MAP[zStatus] ||
                                    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                  }`}
                                >
                                  {zStatus}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {selectedZoneDetail && (
                  <div className="p-3.5 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-900/60 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-indigo-900 dark:text-indigo-200">
                        Detail Zona: {selectedZoneDetail.code} —{" "}
                        {selectedZoneDetail.name}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedZoneDetail(null)}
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
                          Fungsi (Purpose)
                        </span>
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {String(
                            selectedZoneDetail.purpose || "STORAGE"
                          ).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">
                          Kapasitas Maksimal
                        </span>
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                          {getZoneCapacityKg(selectedZoneDetail) !== null
                            ? `${getZoneCapacityKg(
                                selectedZoneDetail
                              ).toLocaleString("id-ID")} kg`
                            : "-"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Status</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {String(
                            selectedZoneDetail.status || "ACTIVE"
                          ).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">
                          Diperbarui
                        </span>
                        <span className="text-slate-700 dark:text-slate-200">
                          {formatDateTime(
                            selectedZoneDetail.updated_at ||
                              selectedZoneDetail.created_at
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
                      setSelectedZoneDetail(null);
                      openEditModal(target, e);
                    }}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-50 text-amber-700 hover:bg-amber-100 cursor-pointer"
                  >
                    Edit Unit
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setDetailRow(null);
                    setSelectedZoneDetail(null);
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
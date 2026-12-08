/* eslint-disable react-hooks/exhaustive-deps */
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
import { AuthContext } from "../../../context/AuthContext";

const ENDPOINT = "/stock-opnames";

const getTodayLocalDate = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const formatDateOnly = (val) => {
  if (!val) return "-";
  const raw = String(val).slice(0, 10);
  const d = new Date(`${raw}T00:00:00`);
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

const formatSignedNumber = (val, suffix = "") => {
  if (val === undefined || val === null || val === "") return "-";
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  const prefix = num > 0 ? "+" : "";
  return `${prefix}${num.toLocaleString("id-ID")}${suffix}`;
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

const resolveFileUrl = (rawUrl) => {
  if (!rawUrl) return "";
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  const base = (
    api?.defaults?.baseURL ||
    import.meta.env.VITE_API_BASE_URL ||
    ""
  ).replace(/\/api\/?$/, "");
  const path = rawUrl.startsWith("/") ? rawUrl : `/${rawUrl}`;
  return `${base}${path}`;
};

const isImageFile = (urlOrName = "") =>
  /\.(jpe?g|png|webp|gif)$/i.test(String(urlOrName).split("?")[0]);

const escapeHtml = (str) =>
  String(str ?? "-")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const STATUS_OPTIONS = ["DRAFT", "POSTED", "CANCELLED"];
const APPROVAL_STATUS_OPTIONS = ["PENDING", "APPROVED", "REJECTED"];

const STATUS_BADGE_MAP = {
  DRAFT:
    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  POSTED:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  CANCELLED:
    "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300"
};

const APPROVAL_BADGE_MAP = {
  PENDING:
    "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  APPROVED:
    "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
  REJECTED:
    "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
};

const getOpnameTotals = (row) => {
  const items = Array.isArray(row?.items) ? row.items : [];
  let systemBags = 0;
  let systemKg = 0;
  let physicalBags = 0;
  let physicalKg = 0;
  let diffBags = 0;
  let diffKg = 0;
  let discrepancyItemCount = 0;

  for (const it of items) {
    const sb = Number(it.system_qty_bags) || 0;
    const sk = Number(it.system_qty_kg) || 0;
    const pb = Number(it.physical_qty_bags) || 0;
    const pk = Number(it.physical_qty_kg) || 0;
    const db =
      it.diff_qty_bags !== undefined && it.diff_qty_bags !== null
        ? Number(it.diff_qty_bags)
        : pb - sb;
    const dk =
      it.diff_qty_kg !== undefined && it.diff_qty_kg !== null
        ? Number(it.diff_qty_kg)
        : Number((pk - sk).toFixed(2));

    systemBags += sb;
    systemKg += sk;
    physicalBags += pb;
    physicalKg += pk;
    diffBags += db;
    diffKg += dk;

    if (db !== 0 || dk !== 0) {
      discrepancyItemCount += 1;
    }
  }

  return {
    itemCount: items.length,
    systemBags,
    systemKg: Math.round(systemKg * 100) / 100,
    physicalBags,
    physicalKg: Math.round(physicalKg * 100) / 100,
    diffBags,
    diffKg: Math.round(diffKg * 100) / 100,
    hasDiscrepancy: discrepancyItemCount > 0,
    discrepancyItemCount
  };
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

const createEmptyItemRow = () => ({
  _key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  stapel_id: "",
  stapel_label: "",
  stock_batch_id: "",
  stock_batch_label: "",
  commodity_id: "",
  commodity_label: "",
  packaging_type_id: "",
  packaging_type_label: "",
  unit_weight_kg: 0,
  system_qty_bags: "",
  system_qty_kg: "",
  physical_qty_bags: "",
  physical_qty_kg: "",
  adjustment_reason: ""
});

const createEmptyForm = () => ({
  doc_number: "",
  bulog_branch_id: "",
  bulog_branch_name: "",
  complex_id: "",
  complex_name: "",
  warehouse_unit_id: "",
  warehouse_unit_name: "",
  opname_date: getTodayLocalDate(),
  notes: "",
  items: [createEmptyItemRow()]
});

export default function StockOpnameIndexPage() {
  const { permissions } = useContext(AuthContext);
  const { canCreate, canEdit, canDelete, canApprove } =
    permissions.getModuleAccess("stock_opnames");
  const isQc = Boolean(permissions?.isQc);
  const isWeighClerk = Boolean(permissions?.isWeighClerk);
  const isSecurity = Boolean(permissions?.isSecurity);
  const isUnitScoped = Boolean(permissions?.scopedUnitId);
  const isComplexScoped = Boolean(permissions?.scopedComplexId);

  const canModifyOpname = Boolean((canCreate || canEdit) && !isSecurity);
  const canPrintDoc = !isSecurity;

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
  const [approvalFilter, setApprovalFilter] = useState("ALL");
  const [discrepancyFilter, setDiscrepancyFilter] = useState("ALL");
  const [branchFilterId, setBranchFilterId] = useState("");
  const [branchFilterName, setBranchFilterName] = useState("");
  const [complexFilterId, setComplexFilterId] = useState("");
  const [complexFilterName, setComplexFilterName] = useState("");
  const [unitFilterId, setUnitFilterId] = useState("");
  const [unitFilterName, setUnitFilterName] = useState("");
  const [opnameFrom, setOpnameFrom] = useState("");
  const [opnameTo, setOpnameTo] = useState("");

  // Modal Detail State
  const [detailRow, setDetailRow] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [docUploadFile, setDocUploadFile] = useState(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Modal Form & Konfirmasi Hapus State
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(createEmptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // State Cetak PDF, Upload TTD Kagud (Approve/Reject), Posting, & Batal
  const [downloadingId, setDownloadingId] = useState(null);
  const [approveTarget, setApproveTarget] = useState(null);
  const [approvalStatusInput, setApprovalStatusInput] = useState("APPROVED");
  const [signedFile, setSignedFile] = useState(null);
  const [approvalNotes, setApprovalNotes] = useState("");
  const [postImmediatelyInput, setPostImmediatelyInput] = useState(false);
  const [uploadingApproval, setUploadingApproval] = useState(false);

  const [postTarget, setPostTarget] = useState(null);
  const [requireDocInput, setRequireDocInput] = useState(false);
  const [posting, setPosting] = useState(false);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReasonInput, setCancelReasonInput] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const [feedback, setFeedback] = useState({ type: "", message: "" });

  useEffect(() => {
    if (!feedback.message) return;
    const timer = setTimeout(() => {
      setFeedback({ type: "", message: "" });
    }, 4500);
    return () => clearTimeout(timer);
  }, [feedback.message]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchOpnames = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = { page, limit };
      if (searchQuery) params.search = searchQuery;
      if (statusFilter !== "ALL") params.status = statusFilter;
      if (approvalFilter !== "ALL") params.approval_status = approvalFilter;
      if (discrepancyFilter !== "ALL") {
        params.has_discrepancy = discrepancyFilter;
      }
      if (branchFilterId) params.bulog_branch_id = branchFilterId;
      if (complexFilterId) params.complex_id = complexFilterId;
      if (unitFilterId) params.warehouse_unit_id = unitFilterId;
      if (opnameFrom) params.opname_from = opnameFrom;
      if (opnameTo) params.opname_to = opnameTo;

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
          "Gagal memuat data Stock Opname dari server."
      );
    } finally {
      setLoading(false);
    }
  }, [
    page,
    limit,
    searchQuery,
    statusFilter,
    approvalFilter,
    discrepancyFilter,
    branchFilterId,
    complexFilterId,
    unitFilterId,
    opnameFrom,
    opnameTo
  ]);

  useEffect(() => {
    fetchOpnames();
  }, [fetchOpnames]);

  const openDetailModal = async (row) => {
    setDetailRow(row);
    setDocUploadFile(null);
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
  const fetchBranches = useCallback(async (q) => {
    const params = { page: 1, limit: 100 };
    if (q) params.search = q;
    const res = await api.get("/bulog-branches", { params });
    return extractList(res?.data);
  }, []);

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
      const params = { page: 1, limit: 100 };
      if (q) params.search = q;
      if (form.complex_id) params.complex_id = form.complex_id;
      const res = await api.get("/warehouse-units", { params });
      return extractList(res?.data);
    },
    [form.complex_id]
  );

  const fetchStapelsInFormUnit = useCallback(
    async (q) => {
      if (!form.warehouse_unit_id) return [];
      const params = {
        page: 1,
        limit: 100,
        warehouse_unit_id: form.warehouse_unit_id
      };
      if (q) params.search = q;
      const res = await api.get("/stapels", { params });
      return extractList(res?.data);
    },
    [form.warehouse_unit_id]
  );

  const fetchBatchesInStapel = useCallback(async (stapelId, q) => {
    if (!stapelId) return [];
    const params = {
      page: 1,
      limit: 100,
      stapel_id: stapelId
    };
    if (q) params.search = q;
    const res = await api.get("/stock-batches", { params });
    return extractList(res?.data);
  }, []);

  const resolveDocNumber = (row) =>
    pickText(row, ["doc_number", "document_number", "code"], "-");

  const resolveBranchLabel = (row) =>
    pickText(
      row,
      ["bulogBranch.name", "bulogBranch.code", "bulog_branch_name"],
      "-"
    );

  const resolveComplexLabel = (row) =>
    pickText(row, ["complex.name", "complex.code", "complex_name"], "-");

  const resolveUnitLabel = (row) =>
    pickText(
      row,
      ["warehouseUnit.name", "warehouseUnit.code", "unit_name"],
      "-"
    );

  const resolveProcessorLabel = (row) =>
    pickText(
      row,
      ["processor.name", "processor.username", "processed_by_name"],
      "-"
    );

  const resolveApproverLabel = (row) =>
    pickText(
      row,
      ["approver.name", "approver.username", "approved_by_name"],
      "-"
    );

  const resolveSignedDocUrl = (row) =>
    resolveFileUrl(
      pickText(
        row,
        [
          "approved_doc_url",
          "signed_document_url",
          "approval_document_url",
          "document_url"
        ],
        ""
      )
    );

  const resolveItems = (row) => {
    if (Array.isArray(row?.items)) return row.items;
    return [];
  };

  // Cetak / Print Preview Berita Acara Stock Opname
  const handleDownloadApprovalDoc = async (row, e) => {
    e?.stopPropagation();
    if (!row || !canPrintDoc) return;
    setDownloadingId(row.id);

    try {
      let fullDoc = row;
      try {
        const res = await api.get(`${ENDPOINT}/${row.id}`);
        fullDoc = { ...row, ...(res.data?.data || res.data || {}) };
      } catch {
        // Fallback memakai data row yang ada di tabel
      }

      const docNo = resolveDocNumber(fullDoc);
      const branchName = resolveBranchLabel(fullDoc);
      const complexName = resolveComplexLabel(fullDoc);
      const unitName = resolveUnitLabel(fullDoc);
      const processorName = resolveProcessorLabel(fullDoc);
      const approverName = resolveApproverLabel(fullDoc);
      const statusText = String(fullDoc.status || "DRAFT").toUpperCase();
      const approvalText = String(
        fullDoc.approval_status || "PENDING"
      ).toUpperCase();
      const postedDisplay = fullDoc.posted_at
        ? formatDateTime(fullDoc.posted_at)
        : "-";
      const items = resolveItems(fullDoc);
      const totals = getOpnameTotals(fullDoc);

      const subtitleText = [branchName, complexName, unitName]
        .filter((v) => v && v !== "-")
        .join(" — ");

      const itemRowsHtml =
        items.length > 0
          ? items
              .map((it, i) => {
                const sb = Number(it.system_qty_bags) || 0;
                const sk = Number(it.system_qty_kg) || 0;
                const pb = Number(it.physical_qty_bags) || 0;
                const pk = Number(it.physical_qty_kg) || 0;
                const db =
                  it.diff_qty_bags !== undefined && it.diff_qty_bags !== null
                    ? Number(it.diff_qty_bags)
                    : pb - sb;
                const dk =
                  it.diff_qty_kg !== undefined && it.diff_qty_kg !== null
                    ? Number(it.diff_qty_kg)
                    : Number((pk - sk).toFixed(2));
                const diffColor =
                  dk < 0 || db < 0
                    ? "#be123c"
                    : dk > 0 || db > 0
                    ? "#0369a1"
                    : "#047857";

                return `
              <tr>
                <td style="text-align:center;">${i + 1}</td>
                <td style="font-family:monospace;">
                  <strong>${escapeHtml(
                    pickText(it, ["stockBatch.batch_code"], "-")
                  )}</strong><br/>
                  <span style="font-size:10px;color:#475569;">Stapel: ${escapeHtml(
                    pickText(it, ["stapel.code"], "-")
                  )}</span>
                </td>
                <td>
                  <strong>${escapeHtml(
                    pickText(it, ["commodity.name"], "-")
                  )}</strong><br/>
                  <span style="font-size:10px;color:#555;">${escapeHtml(
                    pickText(it, ["packagingType.name"], "-")
                  )}</span>
                </td>
                <td style="text-align:right;font-family:monospace;">
                  ${escapeHtml(formatNumber(sb))} krg<br/>
                  <span style="font-size:10px;color:#475569;">${escapeHtml(
                    formatNumber(sk)
                  )} kg</span>
                </td>
                <td style="text-align:right;font-family:monospace;">
                  <strong>${escapeHtml(formatNumber(pb))} krg</strong><br/>
                  <span style="font-size:10px;color:#0f172a;">${escapeHtml(
                    formatNumber(pk)
                  )} kg</span>
                </td>
                <td style="text-align:right;font-family:monospace;font-weight:700;color:${diffColor};">
                  ${escapeHtml(formatSignedNumber(db))} krg<br/>
                  <span style="font-size:10px;">${escapeHtml(
                    formatSignedNumber(dk)
                  )} kg</span>
                </td>
                <td>${escapeHtml(pickText(it, ["adjustment_reason"], "-"))}</td>
              </tr>`;
              })
              .join("")
          : `
              <tr>
                <td style="text-align:center;">1</td>
                <td colspan="6" style="text-align:center;color:#64748b;">Tidak ada rincian item stock opname.</td>
              </tr>`;

      const html = `
        <!DOCTYPE html>
        <html lang="id">
        <head>
          <meta charset="UTF-8" />
          <title>Berita Acara Stock Opname - ${escapeHtml(docNo)}</title>
          <style>
            @page { size: A4 portrait; margin: 14mm; }
            body { font-family: Arial, Helvetica, sans-serif; color: #1e293b; font-size: 11px; line-height: 1.45; margin: 0; }
            .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; }
            .title { font-size: 15px; font-weight: 800; letter-spacing: 0.3px; margin: 0; text-transform: uppercase; color: #0f172a; }
            .subtitle { font-size: 11px; color: #475569; margin: 2px 0 0; }
            .badge { display: inline-block; padding: 3px 8px; border: 1px solid #0f172a; font-weight: 700; font-size: 10px; border-radius: 4px; color: #0f172a; }
            .meta-grid { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 11px; }
            .meta-grid td { padding: 3.5px 0; vertical-align: top; }
            .meta-label { color: #64748b; width: 108px; white-space: nowrap; }
            .meta-label-right { color: #64748b; width: 100px; padding-left: 14px !important; white-space: nowrap; }
            .meta-sep { color: #64748b; width: 10px; text-align: center; }
            .meta-val { font-weight: 600; color: #0f172a; }
            table.items { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
            table.items th, table.items td { border: 1px solid #cbd5e1; padding: 6px 7px; vertical-align: top; }
            table.items th { background: #f1f5f9; font-size: 10px; text-transform: uppercase; text-align: left; color: #334155; }
            table.items tfoot td { background: #f8fafc; font-weight: 700; color: #0f172a; }
            .notes-box { border: 1px solid #cbd5e1; background: #f8fafc; padding: 8px 10px; border-radius: 4px; margin-bottom: 22px; }
            .sign-grid { width: 100%; border-collapse: collapse; margin-top: 16px; text-align: center; }
            .sign-grid td { width: 50%; padding: 4px 8px; vertical-align: top; }
            .sign-space { height: 62px; }
            .sign-name { font-weight: 700; text-decoration: underline; color: #0f172a; }
            .footer-note { margin-top: 18px; font-size: 9.5px; color: #64748b; border-top: 1px dashed #cbd5e1; padding-top: 6px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 class="title">BERITA ACARA STOCK OPNAME (HASIL HITUNG FISIK)</h1>
              <p class="subtitle">${escapeHtml(
                subtitleText || "Perum BULOG"
              )}</p>
            </div>
            <div style="text-align:right;">
              <div style="font-family:monospace;font-size:13px;font-weight:800;color:#0f172a;">${escapeHtml(
                docNo
              )}</div>
              <div style="margin-top:4px;">
                <span class="badge">${escapeHtml(statusText)}</span>
                <span class="badge">ACC: ${escapeHtml(approvalText)}</span>
              </div>
            </div>
          </div>

          <table class="meta-grid">
            <tr>
              <td class="meta-label">Kancab BULOG</td>
              <td class="meta-sep">:</td>
              <td class="meta-val">${escapeHtml(branchName)}</td>
              <td class="meta-label-right">Tanggal Opname</td>
              <td class="meta-sep">:</td>
              <td class="meta-val">${escapeHtml(
                formatDateOnly(fullDoc.opname_date)
              )}</td>
            </tr>
            <tr>
              <td class="meta-label">Kompleks Gudang</td>
              <td class="meta-sep">:</td>
              <td class="meta-val">${escapeHtml(complexName)}</td>
              <td class="meta-label-right">Unit Gudang</td>
              <td class="meta-sep">:</td>
              <td class="meta-val">${escapeHtml(unitName)}</td>
            </tr>
            <tr>
              <td class="meta-label">Petugas Pemroses</td>
              <td class="meta-sep">:</td>
              <td class="meta-val">${escapeHtml(processorName)}</td>
              <td class="meta-label-right">Waktu Posting</td>
              <td class="meta-sep">:</td>
              <td class="meta-val">${escapeHtml(postedDisplay)}</td>
            </tr>
          </table>

          <table class="items">
            <thead>
              <tr>
                <th style="width:28px;text-align:center;">NO</th>
                <th>BATCH &amp; STAPEL</th>
                <th>KOMODITI &amp; KEMASAN</th>
                <th style="text-align:right;">SALDO SISTEM</th>
                <th style="text-align:right;">HITUNG FISIK</th>
                <th style="text-align:right;">SELISIH (DIFF)</th>
                <th>ALASAN PENYESUAIAN</th>
              </tr>
            </thead>
            <tbody>${itemRowsHtml}</tbody>
            <tfoot>
              <tr>
                <td colspan="3" style="text-align:right;">TOTAL KESELURUHAN</td>
                <td style="text-align:right;font-family:monospace;">
                  ${escapeHtml(formatNumber(totals.systemBags))} krg<br/>
                  ${escapeHtml(formatNumber(totals.systemKg))} kg
                </td>
                <td style="text-align:right;font-family:monospace;">
                  ${escapeHtml(formatNumber(totals.physicalBags))} krg<br/>
                  ${escapeHtml(formatNumber(totals.physicalKg))} kg
                </td>
                <td style="text-align:right;font-family:monospace;">
                  ${escapeHtml(formatSignedNumber(totals.diffBags))} krg<br/>
                  ${escapeHtml(formatSignedNumber(totals.diffKg))} kg
                </td>
                <td>${
                  totals.hasDiscrepancy
                    ? `${totals.discrepancyItemCount} item selisih`
                    : "Sesuai sistem"
                }</td>
              </tr>
            </tfoot>
          </table>

          <div class="notes-box">
            <strong>Catatan Stock Opname:</strong> ${escapeHtml(
              fullDoc.notes || "-"
            )}<br/>
            <strong>Catatan Persetujuan Kagud:</strong> ${escapeHtml(
              fullDoc.approval_notes || "-"
            )}
          </div>

          <table class="sign-grid">
            <tr>
              <td>Disiapkan Oleh,<br/>Petugas Gudang / QC / Timbang</td>
              <td>Mengetahui &amp; Menyetujui,<br/>Kepala Gudang (Kagud)</td>
            </tr>
            <tr>
              <td class="sign-space"></td>
              <td class="sign-space"></td>
            </tr>
            <tr>
              <td><span class="sign-name">${escapeHtml(
                processorName !== "-"
                  ? processorName
                  : "........................"
              )}</span></td>
              <td><span class="sign-name">${escapeHtml(
                approverName !== "-"
                  ? approverName
                  : "........................"
              )}</span></td>
            </tr>
          </table>

          <div class="footer-note">
            Dicetak dari Sistem Manajemen Pergudangan (WRMS) pada ${escapeHtml(
              formatDateTime(new Date())
            )} • Unggah kembali Berita Acara Stock Opname bertanda tangan Kagud untuk mengubah status ACC menjadi APPROVED.
          </div>
        </body>
        </html>
      `;

      const printWin = window.open("", "_blank", "width=900,height=700");
      if (!printWin) {
        setFeedback({
          type: "error",
          message:
            "Popup diblokir browser. Izinkan popup untuk mencetak/menyimpan dokumen PDF."
        });
        return;
      }

      printWin.document.open();
      printWin.document.write(html);
      printWin.document.close();
      printWin.focus();
      setTimeout(() => {
        printWin.print();
      }, 250);
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.message || "Gagal menyiapkan dokumen cetak Stock Opname."
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const openApproveUploadModal = (row, e) => {
    e?.stopPropagation();
    if (!canApprove) return;
    setApproveTarget(row);
    setApprovalStatusInput("APPROVED");
    setSignedFile(null);
    setApprovalNotes(row.approval_notes || "");
    setPostImmediatelyInput(false);
  };

  const handleConfirmUploadApproval = async (e) => {
    e.preventDefault();
    if (!approveTarget || !canApprove) return;

    const docNo = resolveDocNumber(approveTarget);
    setUploadingApproval(true);
    setFeedback({ type: "", message: "" });

    try {
      const formData = new FormData();
      formData.append("approval_status", approvalStatusInput);
      if (approvalNotes.trim()) {
        formData.append("approval_notes", approvalNotes.trim());
      }
      if (approvalStatusInput === "APPROVED" && postImmediatelyInput) {
        formData.append("post_immediately", "true");
      }
      if (signedFile) {
        formData.append("document_file", signedFile);
      }

      await api.post(`${ENDPOINT}/${approveTarget.id}/approve`, formData);

      setFeedback({
        type: "success",
        message:
          approvalStatusInput === "APPROVED"
            ? postImmediatelyInput
              ? `Stock Opname "${docNo}" di-ACC (APPROVED) dan langsung diposting ke saldo stok.`
              : `Persetujuan Stock Opname "${docNo}" berhasil disimpan (APPROVED).`
            : `Dokumen Stock Opname "${docNo}" ditolak (REJECTED).`
      });
      setApproveTarget(null);
      setSignedFile(null);
      setApprovalNotes("");
      if (detailRow?.id === approveTarget.id) {
        setDetailRow(null);
      }
      await fetchOpnames();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal memproses persetujuan Stock Opname."
      });
    } finally {
      setUploadingApproval(false);
    }
  };

  const handleUploadApprovedDoc = async (e) => {
    e.preventDefault();
    if (!detailRow || !docUploadFile || !canApprove) return;

    setUploadingDoc(true);
    try {
      const fd = new FormData();
      fd.append("document_file", docUploadFile);

      const res = await api.post(`${ENDPOINT}/${detailRow.id}/upload-doc`, fd);

      const updated = res.data?.data || {};
      setDetailRow((prev) => (prev ? { ...prev, ...updated } : updated));
      setDocUploadFile(null);
      setFeedback({
        type: "success",
        message:
          "Berita Acara Stock Opname bertanda tangan Kagud berhasil diunggah."
      });
      await fetchOpnames();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal mengunggah Berita Acara Stock Opname."
      });
    } finally {
      setUploadingDoc(false);
    }
  };

  const openPostModal = (row, e) => {
    e?.stopPropagation();
    if (!canApprove) return;
    setPostTarget(row);
    setRequireDocInput(false);
  };

  const handleConfirmPost = async () => {
    if (!postTarget || !canApprove) return;
    const docNo = resolveDocNumber(postTarget);

    setPosting(true);
    setFeedback({ type: "", message: "" });
    try {
      await api.post(`${ENDPOINT}/${postTarget.id}/post`, {
        require_doc: requireDocInput
      });

      setFeedback({
        type: "success",
        message: `Stock Opname "${docNo}" berhasil di-POSTED dan saldo batch, stapel, serta unit gudang telah disesuaikan.`
      });

      if (detailRow?.id === postTarget.id) setDetailRow(null);
      setPostTarget(null);
      await fetchOpnames();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal memposting penyesuaian Stock Opname."
      });
    } finally {
      setPosting(false);
    }
  };

  const openCancelModal = (row, e) => {
    e?.stopPropagation();
    if (!canApprove) return;
    setCancelTarget(row);
    setCancelReasonInput("");
  };

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    if (!cancelTarget || !canApprove) return;
    const docNo = resolveDocNumber(cancelTarget);

    setCancelling(true);
    setFeedback({ type: "", message: "" });
    try {
      await api.patch(`${ENDPOINT}/${cancelTarget.id}/cancel`, {
        reason: cancelReasonInput.trim() || undefined
      });

      setFeedback({
        type: "success",
        message: `Dokumen Stock Opname "${docNo}" berhasil dibatalkan (CANCELLED).`
      });

      if (detailRow?.id === cancelTarget.id) setDetailRow(null);
      setCancelTarget(null);
      await fetchOpnames();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal membatalkan dokumen Stock Opname."
      });
    } finally {
      setCancelling(false);
    }
  };

  const pageSummary = useMemo(() => {
    let totalPhysicalKg = 0;
    let totalPhysicalBags = 0;
    let netDiffKg = 0;
    let netDiffBags = 0;
    let pendingCount = 0;
    let discrepancyDocs = 0;

    for (const r of rows) {
      const t = getOpnameTotals(r);
      totalPhysicalKg += t.physicalKg;
      totalPhysicalBags += t.physicalBags;
      netDiffKg += t.diffKg;
      netDiffBags += t.diffBags;
      if (t.hasDiscrepancy) discrepancyDocs += 1;
      if (String(r.approval_status || "PENDING").toUpperCase() === "PENDING") {
        pendingCount += 1;
      }
    }

    return {
      totalPhysicalKg: Math.round(totalPhysicalKg * 100) / 100,
      totalPhysicalBags,
      netDiffKg: Math.round(netDiffKg * 100) / 100,
      netDiffBags,
      pendingCount,
      discrepancyDocs
    };
  }, [rows]);

  const formItemsSummary = useMemo(() => {
    const items = Array.isArray(form.items) ? form.items : [];
    let systemKg = 0;
    let systemBags = 0;
    let physicalKg = 0;
    let physicalBags = 0;

    for (const it of items) {
      systemKg += Number(it.system_qty_kg) || 0;
      systemBags += Number(it.system_qty_bags) || 0;
      physicalKg += Number(it.physical_qty_kg) || 0;
      physicalBags += Number(it.physical_qty_bags) || 0;
    }

    return {
      systemKg: Math.round(systemKg * 100) / 100,
      systemBags,
      physicalKg: Math.round(physicalKg * 100) / 100,
      physicalBags,
      diffKg: Math.round((physicalKg - systemKg) * 100) / 100,
      diffBags: physicalBags - systemBags
    };
  }, [form.items]);

  const openAddModal = () => {
    if (!canCreate || isSecurity) return;
    setEditingId(null);
    setForm({
      ...createEmptyForm(),
      bulog_branch_id: branchFilterId || "",
      bulog_branch_name: branchFilterName || "",
      complex_id: complexFilterId || "",
      complex_name: complexFilterName || "",
      warehouse_unit_id: unitFilterId || permissions?.scopedUnitId || "",
      warehouse_unit_name: unitFilterName || ""
    });
    setFeedback({ type: "", message: "" });
    setFormOpen(true);
  };

  const openEditModal = async (row, e) => {
    e?.stopPropagation();
    if (!canEdit || isSecurity) return;
    setEditingId(row.id);
    setFeedback({ type: "", message: "" });

    let fullRow = row;
    try {
      const res = await api.get(`${ENDPOINT}/${row.id}`);
      fullRow = res.data?.data || res.data || row;
    } catch {
      fullRow = row;
    }

    const mappedItems =
      Array.isArray(fullRow.items) && fullRow.items.length > 0
        ? fullRow.items.map((it) => {
            const stapelCode = pickText(it, ["stapel.code"], "");
            const stapelName = pickText(it, ["stapel.name"], "");
            const batchCode = pickText(it, ["stockBatch.batch_code"], "");
            const commName = pickText(it, ["commodity.name"], "-");
            const packName = pickText(it, ["packagingType.name"], "-");
            const sysBags = Number(it.system_qty_bags ?? 0);
            const sysKg = Number(it.system_qty_kg ?? 0);
            const unitWeight = Number(
              it.packagingType?.weight_kg ||
                (sysBags > 0 ? sysKg / sysBags : 0)
            );

            return {
              _key:
                it.id ||
                `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              stapel_id: pickText(it, ["stapel_id", "stapel.id"], ""),
              stapel_label: stapelName
                ? `${stapelCode} - ${stapelName}`
                : stapelCode,
              stock_batch_id: pickText(
                it,
                ["stock_batch_id", "stockBatch.id"],
                ""
              ),
              stock_batch_label: batchCode ? `${batchCode} (${commName})` : "",
              commodity_id: pickText(it, ["commodity_id", "commodity.id"], ""),
              commodity_label: commName,
              packaging_type_id: pickText(
                it,
                ["packaging_type_id", "packagingType.id"],
                ""
              ),
              packaging_type_label: packName,
              unit_weight_kg: unitWeight,
              system_qty_bags:
                it.system_qty_bags !== undefined && it.system_qty_bags !== null
                  ? String(it.system_qty_bags)
                  : "0",
              system_qty_kg:
                it.system_qty_kg !== undefined && it.system_qty_kg !== null
                  ? String(it.system_qty_kg)
                  : "0",
              physical_qty_bags:
                it.physical_qty_bags !== undefined &&
                it.physical_qty_bags !== null
                  ? String(it.physical_qty_bags)
                  : "",
              physical_qty_kg:
                it.physical_qty_kg !== undefined && it.physical_qty_kg !== null
                  ? String(it.physical_qty_kg)
                  : "",
              adjustment_reason: pickText(it, ["adjustment_reason"], "")
            };
          })
        : [createEmptyItemRow()];

    setForm({
      doc_number: pickText(fullRow, ["doc_number"], ""),
      bulog_branch_id: pickText(
        fullRow,
        ["bulog_branch_id", "bulogBranch.id"],
        ""
      ),
      bulog_branch_name: pickText(
        fullRow,
        ["bulogBranch.name", "bulogBranch.code"],
        ""
      ),
      complex_id: pickText(fullRow, ["complex_id", "complex.id"], ""),
      complex_name: pickText(fullRow, ["complex.name", "complex.code"], ""),
      warehouse_unit_id: pickText(
        fullRow,
        ["warehouse_unit_id", "warehouseUnit.id"],
        ""
      ),
      warehouse_unit_name: pickText(
        fullRow,
        ["warehouseUnit.name", "warehouseUnit.code"],
        ""
      ),
      opname_date: fullRow.opname_date
        ? String(fullRow.opname_date).slice(0, 10)
        : getTodayLocalDate(),
      notes: pickText(fullRow, ["notes"], ""),
      items: mappedItems
    });

    setFormOpen(true);
  };

  const updateItemRow = (index, updater) => {
    setForm((prev) => {
      const nextItems = [...prev.items];
      const current = nextItems[index];
      nextItems[index] =
        typeof updater === "function"
          ? updater(current)
          : { ...current, ...updater };
      return { ...prev, items: nextItems };
    });
  };

  const addItemRow = () => {
    setForm((prev) => ({
      ...prev,
      items: [...prev.items, createEmptyItemRow()]
    }));
  };

  const removeItemRow = (index) => {
    setForm((prev) => {
      if (prev.items.length <= 1) return prev;
      return {
        ...prev,
        items: prev.items.filter((_, idx) => idx !== index)
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if ((!canCreate && !canEdit) || isSecurity) return;
    setFeedback({ type: "", message: "" });

    if (!form.bulog_branch_id) {
      setFeedback({
        type: "error",
        message: "Kancab BULOG wajib dipilih."
      });
      return;
    }

    if (!form.complex_id) {
      setFeedback({
        type: "error",
        message: "Kompleks pergudangan wajib dipilih."
      });
      return;
    }

    if (!form.warehouse_unit_id) {
      setFeedback({
        type: "error",
        message: "Unit gudang wajib dipilih."
      });
      return;
    }

    if (editingId && !form.doc_number.trim()) {
      setFeedback({
        type: "error",
        message: "Nomor dokumen Stock Opname tidak boleh kosong saat edit."
      });
      return;
    }

    const seenBatches = new Set();

    for (let i = 0; i < form.items.length; i += 1) {
      const it = form.items[i];
      const num = i + 1;

      if (!it.stapel_id) {
        setFeedback({
          type: "error",
          message: `Item ke-${num}: Stapel wajib dipilih.`
        });
        return;
      }

      if (!it.stock_batch_id) {
        setFeedback({
          type: "error",
          message: `Item ke-${num}: Batch stok wajib dipilih.`
        });
        return;
      }

      if (seenBatches.has(it.stock_batch_id)) {
        setFeedback({
          type: "error",
          message: `Item ke-${num}: Batch stok duplikat dalam satu dokumen opname.`
        });
        return;
      }
      seenBatches.add(it.stock_batch_id);

      if (!it.commodity_id || !it.packaging_type_id) {
        setFeedback({
          type: "error",
          message: `Item ke-${num}: Data komoditas/kemasan dari batch belum lengkap.`
        });
        return;
      }

      if (
        it.physical_qty_bags === "" ||
        !Number.isInteger(Number(it.physical_qty_bags)) ||
        Number(it.physical_qty_bags) < 0
      ) {
        setFeedback({
          type: "error",
          message: `Item ke-${num}: Hasil hitung karung fisik harus bilangan bulat >= 0.`
        });
        return;
      }

      if (
        it.physical_qty_kg === "" ||
        Number.isNaN(Number(it.physical_qty_kg)) ||
        Number(it.physical_qty_kg) < 0
      ) {
        setFeedback({
          type: "error",
          message: `Item ke-${num}: Hasil hitung berat fisik (kg) harus angka >= 0.`
        });
        return;
      }
    }

    setSubmitting(true);
    const actorId = localStorage.getItem("user_id") || undefined;

    const payload = {
      ...(form.doc_number.trim()
        ? { doc_number: form.doc_number.trim().toUpperCase() }
        : {}),
      bulog_branch_id: form.bulog_branch_id,
      complex_id: form.complex_id,
      warehouse_unit_id: form.warehouse_unit_id,
      opname_date: form.opname_date,
      notes: form.notes.trim() || null,
      ...(actorId ? { processed_by: actorId } : {}),
      items: form.items.map((it) => ({
        stock_batch_id: it.stock_batch_id,
        stapel_id: it.stapel_id,
        commodity_id: it.commodity_id,
        packaging_type_id: it.packaging_type_id,
        ...(it.system_qty_bags !== ""
          ? { system_qty_bags: Number(it.system_qty_bags) }
          : {}),
        ...(it.system_qty_kg !== ""
          ? { system_qty_kg: Number(it.system_qty_kg) }
          : {}),
        physical_qty_bags: Number(it.physical_qty_bags),
        physical_qty_kg: Number(it.physical_qty_kg),
        adjustment_reason: it.adjustment_reason.trim() || null
      }))
    };

    try {
      if (editingId) {
        await api.put(`${ENDPOINT}/${editingId}`, payload);
        setFeedback({
          type: "success",
          message: `Dokumen Stock Opname "${payload.doc_number}" berhasil diubah.`
        });
      } else {
        const res = await api.post(ENDPOINT, payload);
        const createdDoc =
          res.data?.data?.doc_number || payload.doc_number || "";
        setFeedback({
          type: "success",
          message: `Stock Opname ${
            createdDoc ? `"${createdDoc}" ` : ""
          }berhasil dibuat. Unduh PDF Berita Acara untuk TTD Kagud.`
        });
      }
      setFormOpen(false);
      await fetchOpnames();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menyimpan dokumen Stock Opname."
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openDeleteConfirm = (row, e) => {
    e?.stopPropagation();
    if (!canDelete || isSecurity) return;
    setDeleteTarget(row);
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !canDelete || isSecurity) return;
    const label = resolveDocNumber(deleteTarget);

    setDeleting(true);
    setFeedback({ type: "", message: "" });
    try {
      await api.delete(`${ENDPOINT}/${deleteTarget.id}`);
      setFeedback({
        type: "success",
        message: `Dokumen Stock Opname "${label}" berhasil dihapus.`
      });
      if (detailRow?.id === deleteTarget.id) setDetailRow(null);
      setDeleteTarget(null);
      await fetchOpnames();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menghapus dokumen Stock Opname."
      });
    } finally {
      setDeleting(false);
    }
  };

  const startIndex = totalItems === 0 ? 0 : (page - 1) * limit + 1;
  const endIndex = Math.min(page * limit, totalItems);
  const detailItems = resolveItems(detailRow);
  const detailTotals = getOpnameTotals(detailRow);
  const detailSignedDocUrl = resolveSignedDocUrl(detailRow);

  const pageTitleSuffix = isQc
    ? " — Pemeriksaan Mutu & Fisik"
    : isWeighClerk
    ? " — Hitung Fisik & Timbang"
    : isSecurity
    ? " — Monitoring Opname Gudang"
    : "";

  const pageDescription = isQc
    ? "Catat & periksa hasil hitung fisik stok per batch & stapel, unduh Berita Acara PDF, dan pantau selisih mutu/kuantitas."
    : isWeighClerk
    ? "Catat hasil hitung fisik berat (kg) & karung per batch & stapel serta unduh Berita Acara Stock Opname."
    : isSecurity
    ? "Pantau daftar dokumen stock opname, status persetujuan, dan rekap hasil hitung fisik di area gudang."
    : canCreate
    ? "Catat hasil hitung fisik stok per batch & stapel, cetak Berita Acara untuk TTD Kepala Gudang (Kagud), unggah bukti ACC, lalu posting penyesuaian saldo."
    : "Review hasil hitung fisik stok per batch & stapel, cetak Berita Acara, serta verifikasi & posting penyesuaian saldo.";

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
              Stock Opname (Hitung Fisik){pageTitleSuffix}
            </h1>
            <p className="text-xs md:text-sm text-slate-500 mt-0.5">
              {pageDescription}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchOpnames}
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

            {canCreate && !isSecurity && (
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs md:text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs cursor-pointer"
              >
                <Icon icon="solar:add-circle-linear" width="17" height="17" />
                Buat Stock Opname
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
            <div className="text-xs text-slate-500">Total Dokumen Opname</div>
            <div className="text-2xl font-bold mt-1">
              {totalItems.toLocaleString("id-ID")}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {pageSummary.pendingCount.toLocaleString("id-ID")} menunggu approval Kagud (PENDING)
            </div>
          </div>

          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">
              Total Hitung Fisik (Halaman Ini)
            </div>
            <div className="text-2xl font-bold text-indigo-600 mt-1 font-mono">
              {pageSummary.totalPhysicalKg.toLocaleString("id-ID")} kg
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {pageSummary.totalPhysicalBags.toLocaleString("id-ID")} karung • Selisih bersih:{" "}
              <span
                className={
                  pageSummary.netDiffKg < 0
                    ? "text-rose-600 font-semibold"
                    : pageSummary.netDiffKg > 0
                    ? "text-sky-600 font-semibold"
                    : "text-emerald-600 font-semibold"
                }
              >
                {formatSignedNumber(pageSummary.netDiffKg, " kg")} (
                {formatSignedNumber(pageSummary.netDiffBags, " krg")})
              </span>
            </div>
          </div>

          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">
              Dokumen Berselisih (Halaman Ini)
            </div>
            <div className="text-2xl font-bold text-amber-600 mt-1">
              {pageSummary.discrepancyDocs.toLocaleString("id-ID")} Dokumen
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Status: {statusFilter === "ALL" ? "SEMUA" : statusFilter} • ACC:{" "}
              {approvalFilter === "ALL" ? "SEMUA" : approvalFilter}
            </div>
          </div>
        </div>

        {/* Kontainer Tabel Utama */}
        <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-50 dark:bg-slate-900 text-xs">
                  {[
                    { key: "ALL", label: "Semua Status" },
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

                <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-50 dark:bg-slate-900 text-xs">
                  {[
                    { key: "ALL", label: "Semua Approval" },
                    ...APPROVAL_STATUS_OPTIONS.map((ap) => ({
                      key: ap,
                      label: ap
                    }))
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => {
                        setApprovalFilter(tab.key);
                        setPage(1);
                      }}
                      className={`px-2.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                        approvalFilter === tab.key
                          ? "bg-white dark:bg-card text-sky-600 dark:text-sky-400 shadow-2xs font-semibold"
                          : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="relative inline-flex items-center">
                  <select
                    value={discrepancyFilter}
                    onChange={(e) => {
                      setDiscrepancyFilter(e.target.value);
                      setPage(1);
                    }}
                    className="appearance-none pl-3 pr-8 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 font-medium focus:outline-none"
                  >
                    <option value="ALL">Semua Hasil Selisih</option>
                    <option value="true">Ada Selisih (Discrepancy)</option>
                    <option value="false">Sesuai Sistem (0 Selisih)</option>
                  </select>
                  <Icon
                    icon="solar:alt-arrow-down-linear"
                    width="14"
                    height="14"
                    className="pointer-events-none absolute right-2.5 text-slate-400"
                  />
                </div>

                {!isUnitScoped && !isComplexScoped && (
                  <>
                    <div className="w-44">
                      <AsyncSearchableSelect
                        placeholder="Filter Kancab..."
                        searchPlaceholder="Cari Kancab BULOG..."
                        emptyText="Kancab tidak ditemukan."
                        value={branchFilterId}
                        selectedLabel={branchFilterName}
                        fetchOptions={fetchBranches}
                        onSelectOption={(opt) => {
                          setBranchFilterId(opt ? String(opt.id) : "");
                          setBranchFilterName(
                            opt ? opt.name || opt.code || "" : ""
                          );
                          setPage(1);
                        }}
                        getOptionLabel={(opt) => opt.name}
                        getOptionSubLabel={(opt) => opt.code}
                      />
                    </div>

                    <div className="w-44">
                      <AsyncSearchableSelect
                        placeholder="Filter Kompleks..."
                        searchPlaceholder="Cari kompleks..."
                        emptyText="Kompleks tidak ditemukan."
                        value={complexFilterId}
                        selectedLabel={complexFilterName}
                        fetchOptions={fetchComplexes}
                        onSelectOption={(opt) => {
                          setComplexFilterId(opt ? String(opt.id) : "");
                          setComplexFilterName(
                            opt ? opt.name || opt.code || "" : ""
                          );
                          setUnitFilterId("");
                          setUnitFilterName("");
                          setPage(1);
                        }}
                        getOptionLabel={(opt) => opt.name}
                        getOptionSubLabel={(opt) => opt.code}
                      />
                    </div>
                  </>
                )}

                {!isUnitScoped && (
                  <div className="w-44">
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

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <input
                    type="date"
                    value={opnameFrom}
                    onChange={(e) => {
                      setOpnameFrom(e.target.value);
                      setPage(1);
                    }}
                    title="Tanggal Opname Dari"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                  <span>s/d</span>
                  <input
                    type="date"
                    value={opnameTo}
                    onChange={(e) => {
                      setOpnameTo(e.target.value);
                      setPage(1);
                    }}
                    title="Tanggal Opname Sampai"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                  {(opnameFrom || opnameTo) && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpnameFrom("");
                        setOpnameTo("");
                        setPage(1);
                      }}
                      className="text-slate-400 hover:text-red-500 cursor-pointer"
                      title="Reset tanggal"
                    >
                      <Icon
                        icon="solar:close-circle-linear"
                        width="16"
                        height="16"
                      />
                    </button>
                  )}
                </div>

                <div className="w-full sm:w-60">
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Cari no. dokumen atau catatan..."
                    className="w-full px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Memuat data dokumen Stock Opname...
            </div>
          ) : rows.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-400">
              {canCreate && !isSecurity
                ? 'Belum ada data dokumen Stock Opname. Klik "Buat Stock Opname" untuk membuat dokumen baru.'
                : "Belum ada data dokumen Stock Opname."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] uppercase text-slate-500">
                    <th className="py-3 px-4 w-12">#</th>
                    <th className="py-3 px-4">No. Dokumen &amp; Tgl</th>
                    <th className="py-3 px-4">Lokasi &amp; Kancab</th>
                    <th className="py-3 px-4">Batch &amp; Stapel</th>
                    <th className="py-3 px-4">Sistem vs Fisik</th>
                    <th className="py-3 px-4">Selisih (Diff)</th>
                    <th className="py-3 px-4">Berita Acara TTD</th>
                    <th className="py-3 px-4">Status / Approval</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {rows.map((row, idx) => {
                    const docNo = resolveDocNumber(row);
                    const status = String(row.status || "DRAFT").toUpperCase();
                    const approvalStatus = String(
                      row.approval_status || "PENDING"
                    ).toUpperCase();
                    const rowNumber = (page - 1) * limit + idx + 1;
                    const totals = getOpnameTotals(row);
                    const firstItem = Array.isArray(row.items)
                      ? row.items[0]
                      : null;
                    const signedUrl = resolveSignedDocUrl(row);

                    return (
                      <tr
                        key={row.id || docNo || rowNumber}
                        onClick={() => openDetailModal(row)}
                        className="hover:bg-indigo-50/40 dark:hover:bg-slate-900/40 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 text-xs text-slate-400">
                          {rowNumber}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                            {docNo}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {formatDateOnly(row.opname_date)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                          <div className="font-medium text-slate-800 dark:text-slate-100">
                            {resolveUnitLabel(row)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {resolveComplexLabel(row)} •{" "}
                            {resolveBranchLabel(row)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                          {firstItem ? (
                            <div>
                              <div className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                                {pickText(
                                  firstItem,
                                  ["stockBatch.batch_code"],
                                  "-"
                                )}{" "}
                                <span className="text-slate-400 font-normal">
                                  ({pickText(firstItem, ["stapel.code"], "-")})
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {pickText(
                                  firstItem,
                                  ["commodity.name"],
                                  "Komoditas"
                                )}
                                {totals.itemCount > 1
                                  ? ` (+${totals.itemCount - 1} item lainnya)`
                                  : ""}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap">
                          <div>
                            Fisik:{" "}
                            <strong>
                              {formatNumber(totals.physicalKg, " kg")}
                            </strong>{" "}
                            ({formatNumber(totals.physicalBags)} krg)
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Sistem: {formatNumber(totals.systemKg, " kg")} (
                            {formatNumber(totals.systemBags)} krg)
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {!totals.hasDiscrepancy ? (
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                              Sesuai (0)
                            </span>
                          ) : (
                            <div className="font-mono text-xs">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-md font-semibold ${
                                  totals.diffKg < 0 || totals.diffBags < 0
                                    ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                                    : "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300"
                                }`}
                              >
                                {formatSignedNumber(totals.diffKg, " kg")}
                              </span>
                              <div className="text-[10px] text-slate-500 mt-0.5">
                                {formatSignedNumber(totals.diffBags, " karung")} (
                                {totals.discrepancyItemCount} item)
                              </div>
                            </div>
                          )}
                        </td>
                        <td
                          onClick={(e) => e.stopPropagation()}
                          className="py-3.5 px-4 whitespace-nowrap"
                        >
                          <div className="flex items-center gap-1.5">
                            {canPrintDoc && (
                              <button
                                type="button"
                                disabled={downloadingId === row.id}
                                onClick={(e) => handleDownloadApprovalDoc(row, e)}
                                title="Cetak / Simpan PDF Berita Acara untuk ditandatangani Kagud"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                              >
                                <Icon
                                  icon="solar:printer-linear"
                                  width="14"
                                  height="14"
                                />
                                {downloadingId === row.id
                                  ? "..."
                                  : "Unduh PDF"}
                              </button>
                            )}

                            {signedUrl && (
                              <a
                                href={signedUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300"
                              >
                                <Icon
                                  icon="solar:document-check-linear"
                                  width="14"
                                  height="14"
                                />
                                File TTD
                              </a>
                            )}

                            {canApprove &&
                              status === "DRAFT" &&
                              approvalStatus !== "APPROVED" && (
                                <button
                                  type="button"
                                  onClick={(e) =>
                                    openApproveUploadModal(row, e)
                                  }
                                  title="Upload Berita Acara bertanda tangan Kagud & proses persetujuan"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 cursor-pointer"
                                >
                                  <Icon
                                    icon="solar:upload-minimalistic-linear"
                                    width="14"
                                    height="14"
                                  />
                                  Upload TTD
                                </button>
                              )}

                            {!canPrintDoc && !signedUrl && (
                              <span className="text-[11px] text-slate-400">
                                -
                              </span>
                            )}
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
                                APPROVAL_BADGE_MAP[approvalStatus] ||
                                "bg-amber-100 text-amber-700"
                              }`}
                            >
                              {approvalStatus}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                          {canApprove &&
                            approvalStatus === "APPROVED" &&
                            status === "DRAFT" && (
                              <button
                                type="button"
                                disabled={posting}
                                onClick={(e) => openPostModal(row, e)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                              >
                                <Icon
                                  icon="solar:check-read-linear"
                                  width="14"
                                  height="14"
                                />
                                Posting
                              </button>
                            )}

                          {status === "DRAFT" && (
                            <>
                              {canEdit && !isSecurity && (
                                <button
                                  type="button"
                                  onClick={(e) => openEditModal(row, e)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 cursor-pointer"
                                >
                                  <Icon
                                    icon="solar:pen-linear"
                                    width="14"
                                    height="14"
                                  />
                                  {approvalStatus === "REJECTED"
                                    ? "Revisi"
                                    : isQc || isWeighClerk
                                    ? "Input Fisik"
                                    : "Edit"}
                                </button>
                              )}

                              {canApprove && (
                                <button
                                  type="button"
                                  onClick={(e) => openCancelModal(row, e)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
                                >
                                  Batal
                                </button>
                              )}
                            </>
                          )}

                          {canDelete && !isSecurity && status !== "POSTED" && (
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

                          {isSecurity && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openDetailModal(row);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                            >
                              <Icon
                                icon="solar:eye-linear"
                                width="14"
                                height="14"
                              />
                              Detail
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

        {/* Modal Upload Dokumen TTD Kagud -> approval_status APPROVED / REJECTED */}
        {canApprove && approveTarget && (
          <div
            onClick={() => !uploadingApproval && setApproveTarget(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 shadow-xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-mono font-bold text-sky-600 dark:text-sky-400">
                    {resolveDocNumber(approveTarget)}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Upload Berita Acara TTD Kagud
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Unggah scan/foto Berita Acara Stock Opname yang sudah ditandatangani Kagud untuk memperbarui status approval.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={uploadingApproval}
                  onClick={() => setApproveTarget(null)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <Icon icon="solar:close-circle-linear" width="22" height="22" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-500">Belum punya lembar cetak?</span>
                <button
                  type="button"
                  onClick={(e) => handleDownloadApprovalDoc(approveTarget, e)}
                  className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  <Icon icon="solar:printer-linear" width="15" height="15" />
                  Cetak / Download Berita Acara PDF
                </button>
              </div>

              <form
                onSubmit={handleConfirmUploadApproval}
                className="space-y-4 text-xs"
              >
                <div>
                  <label className="block font-medium mb-1.5 text-slate-700 dark:text-slate-300">
                    Keputusan Persetujuan *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { value: "APPROVED", label: "Setujui (APPROVED)" },
                      { value: "REJECTED", label: "Tolak (REJECTED)" }
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setApprovalStatusInput(opt.value)}
                        className={`py-2 px-3 rounded-lg border font-semibold transition-colors cursor-pointer ${
                          approvalStatusInput === opt.value
                            ? opt.value === "APPROVED"
                              ? "bg-sky-600 border-sky-600 text-white"
                              : "bg-rose-600 border-rose-600 text-white"
                            : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-medium mb-1.5 text-slate-700 dark:text-slate-300">
                    File Berita Acara Ter-TTD Kagud (document_file)
                  </label>
                  <label className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 hover:border-sky-500 transition-colors cursor-pointer text-center">
                    <Icon
                      icon="solar:cloud-upload-linear"
                      width="26"
                      height="26"
                      className="text-sky-600 dark:text-sky-400"
                    />
                    {signedFile ? (
                      <>
                        <span className="font-semibold text-slate-800 dark:text-slate-100 break-all">
                          {signedFile.name}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {(signedFile.size / 1024).toFixed(1)} KB • Klik untuk
                          ganti file
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          Klik untuk memilih file hasil scan / foto TTD
                        </span>
                        <span className="text-[11px] text-slate-400">
                          Format PDF, JPG, JPEG, atau PNG (Opsional jika tanpa lampiran)
                        </span>
                      </>
                    )}
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                      onChange={(e) =>
                        setSignedFile(e.target.files?.[0] || null)
                      }
                      className="hidden"
                    />
                  </label>
                </div>

                <div>
                  <label className="block font-medium mb-1 text-slate-700 dark:text-slate-300">
                    Catatan Approval (Opsional)
                  </label>
                  <input
                    type="text"
                    value={approvalNotes}
                    onChange={(e) => setApprovalNotes(e.target.value)}
                    placeholder="Contoh: Hasil hitung fisik sesuai & disetujui Kagud"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                  />
                </div>

                {approvalStatusInput === "APPROVED" && (
                  <label className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={postImmediatelyInput}
                      onChange={(e) =>
                        setPostImmediatelyInput(e.target.checked)
                      }
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="font-medium text-emerald-800 dark:text-emerald-200">
                      Langsung posting &amp; sesuaikan saldo batch, stapel, serta unit gudang
                    </span>
                  </label>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={uploadingApproval}
                    onClick={() => setApproveTarget(null)}
                    className="px-4 py-2 rounded-lg font-medium border border-slate-200 dark:border-slate-800 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={uploadingApproval}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold text-white disabled:opacity-50 cursor-pointer ${
                      approvalStatusInput === "APPROVED"
                        ? "bg-sky-600 hover:bg-sky-700"
                        : "bg-rose-600 hover:bg-rose-700"
                    }`}
                  >
                    <Icon
                      icon="solar:check-circle-linear"
                      width="16"
                      height="16"
                    />
                    {uploadingApproval
                      ? "Memproses..."
                      : approvalStatusInput === "APPROVED"
                      ? "Simpan & Set APPROVED"
                      : "Simpan & Set REJECTED"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Form Tambah / Edit Stock Opname */}
        {canModifyOpname && formOpen && (
          <div
            onClick={() => !submitting && setFormOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-4xl p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">
                  {editingId
                    ? isQc
                      ? "Input Hasil Fisik & Mutu Stock Opname"
                      : isWeighClerk
                      ? "Input Hasil Timbang Fisik Stock Opname"
                      : "Edit / Revisi Stock Opname"
                    : "Buat Stock Opname"}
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
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Nomor Dokumen Opname {editingId ? "*" : "(Opsional)"}
                    </label>
                    <input
                      type="text"
                      required={Boolean(editingId)}
                      value={form.doc_number}
                      onChange={(e) =>
                        setForm({ ...form, doc_number: e.target.value })
                      }
                      placeholder="Otomatis: SO/PP-BULOG/..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 uppercase font-mono text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Tanggal Opname (opname_date) *
                    </label>
                    <input
                      type="date"
                      required
                      value={form.opname_date}
                      onChange={(e) =>
                        setForm({ ...form, opname_date: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Status / Approval
                    </label>
                    <div className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/70 text-xs font-mono font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2">
                      <span>DRAFT • PENDING</span>
                      <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300 text-[10px] font-sans">
                        {isQc
                          ? "QC Opname"
                          : isWeighClerk
                          ? "Timbang Opname"
                          : "Upload TTD Kagud"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <AsyncSearchableSelect
                    label="Kancab BULOG"
                    required
                    placeholder="Pilih Kancab BULOG..."
                    searchPlaceholder="Cari Kancab BULOG..."
                    emptyText="Kancab tidak ditemukan."
                    value={form.bulog_branch_id}
                    selectedLabel={form.bulog_branch_name}
                    fetchOptions={fetchBranches}
                    onSelectOption={(opt) =>
                      setForm((prev) => ({
                        ...prev,
                        bulog_branch_id: opt ? String(opt.id) : "",
                        bulog_branch_name: opt
                          ? opt.name || opt.code || ""
                          : ""
                      }))
                    }
                    getOptionLabel={(opt) => opt.name}
                    getOptionSubLabel={(opt) => opt.code}
                  />

                  <AsyncSearchableSelect
                    label="Kompleks Pergudangan"
                    required
                    placeholder="Pilih Kompleks..."
                    searchPlaceholder="Cari kompleks gudang..."
                    emptyText="Kompleks tidak ditemukan."
                    value={form.complex_id}
                    selectedLabel={form.complex_name}
                    fetchOptions={fetchComplexes}
                    onSelectOption={(opt) =>
                      setForm((prev) => {
                        const autoBranchId =
                          prev.bulog_branch_id ||
                          pickText(
                            opt,
                            ["bulog_branch_id", "bulogBranch.id"],
                            ""
                          );
                        const autoBranchName =
                          prev.bulog_branch_name ||
                          pickText(
                            opt,
                            ["bulogBranch.name", "bulogBranch.code"],
                            ""
                          );
                        return {
                          ...prev,
                          bulog_branch_id: autoBranchId,
                          bulog_branch_name: autoBranchName,
                          complex_id: opt ? String(opt.id) : "",
                          complex_name: opt ? opt.name || opt.code || "" : "",
                          warehouse_unit_id: "",
                          warehouse_unit_name: "",
                          items: [createEmptyItemRow()]
                        };
                      })
                    }
                    getOptionLabel={(opt) => opt.name}
                    getOptionSubLabel={(opt) => opt.code}
                  />

                  <AsyncSearchableSelect
                    key={`unit-${form.complex_id}`}
                    label="Unit Gudang"
                    required
                    disabled={!form.complex_id}
                    placeholder="Pilih Unit Gudang..."
                    searchPlaceholder="Cari unit gudang..."
                    emptyText="Unit gudang tidak ditemukan."
                    value={form.warehouse_unit_id}
                    selectedLabel={form.warehouse_unit_name}
                    fetchOptions={fetchUnitsForForm}
                    onSelectOption={(opt) =>
                      setForm((prev) => ({
                        ...prev,
                        warehouse_unit_id: opt ? String(opt.id) : "",
                        warehouse_unit_name: opt
                          ? opt.name || opt.code || ""
                          : "",
                        items: [createEmptyItemRow()]
                      }))
                    }
                    getOptionLabel={(opt) => opt.name}
                    getOptionSubLabel={(opt) => opt.code}
                  />
                </div>

                {/* Catatan Umum Stock Opname */}
                <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 space-y-2">
                  <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    {isQc
                      ? "Catatan Pemeriksaan Mutu & Fisik Opname"
                      : "Catatan Pelaksanaan Stock Opname"}
                  </div>
                  <input
                    type="text"
                    value={form.notes}
                    onChange={(e) =>
                      setForm({ ...form, notes: e.target.value })
                    }
                    placeholder="Contoh: Stock opname rutin akhir bulan Unit Gudang 01..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>

                {/* Rincian Item Batch Opname */}
                <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        Rincian Item Batch Opname ({form.items.length} Baris) *
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        Sistem: {formItemsSummary.systemKg.toLocaleString("id-ID")} kg ({formItemsSummary.systemBags.toLocaleString("id-ID")} krg) •
                        Fisik: {formItemsSummary.physicalKg.toLocaleString("id-ID")} kg ({formItemsSummary.physicalBags.toLocaleString("id-ID")} krg) •{" "}
                        <span
                          className={
                            formItemsSummary.diffKg < 0 ||
                            formItemsSummary.diffBags < 0
                              ? "text-rose-600 font-semibold"
                              : formItemsSummary.diffKg > 0 ||
                                formItemsSummary.diffBags > 0
                              ? "text-sky-600 font-semibold"
                              : "text-emerald-600 font-semibold"
                          }
                        >
                          Selisih: {formatSignedNumber(formItemsSummary.diffKg, " kg")} (
                          {formatSignedNumber(formItemsSummary.diffBags, " krg")})
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!form.warehouse_unit_id}
                      onClick={addItemRow}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 disabled:opacity-40 cursor-pointer"
                    >
                      <Icon
                        icon="solar:add-circle-linear"
                        width="15"
                        height="15"
                      />
                      Tambah Baris
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {form.items.map((item, idx) => {
                      const sysB = Number(item.system_qty_bags) || 0;
                      const sysK = Number(item.system_qty_kg) || 0;
                      const phyB =
                        item.physical_qty_bags === ""
                          ? null
                          : Number(item.physical_qty_bags);
                      const phyK =
                        item.physical_qty_kg === ""
                          ? null
                          : Number(item.physical_qty_kg);
                      const rowDiffBags = phyB !== null ? phyB - sysB : null;
                      const rowDiffKg =
                        phyK !== null
                          ? Math.round((phyK - sysK) * 100) / 100
                          : null;

                      return (
                        <div
                          key={item._key}
                          className="p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-2.5"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <AsyncSearchableSelect
                              key={`stapel-${form.warehouse_unit_id}-${item._key}`}
                              label="Stapel (stapel_id)"
                              required
                              disabled={!form.warehouse_unit_id}
                              placeholder="Pilih Stapel..."
                              searchPlaceholder="Cari kode stapel..."
                              emptyText="Stapel tidak ditemukan pada unit gudang ini."
                              value={item.stapel_id}
                              selectedLabel={item.stapel_label}
                              fetchOptions={fetchStapelsInFormUnit}
                              onSelectOption={(opt) =>
                                updateItemRow(idx, (cur) => ({
                                  ...cur,
                                  stapel_id: opt ? String(opt.id) : "",
                                  stapel_label: opt
                                    ? opt.name
                                      ? `${opt.code} - ${opt.name}`
                                      : opt.code
                                    : "",
                                  stock_batch_id: "",
                                  stock_batch_label: "",
                                  commodity_id: "",
                                  commodity_label: "",
                                  packaging_type_id: "",
                                  packaging_type_label: "",
                                  unit_weight_kg: 0,
                                  system_qty_bags: "",
                                  system_qty_kg: "",
                                  physical_qty_bags: "",
                                  physical_qty_kg: ""
                                }))
                              }
                              getOptionLabel={(opt) =>
                                opt.name ? `${opt.code} - ${opt.name}` : opt.code
                              }
                              getOptionSubLabel={(opt) =>
                                `${Number(
                                  opt.current_stock_bags || 0
                                ).toLocaleString("id-ID")} krg`
                              }
                            />

                            <AsyncSearchableSelect
                              key={`batch-${item.stapel_id}-${item._key}`}
                              label="Batch Stok (stock_batch_id)"
                              required
                              disabled={!item.stapel_id}
                              placeholder="Pilih Batch Stok..."
                              searchPlaceholder="Cari kode batch..."
                              emptyText="Batch stok tidak ditemukan pada stapel ini."
                              value={item.stock_batch_id}
                              selectedLabel={item.stock_batch_label}
                              fetchOptions={(q) =>
                                fetchBatchesInStapel(item.stapel_id, q)
                              }
                              onSelectOption={(opt) => {
                                if (!opt) {
                                  updateItemRow(idx, (cur) => ({
                                    ...cur,
                                    stock_batch_id: "",
                                    stock_batch_label: "",
                                    commodity_id: "",
                                    commodity_label: "",
                                    packaging_type_id: "",
                                    packaging_type_label: "",
                                    unit_weight_kg: 0,
                                    system_qty_bags: "",
                                    system_qty_kg: "",
                                    physical_qty_bags: "",
                                    physical_qty_kg: ""
                                  }));
                                  return;
                                }

                                const bCode = pickText(
                                  opt,
                                  ["batch_code", "code"],
                                  ""
                                );
                                const cId = pickText(
                                  opt,
                                  ["commodity_id", "commodity.id"],
                                  ""
                                );
                                const cName = pickText(
                                  opt,
                                  ["commodity.name", "commodity_name"],
                                  "-"
                                );
                                const pId = pickText(
                                  opt,
                                  ["packaging_type_id", "packagingType.id"],
                                  ""
                                );
                                const pName = pickText(
                                  opt,
                                  ["packagingType.name", "packaging_type_name"],
                                  "-"
                                );
                                const sysBagsVal = Number(opt.qty_bags ?? 0);
                                const sysKgVal = Number(
                                  Number(opt.qty_kg ?? 0).toFixed(2)
                                );
                                const packWeight = Number(
                                  opt.packagingType?.weight_kg ||
                                    (sysBagsVal > 0
                                      ? sysKgVal / sysBagsVal
                                      : 0)
                                );

                                updateItemRow(idx, (cur) => ({
                                  ...cur,
                                  stock_batch_id: String(opt.id),
                                  stock_batch_label: `${bCode} (${cName})`,
                                  commodity_id: cId,
                                  commodity_label: cName,
                                  packaging_type_id: pId,
                                  packaging_type_label: pName,
                                  unit_weight_kg: packWeight,
                                  system_qty_bags: String(sysBagsVal),
                                  system_qty_kg: String(sysKgVal),
                                  physical_qty_bags: String(sysBagsVal),
                                  physical_qty_kg: String(sysKgVal)
                                }));
                              }}
                              getOptionLabel={(opt) =>
                                `${pickText(
                                  opt,
                                  ["batch_code", "code"],
                                  "-"
                                )} • ${pickText(opt, ["commodity.name"], "-")}`
                              }
                              getOptionSubLabel={(opt) =>
                                `${Number(opt.qty_bags || 0).toLocaleString(
                                  "id-ID"
                                )} krg / ${Number(opt.qty_kg || 0).toLocaleString(
                                  "id-ID"
                                )} kg`
                              }
                            />
                          </div>

                          {item.stock_batch_id && (
                            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 text-[11px]">
                              <div className="flex flex-wrap items-center gap-3">
                                <span>
                                  Komoditas:{" "}
                                  <strong className="text-slate-800 dark:text-slate-100">
                                    {item.commodity_label}
                                  </strong>
                                </span>
                                <span>
                                  Kemasan:{" "}
                                  <strong className="text-slate-800 dark:text-slate-100">
                                    {item.packaging_type_label}
                                  </strong>
                                </span>
                              </div>
                              <div className="font-mono text-slate-600 dark:text-slate-300">
                                Saldo Sistem:{" "}
                                <strong>
                                  {formatNumber(item.system_qty_bags, " karung")}
                                </strong>{" "}
                                ({formatNumber(item.system_qty_kg, " kg")})
                              </div>
                            </div>
                          )}

                          <div className="flex flex-wrap sm:flex-nowrap items-end gap-2.5">
                            <div className="w-32">
                              <label className="block text-xs font-medium mb-1">
                                Fisik Karung *
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="1"
                                required
                                value={item.physical_qty_bags}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  updateItemRow(idx, (cur) => {
                                    const numBags = Number(val);
                                    const autoWeight =
                                      val !== "" &&
                                      cur.unit_weight_kg > 0 &&
                                      !Number.isNaN(numBags) &&
                                      numBags >= 0
                                        ? String(
                                            Math.round(
                                              numBags * cur.unit_weight_kg * 100
                                            ) / 100
                                          )
                                        : cur.physical_qty_kg;
                                    return {
                                      ...cur,
                                      physical_qty_bags: val,
                                      physical_qty_kg: autoWeight
                                    };
                                  });
                                }}
                                placeholder="0"
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
                              />
                            </div>

                            <div className="w-36">
                              <label className="block text-xs font-medium mb-1">
                                Fisik Berat (Kg) *
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                required
                                value={item.physical_qty_kg}
                                onChange={(e) =>
                                  updateItemRow(idx, {
                                    physical_qty_kg: e.target.value
                                  })
                                }
                                placeholder="0.00"
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
                              />
                            </div>

                            <div className="w-40">
                              <label className="block text-xs font-medium mb-1">
                                Selisih (Otomatis)
                              </label>
                              <div
                                className={`px-3 py-2 rounded-lg border text-xs font-mono font-semibold truncate ${
                                  rowDiffBags === null || rowDiffKg === null
                                    ? "border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900 text-slate-400"
                                    : rowDiffBags === 0 && rowDiffKg === 0
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                                    : rowDiffBags < 0 || rowDiffKg < 0
                                    ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
                                    : "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-300"
                                }`}
                              >
                                {rowDiffBags === null || rowDiffKg === null
                                  ? "-"
                                  : rowDiffBags === 0 && rowDiffKg === 0
                                  ? "Sesuai (0)"
                                  : `${formatSignedNumber(
                                      rowDiffBags
                                    )} krg / ${formatSignedNumber(
                                      rowDiffKg
                                    )} kg`}
                              </div>
                            </div>

                            <div className="flex-1 min-w-[150px]">
                              <label className="block text-xs font-medium mb-1">
                                Alasan Penyesuaian / Catatan
                              </label>
                              <input
                                type="text"
                                value={item.adjustment_reason}
                                onChange={(e) =>
                                  updateItemRow(idx, {
                                    adjustment_reason: e.target.value
                                  })
                                }
                                placeholder="Contoh: Susut alami / Karung rusak..."
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs"
                              />
                            </div>

                            {form.items.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeItemRow(idx)}
                                title="Hapus baris"
                                className="px-2.5 py-2 rounded-lg text-xs font-medium bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-950/50 dark:text-red-300 cursor-pointer"
                              >
                                <Icon
                                  icon="solar:trash-bin-trash-linear"
                                  width="16"
                                  height="16"
                                />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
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

        {/* Modal Konfirmasi Posting Penyesuaian Stok */}
        {canApprove && postTarget && (
          <div
            onClick={() => !posting && setPostTarget(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 shadow-xl space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Icon icon="solar:check-read-linear" width="22" height="22" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Posting Penyesuaian Stock Opname?
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Dokumen{" "}
                    <strong className="font-mono text-slate-800 dark:text-slate-200">
                      {resolveDocNumber(postTarget)}
                    </strong>{" "}
                    akan diposting. Saldo batch stok, stapel, dan unit gudang akan langsung disesuaikan ke hasil hitung fisik secara permanen.
                  </p>
                </div>
              </div>

              <label className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireDocInput}
                  onChange={(e) => setRequireDocInput(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span>
                  Wajibkan scan Berita Acara TTD Kagud sudah terunggah sebelum posting
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={posting}
                  onClick={() => setPostTarget(null)}
                  className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={posting}
                  onClick={handleConfirmPost}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
                >
                  {posting ? "Memposting..." : "Ya, Posting Penyesuaian"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Batalkan Dokumen */}
        {canApprove && cancelTarget && (
          <div
            onClick={() => !cancelling && setCancelTarget(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-sm p-6 shadow-xl space-y-4"
            >
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Batalkan Stock Opname?
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Dokumen{" "}
                  <strong className="font-mono text-slate-800 dark:text-slate-200">
                    {resolveDocNumber(cancelTarget)}
                  </strong>{" "}
                  akan diubah menjadi <strong>CANCELLED</strong>.
                </p>
              </div>

              <form onSubmit={handleConfirmCancel} className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium mb-1">
                    Alasan Pembatalan
                  </label>
                  <textarea
                    rows={2}
                    value={cancelReasonInput}
                    onChange={(e) => setCancelReasonInput(e.target.value)}
                    placeholder="Opsional: alasan pembatalan..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={cancelling}
                    onClick={() => setCancelTarget(null)}
                    className="px-4 py-2 rounded-lg font-medium border border-slate-200 dark:border-slate-800 cursor-pointer"
                  >
                    Tutup
                  </button>
                  <button
                    type="submit"
                    disabled={cancelling}
                    className="px-4 py-2 rounded-lg font-semibold bg-amber-600 hover:bg-amber-700 text-white cursor-pointer disabled:opacity-50"
                  >
                    {cancelling ? "Membatalkan..." : "Ya, Batalkan"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Konfirmasi Hapus Custom */}
        {canDelete && !isSecurity && deleteTarget && (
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
                    Hapus Dokumen Opname?
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Dokumen{" "}
                    <strong className="text-slate-800 dark:text-slate-200">
                      {resolveDocNumber(deleteTarget)}
                    </strong>{" "}
                    akan dihapus. Tindakan ini tidak dapat dibatalkan.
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

        {/* Modal Detail Stock Opname */}
        {detailRow && (
          <div
            onClick={() => setDetailRow(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-3xl p-6 shadow-xl space-y-5 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {resolveDocNumber(detailRow)}
                    </span>
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        STATUS_BADGE_MAP[
                          String(detailRow.status || "DRAFT").toUpperCase()
                        ] || "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {String(detailRow.status || "DRAFT").toUpperCase()}
                    </span>
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        APPROVAL_BADGE_MAP[
                          String(
                            detailRow.approval_status || "PENDING"
                          ).toUpperCase()
                        ] || "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {String(
                        detailRow.approval_status || "PENDING"
                      ).toUpperCase()}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold mt-0.5">
                    Stock Opname — {resolveUnitLabel(detailRow)}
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

              {/* Banner Alur Dokumen TTD Kagud */}
              {(canPrintDoc || detailSignedDocUrl) && (
                <div className="p-3.5 rounded-xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Berita Acara Stock Opname (TTD Kagud)
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {detailSignedDocUrl
                          ? `Dokumen terunggah: ${
                              detailRow.approved_doc_name ||
                              "Berita Acara Opname"
                            } (${formatDateTime(
                              detailRow.approved_doc_uploaded_at
                            )})`
                          : "Cetak / simpan PDF Berita Acara, minta TTD Kagud, lalu unggah kembali untuk approval."}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {canPrintDoc && (
                        <button
                          type="button"
                          disabled={downloadingId === detailRow.id}
                          onClick={(e) => handleDownloadApprovalDoc(detailRow, e)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <Icon
                            icon="solar:printer-linear"
                            width="15"
                            height="15"
                          />
                          Unduh Berita Acara PDF
                        </button>
                      )}

                      {detailSignedDocUrl && (
                        <a
                          href={detailSignedDocUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                        >
                          <Icon
                            icon="solar:document-check-linear"
                            width="15"
                            height="15"
                          />
                          Lihat File TTD
                        </a>
                      )}

                      {canApprove &&
                        String(detailRow.status || "DRAFT").toUpperCase() ===
                          "DRAFT" &&
                        String(
                          detailRow.approval_status || "PENDING"
                        ).toUpperCase() !== "APPROVED" && (
                          <button
                            type="button"
                            onClick={(e) =>
                              openApproveUploadModal(detailRow, e)
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 cursor-pointer"
                          >
                            <Icon
                              icon="solar:upload-minimalistic-linear"
                              width="15"
                              height="15"
                            />
                            Upload TTD Kagud
                          </button>
                        )}

                      {canApprove &&
                        String(
                          detailRow.approval_status || "PENDING"
                        ).toUpperCase() === "APPROVED" &&
                        String(detailRow.status || "DRAFT").toUpperCase() ===
                          "DRAFT" && (
                          <button
                            type="button"
                            disabled={posting}
                            onClick={(e) => {
                              const target = detailRow;
                              setDetailRow(null);
                              openPostModal(target, e);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                          >
                            <Icon
                              icon="solar:check-read-linear"
                              width="15"
                              height="15"
                            />
                            Posting Penyesuaian
                          </button>
                        )}
                    </div>
                  </div>

                  {/* Upload Susulan / Ganti Bukti TTD Langsung */}
                  {canApprove && (
                    <form
                      onSubmit={handleUploadApprovedDoc}
                      className="pt-2.5 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={(e) =>
                          setDocUploadFile(e.target.files?.[0] || null)
                        }
                        className="text-[11px] max-w-[230px] file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-[11px] file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                      />
                      <button
                        type="submit"
                        disabled={!docUploadFile || uploadingDoc}
                        className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-40 cursor-pointer"
                      >
                        {uploadingDoc ? "Mengunggah..." : "Unggah Bukti File"}
                      </button>
                    </form>
                  )}

                  {detailSignedDocUrl &&
                    isImageFile(
                      detailRow.approved_doc_name ||
                        detailRow.approved_doc_url
                    ) && (
                      <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800">
                        <a
                          href={detailSignedDocUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-block group"
                        >
                          <img
                            src={detailSignedDocUrl}
                            alt={
                              detailRow.approved_doc_name ||
                              "Berita Acara Opname"
                            }
                            className="max-h-48 rounded-lg border border-slate-200 dark:border-slate-700 object-contain bg-white dark:bg-slate-950 group-hover:opacity-90 transition-opacity"
                          />
                        </a>
                      </div>
                    )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-t border-slate-100 dark:border-slate-800 pt-3.5">
                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">
                    Kancab, Kompleks &amp; Unit Gudang
                  </div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {resolveUnitLabel(detailRow)} •{" "}
                    {resolveComplexLabel(detailRow)}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {resolveBranchLabel(detailRow)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">
                    Tanggal Opname &amp; Petugas Pemroses
                  </div>
                  <div className="font-mono font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {formatDateOnly(detailRow.opname_date)} •{" "}
                    {resolveProcessorLabel(detailRow)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">
                    Persetujuan Kagud &amp; Waktu Posting
                  </div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    ACC: {resolveApproverLabel(detailRow)}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {detailRow.posted_at
                      ? `Posted: ${formatDateTime(
                          detailRow.posted_at
                        )} (${pickText(detailRow, ["poster.name"], "-")})`
                      : "Belum diposting ke saldo stok"}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">
                    Ringkasan Fisik &amp; Selisih
                  </div>
                  <div className="font-mono font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5">
                    Fisik: {formatNumber(detailTotals.physicalKg, " kg")} (
                    {formatNumber(detailTotals.physicalBags, " krg")})
                  </div>
                  <div
                    className={`font-mono text-[11px] font-semibold ${
                      detailTotals.diffKg < 0 || detailTotals.diffBags < 0
                        ? "text-rose-600"
                        : detailTotals.diffKg > 0 || detailTotals.diffBags > 0
                        ? "text-sky-600"
                        : "text-emerald-600"
                    }`}
                  >
                    Selisih: {formatSignedNumber(detailTotals.diffKg, " kg")} (
                    {formatSignedNumber(detailTotals.diffBags, " krg")})
                  </div>
                </div>

                {detailRow.notes && (
                  <div className="sm:col-span-2 p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                    <div className="text-[11px] text-slate-400">
                      Catatan Pelaksanaan Stock Opname
                    </div>
                    <div className="text-slate-700 dark:text-slate-200 mt-0.5">
                      {detailRow.notes}
                    </div>
                  </div>
                )}

                {detailRow.approval_notes && (
                  <div className="sm:col-span-2 p-2.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/60">
                    <div className="text-[11px] text-sky-600 dark:text-sky-400 font-semibold">
                      Catatan Approval Kagud
                    </div>
                    <div className="text-slate-700 dark:text-slate-200 mt-0.5">
                      {detailRow.approval_notes}
                    </div>
                  </div>
                )}

                <div className="sm:col-span-2 flex justify-between items-center text-[11px] text-slate-400 px-1">
                  <span>Diperbarui</span>
                  <span>
                    {formatDateTime(
                      detailRow.updated_at || detailRow.created_at
                    )}
                  </span>
                </div>
              </div>

              {/* Rincian Item */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-3.5 space-y-2.5">
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Rincian Batch Stock Opname ({detailItems.length})
                </h4>

                {loadingDetail ? (
                  <div className="py-5 text-center text-xs text-slate-400">
                    Memuat rincian opname...
                  </div>
                ) : detailItems.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-400 text-center">
                    Belum ada rincian item pada dokumen Stock Opname ini.
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden max-h-60 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase text-slate-500">
                        <tr>
                          <th className="py-2 px-3">Batch &amp; Stapel</th>
                          <th className="py-2 px-3">Komoditas &amp; Kemasan</th>
                          <th className="py-2 px-3 text-right">Sistem</th>
                          <th className="py-2 px-3 text-right">Fisik</th>
                          <th className="py-2 px-3 text-right">Selisih</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {detailItems.map((it, i) => {
                          const db = Number(it.diff_qty_bags ?? 0);
                          const dk = Number(it.diff_qty_kg ?? 0);
                          return (
                            <tr key={it.id || i}>
                              <td className="py-2 px-3 font-mono whitespace-nowrap">
                                <div className="font-semibold text-indigo-600 dark:text-indigo-400">
                                  {pickText(
                                    it,
                                    ["stockBatch.batch_code"],
                                    "-"
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  Stapel: {pickText(it, ["stapel.code"], "-")}
                                </div>
                              </td>
                              <td className="py-2 px-3">
                                <div className="font-medium text-slate-800 dark:text-slate-100">
                                  {pickText(it, ["commodity.name"], "-")}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {pickText(it, ["packagingType.name"], "-")}
                                  {it.adjustment_reason
                                    ? ` • ${it.adjustment_reason}`
                                    : ""}
                                </div>
                              </td>
                              <td className="py-2 px-3 font-mono text-right text-slate-500 whitespace-nowrap">
                                <div>
                                  {formatNumber(it.system_qty_kg ?? 0, " kg")}
                                </div>
                                <div className="text-[10px]">
                                  {formatNumber(
                                    it.system_qty_bags ?? 0,
                                    " krg"
                                  )}
                                </div>
                              </td>
                              <td className="py-2 px-3 font-mono text-right font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                                <div>
                                  {formatNumber(it.physical_qty_kg ?? 0, " kg")}
                                </div>
                                <div className="text-[10px] font-normal text-slate-500">
                                  {formatNumber(
                                    it.physical_qty_bags ?? 0,
                                    " krg"
                                  )}
                                </div>
                              </td>
                              <td
                                className={`py-2 px-3 font-mono text-right font-semibold whitespace-nowrap ${
                                  dk < 0 || db < 0
                                    ? "text-rose-600 dark:text-rose-400"
                                    : dk > 0 || db > 0
                                    ? "text-sky-600 dark:text-sky-400"
                                    : "text-emerald-600 dark:text-emerald-400"
                                }`}
                              >
                                <div>{formatSignedNumber(dk, " kg")}</div>
                                <div className="text-[10px]">
                                  {formatSignedNumber(db, " krg")}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {String(detailRow.status || "DRAFT").toUpperCase() ===
                  "DRAFT" && (
                  <>
                    {canEdit && !isSecurity && (
                      <button
                        type="button"
                        onClick={(e) => {
                          const target = detailRow;
                          setDetailRow(null);
                          openEditModal(target, e);
                        }}
                        className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-50 text-amber-700 hover:bg-amber-100 cursor-pointer"
                      >
                        {String(
                          detailRow.approval_status || ""
                        ).toUpperCase() === "REJECTED"
                          ? "Revisi Dokumen"
                          : isQc || isWeighClerk
                          ? "Input Fisik"
                          : "Edit Dokumen"}
                      </button>
                    )}

                    {canApprove && (
                      <button
                        type="button"
                        onClick={(e) => {
                          const target = detailRow;
                          setDetailRow(null);
                          openCancelModal(target, e);
                        }}
                        className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                      >
                        Batalkan
                      </button>
                    )}
                  </>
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
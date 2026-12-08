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

const ENDPOINT = "/stock-mutations";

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

const MUTATION_TYPE_OPTIONS = [
  { value: "STAPEL_TO_STAPEL", label: "Antar Stapel (STAPEL_TO_STAPEL)" },
  { value: "ZONE_TRANSFER", label: "Pindah Zona (ZONE_TRANSFER)" },
  { value: "FUMIGATION_MOVE", label: "Mutasi Fumigasi (FUMIGATION_MOVE)" },
  { value: "QC_MOVE", label: "Mutasi QC (QC_MOVE)" }
];

const MUTATION_TYPE_SHORT_LABEL = {
  STAPEL_TO_STAPEL: "Antar Stapel",
  ZONE_TRANSFER: "Pindah Zona",
  FUMIGATION_MOVE: "Mutasi Fumigasi",
  QC_MOVE: "Mutasi QC"
};

const MUTATION_TYPE_BADGE_MAP = {
  STAPEL_TO_STAPEL:
    "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
  ZONE_TRANSFER:
    "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
  FUMIGATION_MOVE:
    "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300",
  QC_MOVE:
    "bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300"
};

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

const getMutationTotals = (row) => {
  const items = Array.isArray(row?.items) ? row.items : [];
  let totalBags = 0;
  let totalKg = 0;

  for (const it of items) {
    const b = Number(it.qty_bags);
    const w = Number(it.net_weight_kg);
    if (!Number.isNaN(b)) totalBags += b;
    if (!Number.isNaN(w)) totalKg += w;
  }

  return {
    itemCount: items.length,
    totalBags,
    totalKg: Math.round(totalKg * 100) / 100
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
  source_stapel_id: "",
  source_stapel_label: "",
  source_batch_id: "",
  source_batch_label: "",
  available_bags: null,
  available_kg: null,
  unit_weight_kg: 0,
  target_stapel_id: "",
  target_stapel_label: "",
  commodity_id: "",
  commodity_label: "",
  packaging_type_id: "",
  packaging_type_label: "",
  target_batch_code: "",
  qty_bags: "",
  net_weight_kg: "",
  remarks: ""
});

const createEmptyForm = () => ({
  doc_number: "",
  complex_id: "",
  complex_name: "",
  warehouse_unit_id: "",
  warehouse_unit_name: "",
  mutation_type: "STAPEL_TO_STAPEL",
  mutation_date: getTodayLocalDate(),
  reason: "",
  items: [createEmptyItemRow()]
});

export default function StockMutationIndexPage() {
  const { permissions } = useContext(AuthContext);
  const { canCreate, canEdit, canDelete, canApprove } =
    permissions.getModuleAccess("stock_mutations");
  const isQc = Boolean(permissions?.isQc);
  const isWeighClerk = Boolean(permissions?.isWeighClerk);
  const isSecurity = Boolean(permissions?.isSecurity);
  const isComplexScoped = Boolean(permissions?.scopedComplexId);
  const isUnitScoped = Boolean(permissions?.scopedUnitId);

  const canCreateDoc = Boolean(canCreate && !isQc && !isSecurity);
  const canEditDoc = Boolean(canEdit && !isQc && !isSecurity);
  const canDeleteDoc = Boolean(canDelete && !isQc && !isSecurity);
  const canApproveDoc = Boolean(canApprove && !isQc && !isSecurity);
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
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [complexFilterId, setComplexFilterId] = useState("");
  const [complexFilterName, setComplexFilterName] = useState("");
  const [unitFilterId, setUnitFilterId] = useState("");
  const [unitFilterName, setUnitFilterName] = useState("");
  const [mutationFrom, setMutationFrom] = useState("");
  const [mutationTo, setMutationTo] = useState("");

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

  const fetchMutations = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = { page, limit };
      if (searchQuery) params.search = searchQuery;
      if (statusFilter !== "ALL") params.status = statusFilter;
      if (approvalFilter !== "ALL") params.approval_status = approvalFilter;
      if (typeFilter !== "ALL") params.mutation_type = typeFilter;
      if (complexFilterId) params.complex_id = complexFilterId;
      if (unitFilterId) params.warehouse_unit_id = unitFilterId;
      if (mutationFrom) params.mutation_from = mutationFrom;
      if (mutationTo) params.mutation_to = mutationTo;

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
          "Gagal memuat data Mutasi Stok dari server."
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
    typeFilter,
    complexFilterId,
    unitFilterId,
    mutationFrom,
    mutationTo
  ]);

  useEffect(() => {
    fetchMutations();
  }, [fetchMutations]);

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

  // Cetak / Print Preview Dokumen Mutasi Stok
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
      const mType = String(
        fullDoc.mutation_type || "STAPEL_TO_STAPEL"
      ).toUpperCase();
      const mTypeLabel = MUTATION_TYPE_SHORT_LABEL[mType]
        ? `${MUTATION_TYPE_SHORT_LABEL[mType]} (${mType})`
        : mType;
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
      const { totalBags, totalKg } = getMutationTotals(fullDoc);

      const subtitleText = [complexName, unitName]
        .filter((v) => v && v !== "-")
        .join(" — ");

      const itemRowsHtml =
        items.length > 0
          ? items
              .map(
                (it, i) => `
              <tr>
                <td style="text-align:center;">${i + 1}</td>
                <td style="font-family:monospace;font-weight:600;">${escapeHtml(
                  pickText(it, ["sourceBatch.batch_code"], "-")
                )}</td>
                <td style="font-family:monospace;">${escapeHtml(
                  pickText(it, ["sourceStapel.code"], "-")
                )}</td>
                <td style="font-family:monospace;font-weight:600;">${escapeHtml(
                  pickText(it, ["targetStapel.code"], "-")
                )}</td>
                <td>
                  <strong>${escapeHtml(
                    pickText(it, ["commodity.name"], "-")
                  )}</strong><br/>
                  <span style="font-size:10px;color:#555;">${escapeHtml(
                    pickText(it, ["packagingType.name"], "-")
                  )}</span>
                </td>
                <td style="font-family:monospace;">${escapeHtml(
                  it.target_batch_code ||
                    pickText(it, ["sourceBatch.batch_code"], "-")
                )}</td>
                <td>${escapeHtml(pickText(it, ["remarks"], "-"))}</td>
                <td style="text-align:right;">${escapeHtml(
                  formatNumber(it.qty_bags ?? 0)
                )}</td>
                <td style="text-align:right;font-weight:700;">${escapeHtml(
                  formatNumber(it.net_weight_kg ?? 0)
                )}</td>
              </tr>`
              )
              .join("")
          : `
              <tr>
                <td style="text-align:center;">1</td>
                <td>-</td>
                <td>-</td>
                <td>-</td>
                <td>Sesuai rincian mutasi</td>
                <td>-</td>
                <td>-</td>
                <td style="text-align:right;">${escapeHtml(
                  formatNumber(totalBags)
                )}</td>
                <td style="text-align:right;font-weight:700;">${escapeHtml(
                  formatNumber(totalKg)
                )}</td>
              </tr>`;

      const html = `
        <!DOCTYPE html>
        <html lang="id">
        <head>
          <meta charset="UTF-8" />
          <title>Mutasi Stok - ${escapeHtml(docNo)}</title>
          <style>
            @page { size: A4 portrait; margin: 14mm; }
            body { font-family: Arial, Helvetica, sans-serif; color: #1e293b; font-size: 11px; line-height: 1.45; margin: 0; }
            .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; }
            .title { font-size: 15px; font-weight: 800; letter-spacing: 0.3px; margin: 0; text-transform: uppercase; color: #0f172a; }
            .subtitle { font-size: 11px; color: #475569; margin: 2px 0 0; }
            .badge { display: inline-block; padding: 3px 8px; border: 1px solid #0f172a; font-weight: 700; font-size: 10px; border-radius: 4px; color: #0f172a; }
            .meta-grid { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 11px; }
            .meta-grid td { padding: 3.5px 0; vertical-align: top; }
            .meta-label { color: #64748b; width: 104px; white-space: nowrap; }
            .meta-label-right { color: #64748b; width: 96px; padding-left: 14px !important; white-space: nowrap; }
            .meta-sep { color: #64748b; width: 10px; text-align: center; }
            .meta-val { font-weight: 600; color: #0f172a; }
            table.items { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
            table.items th, table.items td { border: 1px solid #cbd5e1; padding: 6px 7px; }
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
              <h1 class="title">DOKUMEN MUTASI STOK INTERNAL (STOCK MUTATION)</h1>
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
              <td class="meta-label">Unit Gudang</td>
              <td class="meta-sep">:</td>
              <td class="meta-val">${escapeHtml(unitName)}</td>
              <td class="meta-label-right">Tanggal Mutasi</td>
              <td class="meta-sep">:</td>
              <td className="meta-val">${escapeHtml(
                formatDateOnly(fullDoc.mutation_date)
              )}</td>
            </tr>
            <tr>
              <td class="meta-label">Kompleks Gudang</td>
              <td class="meta-sep">:</td>
              <td class="meta-val">${escapeHtml(complexName)}</td>
              <td class="meta-label-right">Jenis Mutasi</td>
              <td class="meta-sep">:</td>
              <td className="meta-val">${escapeHtml(mTypeLabel)}</td>
            </tr>
            <tr>
              <td class="meta-label">Petugas Pemroses</td>
              <td class="meta-sep">:</td>
              <td class="meta-val">${escapeHtml(processorName)}</td>
              <td class="meta-label-right">Waktu Posting</td>
              <td class="meta-sep">:</td>
              <td className="meta-val">${escapeHtml(postedDisplay)}</td>
            </tr>
          </table>

          <table class="items">
            <thead>
              <tr>
                <th style="width:28px;text-align:center;">NO</th>
                <th>BATCH ASAL</th>
                <th>STAPEL ASAL</th>
                <th>STAPEL TUJUAN</th>
                <th>KOMODITI &amp; KEMASAN</th>
                <th>BATCH TUJUAN</th>
                <th>KETERANGAN</th>
                <th style="text-align:right;">KARUNG</th>
                <th style="text-align:right;">NETTO (KG)</th>
              </tr>
            </thead>
            <tbody>${itemRowsHtml}</tbody>
            <tfoot>
              <tr>
                <td colspan="7" style="text-align:right;">TOTAL KESELURUHAN</td>
                <td style="text-align:right;">${escapeHtml(
                  formatNumber(totalBags)
                )}</td>
                <td style="text-align:right;">${escapeHtml(
                  formatNumber(totalKg)
                )}</td>
              </tr>
            </tfoot>
          </table>

          <div class="notes-box">
            <strong>Alasan / Keterangan Mutasi:</strong> ${escapeHtml(
              fullDoc.reason || "-"
            )}<br/>
            <strong>Catatan Persetujuan Kagud:</strong> ${escapeHtml(
              fullDoc.approval_notes || "-"
            )}
          </div>

          <table class="sign-grid">
            <tr>
              <td>Disiapkan Oleh,<br/>Petugas Gudang / Timbang</td>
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
            )} • Unggah kembali dokumen bertanda tangan Kagud untuk mengubah status ACC menjadi APPROVED.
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
        message: err.message || "Gagal menyiapkan dokumen cetak Mutasi Stok."
      });
    } finally {
      setDownloadingId(null);
    }
  };

  // Buka Modal Upload Dokumen TTD Kagud / Proses ACC
  const openApproveUploadModal = (row, e) => {
    e?.stopPropagation();
    if (!canApproveDoc) return;
    setApproveTarget(row);
    setApprovalStatusInput("APPROVED");
    setSignedFile(null);
    setApprovalNotes(row.approval_notes || "");
    setPostImmediatelyInput(false);
  };

  const handleConfirmUploadApproval = async (e) => {
    e.preventDefault();
    if (!approveTarget || !canApproveDoc) return;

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
              ? `Mutasi "${docNo}" di-ACC (APPROVED) dan langsung diposting.`
              : `Persetujuan "${docNo}" berhasil disimpan (APPROVED).`
            : `Dokumen "${docNo}" ditolak (REJECTED).`
      });
      setApproveTarget(null);
      setSignedFile(null);
      setApprovalNotes("");
      if (detailRow?.id === approveTarget.id) {
        setDetailRow(null);
      }
      await fetchMutations();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal memproses persetujuan Mutasi Stok."
      });
    } finally {
      setUploadingApproval(false);
    }
  };

  // Upload / Ganti File Bukti ACC dari Modal Detail
  const handleUploadApprovedDoc = async (e) => {
    e.preventDefault();
    if (!detailRow || !docUploadFile || !canApproveDoc) return;

    setUploadingDoc(true);
    try {
      const fd = new FormData();
      fd.append("document_file", docUploadFile);

      const res = await api.post(
        `${ENDPOINT}/${detailRow.id}/upload-doc`,
        fd
      );

      const updated = res.data?.data || {};
      setDetailRow((prev) => (prev ? { ...prev, ...updated } : updated));
      setDocUploadFile(null);
      setFeedback({
        type: "success",
        message: "Dokumen bukti TTD Kagud berhasil diunggah."
      });
      await fetchMutations();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal mengunggah dokumen bukti TTD Kagud."
      });
    } finally {
      setUploadingDoc(false);
    }
  };

  // Posting Stok
  const openPostModal = (row, e) => {
    e?.stopPropagation();
    if (!canApproveDoc) return;
    setPostTarget(row);
    setRequireDocInput(false);
  };

  const handleConfirmPost = async () => {
    if (!postTarget || !canApproveDoc) return;
    const docNo = resolveDocNumber(postTarget);

    setPosting(true);
    setFeedback({ type: "", message: "" });
    try {
      await api.post(`${ENDPOINT}/${postTarget.id}/post`, {
        require_doc: requireDocInput
      });

      setFeedback({
        type: "success",
        message: `Mutasi Stok "${docNo}" berhasil di-POSTED dan stok stapel asal/tujuan telah diperbarui.`
      });

      if (detailRow?.id === postTarget.id) setDetailRow(null);
      setPostTarget(null);
      await fetchMutations();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal memposting transaksi Mutasi Stok."
      });
    } finally {
      setPosting(false);
    }
  };

  // Batalkan Transaksi
  const openCancelModal = (row, e) => {
    e?.stopPropagation();
    if (!canEditDoc) return;
    setCancelTarget(row);
    setCancelReasonInput("");
  };

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    if (!cancelTarget || !canEditDoc) return;
    const docNo = resolveDocNumber(cancelTarget);

    setCancelling(true);
    setFeedback({ type: "", message: "" });
    try {
      await api.patch(`${ENDPOINT}/${cancelTarget.id}/cancel`, {
        reason: cancelReasonInput.trim() || undefined
      });

      setFeedback({
        type: "success",
        message: `Dokumen Mutasi "${docNo}" berhasil dibatalkan (CANCELLED).`
      });

      if (detailRow?.id === cancelTarget.id) setDetailRow(null);
      setCancelTarget(null);
      await fetchMutations();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal membatalkan transaksi Mutasi Stok."
      });
    } finally {
      setCancelling(false);
    }
  };

  const pageSummary = useMemo(() => {
    let totalKg = 0;
    let totalBags = 0;
    let pendingCount = 0;

    for (const r of rows) {
      const { totalKg: kg, totalBags: bags } = getMutationTotals(r);
      totalKg += kg;
      totalBags += bags;
      if (String(r.approval_status || "PENDING").toUpperCase() === "PENDING") {
        pendingCount += 1;
      }
    }

    return {
      totalKg: Math.round(totalKg * 100) / 100,
      totalBags,
      pendingCount
    };
  }, [rows]);

  const formItemsSummary = useMemo(() => {
    const items = Array.isArray(form.items) ? form.items : [];
    let totalKg = 0;
    let totalBags = 0;
    for (const it of items) {
      totalKg += Number(it.net_weight_kg) || 0;
      totalBags += Number(it.qty_bags) || 0;
    }
    return {
      totalKg: Math.round(totalKg * 100) / 100,
      totalBags
    };
  }, [form.items]);

  const openAddModal = () => {
    if (!canCreateDoc) return;
    setEditingId(null);
    setForm({
      ...createEmptyForm(),
      complex_id: complexFilterId || permissions?.scopedComplexId || "",
      complex_name: complexFilterName || "",
      warehouse_unit_id: unitFilterId || permissions?.scopedUnitId || "",
      warehouse_unit_name: unitFilterName || ""
    });
    setFeedback({ type: "", message: "" });
    setFormOpen(true);
  };

  const openEditModal = async (row, e) => {
    e?.stopPropagation();
    if (!canEditDoc) return;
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
            const srcStapelCode = pickText(it, ["sourceStapel.code"], "");
            const srcStapelName = pickText(it, ["sourceStapel.name"], "");
            const tgtStapelCode = pickText(it, ["targetStapel.code"], "");
            const tgtStapelName = pickText(it, ["targetStapel.name"], "");
            const batchCode = pickText(it, ["sourceBatch.batch_code"], "");
            const commName = pickText(it, ["commodity.name"], "-");
            const packName = pickText(it, ["packagingType.name"], "-");
            const unitWeight = Number(it.packagingType?.weight_kg || 0);

            return {
              _key:
                it.id ||
                `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              source_stapel_id: pickText(
                it,
                ["source_stapel_id", "sourceStapel.id"],
                ""
              ),
              source_stapel_label: srcStapelName
                ? `${srcStapelCode} - ${srcStapelName}`
                : srcStapelCode,
              source_batch_id: pickText(
                it,
                ["source_batch_id", "sourceBatch.id"],
                ""
              ),
              source_batch_label: batchCode
                ? `${batchCode} (${commName})`
                : "",
              available_bags:
                it.sourceBatch?.qty_bags !== undefined
                  ? Number(it.sourceBatch.qty_bags)
                  : null,
              available_kg:
                it.sourceBatch?.qty_kg !== undefined
                  ? Number(it.sourceBatch.qty_kg)
                  : null,
              unit_weight_kg: unitWeight,
              target_stapel_id: pickText(
                it,
                ["target_stapel_id", "targetStapel.id"],
                ""
              ),
              target_stapel_label: tgtStapelName
                ? `${tgtStapelCode} - ${tgtStapelName}`
                : tgtStapelCode,
              commodity_id: pickText(
                it,
                ["commodity_id", "commodity.id"],
                ""
              ),
              commodity_label: commName,
              packaging_type_id: pickText(
                it,
                ["packaging_type_id", "packagingType.id"],
                ""
              ),
              packaging_type_label: packName,
              target_batch_code: pickText(it, ["target_batch_code"], ""),
              qty_bags:
                it.qty_bags !== undefined && it.qty_bags !== null
                  ? String(it.qty_bags)
                  : "",
              net_weight_kg:
                it.net_weight_kg !== undefined && it.net_weight_kg !== null
                  ? String(it.net_weight_kg)
                  : "",
              remarks: pickText(it, ["remarks"], "")
            };
          })
        : [createEmptyItemRow()];

    setForm({
      doc_number: pickText(fullRow, ["doc_number"], ""),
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
      mutation_type: String(
        fullRow.mutation_type || "STAPEL_TO_STAPEL"
      ).toUpperCase(),
      mutation_date: fullRow.mutation_date
        ? String(fullRow.mutation_date).slice(0, 10)
        : getTodayLocalDate(),
      reason: pickText(fullRow, ["reason"], ""),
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
    if (editingId ? !canEditDoc : !canCreateDoc) return;
    setFeedback({ type: "", message: "" });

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
        message: "Nomor dokumen mutasi tidak boleh kosong saat edit."
      });
      return;
    }

    for (let i = 0; i < form.items.length; i += 1) {
      const it = form.items[i];
      const num = i + 1;
      if (!it.source_stapel_id) {
        setFeedback({
          type: "error",
          message: `Item ke-${num}: Stapel asal wajib dipilih.`
        });
        return;
      }
      if (!it.source_batch_id) {
        setFeedback({
          type: "error",
          message: `Item ke-${num}: Batch stok asal wajib dipilih.`
        });
        return;
      }
      if (!it.target_stapel_id) {
        setFeedback({
          type: "error",
          message: `Item ke-${num}: Stapel tujuan wajib dipilih.`
        });
        return;
      }
      if (it.source_stapel_id === it.target_stapel_id) {
        setFeedback({
          type: "error",
          message: `Item ke-${num}: Stapel asal dan stapel tujuan tidak boleh sama.`
        });
        return;
      }
      if (!it.commodity_id || !it.packaging_type_id) {
        setFeedback({
          type: "error",
          message: `Item ke-${num}: Data komoditas/kemasan dari batch asal belum lengkap.`
        });
        return;
      }
      if (!Number.isInteger(Number(it.qty_bags)) || Number(it.qty_bags) <= 0) {
        setFeedback({
          type: "error",
          message: `Item ke-${num}: Jumlah kemasan (karung) harus bilangan bulat > 0.`
        });
        return;
      }
      if (
        Number.isNaN(Number(it.net_weight_kg)) ||
        Number(it.net_weight_kg) <= 0
      ) {
        setFeedback({
          type: "error",
          message: `Item ke-${num}: Berat bersih (kg) harus angka > 0.`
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
      complex_id: form.complex_id,
      warehouse_unit_id: form.warehouse_unit_id,
      mutation_type: form.mutation_type,
      mutation_date: form.mutation_date,
      reason: form.reason.trim() || null,
      ...(actorId ? { processed_by: actorId } : {}),
      items: form.items.map((it) => ({
        source_batch_id: it.source_batch_id,
        source_stapel_id: it.source_stapel_id,
        target_stapel_id: it.target_stapel_id,
        commodity_id: it.commodity_id,
        packaging_type_id: it.packaging_type_id,
        target_batch_code: it.target_batch_code.trim()
          ? it.target_batch_code.trim().toUpperCase()
          : null,
        qty_bags: Number(it.qty_bags),
        net_weight_kg: Number(it.net_weight_kg),
        remarks: it.remarks.trim() || null
      }))
    };

    try {
      if (editingId) {
        await api.put(`${ENDPOINT}/${editingId}`, payload);
        setFeedback({
          type: "success",
          message: `Dokumen Mutasi Stok "${payload.doc_number}" berhasil diubah.`
        });
      } else {
        const res = await api.post(ENDPOINT, payload);
        const createdDoc =
          res.data?.data?.doc_number || payload.doc_number || "";
        setFeedback({
          type: "success",
          message: `Mutasi Stok ${
            createdDoc ? `"${createdDoc}" ` : ""
          }berhasil dibuat. Unduh PDF formulir untuk TTD Kagud.`
        });
      }
      setFormOpen(false);
      await fetchMutations();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menyimpan transaksi Mutasi Stok."
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openDeleteConfirm = (row, e) => {
    e?.stopPropagation();
    if (!canDeleteDoc) return;
    setDeleteTarget(row);
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !canDeleteDoc) return;
    const label = resolveDocNumber(deleteTarget);

    setDeleting(true);
    setFeedback({ type: "", message: "" });
    try {
      await api.delete(`${ENDPOINT}/${deleteTarget.id}`);
      setFeedback({
        type: "success",
        message: `Dokumen Mutasi "${label}" berhasil dihapus.`
      });
      if (detailRow?.id === deleteTarget.id) setDetailRow(null);
      setDeleteTarget(null);
      await fetchMutations();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menghapus transaksi Mutasi Stok."
      });
    } finally {
      setDeleting(false);
    }
  };

  const startIndex = totalItems === 0 ? 0 : (page - 1) * limit + 1;
  const endIndex = Math.min(page * limit, totalItems);
  const detailItems = resolveItems(detailRow);
  const detailSignedDocUrl = resolveSignedDocUrl(detailRow);
  const hasAnyRowAction = canApproveDoc || canEditDoc || canDeleteDoc || isSecurity;

  const pageTitleSuffix = isQc
    ? " — Pemantauan Mutu Mutasi"
    : isWeighClerk
    ? " — Pencatatan Timbang Mutasi"
    : isSecurity
    ? " — Monitoring Pergerakan Stok"
    : "";

  const pageDescription = isQc
    ? "Pantau pergerakan batch & stapel internal untuk memastikan mutu komoditas tetap terjaga selama perpindahan."
    : isWeighClerk
    ? "Buat dan kelola draf mutasi stok antar stapel/zona beserta berat netto (kg) dan karung, lalu unduh formulir PDF."
    : isSecurity
    ? "Pantau daftar dokumen mutasi stok internal antar stapel/zona dan status pemrosesannya."
    : "Buat dokumen mutasi stok antar stapel/zona, unduh formulir untuk TTD Kepala Gudang (Kagud), lalu unggah kembali untuk approval.";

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
              Mutasi Stok Internal{pageTitleSuffix}
            </h1>
            <p className="text-xs md:text-sm text-slate-500 mt-0.5">
              {pageDescription}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchMutations}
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

            {canCreateDoc && (
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs md:text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs cursor-pointer"
              >
                <Icon icon="solar:add-circle-linear" width="17" height="17" />
                Buat Mutasi Stok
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
            <div className="text-xs text-slate-500">Total Dokumen Mutasi</div>
            <div className="text-2xl font-bold mt-1">
              {totalItems.toLocaleString("id-ID")}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {pageSummary.pendingCount.toLocaleString("id-ID")} menunggu approval Kagud (PENDING)
            </div>
          </div>

          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">
              Total Berat Netto (Halaman Ini)
            </div>
            <div className="text-2xl font-bold text-indigo-600 mt-1 font-mono">
              {pageSummary.totalKg.toLocaleString("id-ID")} kg
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {pageSummary.totalBags.toLocaleString("id-ID")} kemasan
            </div>
          </div>

          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">Filter Approval</div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">
              {approvalFilter === "ALL" ? "SEMUA" : approvalFilter}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Status: {statusFilter === "ALL" ? "SEMUA" : statusFilter}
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
                    value={typeFilter}
                    onChange={(e) => {
                      setTypeFilter(e.target.value);
                      setPage(1);
                    }}
                    className="appearance-none pl-3 pr-8 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 font-medium focus:outline-none"
                  >
                    <option value="ALL">Semua Jenis Mutasi</option>
                    {MUTATION_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {MUTATION_TYPE_SHORT_LABEL[opt.value]}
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

                {!isComplexScoped && !isUnitScoped && (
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
                )}

                {!isUnitScoped && (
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
                    value={mutationFrom}
                    onChange={(e) => {
                      setMutationFrom(e.target.value);
                      setPage(1);
                    }}
                    title="Tanggal Mutasi Dari"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                  <span>s/d</span>
                  <input
                    type="date"
                    value={mutationTo}
                    onChange={(e) => {
                      setMutationTo(e.target.value);
                      setPage(1);
                    }}
                    title="Tanggal Mutasi Sampai"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                  {(mutationFrom || mutationTo) && (
                    <button
                      type="button"
                      onClick={() => {
                        setMutationFrom("");
                        setMutationTo("");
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
                    placeholder="Cari no. dokumen atau alasan..."
                    className="w-full px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Memuat data transaksi Mutasi Stok...
            </div>
          ) : rows.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-400">
              {canCreateDoc
                ? 'Belum ada data transaksi Mutasi Stok. Klik "Buat Mutasi Stok" untuk membuat transaksi baru.'
                : "Belum ada data transaksi Mutasi Stok."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] uppercase text-slate-500">
                    <th className="py-3 px-4 w-12">#</th>
                    <th className="py-3 px-4">No. Dokumen &amp; Tgl</th>
                    <th className="py-3 px-4">Jenis Mutasi</th>
                    <th className="py-3 px-4">Kompleks &amp; Unit</th>
                    <th className="py-3 px-4">Perpindahan Stapel</th>
                    <th className="py-3 px-4">Kuantitas</th>
                    <th className="py-3 px-4">Dokumen TTD Kagud</th>
                    <th className="py-3 px-4">Status / Approval</th>
                    {hasAnyRowAction && <th className="py-3 px-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {rows.map((row, idx) => {
                    const docNo = resolveDocNumber(row);
                    const mType = String(
                      row.mutation_type || "STAPEL_TO_STAPEL"
                    ).toUpperCase();
                    const status = String(row.status || "DRAFT").toUpperCase();
                    const approvalStatus = String(
                      row.approval_status || "PENDING"
                    ).toUpperCase();
                    const rowNumber = (page - 1) * limit + idx + 1;
                    const { itemCount, totalBags, totalKg } =
                      getMutationTotals(row);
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
                            {formatDateOnly(row.mutation_date)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              MUTATION_TYPE_BADGE_MAP[mType] ||
                              "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {MUTATION_TYPE_SHORT_LABEL[mType] || mType}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                          <div className="font-medium text-slate-800 dark:text-slate-100">
                            {resolveUnitLabel(row)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {resolveComplexLabel(row)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                          {firstItem ? (
                            <div>
                              <div className="font-mono font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1">
                                <span>
                                  {pickText(
                                    firstItem,
                                    ["sourceStapel.code"],
                                    "-"
                                  )}
                                </span>
                                <Icon
                                  icon="solar:arrow-right-linear"
                                  width="13"
                                  height="13"
                                  className="text-indigo-500"
                                />
                                <span>
                                  {pickText(
                                    firstItem,
                                    ["targetStapel.code"],
                                    "-"
                                  )}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {pickText(
                                  firstItem,
                                  ["commodity.name"],
                                  "Komoditas"
                                )}
                                {itemCount > 1
                                  ? ` (+${itemCount - 1} item lainnya)`
                                  : ""}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap">
                          <div>{formatNumber(totalKg, " kg")}</div>
                          <div className="text-[10px] text-slate-400">
                            {formatNumber(totalBags, " karung")} ({itemCount}{" "}
                            item)
                          </div>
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
                                title="Cetak / Simpan PDF formulir untuk ditandatangani Kagud"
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

                            {canApproveDoc &&
                              status === "DRAFT" &&
                              approvalStatus !== "APPROVED" && (
                                <button
                                  type="button"
                                  onClick={(e) =>
                                    openApproveUploadModal(row, e)
                                  }
                                  title="Upload dokumen bertanda tangan Kagud & proses persetujuan"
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
                        {hasAnyRowAction && (
                          <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                            {canApproveDoc &&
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

                            {canEditDoc && status === "DRAFT" && (
                              <>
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
                                    : "Edit"}
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => openCancelModal(row, e)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
                                >
                                  Batal
                                </button>
                              </>
                            )}

                            {canDeleteDoc && status !== "POSTED" && (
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

        {/* Modal Upload Dokumen TTD Kagud -> approval_status APPROVED / REJECTED */}
        {canApproveDoc && approveTarget && (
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
                    Upload Dokumen TTD Kepala Gudang
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Unggah scan/foto dokumen yang sudah ditandatangani Kagud untuk memperbarui status approval mutasi stok.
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
                  <Icon
                    icon="solar:printer-linear"
                    width="15"
                    height="15"
                  />
                  Cetak / Download Formulir PDF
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
                    File Dokumen Ter-TTD Kagud (document_file)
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
                    placeholder="Contoh: Disetujui Kagud Unit 01"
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
                      Langsung posting mutasi &amp; perbarui stok stapel sekarang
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

        {/* Modal Form Tambah / Edit Mutasi Stok */}
        {(canCreateDoc || canEditDoc) && formOpen && (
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
                    ? "Edit / Revisi Mutasi Stok"
                    : "Buat Mutasi Stok"}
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
                      Nomor Dokumen Mutasi {editingId ? "*" : "(Opsional)"}
                    </label>
                    <input
                      type="text"
                      required={Boolean(editingId)}
                      value={form.doc_number}
                      onChange={(e) =>
                        setForm({ ...form, doc_number: e.target.value })
                      }
                      placeholder="Otomatis: MUT/PP-BULOG/..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 uppercase font-mono text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Tanggal Mutasi (mutation_date) *
                    </label>
                    <input
                      type="date"
                      required
                      value={form.mutation_date}
                      onChange={(e) =>
                        setForm({ ...form, mutation_date: e.target.value })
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
                        Upload TTD Kagud
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Jenis Mutasi (mutation_type) *
                    </label>
                    <div className="relative flex items-center">
                      <select
                        value={form.mutation_type}
                        onChange={(e) =>
                          setForm({ ...form, mutation_type: e.target.value })
                        }
                        className="w-full appearance-none pl-3 pr-10 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                      >
                        {MUTATION_TYPE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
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
                      setForm((prev) => ({
                        ...prev,
                        complex_id: opt ? String(opt.id) : "",
                        complex_name: opt ? opt.name || opt.code || "" : "",
                        warehouse_unit_id: "",
                        warehouse_unit_name: "",
                        items: [createEmptyItemRow()]
                      }))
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

                {/* Alasan / Keterangan Mutasi */}
                <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 space-y-2">
                  <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    Alasan &amp; Keterangan Mutasi
                  </div>
                  <input
                    type="text"
                    value={form.reason}
                    onChange={(e) =>
                      setForm({ ...form, reason: e.target.value })
                    }
                    placeholder="Contoh: Penataan ulang kapasitas stapel atau persiapan fumigasi..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>

                {/* Rincian Item Barang Mutasi */}
                <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        Rincian Item Mutasi ({form.items.length} Baris) *
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        Subtotal:{" "}
                        {formItemsSummary.totalKg.toLocaleString("id-ID")} kg •{" "}
                        {formItemsSummary.totalBags.toLocaleString("id-ID")}{" "}
                        karung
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
                    {form.items.map((item, idx) => (
                      <div
                        key={item._key}
                        className="p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-2.5"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <AsyncSearchableSelect
                            key={`src-stapel-${form.warehouse_unit_id}-${item._key}`}
                            label="Stapel Asal (source_stapel_id)"
                            required
                            disabled={!form.warehouse_unit_id}
                            placeholder="Pilih Stapel Asal..."
                            searchPlaceholder="Cari kode stapel..."
                            emptyText="Stapel tidak ditemukan."
                            value={item.source_stapel_id}
                            selectedLabel={item.source_stapel_label}
                            fetchOptions={fetchStapelsInFormUnit}
                            onSelectOption={(opt) =>
                              updateItemRow(idx, (cur) => ({
                                ...cur,
                                source_stapel_id: opt ? String(opt.id) : "",
                                source_stapel_label: opt
                                  ? opt.name
                                    ? `${opt.code} - ${opt.name}`
                                    : opt.code
                                  : "",
                                source_batch_id: "",
                                source_batch_label: "",
                                available_bags: null,
                                available_kg: null,
                                unit_weight_kg: 0,
                                commodity_id: "",
                                commodity_label: "",
                                packaging_type_id: "",
                                packaging_type_label: "",
                                target_batch_code: ""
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
                            key={`src-batch-${item.source_stapel_id}-${item._key}`}
                            label="Batch Stok Asal (source_batch_id)"
                            required
                            disabled={!item.source_stapel_id}
                            placeholder="Pilih Batch Asal..."
                            searchPlaceholder="Cari kode batch..."
                            emptyText="Batch stok tidak ditemukan pada stapel ini."
                            value={item.source_batch_id}
                            selectedLabel={item.source_batch_label}
                            fetchOptions={(q) =>
                              fetchBatchesInStapel(item.source_stapel_id, q)
                            }
                            onSelectOption={(opt) => {
                              if (!opt) {
                                updateItemRow(idx, (cur) => ({
                                  ...cur,
                                  source_batch_id: "",
                                  source_batch_label: "",
                                  available_bags: null,
                                  available_kg: null,
                                  unit_weight_kg: 0,
                                  commodity_id: "",
                                  commodity_label: "",
                                  packaging_type_id: "",
                                  packaging_type_label: "",
                                  target_batch_code: ""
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
                              const availBags = Number(opt.qty_bags ?? 0);
                              const availKg = Number(opt.qty_kg ?? 0);
                              const packWeight = Number(
                                opt.packagingType?.weight_kg ||
                                  (availBags > 0 ? availKg / availBags : 0)
                              );

                              updateItemRow(idx, (cur) => ({
                                ...cur,
                                source_batch_id: String(opt.id),
                                source_batch_label: `${bCode} (${cName})`,
                                available_bags: availBags,
                                available_kg: availKg,
                                unit_weight_kg: packWeight,
                                commodity_id: cId,
                                commodity_label: cName,
                                packaging_type_id: pId,
                                packaging_type_label: pName,
                                target_batch_code:
                                  cur.target_batch_code || bCode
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

                          <AsyncSearchableSelect
                            key={`tgt-stapel-${form.warehouse_unit_id}-${item._key}`}
                            label="Stapel Tujuan (target_stapel_id)"
                            required
                            disabled={!form.warehouse_unit_id}
                            placeholder="Pilih Stapel Tujuan..."
                            searchPlaceholder="Cari kode stapel..."
                            emptyText="Stapel tidak ditemukan."
                            value={item.target_stapel_id}
                            selectedLabel={item.target_stapel_label}
                            fetchOptions={fetchStapelsInFormUnit}
                            onSelectOption={(opt) =>
                              updateItemRow(idx, (cur) => ({
                                ...cur,
                                target_stapel_id: opt ? String(opt.id) : "",
                                target_stapel_label: opt
                                  ? opt.name
                                    ? `${opt.code} - ${opt.name}`
                                    : opt.code
                                  : ""
                              }))
                            }
                            getOptionLabel={(opt) =>
                              opt.name ? `${opt.code} - ${opt.name}` : opt.code
                            }
                            getOptionSubLabel={(opt) => opt.status}
                          />
                        </div>

                        {item.source_batch_id && (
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
                            <div className="font-mono text-emerald-700 dark:text-emerald-400">
                              Tersedia:{" "}
                              <strong>
                                {formatNumber(item.available_bags, " karung")}
                              </strong>{" "}
                              ({formatNumber(item.available_kg, " kg")})
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap sm:flex-nowrap items-end gap-2.5">
                          <div className="w-32">
                            <label className="block text-xs font-medium mb-1">
                              Karung (qty_bags) *
                            </label>
                            <input
                              type="number"
                              min="1"
                              step="1"
                              required
                              value={item.qty_bags}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateItemRow(idx, (cur) => {
                                  const numBags = Number(val);
                                  const autoWeight =
                                    cur.unit_weight_kg > 0 &&
                                    !Number.isNaN(numBags) &&
                                    numBags > 0
                                      ? String(
                                          Math.round(
                                            numBags * cur.unit_weight_kg * 100
                                          ) / 100
                                        )
                                      : cur.net_weight_kg;
                                  return {
                                    ...cur,
                                    qty_bags: val,
                                    net_weight_kg: autoWeight
                                  };
                                });
                              }}
                              placeholder="0"
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
                            />
                          </div>

                          <div className="w-36">
                            <label className="block text-xs font-medium mb-1">
                              Netto Kg *
                            </label>
                            <input
                              type="number"
                              min="0.01"
                              step="0.01"
                              required
                              value={item.net_weight_kg}
                              onChange={(e) =>
                                updateItemRow(idx, {
                                  net_weight_kg: e.target.value
                                })
                              }
                              placeholder="0.00"
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
                            />
                          </div>

                          <div className="w-44">
                            <label className="block text-xs font-medium mb-1">
                              Kode Batch Tujuan
                            </label>
                            <input
                              type="text"
                              value={item.target_batch_code}
                              onChange={(e) =>
                                updateItemRow(idx, {
                                  target_batch_code: e.target.value
                                })
                              }
                              placeholder="Default batch asal"
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 uppercase text-xs font-mono"
                            />
                          </div>

                          <div className="flex-1 min-w-[140px]">
                            <label className="block text-xs font-medium mb-1">
                              Keterangan Item
                            </label>
                            <input
                              type="text"
                              value={item.remarks}
                              onChange={(e) =>
                                updateItemRow(idx, { remarks: e.target.value })
                              }
                              placeholder="Opsional..."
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
                    ))}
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

        {/* Modal Konfirmasi Posting Stok */}
        {canApproveDoc && postTarget && (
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
                  <Icon
                    icon="solar:check-read-linear"
                    width="22"
                    height="22"
                  />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Posting Transaksi Mutasi Stok?
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Dokumen{" "}
                    <strong className="font-mono text-slate-800 dark:text-slate-200">
                      {resolveDocNumber(postTarget)}
                    </strong>{" "}
                    akan diposting. Stok batch &amp; stapel asal akan dikurangi dan dipindahkan ke stapel tujuan secara permanen.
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
                  Wajibkan dokumen bukti TTD Kagud sudah terunggah sebelum posting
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
                  {posting ? "Memposting..." : "Ya, Posting Stok"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Batalkan Transaksi */}
        {canEditDoc && cancelTarget && (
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
                  Batalkan Mutasi Stok?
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
        {canDeleteDoc && deleteTarget && (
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
                    Hapus Dokumen Mutasi?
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

        {/* Modal Detail Mutasi Stok */}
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
                    {MUTATION_TYPE_SHORT_LABEL[
                      String(detailRow.mutation_type || "").toUpperCase()
                    ] || detailRow.mutation_type}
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
                        Dokumen Persetujuan Kepala Gudang (Kagud)
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {detailSignedDocUrl
                          ? `Dokumen terunggah: ${
                              detailRow.approved_doc_name || "Dokumen TTD Kagud"
                            } (${formatDateTime(
                              detailRow.approved_doc_uploaded_at
                            )})`
                          : "Cetak / simpan PDF formulir, minta TTD Kagud, lalu unggah kembali untuk approval."}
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
                          Unduh Formulir PDF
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

                      {canApproveDoc &&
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

                      {canApproveDoc &&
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
                            Posting Stok
                          </button>
                        )}
                    </div>
                  </div>

                  {/* Upload Susulan / Ganti Bukti TTD Langsung */}
                  {canApproveDoc && (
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
                            alt={detailRow.approved_doc_name || "Bukti ACC"}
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
                    Kompleks &amp; Unit Gudang
                  </div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {resolveUnitLabel(detailRow)} •{" "}
                    {resolveComplexLabel(detailRow)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">
                    Tanggal Mutasi &amp; Petugas Pemroses
                  </div>
                  <div className="font-mono font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {formatDateOnly(detailRow.mutation_date)} •{" "}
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
                      ? `Posted: ${formatDateTime(detailRow.posted_at)} (${pickText(
                          detailRow,
                          ["poster.name"],
                          "-"
                        )})`
                      : "Belum diposting ke stok"}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">
                    Total Kuantitas Mutasi
                  </div>
                  <div className="font-mono font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5">
                    {formatNumber(getMutationTotals(detailRow).totalKg, " kg")}{" "}
                    ({formatNumber(
                      getMutationTotals(detailRow).totalBags,
                      " karung"
                    )})
                  </div>
                </div>

                {detailRow.reason && (
                  <div className="sm:col-span-2 p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                    <div className="text-[11px] text-slate-400">
                      Alasan / Keterangan Mutasi
                    </div>
                    <div className="text-slate-700 dark:text-slate-200 mt-0.5">
                      {detailRow.reason}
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
                  Rincian Item Barang Mutasi ({detailItems.length})
                </h4>

                {loadingDetail ? (
                  <div className="py-5 text-center text-xs text-slate-400">
                    Memuat rincian mutasi...
                  </div>
                ) : detailItems.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-400 text-center">
                    Belum ada rincian item pada dokumen mutasi ini.
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden max-h-56 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase text-slate-500">
                        <tr>
                          <th className="py-2 px-3">Batch Asal</th>
                          <th className="py-2 px-3">Stapel Asal → Tujuan</th>
                          <th className="py-2 px-3">Komoditas &amp; Kemasan</th>
                          <th className="py-2 px-3">Batch Tujuan</th>
                          <th className="py-2 px-3 text-right">Kuantitas</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {detailItems.map((it, i) => (
                          <tr key={it.id || i}>
                            <td className="py-2 px-3 font-mono font-semibold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                              {pickText(
                                it,
                                ["sourceBatch.batch_code"],
                                "-"
                              )}
                            </td>
                            <td className="py-2 px-3 font-mono whitespace-nowrap">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">
                                {pickText(it, ["sourceStapel.code"], "-")}
                              </span>
                              <span className="mx-1 text-indigo-500">→</span>
                              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                {pickText(it, ["targetStapel.code"], "-")}
                              </span>
                            </td>
                            <td className="py-2 px-3">
                              <div className="font-medium text-slate-800 dark:text-slate-100">
                                {pickText(it, ["commodity.name"], "-")}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {pickText(it, ["packagingType.name"], "-")}
                                {it.remarks ? ` • ${it.remarks}` : ""}
                              </div>
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {it.target_batch_code || "-"}
                            </td>
                            <td className="py-2 px-3 font-mono text-right text-slate-700 dark:text-slate-200 whitespace-nowrap">
                              {formatNumber(it.net_weight_kg ?? 0, " kg")} (
                              {formatNumber(it.qty_bags ?? 0, " karung")})
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {canEditDoc &&
                  String(detailRow.status || "DRAFT").toUpperCase() ===
                    "DRAFT" && (
                    <>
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
                          : "Edit Dokumen"}
                      </button>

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
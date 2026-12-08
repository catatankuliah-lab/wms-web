/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect, useCallback, useMemo, useRef, useContext } from "react";
import { Icon } from "@iconify/react";
import DashboardLayout from "../../../components/layout/DashboardLayout";
import api from "../../../services/api";
import { AuthContext } from "../../../context/AuthContext";

const ENDPOINT = "/bast-documents";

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

const toDateOnlyInput = (val) => {
  if (!val) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
      now.getDate()
    )}`;
  }
  return String(val).slice(0, 10);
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

const resolveFileUrl = (rawUrl) => {
  if (!rawUrl) return "";
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  const base = (
    api.defaults?.baseURL ||
    import.meta.env.VITE_API_BASE_URL ||
    "http://localhost:3000"
  ).replace(/\/api\/?$/i, "");
  const path = rawUrl.startsWith("/") ? rawUrl : `/${rawUrl}`;
  return `${base}${path}`;
};

const escapeHtml = (str) =>
  String(str ?? "-")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const BAST_TYPE_OPTIONS = [
  { value: "INBOUND_RECEIPT", label: "INBOUND RECEIPT (Penerimaan)" },
  { value: "OUTBOUND_DELIVERY", label: "OUTBOUND DELIVERY (Penyerahan)" },
  { value: "STOCK_HANDOVER", label: "STOCK HANDOVER (Serah Terima Stok)" }
];

const BAST_TYPE_SHORT_MAP = {
  INBOUND_RECEIPT: "INBOUND RECEIPT",
  OUTBOUND_DELIVERY: "OUTBOUND DELIVERY",
  STOCK_HANDOVER: "STOCK HANDOVER"
};

const REFERENCE_TYPE_OPTIONS = [
  { value: "MANUAL", label: "MANUAL (Tanpa Referensi Order)" },
  { value: "INBOUND_ORDER", label: "INBOUND ORDER" },
  { value: "OUTBOUND_ORDER", label: "OUTBOUND ORDER" }
];

const STATUS_OPTIONS = ["DRAFT", "ISSUED", "CANCELLED"];
const APPROVAL_STATUS_OPTIONS = ["PENDING", "APPROVED", "REJECTED"];

const STATUS_BADGE_MAP = {
  DRAFT: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  ISSUED:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  CANCELLED: "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300"
};

const APPROVAL_BADGE_MAP = {
  PENDING:
    "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  APPROVED: "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
  REJECTED: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
};

// Styling Dokumen BAST Siap Cetak / PDF
const printBastDocument = (row) => {
  const items = Array.isArray(row.items) ? row.items : [];
  const totalBags = items.reduce((sum, it) => sum + Number(it.qty_bags || 0), 0);
  const totalNet = items.reduce(
    (sum, it) => sum + Number(it.net_weight_kg || 0),
    0
  );

  const bastTypeLabel =
    BAST_TYPE_SHORT_MAP[String(row.bast_type || "").toUpperCase()] ||
    row.bast_type ||
    "BERITA ACARA SERAH TERIMA";

  const itemRowsHtml = items
    .map(
      (it, i) => `
      <tr>
        <td style="text-align:center;">${i + 1}</td>
        <td style="font-family:monospace;font-weight:600;">${escapeHtml(
          pickText(it, ["stapel.code", "stapel.name"], "-")
        )}</td>
        <td>
          <strong>${escapeHtml(
            pickText(it, ["commodity.name"], "-")
          )}</strong><br/>
          <span style="font-size:10px;color:#555;">${escapeHtml(
            pickText(it, ["packagingType.name"], "-")
          )}</span>
        </td>
        <td style="text-align:right;">${escapeHtml(
          formatNumber(it.qty_bags)
        )}</td>
        <td style="text-align:right;font-weight:700;">${escapeHtml(
          formatNumber(it.net_weight_kg)
        )}</td>
        <td>${escapeHtml(it.remarks || "-")}</td>
      </tr>`
    )
    .join("");

  const html = `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8" />
      <title>BAST - ${escapeHtml(row.bast_number)}</title>
      <style>
        @page { size: A4 portrait; margin: 14mm; }
        body { font-family: Arial, Helvetica, sans-serif; color: #1e293b; font-size: 11px; line-height: 1.45; margin: 0; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; }
        .title { font-size: 15px; font-weight: 800; letter-spacing: 0.3px; margin: 0; text-transform: uppercase; }
        .subtitle { font-size: 11px; color: #475569; margin: 2px 0 0; }
        .badge { display: inline-block; padding: 3px 8px; border: 1px solid #0f172a; font-weight: 700; font-size: 10px; border-radius: 4px; }
        .opening { margin-bottom: 12px; font-size: 11px; }
        .meta-grid { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
        .meta-grid td { padding: 4px 6px; vertical-align: top; }
        .meta-label { color: #64748b; width: 145px; }
        .meta-val { font-weight: 600; }
        table.items { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
        table.items th, table.items td { border: 1px solid #cbd5e1; padding: 6px 7px; }
        table.items th { background: #f1f5f9; font-size: 10px; text-transform: uppercase; text-align: left; }
        table.items tfoot td { background: #f8fafc; font-weight: 700; }
        .notes-box { border: 1px solid #cbd5e1; background: #f8fafc; padding: 8px 10px; border-radius: 4px; margin-bottom: 22px; }
        .sign-grid { width: 100%; border-collapse: collapse; margin-top: 16px; text-align: center; }
        .sign-grid td { width: 33.33%; padding: 4px 8px; vertical-align: top; }
        .sign-space { height: 64px; }
        .sign-name { font-weight: 700; text-decoration: underline; }
        .footer-note { margin-top: 18px; font-size: 9.5px; color: #64748b; border-top: 1px dashed #cbd5e1; padding-top: 6px; }
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <h1 class="title">Berita Acara Serah Terima (${escapeHtml(bastTypeLabel)})</h1>
          <p class="subtitle">${escapeHtml(
            pickText(row, ["bulogBranch.name"], "Perum BULOG")
          )} — ${escapeHtml(pickText(row, ["complex.name"], ""))}</p>
        </div>
        <div style="text-align:right;">
          <div style="font-family:monospace;font-size:13px;font-weight:800;">${escapeHtml(
            row.bast_number
          )}</div>
          <div style="margin-top:4px;">
            <span class="badge">${escapeHtml(row.status)}</span>
            <span class="badge">ACC: ${escapeHtml(row.approval_status)}</span>
          </div>
        </div>
      </div>

      <p class="opening">
        Pada tanggal <strong>${escapeHtml(
          formatDateOnly(row.bast_date)
        )}</strong>, bertempat di <strong>${escapeHtml(
          pickText(row, ["warehouseUnit.name"], "-")
        )}</strong> (${escapeHtml(
          pickText(row, ["complex.name"], "-")
        )}), telah dilaksanakan serah terima barang dengan rincian sebagai berikut:
      </p>

      <table class="meta-grid">
        <tr>
          <td class="meta-label">Jenis BAST</td>
          <td class="meta-val">: ${escapeHtml(bastTypeLabel)}</td>
          <td class="meta-label">Tanggal BAST</td>
          <td class="meta-val">: ${escapeHtml(formatDateOnly(row.bast_date))}</td>
        </tr>
        <tr>
          <td class="meta-label">Unit Gudang</td>
          <td class="meta-val">: ${escapeHtml(
            pickText(row, ["warehouseUnit.name"], "-")
          )}</td>
          <td class="meta-label">Referensi Dokumen</td>
          <td class="meta-val">: ${escapeHtml(row.reference_type || "MANUAL")}</td>
        </tr>
        <tr>
          <td class="meta-label">Rekanan Terkait</td>
          <td class="meta-val">: ${escapeHtml(
            pickText(row, ["counterparty.name"], "-")
          )}</td>
          <td class="meta-label">NPWP Rekanan</td>
          <td class="meta-val">: ${escapeHtml(
            pickText(row, ["counterparty.npwp"], "-")
          )}</td>
        </tr>
        <tr>
          <td class="meta-label">Yang Menyerahkan</td>
          <td class="meta-val">: ${escapeHtml(row.handed_over_by_name)}</td>
          <td class="meta-label">Yang Menerima</td>
          <td class="meta-val">: ${escapeHtml(row.received_by_name)}</td>
        </tr>
      </table>

      <table class="items">
        <thead>
          <tr>
            <th style="width:28px;text-align:center;">No</th>
            <th>Stapel</th>
            <th>Komoditi &amp; Kemasan</th>
            <th style="text-align:right;">Karung</th>
            <th style="text-align:right;">Berat Netto (kg)</th>
            <th>Keterangan</th>
          </tr>
        </thead>
        <tbody>${itemRowsHtml}</tbody>
        <tfoot>
          <tr>
            <td colspan="3" style="text-align:right;">TOTAL KESELURUHAN</td>
            <td style="text-align:right;">${escapeHtml(
              formatNumber(totalBags)
            )}</td>
            <td style="text-align:right;">${escapeHtml(
              formatNumber(totalNet)
            )}</td>
            <td></td>
          </tr>
        </tfoot>
      </table>

      <div class="notes-box">
        <strong>Catatan BAST:</strong> ${escapeHtml(row.notes || "-")}<br/>
        <strong>Catatan Persetujuan Kagud:</strong> ${escapeHtml(
          row.approval_notes || "-"
        )}
      </div>

      <table class="sign-grid">
        <tr>
          <td>Pihak Yang Menyerahkan,</td>
          <td>Pihak Yang Menerima,</td>
          <td>Mengetahui &amp; Menyetujui,<br/>Kepala Gudang (Kagud)</td>
        </tr>
        <tr>
          <td class="sign-space"></td>
          <td class="sign-space"></td>
          <td class="sign-space"></td>
        </tr>
        <tr>
          <td><span class="sign-name">${escapeHtml(
            row.handed_over_by_name || "........................"
          )}</span></td>
          <td><span class="sign-name">${escapeHtml(
            row.received_by_name || "........................"
          )}</span></td>
          <td><span class="sign-name">${escapeHtml(
            pickText(row, ["approver.name"], "........................")
          )}</span></td>
        </tr>
      </table>

      <div class="footer-note">
        Dicetak dari Sistem Manajemen Pergudangan (WRMS) pada ${escapeHtml(
          formatDateTime(new Date())
        )}
      </div>
    </body>
    </html>
  `;

  const printWin = window.open("", "_blank", "width=900,height=700");
  if (!printWin) return;
  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();
  printWin.focus();
  setTimeout(() => {
    printWin.print();
  }, 250);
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

const EMPTY_ITEM = {
  stapel_id: "",
  stapel_code: "",
  commodity_id: "",
  commodity_name: "",
  packaging_type_id: "",
  packaging_name: "",
  qty_bags: "",
  net_weight_kg: "",
  remarks: ""
};

const EMPTY_FORM = {
  bast_number: "",
  bast_type: "INBOUND_RECEIPT",
  reference_type: "MANUAL",
  reference_id: "",
  reference_label: "",
  bulog_branch_id: "",
  bulog_branch_name: "",
  complex_id: "",
  complex_name: "",
  warehouse_unit_id: "",
  warehouse_unit_name: "",
  counterparty_id: "",
  counterparty_name: "",
  handed_over_by_name: "",
  received_by_name: "",
  bast_date: toDateOnlyInput(),
  notes: "",
  status: "DRAFT",
  approval_status: "PENDING",
  items: [{ ...EMPTY_ITEM }]
};

export default function BastDocumentIndexPage() {
  const { permissions } = useContext(AuthContext);
  const { canCreate, canEdit, canDelete, canApprove } =
    permissions.getModuleAccess("bast_documents");
  const isQc = Boolean(permissions?.isQc);
  const isWeighClerk = Boolean(permissions?.isWeighClerk);
  const isSecurity = Boolean(permissions?.isSecurity);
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
  const [bastTypeFilter, setBastTypeFilter] = useState("ALL");
  const [unitFilterId, setUnitFilterId] = useState("");
  const [unitFilterName, setUnitFilterName] = useState("");
  const [counterpartyFilterId, setCounterpartyFilterId] = useState("");
  const [counterpartyFilterName, setCounterpartyFilterName] = useState("");

  // Modal Detail State
  const [detailRow, setDetailRow] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Modal Form & Konfirmasi Hapus State
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // State Cetak BAST, Upload TTD Kagud (Approve), & Penerbitan (Issue)
  const [printingId, setPrintingId] = useState(null);
  const [approveTarget, setApproveTarget] = useState(null);
  const [signedFile, setSignedFile] = useState(null);
  const [approvalNotes, setApprovalNotes] = useState("");
  const [uploadingApproval, setUploadingApproval] = useState(false);
  const [issuingId, setIssuingId] = useState(null);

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

  const fetchBastDocuments = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = { page, limit };
      if (searchQuery) params.search = searchQuery;
      if (statusFilter !== "ALL") params.status = statusFilter;
      if (approvalFilter !== "ALL") params.approval_status = approvalFilter;
      if (bastTypeFilter !== "ALL") params.bast_type = bastTypeFilter;
      if (unitFilterId) params.warehouse_unit_id = unitFilterId;
      if (counterpartyFilterId) params.counterparty_id = counterpartyFilterId;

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
          "Gagal memuat data Dokumen BAST dari server."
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
    bastTypeFilter,
    unitFilterId,
    counterpartyFilterId
  ]);

  useEffect(() => {
    fetchBastDocuments();
  }, [fetchBastDocuments]);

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
  const fetchBulogBranches = useCallback(async (q) => {
    const params = { page: 1, limit: 100 };
    if (q) params.search = q;
    const res = await api.get("/bulog-branches", { params });
    return extractList(res?.data);
  }, []);

  const fetchWarehouseComplexes = useCallback(async (q) => {
    const params = { page: 1, limit: 100 };
    if (q) params.search = q;
    const res = await api.get("/warehouse-complexes", { params });
    return extractList(res?.data);
  }, []);

  const fetchWarehouseUnits = useCallback(
    async (q) => {
      const params = { page: 1, limit: 100 };
      if (q) params.search = q;
      if (form.complex_id) params.complex_id = form.complex_id;
      const res = await api.get("/warehouse-units", { params });
      return extractList(res?.data);
    },
    [form.complex_id]
  );

  const fetchFilterWarehouseUnits = useCallback(async (q) => {
    const params = { page: 1, limit: 100 };
    if (q) params.search = q;
    const res = await api.get("/warehouse-units", { params });
    return extractList(res?.data);
  }, []);

  const fetchCounterparties = useCallback(async (q) => {
    const params = { page: 1, limit: 100 };
    if (q) params.search = q;
    const res = await api.get("/counterparties", { params });
    return extractList(res?.data);
  }, []);

  const fetchReferenceOrders = useCallback(
    async (q) => {
      const params = { page: 1, limit: 100 };
      if (q) params.search = q;
      if (form.reference_type === "INBOUND_ORDER") {
        const res = await api.get("/inbound-orders", { params });
        return extractList(res?.data);
      }
      if (form.reference_type === "OUTBOUND_ORDER") {
        const res = await api.get("/outbound-orders", { params });
        return extractList(res?.data);
      }
      return [];
    },
    [form.reference_type]
  );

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

  const fetchPackagingTypes = useCallback(async (q) => {
    const params = { page: 1, limit: 100 };
    if (q) params.search = q;
    const res = await api.get("/packaging-types", { params });
    return extractList(res?.data);
  }, []);

  const resolveBastNumber = (row) =>
    pickText(row, ["bast_number", "doc_number", "code"], "-");

  const resolveBranchLabel = (row) =>
    pickText(
      row,
      ["bulogBranch.name", "bulog_branch.name", "branch_name"],
      "-"
    );

  const resolveComplexLabel = (row) =>
    pickText(
      row,
      [
        "complex.name",
        "warehouseComplex.name",
        "warehouseUnit.complex.name",
        "complex_name"
      ],
      "-"
    );

  const resolveUnitLabel = (row) =>
    pickText(
      row,
      ["warehouseUnit.name", "warehouse_unit.name", "unit_name"],
      "-"
    );

  const resolveCounterpartyLabel = (row) =>
    pickText(row, ["counterparty.name", "counterparty_name"], "-");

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
    if (Array.isArray(row?.bastItems)) return row.bastItems;
    if (Array.isArray(row?.bast_items)) return row.bast_items;
    return [];
  };

  const resolveItemWeightKg = (it) =>
    Number(it?.net_weight_kg ?? it?.qty_kg ?? 0) || 0;

  const resolveTotalWeightKg = (row) => {
    const items = resolveItems(row);
    if (items.length > 0) {
      return items.reduce((acc, it) => acc + resolveItemWeightKg(it), 0);
    }
    return Number(row?.total_net_weight_kg ?? row?.total_qty_kg ?? 0) || 0;
  };

  const resolveTotalQtyBags = (row) => {
    const items = resolveItems(row);
    if (items.length > 0) {
      return items.reduce((acc, it) => acc + (Number(it.qty_bags) || 0), 0);
    }
    return Number(row?.total_qty_bags ?? 0) || 0;
  };

  // Cetak / Download Dokumen BAST
  const handlePrintBastDoc = async (row, e) => {
    e?.stopPropagation();
    if (!row || !canPrintDoc) return;
    setPrintingId(row.id);

    try {
      let fullOrder = row;
      try {
        const res = await api.get(`${ENDPOINT}/${row.id}`);
        fullOrder = { ...row, ...(res.data?.data || res.data || {}) };
      } catch {
        // Fallback memakai data row yang ada di tabel
      }
      printBastDocument(fullOrder);
    } finally {
      setPrintingId(null);
    }
  };

  // Buka Modal Upload Dokumen TTD Kagud
  const openApproveUploadModal = (row, e) => {
    e?.stopPropagation();
    if (!canApproveDoc) return;
    setApproveTarget(row);
    setSignedFile(null);
    setApprovalNotes(row.approval_notes || "");
  };

  // Submit File TTD Kagud -> PATCH /:id/approve
  const handleConfirmUploadApproval = async (e) => {
    e.preventDefault();
    if (!approveTarget || !canApproveDoc) return;

    if (!signedFile) {
      setFeedback({
        type: "error",
        message:
          "Pilih file scan BAST (PDF/JPG/PNG) yang sudah ditandatangani Kagud."
      });
      return;
    }

    const docNo = resolveBastNumber(approveTarget);
    setUploadingApproval(true);
    setFeedback({ type: "", message: "" });

    try {
      const formData = new FormData();
      formData.append("document_file", signedFile);
      formData.append("approval_status", "APPROVED");
      if (approvalNotes.trim()) {
        formData.append("approval_notes", approvalNotes.trim());
      }

      await api.patch(`${ENDPOINT}/${approveTarget.id}/approve`, formData);

      setFeedback({
        type: "success",
        message: `Scan BAST TTD Kagud terunggah. Approval "${docNo}" berubah menjadi APPROVED.`
      });
      setApproveTarget(null);
      setSignedFile(null);
      setApprovalNotes("");
      if (detailRow?.id === approveTarget.id) {
        setDetailRow(null);
      }
      await fetchBastDocuments();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal mengunggah dokumen BAST TTD Kagud."
      });
    } finally {
      setUploadingApproval(false);
    }
  };

  // Terbitkan Resmi Dokumen BAST (POST /:id/issue)
  const handleIssueDocument = async (row, e) => {
    e?.stopPropagation();
    if (!row || !canApproveDoc) return;
    const docNo = resolveBastNumber(row);
    setIssuingId(row.id);
    setFeedback({ type: "", message: "" });

    try {
      await api.post(`${ENDPOINT}/${row.id}/issue`, {});
      setFeedback({
        type: "success",
        message: `Dokumen BAST "${docNo}" resmi diterbitkan (ISSUED).`
      });
      if (detailRow?.id === row.id) {
        setDetailRow(null);
      }
      await fetchBastDocuments();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menerbitkan dokumen BAST."
      });
    } finally {
      setIssuingId(null);
    }
  };

  const pageSummary = useMemo(() => {
    let totalKg = 0;
    let totalBags = 0;
    let pendingCount = 0;

    for (const r of rows) {
      totalKg += resolveTotalWeightKg(r);
      totalBags += resolveTotalQtyBags(r);
      if (String(r.approval_status || "PENDING").toUpperCase() === "PENDING") {
        pendingCount += 1;
      }
    }

    return { totalKg, totalBags, pendingCount };
  }, [rows]);

  const formItemsSummary = useMemo(() => {
    const items = Array.isArray(form.items) ? form.items : [];
    let totalKg = 0;
    let totalBags = 0;
    for (const it of items) {
      totalKg += Number(it.net_weight_kg) || 0;
      totalBags += Number(it.qty_bags) || 0;
    }
    return { totalKg, totalBags };
  }, [form.items]);

  const openAddModal = () => {
    if (!canCreateDoc) return;
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      bast_date: toDateOnlyInput(),
      warehouse_unit_id: unitFilterId || permissions?.scopedUnitId || "",
      warehouse_unit_name: unitFilterName || "",
      counterparty_id: counterpartyFilterId || "",
      counterparty_name: counterpartyFilterName || "",
      items: [{ ...EMPTY_ITEM }]
    });
    setFeedback({ type: "", message: "" });
    setFormOpen(true);
  };

  const openEditModal = (row, e) => {
    e?.stopPropagation();
    if (!canEditDoc) return;
    setEditingId(row.id);

    const rawItems = resolveItems(row);
    const mappedItems =
      rawItems.length > 0
        ? rawItems.map((it) => ({
            stapel_id: pickText(it, ["stapel_id", "stapel.id"], ""),
            stapel_code: pickText(it, ["stapel.code", "stapel.name"], ""),
            commodity_id: pickText(it, ["commodity_id", "commodity.id"], ""),
            commodity_name: pickText(
              it,
              ["commodity.name", "commodity_name"],
              ""
            ),
            packaging_type_id: pickText(
              it,
              ["packaging_type_id", "packagingType.id"],
              ""
            ),
            packaging_name: pickText(
              it,
              ["packagingType.name", "packaging_name"],
              ""
            ),
            qty_bags:
              it.qty_bags !== undefined && it.qty_bags !== null
                ? String(it.qty_bags)
                : "",
            net_weight_kg:
              resolveItemWeightKg(it) > 0 ? String(resolveItemWeightKg(it)) : "",
            remarks: pickText(it, ["remarks"], "")
          }))
        : [{ ...EMPTY_ITEM }];

    setForm({
      bast_number: pickText(row, ["bast_number"], ""),
      bast_type: String(row.bast_type || "INBOUND_RECEIPT").toUpperCase(),
      reference_type: String(row.reference_type || "MANUAL").toUpperCase(),
      reference_id: pickText(row, ["reference_id"], ""),
      reference_label: pickText(row, ["reference_id"], ""),
      bulog_branch_id: pickText(
        row,
        ["bulog_branch_id", "bulogBranch.id"],
        ""
      ),
      bulog_branch_name:
        resolveBranchLabel(row) === "-" ? "" : resolveBranchLabel(row),
      complex_id: pickText(
        row,
        ["complex_id", "complex.id", "warehouseComplex.id"],
        ""
      ),
      complex_name:
        resolveComplexLabel(row) === "-" ? "" : resolveComplexLabel(row),
      warehouse_unit_id: pickText(
        row,
        ["warehouse_unit_id", "warehouseUnit.id"],
        ""
      ),
      warehouse_unit_name:
        resolveUnitLabel(row) === "-" ? "" : resolveUnitLabel(row),
      counterparty_id: pickText(
        row,
        ["counterparty_id", "counterparty.id"],
        ""
      ),
      counterparty_name:
        resolveCounterpartyLabel(row) === "-"
          ? ""
          : resolveCounterpartyLabel(row),
      handed_over_by_name: pickText(row, ["handed_over_by_name"], ""),
      received_by_name: pickText(row, ["received_by_name"], ""),
      bast_date: toDateOnlyInput(row.bast_date),
      notes: pickText(row, ["notes"], ""),
      status: String(row.status || "DRAFT").toUpperCase(),
      approval_status: String(row.approval_status || "PENDING").toUpperCase(),
      items: mappedItems
    });
    setFeedback({ type: "", message: "" });
    setFormOpen(true);
  };

  // Auto-isi header & items ketika memilih referensi Inbound / Outbound Order
  const handleSelectReferenceOrder = (opt) => {
    if (!opt) {
      setForm((prev) => ({
        ...prev,
        reference_id: "",
        reference_label: ""
      }));
      return;
    }

    const orderItems = Array.isArray(opt.items) ? opt.items : [];
    const autoItems =
      orderItems.length > 0
        ? orderItems.map((it) => ({
            stapel_id: pickText(it, ["stapel_id", "stapel.id"], ""),
            stapel_code: pickText(it, ["stapel.code", "stapel.name"], ""),
            commodity_id: pickText(it, ["commodity_id", "commodity.id"], ""),
            commodity_name: pickText(
              it,
              ["commodity.name", "commodity_name"],
              ""
            ),
            packaging_type_id: pickText(
              it,
              ["packaging_type_id", "packagingType.id"],
              ""
            ),
            packaging_name: pickText(
              it,
              ["packagingType.name", "packaging_name"],
              ""
            ),
            qty_bags:
              it.qty_bags !== undefined && it.qty_bags !== null
                ? String(it.qty_bags)
                : "",
            net_weight_kg:
              resolveItemWeightKg(it) > 0 ? String(resolveItemWeightKg(it)) : "",
            remarks: pickText(it, ["remarks"], "")
          }))
        : null;

    setForm((prev) => ({
      ...prev,
      reference_id: String(opt.id),
      reference_label: `${opt.doc_number}${
        opt.counterparty?.name ? ` — ${opt.counterparty.name}` : ""
      }`,
      bulog_branch_id:
        pickText(opt, ["bulog_branch_id", "bulogBranch.id"], "") ||
        prev.bulog_branch_id,
      bulog_branch_name:
        pickText(opt, ["bulogBranch.name"], "") || prev.bulog_branch_name,
      complex_id:
        pickText(opt, ["complex_id", "complex.id"], "") || prev.complex_id,
      complex_name: pickText(opt, ["complex.name"], "") || prev.complex_name,
      warehouse_unit_id:
        pickText(opt, ["warehouse_unit_id", "warehouseUnit.id"], "") ||
        prev.warehouse_unit_id,
      warehouse_unit_name:
        pickText(opt, ["warehouseUnit.name"], "") || prev.warehouse_unit_name,
      counterparty_id:
        pickText(opt, ["counterparty_id", "counterparty.id"], "") ||
        prev.counterparty_id,
      counterparty_name:
        pickText(opt, ["counterparty.name"], "") || prev.counterparty_name,
      handed_over_by_name:
        prev.reference_type === "INBOUND_ORDER"
          ? pickText(opt, ["driver_name"], "") || prev.handed_over_by_name
          : pickText(opt, ["processor.name"], "") || prev.handed_over_by_name,
      received_by_name:
        prev.reference_type === "INBOUND_ORDER"
          ? pickText(opt, ["processor.name"], "") || prev.received_by_name
          : pickText(opt, ["driver_name"], "") || prev.received_by_name,
      ...(autoItems ? { items: autoItems } : {})
    }));
  };

  const handleItemChange = (index, patch) => {
    setForm((prev) => {
      const nextItems = prev.items.map((it, idx) =>
        idx === index ? { ...it, ...patch } : it
      );
      return { ...prev, items: nextItems };
    });
  };

  const addFormItem = () => {
    setForm((prev) => ({
      ...prev,
      items: [...prev.items, { ...EMPTY_ITEM }]
    }));
  };

  const removeFormItem = (index) => {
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

    if (!form.bast_type) {
      setFeedback({
        type: "error",
        message: "Jenis BAST (bast_type) wajib dipilih."
      });
      return;
    }
    if (form.reference_type !== "MANUAL" && !form.reference_id) {
      setFeedback({
        type: "error",
        message: `Dokumen referensi ${form.reference_type} wajib dipilih.`
      });
      return;
    }
    if (!form.bulog_branch_id) {
      setFeedback({
        type: "error",
        message: "Kancab BULOG (bulog_branch_id) wajib dipilih."
      });
      return;
    }
    if (!form.complex_id) {
      setFeedback({
        type: "error",
        message: "Kompleks pergudangan (complex_id) wajib dipilih."
      });
      return;
    }
    if (!form.warehouse_unit_id) {
      setFeedback({
        type: "error",
        message: "Unit gudang (warehouse_unit_id) wajib dipilih."
      });
      return;
    }
    if (!form.counterparty_id) {
      setFeedback({
        type: "error",
        message: "Rekanan (counterparty_id) wajib dipilih."
      });
      return;
    }
    if (!form.handed_over_by_name.trim()) {
      setFeedback({
        type: "error",
        message: "Nama pihak yang menyerahkan wajib diisi."
      });
      return;
    }
    if (!form.received_by_name.trim()) {
      setFeedback({
        type: "error",
        message: "Nama pihak yang menerima wajib diisi."
      });
      return;
    }
    if (!form.bast_date) {
      setFeedback({
        type: "error",
        message: "Tanggal BAST (bast_date) wajib diisi."
      });
      return;
    }

    const validItems = [];
    for (let i = 0; i < form.items.length; i += 1) {
      const it = form.items[i];
      if (!it.stapel_id) {
        setFeedback({
          type: "error",
          message: `Item ke-${i + 1}: Stapel (stapel_id) wajib dipilih.`
        });
        return;
      }
      if (!it.commodity_id) {
        setFeedback({
          type: "error",
          message: `Item ke-${i + 1}: Komoditas (commodity_id) wajib dipilih.`
        });
        return;
      }
      if (!it.packaging_type_id) {
        setFeedback({
          type: "error",
          message: `Item ke-${i + 1}: Kemasan (packaging_type_id) wajib dipilih.`
        });
        return;
      }
      if (it.qty_bags === "" || Number(it.qty_bags) <= 0) {
        setFeedback({
          type: "error",
          message: `Item ke-${i + 1}: Jumlah karung (qty_bags) wajib lebih dari 0.`
        });
        return;
      }
      if (it.net_weight_kg === "" || Number(it.net_weight_kg) <= 0) {
        setFeedback({
          type: "error",
          message: `Item ke-${i + 1}: Berat netto kg (net_weight_kg) wajib lebih dari 0.`
        });
        return;
      }

      validItems.push({
        stapel_id: it.stapel_id,
        commodity_id: it.commodity_id,
        packaging_type_id: it.packaging_type_id,
        qty_bags: Number(it.qty_bags),
        net_weight_kg: Number(it.net_weight_kg),
        remarks: it.remarks.trim() || null
      });
    }

    setSubmitting(true);
    const cleanBastNumber = form.bast_number.trim().toUpperCase();
    const actorId = localStorage.getItem("user_id") || undefined;

    const payload = {
      ...(cleanBastNumber ? { bast_number: cleanBastNumber } : {}),
      bast_type: form.bast_type,
      reference_type: form.reference_type,
      reference_id:
        form.reference_type === "MANUAL" ? null : form.reference_id || null,
      bulog_branch_id: form.bulog_branch_id,
      complex_id: form.complex_id,
      warehouse_unit_id: form.warehouse_unit_id,
      counterparty_id: form.counterparty_id,
      handed_over_by_name: form.handed_over_by_name.trim(),
      received_by_name: form.received_by_name.trim(),
      bast_date: form.bast_date,
      notes: form.notes.trim() || null,
      ...(actorId ? { processed_by: actorId } : {}),
      items: validItems
    };

    try {
      if (editingId) {
        await api.put(`${ENDPOINT}/${editingId}`, payload);
        setFeedback({
          type: "success",
          message: `Dokumen BAST "${cleanBastNumber || ""}" berhasil diubah.`
        });
      } else {
        const res = await api.post(ENDPOINT, payload);
        const createdNo =
          res.data?.data?.bast_number || cleanBastNumber || "BAST";
        setFeedback({
          type: "success",
          message: `Dokumen BAST "${createdNo}" berhasil dibuat. Cetak BAST untuk TTD Kagud.`
        });
      }
      setFormOpen(false);
      await fetchBastDocuments();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menyimpan data Dokumen BAST."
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
    const label = resolveBastNumber(deleteTarget);

    setDeleting(true);
    setFeedback({ type: "", message: "" });
    try {
      await api.delete(`${ENDPOINT}/${deleteTarget.id}`);
      setFeedback({
        type: "success",
        message: `Dokumen BAST "${label}" berhasil dihapus.`
      });
      if (detailRow?.id === deleteTarget.id) setDetailRow(null);
      setDeleteTarget(null);
      await fetchBastDocuments();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menghapus Dokumen BAST."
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
    ? " — Tinjauan Mutu BAST"
    : isWeighClerk
    ? " — Pencatatan Timbang BAST"
    : isSecurity
    ? " — Monitoring Serah Terima"
    : "";

  const pageDescription = isQc
    ? "Tinjau dokumen Berita Acara Serah Terima (BAST) terkait pemeriksaan mutu komoditas dan cetak dokumen bila diperlukan."
    : isWeighClerk
    ? "Buat dan kelola draf Berita Acara Serah Terima (BAST) beserta kuantitas kg & karung, lalu cetak formulir."
    : isSecurity
    ? "Pantau daftar dokumen BAST, pihak penyerah & penerima, rekanan, serta status penerbitan dokumen."
    : "Buat Berita Acara Serah Terima (BAST), cetak formulir untuk TTD Kepala Gudang (Kagud), unggah kembali hasil scan, dan terbitkan resmi (ISSUED).";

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
              Dokumen BAST{pageTitleSuffix}
            </h1>
            <p className="text-xs md:text-sm text-slate-500 mt-0.5">
              {pageDescription}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchBastDocuments}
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
                Buat Dokumen BAST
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
            <div className="text-xs text-slate-500">Total Dokumen BAST</div>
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
          <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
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

              <div className="relative inline-flex items-center text-xs">
                <select
                  value={bastTypeFilter}
                  onChange={(e) => {
                    setBastTypeFilter(e.target.value);
                    setPage(1);
                  }}
                  className="appearance-none pl-3 pr-8 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-medium focus:outline-none"
                >
                  <option value="ALL">Semua Jenis BAST</option>
                  {BAST_TYPE_OPTIONS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {BAST_TYPE_SHORT_MAP[t.value]}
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
                <div className="w-44">
                  <AsyncSearchableSelect
                    placeholder="Filter Unit Gudang..."
                    searchPlaceholder="Cari unit..."
                    emptyText="Unit tidak ditemukan."
                    value={unitFilterId}
                    selectedLabel={unitFilterName}
                    fetchOptions={fetchFilterWarehouseUnits}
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

              <div className="w-44">
                <AsyncSearchableSelect
                  placeholder="Filter Rekanan..."
                  searchPlaceholder="Cari rekanan..."
                  emptyText="Rekanan tidak ditemukan."
                  value={counterpartyFilterId}
                  selectedLabel={counterpartyFilterName}
                  fetchOptions={fetchCounterparties}
                  onSelectOption={(opt) => {
                    setCounterpartyFilterId(opt ? String(opt.id) : "");
                    setCounterpartyFilterName(
                      opt ? opt.name || opt.code || "" : ""
                    );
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
                placeholder="Cari no. BAST, penyerah, penerima..."
                className="w-full px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Memuat data Dokumen BAST...
            </div>
          ) : rows.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-400">
              {canCreateDoc
                ? 'Belum ada data Dokumen BAST. Klik "Buat Dokumen BAST" untuk membuat data baru.'
                : "Belum ada data Dokumen BAST."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] uppercase text-slate-500">
                    <th className="py-3 px-4 w-12">#</th>
                    <th className="py-3 px-4">No. BAST &amp; Jenis</th>
                    <th className="py-3 px-4">Kompleks &amp; Unit</th>
                    <th className="py-3 px-4">Rekanan &amp; Serah Terima</th>
                    <th className="py-3 px-4">Tanggal BAST</th>
                    <th className="py-3 px-4">Kuantitas</th>
                    <th className="py-3 px-4">Dokumen TTD Kagud</th>
                    <th className="py-3 px-4">Status / Approval</th>
                    {hasAnyRowAction && <th className="py-3 px-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {rows.map((row, idx) => {
                    const bastNo = resolveBastNumber(row);
                    const status = String(row.status || "DRAFT").toUpperCase();
                    const approvalStatus = String(
                      row.approval_status || "PENDING"
                    ).toUpperCase();
                    const rowNumber = (page - 1) * limit + idx + 1;
                    const totalKg = resolveTotalWeightKg(row);
                    const totalBags = resolveTotalQtyBags(row);
                    const signedUrl = resolveSignedDocUrl(row);
                    const typeShort =
                      BAST_TYPE_SHORT_MAP[
                        String(row.bast_type || "").toUpperCase()
                      ] ||
                      row.bast_type ||
                      "-";

                    return (
                      <tr
                        key={row.id || bastNo || rowNumber}
                        onClick={() => openDetailModal(row)}
                        className="hover:bg-indigo-50/40 dark:hover:bg-slate-900/40 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 text-xs text-slate-400">
                          {rowNumber}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                            {bastNo}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {typeShort} ({row.reference_type || "MANUAL"})
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                          <div className="font-medium text-slate-800 dark:text-slate-100">
                            {resolveUnitLabel(row)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {resolveComplexLabel(row)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                          <div>{resolveCounterpartyLabel(row)}</div>
                          <div className="text-[10px] text-slate-400">
                            {pickText(row, ["handed_over_by_name"], "-")} →{" "}
                            {pickText(row, ["received_by_name"], "-")}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatDateOnly(row.bast_date)}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap">
                          <div>{formatNumber(totalKg, " kg")}</div>
                          <div className="text-[10px] text-slate-400">
                            {formatNumber(totalBags, " karung")}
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
                                disabled={printingId === row.id}
                                onClick={(e) => handlePrintBastDoc(row, e)}
                                title="Cetak / Download BAST untuk ditandatangani Kagud"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                              >
                                <Icon
                                  icon="solar:printer-linear"
                                  width="14"
                                  height="14"
                                />
                                {printingId === row.id ? "..." : "BAST"}
                              </button>
                            )}

                            {canApproveDoc &&
                            approvalStatus === "PENDING" &&
                            status !== "CANCELLED" ? (
                              <button
                                type="button"
                                onClick={(e) => openApproveUploadModal(row, e)}
                                title="Upload scan BAST bertanda tangan Kagud untuk mengubah approval_status menjadi APPROVED"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 cursor-pointer"
                              >
                                <Icon
                                  icon="solar:upload-minimalistic-linear"
                                  width="14"
                                  height="14"
                                />
                                Upload TTD
                              </button>
                            ) : signedUrl ? (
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
                            ) : isSecurity ? (
                              <span className="text-[11px] text-slate-400">
                                -
                              </span>
                            ) : null}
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
                                  disabled={issuingId === row.id}
                                  onClick={(e) => handleIssueDocument(row, e)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                                >
                                  <Icon
                                    icon="solar:check-read-linear"
                                    width="14"
                                    height="14"
                                  />
                                  {issuingId === row.id ? "..." : "Terbitkan"}
                                </button>
                              )}

                            {canEditDoc && status === "DRAFT" && (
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
                                Edit
                              </button>
                            )}

                            {canDeleteDoc && status !== "ISSUED" && (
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

        {/* Modal Upload Dokumen TTD Kagud -> approval_status APPROVED */}
        {canApproveDoc && approveTarget && (
          <div
            onClick={() => !uploadingApproval && setApproveTarget(null)}
            className="fixed inset-0 z-[55] flex items-center justify-center bg-black/45 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 shadow-xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-mono font-bold text-sky-600 dark:text-sky-400">
                    {resolveBastNumber(approveTarget)}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Upload Scan BAST TTD Kepala Gudang
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Unggah scan/foto BAST yang sudah ditandatangani Kagud untuk mengubah approval menjadi{" "}
                    <strong className="text-sky-600 dark:text-sky-400">
                      APPROVED
                    </strong>
                    .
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
                  onClick={(e) => handlePrintBastDoc(approveTarget, e)}
                  className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  <Icon
                    icon="solar:printer-linear"
                    width="15"
                    height="15"
                  />
                  Cetak / PDF BAST
                </button>
              </div>

              <form
                onSubmit={handleConfirmUploadApproval}
                className="space-y-4 text-xs"
              >
                <div>
                  <label className="block font-medium mb-1.5 text-slate-700 dark:text-slate-300">
                    File Scan BAST Ter-TTD Kagud (document_file) *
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
                          Format PDF, JPG, JPEG, atau PNG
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
                    placeholder="Contoh: BAST lengkap & bertanda tangan sah, ACC"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                  />
                </div>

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
                    disabled={uploadingApproval || !signedFile}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50 cursor-pointer"
                  >
                    <Icon
                      icon="solar:check-circle-linear"
                      width="16"
                      height="16"
                    />
                    {uploadingApproval
                      ? "Mengunggah..."
                      : "Upload & Set APPROVED"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Form Tambah / Edit */}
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
                  {editingId ? "Edit Dokumen BAST" : "Buat Dokumen BAST"}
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
                      Nomor BAST (Opsional / Auto)
                    </label>
                    <input
                      type="text"
                      value={form.bast_number}
                      onChange={(e) =>
                        setForm({ ...form, bast_number: e.target.value })
                      }
                      placeholder="Otomatis jika dikosongkan"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 uppercase font-mono text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Jenis BAST (bast_type) *
                    </label>
                    <div className="relative">
                      <select
                        required
                        value={form.bast_type}
                        onChange={(e) =>
                          setForm({ ...form, bast_type: e.target.value })
                        }
                        className="w-full appearance-none px-3 py-2 pr-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-medium"
                      >
                        {BAST_TYPE_OPTIONS.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                      <Icon
                        icon="solar:alt-arrow-down-linear"
                        width="15"
                        height="15"
                        className="pointer-events-none absolute right-2.5 top-2.5 text-slate-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Tanggal BAST (bast_date) *
                    </label>
                    <input
                      type="date"
                      required
                      value={form.bast_date}
                      onChange={(e) =>
                        setForm({ ...form, bast_date: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
                    />
                  </div>
                </div>

                {/* Referensi Dokumen */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Sumber Referensi (reference_type) *
                    </label>
                    <div className="relative">
                      <select
                        required
                        value={form.reference_type}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            reference_type: e.target.value,
                            reference_id: "",
                            reference_label: ""
                          })
                        }
                        className="w-full appearance-none px-3 py-2 pr-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-medium"
                      >
                        {REFERENCE_TYPE_OPTIONS.map((r) => (
                          <option key={r.value} value={r.value}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                      <Icon
                        icon="solar:alt-arrow-down-linear"
                        width="15"
                        height="15"
                        className="pointer-events-none absolute right-2.5 top-2.5 text-slate-400"
                      />
                    </div>
                  </div>

                  <AsyncSearchableSelect
                    label="Dokumen Referensi (Auto-isi Header & Item)"
                    required={form.reference_type !== "MANUAL"}
                    disabled={form.reference_type === "MANUAL"}
                    placeholder={
                      form.reference_type === "MANUAL"
                        ? "Mode Manual (Tanpa referensi order)"
                        : "Pilih Nomor Dokumen Referensi..."
                    }
                    searchPlaceholder="Cari nomor dokumen order..."
                    emptyText="Dokumen order tidak ditemukan."
                    value={form.reference_id}
                    selectedLabel={form.reference_label}
                    fetchOptions={fetchReferenceOrders}
                    onSelectOption={handleSelectReferenceOrder}
                    getOptionLabel={(opt) => opt.doc_number}
                    getOptionSubLabel={(opt) =>
                      opt.counterparty?.name || opt.status || ""
                    }
                  />
                </div>

                {/* Master Organisasi & Gudang */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <AsyncSearchableSelect
                    label="Kancab BULOG"
                    required
                    placeholder="Pilih Kancab..."
                    searchPlaceholder="Cari Kancab BULOG..."
                    emptyText="Kancab tidak ditemukan."
                    value={form.bulog_branch_id}
                    selectedLabel={form.bulog_branch_name}
                    fetchOptions={fetchBulogBranches}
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
                    label="Kompleks Gudang"
                    required
                    placeholder="Pilih Kompleks..."
                    searchPlaceholder="Cari kompleks gudang..."
                    emptyText="Kompleks gudang tidak ditemukan."
                    value={form.complex_id}
                    selectedLabel={form.complex_name}
                    fetchOptions={fetchWarehouseComplexes}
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
                    label="Unit Gudang"
                    required
                    placeholder="Pilih Unit Gudang..."
                    searchPlaceholder="Cari unit gudang..."
                    emptyText="Unit gudang tidak ditemukan."
                    value={form.warehouse_unit_id}
                    selectedLabel={form.warehouse_unit_name}
                    fetchOptions={fetchWarehouseUnits}
                    onSelectOption={(opt) => {
                      const derivedComplexId =
                        opt?.complex_id ||
                        opt?.complex?.id ||
                        opt?.warehouseComplex?.id ||
                        "";
                      const derivedComplexName =
                        opt?.complex?.name ||
                        opt?.warehouseComplex?.name ||
                        "";
                      const derivedBranchId =
                        opt?.bulog_branch_id || opt?.bulogBranch?.id || "";
                      const derivedBranchName = opt?.bulogBranch?.name || "";

                      setForm((prev) => ({
                        ...prev,
                        warehouse_unit_id: opt ? String(opt.id) : "",
                        warehouse_unit_name: opt ? opt.name || opt.code || "" : "",
                        complex_id: opt
                          ? String(derivedComplexId || prev.complex_id || "")
                          : prev.complex_id,
                        complex_name: opt
                          ? derivedComplexName || prev.complex_name || ""
                          : prev.complex_name,
                        bulog_branch_id: opt
                          ? String(derivedBranchId || prev.bulog_branch_id || "")
                          : prev.bulog_branch_id,
                        bulog_branch_name: opt
                          ? derivedBranchName || prev.bulog_branch_name || ""
                          : prev.bulog_branch_name
                      }));
                    }}
                    getOptionLabel={(opt) => opt.name}
                    getOptionSubLabel={(opt) => opt.code}
                  />

                  <AsyncSearchableSelect
                    label="Rekanan Terkait"
                    required
                    placeholder="Pilih Rekanan..."
                    searchPlaceholder="Cari rekanan / mitra..."
                    emptyText="Rekanan tidak ditemukan."
                    value={form.counterparty_id}
                    selectedLabel={form.counterparty_name}
                    fetchOptions={fetchCounterparties}
                    onSelectOption={(opt) =>
                      setForm((prev) => ({
                        ...prev,
                        counterparty_id: opt ? String(opt.id) : "",
                        counterparty_name: opt ? opt.name || opt.code || "" : ""
                      }))
                    }
                    getOptionLabel={(opt) => opt.name}
                    getOptionSubLabel={(opt) => opt.code}
                  />
                </div>

                {/* Pihak Serah Terima & Catatan */}
                <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 space-y-3">
                  <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    Pihak Serah Terima &amp; Catatan Berita Acara
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Pihak Yang Menyerahkan *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.handed_over_by_name}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            handed_over_by_name: e.target.value
                          })
                        }
                        placeholder="Nama lengkap penyerah"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Pihak Yang Menerima *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.received_by_name}
                        onChange={(e) =>
                          setForm({ ...form, received_by_name: e.target.value })
                        }
                        placeholder="Nama lengkap penerima"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Catatan (notes)
                      </label>
                      <input
                        type="text"
                        value={form.notes}
                        onChange={(e) =>
                          setForm({ ...form, notes: e.target.value })
                        }
                        placeholder="Catatan serah terima..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Rincian Item Barang (bast_items) */}
                <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        Rincian Item Komoditas (BAST Items)
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        Subtotal: {formItemsSummary.totalKg.toLocaleString("id-ID")}{" "}
                        kg • {formItemsSummary.totalBags.toLocaleString("id-ID")}{" "}
                        karung
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={addFormItem}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 cursor-pointer"
                    >
                      <Icon icon="solar:add-circle-linear" width="15" height="15" />
                      Tambah Baris
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {form.items.map((item, idx) => (
                      <div
                        key={`item-${idx}`}
                        className="p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-2.5"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <AsyncSearchableSelect
                            label="Stapel (stapel_id)"
                            required
                            placeholder="Pilih Stapel..."
                            searchPlaceholder="Cari kode stapel..."
                            emptyText="Stapel tidak ditemukan."
                            value={item.stapel_id}
                            selectedLabel={item.stapel_code}
                            fetchOptions={fetchStapels}
                            onSelectOption={(opt) =>
                              handleItemChange(idx, {
                                stapel_id: opt ? String(opt.id) : "",
                                stapel_code: opt
                                  ? opt.code || opt.name || ""
                                  : ""
                              })
                            }
                            getOptionLabel={(opt) => opt.code}
                            getOptionSubLabel={(opt) => opt.name}
                          />

                          <AsyncSearchableSelect
                            label="Komoditas (commodity_id)"
                            required
                            placeholder="Pilih Komoditas..."
                            searchPlaceholder="Cari komoditas..."
                            emptyText="Komoditas tidak ditemukan."
                            value={item.commodity_id}
                            selectedLabel={item.commodity_name}
                            fetchOptions={fetchCommodities}
                            onSelectOption={(opt) =>
                              handleItemChange(idx, {
                                commodity_id: opt ? String(opt.id) : "",
                                commodity_name: opt
                                  ? opt.name || opt.code || ""
                                  : ""
                              })
                            }
                            getOptionLabel={(opt) => opt.name}
                            getOptionSubLabel={(opt) => opt.code}
                          />

                          <AsyncSearchableSelect
                            label="Kemasan (packaging_type_id)"
                            required
                            placeholder="Pilih Kemasan..."
                            searchPlaceholder="Cari kemasan..."
                            emptyText="Kemasan tidak ditemukan."
                            value={item.packaging_type_id}
                            selectedLabel={item.packaging_name}
                            fetchOptions={fetchPackagingTypes}
                            onSelectOption={(opt) =>
                              handleItemChange(idx, {
                                packaging_type_id: opt ? String(opt.id) : "",
                                packaging_name: opt
                                  ? opt.name || opt.code || ""
                                  : ""
                              })
                            }
                            getOptionLabel={(opt) => opt.name}
                            getOptionSubLabel={(opt) =>
                              opt.weight_kg ? `${opt.weight_kg} kg` : opt.code
                            }
                          />
                        </div>

                        <div className="flex flex-wrap items-end gap-2.5">
                          <div className="w-36">
                            <label className="block text-xs font-medium mb-1">
                              Karung (qty_bags) *
                            </label>
                            <input
                              type="number"
                              min="1"
                              step="1"
                              required
                              value={item.qty_bags}
                              onChange={(e) =>
                                handleItemChange(idx, {
                                  qty_bags: e.target.value
                                })
                              }
                              placeholder="0"
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
                            />
                          </div>

                          <div className="w-40">
                            <label className="block text-xs font-medium mb-1">
                              Netto Kg (net_weight_kg) *
                            </label>
                            <input
                              type="number"
                              min="0.01"
                              step="0.01"
                              required
                              value={item.net_weight_kg}
                              onChange={(e) =>
                                handleItemChange(idx, {
                                  net_weight_kg: e.target.value
                                })
                              }
                              placeholder="0.00"
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400"
                            />
                          </div>

                          <div className="flex-1 min-w-[160px]">
                            <label className="block text-xs font-medium mb-1">
                              Keterangan Item (remarks)
                            </label>
                            <input
                              type="text"
                              value={item.remarks}
                              onChange={(e) =>
                                handleItemChange(idx, { remarks: e.target.value })
                              }
                              placeholder="Opsional..."
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs"
                            />
                          </div>

                          {form.items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeFormItem(idx)}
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

        {/* Modal Konfirmasi Hapus Custom */}
        {canDeleteDoc && deleteTarget && (
          <div
            onClick={() => !deleting && setDeleteTarget(null)}
            className="fixed inset-0 z-[55] flex items-center justify-center bg-black/45 p-4"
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
                    Hapus Dokumen BAST?
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Dokumen{" "}
                    <strong className="text-slate-800 dark:text-slate-200">
                      {resolveBastNumber(deleteTarget)}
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

        {/* Modal Detail Dokumen BAST */}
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
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {resolveBastNumber(detailRow)}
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
                    {resolveCounterpartyLabel(detailRow)}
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
                <div className="p-3.5 rounded-xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      Dokumen Berita Acara &amp; Persetujuan Kepala Gudang (Kagud)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {detailSignedDocUrl
                        ? `Dokumen terunggah: ${
                            detailRow.approved_doc_name || "Dokumen BAST TTD Kagud"
                          }`
                        : "Cetak BAST, minta TTD Kagud, lalu unggah kembali untuk approval."}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canPrintDoc && (
                      <button
                        type="button"
                        disabled={printingId === detailRow.id}
                        onClick={(e) => handlePrintBastDoc(detailRow, e)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Icon
                          icon="solar:printer-linear"
                          width="15"
                          height="15"
                        />
                        Cetak / PDF BAST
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
                      String(
                        detailRow.approval_status || "PENDING"
                      ).toUpperCase() === "PENDING" &&
                      String(detailRow.status || "DRAFT").toUpperCase() !==
                        "CANCELLED" && (
                        <button
                          type="button"
                          onClick={(e) => openApproveUploadModal(detailRow, e)}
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
                          disabled={issuingId === detailRow.id}
                          onClick={(e) => handleIssueDocument(detailRow, e)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                        >
                          <Icon
                            icon="solar:check-read-linear"
                            width="15"
                            height="15"
                          />
                          {issuingId === detailRow.id
                            ? "Menerbitkan..."
                            : "Terbitkan BAST"}
                        </button>
                      )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-t border-slate-100 dark:border-slate-800 pt-3.5">
                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">
                    Jenis &amp; Referensi BAST
                  </div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {BAST_TYPE_SHORT_MAP[
                      String(detailRow.bast_type || "").toUpperCase()
                    ] || detailRow.bast_type}{" "}
                    • {detailRow.reference_type || "MANUAL"}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Tanggal BAST</div>
                  <div className="font-mono font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {formatDateOnly(detailRow.bast_date)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">
                    Kancab &amp; Kompleks Gudang
                  </div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {resolveBranchLabel(detailRow)} •{" "}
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
                  <div className="text-[11px] text-slate-400">
                    Yang Menyerahkan → Yang Menerima
                  </div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {pickText(detailRow, ["handed_over_by_name"], "-")} →{" "}
                    {pickText(detailRow, ["received_by_name"], "-")}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">
                    Total Kuantitas
                  </div>
                  <div className="font-mono font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5">
                    {formatNumber(resolveTotalWeightKg(detailRow), " kg")} •{" "}
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {formatNumber(resolveTotalQtyBags(detailRow), " karung")}
                    </span>
                  </div>
                </div>

                {detailRow.notes && (
                  <div className="sm:col-span-2 p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                    <div className="text-[11px] text-slate-400">Catatan BAST</div>
                    <div className="text-slate-700 dark:text-slate-200 mt-0.5">
                      {detailRow.notes}
                    </div>
                  </div>
                )}

                {detailRow.approval_notes && (
                  <div className="sm:col-span-2 p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                    <div className="text-[11px] text-slate-400">
                      Catatan Persetujuan Kagud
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
                  Rincian Item Komoditas ({detailItems.length})
                </h4>

                {loadingDetail ? (
                  <div className="py-5 text-center text-xs text-slate-400">
                    Memuat rincian BAST...
                  </div>
                ) : detailItems.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-400 text-center">
                    Belum ada rincian item pada dokumen BAST ini.
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden max-h-52 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase text-slate-500">
                        <tr>
                          <th className="py-2 px-3">Komoditas</th>
                          <th className="py-2 px-3">Stapel</th>
                          <th className="py-2 px-3">Kemasan</th>
                          <th className="py-2 px-3">Keterangan</th>
                          <th className="py-2 px-3 text-right">Kuantitas</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {detailItems.map((it, i) => (
                          <tr key={it.id || i}>
                            <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-100">
                              {pickText(
                                it,
                                ["commodity.name", "commodity_name"],
                                "-"
                              )}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-300">
                              {pickText(it, ["stapel.code", "stapel.name"], "-")}
                            </td>
                            <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                              {pickText(
                                it,
                                ["packagingType.name", "packaging_name"],
                                "-"
                              )}
                            </td>
                            <td className="py-2 px-3 text-slate-500">
                              {it.remarks || "-"}
                            </td>
                            <td className="py-2 px-3 font-mono text-right text-slate-700 dark:text-slate-200 whitespace-nowrap">
                              {formatNumber(resolveItemWeightKg(it), " kg")} (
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
                    <button
                      type="button"
                      onClick={(e) => {
                        const target = detailRow;
                        setDetailRow(null);
                        openEditModal(target, e);
                      }}
                      className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-50 text-amber-700 hover:bg-amber-100 cursor-pointer"
                    >
                      Edit BAST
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
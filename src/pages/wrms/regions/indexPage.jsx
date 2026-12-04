import { useState, useEffect, useCallback } from "react";
import { Icon } from "@iconify/react";
import DashboardLayout from "../../../components/layout/DashboardLayout";
import api from "../../../services/api";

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

const resolveRegionLabel = (row) => {
  const rawType = pickText(row, [
    "level",
    "type",
    "region_type",
    "category",
    "kind"
  ]).toLowerCase();

  const name =
    pickText(row, [
      "name",
      "region_name",
      "village_name",
      "district_name",
      "regency_name",
      "province_name"
    ]) || "-";

  const lowerName = name.toLowerCase();

  if (
    rawType.includes("prov") ||
    rawType === "1" ||
    lowerName.startsWith("provinsi ")
  ) {
    return {
      name,
      levelLabel: "Provinsi",
      badgeClass:
        "bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800"
    };
  }

  if (
    rawType.includes("kab") ||
    rawType.includes("kota") ||
    rawType.includes("regency") ||
    rawType.includes("city") ||
    rawType === "2" ||
    lowerName.startsWith("kabupaten ") ||
    lowerName.startsWith("kota ")
  ) {
    return {
      name,
      levelLabel: "Kabupaten/Kota",
      badgeClass:
        "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800"
    };
  }

  if (
    rawType.includes("kec") ||
    rawType.includes("district") ||
    rawType === "3" ||
    lowerName.startsWith("kecamatan ")
  ) {
    return {
      name,
      levelLabel: "Kecamatan",
      badgeClass:
        "bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800"
    };
  }

  if (
    rawType.includes("desa") ||
    rawType.includes("kel") ||
    rawType.includes("village") ||
    rawType === "4" ||
    lowerName.startsWith("desa ") ||
    lowerName.startsWith("kelurahan ")
  ) {
    return {
      name,
      levelLabel: "Desa/Kelurahan",
      badgeClass:
        "bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800"
    };
  }

  // Fallback jika BE tidak mengirim kolom level/type eksplisit
  const hasDistrictField = Boolean(
    pickText(row, ["district_id", "kecamatan_id", "district_name", "kecamatan"])
  );
  const hasVillageField = Boolean(
    pickText(row, ["village_id", "desa_id", "village_name", "desa", "kelurahan"])
  );

  if (hasVillageField) {
    return {
      name,
      levelLabel: "Desa/Kelurahan",
      badgeClass:
        "bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800"
    };
  }

  if (hasDistrictField) {
    return {
      name,
      levelLabel: "Kecamatan",
      badgeClass:
        "bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800"
    };
  }

  return {
    name,
    levelLabel: "Wilayah",
    badgeClass:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
  };
};

const resolveParentSummary = (row) => {
  const parts = [
    pickText(row, ["district_name", "kecamatan", "district.name"]),
    pickText(row, ["regency_name", "kabupaten_kota", "kabupaten", "kota", "regency.name"]),
    pickText(row, ["province_name", "provinsi", "province.name"]),
    pickText(row, ["parent_name", "parent.name", "description"])
  ].filter(Boolean);

  return Array.from(new Set(parts)).join(" · ") || "-";
};

export default function RegionIndexPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // State Server-Side DataTable
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedRegion, setSelectedRegion] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchRegions = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = { page, limit };
      if (searchQuery) params.search = searchQuery;
      if (statusFilter !== "ALL") params.status = statusFilter;

      const res = await api.get("/regions", { params });
      const payload = res.data || {};
      const meta = payload.meta || payload.pagination || {};

      const list = Array.isArray(payload.data)
        ? payload.data
        : Array.isArray(payload.rows)
          ? payload.rows
          : Array.isArray(payload)
            ? payload
            : [];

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
          "Gagal memuat data wilayah dari server."
      );
    } finally {
      setLoading(false);
    }
  }, [page, limit, searchQuery, statusFilter]);

  useEffect(() => {
    fetchRegions();
  }, [fetchRegions]);

  const startIndex = totalItems === 0 ? 0 : (page - 1) * limit + 1;
  const endIndex = Math.min(page * limit, totalItems);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header Halaman */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white">
              Wilayah (Regions)
            </h1>
            <p className="text-xs md:text-sm text-slate-500 mt-0.5">
              Data referensi wilayah kerja Provinsi, Kabupaten/Kota, Kecamatan, dan Desa/Kelurahan.
            </p>
          </div>

          <button
            type="button"
            onClick={fetchRegions}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs md:text-sm font-medium bg-white dark:bg-card border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors self-start sm:self-auto cursor-pointer"
          >
            <Icon
              icon="solar:refresh-linear"
              width="16"
              height="16"
              className={loading ? "animate-spin" : ""}
            />
            {loading ? "Memuat..." : "Refresh Data"}
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-4 rounded-xl text-sm">
            {error}
          </div>
        )}

        {/* Ringkasan Singkat */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">Total Data Wilayah</div>
            <div className="text-2xl font-bold mt-1">
              {totalItems.toLocaleString("id-ID")}
            </div>
          </div>
          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">Halaman Aktif</div>
            <div className="text-2xl font-bold text-indigo-600 mt-1">
              {page} / {totalPages}
            </div>
          </div>
          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">Baris Per Halaman</div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">
              {limit}
            </div>
          </div>
        </div>

        {/* DataTable Container */}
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
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(Number(e.target.value));
                    setPage(1);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-medium focus:outline-none"
                >
                  {[10, 25, 50, 100].map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="w-full lg:w-80">
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari kode atau nama wilayah..."
                className="w-full px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Memuat data wilayah...
            </div>
          ) : rows.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Tidak ada data wilayah yang ditemukan.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] uppercase text-slate-500">
                    <th className="py-3 px-4 w-14">#</th>
                    <th className="py-3 px-4">Kode</th>
                    <th className="py-3 px-4">Wilayah</th>
                    <th className="py-3 px-4">Cakupan / Induk</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {rows.map((reg, idx) => {
                    const status = String(reg.status || "ACTIVE").toUpperCase();
                    const isActive = status === "ACTIVE";
                    const rowNumber = (page - 1) * limit + idx + 1;
                    const info = resolveRegionLabel(reg);

                    return (
                      <tr
                        key={reg.id || reg.code || rowNumber}
                        onClick={() => setSelectedRegion({ ...reg, _info: info })}
                        className="hover:bg-indigo-50/40 dark:hover:bg-slate-900/40 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 text-xs text-slate-400">
                          {rowNumber.toLocaleString("id-ID")}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                          {reg.code || "-"}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-slate-800 dark:text-slate-100">
                              {info.name}
                            </span>
                            <span
                              className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-semibold ${info.badgeClass}`}
                            >
                              ({info.levelLabel})
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-500 max-w-md truncate">
                          {resolveParentSummary(reg)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              isActive
                                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                            }`}
                          >
                            {status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Footer Pagination DataTable */}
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

        {/* Modal Info Detail Wilayah (Read-Only) */}
        {selectedRegion && (
          <div
            onClick={() => setSelectedRegion(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 shadow-xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {selectedRegion.code || "WILAYAH"}
                  </span>
                  <h3 className="text-base font-bold mt-0.5">
                    {selectedRegion._info?.name || selectedRegion.name || "-"}{" "}
                    <span className="text-xs font-semibold text-slate-500">
                      ({selectedRegion._info?.levelLabel || "Wilayah"})
                    </span>
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRegion(null)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <Icon icon="solar:close-circle-linear" width="22" height="22" />
                </button>
              </div>

              <div className="space-y-2.5 text-xs border-t border-slate-100 dark:border-slate-800 pt-3">
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">Tingkat Wilayah</span>
                  <span className="font-semibold text-right">
                    {selectedRegion._info?.levelLabel || "Wilayah"}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">Cakupan / Induk</span>
                  <span className="font-medium text-right">
                    {resolveParentSummary(selectedRegion)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">Status</span>
                  <span className="font-semibold text-right">
                    {selectedRegion.status || "ACTIVE"}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">Diperbarui</span>
                  <span className="text-right">
                    {formatDateTime(
                      selectedRegion.updated_at || selectedRegion.created_at
                    )}
                  </span>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedRegion(null)}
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
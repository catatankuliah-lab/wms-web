/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect, useCallback, useMemo } from "react";
import { Icon } from "@iconify/react";
import DashboardLayout from "../../../components/layout/DashboardLayout";
import api from "../../../services/api";

const ROLE_OPTIONS = [
  { value: "SUPERADMIN", label: "SUPERADMIN" },
  { value: "COMPLEX_HEAD", label: "COMPLEX_HEAD" },
  { value: "UNIT_HEAD", label: "UNIT_HEAD" },
  { value: "QC_OFFICER", label: "QC_OFFICER" },
  { value: "WEIGH_CLERK", label: "WEIGH_CLERK" },
  { value: "SECURITY", label: "SECURITY" }
];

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
  if (Array.isArray(p.users)) return p.users;
  if (Array.isArray(p)) return p;
  return [];
};

const resolveRole = (u) =>
  pickText(u, ["role", "role_name", "user_role", "Role.name"], "USER").toUpperCase();

const EMPTY_FORM = {
  name: "",
  username: "",
  email: "",
  phone: "",
  role: "UNIT_HEAD",
  password: "",
  status: "ACTIVE"
};

export default function UserManagementPage() {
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
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Modal Detail & CRUD State
  const [detailRow, setDetailRow] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = { page, limit };
      if (searchQuery) params.search = searchQuery;
      if (roleFilter !== "ALL") params.role = roleFilter;
      if (statusFilter !== "ALL") params.status = statusFilter;

      const res = await api.get("/users", { params });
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
          "Gagal memuat data user dari server."
      );
    } finally {
      setLoading(false);
    }
  }, [page, limit, searchQuery, roleFilter, statusFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const activeInPage = useMemo(
    () =>
      rows.filter(
        (u) => String(u.status || "ACTIVE").toUpperCase() === "ACTIVE"
      ).length,
    [rows]
  );

  const openAddUser = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFeedback({ type: "", message: "" });
    setFormOpen(true);
  };

  const openEditModal = (row, e) => {
    e?.stopPropagation();
    setEditingId(row.id);
    setForm({
      name: pickText(row, ["name", "full_name", "nama"]),
      username: pickText(row, ["username", "user_name"]),
      email: pickText(row, ["email"]),
      phone: pickText(row, ["phone", "no_hp", "no_telp"]),
      role: resolveRole(row) || "UNIT_HEAD",
      password: "",
      status: String(row.status || "ACTIVE").toUpperCase()
    });
    setFeedback({ type: "", message: "" });
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: "", message: "" });

    const payload = {
      name: form.name.trim(),
      username: form.username.trim() || undefined,
      email: form.email.trim() || undefined,
      phone: form.phone.trim() || null,
      role: form.role,
      status: form.status
    };

    if (form.password.trim()) {
      payload.password = form.password.trim();
    }

    try {
      if (editingId) {
        await api.put(`/users/${editingId}`, payload);
        setFeedback({
          type: "success",
          message: "Data user berhasil diperbarui."
        });
      } else {
        await api.post("/users", payload);
        setFeedback({
          type: "success",
          message: "User baru berhasil ditambahkan."
        });
      }
      setFormOpen(false);
      await fetchUsers();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menyimpan data user ke server."
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (row, e) => {
    e?.stopPropagation();
    const label = pickText(row, ["name", "email", "username"], "user ini");
    if (!window.confirm(`Hapus user "${label}"?`)) return;

    setFeedback({ type: "", message: "" });
    try {
      await api.delete(`/users/${row.id}`);
      setFeedback({
        type: "success",
        message: `User "${label}" berhasil dihapus.`
      });
      if (detailRow?.id === row.id) setDetailRow(null);
      await fetchUsers();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menghapus data user."
      });
    }
  };

  const startIndex = totalItems === 0 ? 0 : (page - 1) * limit + 1;
  const endIndex = Math.min(page * limit, totalItems);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white">
              Manajemen User
            </h1>
            <p className="text-xs md:text-sm text-slate-500 mt-0.5">
              Kelola akun pengguna, role akses, dan status aktif pengguna sistem WRMS.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchUsers}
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

            <button
              type="button"
              onClick={openAddUser}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs md:text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs cursor-pointer"
            >
              <Icon icon="solar:add-circle-linear" width="17" height="17" />
              Tambah User
            </button>
          </div>
        </div>

        {/* Feedback */}
        {feedback.message && (
          <div
            className={`p-4 rounded-xl text-sm border-l-4 ${
              feedback.type === "error"
                ? "bg-red-50 border-red-500 text-red-700"
                : "bg-emerald-50 border-emerald-500 text-emerald-700"
            }`}
          >
            {feedback.message}
          </div>
        )}

        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-4 rounded-xl text-sm">
            {error}
          </div>
        )}

        {/* Ringkasan */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">Total User Terdaftar</div>
            <div className="text-2xl font-bold mt-1">
              {totalItems.toLocaleString("id-ID")}
            </div>
          </div>
          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">User Aktif (Halaman Ini)</div>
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

        {/* Tabel */}
        <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Filter Role */}
              <div className="relative inline-flex items-center">
                <select
                  value={roleFilter}
                  onChange={(e) => {
                    setRoleFilter(e.target.value);
                    setPage(1);
                  }}
                  className="appearance-none pl-3 pr-9 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-medium focus:outline-none"
                >
                  <option value="ALL">Semua Role</option>
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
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

              {/* Filter Status */}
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
                placeholder="Cari nama, email, atau username..."
                className="w-full px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Memuat data user...
            </div>
          ) : rows.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Belum ada data user. Klik &ldquo;Tambah User&rdquo; untuk membuat akun baru.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] uppercase text-slate-500">
                    <th className="py-3 px-4 w-12">#</th>
                    <th className="py-3 px-4">Nama Lengkap</th>
                    <th className="py-3 px-4">Email / Username</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {rows.map((u, idx) => {
                    const name = pickText(u, ["name", "full_name", "nama"], "-");
                    const email = pickText(u, ["email"], "");
                    const username = pickText(u, ["username", "user_name"], "");
                    const role = resolveRole(u);
                    const status = String(u.status || "ACTIVE").toUpperCase();
                    const isActive = status === "ACTIVE";
                    const rowNumber = (page - 1) * limit + idx + 1;

                    return (
                      <tr
                        key={u.id || email || rowNumber}
                        onClick={() => setDetailRow(u)}
                        className="hover:bg-indigo-50/40 dark:hover:bg-slate-900/40 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 text-xs text-slate-400">
                          {rowNumber}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-slate-100">
                          {name}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                          <div>{email || "-"}</div>
                          {username && (
                            <div className="text-[11px] text-slate-400 font-mono">
                              @{username}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-block px-2.5 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                            {role}
                          </span>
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
                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={(e) => openEditModal(u, e)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 cursor-pointer"
                          >
                            <Icon icon="solar:pen-linear" width="14" height="14" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDelete(u, e)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-950/50 dark:text-red-300 cursor-pointer"
                          >
                            <Icon
                              icon="solar:trash-bin-trash-linear"
                              width="14"
                              height="14"
                            />
                            Hapus
                          </button>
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

        {/* Modal Form Tambah / Edit User */}
        {formOpen && (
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
                  {editingId ? "Edit User" : "Tambah User"}
                </h3>
                <button
                  type="button"
                  onClick={() => !submitting && setFormOpen(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <Icon icon="solar:close-circle-linear" width="22" height="22" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Nama Lengkap *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Contoh: Budi Santoso"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) =>
                        setForm({ ...form, email: e.target.value })
                      }
                      placeholder="user@petropacific.com"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Username
                    </label>
                    <input
                      type="text"
                      value={form.username}
                      onChange={(e) =>
                        setForm({ ...form, username: e.target.value })
                      }
                      placeholder="username"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Role *
                    </label>
                    <div className="relative flex items-center">
                      <select
                        value={form.role}
                        onChange={(e) =>
                          setForm({ ...form, role: e.target.value })
                        }
                        className="w-full appearance-none pl-3 pr-10 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                      >
                        {ROLE_OPTIONS.map((r) => (
                          <option key={r.value} value={r.value}>
                            {r.label}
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
                      Status
                    </label>
                    <div className="relative flex items-center">
                      <select
                        value={form.status}
                        onChange={(e) =>
                          setForm({ ...form, status: e.target.value })
                        }
                        className="w-full appearance-none pl-3 pr-10 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      No. HP / Telepon
                    </label>
                    <input
                      type="text"
                      value={form.phone}
                      onChange={(e) =>
                        setForm({ ...form, phone: e.target.value })
                      }
                      placeholder="0812xxxxxxxx"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      {editingId ? "Password Baru (Opsional)" : "Password *"}
                    </label>
                    <input
                      type="password"
                      required={!editingId}
                      value={form.password}
                      onChange={(e) =>
                        setForm({ ...form, password: e.target.value })
                      }
                      placeholder={
                        editingId
                          ? "Kosongkan jika tidak diubah"
                          : "Minimal 6 karakter"
                      }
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

        {/* Modal Detail User */}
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
                    {resolveRole(detailRow)}
                  </span>
                  <h3 className="text-base font-bold mt-0.5">
                    {pickText(detailRow, ["name", "full_name", "nama"], "-")}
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
                  <span className="text-slate-400">Email</span>
                  <span className="font-medium text-right">
                    {pickText(detailRow, ["email"], "-")}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">Username</span>
                  <span className="font-mono text-right">
                    {pickText(detailRow, ["username", "user_name"], "-")}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">No. HP</span>
                  <span className="font-medium text-right">
                    {pickText(detailRow, ["phone", "no_hp", "no_telp"], "-")}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">Status</span>
                  <span className="font-semibold text-right">
                    {detailRow.status || "ACTIVE"}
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
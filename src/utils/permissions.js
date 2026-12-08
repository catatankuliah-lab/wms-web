export const WRMS_ROLES = {
  SUPERADMIN: "SUPERADMIN",
  COMPLEX_HEAD: "COMPLEX_HEAD",
  UNIT_HEAD: "UNIT_HEAD",
  QC_OFFICER: "QC_OFFICER",
  WEIGH_CLERK: "WEIGH_CLERK",
  SECURITY: "SECURITY"
};

export const ALL_WRMS_ROLES = [
  WRMS_ROLES.SUPERADMIN,
  WRMS_ROLES.COMPLEX_HEAD,
  WRMS_ROLES.UNIT_HEAD,
  WRMS_ROLES.QC_OFFICER,
  WRMS_ROLES.WEIGH_CLERK,
  WRMS_ROLES.SECURITY
];

export const ALLOWED_WRMS_ROLES = ALL_WRMS_ROLES;

export const ROLE_BASE_PATHS = {
  [WRMS_ROLES.SUPERADMIN]: "/super-admin",
  [WRMS_ROLES.COMPLEX_HEAD]: "/complex-head",
  [WRMS_ROLES.UNIT_HEAD]: "/unit-head",
  [WRMS_ROLES.QC_OFFICER]: "/qc",
  [WRMS_ROLES.WEIGH_CLERK]: "/weigh-clerk",
  [WRMS_ROLES.SECURITY]: "/security"
};

export const normalizeWrmsRole = (role) => {
  const clean = String(role || "").trim().toUpperCase();
  if (clean === "SUPER_ADMIN") return WRMS_ROLES.SUPERADMIN;
  return clean;
};

export const getWrmsDashboardPath = (role) => {
  const cleanRole = normalizeWrmsRole(role);
  const base = ROLE_BASE_PATHS[cleanRole];
  return base ? `${base}/dashboard` : "/login";
};

// MATRIKS IZIN TERPUSAT
const FEATURE_MATRIX = {
  // 1. Master Data
  regions: {
    view: ["SUPERADMIN"],
    create: ["SUPERADMIN"],
    edit: ["SUPERADMIN"],
    delete: ["SUPERADMIN"]
  },
  bulog_branches: {
    view: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD"],
    create: ["SUPERADMIN"],
    edit: ["SUPERADMIN"],
    delete: ["SUPERADMIN"]
  },
  warehouse_unit_types: {
    view: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD"],
    create: ["SUPERADMIN"],
    edit: ["SUPERADMIN"],
    delete: ["SUPERADMIN"]
  },
  commodities: {
    view: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD", "QC_OFFICER", "WEIGH_CLERK"],
    create: ["SUPERADMIN"],
    edit: ["SUPERADMIN"],
    delete: ["SUPERADMIN"]
  },
  packaging_types: {
    view: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD", "QC_OFFICER", "WEIGH_CLERK"],
    create: ["SUPERADMIN"],
    edit: ["SUPERADMIN"],
    delete: ["SUPERADMIN"]
  },
  counterparties: {
    view: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD", "WEIGH_CLERK", "SECURITY"],
    create: ["SUPERADMIN", "COMPLEX_HEAD"],
    edit: ["SUPERADMIN", "COMPLEX_HEAD"],
    delete: ["SUPERADMIN", "COMPLEX_HEAD"]
  },

  // 2. Infrastruktur Gudang
  warehouse_complexes: {
    view: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD"],
    create: ["SUPERADMIN"],
    edit: ["SUPERADMIN", "COMPLEX_HEAD"],
    delete: ["SUPERADMIN"]
  },
  warehouse_units: {
    view: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD", "QC_OFFICER", "WEIGH_CLERK"],
    create: ["SUPERADMIN", "COMPLEX_HEAD"],
    edit: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD"],
    delete: ["SUPERADMIN", "COMPLEX_HEAD"]
  },
  warehouse_zones: {
    view: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD", "QC_OFFICER", "WEIGH_CLERK"],
    create: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD"],
    edit: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD"],
    delete: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD"]
  },
  stapels: {
    view: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD", "QC_OFFICER", "WEIGH_CLERK"],
    create: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD"],
    edit: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD"],
    delete: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD"]
  },
  cctv_cameras: {
    view: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD", "SECURITY"],
    create: ["SUPERADMIN"],
    edit: ["SUPERADMIN"],
    delete: ["SUPERADMIN"]
  },

  // 3. Stok & Transaksi
  stock_batches: {
    view: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD", "QC_OFFICER", "WEIGH_CLERK"],
    create: [],
    edit: [],
    delete: []
  },
  inbound_orders: {
    view: ALL_WRMS_ROLES,
    create: ["SUPERADMIN", "UNIT_HEAD", "WEIGH_CLERK"],
    edit: ["SUPERADMIN", "UNIT_HEAD", "WEIGH_CLERK", "QC_OFFICER"],
    delete: ["SUPERADMIN", "UNIT_HEAD", "WEIGH_CLERK"],
    approve: ["SUPERADMIN", "UNIT_HEAD"]
  },
  outbound_orders: {
    view: ALL_WRMS_ROLES,
    create: ["SUPERADMIN", "UNIT_HEAD", "WEIGH_CLERK"],
    edit: ["SUPERADMIN", "UNIT_HEAD", "WEIGH_CLERK", "QC_OFFICER"],
    delete: ["SUPERADMIN", "UNIT_HEAD", "WEIGH_CLERK"],
    approve: ["SUPERADMIN", "UNIT_HEAD"]
  },
  stock_mutations: {
    view: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD", "QC_OFFICER", "WEIGH_CLERK"],
    create: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD", "WEIGH_CLERK"],
    edit: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD", "WEIGH_CLERK"],
    delete: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD", "WEIGH_CLERK"],
    approve: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD"]
  },
  stock_opnames: {
    view: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD", "QC_OFFICER", "WEIGH_CLERK"],
    create: ["SUPERADMIN", "UNIT_HEAD", "QC_OFFICER", "WEIGH_CLERK"],
    edit: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD", "QC_OFFICER", "WEIGH_CLERK"],
    delete: ["SUPERADMIN", "UNIT_HEAD"],
    approve: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD"]
  },
  bast_documents: {
    view: ALL_WRMS_ROLES,
    create: ["SUPERADMIN", "UNIT_HEAD", "WEIGH_CLERK"],
    edit: ["SUPERADMIN", "UNIT_HEAD", "WEIGH_CLERK"],
    delete: ["SUPERADMIN", "UNIT_HEAD"],
    approve: ["SUPERADMIN", "UNIT_HEAD"]
  },

  // 4. Pengguna & Audit
  users: {
    view: ["SUPERADMIN"],
    create: ["SUPERADMIN"],
    edit: ["SUPERADMIN"],
    delete: ["SUPERADMIN"]
  },
  activity_logs: {
    view: ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD"],
    create: [],
    edit: [],
    delete: []
  }
};

export const getWrmsPermissions = (user) => {
  const role = normalizeWrmsRole(user?.role || localStorage.getItem("user_role"));

  const isSuperAdmin = role === WRMS_ROLES.SUPERADMIN;
  const isComplexHead = role === WRMS_ROLES.COMPLEX_HEAD;
  const isUnitHead = role === WRMS_ROLES.UNIT_HEAD;
  const isQc = role === WRMS_ROLES.QC_OFFICER;
  const isWeighClerk = role === WRMS_ROLES.WEIGH_CLERK;
  const isSecurity = role === WRMS_ROLES.SECURITY;

  const getModuleAccess = (featureKey) => {
    const rule = FEATURE_MATRIX[featureKey] || {};
    return {
      canView: Array.isArray(rule.view) ? rule.view.includes(role) : false,
      canCreate: Array.isArray(rule.create) ? rule.create.includes(role) : false,
      canEdit: Array.isArray(rule.edit) ? rule.edit.includes(role) : false,
      canDelete: Array.isArray(rule.delete) ? rule.delete.includes(role) : false,
      canApprove: Array.isArray(rule.approve) ? rule.approve.includes(role) : false
    };
  };

  return {
    role,
    isSuperAdmin,
    isComplexHead,
    isUnitHead,
    isQc,
    isWeighClerk,
    isSecurity,
    scopedUnitId:
      isUnitHead || isQc || isWeighClerk
        ? user?.assigned_unit_id || localStorage.getItem("assigned_unit_id") || null
        : null,
    scopedComplexId: isComplexHead
      ? user?.assigned_complex_id || localStorage.getItem("assigned_complex_id") || null
      : null,
    getModuleAccess,
    canManageMasterData: isSuperAdmin,
    canManageCounterparties: isSuperAdmin || isComplexHead,
    canManageComplexes: isSuperAdmin || isComplexHead,
    canCreateWarehouseUnit: isSuperAdmin || isComplexHead,
    canEditWarehouseUnit: isSuperAdmin || isComplexHead || isUnitHead,
    canDeleteWarehouseUnit: isSuperAdmin || isComplexHead,
    canManageZonesAndStapels: isSuperAdmin || isComplexHead || isUnitHead,
    canManageCctv: isSuperAdmin,
    canManageStockBatches: false,
    canCreateOrEditTx: isSuperAdmin || isUnitHead || isWeighClerk,
    canDeleteDraftTx: isSuperAdmin || isUnitHead || isWeighClerk,
    canVerifyAndApproveTx: isSuperAdmin || isUnitHead
  };
};
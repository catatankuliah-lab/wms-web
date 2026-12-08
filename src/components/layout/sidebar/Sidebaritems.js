import { uniqueId } from "lodash";
import { ALL_WRMS_ROLES, WRMS_ROLES } from "../../../utils/permissions";

const OPS_AND_HEAD_ROLES = [
  WRMS_ROLES.SUPERADMIN,
  WRMS_ROLES.COMPLEX_HEAD,
  WRMS_ROLES.UNIT_HEAD,
  WRMS_ROLES.QC_OFFICER,
  WRMS_ROLES.WEIGH_CLERK,
];

const HEAD_ROLES = [
  WRMS_ROLES.SUPERADMIN,
  WRMS_ROLES.COMPLEX_HEAD,
  WRMS_ROLES.UNIT_HEAD,
];

const SidebarContent = [
  {
    heading: "Utama",
    roles: ALL_WRMS_ROLES,
    children: [
      {
        name: "Dashboard",
        icon: "solar:home-angle-linear",
        id: uniqueId(),
        url: "/dashboard",
        roles: ALL_WRMS_ROLES,
      },
    ],
  },
  {
    heading: "Master & BULOG",
    roles: ALL_WRMS_ROLES,
    children: [
      {
        name: "Wilayah (Regions)",
        icon: "solar:map-point-linear",
        id: uniqueId(),
        url: "/regions",
        roles: [WRMS_ROLES.SUPERADMIN],
      },
      {
        name: "Kancab BULOG",
        icon: "solar:buildings-2-linear",
        id: uniqueId(),
        url: "/bulog-branches",
        roles: HEAD_ROLES,
      },
      {
        name: "Tipe Unit Gudang",
        icon: "solar:layers-linear",
        id: uniqueId(),
        url: "/warehouse-unit-types",
        roles: HEAD_ROLES,
      },
      {
        name: "Komoditas",
        icon: "solar:box-minimalistic-linear",
        id: uniqueId(),
        url: "/commodities",
        roles: OPS_AND_HEAD_ROLES,
      },
      {
        name: "Jenis Kemasan",
        icon: "solar:archive-linear",
        id: uniqueId(),
        url: "/packaging-types",
        roles: OPS_AND_HEAD_ROLES,
      },
      {
        name: "Rekanan (Counterparty)",
        icon: "solar:users-group-rounded-linear",
        id: uniqueId(),
        url: "/counterparties",
        roles: [
          WRMS_ROLES.SUPERADMIN,
          WRMS_ROLES.COMPLEX_HEAD,
          WRMS_ROLES.UNIT_HEAD,
          WRMS_ROLES.WEIGH_CLERK,
          WRMS_ROLES.SECURITY,
        ],
      },
    ],
  },
  {
    heading: "Infrastruktur Gudang",
    roles: ALL_WRMS_ROLES,
    children: [
      {
        name: "Kompleks Gudang",
        icon: "solar:buildings-linear",
        id: uniqueId(),
        url: "/warehouse-complexes",
        roles: HEAD_ROLES,
      },
      {
        name: "Unit Gudang",
        icon: "solar:shop-linear",
        id: uniqueId(),
        url: "/warehouse-units",
        roles: OPS_AND_HEAD_ROLES,
      },
      {
        name: "Zona Gudang",
        icon: "solar:widget-4-linear",
        id: uniqueId(),
        url: "/warehouse-zones",
        roles: OPS_AND_HEAD_ROLES,
      },
      {
        name: "Stapel",
        icon: "solar:layers-minimalistic-linear",
        id: uniqueId(),
        url: "/stapels",
        roles: OPS_AND_HEAD_ROLES,
      },
      {
        name: "Kamera CCTV",
        icon: "solar:videocamera-record-linear",
        id: uniqueId(),
        url: "/cctv-cameras",
        roles: [
          WRMS_ROLES.SUPERADMIN,
          WRMS_ROLES.COMPLEX_HEAD,
          WRMS_ROLES.UNIT_HEAD,
          WRMS_ROLES.SECURITY,
        ],
      },
    ],
  },
  {
    heading: "Stok & Transaksi",
    roles: ALL_WRMS_ROLES,
    children: [
      {
        name: "Batch Stok",
        icon: "solar:database-linear",
        id: uniqueId(),
        url: "/stock-batches",
        roles: OPS_AND_HEAD_ROLES,
      },
      {
        name: "Inbound (Penerimaan)",
        icon: "solar:import-linear",
        id: uniqueId(),
        url: "/inbound-orders",
        roles: ALL_WRMS_ROLES,
      },
      {
        name: "Outbound (Pengeluaran)",
        icon: "solar:export-linear",
        id: uniqueId(),
        url: "/outbound-orders",
        roles: ALL_WRMS_ROLES,
      },
      {
        name: "Mutasi Stok",
        icon: "solar:transfer-horizontal-linear",
        id: uniqueId(),
        url: "/stock-mutations",
        roles: OPS_AND_HEAD_ROLES,
      },
      {
        name: "Stock Opname",
        icon: "solar:clipboard-check-linear",
        id: uniqueId(),
        url: "/stock-opnames",
        roles: OPS_AND_HEAD_ROLES,
      },
      {
        name: "Dokumen BAST",
        icon: "solar:document-text-linear",
        id: uniqueId(),
        url: "/bast-documents",
        roles: ALL_WRMS_ROLES,
      },
    ],
  },
  {
    heading: "Pengguna & Audit",
    roles: HEAD_ROLES,
    children: [
      {
        name: "Manajemen User",
        icon: "solar:user-id-linear",
        id: uniqueId(),
        url: "/users",
        roles: [WRMS_ROLES.SUPERADMIN],
      },
      {
        name: "Activity Logs",
        icon: "solar:history-linear",
        id: uniqueId(),
        url: "/activity-logs",
        roles: HEAD_ROLES,
      },
    ],
  },
];

export default SidebarContent;
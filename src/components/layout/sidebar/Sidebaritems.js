import { uniqueId } from "lodash";

const SidebarContent = [
  {
    heading: "Utama",
    roles: ["SUPERADMIN"],
    children: [
      {
        name: "Dashboard",
        icon: "solar:home-angle-linear",
        id: uniqueId(),
        url: "/dashboard",
        roles: ["SUPERADMIN"],
      },
    ],
  },
  {
    heading: "Master & BULOG",
    roles: ["SUPERADMIN"],
    children: [
      {
        name: "Wilayah (Regions)",
        icon: "solar:map-point-linear",
        id: uniqueId(),
        url: "/regions",
        roles: ["SUPERADMIN"],
      },
      {
        name: "Kancab BULOG",
        icon: "solar:buildings-2-linear",
        id: uniqueId(),
        url: "/bulog-branches",
        roles: ["SUPERADMIN"],
      },
      {
        name: "Tipe Unit Gudang",
        icon: "solar:layers-linear",
        id: uniqueId(),
        url: "/warehouse-unit-types",
        roles: ["SUPERADMIN"],
      },
      {
        name: "Komoditas",
        icon: "solar:box-minimalistic-linear",
        id: uniqueId(),
        url: "/commodities",
        roles: ["SUPERADMIN"],
      },
      {
        name: "Jenis Kemasan",
        icon: "solar:archive-linear",
        id: uniqueId(),
        url: "/packaging-types",
        roles: ["SUPERADMIN"],
      },
      {
        name: "Rekanan (Counterparty)",
        icon: "solar:users-group-rounded-linear",
        id: uniqueId(),
        url: "/counterparties",
        roles: ["SUPERADMIN"],
      },
    ],
  },
  {
    heading: "Infrastruktur Gudang",
    roles: ["SUPERADMIN"],
    children: [
      {
        name: "Kompleks Gudang",
        icon: "solar:buildings-linear",
        id: uniqueId(),
        url: "/warehouse-complexes",
        roles: ["SUPERADMIN"],
      },
      {
        name: "Unit Gudang",
        icon: "solar:shop-linear",
        id: uniqueId(),
        url: "/warehouse-units",
        roles: ["SUPERADMIN"],
      },
      {
        name: "Zona Gudang",
        icon: "solar:widget-4-linear",
        id: uniqueId(),
        url: "/warehouse-zones",
        roles: ["SUPERADMIN"],
      },
      {
        name: "Stapel",
        icon: "solar:layers-minimalistic-linear",
        id: uniqueId(),
        url: "/stapels",
        roles: ["SUPERADMIN"],
      },
      {
        name: "Kamera CCTV",
        icon: "solar:videocamera-record-linear",
        id: uniqueId(),
        url: "/cctv-cameras",
        roles: ["SUPERADMIN"],
      },
    ],
  },
  {
    heading: "Stok & Transaksi",
    roles: ["SUPERADMIN"],
    children: [
      {
        name: "Batch Stok",
        icon: "solar:database-linear",
        id: uniqueId(),
        url: "/stock-batches",
        roles: ["SUPERADMIN"],
      },
      {
        name: "Inbound (Penerimaan)",
        icon: "solar:import-linear",
        id: uniqueId(),
        url: "/inbound-orders",
        roles: ["SUPERADMIN"],
      },
      {
        name: "Outbound (Pengeluaran)",
        icon: "solar:export-linear",
        id: uniqueId(),
        url: "/outbound-orders",
        roles: ["SUPERADMIN"],
      },
      {
        name: "Mutasi Stok",
        icon: "solar:transfer-horizontal-linear",
        id: uniqueId(),
        url: "/stock-mutations",
        roles: ["SUPERADMIN"],
      },
      {
        name: "Stock Opname",
        icon: "solar:clipboard-check-linear",
        id: uniqueId(),
        url: "/stock-opnames",
        roles: ["SUPERADMIN"],
      },
      {
        name: "Dokumen BAST",
        icon: "solar:document-text-linear",
        id: uniqueId(),
        url: "/bast-documents",
        roles: ["SUPERADMIN"],
      },
    ],
  },
  {
    heading: "Pengguna & Audit",
    roles: ["SUPERADMIN"],
    children: [
      {
        name: "Manajemen User",
        icon: "solar:user-id-linear",
        id: uniqueId(),
        url: "/users",
        roles: ["SUPERADMIN"],
      },
      {
        name: "Activity Logs",
        icon: "solar:history-linear",
        id: uniqueId(),
        url: "/activity-logs",
        roles: ["SUPERADMIN"],
      },
    ],
  },
];

export default SidebarContent;
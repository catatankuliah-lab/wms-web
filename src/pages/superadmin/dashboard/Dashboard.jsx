import { useState, useContext, useMemo } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@iconify/react";
import DashboardLayout from "../../../components/layout/DashboardLayout";
import { AuthContext } from "../../../context/AuthContext";

const formatKg = (val) => {
  const num = Number(val || 0);
  if (Number.isNaN(num)) return "0 kg";
  return `${num.toLocaleString("id-ID", { maximumFractionDigits: 2 })} kg`;
};

const formatTon = (val) => {
  const num = Number(val || 0) / 1000;
  if (Number.isNaN(num)) return "0,00 Ton";
  return `${num.toLocaleString("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })} Ton`;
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

const getTodayLocalDateStr = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const isSameDay = (dateInput, targetYmd) => {
  if (!dateInput) return false;
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput).startsWith(targetYmd);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}` === targetYmd;
};

const getCapacityTheme = (percent) => {
  if (percent >= 90) {
    return {
      label: "PENUH / KRITIS",
      barClass: "bg-gradient-to-r from-red-500 to-rose-600",
      badgeClass:
        "bg-red-100 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800",
      textClass: "text-red-600 dark:text-red-400",
      dotClass: "bg-red-600"
    };
  }
  if (percent >= 75) {
    return {
      label: "HAMPIR PENUH",
      barClass: "bg-gradient-to-r from-amber-400 to-orange-500",
      badgeClass:
        "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
      textClass: "text-amber-600 dark:text-amber-400",
      dotClass: "bg-amber-500"
    };
  }
  if (percent >= 40) {
    return {
      label: "NORMAL",
      barClass: "bg-gradient-to-r from-emerald-500 to-teal-500",
      badgeClass:
        "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
      textClass: "text-emerald-600 dark:text-emerald-400",
      dotClass: "bg-emerald-500"
    };
  }
  return {
    label: "LONGGAR",
    barClass: "bg-gradient-to-r from-sky-500 to-blue-600",
    badgeClass:
      "bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
    textClass: "text-sky-600 dark:text-sky-400",
    dotClass: "bg-sky-500"
  };
};

const extractOrderKg = (order, type) => {
  if (!order) return 0;
  if (type === "INBOUND") {
    return Number(order.total_net_weight_kg ?? 0);
  }
  return Number(order.total_shipped_weight_kg ?? 0);
};

// Dataset dummy padat: 4 Kompleks -> 11 Unit -> 26 Zona -> 62 Stapel terisi semua
const buildMassiveDummyData = (todayYmd) => {
  const complexes = [
    {
      id: "cmp-crb-01",
      code: "KMP-CRB-01",
      name: "Kompleks Pegambiran Cirebon",
      fullName: "Kompleks Pergudangan Pegambiran Cirebon",
      address: "Jl. Pegambiran No. 45, Lemahwungkuk, Kota Cirebon"
    },
    {
      id: "cmp-idm-02",
      code: "KMP-IDM-02",
      name: "Kompleks Jatibarang Indramayu",
      fullName: "Kompleks Pergudangan Jatibarang Indramayu",
      address: "Jl. Raya Jatibarang - Karangampel Km. 4, Indramayu"
    },
    {
      id: "cmp-sbg-03",
      code: "KMP-SBG-03",
      name: "Kompleks Pamanukan Subang",
      fullName: "Kompleks Pergudangan Pamanukan Subang",
      address: "Jl. Pantura Pamanukan No. 112, Subang"
    },
    {
      id: "cmp-krw-04",
      code: "KMP-KRW-04",
      name: "Kompleks Telukjambe Karawang",
      fullName: "Kompleks Pergudangan Telukjambe Karawang",
      address: "Kawasan Industri Telukjambe Timur, Karawang"
    }
  ];

  const complexConfigs = [
    {
      complexId: "cmp-crb-01",
      units: [
        {
          code: "GDG-CRB-U1",
          name: "Gudang Semi Modern U1 (Beras CBP)",
          capKg: 1800000,
          zones: [
            {
              code: "ZN-CRB-1A",
              name: "Zona Utara A",
              stapels: [
                { code: "STP-CRB-1A1", name: "Stapel 1A-1 · Beras CBP Thai 5%", commodity: "Beras CBP", cap: 600000, ratio: 0.98 },
                { code: "STP-CRB-1A2", name: "Stapel 1A-2 · Beras CBP Viet 5%", commodity: "Beras CBP", cap: 600000, ratio: 0.95 }
              ]
            },
            {
              code: "ZN-CRB-1B",
              name: "Zona Selatan B",
              stapels: [
                { code: "STP-CRB-1B1", name: "Stapel 1B-1 · Beras CBP Lokal", commodity: "Beras CBP", cap: 300000, ratio: 0.92 },
                { code: "STP-CRB-1B2", name: "Stapel 1B-2 · Beras CBP Cadangan", commodity: "Beras CBP", cap: 300000, ratio: 0.90 }
              ]
            }
          ]
        },
        {
          code: "GDG-CRB-U2",
          name: "Gudang Konvensional U2 (Beras SPHP)",
          capKg: 1400000,
          zones: [
            {
              code: "ZN-CRB-2A",
              name: "Zona Timur A",
              stapels: [
                { code: "STP-CRB-2A1", name: "Stapel 2A-1 · Beras SPHP 5kg", commodity: "Beras SPHP", cap: 450000, ratio: 0.96 },
                { code: "STP-CRB-2A2", name: "Stapel 2A-2 · Beras SPHP 10kg", commodity: "Beras SPHP", cap: 450000, ratio: 0.91 }
              ]
            },
            {
              code: "ZN-CRB-2B",
              name: "Zona Barat B",
              stapels: [
                { code: "STP-CRB-2B1", name: "Stapel 2B-1 · Beras SPHP Karung", commodity: "Beras SPHP", cap: 500000, ratio: 0.93 }
              ]
            }
          ]
        },
        {
          code: "GDG-CRB-U3",
          name: "Gudang Penyangga U3 (Gula & Minyak)",
          capKg: 1000000,
          zones: [
            {
              code: "ZN-CRB-3A",
              name: "Zona Utama A",
              stapels: [
                { code: "STP-CRB-3A1", name: "Stapel 3A-1 · Gula Kristal Putih", commodity: "Gula Konsumsi", cap: 500000, ratio: 0.94 },
                { code: "STP-CRB-3A2", name: "Stapel 3A-2 · Minyak Goreng Kemasan", commodity: "Minyakita", cap: 500000, ratio: 0.89 }
              ]
            }
          ]
        }
      ]
    },
    {
      complexId: "cmp-idm-02",
      units: [
        {
          code: "GDG-IDM-U1",
          name: "Gudang Filial U1 (Gabah Kering Giling)",
          capKg: 2000000,
          zones: [
            {
              code: "ZN-IDM-1A",
              name: "Blok Silo & Karung A",
              stapels: [
                { code: "STP-IDM-1A1", name: "Stapel 1A-1 · GKG Panen Indramayu", commodity: "Gabah GKG", cap: 500000, ratio: 0.88 },
                { code: "STP-IDM-1A2", name: "Stapel 1A-2 · GKG Mitra Tani", commodity: "Gabah GKG", cap: 500000, ratio: 0.82 },
                { code: "STP-IDM-1A3", name: "Stapel 1A-3 · GKG Pengadaan DN", commodity: "Gabah GKG", cap: 500000, ratio: 0.79 }
              ]
            },
            {
              code: "ZN-IDM-1B",
              name: "Blok Karung B",
              stapels: [
                { code: "STP-IDM-1B1", name: "Stapel 1B-1 · GKG Cadangan Filial", commodity: "Gabah GKG", cap: 500000, ratio: 0.77 }
              ]
            }
          ]
        },
        {
          code: "GDG-IDM-U2",
          name: "Gudang Filial U2 (Beras Medium)",
          capKg: 1500000,
          zones: [
            {
              code: "ZN-IDM-2A",
              name: "Zona Distribusi A",
              stapels: [
                { code: "STP-IDM-2A1", name: "Stapel 2A-1 · Beras Medium Jatibarang", commodity: "Beras Medium", cap: 500000, ratio: 0.84 },
                { code: "STP-IDM-2A2", name: "Stapel 2A-2 · Beras Medium Karangampel", commodity: "Beras Medium", cap: 500000, ratio: 0.80 }
              ]
            },
            {
              code: "ZN-IDM-2B",
              name: "Zona Cadangan B",
              stapels: [
                { code: "STP-IDM-2B1", name: "Stapel 2B-1 · Beras SPHP Filial", commodity: "Beras SPHP", cap: 500000, ratio: 0.78 }
              ]
            }
          ]
        },
        {
          code: "GDG-IDM-U3",
          name: "Gudang Filial U3 (Komoditas Pangan)",
          capKg: 1000000,
          zones: [
            {
              code: "ZN-IDM-3A",
              name: "Zona Pangan A",
              stapels: [
                { code: "STP-IDM-3A1", name: "Stapel 3A-1 · Gula Konsumsi Filial", commodity: "Gula Konsumsi", cap: 500000, ratio: 0.83 },
                { code: "STP-IDM-3A2", name: "Stapel 3A-2 · Minyakita Filial", commodity: "Minyakita", cap: 500000, ratio: 0.76 }
              ]
            }
          ]
        }
      ]
    },
    {
      complexId: "cmp-sbg-03",
      units: [
        {
          code: "GDG-SBG-U1",
          name: "Gudang Sentra U1 (Beras Premium & CBP)",
          capKg: 1600000,
          zones: [
            {
              code: "ZN-SBG-1A",
              name: "Zona Penerimaan A",
              stapels: [
                { code: "STP-SBG-1A1", name: "Stapel 1A-1 · Beras CBP Pamanukan", commodity: "Beras CBP", cap: 400000, ratio: 0.65 },
                { code: "STP-SBG-1A2", name: "Stapel 1A-2 · Beras Medium Subang", commodity: "Beras Medium", cap: 400000, ratio: 0.58 }
              ]
            },
            {
              code: "ZN-SBG-1B",
              name: "Zona Penyimpanan B",
              stapels: [
                { code: "STP-SBG-1B1", name: "Stapel 1B-1 · Beras SPHP 5kg", commodity: "Beras SPHP", cap: 400000, ratio: 0.54 },
                { code: "STP-SBG-1B2", name: "Stapel 1B-2 · Beras SPHP 10kg", commodity: "Beras SPHP", cap: 400000, ratio: 0.52 }
              ]
            }
          ]
        },
        {
          code: "GDG-SBG-U2",
          name: "Gudang Sentra U2 (Gabah & Pangan)",
          capKg: 1200000,
          zones: [
            {
              code: "ZN-SBG-2A",
              name: "Zona Gabah A",
              stapels: [
                { code: "STP-SBG-2A1", name: "Stapel 2A-1 · GKG Panen Subang", commodity: "Gabah GKG", cap: 600000, ratio: 0.62 }
              ]
            },
            {
              code: "ZN-SBG-2B",
              name: "Zona Pangan B",
              stapels: [
                { code: "STP-SBG-2B1", name: "Stapel 2B-1 · Gula Kristal Putih", commodity: "Gula Konsumsi", cap: 600000, ratio: 0.56 }
              ]
            }
          ]
        }
      ]
    },
    {
      complexId: "cmp-krw-04",
      units: [
        {
          code: "GDG-KRW-U1",
          name: "Gudang Penyangga U1 (Beras & Gula)",
          capKg: 1600000,
          zones: [
            {
              code: "ZN-KRW-1A",
              name: "Zona Utama A",
              stapels: [
                { code: "STP-KRW-1A1", name: "Stapel 1A-1 · Beras CBP Karawang", commodity: "Beras CBP", cap: 500000, ratio: 0.36 },
                { code: "STP-KRW-1A2", name: "Stapel 1A-2 · Beras SPHP Karawang", commodity: "Beras SPHP", cap: 500000, ratio: 0.32 }
              ]
            },
            {
              code: "ZN-KRW-1B",
              name: "Zona Buffer B",
              stapels: [
                { code: "STP-KRW-1B1", name: "Stapel 1B-1 · Gula Konsumsi Buffer", commodity: "Gula Konsumsi", cap: 600000, ratio: 0.28 }
              ]
            }
          ]
        },
        {
          code: "GDG-KRW-U2",
          name: "Gudang Penyangga U2 (Minyak & Cadangan)",
          capKg: 1400000,
          zones: [
            {
              code: "ZN-KRW-2A",
              name: "Zona Distribusi A",
              stapels: [
                { code: "STP-KRW-2A1", name: "Stapel 2A-1 · Minyakita Kemasan", commodity: "Minyakita", cap: 700000, ratio: 0.34 },
                { code: "STP-KRW-2A2", name: "Stapel 2A-2 · Beras Medium Cadangan", commodity: "Beras Medium", cap: 700000, ratio: 0.26 }
              ]
            }
          ]
        }
      ]
    }
  ];

  const units = [];
  const zones = [];
  const stapels = [];

  complexConfigs.forEach((cfg) => {
    cfg.units.forEach((uTpl, uIdx) => {
      const unitId = `unt-${cfg.complexId}-${uIdx + 1}`;
      let uStock = 0;
      let uCap = 0;

      uTpl.zones.forEach((zTpl, zIdx) => {
        const zoneId = `zn-${unitId}-${zIdx + 1}`;
        let zStock = 0;
        let zCap = 0;

        zTpl.stapels.forEach((sTpl, sIdx) => {
          const stStock = Math.round(sTpl.cap * sTpl.ratio);
          const stCap = sTpl.cap;
          zStock += stStock;
          zCap += stCap;

          stapels.push({
            id: `stp-${zoneId}-${sIdx + 1}`,
            warehouse_unit_id: unitId,
            warehouse_zone_id: zoneId,
            code: sTpl.code,
            name: sTpl.name,
            commodity_name: sTpl.commodity,
            current_stock_kg: stStock,
            max_capacity_kg: stCap,
            status: stStock / stCap >= 0.9 ? "FULL" : "ACTIVE"
          });
        });

        uStock += zStock;
        uCap += zCap;

        zones.push({
          id: zoneId,
          warehouse_unit_id: unitId,
          code: zTpl.code,
          name: zTpl.name,
          current_stock_kg: zStock,
          max_capacity_kg: zCap
        });
      });

      units.push({
        id: unitId,
        warehouse_complex_id: cfg.complexId,
        code: uTpl.code,
        name: uTpl.name,
        current_stock_kg: uStock,
        max_capacity_kg: Math.max(uCap, uTpl.capKg),
        status: "ACTIVE"
      });
    });
  });

  const inboundOrders = [
    {
      id: "inb-01",
      inbound_number: "INB-20261204-001",
      inbound_date: `${todayYmd}T07:45:00+07:00`,
      total_net_weight_kg: 185000,
      approval_status: "APPROVED"
    },
    {
      id: "inb-02",
      inbound_number: "INB-20261204-002",
      inbound_date: `${todayYmd}T09:15:00+07:00`,
      total_net_weight_kg: 120000,
      approval_status: "PENDING"
    },
    {
      id: "inb-03",
      inbound_number: "INB-20261204-003",
      inbound_date: `${todayYmd}T10:40:00+07:00`,
      total_net_weight_kg: 95000,
      approval_status: "PENDING"
    },
    {
      id: "inb-04",
      inbound_number: "INB-20261204-004",
      inbound_date: `${todayYmd}T11:20:00+07:00`,
      total_net_weight_kg: 75000,
      approval_status: "APPROVED"
    }
  ];

  const outboundOrders = [
    {
      id: "out-01",
      outbound_number: "OUT-20261204-001",
      outbound_date: `${todayYmd}T08:20:00+07:00`,
      total_shipped_weight_kg: 140000,
      approval_status: "APPROVED"
    },
    {
      id: "out-02",
      outbound_number: "OUT-20261204-002",
      outbound_date: `${todayYmd}T09:55:00+07:00`,
      total_shipped_weight_kg: 88000,
      approval_status: "PENDING"
    },
    {
      id: "out-03",
      outbound_number: "OUT-20261204-003",
      outbound_date: `${todayYmd}T11:05:00+07:00`,
      total_shipped_weight_kg: 62000,
      approval_status: "APPROVED"
    }
  ];

  const recentLogs = [
    {
      id: "log-1",
      action: "APPROVE",
      table_name: "inbound_orders",
      actor: { name: "Kepala Kompleks Cirebon" },
      created_at: `${todayYmd}T11:30:00+07:00`
    },
    {
      id: "log-2",
      action: "CREATE",
      table_name: "stock_mutations",
      actor: { name: "Kepala Unit Gudang U1" },
      created_at: `${todayYmd}T10:50:00+07:00`
    },
    {
      id: "log-3",
      action: "QC_VERIFY",
      table_name: "stock_batches",
      actor: { name: "Petugas QC BULOG" },
      created_at: `${todayYmd}T10:10:00+07:00`
    },
    {
      id: "log-4",
      action: "WEIGH_OUT",
      table_name: "outbound_orders",
      actor: { name: "Juru Timbang Jembatan" },
      created_at: `${todayYmd}T09:35:00+07:00`
    },
    {
      id: "log-5",
      action: "ISSUE_BAST",
      table_name: "bast_documents",
      actor: { name: "Nana Supriatna (Super Admin)" },
      created_at: `${todayYmd}T08:40:00+07:00`
    }
  ];

  return {
    complexes,
    units,
    zones,
    stapels,
    batchesCount: stapels.length,
    inboundOrders,
    outboundOrders,
    pendingCounts: {
      inbound: 2,
      outbound: 1,
      mutation: 4,
      opname: 2,
      bastDraft: 3
    },
    recentLogs
  };
};

export default function SuperAdminDashboard() {
  const { user } = useContext(AuthContext);
  const [selectedComplexId, setSelectedComplexId] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedUnits, setExpandedUnits] = useState({});

  const todayYmd = useMemo(() => getTodayLocalDateStr(), []);
  const dummyData = useMemo(() => buildMassiveDummyData(todayYmd), [todayYmd]);

  const {
    complexes,
    units,
    zones,
    stapels,
    batchesCount,
    inboundOrders,
    outboundOrders,
    pendingCounts,
    recentLogs
  } = dummyData;

  const complexHierarchy = useMemo(() => {
    const enrichedUnits = units.map((u) => {
      const unitZones = zones.filter((z) => z.warehouse_unit_id === u.id);
      const unitZoneIds = new Set(unitZones.map((z) => z.id));
      const unitStapels = stapels.filter(
        (s) =>
          s.warehouse_unit_id === u.id ||
          (s.warehouse_zone_id && unitZoneIds.has(s.warehouse_zone_id))
      );

      const stockKg = Number(u.current_stock_kg || 0);
      const capKg = Number(u.max_capacity_kg || 0);
      const availableKg = Math.max(0, capKg - stockKg);
      const pct = capKg > 0 ? Math.min(100, (stockKg / capKg) * 100) : 0;

      const fullStapelCount = unitStapels.filter((s) => {
        const sCap = Number(s.max_capacity_kg || 0);
        const sStock = Number(s.current_stock_kg || 0);
        return (
          String(s.status || "").toUpperCase() === "FULL" ||
          (sCap > 0 && (sStock / sCap) * 100 >= 90)
        );
      }).length;

      return {
        ...u,
        stockKg,
        capKg,
        availableKg,
        pct,
        zoneCount: unitZones.length,
        stapelCount: unitStapels.length,
        fullStapelCount,
        zonesDetail: unitZones.map((z) => {
          const zStapels = unitStapels
            .filter((s) => s.warehouse_zone_id === z.id)
            .map((s) => {
              const sCap = Number(s.max_capacity_kg || 0);
              const sStock = Number(s.current_stock_kg || 0);
              const sPct = sCap > 0 ? Math.min(100, (sStock / sCap) * 100) : 0;
              return { ...s, stockKg: sStock, capKg: sCap, pct: sPct };
            });

          const zStock = zStapels.reduce((acc, s) => acc + s.stockKg, 0);
          const zCap = zStapels.reduce((acc, s) => acc + s.capKg, 0);
          const zPct = zCap > 0 ? Math.min(100, (zStock / zCap) * 100) : 0;

          return {
            ...z,
            stapelCount: zStapels.length,
            stockKg: zStock,
            capKg: zCap,
            pct: zPct,
            stapels: zStapels
          };
        })
      };
    });

    const mapComplex = new Map();
    complexes.forEach((c) => {
      mapComplex.set(c.id, {
        ...c,
        units: []
      });
    });

    enrichedUnits.forEach((u) => {
      if (u.warehouse_complex_id && mapComplex.has(u.warehouse_complex_id)) {
        mapComplex.get(u.warehouse_complex_id).units.push(u);
      }
    });

    return Array.from(mapComplex.values()).map((c) => {
      const totalStockKg = c.units.reduce((acc, u) => acc + u.stockKg, 0);
      const totalCapacityKg = c.units.reduce((acc, u) => acc + u.capKg, 0);
      const occupancyPct =
        totalCapacityKg > 0
          ? Math.min(100, (totalStockKg / totalCapacityKg) * 100)
          : 0;
      const totalZones = c.units.reduce((acc, u) => acc + u.zoneCount, 0);
      const totalStapels = c.units.reduce((acc, u) => acc + u.stapelCount, 0);
      const criticalUnits = c.units.filter((u) => u.pct >= 90).length;

      return {
        ...c,
        totalStockKg,
        totalCapacityKg,
        occupancyPct,
        totalZones,
        totalStapels,
        criticalUnits
      };
    });
  }, [complexes, units, zones, stapels]);

  const visibleComplexes = useMemo(() => {
    if (selectedComplexId === "ALL") return complexHierarchy;
    return complexHierarchy.filter((c) => String(c.id) === String(selectedComplexId));
  }, [complexHierarchy, selectedComplexId]);

  const filteredUnits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return visibleComplexes
      .flatMap((c) =>
        c.units.map((u) => ({
          ...u,
          complexName: c.name,
          complexFullName: c.fullName || c.name
        }))
      )
      .filter((u) => {
        if (statusFilter === "CRITICAL" && u.pct < 90) return false;
        if (statusFilter === "WARNING" && (u.pct < 75 || u.pct >= 90)) return false;
        if (statusFilter === "NORMAL" && (u.pct < 40 || u.pct >= 75)) return false;
        if (statusFilter === "LOW" && u.pct >= 40) return false;

        if (!q) return true;
        const matchUnit =
          u.name.toLowerCase().includes(q) ||
          u.code.toLowerCase().includes(q) ||
          u.complexName.toLowerCase().includes(q);
        const matchZoneOrStapel = u.zonesDetail.some(
          (z) =>
            z.name.toLowerCase().includes(q) ||
            z.stapels.some(
              (s) =>
                s.name.toLowerCase().includes(q) ||
                s.code.toLowerCase().includes(q) ||
                (s.commodity_name || "").toLowerCase().includes(q)
            )
        );
        return matchUnit || matchZoneOrStapel;
      });
  }, [visibleComplexes, statusFilter, searchQuery]);

  const globalStats = useMemo(() => {
    const totalStockKg = visibleComplexes.reduce((a, c) => a + c.totalStockKg, 0);
    const totalCapacityKg = visibleComplexes.reduce(
      (a, c) => a + c.totalCapacityKg,
      0
    );
    const occupancyPct =
      totalCapacityKg > 0
        ? Math.min(100, (totalStockKg / totalCapacityKg) * 100)
        : 0;

    const totalZones = visibleComplexes.reduce((a, c) => a + c.totalZones, 0);
    const totalStapels = visibleComplexes.reduce((a, c) => a + c.totalStapels, 0);
    const totalUnits = visibleComplexes.reduce((a, c) => a + c.units.length, 0);
    const criticalUnits = visibleComplexes.reduce((a, c) => a + c.criticalUnits, 0);

    const todayInbounds = inboundOrders.filter((o) =>
      isSameDay(o.inbound_date, todayYmd)
    );
    const todayOutbounds = outboundOrders.filter((o) =>
      isSameDay(o.outbound_date, todayYmd)
    );

    const todayInboundKg = todayInbounds.reduce(
      (acc, o) => acc + extractOrderKg(o, "INBOUND"),
      0
    );
    const todayOutboundKg = todayOutbounds.reduce(
      (acc, o) => acc + extractOrderKg(o, "OUTBOUND"),
      0
    );

    return {
      totalStockKg,
      totalCapacityKg,
      occupancyPct,
      totalZones,
      totalStapels,
      totalUnits,
      criticalUnits,
      todayInboundCount: todayInbounds.length,
      todayInboundKg,
      todayOutboundCount: todayOutbounds.length,
      todayOutboundKg,
      netTodayKg: todayInboundKg - todayOutboundKg
    };
  }, [visibleComplexes, inboundOrders, outboundOrders, todayYmd]);

  const stapelAlerts = useMemo(() => {
    return stapels
      .map((s) => {
        const cap = Number(s.max_capacity_kg || 0);
        const stock = Number(s.current_stock_kg || 0);
        const pct = cap > 0 ? Math.min(100, (stock / cap) * 100) : 0;
        return { ...s, cap, stock, pct };
      })
      .filter((s) => s.pct >= 75 || String(s.status || "").toUpperCase() === "FULL")
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 6);
  }, [stapels]);

  const toggleUnitExpand = (unitId) => {
    setExpandedUnits((prev) => ({
      ...prev,
      [unitId]: !prev[unitId]
    }));
  };

  const handleExpandAll = (expand) => {
    const next = {};
    filteredUnits.forEach((u) => {
      next[u.id] = expand;
    });
    setExpandedUnits(next);
  };

  const totalPendingAll =
    pendingCounts.inbound +
    pendingCounts.outbound +
    pendingCounts.mutation +
    pendingCounts.opname;

  const overallTheme = getCapacityTheme(globalStats.occupancyPct);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Top Banner Header (Adaptif Light & Dark Theme) */}
        <div className="rounded-2xl bg-gradient-to-r from-white via-indigo-50/80 to-sky-50/80 dark:from-slate-900 dark:via-slate-800 dark:to-indigo-950 text-slate-900 dark:text-white border border-slate-200/90 dark:border-slate-800 p-6 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 dark:bg-white/10 dark:text-indigo-200 text-xs font-semibold">
                  <Icon icon="solar:shield-check-bold" width="15" height="15" />
                  PT Petro Pacific · Filial Perum BULOG
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-400/20 dark:border-amber-300/40 dark:text-amber-200 text-xs font-semibold">
                  <Icon icon="solar:presentation-graph-bold" width="14" height="14" />
                  Simulasi Demo · 4 Kompleks · 11 Unit · 26 Zona · 62 Stapel
                </span>
              </div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Command Center & Monitoring Gudang
              </h1>
              <p className="text-xs md:text-sm text-slate-600 dark:text-slate-300 mt-1">
                Halo,{" "}
                <span className="font-semibold text-slate-900 dark:text-white">
                  {user?.name || user?.nama || "Super Admin"}
                </span>{" "}
                — Ringkasan okupansi gudang, arus pemasukan & pengeluaran harian, serta status stapel.
              </p>
            </div>

            <div className="text-left lg:text-right">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Tanggal Operasional
              </div>
              <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                {new Date(`${todayYmd}T00:00:00`).toLocaleDateString("id-ID", {
                  weekday: "long",
                  day: "2-digit",
                  month: "long",
                  year: "numeric"
                })}
              </div>
            </div>
          </div>

          {/* Global Occupancy Progress Bar */}
          <div className="mt-5 pt-4 border-t border-slate-200/80 dark:border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-1.5">
              <span className="text-slate-600 dark:text-slate-300 font-medium">
                Okupansi Kapasitas:{" "}
                <strong className="text-slate-900 dark:text-white">
                  {formatTon(globalStats.totalStockKg)}
                </strong>{" "}
                dari{" "}
                <strong className="text-slate-700 dark:text-slate-200">
                  {formatTon(globalStats.totalCapacityKg)}
                </strong>
              </span>
              <span className={`font-bold ${overallTheme.textClass} dark:text-indigo-200`}>
                {globalStats.occupancyPct.toFixed(1)}% Terisi · {overallTheme.label}
              </span>
            </div>
            <div className="w-full h-3 bg-slate-200/90 dark:bg-white/15 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${overallTheme.barClass}`}
                style={{ width: `${globalStats.occupancyPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* 5 Colorful Operational KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          <Link
            to="/super-admin/inbound-orders"
            className="rounded-xl p-5 bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm hover:shadow-md transition-all"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-emerald-100">
                  Pemasukan Hari Ini (Inbound)
                </p>
                <p className="text-xl md:text-2xl font-bold mt-1">
                  {formatTon(globalStats.todayInboundKg)}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-white/20">
                <Icon icon="solar:import-bold-duotone" width="22" height="22" />
              </div>
            </div>
            <p className="text-xs text-emerald-50 mt-3">
              {globalStats.todayInboundCount} transaksi masuk ·{" "}
              {formatKg(globalStats.todayInboundKg)}
            </p>
          </Link>

          <Link
            to="/super-admin/outbound-orders"
            className="rounded-xl p-5 bg-gradient-to-br from-rose-500 to-orange-600 text-white shadow-sm hover:shadow-md transition-all"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-rose-100">
                  Pengeluaran Hari Ini (Outbound)
                </p>
                <p className="text-xl md:text-2xl font-bold mt-1">
                  {formatTon(globalStats.todayOutboundKg)}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-white/20">
                <Icon icon="solar:export-bold-duotone" width="22" height="22" />
              </div>
            </div>
            <p className="text-xs text-rose-50 mt-3">
              {globalStats.todayOutboundCount} DO keluar ·{" "}
              {formatKg(globalStats.todayOutboundKg)}
            </p>
          </Link>

          <Link
            to="/super-admin/stock-batches"
            className="rounded-xl p-5 bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-sm hover:shadow-md transition-all"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-blue-100">
                  Selisih Arus Hari Ini
                </p>
                <p className="text-xl md:text-2xl font-bold mt-1">
                  {`${globalStats.netTodayKg >= 0 ? "+" : ""}${formatTon(
                    globalStats.netTodayKg
                  )}`}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-white/20">
                <Icon icon="solar:chart-square-bold-duotone" width="22" height="22" />
              </div>
            </div>
            <p className="text-xs text-blue-100 mt-3">
              Total Stok: {formatTon(globalStats.totalStockKg)} ({batchesCount} Batch)
            </p>
          </Link>

          <Link
            to="/super-admin/warehouse-complexes"
            className="rounded-xl p-5 bg-gradient-to-br from-violet-600 to-purple-700 text-white shadow-sm hover:shadow-md transition-all"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-purple-100">
                  Infrastruktur Gudang
                </p>
                <p className="text-xl md:text-2xl font-bold mt-1">
                  {`${visibleComplexes.length} Kompleks · ${globalStats.totalUnits} Unit`}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-white/20">
                <Icon icon="solar:buildings-2-bold-duotone" width="22" height="22" />
              </div>
            </div>
            <p className="text-xs text-purple-100 mt-3">
              {globalStats.totalZones} Zona · {globalStats.totalStapels} Stapel (
              {globalStats.criticalUnits} Unit Kritis)
            </p>
          </Link>

          <Link
            to="/super-admin/stock-mutations"
            className="rounded-xl p-5 bg-gradient-to-br from-amber-500 to-yellow-600 text-white shadow-sm hover:shadow-md transition-all"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-amber-100">
                  Menunggu ACC / Draft BAST
                </p>
                <p className="text-xl md:text-2xl font-bold mt-1">
                  {`${totalPendingAll} Pending`}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-white/20">
                <Icon
                  icon="solar:clipboard-check-bold-duotone"
                  width="22"
                  height="22"
                />
              </div>
            </div>
            <p className="text-xs text-amber-50 mt-3">
              In:{pendingCounts.inbound} · Out:{pendingCounts.outbound} · Mut:
              {pendingCounts.mutation} · Opn:{pendingCounts.opname} · BAST:
              {pendingCounts.bastDraft}
            </p>
          </Link>
        </div>

        {/* Section: Tab Selector Kompleks + Ringkasan Kapasitas Kompleks */}
        <div className="bg-white dark:bg-card rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base md:text-lg font-bold">
                Pilih Kompleks Pergudangan
              </h2>
              <p className="text-xs text-slate-500">
                Pilih tab kompleks untuk memfokuskan monitoring unit, zona, dan stapel.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-500" /> &lt;40% Longgar
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> 40–74% Normal
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> 75–89% Waspada
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-red-600" /> ≥90% Penuh
              </span>
            </div>
          </div>

          {/* Tab / Pill Bar Kompleks */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedComplexId("ALL")}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-all cursor-pointer flex items-center gap-2 ${
                selectedComplexId === "ALL"
                  ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                  : "bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-300"
              }`}
            >
              <Icon icon="solar:layers-minimalistic-bold-duotone" width="16" height="16" />
              <span>Semua Kompleks</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                  selectedComplexId === "ALL"
                    ? "bg-white/20 text-white"
                    : "bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                {complexHierarchy.length}
              </span>
            </button>

            {complexHierarchy.map((comp) => {
              const theme = getCapacityTheme(comp.occupancyPct);
              const active = String(selectedComplexId) === String(comp.id);
              return (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() => setSelectedComplexId(String(comp.id))}
                  className={`px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-all cursor-pointer flex items-center gap-2.5 ${
                    active
                      ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                      : "bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-300"
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${active ? "bg-white" : theme.dotClass}`} />
                  <span>{comp.name}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                      active ? "bg-white/20 text-white" : theme.badgeClass
                    }`}
                  >
                    {comp.occupancyPct.toFixed(1)}%
                  </span>
                </button>
              );
            })}
          </div>

          {/* Kartu Ringkasan Kompleks Terpilih */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 pt-1">
            {visibleComplexes.map((comp) => {
              const theme = getCapacityTheme(comp.occupancyPct);
              return (
                <div
                  key={comp.id}
                  className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        {comp.code}
                      </span>
                      <h3 className="font-bold text-sm leading-snug truncate">
                        {comp.fullName || comp.name}
                      </h3>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {comp.address}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${theme.badgeClass}`}
                    >
                      {theme.label}
                    </span>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-500">
                        {formatTon(comp.totalStockKg)} / {formatTon(comp.totalCapacityKg)}
                      </span>
                      <span className={`font-bold ${theme.textClass}`}>
                        {comp.occupancyPct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${theme.barClass}`}
                        style={{ width: `${comp.occupancyPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                    <span>
                      <strong className="text-slate-700 dark:text-slate-200">{comp.units.length}</strong> Unit
                    </span>
                    <span>
                      <strong className="text-slate-700 dark:text-slate-200">{comp.totalZones}</strong> Zona
                    </span>
                    <span>
                      <strong className="text-slate-700 dark:text-slate-200">{comp.totalStapels}</strong> Stapel
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section: Detail Unit, Zona & Stapel yang Lebih Clean */}
        <div className="bg-white dark:bg-card rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <h2 className="text-base md:text-lg font-bold">
                Detail Unit Gudang, Zona & Stapel
              </h2>
              <p className="text-xs text-slate-500">
                Klik unit untuk melihat rincian stapel per zona dengan rapi, atau gunakan tombol buka/ringkas semua.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Filter Status */}
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-50 dark:bg-slate-900 text-xs">
                {[
                  { key: "ALL", label: "Semua" },
                  { key: "CRITICAL", label: "≥90%" },
                  { key: "WARNING", label: "75–89%" },
                  { key: "NORMAL", label: "40–74%" },
                  { key: "LOW", label: "<40%" }
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setStatusFilter(f.key)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                      statusFilter === f.key
                        ? "bg-white dark:bg-card text-indigo-600 dark:text-indigo-400 shadow-2xs font-semibold"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Search */}
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari unit, zona, stapel, komoditas..."
                className="px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 w-52 sm:w-60"
              />

              <button
                type="button"
                onClick={() => handleExpandAll(true)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Buka Stapel
              </button>
              <button
                type="button"
                onClick={() => handleExpandAll(false)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Ringkas
              </button>
            </div>
          </div>

          {filteredUnits.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              Tidak ada unit gudang yang sesuai dengan filter atau pencarian.
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredUnits.map((unit) => {
                const uTheme = getCapacityTheme(unit.pct);
                const isExpanded = Boolean(expandedUnits[unit.id]);

                return (
                  <div
                    key={unit.id}
                    className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/30 overflow-hidden"
                  >
                    {/* Header Unit */}
                    <div className="p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm md:text-base text-slate-900 dark:text-white">
                            {unit.name}
                          </span>
                          <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {unit.code}
                          </span>
                          <span className="text-xs text-slate-400">
                            · {unit.complexName}
                          </span>
                        </div>

                        {/* Pill Ringkasan Zona */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {unit.zonesDetail.map((z) => {
                            const zTheme = getCapacityTheme(z.pct);
                            return (
                              <span
                                key={z.id}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] bg-white dark:bg-card border border-slate-200/80 dark:border-slate-800"
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${zTheme.dotClass}`} />
                                <span className="font-medium">{z.name}</span>
                                <span className="text-slate-400">
                                  ({z.stapelCount} stp · {z.pct.toFixed(0)}%)
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      </div>

                      {/* Bar Kapasitas Unit & Tombol Detail Stapel */}
                      <div className="w-full xl:w-96 shrink-0 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {formatTon(unit.stockKg)}{" "}
                            <span className="font-normal text-slate-400">
                              / {formatTon(unit.capKg)}
                            </span>
                          </span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                            Sisa: {formatTon(unit.availableKg)}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded border text-[10px] font-bold ${uTheme.badgeClass}`}
                          >
                            {unit.pct.toFixed(1)}%
                          </span>
                        </div>

                        <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${uTheme.barClass}`}
                            style={{ width: `${unit.pct}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] text-slate-400">
                            {unit.zoneCount} Zona · {unit.stapelCount} Stapel terisi
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleUnitExpand(unit.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                          >
                            <span>{isExpanded ? "Sembunyikan Stapel" : "Lihat Stapel"}</span>
                            <Icon
                              icon={
                                isExpanded
                                  ? "solar:alt-arrow-up-linear"
                                  : "solar:alt-arrow-down-linear"
                              }
                              width="14"
                              height="14"
                            />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Daftar Stapel per Zona (Expandable List Rapi) */}
                    {isExpanded && (
                      <div className="px-4 pb-4 pt-2 border-t border-slate-200/70 dark:border-slate-800 bg-white/70 dark:bg-card/50 space-y-3">
                        {unit.zonesDetail.map((z) => {
                          const zTheme = getCapacityTheme(z.pct);
                          return (
                            <div
                              key={z.id}
                              className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-card p-3 space-y-2.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className={`w-2 h-2 rounded-full ${zTheme.dotClass}`} />
                                  <span className="text-xs font-bold">{z.name}</span>
                                  <span className="text-[11px] text-slate-400">
                                    ({formatTon(z.stockKg)} / {formatTon(z.capKg)})
                                  </span>
                                </div>
                                <span className={`text-xs font-bold ${zTheme.textClass}`}>
                                  {z.pct.toFixed(0)}%
                                </span>
                              </div>

                              <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                                {z.stapels.map((st) => {
                                  const stTheme = getCapacityTheme(st.pct);
                                  return (
                                    <div
                                      key={st.id}
                                      className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                                    >
                                      <div className="min-w-0 flex-1">
                                        <div className="font-medium text-slate-800 dark:text-slate-100">
                                          {st.name}
                                        </div>
                                        <div className="text-[11px] text-slate-400">
                                          Komoditas: <span className="text-slate-600 dark:text-slate-300 font-medium">{st.commodity_name}</span> ·{" "}
                                          {formatTon(st.stockKg)} / {formatTon(st.capKg)}
                                        </div>
                                      </div>

                                      <div className="w-full sm:w-48 flex items-center gap-2.5 shrink-0">
                                        <div className="flex-1 h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                                          <div
                                            className={`h-full rounded-full ${stTheme.barClass}`}
                                            style={{ width: `${st.pct}%` }}
                                          />
                                        </div>
                                        <span className={`w-10 text-right font-bold text-[11px] ${stTheme.textClass}`}>
                                          {st.pct.toFixed(0)}%
                                        </span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Grid: Alert Stapel, Aksi Cepat & Log Aktivitas */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-5 bg-white dark:bg-card rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Icon
                  icon="solar:danger-triangle-bold-duotone"
                  width="20"
                  height="20"
                  className="text-amber-500"
                />
                <h2 className="text-base font-bold">Alert Kapasitas Stapel</h2>
              </div>
              <Link
                to="/super-admin/stapels"
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Semua Stapel
              </Link>
            </div>

            <div className="space-y-3">
              {stapelAlerts.map((stp) => {
                const sTheme = getCapacityTheme(stp.pct);
                return (
                  <div
                    key={stp.id}
                    className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40"
                  >
                    <div className="flex justify-between items-center text-xs mb-1.5">
                      <span className="font-bold truncate pr-2">{stp.name}</span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${sTheme.badgeClass}`}
                      >
                        {stp.pct.toFixed(1)}% · {sTheme.label}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${sTheme.barClass}`}
                        style={{ width: `${stp.pct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                      <span>Terisi: {formatKg(stp.stock)}</span>
                      <span>Kapasitas: {formatKg(stp.cap)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="xl:col-span-7 space-y-6">
            <div className="bg-white dark:bg-card rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">
                Shortcut Operasional Gudang
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                <Link
                  to="/super-admin/inbound-orders/add"
                  className="p-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 transition-colors flex flex-col gap-1.5"
                >
                  <Icon icon="solar:import-bold-duotone" width="20" height="20" />
                  <span className="text-xs font-bold">+ Inbound</span>
                </Link>
                <Link
                  to="/super-admin/outbound-orders/add"
                  className="p-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/80 transition-colors flex flex-col gap-1.5"
                >
                  <Icon icon="solar:export-bold-duotone" width="20" height="20" />
                  <span className="text-xs font-bold">+ Outbound</span>
                </Link>
                <Link
                  to="/super-admin/stock-mutations/add"
                  className="p-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 transition-colors flex flex-col gap-1.5"
                >
                  <Icon
                    icon="solar:transfer-horizontal-bold-duotone"
                    width="20"
                    height="20"
                  />
                  <span className="text-xs font-bold">+ Mutasi</span>
                </Link>
                <Link
                  to="/super-admin/stock-opnames/add"
                  className="p-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200/80 transition-colors flex flex-col gap-1.5"
                >
                  <Icon
                    icon="solar:clipboard-check-bold-duotone"
                    width="20"
                    height="20"
                  />
                  <span className="text-xs font-bold">+ Opname</span>
                </Link>
                <Link
                  to="/super-admin/bast-documents/add"
                  className="p-3 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200/80 transition-colors flex flex-col gap-1.5"
                >
                  <Icon
                    icon="solar:document-text-bold-duotone"
                    width="20"
                    height="20"
                  />
                  <span className="text-xs font-bold">+ BAST</span>
                </Link>
              </div>
            </div>

            <div className="bg-white dark:bg-card rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold">Aktivitas Audit Terbaru</h2>
                <Link
                  to="/super-admin/activity-logs"
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Lihat Semua Log
                </Link>
              </div>

              <div className="space-y-2.5">
                {recentLogs.slice(0, 5).map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-700">
                          {log.action}
                        </span>
                        <span className="text-xs font-semibold truncate">
                          {log.table_name}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 truncate mt-1">
                        Oleh: {log.actor?.name || "Sistem"}
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {formatDateTime(log.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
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

const ENDPOINT = "/stapels";
const LAYER_COLS = 20;
const LAYER_DEPTH = 20;
const BAGS_PER_LAYER = LAYER_COLS * LAYER_DEPTH; // 400 karung per layer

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

const STATUS_OPTIONS = ["EMPTY", "PARTIAL", "FULL", "FUMIGATION", "LOCKED"];

const STATUS_BADGE_MAP = {
  EMPTY:
    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  PARTIAL:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  FULL:
    "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
  FUMIGATION:
    "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300",
  LOCKED:
    "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300"
};

const STATUS_GRID_CARD_MAP = {
  EMPTY:
    "bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400 dark:bg-slate-900/70 dark:border-slate-700 dark:text-slate-200",
  PARTIAL:
    "bg-emerald-50/80 border-emerald-300 text-emerald-900 hover:border-emerald-500 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200",
  FULL:
    "bg-indigo-50/90 border-indigo-300 text-indigo-900 hover:border-indigo-500 dark:bg-indigo-950/40 dark:border-indigo-800 dark:text-indigo-200",
  FUMIGATION:
    "bg-purple-50/80 border-purple-300 text-purple-900 hover:border-purple-500 dark:bg-purple-950/40 dark:border-purple-800 dark:text-purple-200",
  LOCKED:
    "bg-red-50/80 border-red-300 text-red-900 hover:border-red-500 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200"
};

const STATUS_FILL_PALETTE = {
  EMPTY: {
    top: "#cbd5e1",
    left: "#94a3b8",
    right: "#64748b",
    bar: "bg-slate-400",
    boxEmpty:
      "bg-white border-slate-200 text-slate-300 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-700"
  },
  PARTIAL: {
    top: "#34d399",
    left: "#10b981",
    right: "#059669",
    bar: "bg-emerald-500",
    boxEmpty:
      "bg-white border-slate-200 text-slate-300 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-700"
  },
  FULL: {
    top: "#818cf8",
    left: "#6366f1",
    right: "#4f46e5",
    bar: "bg-indigo-600",
    boxEmpty:
      "bg-white border-slate-200 text-slate-300 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-700"
  },
  FUMIGATION: {
    top: "#c084fc",
    left: "#a855f7",
    right: "#7e22ce",
    bar: "bg-purple-500",
    boxEmpty:
      "bg-white border-slate-200 text-slate-300 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-700"
  },
  LOCKED: {
    top: "#f87171",
    left: "#ef4444",
    right: "#dc2626",
    bar: "bg-red-500",
    boxEmpty:
      "bg-white border-slate-200 text-slate-300 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-700"
  }
};

const ORIGIN_PALETTES = [
  {
    key: "emerald",
    top: "#34d399",
    left: "#10b981",
    right: "#059669",
    boxClass: "bg-emerald-500 border-emerald-600 text-white",
    dotClass: "bg-emerald-500"
  },
  {
    key: "blue",
    top: "#60a5fa",
    left: "#3b82f6",
    right: "#2563eb",
    boxClass: "bg-blue-500 border-blue-600 text-white",
    dotClass: "bg-blue-500"
  },
  {
    key: "amber",
    top: "#fbbf24",
    left: "#f59e0b",
    right: "#d97706",
    boxClass: "bg-amber-500 border-amber-600 text-white",
    dotClass: "bg-amber-500"
  },
  {
    key: "violet",
    top: "#a78bfa",
    left: "#8b5cf6",
    right: "#7c3aed",
    boxClass: "bg-violet-500 border-violet-600 text-white",
    dotClass: "bg-violet-500"
  },
  {
    key: "cyan",
    top: "#22d3ee",
    left: "#06b6d4",
    right: "#0891b2",
    boxClass: "bg-cyan-500 border-cyan-600 text-white",
    dotClass: "bg-cyan-500"
  },
  {
    key: "rose",
    top: "#fb7185",
    left: "#f43f5e",
    right: "#e11d48",
    boxClass: "bg-rose-500 border-rose-600 text-white",
    dotClass: "bg-rose-500"
  }
];

const getOriginTheme = (originKey = "") => {
  const normalized = String(originKey || "").trim();
  if (!normalized) return ORIGIN_PALETTES[0];
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return ORIGIN_PALETTES[hash % ORIGIN_PALETTES.length];
};

const getBagMetrics = (row) => {
  if (!row) {
    return { currentBags: 0, maxBags: 0, pct: 0 };
  }

  const rawMaxBags = Number(row.max_capacity_bags);
  const rawCurrBags = Number(row.current_stock_bags);

  const maxBags =
    !Number.isNaN(rawMaxBags) && rawMaxBags > 0
      ? Math.round(rawMaxBags)
      : row.max_capacity_kg
      ? Math.max(1, Math.round(Number(row.max_capacity_kg) / 50))
      : 0;

  const currentBags =
    !Number.isNaN(rawCurrBags) && rawCurrBags >= 0
      ? Math.round(rawCurrBags)
      : row.current_stock_kg
      ? Math.max(0, Math.round(Number(row.current_stock_kg) / 50))
      : 0;

  const pct =
    maxBags > 0
      ? Math.min(100, Math.max(0, Math.round((currentBags / maxBags) * 1000) / 10))
      : 0;

  return { currentBags, maxBags, pct };
};

const buildBagAssignments = (currentBags, batches = [], stapel = {}) => {
  const activeBatches = Array.isArray(batches)
    ? batches.filter((b) => Number(b.qty_bags ?? b.remaining_qty_bags ?? 0) > 0)
    : [];

  const firstBatch = activeBatches[0] || null;

  const fallbackOrigin = pickText(
    stapel,
    ["counterparty.name", "supplier.name"],
    "Stok Awal / Tanpa Batch"
  );
  const fallbackOriginKey = pickText(
    stapel,
    ["counterparty_id", "counterparty.id"],
    "UNASSIGNED_STOCK"
  );
  const fallbackCommodityDesc = firstBatch
    ? pickText(
        firstBatch,
        ["commodity.name", "commodity_name"],
        "Stok Awal Gudang"
      )
    : pickText(
        stapel,
        ["commodity.name", "commodity_name"],
        "Stok Awal Gudang"
      );

  const slots = [];
  const legendMap = new Map();

  for (const b of activeBatches) {
    const bagsCount = Math.max(
      0,
      Math.round(Number(b.qty_bags ?? b.remaining_qty_bags ?? 0))
    );
    if (bagsCount <= 0) continue;

    const originName = pickText(
      b,
      [
        "counterparty.name",
        "counterparty.code",
        "supplier.name",
        "origin_name",
        "origin"
      ],
      fallbackOrigin
    );
    const originKey = pickText(
      b,
      ["counterparty_id", "counterparty.id", "supplier_id", "origin_id"],
      originName
    );
    const commodityName = pickText(
      b,
      ["commodity.name", "commodity_name"],
      "Komoditas"
    );
    const commodityDescRaw = pickText(
      b,
      [
        "commodity.description",
        "commodity.desc",
        "commodity_description",
        "description"
      ],
      ""
    );
    const packagingName = pickText(
      b,
      ["packagingType.name", "packaging_name"],
      ""
    );
    const batchCode = pickText(b, ["batch_code", "code"], "");

    const commodityDesc = commodityDescRaw
      ? `${commodityName} — ${commodityDescRaw}`
      : packagingName
      ? `${commodityName} (${packagingName})`
      : commodityName;

    const theme = getOriginTheme(originKey);
    if (!legendMap.has(originKey)) {
      legendMap.set(originKey, {
        key: originKey,
        label: originName,
        theme
      });
    }

    for (let i = 0; i < bagsCount && slots.length < currentBags; i += 1) {
      slots.push({
        originName,
        originKey,
        commodityDesc,
        batchCode,
        theme
      });
    }
  }

  while (slots.length < currentBags) {
    const theme =
      fallbackOriginKey === "UNASSIGNED_STOCK"
        ? {
            key: "slate",
            top: "#94a3b8",
            left: "#64748b",
            right: "#475569",
            boxClass: "bg-slate-400 border-slate-500 text-white",
            dotClass: "bg-slate-400"
          }
        : getOriginTheme(fallbackOriginKey);

    if (!legendMap.has(fallbackOriginKey)) {
      legendMap.set(fallbackOriginKey, {
        key: fallbackOriginKey,
        label: fallbackOrigin,
        theme
      });
    }
    slots.push({
      originName: fallbackOrigin,
      originKey: fallbackOriginKey,
      commodityDesc: fallbackCommodityDesc,
      batchCode: "",
      theme
    });
  }

  return {
    slots,
    legends: Array.from(legendMap.values())
  };
};

function StapelVisualizer({ stapel, batches = [] }) {
  const [viewMode, setViewMode] = useState("ISOMETRIC");

  const status = String(stapel?.status || "EMPTY").toUpperCase();
  const palette = STATUS_FILL_PALETTE[status] || STATUS_FILL_PALETTE.EMPTY;
  const { currentBags, maxBags, pct } = useMemo(
    () => getBagMetrics(stapel),
    [stapel]
  );

  const { slots: bagSlots, legends } = useMemo(
    () => buildBagAssignments(currentBags, batches, stapel),
    [currentBags, batches, stapel]
  );

  const computedLayersFromBags = Math.ceil(
    Math.max(maxBags, currentBags, 1) / BAGS_PER_LAYER
  );
  const totalLayers = Math.max(
    1,
    Math.min(12, Number(stapel?.max_layers) || computedLayersFromBags)
  );
  const [activeLayer, setActiveLayer] = useState(1);

  const layerStartBag = (activeLayer - 1) * BAGS_PER_LAYER;
  const bagsInActiveLayer = Math.max(
    0,
    Math.min(BAGS_PER_LAYER, currentBags - layerStartBag)
  );
  const activeFrontRows = Math.ceil(bagsInActiveLayer / LAYER_COLS);

  const getSlotMeta = (bagIndexZeroBased) => {
    const meta = bagSlots[bagIndexZeroBased];
    if (!meta) {
      return {
        originName: "Stok Awal / Tanpa Batch",
        commodityDesc: "Stok Awal Gudang",
        batchCode: "",
        theme: ORIGIN_PALETTES[0]
      };
    }
    return meta;
  };

  const formatBagTooltip = (bagNumber, extraPos, isFilled, meta) => {
    if (!isFilled) {
      return `Karung #${bagNumber} (${extraPos}) — Slot Kosong`;
    }
    const batchPart = meta.batchCode ? ` • Batch: ${meta.batchCode}` : "";
    return `${meta.commodityDesc} • Asal Pengiriman: ${meta.originName}${batchPart} (${extraPos})`;
  };

  // Grid 20x20 khusus untuk Tampak Atas
  const topCells = useMemo(() => {
    const cells = [];
    for (let d = 0; d < LAYER_DEPTH; d += 1) {
      for (let c = 0; c < LAYER_COLS; c += 1) {
        const idx = d * LAYER_COLS + c;
        const bagIdx = layerStartBag + idx;
        const isFilled = idx < bagsInActiveLayer;
        const meta = getSlotMeta(bagIdx);

        cells.push({
          key: `top-${d}-${c}`,
          bagNumber: bagIdx + 1,
          rowNum: d + 1,
          colNum: c + 1,
          isFilled,
          meta
        });
      }
    }
    return cells;
  }, [activeLayer, bagsInActiveLayer, layerStartBag, bagSlots]);

  // Tampak Depan / Belakang: 20 kotak penuh, warna sesuai asal pengiriman isi baris aktif
  const frontBackLineBoxes = useMemo(() => {
    const frontRowStart = Math.max(0, activeFrontRows - 1) * LAYER_COLS;
    const frontRowCount = Math.max(
      0,
      Math.min(LAYER_COLS, bagsInActiveLayer - frontRowStart)
    );

    const list = Array.from({ length: LAYER_COLS }).map((_, c) => {
      const colIndex = viewMode === "BACK" ? LAYER_COLS - 1 - c : c;
      const isFilled = colIndex < frontRowCount;
      const bagIdx = layerStartBag + frontRowStart + colIndex;
      const meta = getSlotMeta(bagIdx);

      return {
        key: `${viewMode}-col-${c}`,
        colNum: colIndex + 1,
        isFilled,
        meta
      };
    });

    return { list, frontRowCount, activeRowNum: Math.max(1, activeFrontRows) };
  }, [viewMode, bagsInActiveLayer, activeFrontRows, layerStartBag, bagSlots]);

  // Tampak Kiri / Kanan: 20 kotak penuh, warna sesuai asal pengiriman pada kedalaman aktif
  const leftRightFullBoxes = useMemo(() => {
    const filledOnSide = Math.min(LAYER_DEPTH, activeFrontRows);

    const list = Array.from({ length: LAYER_DEPTH }).map((_, idx) => {
      const slotIndex = viewMode === "RIGHT" ? LAYER_DEPTH - 1 - idx : idx;
      const isFilled = slotIndex < filledOnSide;
      const bagIdx = layerStartBag + slotIndex * LAYER_COLS;
      const meta = getSlotMeta(bagIdx);

      return {
        key: `${viewMode}-side-${idx}`,
        slotNum: slotIndex + 1,
        isFilled,
        meta
      };
    });

    return { list, filledOnSide };
  }, [viewMode, activeFrontRows, layerStartBag, bagSlots]);

  // Susunan isometrik kotak karung (1 kotak = 1 karung) pada layer aktif
  const isoBoxes = useMemo(() => {
    const cx = 320;
    const baseY = 90;
    const stepX = 8.6;
    const stepY = 4.2;
    const boxW = 7.0;
    const boxD = 3.4;
    const boxH = 3.8;

    const items = [];
    for (let d = 0; d < LAYER_DEPTH; d += 1) {
      for (let c = 0; c < LAYER_COLS; c += 1) {
        const idx = d * LAYER_COLS + c;
        const bagIdx = layerStartBag + idx;
        const isFilled = idx < bagsInActiveLayer;
        const bagNumber = bagIdx + 1;
        const meta = getSlotMeta(bagIdx);

        const x0 = cx + (c - d) * stepX;
        const y0 = baseY + (c + d) * stepY;
        const x1 = x0 + boxW;
        const y1 = y0 + boxD;
        const h = isFilled ? boxH : 1.0;

        items.push({
          key: `iso-${d}-${c}`,
          bagNumber,
          isFilled,
          meta,
          sortKey: d * 100 + c,
          topPts: `${x0.toFixed(1)},${(y0 - h).toFixed(1)} ${x1.toFixed(
            1
          )},${(y0 - h).toFixed(1)} ${x1.toFixed(1)},${(y1 - h).toFixed(
            1
          )} ${x0.toFixed(1)},${(y1 - h).toFixed(1)}`,
          leftPts: `${x0.toFixed(1)},${(y1 - h).toFixed(1)} ${x1.toFixed(
            1
          )},${(y1 - h).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(
            1
          )} ${x0.toFixed(1)},${y1.toFixed(1)}`,
          rightPts: `${x1.toFixed(1)},${(y1 - h).toFixed(1)} ${x1.toFixed(
            1
          )},${(y0 - h).toFixed(1)} ${x1.toFixed(1)},${y0.toFixed(
            1
          )} ${x1.toFixed(1)},${y1.toFixed(1)}`
        });
      }
    }

    return items.sort((a, b) => a.sortKey - b.sortKey);
  }, [bagsInActiveLayer, layerStartBag, bagSlots]);

  return (
    <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 space-y-3">
      {/* Header & Switcher Sudut Pandang */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
            Visualisasi Karung Stapel (1 Kotak = 1 Karung)
          </div>
          <div className="text-[11px] text-slate-400">
            Total Terisi:{" "}
            <strong className="text-slate-700 dark:text-slate-200">
              {currentBags.toLocaleString("id-ID")} karung
            </strong>{" "}
            / {maxBags.toLocaleString("id-ID")} karung ({pct}%) • Layer{" "}
            {activeLayer}:{" "}
            <strong className="text-indigo-600 dark:text-indigo-400">
              {bagsInActiveLayer} karung
            </strong>
          </div>
        </div>

        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-950 text-[11px]">
          {[
            { key: "ISOMETRIC", label: "Isometrik" },
            { key: "TOP", label: "Atas" },
            { key: "FRONT", label: "Depan" },
            { key: "BACK", label: "Belakang" },
            { key: "LEFT", label: "Kiri" },
            { key: "RIGHT", label: "Kanan" }
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setViewMode(tab.key)}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                viewMode === tab.key
                  ? "bg-indigo-600 text-white font-semibold"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Legenda Warna Asal Pengiriman */}
      {legends.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-[11px]">
          <span className="font-semibold text-slate-500 dark:text-slate-400 mr-1">
            Asal Pengiriman:
          </span>
          {legends.map((item) => (
            <span
              key={item.key}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-medium"
            >
              <span
                className={`w-2.5 h-2.5 rounded-[2px] shrink-0 ${item.theme.dotClass}`}
              />
              <span>{item.label}</span>
            </span>
          ))}
        </div>
      )}

      {/* Selector Layer (Susun ke Atas) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-[11px]">
        <span className="font-semibold text-slate-600 dark:text-slate-300">
          Pilih Layer (Susun ke Atas):
        </span>
        <div className="flex flex-wrap items-center gap-1">
          {Array.from({ length: totalLayers }).map((_, i) => {
            const lNum = i + 1;
            const lStart = i * BAGS_PER_LAYER;
            const lBags = Math.max(
              0,
              Math.min(BAGS_PER_LAYER, currentBags - lStart)
            );
            const isSelected = activeLayer === lNum;

            return (
              <button
                key={lNum}
                type="button"
                onClick={() => setActiveLayer(lNum)}
                className={`px-2.5 py-1 rounded-md font-mono transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-indigo-600 text-white font-bold"
                    : lBags > 0
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                    : "bg-slate-100 text-slate-500 dark:bg-slate-900 dark:text-slate-400"
                }`}
              >
                L{lNum} ({lBags})
              </button>
            );
          })}
        </div>
      </div>

      {/* Area Render per Sudut Pandang */}
      {viewMode === "ISOMETRIC" ? (
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <svg
            viewBox="0 0 640 240"
            className="w-full max-w-[520px] h-56 mx-auto select-none"
          >
            {isoBoxes.map((box) => (
              <g key={box.key}>
                <title>
                  {formatBagTooltip(
                    box.bagNumber,
                    `Layer ${activeLayer}`,
                    box.isFilled,
                    box.meta
                  )}
                </title>
                {box.isFilled ? (
                  <>
                    <polygon
                      points={box.leftPts}
                      fill={box.meta.theme.left}
                      stroke="#ffffff"
                      strokeWidth="0.4"
                    />
                    <polygon
                      points={box.rightPts}
                      fill={box.meta.theme.right}
                      stroke="#ffffff"
                      strokeWidth="0.4"
                    />
                    <polygon
                      points={box.topPts}
                      fill={box.meta.theme.top}
                      stroke="#ffffff"
                      strokeWidth="0.45"
                    />
                  </>
                ) : (
                  <polygon
                    points={box.topPts}
                    fill="rgba(226, 232, 240, 0.2)"
                    stroke="#cbd5e1"
                    strokeWidth="0.45"
                  />
                )}
              </g>
            ))}

            <text
              x="24"
              y="228"
              fontSize="9.5"
              fill="#64748b"
              fontWeight="600"
            >
              Layer {activeLayer} • {bagsInActiveLayer}/400 Karung ({activeFrontRows}{" "}
              ke depan × 20 kanan)
            </text>
          </svg>

          <div className="w-full sm:w-52 shrink-0 space-y-2 text-[11px]">
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 space-y-1">
              <div className="text-slate-400">Susunan Layer {activeLayer}</div>
              <div className="font-mono font-bold text-slate-800 dark:text-slate-100">
                {bagsInActiveLayer} / 400 Karung
              </div>
              <div className="text-slate-400 font-mono">
                {activeFrontRows} ke depan ×{" "}
                {activeFrontRows > 0 ? `${LAYER_COLS} kanan` : "0 kanan"}
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 space-y-1">
              <div className="text-slate-400">Total Stok Stapel</div>
              <div className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                {currentBags.toLocaleString("id-ID")} /{" "}
                {maxBags.toLocaleString("id-ID")} karung
              </div>
              <div className="text-slate-400">
                {formatNumber(stapel?.current_stock_kg ?? 0, " kg")} /{" "}
                {formatNumber(stapel?.max_capacity_kg, " kg")}
              </div>
            </div>
          </div>
        </div>
      ) : viewMode === "TOP" ? (
        <div className="space-y-2">
          <div className="text-[11px] text-center font-semibold text-slate-500">
            Tampak Atas Layer {activeLayer} (20 Kanan × 20 Depan = 400 Karung)
          </div>
          <div className="p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <div
              className="grid gap-1 min-w-[440px]"
              style={{
                gridTemplateColumns: `repeat(${LAYER_COLS}, minmax(0, 1fr))`
              }}
            >
              {topCells.map((cell) => (
                <div
                  key={cell.key}
                  title={formatBagTooltip(
                    cell.bagNumber,
                    `Baris ${cell.rowNum}, Kolom ${cell.colNum}`,
                    cell.isFilled,
                    cell.meta
                  )}
                  className={`h-5 rounded-[2px] border flex items-center justify-center text-[7px] font-mono ${
                    cell.isFilled ? cell.meta.theme.boxClass : palette.boxEmpty
                  }`}
                >
                  {cell.isFilled ? "■" : "·"}
                </div>
              ))}
            </div>
            <div className="flex justify-between text-[10px] font-mono text-slate-400 mt-2">
              <span>Kolom 1 → 20 (Kanan)</span>
              <span>
                Layer {activeLayer}: {bagsInActiveLayer} / 400 karung
              </span>
              <span>Baris 1 → 20 (Depan)</span>
            </div>
          </div>
        </div>
      ) : viewMode === "FRONT" || viewMode === "BACK" ? (
        <div className="space-y-2">
          <div className="text-[11px] text-center font-semibold text-slate-500">
            {viewMode === "FRONT"
              ? `Tampak Depan (20 Kotak) • Baris Aktif #${frontBackLineBoxes.activeRowNum} (Layer ${activeLayer})`
              : `Tampak Belakang (20 Kotak) • Baris Aktif #${frontBackLineBoxes.activeRowNum} (Layer ${activeLayer})`}
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 overflow-x-auto space-y-2.5">
            <div className="grid grid-cols-20 gap-1.5 min-w-[460px]">
              {frontBackLineBoxes.list.map((box) => (
                <div
                  key={box.key}
                  title={formatBagTooltip(
                    box.colNum,
                    `Kolom ${box.colNum}, Baris #${frontBackLineBoxes.activeRowNum}`,
                    box.isFilled,
                    box.meta
                  )}
                  className={`h-8 rounded-md border flex items-center justify-center text-[10px] font-mono font-semibold ${
                    box.isFilled ? box.meta.theme.boxClass : palette.boxEmpty
                  }`}
                >
                  {box.colNum}
                </div>
              ))}
            </div>
            <div className="flex justify-between text-[10px] font-mono text-slate-400">
              <span>
                {viewMode === "FRONT" ? "Kiri (Kol 1)" : "Kanan (Kol 20)"}
              </span>
              <span>
                {frontBackLineBoxes.frontRowCount} / {LAYER_COLS} kotak terisi di
                layer {activeLayer}
              </span>
              <span>
                {viewMode === "FRONT" ? "Kanan (Kol 20)" : "Kiri (Kol 1)"}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="text-[11px] text-center font-semibold text-slate-500">
            {viewMode === "LEFT"
              ? `Tampak Samping Kiri (20 Kotak) • Layer ${activeLayer}`
              : `Tampak Samping Kanan (20 Kotak) • Layer ${activeLayer}`}
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 overflow-x-auto space-y-2.5">
            <div className="grid grid-cols-20 gap-1.5 min-w-[460px]">
              {leftRightFullBoxes.list.map((box) => (
                <div
                  key={box.key}
                  title={formatBagTooltip(
                    box.slotNum,
                    `Slot ${box.slotNum}`,
                    box.isFilled,
                    box.meta
                  )}
                  className={`h-8 rounded-md border flex items-center justify-center text-[10px] font-mono font-semibold ${
                    box.isFilled ? box.meta.theme.boxClass : palette.boxEmpty
                  }`}
                >
                  {box.slotNum}
                </div>
              ))}
            </div>
            <div className="flex justify-between text-[10px] font-mono text-slate-400">
              <span>
                {viewMode === "LEFT" ? "Sisi Depan (1)" : "Sisi Belakang (20)"}
              </span>
              <span>
                {leftRightFullBoxes.filledOnSide} / {LAYER_DEPTH} kotak terisi di
                layer {activeLayer}
              </span>
              <span>
                {viewMode === "LEFT" ? "Sisi Belakang (20)" : "Sisi Depan (1)"}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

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
  zone_id: "",
  zone_name: "",
  code: "",
  name: "",
  grid_row: "1",
  grid_col: "1",
  row_span: "1",
  col_span: "1",
  max_layers: "",
  max_capacity_kg: "",
  max_capacity_bags: "",
  current_stock_kg: "0",
  current_stock_bags: "0",
  status: "EMPTY"
};

export default function StapelIndexPage() {
  const { permissions } = useContext(AuthContext);
  const { canCreate, canEdit, canDelete } =
    permissions.getModuleAccess("stapels");
  const isQc = Boolean(permissions?.isQc);
  const isWeighClerk = Boolean(permissions?.isWeighClerk);
  const isSecurity = Boolean(permissions?.isSecurity);

  const canCreateStapel = Boolean(canCreate && !isQc && !isWeighClerk && !isSecurity);
  const canEditStapel = Boolean(canEdit && !isQc && !isWeighClerk && !isSecurity);
  const canDeleteStapel = Boolean(canDelete && !isQc && !isWeighClerk && !isSecurity);
  const hasRowActionColumn = canEditStapel || canDeleteStapel;

  const initialZoneFilter = useMemo(() => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams(window.location.search);
    return params.get("zone_id") || "";
  }, []);

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [displayMode, setDisplayMode] = useState("TABLE");

  // Server-Side DataTable State
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [unitFilterId, setUnitFilterId] = useState("");
  const [unitFilterName, setUnitFilterName] = useState("");
  const [zoneFilterId, setZoneFilterId] = useState(initialZoneFilter);
  const [zoneFilterName, setZoneFilterName] = useState("");

  // Modal Detail + Child Stock Batches State
  const [detailRow, setDetailRow] = useState(null);
  const [detailBatches, setDetailBatches] = useState([]);
  const [loadingBatches, setLoadingBatches] = useState(false);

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
    if (!initialZoneFilter) return;
    api
      .get(`/warehouse-zones/${initialZoneFilter}`)
      .then((res) => {
        const d = res.data?.data || res.data || {};
        if (d.name) setZoneFilterName(d.name);
      })
      .catch(() => {});
  }, [initialZoneFilter]);

  const fetchStapels = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = { page, limit };
      if (searchQuery) params.search = searchQuery;
      if (statusFilter !== "ALL") params.status = statusFilter;
      if (unitFilterId) params.warehouse_unit_id = unitFilterId;
      if (zoneFilterId) params.zone_id = zoneFilterId;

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
          "Gagal memuat data Stapel dari server."
      );
    } finally {
      setLoading(false);
    }
  }, [page, limit, searchQuery, statusFilter, unitFilterId, zoneFilterId]);

  useEffect(() => {
    fetchStapels();
  }, [fetchStapels]);

  const openDetailModal = async (row) => {
    setDetailRow(row);
    const embeddedBatches = Array.isArray(row?.stockBatches)
      ? row.stockBatches
      : Array.isArray(row?.batches)
      ? row.batches
      : [];
    setDetailBatches(embeddedBatches);
    setLoadingBatches(true);

    try {
      const [detailRes, batchesRes] = await Promise.allSettled([
        api.get(`${ENDPOINT}/${row.id}`),
        api.get("/stock-batches", {
          params: { stapel_id: row.id, page: 1, limit: 200 }
        })
      ]);

      let mergedDetail = row;
      if (detailRes.status === "fulfilled") {
        const detailData =
          detailRes.value.data?.data || detailRes.value.data || {};
        mergedDetail = { ...row, ...detailData };
        setDetailRow((prev) => (prev ? { ...prev, ...detailData } : detailData));
      }

      if (batchesRes.status === "fulfilled") {
        setDetailBatches(extractList(batchesRes.value.data));
      } else {
        const fallbackList = Array.isArray(mergedDetail?.stockBatches)
          ? mergedDetail.stockBatches
          : Array.isArray(mergedDetail?.batches)
          ? mergedDetail.batches
          : [];
        setDetailBatches(fallbackList);
      }
    } finally {
      setLoadingBatches(false);
    }
  };

  // Fetchers untuk AsyncSearchableSelect
  const fetchWarehouseUnits = useCallback(async (q) => {
    const params = { page: 1, limit: 100 };
    if (q) params.search = q;
    const res = await api.get("/warehouse-units", { params });
    return extractList(res?.data);
  }, []);

  const fetchZones = useCallback(
    async (q) => {
      const params = { page: 1, limit: 100 };
      if (q) params.search = q;
      if (unitFilterId) params.warehouse_unit_id = unitFilterId;
      const res = await api.get("/warehouse-zones", { params });
      return extractList(res?.data);
    },
    [unitFilterId]
  );

  const fetchAllZonesForForm = useCallback(async (q) => {
    const params = { page: 1, limit: 100 };
    if (q) params.search = q;
    const res = await api.get("/warehouse-zones", { params });
    return extractList(res?.data);
  }, []);

  const resolveZoneLabel = (row) =>
    pickText(row, ["zone.name", "zone.code"], "-");

  const resolveUnitLabel = (row) =>
    pickText(
      row,
      ["zone.warehouseUnit.name", "zone.warehouseUnit.code"],
      "-"
    );

  // Kalkulasi dimensi maksimum denah 2D (Tampak Atas)
  const gridBounds = useMemo(() => {
    let maxRow = 1;
    let maxCol = 1;
    for (const r of rows) {
      const rEnd =
        (Number(r.grid_row) || 1) + (Number(r.row_span) || 1) - 1;
      const cEnd =
        (Number(r.grid_col) || 1) + (Number(r.col_span) || 1) - 1;
      if (rEnd > maxRow) maxRow = rEnd;
      if (cEnd > maxCol) maxCol = cEnd;
    }
    return {
      maxRow: Math.min(30, maxRow),
      maxCol: Math.min(24, maxCol)
    };
  }, [rows]);

  const pageSummary = useMemo(() => {
    let totalCapKg = 0;
    let totalStockKg = 0;
    let totalStockBags = 0;

    for (const r of rows) {
      if (r.max_capacity_kg !== undefined && r.max_capacity_kg !== null) {
        const c = Number(r.max_capacity_kg);
        if (!Number.isNaN(c)) totalCapKg += c;
      }
      if (r.current_stock_kg !== undefined && r.current_stock_kg !== null) {
        const s = Number(r.current_stock_kg);
        if (!Number.isNaN(s)) totalStockKg += s;
      }
      if (r.current_stock_bags !== undefined && r.current_stock_bags !== null) {
        const b = Number(r.current_stock_bags);
        if (!Number.isNaN(b)) totalStockBags += b;
      }
    }

    return { totalCapKg, totalStockKg, totalStockBags };
  }, [rows]);

  const detailBagMetrics = useMemo(
    () => getBagMetrics(detailRow),
    [detailRow]
  );

  const openAddModal = () => {
    if (!canCreateStapel) return;
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      zone_id: zoneFilterId || "",
      zone_name: zoneFilterName || ""
    });
    setFeedback({ type: "", message: "" });
    setFormOpen(true);
  };

  const openEditModal = (row, e) => {
    e?.stopPropagation();
    if (!canEditStapel) return;
    setEditingId(row.id);

    setForm({
      zone_id: pickText(row, ["zone_id", "zone.id"], ""),
      zone_name: resolveZoneLabel(row) === "-" ? "" : resolveZoneLabel(row),
      code: pickText(row, ["code"], ""),
      name: pickText(row, ["name"], ""),
      grid_row:
        row.grid_row !== undefined && row.grid_row !== null
          ? String(row.grid_row)
          : "1",
      grid_col:
        row.grid_col !== undefined && row.grid_col !== null
          ? String(row.grid_col)
          : "1",
      row_span:
        row.row_span !== undefined && row.row_span !== null
          ? String(row.row_span)
          : "1",
      col_span:
        row.col_span !== undefined && row.col_span !== null
          ? String(row.col_span)
          : "1",
      max_layers:
        row.max_layers !== undefined && row.max_layers !== null
          ? String(row.max_layers)
          : "",
      max_capacity_kg:
        row.max_capacity_kg !== undefined && row.max_capacity_kg !== null
          ? String(row.max_capacity_kg)
          : "",
      max_capacity_bags:
        row.max_capacity_bags !== undefined && row.max_capacity_bags !== null
          ? String(row.max_capacity_bags)
          : "",
      current_stock_kg:
        row.current_stock_kg !== undefined && row.current_stock_kg !== null
          ? String(row.current_stock_kg)
          : "0",
      current_stock_bags:
        row.current_stock_bags !== undefined && row.current_stock_bags !== null
          ? String(row.current_stock_bags)
          : "0",
      status: String(row.status || "EMPTY").toUpperCase()
    });
    setFeedback({ type: "", message: "" });
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingId ? !canEditStapel : !canCreateStapel) return;
    setFeedback({ type: "", message: "" });

    if (!form.zone_id) {
      setFeedback({
        type: "error",
        message: "Zona gudang induk (zone_id) wajib dipilih."
      });
      return;
    }

    setSubmitting(true);
    const cleanCode = form.code.trim().toUpperCase();
    const cleanName = form.name.trim();
    const label = cleanName ? `${cleanCode} (${cleanName})` : cleanCode;

    const payload = {
      zone_id: form.zone_id,
      code: cleanCode,
      name: cleanName || null,
      grid_row: Number(form.grid_row),
      grid_col: Number(form.grid_col),
      row_span: form.row_span === "" ? 1 : Number(form.row_span),
      col_span: form.col_span === "" ? 1 : Number(form.col_span),
      max_layers: form.max_layers === "" ? null : Number(form.max_layers),
      max_capacity_kg: Number(form.max_capacity_kg),
      max_capacity_bags:
        form.max_capacity_bags === "" ? null : Number(form.max_capacity_bags),
      current_stock_kg:
        form.current_stock_kg === "" ? 0 : Number(form.current_stock_kg),
      current_stock_bags:
        form.current_stock_bags === "" ? 0 : Number(form.current_stock_bags),
      status: form.status
    };

    try {
      if (editingId) {
        await api.put(`${ENDPOINT}/${editingId}`, payload);
        setFeedback({
          type: "success",
          message: `Stapel "${label}" berhasil diubah.`
        });
      } else {
        await api.post(ENDPOINT, payload);
        setFeedback({
          type: "success",
          message: `Stapel "${label}" berhasil ditambahkan.`
        });
      }
      setFormOpen(false);
      await fetchStapels();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menyimpan data Stapel."
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openDeleteConfirm = (row, e) => {
    e?.stopPropagation();
    if (!canDeleteStapel) return;
    setDeleteTarget(row);
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !canDeleteStapel) return;
    const label = pickText(deleteTarget, ["name", "code"], "data ini");

    setDeleting(true);
    setFeedback({ type: "", message: "" });
    try {
      await api.delete(`${ENDPOINT}/${deleteTarget.id}`);
      setFeedback({
        type: "success",
        message: `Stapel "${label}" berhasil dihapus.`
      });
      if (detailRow?.id === deleteTarget.id) setDetailRow(null);
      setDeleteTarget(null);
      await fetchStapels();
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Gagal menghapus data Stapel."
      });
    } finally {
      setDeleting(false);
    }
  };

  const startIndex = totalItems === 0 ? 0 : (page - 1) * limit + 1;
  const endIndex = Math.min(page * limit, totalItems);

  const pageTitleSuffix = isQc
    ? " — Pemantauan Mutu & Tumpukan"
    : isWeighClerk
    ? " — Kapasitas & Stok Stapel"
    : isSecurity
    ? " — Monitoring Denah Stapel"
    : "";

  const pageDescription = isQc
    ? "Pantau kondisi tumpukan, denah zona, dan visualisasi karung/batch per stapel untuk pemeriksaan mutu."
    : isWeighClerk
    ? "Pantau kapasitas maksimal, stok aktif (kg/karung), dan susunan karung per stapel untuk alur timbang & penempatan."
    : isSecurity
    ? "Pantau denah tata letak stapel, status tumpukan, dan detail karung di area gudang."
    : "Kelola slot tumpukan (stapel), denah grid 2D, batas susun, kapasitas maksimal, dan stok aktif per zona.";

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
              Stapel{pageTitleSuffix}
            </h1>
            <p className="text-xs md:text-sm text-slate-500 mt-0.5">
              {pageDescription}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-white dark:bg-card text-xs">
              <button
                type="button"
                onClick={() => setDisplayMode("TABLE")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                  displayMode === "TABLE"
                    ? "bg-indigo-600 text-white font-semibold"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900"
                }`}
              >
                <Icon icon="solar:list-linear" width="15" height="15" />
                Tabel
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode("GRID")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                  displayMode === "GRID"
                    ? "bg-indigo-600 text-white font-semibold"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900"
                }`}
              >
                <Icon icon="solar:widget-4-linear" width="15" height="15" />
                Denah Zona
              </button>
            </div>

            <button
              type="button"
              onClick={fetchStapels}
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

            {canCreateStapel && (
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs md:text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs cursor-pointer"
              >
                <Icon icon="solar:add-circle-linear" width="17" height="17" />
                Tambah Stapel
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
            <div className="text-xs text-slate-500">Total Stapel</div>
            <div className="text-2xl font-bold mt-1">
              {totalItems.toLocaleString("id-ID")}
            </div>
          </div>
          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">
              Stok Aktif (Halaman Ini)
            </div>
            <div className="text-2xl font-bold text-emerald-600 mt-1 font-mono">
              {pageSummary.totalStockKg.toLocaleString("id-ID")} kg
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {pageSummary.totalStockBags.toLocaleString("id-ID")} kemasan
            </div>
          </div>
          <div className="bg-white dark:bg-card rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <div className="text-xs text-slate-500">
              Kapasitas Maksimal (Halaman Ini)
            </div>
            <div className="text-2xl font-bold text-indigo-600 mt-1 font-mono">
              {pageSummary.totalCapKg > 0
                ? `${pageSummary.totalCapKg.toLocaleString("id-ID")} kg`
                : "-"}
            </div>
          </div>
        </div>

        {/* Kontainer Utama (Tabel atau Denah Zona 2D) */}
        <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-50 dark:bg-slate-900 text-xs">
                {[
                  { key: "ALL", label: "Semua" },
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

              <div className="w-48">
                <AsyncSearchableSelect
                  placeholder="Filter Unit Gudang..."
                  searchPlaceholder="Cari unit..."
                  emptyText="Unit tidak ditemukan."
                  value={unitFilterId}
                  selectedLabel={unitFilterName}
                  fetchOptions={fetchWarehouseUnits}
                  onSelectOption={(opt) => {
                    setUnitFilterId(opt ? String(opt.id) : "");
                    setUnitFilterName(opt ? opt.name || opt.code || "" : "");
                    setZoneFilterId("");
                    setZoneFilterName("");
                    setPage(1);
                  }}
                  getOptionLabel={(opt) => opt.name}
                  getOptionSubLabel={(opt) => opt.code}
                />
              </div>

              <div className="w-48">
                <AsyncSearchableSelect
                  placeholder="Filter Zona Gudang..."
                  searchPlaceholder="Cari zona..."
                  emptyText="Zona tidak ditemukan."
                  value={zoneFilterId}
                  selectedLabel={zoneFilterName}
                  fetchOptions={fetchZones}
                  onSelectOption={(opt) => {
                    setZoneFilterId(opt ? String(opt.id) : "");
                    setZoneFilterName(opt ? opt.name || opt.code || "" : "");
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
                    {[20, 50, 100, 200].map((size) => (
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
                placeholder="Cari kode atau nama stapel..."
                className="w-full px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Memuat data Stapel...
            </div>
          ) : rows.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-400">
              {canCreateStapel
                ? 'Belum ada data Stapel. Klik "Tambah Stapel" untuk membuat data baru.'
                : "Belum ada data Stapel."}
            </div>
          ) : displayMode === "GRID" ? (
            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div>
                  Denah Tata Letak Stapel (Tampak Atas) —{" "}
                  <strong>{gridBounds.maxRow} Baris</strong> ×{" "}
                  <strong>{gridBounds.maxCol} Kolom</strong>. Klik kotak stapel untuk melihat detail karung.
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  {STATUS_OPTIONS.map((st) => (
                    <span
                      key={st}
                      className={`px-2 py-0.5 rounded-full font-semibold ${STATUS_BADGE_MAP[st]}`}
                    >
                      {st}
                    </span>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto pb-2">
                <div
                  className="grid gap-3 min-w-[640px] p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-900/50 border border-dashed border-slate-300 dark:border-slate-700"
                  style={{
                    gridTemplateColumns: `repeat(${gridBounds.maxCol}, minmax(135px, 1fr))`,
                    gridAutoRows: "minmax(96px, auto)"
                  }}
                >
                  {rows.map((row) => {
                    const st = String(row.status || "EMPTY").toUpperCase();
                    const { currentBags, maxBags, pct } = getBagMetrics(row);
                    const palette =
                      STATUS_FILL_PALETTE[st] || STATUS_FILL_PALETTE.EMPTY;
                    const gRow = Math.max(1, Number(row.grid_row) || 1);
                    const gCol = Math.max(1, Number(row.grid_col) || 1);
                    const rSpan = Math.max(1, Number(row.row_span) || 1);
                    const cSpan = Math.max(1, Number(row.col_span) || 1);

                    return (
                      <div
                        key={row.id || row.code}
                        onClick={() => openDetailModal(row)}
                        style={{
                          gridRow: `${gRow} / span ${rSpan}`,
                          gridColumn: `${gCol} / span ${cSpan}`
                        }}
                        className={`p-3 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-2 shadow-2xs ${
                          STATUS_GRID_CARD_MAP[st] ||
                          STATUS_GRID_CARD_MAP.EMPTY
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <div>
                            <div className="font-mono text-xs font-bold">
                              {row.code}
                            </div>
                            <div className="text-[11px] opacity-80 truncate max-w-[140px]">
                              {row.name || resolveZoneLabel(row)}
                            </div>
                          </div>
                          <span className="text-[10px] font-mono opacity-75">
                            R{gRow}·C{gCol}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px] font-mono">
                            <span>
                              {currentBags.toLocaleString("id-ID")}/
                              {maxBags.toLocaleString("id-ID")} karung
                            </span>
                            <span className="font-bold">{pct}%</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${palette.bar}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] uppercase text-slate-500">
                    <th className="py-3 px-4 w-12">#</th>
                    <th className="py-3 px-4">Kode</th>
                    <th className="py-3 px-4">Nama / Label</th>
                    <th className="py-3 px-4">Zona &amp; Unit</th>
                    <th className="py-3 px-4">Denah (Grid)</th>
                    <th className="py-3 px-4">Stok / Kapasitas</th>
                    <th className="py-3 px-4">Utilisasi</th>
                    <th className="py-3 px-4">Status</th>
                    {hasRowActionColumn && (
                      <th className="py-3 px-4 text-right">Aksi</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {rows.map((row, idx) => {
                    const code = pickText(row, ["code"], "-");
                    const name = pickText(row, ["name"], "-");
                    const status = String(row.status || "EMPTY").toUpperCase();
                    const { pct } = getBagMetrics(row);
                    const palette =
                      STATUS_FILL_PALETTE[status] || STATUS_FILL_PALETTE.EMPTY;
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
                        <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-slate-100">
                          {name}
                        </td>
                        <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                          <div className="font-medium text-slate-700 dark:text-slate-200">
                            {resolveZoneLabel(row)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {resolveUnitLabel(row)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          R{row.grid_row ?? "-"}·C{row.grid_col ?? "-"}{" "}
                          <span className="text-[10px] text-slate-400">
                            ({row.row_span ?? 1}×{row.col_span ?? 1})
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap">
                          <div>
                            {formatNumber(row.current_stock_kg ?? 0, " kg")} /{" "}
                            {formatNumber(row.max_capacity_kg, " kg")}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {formatNumber(
                              row.current_stock_bags ?? 0,
                              " karung"
                            )}
                            {row.max_capacity_bags !== null &&
                            row.max_capacity_bags !== undefined
                              ? ` / ${formatNumber(
                                  row.max_capacity_bags,
                                  " karung"
                                )}`
                              : ""}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="w-24 space-y-1">
                            <div className="text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200">
                              {pct}%
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${palette.bar}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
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
                        {hasRowActionColumn && (
                          <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                            {canEditStapel && (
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
                            {canDeleteStapel && (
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
        {(canCreateStapel || canEditStapel) && formOpen && (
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
                  {editingId ? "Edit Stapel" : "Tambah Stapel"}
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
                <AsyncSearchableSelect
                  label="Zona Gudang Induk"
                  required
                  placeholder="Pilih Zona Gudang..."
                  searchPlaceholder="Ketik kode atau nama zona..."
                  emptyText="Zona Gudang tidak ditemukan."
                  value={form.zone_id}
                  selectedLabel={form.zone_name}
                  fetchOptions={fetchAllZonesForForm}
                  onSelectOption={(opt) =>
                    setForm((prev) => ({
                      ...prev,
                      zone_id: opt ? String(opt.id) : "",
                      zone_name: opt ? opt.name || opt.code || "" : ""
                    }))
                  }
                  getOptionLabel={(opt) =>
                    opt.warehouseUnit?.name
                      ? `${opt.name} (${opt.warehouseUnit.name})`
                      : opt.name
                  }
                  getOptionSubLabel={(opt) => opt.code}
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Kode Stapel *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value })}
                      placeholder="Contoh: STP-A01"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 uppercase font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Nama / Label Stapel
                    </label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Contoh: Stapel A-01"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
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

                {/* Koordinat Denah 2D & Batas Susun */}
                <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 space-y-3">
                  <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    Koordinat Denah 2D &amp; Tumpukan
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Baris (Row) *
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        required
                        value={form.grid_row}
                        onChange={(e) =>
                          setForm({ ...form, grid_row: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Kolom (Col) *
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        required
                        value={form.grid_col}
                        onChange={(e) =>
                          setForm({ ...form, grid_col: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Row Span
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={form.row_span}
                        onChange={(e) =>
                          setForm({ ...form, row_span: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Col Span
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={form.col_span}
                        onChange={(e) =>
                          setForm({ ...form, col_span: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Max Layers
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={form.max_layers}
                        onChange={(e) =>
                          setForm({ ...form, max_layers: e.target.value })
                        }
                        placeholder="Opsional"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                      />
                    </div>
                  </div>
                </div>

                {/* Kapasitas & Stok Aktif */}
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
                      placeholder="Contoh: 250000"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Kapasitas Kemasan (karung)
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      value={form.max_capacity_bags}
                      onChange={(e) =>
                        setForm({ ...form, max_capacity_bags: e.target.value })
                      }
                      placeholder="Contoh: 5000"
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
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Stok Aktif Kemasan (karung)
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      value={form.current_stock_bags}
                      onChange={(e) =>
                        setForm({ ...form, current_stock_bags: e.target.value })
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

        {/* Modal Konfirmasi Hapus Custom */}
        {canDeleteStapel && deleteTarget && (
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
                    Hapus Stapel?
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

        {/* Modal Detail Stapel */}
        {detailRow && (
          <div
            onClick={() => setDetailRow(null)}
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
                      {pickText(detailRow, ["code"], "STAPEL")}
                    </span>
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        STATUS_BADGE_MAP[
                          String(detailRow.status || "EMPTY").toUpperCase()
                        ] ||
                        "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      {String(detailRow.status || "EMPTY").toUpperCase()}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold mt-0.5">
                    {pickText(detailRow, ["name", "code"], "-")}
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

              {/* Visualisasi Karung Stapel */}
              <StapelVisualizer stapel={detailRow} batches={detailBatches} />

              {/* Progress Bar Utilisasi Kapasitas */}
              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Utilisasi Kapasitas Stapel
                  </span>
                  <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {detailBagMetrics.pct}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 rounded-full transition-all"
                    style={{ width: `${detailBagMetrics.pct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] font-mono text-slate-500">
                  <span>
                    Terisi:{" "}
                    {formatNumber(detailRow.current_stock_kg ?? 0, " kg")} (
                    {detailBagMetrics.currentBags.toLocaleString("id-ID")}{" "}
                    karung)
                  </span>
                  <span>
                    Max: {formatNumber(detailRow.max_capacity_kg, " kg")} (
                    {detailBagMetrics.maxBags.toLocaleString("id-ID")} karung)
                  </span>
                </div>
              </div>

              {/* Informasi Utama Stapel */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-t border-slate-100 dark:border-slate-800 pt-3.5">
                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">Zona Gudang Induk</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {resolveZoneLabel(detailRow)}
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
                    Koordinat Denah &amp; Span
                  </div>
                  <div className="font-mono font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    Row {detailRow.grid_row ?? "-"}, Col{" "}
                    {detailRow.grid_col ?? "-"} ({detailRow.row_span ?? 1}×
                    {detailRow.col_span ?? 1})
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="text-[11px] text-slate-400">
                    Kapasitas Kemasan &amp; Batas Susun
                  </div>
                  <div className="font-mono font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {detailBagMetrics.maxBags.toLocaleString("id-ID")} karung •{" "}
                    {detailRow.max_layers
                      ? `${detailRow.max_layers} layers`
                      : "-"}
                  </div>
                </div>

                <div className="sm:col-span-2 flex justify-between items-center text-[11px] text-slate-400 px-1">
                  <span>Diperbarui</span>
                  <span>
                    {formatDateTime(
                      detailRow.updated_at || detailRow.created_at
                    )}
                  </span>
                </div>
              </div>

              {/* Daftar Batch Stok di Dalam Stapel Ini */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Batch Stok di Stapel Ini ({detailBatches.length})
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Daftar batch komoditas yang saat ini tersimpan di stapel ini.
                    </p>
                  </div>

                  {!isSecurity && (
                    <a
                      href={`${
                        permissions?.role === "QC_OFFICER"
                          ? "/qc"
                          : permissions?.role === "WEIGH_CLERK"
                          ? "/weigh-clerk"
                          : permissions?.role === "UNIT_HEAD"
                          ? "/unit-head"
                          : permissions?.role === "COMPLEX_HEAD"
                          ? "/complex-head"
                          : "/super-admin"
                      }/stock-batches?stapel_id=${detailRow.id}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                    >
                      Lihat Batch Stok
                      <Icon
                        icon="solar:arrow-right-linear"
                        width="14"
                        height="14"
                      />
                    </a>
                  )}
                </div>

                {loadingBatches ? (
                  <div className="py-5 text-center text-xs text-slate-400">
                    Memuat batch stok...
                  </div>
                ) : detailBatches.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-400 text-center">
                    Belum ada batch stok tersimpan di stapel ini.
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden max-h-52 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase text-slate-500">
                        <tr>
                          <th className="py-2 px-3">Kode Batch</th>
                          <th className="py-2 px-3">Komoditas</th>
                          <th className="py-2 px-3">Stok</th>
                          <th className="py-2 px-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {detailBatches.map((b) => (
                          <tr key={b.id || b.batch_code || b.code}>
                            <td className="py-2 px-3 font-mono font-semibold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                              {b.batch_code || b.code || "-"}
                            </td>
                            <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-100">
                              {pickText(
                                b,
                                ["commodity.name", "commodity_name"],
                                "-"
                              )}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {formatNumber(
                                b.remaining_qty_kg ??
                                  b.current_qty_kg ??
                                  b.qty_kg,
                                " kg"
                              )}
                            </td>
                            <td className="py-2 px-3 text-right whitespace-nowrap">
                              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                                {String(b.status || "AVAILABLE").toUpperCase()}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {canEditStapel && (
                  <button
                    type="button"
                    onClick={(e) => {
                      const target = detailRow;
                      setDetailRow(null);
                      openEditModal(target, e);
                    }}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-50 text-amber-700 hover:bg-amber-100 cursor-pointer"
                  >
                    Edit Stapel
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
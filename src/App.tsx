// @ts-nocheck
import { useState, useRef, useEffect, useCallback, useMemo, forwardRef } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import {
  LayoutDashboard,
  Package,
  Tag,
  Warehouse,
  Users,
  ShoppingCart,
  Plus,
  Pencil,
  Trash2,
  Search,
  X,
  Menu,
  LogOut,
  Bell,
  Check,
  RefreshCw,
  Boxes,
  Store,
  CircleDollarSign,
  AlertTriangle,
  Printer,
  ScanLine,
  Clock,
  CheckCircle2,
  Layers,
  Eye,
  ZapIcon,
  ArrowRight,
  Info,
  PackageCheck,
  PackageSearch,
  TrendingUp,
  Hash,
  CircleDot,
  ChevronRight,
  Upload,
  Download,
  Barcode,
  Camera,
  MoreHorizontal,
  Loader2,
  History,
  UserCheck,
  Receipt,
  Wallet,
  ShieldAlert,
  AlertCircle,
  ExternalLink,
  Activity,
} from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType, NotFoundException } from "@zxing/library";
import { DashboardCharts } from "./components/DashboardCharts";
import { BottomNavigation } from "./components/BottomNavigation";
import { MenuPage } from "./components/MenuPage";
import { cn } from "./lib/utils";
import { 
  CATEGORIES_COL,
  WAREHOUSES_COL,
  SUPPLIERS_COL,
  PRODUCTS_COL,
  USERS_COL,
  BATCHES_COL,
  UNITS_COL,
  SALES_COL,
  AUDIT_LOGS_COL,
  TRASH_COL,
  CUSTOMERS_COL,
  EXPENSES_COL,
  SETTINGS_COL,
  subscribeToCollection,
  addAuditLog,
  createBatchWithUnits,
  confirmUnit as confirmUnitService,
  createSale as createSaleService,
  fulfillUnitForSale,
  saveData,
  deleteData,
  moveToTrash,
  restoreFromTrash
} from "./services/inventoryService";

// Local Auth Utilities
const LOCAL_AUTH_KEY = "inventory_currentUser";

function getLocalUser() {
  const data = localStorage.getItem(LOCAL_AUTH_KEY);
  return data ? JSON.parse(data) : null;
}

function setLocalUser(user: any) {
  if (user) {
    localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(LOCAL_AUTH_KEY);
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LABEL_SETTINGS_KEY = "aip.labelTemplate";

const LABEL_TEMPLATES = {
  small: { id: "small", name: "Small (50x25mm)", size: "50x25mm", mm: { w: 50, h: 25 }, fields: ["unitId"] },
  standard: { id: "standard", name: "Standard (60x40mm)", size: "60x40mm", mm: { w: 60, h: 40 }, fields: ["productName", "unitId", "status"] },
  detailed: { id: "detailed", name: "Detailed (80x50mm)", size: "80x50mm", mm: { w: 80, h: 50 }, fields: ["productName", "sku", "batchId", "supplier", "unitId", "status"] },
  bulk: { id: "bulk", name: "Bulk Sheet (4x8)", size: "A4", mm: { w: 48, h: 24 }, fields: ["productName", "unitId"] },
  qrcode: { id: "qrcode", name: "QR Code (same data as barcode)", width: "2in", height: "2in", size: "2x2in", mm: { w: 50, h: 50 }, fields: ["qrCode", "unitId"] },
  qrcode_2x3: { id: "qrcode_2x3", name: "QR Code 2x3in", width: "2in", height: "3in", size: "2x3in", mm: { w: 50, h: 76 }, fields: ["qrCode", "productName", "unitId"] },
  qrcode_3x2: { id: "qrcode_3x2", name: "QR Code 3x2in", width: "3in", height: "2in", size: "3x2in", mm: { w: 76, h: 50 }, fields: ["qrCode", "productName", "unitId"] },
  qrcode_bulk: { id: "qrcode_bulk", name: "QR Bulk Sheet (A4 4x8)", size: "A4", mm: { w: 48, h: 24 }, fields: ["qrCode", "unitId"] },
};

const DEFAULT_LABEL_SETTINGS = {
  templateId: "standard",
  fontSize: 11,
  show: {
    productName: true,
    sku: true,
    batchId: true,
    supplier: true,
    unitId: true,
    status: true,
  },
};

const compactBarcodeValue = (raw) => {
  const value = String(raw || "").toUpperCase().trim();
  const parts = value.split("-");
  if (parts.length >= 3) {
    // Keep barcode payload short: BATCH-SERIAL (easier to scan in field).
    return `${parts[parts.length - 2]}-${parts[parts.length - 1]}`;
  }
  return value;
};

const findUnitByScanCode = (units, raw) => {
  const code = String(raw || "").trim().toUpperCase();
  return units.find((u) => {
    const full = String(u.unitId || "").toUpperCase();
    const short = String(u.barcode || compactBarcodeValue(u.unitId)).toUpperCase();
    return code === full || code === short;
  });
};

const readLabelSettings = () => {
  try {
    const raw = localStorage.getItem(LABEL_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_LABEL_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_LABEL_SETTINGS,
      ...parsed,
      show: { ...DEFAULT_LABEL_SETTINGS.show, ...(parsed?.show || {}) },
    };
  } catch {
    return { ...DEFAULT_LABEL_SETTINGS };
  }
};

const saveLabelSettings = (settings) => {
  try {
    localStorage.setItem(LABEL_SETTINGS_KEY, JSON.stringify(settings));
  } catch {}
};

function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

function useBarcodeScanner({ onScan }) {
  const [scanInput, setScanInput] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [isCameraStarting, setIsCameraStarting] = useState(false);
  const [scanningStatus, setScanningStatus] = useState("");
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [beepEnabled, setBeepEnabled] = useState(() => {
    try {
      const raw = localStorage.getItem("aip.scanBeepEnabled");
      return raw == null ? true : raw === "true";
    } catch {
      return true;
    }
  });
  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const scannerRef = useRef(null);
  const scannerControlsRef = useRef(null);
  const videoTrackRef = useRef(null);
  const processingRef = useRef(false);
  const notFoundCountRef = useRef(0);
  const onScanRef = useRef(onScan);
  const beepEnabledRef = useRef(beepEnabled);
  const torchOnRef = useRef(false);
  const cameraSupported = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    beepEnabledRef.current = beepEnabled;
  }, [beepEnabled]);

  useEffect(() => {
    torchOnRef.current = torchOn;
  }, [torchOn]);

  useEffect(() => {
    try {
      localStorage.setItem("aip.scanBeepEnabled", String(beepEnabled));
    } catch {}
  }, [beepEnabled]);

  const playBeep = useCallback(() => {
    if (!beepEnabledRef.current) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 880;
      gain.gain.value = 0.04;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.08);
      osc.onended = () => ctx.close();
    } catch {}
  }, []);

  const focusInput = useCallback((delay = 20) => {
    window.setTimeout(() => {
      const active = document.activeElement;
      if (!active || !inputRef.current) return;
      
      // If we are already focused on our input, do nothing
      if (active === inputRef.current) return;

      // Don't steal focus if user is already typing in another input/textarea
      const isEditing = active.tagName === "INPUT" || 
                       active.tagName === "TEXTAREA" || 
                       active.tagName === "SELECT" || 
                       active.isContentEditable ||
                       active.hasAttribute("data-input-field");
      
      if (isEditing) return;
      
      inputRef.current.focus();
    }, delay);
  }, []);

  const stopCameraScanner = useCallback(() => {
    if (videoTrackRef.current && torchOnRef.current) {
      try {
        videoTrackRef.current.applyConstraints({ advanced: [{ torch: false }] });
      } catch {}
    }
    try {
      scannerControlsRef.current?.stop?.();
    } catch {}
    try {
      scannerRef.current?.reset?.();
    } catch {}
    scannerControlsRef.current = null;
    scannerRef.current = null;
    videoTrackRef.current = null;
    setTorchOn(false);
    setTorchSupported(false);
    setScanningStatus("");
    notFoundCountRef.current = 0;
    if (videoRef.current?.srcObject) {
      videoRef.current.srcObject.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
  }, []);

  const processScannedValue = useCallback(
    async (raw) => {
      const code = (raw || "").trim().toUpperCase();
      if (!code) {
        setScanInput("");
        focusInput();
        return false;
      }
      if (processingRef.current) return false;
      processingRef.current = true;
      try {
        const ok = await onScanRef.current(code);
        if (ok) playBeep();
        return ok;
      } finally {
        setScanInput("");
        focusInput();
        processingRef.current = false;
      }
    },
    [playBeep, focusInput],
  );

  const handleManualSubmit = useCallback(async () => {
    return processScannedValue(scanInput);
  }, [processScannedValue, scanInput]);

  const closeCameraScanner = useCallback(() => {
    stopCameraScanner();
    setCameraOpen(false);
    setCameraError("");
    focusInput();
  }, [stopCameraScanner, focusInput]);

  const toggleTorch = useCallback(async () => {
    if (!videoTrackRef.current || !torchSupported) return;
    const next = !torchOn;
    try {
      await videoTrackRef.current.applyConstraints({ advanced: [{ torch: next }] });
      setTorchOn(next);
    } catch {
      setCameraError("Flashlight is not available on this device.");
    }
  }, [torchOn, torchSupported]);

  const openCameraScanner = useCallback(async () => {
    if (!cameraSupported) {
      setCameraError("Camera not supported on this device/browser.");
      return;
    }
    setCameraError("");
    setScanningStatus("Starting camera...");
    setCameraOpen(true);
  }, [cameraSupported]);

  useEffect(() => {
    if (!cameraOpen) return;
    let cancelled = false;
    const start = async () => {
      setIsCameraStarting(true);
      await sleep(40);
      if (!videoRef.current || cancelled) {
        setIsCameraStarting(false);
        return;
      }
      try {
        const hints = new Map();
        // Support both linear barcodes and QR so mobile camera can scan either label type.
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.CODE_39, BarcodeFormat.CODE_128, BarcodeFormat.EAN_13, BarcodeFormat.QR_CODE]);
        // Avoid TRY_HARDER to prevent CPU overwork and overheating, keeping it fast
        const reader = new BrowserMultiFormatReader(hints);
        if (typeof reader.timeBetweenScansMillis === "number") reader.timeBetweenScansMillis = 100;
        if (typeof reader.timeBetweenDecodingAttempts === "number") reader.timeBetweenDecodingAttempts = 50;
        scannerRef.current = reader;
        const handleDecode = async (result, err) => {
          if (result) {
            if (processingRef.current) return;
            setScanningStatus("Barcode detected. Processing...");
            const value = result.getText();
            closeCameraScanner();
            await processScannedValue(value);
            return;
          }
          if (err instanceof NotFoundException) {
            notFoundCountRef.current += 1;
            if (notFoundCountRef.current % 15 === 0) {
              setScanningStatus(`Hold steady over barcode • scanning ${notFoundCountRef.current}`);
            }
            return;
          }
          if (err && !(err instanceof NotFoundException)) {
            setCameraError("Unable to decode barcode. Adjust camera angle or lighting.");
          }
        };

        const constraintsAttempts = [
          { video: { facingMode: { exact: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } },
          { video: { facingMode: { exact: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } },
          { video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } },
          { video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } },
        ];
        let controls = null;
        let lastError = null;
        for (const constraints of constraintsAttempts) {
          try {
            controls = await reader.decodeFromConstraints(constraints, videoRef.current, handleDecode);
            break;
          } catch (err) {
            lastError = err;
          }
        }
        if (!controls) throw lastError || new Error("No compatible camera found");
        scannerControlsRef.current = controls;
        setScanningStatus("Hold steady over barcode");

        const track = videoRef.current?.srcObject?.getVideoTracks?.()[0] || null;
        videoTrackRef.current = track;
        if (track && typeof track.getCapabilities === "function") {
          const caps = track.getCapabilities();
          const supportsTorch = !!caps.torch || (Array.isArray(caps.fillLightMode) && caps.fillLightMode.includes("flash"));
          setTorchSupported(supportsTorch);
        }
      } catch {
        setCameraError("Camera permission denied, no rear camera found, or device not supported.");
        setScanningStatus("");
      } finally {
        if (!cancelled) setIsCameraStarting(false);
      }
    };
    start();
    return () => {
      cancelled = true;
      stopCameraScanner();
    };
  }, [cameraOpen, processScannedValue, closeCameraScanner, stopCameraScanner]);

  useEffect(() => {
    focusInput(80);
  }, [focusInput]);

  return {
    scanInput,
    setScanInput,
    inputRef,
    videoRef,
    cameraOpen,
    cameraError,
    isCameraStarting,
    scanningStatus,
    cameraSupported,
    beepEnabled,
    setBeepEnabled,
    handleManualSubmit,
    openCameraScanner,
    closeCameraScanner,
    torchSupported,
    torchOn,
    toggleTorch,
    focusInput,
  };
}

const C39 = {
  "0": "000110100",
  "1": "100100001",
  "2": "001100001",
  "3": "101100000",
  "4": "000110001",
  "5": "100110000",
  "6": "001110000",
  "7": "000100101",
  "8": "100100100",
  "9": "001100100",
  A: "100001001",
  B: "001001001",
  C: "101001000",
  D: "000011001",
  E: "100011000",
  F: "001011000",
  G: "000001101",
  H: "100001100",
  I: "001001100",
  J: "000011100",
  K: "100000011",
  L: "001000011",
  M: "101000010",
  N: "000010011",
  O: "100010010",
  P: "001010010",
  Q: "000000111",
  R: "100000110",
  S: "001000110",
  T: "000010110",
  U: "110000001",
  V: "011000001",
  W: "111000000",
  X: "010010001",
  Y: "110010000",
  Z: "011010000",
  "-": "010000101",
  "*": "010010100",
};

function drawC39(canvas, raw, bW = 1.8, H = 44) {
  const text = compactBarcodeValue(raw)
    .toUpperCase()
    .replace(/[^0-9A-Z\-]/g, "")
    .slice(0, 16) || "ERR";
  const enc = ("*" + text + "*").split("").map((c) => C39[c] || C39["*"]);
  const nW = bW;
  const wW = bW * 2.5;
  const gap = nW;
  let tw = 16;
  for (const s of enc) {
    for (const b of s) tw += b === "1" ? wW : nW;
    tw += gap;
  }
  canvas.width = Math.ceil(tw);
  canvas.height = H + 18;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#0f172a";
  let x = 8;
  for (let i = 0; i < enc.length; i++) {
    for (let j = 0; j < enc[i].length; j++) {
      const w = enc[i][j] === "1" ? wW : nW;
      if (j % 2 === 0) ctx.fillRect(Math.round(x), 2, Math.max(1, Math.round(w)), H);
      x += w;
    }
    x += gap;
  }
  ctx.font = "bold 9px 'Courier New',monospace";
  ctx.textAlign = "center";
  ctx.fillStyle = "#0f172a";
  ctx.fillText(text, canvas.width / 2, H + 13);
}

function BarcodeImg({ code, bW, h, style }) {
  const ref = useRef();
  useEffect(() => {
    if (ref.current) drawC39(ref.current, code, bW || 1.8, h || 44);
  }, [code, bW, h]);
  return <canvas ref={ref} style={{ display: "block", ...style }} />;
}

function makeUnits(productId, productName, sku, batchId, qty, expiryDate = null) {
  const now = new Date().toISOString();
  return Array.from({ length: qty }, (_, i) => ({
    unitId: `${sku}-${batchId}-${String(i + 1).padStart(4, "0")}`,
    barcode: `${batchId}-${String(i + 1).padStart(4, "0")}`,
    productId,
    productName,
    sku,
    batchId,
    warehouseId: null,
    status: "PENDING",
    createdAt: now,
    confirmedAt: null,
    confirmedBy: null,
    expiryDate,
    history: [{ event: "CREATED", ts: now, note: `Batch ${batchId} — unit ${i + 1}/${qty} created` }],
  }));
}

function printBarcodeLabels(units, productName, templateId, templateOverrides) {
  const saved = readLabelSettings();
  const settings = {
    ...saved,
    ...(templateOverrides || {}),
    templateId: templateId || templateOverrides?.templateId || saved.templateId,
    show: { ...saved.show, ...(templateOverrides?.show || {}) },
  };
  const template = LABEL_TEMPLATES[settings.templateId] || LABEL_TEMPLATES.standard;
  const container = document.createElement("div");
  container.style.cssText = "position:fixed;left:-9999px;";
  document.body.appendChild(container);

  const makeQrDataUrl = (value) => {
    const mount = document.createElement("div");
    container.appendChild(mount);
    const root = createRoot(mount);
    flushSync(() => {
      root.render(<QRCodeCanvas value={String(value || "")} size={128} level="M" includeMargin />);
    });
    const cv = mount.querySelector("canvas");
    const url = cv?.toDataURL("image/png") || "";
    root.unmount();
    mount.remove();
    return url;
  };

  const imgs = units.map((u) => {
    const payload = u.barcode || u.unitId;
    if (template.fields?.includes("qrCode")) {
      return { ...u, url: makeQrDataUrl(payload), unitId: u.unitId, status: u.status, encoded: payload };
    }
    const cv = document.createElement("canvas");
    container.appendChild(cv);
    drawC39(cv, payload, 1.5, 38);
    return { ...u, url: cv.toDataURL(), unitId: u.unitId, status: u.status, encoded: payload };
  });
  document.body.removeChild(container);
  const baseFont = Number(settings.fontSize || 11);
  const renderLabel = (c) => {
    const show = settings.show || {};
    const barcodeValue = c.encoded || c.barcode || compactBarcodeValue(c.unitId);
    const lines = [];
    if (show.productName && c.productName) lines.push(`<div class="f prod">${c.productName}</div>`);
    if (show.sku && c.sku) lines.push(`<div class="f">SKU: ${c.sku}</div>`);
    if (show.batchId && c.batchId) lines.push(`<div class="f">Batch: ${c.batchId}</div>`);
    if (show.supplier && c.supplier) lines.push(`<div class="f">Supplier: ${c.supplier}</div>`);
    if (show.unitId !== false) lines.push(`<div class="uid">${barcodeValue}</div>`);
    if (show.status && c.status) lines.push(`<div class="st ${c.status}">${c.status}</div>`);
    return `<div class="lbl lbl-${template.id}"><img src="${c.url}"/>${lines.join("")}</div>`;
  };
  let rows = imgs.map(renderLabel).join("");
  // For bulk sheets, print one label per real unit only (no repeating/filling).
  if (template.id === "bulk" || template.id === "qrcode_bulk") {
    rows = imgs.map(renderLabel).join("");
  }
  const pw = window.open("", "_blank", "width=860,height=640");
  if (!pw) return;
  pw.document.write(`<!DOCTYPE html><html><head><title>Labels — ${productName}</title><style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:'Courier New',monospace;padding:0;background:#fff}.grid{display:flex;flex-wrap:wrap;gap:6px}.lbl{border:1px solid #ddd;padding:6px;border-radius:4px;text-align:center;background:#fff;page-break-inside:avoid}.lbl img{max-width:100%;display:block;margin:0 auto}.uid{font-size:${Math.max(8, baseFont - 2)}px;font-weight:700;color:#333;margin-top:2px;word-break:break-all}.f{font-size:${Math.max(7, baseFont - 3)}px;color:#475569;line-height:1.2}.prod{font-weight:700;color:#0f172a}.st{font-size:${Math.max(7, baseFont - 3)}px;font-weight:700;margin-top:2px;padding:1px 5px;border-radius:8px;display:inline-block}.lbl-small{width:190px;min-height:88px}.lbl-standard{width:220px;min-height:130px}.lbl-detailed{width:295px;min-height:170px}.lbl-bulk,.lbl-qrcode_bulk{width:23%;min-height:72px;padding:4px}.lbl-qrcode{width:200px;min-height:220px}.lbl-qrcode_2x3{width:200px;min-height:300px}.lbl-qrcode_3x2{width:300px;min-height:200px}.lbl-qrcode img,.lbl-qrcode_2x3 img,.lbl-qrcode_3x2 img,.lbl-qrcode_bulk img{width:120px;height:120px;object-fit:contain}.PENDING{background:#fef3c7;color:#d97706}.IN_STOCK{background:#d1fae5;color:#059669}.SOLD{background:#e0e7ff;color:#4338ca}.RETURN_PENDING{background:#ffedd5;color:#c2410c}.DAMAGED{background:#fee2e2;color:#b91c1c}@media print{@page{margin:0}body{padding:0;margin:0}.grid{gap:2mm}.lbl-bulk,.lbl-qrcode_bulk{width:24.2%;}}</style></head><body><div class="grid">${rows}</div><script>window.onload=()=>window.print();<\/script></body></html>`);
  pw.document.close();
}

function exportSalesCsv(sales) {
  const header = ["saleId", "customer", "phone", "address", "orderSource", "date", "status", "totalAmount", "additionalCost", "items"];
  const rows = sales.map((s) => [
    s.id,
    s.customerName,
    s.phone,
    s.address,
    s.orderSource,
    s.saleDate,
    s.status,
    s.totalAmount,
    s.additionalCost || 0,
    s.unitIds.join("|"),
  ]);
  const csv = [header, ...rows]
    .map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sales-report-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function printSalesReport(sales) {
  const htmlRows = sales
    .map(
      (s) => `<tr><td>${s.id}</td><td>${s.customerName}</td><td>${new Date(s.saleDate).toLocaleString()}</td><td>${s.status}</td><td>${s.unitIds.length}</td><td>${fmt(s.totalAmount)}</td><td>${fmt(s.additionalCost || 0)}</td></tr>`,
    )
    .join("");
  const pw = window.open("", "_blank", "width=960,height=720");
  if (!pw) return;
  pw.document.write(`<!doctype html><html><head><title>Sales Report</title><style>body{font-family:Arial,sans-serif;padding:20px}h2{margin:0 0 12px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #ddd;padding:8px;text-align:left}th{background:#f8fafc}</style></head><body><h2>Ammarah Inventory Pro - Sales Report</h2><table><thead><tr><th>Sale ID</th><th>Customer</th><th>Date</th><th>Status</th><th>Items</th><th>Total Selling Price</th><th>Additional Cost</th></tr></thead><tbody>${htmlRows}</tbody></table><script>window.onload=()=>window.print();<\/script></body></html>`);
  pw.document.close();
}

export const getCurrencySymbol = () => {
  const global = window.__APP_SETTINGS__ || {};
  const c = global.currency || "BDT";
  return {
    BDT: "৳",
    USD: "$",
    INR: "₹",
    EUR: "€"
  }[c] || "৳";
};

const getCurrencyFormat = (n) => {
  const global = window.__APP_SETTINGS__ || {};
  const isComma = global.currencyFormat !== "nocomma";
  if (!isComma) {
    return Number(n || 0).toFixed(2);
  }
  return Number(n || 0).toLocaleString();
};

export const fmt = (n) => getCurrencySymbol() + " " + getCurrencyFormat(n);

export const fmtD = (s) => {
  if (!s) return "—";
  const global = window.__APP_SETTINGS__ || {};
  const format = global.dateFormat || "DD/MM/YYYY";
  const d = new Date(s);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  if (format === "MM/DD/YYYY") return `${month}/${day}/${year}`;
  if (format === "YYYY-MM-DD") return `${year}-${month}-${day}`;
  return `${day}/${month}/${year}`;
};

export const fmtDt = (s) => {
  if (!s) return "—";
  const global = window.__APP_SETTINGS__ || {};
  const is24 = global.timeFormat === "24h";
  const str = fmtD(s);
  const d = new Date(s);
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  let ampm = "";
  if (!is24) {
    ampm = h >= 12 ? " PM" : " AM";
    h = h % 12;
    if (h === 0) h = 12;
  }
  const hs = String(h).padStart(2, "0");
  return `${str} ${hs}:${m}${ampm}`;
};

const SC = {
  PENDING: { label: "Pending", color: "#f59e0b", bg: "#fef9c3", icon: Clock },
  IN_STOCK: { label: "In Stock", color: "#10b981", bg: "#d1fae5", icon: CheckCircle2 },
  SOLD: { label: "Sold", color: "#6366f1", bg: "#e0e7ff", icon: ShoppingCart },
  RETURN_PENDING: { label: "Return Pending", color: "#f97316", bg: "#ffedd5", icon: RefreshCw },
  DAMAGED: { label: "Damaged", color: "#ef4444", bg: "#fee2e2", icon: AlertTriangle },
};
const ROLE_C = { Admin: "#6366f1", Manager: "#10b981", Staff: "#64748b", "Super Admin": "#f43f5e" };
const SALE_STATUS = {
  Processing: "#8b5cf6",
  Packed: "#f59e0b",
  "Pending Delivery": "#f59e0b",
  "In Courier": "#0ea5e9",
  Delivered: "#10b981",
  Cancelled: "#ef4444",
};

import { Card, Modal, Field, Inp, Sel, Btn, Badge, Tbl, TR, TD, Pagination } from "./components/ui";

const UnitChip = ({ status }) => {
  const c = SC[status] || SC.PENDING;
  const Icon = c.icon;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, background: c.bg, color: c.color, border: `1px solid ${c.color}44`, padding: "3px 9px", borderRadius: 20, fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" }}>
      <Icon size={10} />
      {c.label}
    </span>
  );
};

function DashboardPage({ state, goTo, user }) {
  const { products, warehouses, suppliers, units, sales = [], expenses = [] } = state;
  const { pending, inStock, totalVal, productsMap } = useMemo(() => {
    let pendingCount = 0;
    let inStockCount = 0;
    let val = 0;
    const pMap = new Map();
    for (const p of products) pMap.set(p.id, p);

    for (const u of units) {
      if (u.status === "PENDING") pendingCount++;
      else if (u.status === "IN_STOCK") {
        inStockCount++;
        const p = pMap.get(u.productId);
        if (p) val += (p.cost || 0);
      }
    }
    return { pending: pendingCount, inStock: inStockCount, totalVal: val, productsMap: pMap };
  }, [units, products]);

  const expiringSoon = useMemo(() => {
    const today = new Date();
    const threshold = new Date();
    threshold.setDate(today.getDate() + 30);
    return units.filter(u => {
      if (!u.expiryDate || u.status === "SOLD" || u.status === "RETURNED" || u.status === "DAMAGED") return false;
      const exp = new Date(u.expiryDate);
      return exp <= threshold;
    }).sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
  }, [units]);

  const pnl = useMemo(() => {
    let revenue = 0;
    let sellingCosts = 0;
    const soldUnitIds = [];
    
    for (const s of sales) {
      if (s.status === "Delivered") {
        revenue += (s.totalAmount || 0);
        sellingCosts += (s.additionalCost || 0);
        if (s.unitIds) soldUnitIds.push(...s.unitIds);
      }
    }
    
    const unitsMap = new Map();
    for (const u of units) unitsMap.set(u.unitId, u);

    const cogs = soldUnitIds.reduce((sum, uid) => {
      const u = unitsMap.get(uid);
      if (!u) return sum;
      const p = productsMap.get(u.productId);
      return sum + (p?.cost || 0);
    }, 0);
    
    let operatingExpenses = 0;
    for (const e of expenses) operatingExpenses += (e.amount || 0);
    
    const grossProfit = revenue - cogs - sellingCosts;
    const netProfit = grossProfit - operatingExpenses;
    
    return { revenue, cogs, sellingCosts, operatingExpenses, grossProfit, netProfit };
  }, [sales, units, productsMap, expenses]);

  return (
    <div>
      <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-3 mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-tight">Welcome back, {user?.displayName?.split(" ")[0] || "User"}</h1>
          <p className="mt-1 text-slate-500 text-sm font-medium">Real-time unit-level inventory across all warehouses.</p>
        </div>
        <div className="text-left md:text-right">
          <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest shadow-none">Month-to-Date Profit</div>
          <div className={cn("text-2xl font-black tracking-tight", pnl.netProfit >= 0 ? "text-emerald-500" : "text-rose-500")}>{fmt(pnl.netProfit)}</div>
        </div>
      </div>
      
      {pending > 0 && (
        <div 
          onClick={() => goTo("scan")} 
          className="bg-gradient-to-br from-amber-50 to-amber-100 border border-amber-300 rounded-2xl p-4 md:p-5 mb-3 flex items-center gap-4 cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all"
        >
          <div className="w-10 h-10 rounded-full bg-amber-200/50 flex items-center justify-center shrink-0">
            <AlertTriangle size={20} className="text-amber-600" />
          </div>
          <div className="flex-1">
            <div className="font-extrabold text-amber-900 text-sm">{pending} units awaiting warehouse scan</div>
            <div className="text-xs font-medium text-amber-700 mt-0.5">Click to open Warehouse Scan and confirm received units.</div>
          </div>
          <span className="text-[10px] text-amber-600 font-extrabold flex items-center gap-1.5 uppercase tracking-wider bg-amber-200/50 px-2 py-1 rounded-md hidden md:flex">
            <CircleDot size={12} className="animate-pulse" />
            Live
          </span>
        </div>
      )}

      {expiringSoon.length > 0 && (
        <div 
          onClick={() => goTo("units")} 
          className="bg-gradient-to-br from-rose-50 to-rose-100 border border-rose-300 rounded-2xl p-4 md:p-5 mb-6 flex items-center gap-4 cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all"
        >
          <div className="w-10 h-10 rounded-full bg-rose-200/50 flex items-center justify-center shrink-0">
            <ShieldAlert size={20} className="text-rose-600" />
          </div>
          <div className="flex-1">
            <div className="font-extrabold text-rose-900 text-sm">{expiringSoon.length} units near expiry or already expired</div>
            <div className="text-xs font-medium text-rose-700 mt-0.5">Click to view details in Unit Tracker.</div>
          </div>
          <span className="text-[10px] text-rose-600 font-extrabold flex items-center gap-1.5 uppercase tracking-wider bg-rose-200/50 px-2 py-1 rounded-md hidden md:flex">
            <CircleDot size={12} className="animate-pulse" />
            Critical
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card className="p-5 flex flex-col justify-between" hover>
            <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2">Total Units</div>
            <div className="text-3xl font-black text-slate-900 tracking-tight">{units.length}</div>
          </Card>
          <Card className="p-5 flex flex-col justify-between" hover>
            <div className="text-[10px] font-black text-amber-500 uppercase tracking-wider mb-2 text-wrap">Pending Scan</div>
            <div className="text-3xl font-black text-amber-500 tracking-tight">{pending}</div>
          </Card>
          <Card className="p-5 flex flex-col justify-between" hover>
            <div className="text-[10px] font-black text-emerald-500 uppercase tracking-wider mb-2">In Stock</div>
            <div className="text-3xl font-black text-emerald-500 tracking-tight">{inStock}</div>
          </Card>
          <Card className="p-5 flex flex-col justify-between" hover>
            <div className="text-[10px] font-black text-indigo-500 uppercase tracking-wider mb-2">Stock Value</div>
            <div className="text-2xl font-black text-indigo-500 tracking-tight leading-none pt-1">
              <span className="text-xs mr-0.5">{getCurrencySymbol()}</span>{(totalVal / 1e6).toFixed(1)}<span className="text-xs">M</span>
            </div>
          </Card>
        </div>
        
        <Card className="p-6 bg-slate-900 text-white border-none shadow-xl shadow-indigo-900/10 relative overflow-hidden group">
           <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-3xl -mr-16 -mt-16 group-hover:bg-indigo-500/20 transition-all duration-700"></div>
           <div className="relative z-10">
             <div className="font-extrabold text-sm mb-6 flex items-center gap-2 text-indigo-300">
               <TrendingUp size={16} /> 
               Income Statement
             </div>
             <div className="space-y-4">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-400 font-medium tracking-tight">Sales Revenue</span>
                  <span className="font-bold">{fmt(pnl.revenue)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-400 font-medium tracking-tight">COGS</span>
                  <span className="font-bold text-rose-300">-{fmt(pnl.cogs)}</span>
                </div>
                <div className="flex justify-between items-center text-sm border-b border-slate-800 pb-4">
                  <span className="text-slate-400 font-medium tracking-tight">Sale Costs</span>
                  <span className="font-bold text-rose-300">-{fmt(pnl.sellingCosts)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-indigo-200 font-black text-xs uppercase tracking-widest">Gross Profit</span>
                  <span className="font-black text-emerald-400 text-lg uppercase tracking-tight">{fmt(pnl.grossProfit)}</span>
                </div>
                <div className="flex justify-between items-center text-sm border-b border-slate-800 pb-4">
                  <span className="text-slate-400 font-medium tracking-tight">Op. Expenses</span>
                  <span className="font-bold text-rose-300">-{fmt(pnl.operatingExpenses)}</span>
                </div>
                <div className="flex justify-between items-end pt-2">
                  <span className="text-indigo-400 font-black text-xs uppercase tracking-widest">Net Profit</span>
                  <div className="text-right">
                    <div className={cn("text-2xl font-black tracking-tighter leading-none", pnl.netProfit >= 0 ? "text-emerald-400" : "text-rose-400")}>
                      {fmt(pnl.netProfit)}
                    </div>
                  </div>
                </div>
             </div>
           </div>
        </Card>
      </div>
      
      <DashboardCharts state={state} />
    </div>
  );
}

function ProductsPage({ state, dispatch, notify, isAdmin }) {
  const { products, categories, suppliers, warehouses, units } = state;
  const [search, setSrch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = useState(1);
  const rowsPerPage = 25;
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [dId, setDId] = useState(null);
  const [unitModal, setUnitModal] = useState(null);
  const [skuError, setSkuError] = useState("");
  const [costAttemptedNegative, setCostAttemptedNegative] = useState(false);
  const [attemptedSave, setAttemptedSave] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const filtered = useMemo(() => {
    return products.filter((p) => p.name.toLowerCase().includes(debouncedSearch.toLowerCase()) || p.sku.toLowerCase().includes(debouncedSearch.toLowerCase()));
  }, [products, debouncedSearch]);

  const unitCounts = useMemo(() => {
    const map = {};
    for (const u of units) {
      if (!map[u.productId]) map[u.productId] = { inS: 0, pend: 0 };
      if (u.status === "IN_STOCK") map[u.productId].inS++;
      if (u.status === "PENDING") map[u.productId].pend++;
    }
    return map;
  }, [units]);

  const pagedRows = useMemo(() => filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage), [filtered, page]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const catName = (id) => categories.find((c) => c.id === id)?.name || "—";
  const supName = (id) => suppliers.find((s) => s.id === id)?.name || "—";

  const openAdd = () => {
    setForm({ name: "", sku: "", categoryId: categories[0]?.id, supplierId: suppliers[0]?.id, cost: 0, trackExpiry: false });
    setSkuError("");
    setAttemptedSave(false);
    setErrorMsg(null);
    setModal("add");
  };
  const openEdit = (p) => {
    setForm({ ...p });
    setSkuError("");
    setAttemptedSave(false);
    setErrorMsg(null);
    setModal("edit");
  };

  const save = async () => {
    setAttemptedSave(true);
    setErrorMsg(null);
    setSkuError("");
    const nextSku = (form.sku || "").trim();
    const duplicate = products.some((p) => p.sku.toLowerCase() === nextSku.toLowerCase() && (modal === "add" || p.id !== form.id));
    if (duplicate) {
      const msg = "SKU already exists! Please use a unique SKU.";
      setSkuError(msg);
      setErrorMsg(msg);
      notify("error", "Duplicate SKU");
      return;
    }
    if (!form.name?.trim() || !nextSku) {
      setErrorMsg("Please provide product name and SKU.");
      return;
    }
    setIsLoading(true);
    try {
      await sleep(150);
      const payload = { ...form, sku: nextSku, cost: Math.max(0, Number(form.cost) || 0) };
      const currentModal = modal;
      const currentName = payload.name;
      
      // Reset immediately as requested
      setModal(null);
      setForm({ name: "", sku: "", categoryId: categories[0]?.id, supplierId: suppliers[0]?.id, cost: 0, trackExpiry: false });
      setAttemptedSave(false);

      if (currentModal === "add") {
        const id = "P" + Date.now();
        await saveData(PRODUCTS_COL, id, { ...payload, id });
        await addAuditLog("ADD_PRODUCT", `Added product ${currentName} (${nextSku})`);
      } else {
        await saveData(PRODUCTS_COL, payload.id, payload);
        await addAuditLog("UPDATE_PRODUCT", `Updated product ${currentName} (${nextSku})`);
      }
      notify("success", "Product saved successfully");
    } catch {
      setErrorMsg("Failed to add product");
      notify("error", "Failed to add product");
    } finally {
      setIsLoading(false);
    }
  };

  const del = async (id) => {
    try {
      const p = products.find(x => x.id === id);
      await moveToTrash(PRODUCTS_COL, id, p);
      await addAuditLog("TRASH_PRODUCT", `Moved product ${p?.name || id} to trash`);
      notify("success", "Product deleted");
    } catch (error) {
      notify("error", "Failed to delete product");
    } finally {
      setDId(null);
    }
  };

  const handleCostChange = (e) => {
    const raw = e.target.value;
    const parsed = Number(raw);
    if (Number.isNaN(parsed)) {
      setForm((f) => ({ ...f, cost: 0 }));
      return;
    }
    if (parsed < 0) {
      setCostAttemptedNegative(true);
      setTimeout(() => setCostAttemptedNegative(false), 1300);
      setForm((f) => ({ ...f, cost: 0 }));
      return;
    }
    setCostAttemptedNegative(false);
    setForm((f) => ({ ...f, cost: parsed }));
  };

  const handleBulkImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result;
      if (typeof text !== "string") return;

      const lines = text.split("\n").map(l => l.trim()).filter(Boolean);
      if (lines.length < 2) {
        notify("error", "CSV must contain headers and at least one product row");
        return;
      }

      const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
      const expected = ["sku", "name", "cost"];
      if (!expected.every(h => headers.includes(h))) {
        notify("error", "CSV must have columns: sku, name, cost");
        return;
      }

      const newProducts = [];
      let skipped = 0;

      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(",").map(v => v.trim());
        const row = headers.reduce((acc, curr, idx) => {
          acc[curr] = values[idx];
          return acc;
        }, {});

        if (!row.sku || !row.name) {
          skipped++;
          continue;
        }

        const duplicate = products.some(p => p.sku.toLowerCase() === row.sku.toLowerCase()) 
                          || newProducts.some(p => p.sku.toLowerCase() === row.sku.toLowerCase());
        
        if (duplicate) {
          skipped++;
          continue;
        }

        newProducts.push({
          id: "P" + Date.now() + i,
          sku: row.sku,
          name: row.name,
          categoryId: categories[0]?.id,
          supplierId: suppliers[0]?.id,
          cost: Math.max(0, Number(row.cost) || 0),
        });
      }

      if (newProducts.length > 0) {
        dispatch({ type: "SET_PRODUCTS", v: [...products, ...newProducts] });
        notify("success", `Imported ${newProducts.length} products`);
      }
      if (skipped > 0) {
        notify("error", `Skipped ${skipped} rows due to duplicate SKUs or missing data`);
      }
    };
    reader.readAsText(file);
    e.target.value = null; // reset input
  };

  return (
    <div>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight mb-1">Products Catalog</h1>
          <p className="text-sm text-slate-500 font-medium">{products.length} products — stock tracked per individual unit</p>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2">
            <label className="cursor-pointer inline-flex items-center gap-2 text-xs font-bold px-4 py-3 md:py-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 transition-all shadow-sm">
              <input type="file" accept=".csv" className="hidden" onChange={handleBulkImport} />
              <Upload size={14} /> <span className="hidden sm:inline">Import CSV</span>
            </label>
            <Btn onClick={openAdd} className="shrink-0 shadow-lg shadow-indigo-900/10"><Plus size={18} /> New Product</Btn>
          </div>
        )}
      </div>

      {errorMsg && <div className="p-3 bg-red-50 text-red-600 text-xs font-bold rounded-xl mb-4 text-center border border-red-100">{errorMsg}</div>}

      <Card className="overflow-hidden">
        <div className="p-4 border-b border-slate-50 bg-slate-50/30">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              value={search} 
              onChange={(e) => setSrch(e.target.value)} 
              placeholder="Search by name or SKU..." 
              className="w-full pl-10 pr-4 py-3 md:py-2.5 bg-white border border-slate-200 rounded-xl text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all font-medium" 
            />
          </div>
        </div>
        <Tbl
          cols={["SKU", "Product", "Category", "Supplier", "In Stock", "Pending", "Actions"]}
          rows={pagedRows}
          renderRow={(p, i, style) => {
            const counts = unitCounts[p.id] || { inS: 0, pend: 0 };
            const inS = counts.inS;
            const pend = counts.pend;
            return (
              <TR key={p.id} i={i} style={style}>
                <TD mono color="#6c3bff" bold>{p.sku}</TD>
                <TD bold>{p.name}</TD>
                <TD>{catName(p.categoryId)}</TD>
                <TD>{supName(p.supplierId)}</TD>
                <TD><span style={{ fontWeight: 700, color: "#10b981" }}>{inS}</span></TD>
                <TD><span style={{ fontWeight: 700, color: pend > 0 ? "#f59e0b" : "#94a3b8" }}>{pend}</span></TD>
                <TD>
                  <div style={{ display: "flex", gap: 6 }}>
                    <Btn small variant="ghost" onClick={() => setUnitModal(p.id)}><ScanLine size={13} /></Btn>
                    {isAdmin && <Btn small variant="ghost" onClick={() => openEdit(p)}><Pencil size={13} /></Btn>}
                    {isAdmin && <Btn small variant="danger" onClick={() => setDId(p.id)}><Trash2 size={13} /></Btn>}
                  </div>
                </TD>
              </TR>
            );
          }}
        />
        <Pagination total={filtered.length} page={page} onPageChange={setPage} rowsPerPage={rowsPerPage} />
      </Card>

      {unitModal && (() => {
        const p = products.find((x) => x.id === unitModal);
        const pUnits = units.filter((u) => u.productId === unitModal);
        const whName = (id) => warehouses.find((w) => w.id === id)?.name || "—";
        return (
          <Modal title={`Units — ${p?.name}`} onClose={() => setUnitModal(null)} wide>
            <div style={{ display: "flex", gap: 14, marginBottom: 16 }}>
              {["PENDING", "IN_STOCK"].map((st) => {
                const c = SC[st];
                return (
                  <div key={st} style={{ background: c.bg, border: `1px solid ${c.color}44`, borderRadius: 10, padding: "10px 16px", textAlign: "center" }}>
                    <div style={{ fontSize: 22, fontWeight: 900, color: c.color }}>{pUnits.filter((u) => u.status === st).length}</div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: c.color }}>{c.label}</div>
                  </div>
                );
              })}
              <div style={{ flex: 1, textAlign: "right", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8 }}>
                <Btn small variant="ghost" onClick={() => printBarcodeLabels(pUnits, p?.name || "")}><Printer size={13} /> Print All Labels</Btn>
              </div>
            </div>
            <Tbl
              cols={["Unit ID", "Batch", "Status", "Warehouse", "Confirmed"]}
              rows={pUnits}
              renderRow={(u, i, style) => (
                <TR key={u.unitId} i={i} style={style}>
                  <TD mono color="#6c3bff" bold>{u.unitId}</TD>
                  <TD mono color="#8b5cf6">{u.batchId}</TD>
                  <TD><UnitChip status={u.status} /></TD>
                  <TD>{whName(u.warehouseId)}</TD>
                  <TD>{fmtDt(u.confirmedAt)}</TD>
                </TR>
              )}
            />
          </Modal>
        );
      })()}

      {(modal === "add" || modal === "edit") && (
        <Modal title={modal === "add" ? "Add Product" : "Edit Product"} onClose={() => setModal(null)}>
          <Field label="Product Name" required error={attemptedSave && !form.name?.trim() ? "This field is required" : ""}><Inp invalid={attemptedSave && !form.name?.trim()} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
          <Field label="SKU" required error={skuError || (attemptedSave && !form.sku?.trim() ? "This field is required" : "")}><Inp value={form.sku} invalid={!!skuError || (attemptedSave && !form.sku?.trim())} onChange={(e) => { setSkuError(""); setForm((f) => ({ ...f, sku: e.target.value })); }} /></Field>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Category"><Sel value={form.categoryId} onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Sel></Field>
            <Field label="Supplier"><Sel value={form.supplierId} onChange={(e) => setForm((f) => ({ ...f, supplierId: e.target.value }))}>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Sel></Field>
          </div>
          <Field label="Cost Price" error={costAttemptedNegative ? "Negative values are not allowed." : ""}><Inp type="number" min="0" step="any" value={form.cost} invalid={costAttemptedNegative} onChange={handleCostChange} /></Field>
          <Field label="Expiry Tracking">
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
              <input 
                type="checkbox" 
                id="trackExpiry" 
                checked={!!form.trackExpiry} 
                onChange={(e) => setForm(f => ({ ...f, trackExpiry: e.target.checked }))} 
                style={{ width: 18, height: 18, cursor: "pointer" }}
              />
              <label htmlFor="trackExpiry" style={{ fontSize: 13, cursor: "pointer", fontWeight: 700 }}>Track Expiry Date for this product</label>
            </div>
          </Field>
          <div className="flex gap-3 justify-end items-center mt-6">
            <Btn variant="ghost" onClick={() => setModal(null)}>Cancel</Btn>
            <Btn onClick={save} disabled={isLoading || !form.name?.trim() || !form.sku?.trim()}>{isLoading ? <><Loader2 size={14} /> Saving...</> : <><Check size={14} /> Save</>}</Btn>
          </div>
        </Modal>
      )}

      {dId && (
        <Modal title="Delete Product?" onClose={() => setDId(null)}>
          <p className="text-slate-500 mb-6 mt-0 font-medium leading-relaxed">This will remove the product. Unit records remain in the tracker.</p>
          <div className="flex gap-3 justify-end items-center mt-6">
            <Btn variant="ghost" onClick={() => setDId(null)}>Cancel</Btn>
            <Btn variant="danger" onClick={() => del(dId)}><Trash2 size={14} /> Delete</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

function AddStockPage({ state, dispatch, goTo, notify }) {
  const { products } = state;
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ productId: "", qty: 1, supplier: "", note: "", expiryDate: "" });
  const [genBatch, setGenBatch] = useState(null);
  const [printSel, setPrintSel] = useState([]);
  const [qtyError, setQtyError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const selProd = products.find((p) => p.id === form.productId);
  const canGo = !!form.productId && Number(form.qty) >= 1 && Number(form.qty) <= 500;

  const onQtyChange = (e) => {
    let value = Number(e.target.value);
    if (!Number.isFinite(value)) value = 1;
    if (value <= 0) {
      value = 1;
      setQtyError("Quantity must be at least 1");
    } else {
      setQtyError("");
    }
    if (value > 500) value = 500;
    setForm((f) => ({ ...f, qty: value }));
  };

  const generate = async () => {
    setErrorMsg(null);
    if (!canGo) {
      setErrorMsg("Please select a product and enter quantity between 1 and 500.");
      return;
    }
    if (selProd?.trackExpiry && !form.expiryDate) {
      setErrorMsg("Expiry date is required for this product.");
      return;
    }
    setIsLoading(true);
    try {
      await sleep(300);
      const batchId = "B" + Date.now().toString() + Math.floor(Math.random() * 1000).toString().padStart(3, "0");
      const newUnits = makeUnits(selProd.id, selProd.name, selProd.sku, batchId, Number(form.qty), form.expiryDate);
      const newBatch = { 
        id: batchId, 
        productId: selProd.id, 
        productName: selProd.name, 
        sku: selProd.sku, 
        qty: Number(form.qty), 
        createdAt: new Date().toISOString(), 
        supplier: form.supplier || "—", 
        note: form.note,
        expiryDate: form.expiryDate 
      };
      
      await createBatchWithUnits(newBatch, newUnits);
      
      setGenBatch({ batch: newBatch, units: newUnits });
      setPrintSel(newUnits.map((u) => u.unitId));
      setStep(2);
      notify("success", "Batch created and saved to cloud");
    } catch {
      setErrorMsg("Failed to create batch.");
      notify("error", "Failed to create batch");
    } finally {
      setIsLoading(false);
    }
  };

  if (step === 2 && genBatch) {
    const { batch, units: gu } = genBatch;
    const allSel = printSel.length === gu.length;
    return (
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 22 }}>
          <button onClick={() => { setStep(1); setGenBatch(null); setForm({ productId: "", qty: 1, supplier: "", note: "" }); }} style={{ background: "none", border: "none", cursor: "pointer", color: "#6c3bff", fontSize: 13, fontWeight: 700, display: "flex", alignItems: "center", gap: 4 }}>
            Back
          </button>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 900, color: "#0f172a" }}>Batch {batch.id} Created</h1>
            <p style={{ margin: "2px 0 0", color: "#64748b", fontSize: 13 }}>{gu.length} unique serial barcodes generated — all marked <strong style={{ color: "#f59e0b" }}>PENDING</strong>.</p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, marginBottom: 14, flexWrap: "wrap", alignItems: "center" }}>
          <Btn onClick={() => printBarcodeLabels(gu.filter((u) => printSel.includes(u.unitId)), batch.productName)}><Printer size={14} /> Print Selected ({printSel.length})</Btn>
          <Btn variant="ghost" onClick={() => setPrintSel(allSel ? [] : gu.map((u) => u.unitId))}>{allSel ? "Deselect All" : "Select All"}</Btn>
          <Btn variant="amber" onClick={() => goTo("scan")}><ScanLine size={14} /> Go to Warehouse Scan</Btn>
        </div>
        <Card>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(190px,1fr))" }}>
            {gu.map((u, i) => {
              const isSel = printSel.includes(u.unitId);
              return (
                <div key={u.unitId} onClick={() => setPrintSel((s) => (isSel ? s.filter((x) => x !== u.unitId) : [...s, u.unitId]))} style={{ padding: "11px 13px", borderBottom: "1px solid #f8fafc", borderRight: "1px solid #f8fafc", cursor: "pointer", background: isSel ? "#6c3bff06" : "#fff", outline: isSel ? "1.5px solid #6c3bff33" : "none", transition: "all 0.1s" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 5 }}>
                    <span style={{ fontSize: 10, fontWeight: 700, color: "#94a3b8" }}>#{i + 1}</span>
                    <div style={{ width: 15, height: 15, borderRadius: 4, border: `2px solid ${isSel ? "#6c3bff" : "#e2e8f0"}`, background: isSel ? "#6c3bff" : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>{isSel && <Check size={9} color="#fff" />}</div>
                  </div>
                  <BarcodeImg code={u.unitId} bW={1.1} h={28} style={{ width: "100%", maxWidth: 170 }} />
                  <div style={{ fontSize: 8, fontFamily: "monospace", color: "#6c3bff", marginTop: 3, fontWeight: 700, wordBreak: "break-all" }}>{u.unitId}</div>
                  <UnitChip status="PENDING" />
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: 22 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 900, color: "#0f172a" }}>Add Stock Batch</h1>
        <p style={{ margin: "4px 0 0", color: "#64748b", fontSize: 13 }}>Creates individual serial barcodes per unit. Units stay <strong>Pending</strong> until scanned at warehouse.</p>
      </div>
      {errorMsg && <div style={{ color: "#ef4444", fontSize: 12, marginBottom: 10 }}>{errorMsg}</div>}
      <div style={{ display: "grid", gridTemplateColumns: "1.1fr 1fr", gap: 18, alignItems: "start" }}>
        <Card style={{ padding: 22 }}>
          <Field label="Product" required>
            <Sel value={form.productId} onChange={(e) => setForm((f) => ({ ...f, productId: e.target.value }))}>
              <option value="">— Select product —</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
            </Sel>
          </Field>
          <Field label="Number of Units" required error={qtyError}>
            <Inp type="number" min="1" max="500" value={form.qty} onChange={onQtyChange} invalid={!!qtyError} />
            <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 4 }}>Will create {form.qty} unique serial barcodes</div>
          </Field>
          <div style={{ display: "grid", gridTemplateColumns: selProd?.trackExpiry ? "1fr 1fr" : "1fr", gap: 14 }}>
            <Field label="Supplier"><Inp value={form.supplier} placeholder="e.g. TechSupply Co." onChange={(e) => setForm((f) => ({ ...f, supplier: e.target.value }))} /></Field>
            {selProd?.trackExpiry && (
              <Field label="Expiry Date" required><Inp type="date" value={form.expiryDate} onChange={(e) => setForm((f) => ({ ...f, expiryDate: e.target.value }))} /></Field>
            )}
          </div>
          <Field label="Notes"><Inp value={form.note} placeholder="e.g. Express shipment" onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} /></Field>
          <Btn onClick={generate} disabled={!canGo || isLoading} full>
            {isLoading ? <><Loader2 size={14} /> Generating...</> : <><ZapIcon size={14} /> Generate {form.qty} Unique Serial Barcodes</>}
          </Btn>
        </Card>
      </div>
    </div>
  );
}

function WarehouseScanPage({ state, dispatch, notify, user }) {
  const { units, warehouses } = state;
  const [wh, setWH] = useState("");
  const [log, setLog] = useState([]);
  const [sessionCount, setSession] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [flashTone, setFlashTone] = useState(null);
  const pending = units.filter((u) => u.status === "PENDING");

  const triggerFlash = useCallback((tone) => {
    setFlashTone(tone);
    window.setTimeout(() => setFlashTone(null), 220);
  }, []);

  const doScan = useCallback(async (raw) => {
    const code = (raw || "").trim().toUpperCase();
    if (!code || isLoading) return;
    const unit = findUnitByScanCode(units, code);
    let result;
    let ok = false;
    if (!unit) {
      result = { ok: false, msg: `Unit "${code}" not found.`, color: "#ef4444" };
      setErrorMsg(result.msg);
      triggerFlash("error");
    } else if (!wh) {
      result = { ok: false, msg: "Please select a warehouse before scanning", color: "#f59e0b" };
      setErrorMsg(result.msg);
      notify("error", result.msg);
      triggerFlash("error");
    } else if (unit.status === "IN_STOCK") {
      setErrorMsg(`Already in stock at ${warehouses.find((x) => x.id === unit.warehouseId)?.name || unit.warehouseId}.`);
      triggerFlash("error");
      return false;
    } else if (unit.status !== "PENDING") {
      result = { ok: false, msg: `Status is "${unit.status}" — cannot confirm.`, color: "#f59e0b" };
      setErrorMsg(result.msg);
      triggerFlash("error");
    } else {
      try {
        setErrorMsg(null);
        setIsLoading(true);
        await sleep(320);
        
        const warehouse = warehouses.find(w => w.id === wh);
        await confirmUnitService(unit.unitId, wh, warehouse?.name || wh, user.displayName || user.email);
        
        result = { ok: true, msg: `Confirmed at ${warehouse?.name || wh}`, color: "#10b981" };
        ok = true;
        setSession((c) => c + 1);
        triggerFlash("success");
        notify("success", "Unit confirmed at warehouse");
      } catch (err) {
        console.error("Scan Err:", err);
        let errorHint = "Failed to confirm unit";
        try {
          const parsed = JSON.parse(err.message);
          if (parsed.error.includes("permission")) errorHint = "Permission Denied: Unauthorized warehouse access.";
        } catch {
          if (err?.message?.includes("user")) errorHint = "Auth Error: Re-login required.";
        }
        result = { ok: false, msg: errorHint, color: "#ef4444" };
        setErrorMsg(result.msg);
        triggerFlash("error");
      } finally {
        setIsLoading(false);
      }
    }
    setLog((l) => [{ unitId: code, ...result, ts: new Date().toISOString() }, ...l.slice(0, 49)]);
    return ok;
  }, [units, wh, warehouses, dispatch, isLoading, notify, triggerFlash, user]);

  const scanner = useBarcodeScanner({ onScan: doScan });

  return (
    <div>
      <div className="flex flex-col mb-6">
        <h1 className="m-0 text-2xl font-black text-slate-900 tracking-tight">Warehouse Scan & Confirm</h1>
        <p className="mt-1 text-slate-500 text-sm font-medium">Scan a unit's barcode to move from pending to in stock.</p>
      </div>
      {errorMsg && <div className="text-rose-500 text-xs font-bold mb-4 bg-rose-50 p-3 rounded-xl border border-rose-100">{errorMsg}</div>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <Card className="p-5">
          <Field label="Destination Warehouse" required>
            <Sel value={wh} onChange={(e) => setWH(e.target.value)}>
              <option value="">— Choose warehouse —</option>
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} — {w.location}</option>)}
            </Sel>
          </Field>
          <Field label="Scan or Type Unit ID">
            <div className={cn("flex flex-wrap sm:flex-nowrap gap-2 p-1.5 rounded-xl transition-colors", flashTone === "success" ? "bg-emerald-100" : flashTone === "error" ? "bg-rose-100" : "bg-transparent")}>
              <Inp
                ref={scanner.inputRef}
                value={scanner.scanInput}
                onChange={(e) => scanner.setScanInput(e.target.value)}
                onBlur={(e) => {
                  if (!e.relatedTarget?.tagName?.match(/INPUT|TEXTAREA|SELECT/)) {
                    scanner.focusInput(150);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") scanner.handleManualSubmit();
                }}
                placeholder="Scan barcode or type Unit ID..."
                className="flex-1 w-full sm:w-auto"
              />
              <Btn onClick={scanner.handleManualSubmit} disabled={!wh || !scanner.scanInput || isLoading} className="shrink-0">{isLoading ? <Loader2 size={16} /> : <Check size={16} />}</Btn>
              <Btn variant="ghost" onClick={scanner.openCameraScanner} disabled={!scanner.cameraSupported || isLoading} title={!scanner.cameraSupported ? "Camera not supported" : "Scan with Camera"} className="shrink-0"><Camera size={16} /><span className="hidden sm:inline ml-1">Camera</span></Btn>
            </div>
            <div className="mt-3 hidden sm:flex items-center gap-3 text-xs text-slate-500 font-medium">
              <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={scanner.beepEnabled} onChange={(e) => scanner.setBeepEnabled(e.target.checked)} className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-600" /> Beep on success</label>
              {!scanner.cameraSupported && <span className="text-rose-500">Camera not supported</span>}
            </div>
          </Field>
          <div className="grid grid-cols-3 gap-2 mt-4">
            {[{ label: "Session", value: sessionCount, color: "text-emerald-500 bg-emerald-50 border-emerald-100" }, { label: "Pending", value: pending.length, color: "text-amber-500 bg-amber-50 border-amber-100" }, { label: "In Stock", value: units.filter((u) => u.status === "IN_STOCK").length, color: "text-indigo-500 bg-indigo-50 border-indigo-100" }].map((s) => (
              <div key={s.label} className={cn("p-2 sm:p-3 rounded-xl border text-center", s.color)}>
                <div className="text-lg sm:text-2xl font-black leading-none">{s.value}</div>
                <div className="text-[9px] font-bold uppercase tracking-wider opacity-70 mt-1">{s.label}</div>
              </div>
            ))}
          </div>
        </Card>
        <Card className="overflow-hidden flex flex-col h-[400px] md:h-auto">
          <div className="px-4 border-b border-slate-50 font-extrabold text-sm text-slate-900 flex items-center gap-2 py-3.5 bg-slate-50/50">
            <History size={16} className="text-violet-500" /> Scan Log
          </div>
          <div style={{ maxHeight: 260, overflowY: "auto" }}>
            {log.length === 0 && <div style={{ padding: "30px 20px", textAlign: "center", color: "#94a3b8", fontSize: 13 }}>Log appears here after scanning...</div>}
            {log.map((l, i) => (
              <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "8px 16px", borderBottom: "1px solid #f8fafc", background: l.ok ? "#10b98106" : "#ef444406" }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 11, fontFamily: "monospace", color: "#0f172a", fontWeight: 700 }}>{l.unitId}</div>
                  <div style={{ fontSize: 11, color: l.color }}>{l.msg}</div>
                </div>
                <div style={{ fontSize: 10, color: "#94a3b8", whiteSpace: "nowrap" }}>{fmtDt(l.ts).split(",")[1]}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {scanner.cameraOpen && (
        <Modal title="Scan with Camera" onClose={scanner.closeCameraScanner}>
          <div style={{ position: "relative", borderRadius: 12, overflow: "hidden", border: "1px solid #e2e8f0", background: "#000" }}>
            <video ref={scanner.videoRef} style={{ width: "100%", maxHeight: 420, display: "block", objectFit: "cover" }} muted playsInline />
            <div style={{ position: "absolute", inset: "20% 18%", border: "2px solid #22c55e", borderRadius: 14, boxShadow: "0 0 0 9999px #00000055" }} />
          </div>
          <div style={{ marginTop: 10, color: "#64748b", fontSize: 12 }}>{scanner.scanningStatus || "Hold steady over barcode"}</div>
          {scanner.isCameraStarting && <div style={{ marginTop: 8, color: "#64748b", fontSize: 12 }}>Starting camera...</div>}
          {scanner.cameraError && <div style={{ marginTop: 8, color: "#ef4444", fontSize: 12 }}>{scanner.cameraError}</div>}
          <div style={{ marginTop: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <Btn variant="ghost" onClick={scanner.toggleTorch} disabled={!scanner.torchSupported}>{scanner.torchOn ? "Torch Off" : "Torch On"}</Btn>
            <Btn variant="ghost" onClick={scanner.closeCameraScanner}>Close</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

function UnitTrackerPage({ state, isAdmin, notify }) {
  const { units, products, warehouses } = state;
  const [search, setSrch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [stFilter, setStF] = useState("ALL");
  const [prodFilter, setPF] = useState("ALL");
  const [page, setPage] = useState(1);
  const rowsPerPage = 25;
  const [selUnit, setSelUnit] = useState(null);
  const [dUnit, setDUnit] = useState(null);
  const [dmgUnit, setDmgUnit] = useState(null);
  const whName = (id) => warehouses.find((w) => w.id === id)?.name || "—";

  const del = async (u) => {
    setDUnit(null);
    try {
      await moveToTrash(UNITS_COL, u.unitId, u);
      await addAuditLog("TRASH_UNIT", `Moved unit ${u.unitId} to trash`);
      notify("success", "Unit moved to trash");
    } catch {
      notify("error", "Failed to trash unit");
    } finally {
      setSelUnit(null);
    }
  };

  const markDamaged = async (u) => {
    setDmgUnit(null);
    try {
      const now = new Date().toISOString();
      const updated = { 
        ...u, 
        status: "DAMAGED", 
        history: [...(u.history || []), { event: "MARKED_DAMAGED", ts: now, note: "Marked as damaged due to expiry" }] 
      };
      await saveData(UNITS_COL, u.unitId, updated);
      await addAuditLog("UNIT_DAMAGED", `Unit ${u.unitId} (${u.productName}) marked as damaged due to expiry`);
      notify("success", "Unit marked as damaged");
    } catch {
      notify("error", "Failed to mark as damaged");
    }
  };
  
  const filtered = useMemo(() => {
    return units.filter((u) => {
      const ms = stFilter === "ALL" || u.status === stFilter;
      const mp = prodFilter === "ALL" || u.productId === prodFilter;
      const mq = !debouncedSearch || u.unitId.toLowerCase().includes(debouncedSearch.toLowerCase()) || u.productName.toLowerCase().includes(debouncedSearch.toLowerCase()) || u.batchId.toLowerCase().includes(debouncedSearch.toLowerCase());
      return ms && mp && mq;
    });
  }, [units, stFilter, prodFilter, debouncedSearch]);

  const pagedRows = useMemo(() => filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage), [filtered, page]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, stFilter, prodFilter]);

  return (
    <div>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight mb-1">Unit Tracker</h1>
          <p className="text-sm text-slate-500 font-medium">Track and manage individual lifecycle for each unit.</p>
        </div>
      </div>
      <Card className="p-4 mb-4">
        <div className="flex flex-col sm:flex-row gap-3 items-center">
          <Inp value={search} onChange={(e) => setSrch(e.target.value)} placeholder="Search by Unit ID, product or batch..." className="w-full sm:flex-1" />
          <div className="flex gap-3 w-full sm:w-auto">
            <Sel value={stFilter} onChange={(e) => setStF(e.target.value)} className="w-full sm:w-auto">
              <option value="ALL">All Status</option>
              <option value="PENDING">Pending</option>
              <option value="IN_STOCK">In Stock</option>
              <option value="SOLD">Sold</option>
              <option value="RETURN_PENDING">Return Pending</option>
              <option value="DAMAGED">Damaged</option>
            </Sel>
            <Sel value={prodFilter} onChange={(e) => setPF(e.target.value)} className="w-full sm:w-auto">
              <option value="ALL">All Products</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Sel>
          </div>
          <span className="sm:ml-auto text-xs font-bold text-slate-400 uppercase tracking-widest whitespace-nowrap mt-2 sm:mt-0">{filtered.length} units</span>
        </div>
      </Card>
      <Card className="overflow-hidden">
        <Tbl
          cols={["Unit ID", "Product", "Batch", "Expiry", "Status", "Warehouse", "Created", "Confirmed", ""]}
          rows={pagedRows}
          renderRow={(u, i, style) => {
            const isExpired = u.expiryDate && new Date(u.expiryDate) < new Date();
            const expSoon = u.expiryDate && !isExpired && new Date(u.expiryDate) < new Date(Date.now() + 30 * 864e5);
            return (
              <TR key={u.unitId} i={i} style={style}>
                <TD mono color="#6c3bff" bold>{u.unitId}</TD>
                <TD bold>{u.productName}</TD>
                <TD mono color="#8b5cf6">{u.batchId}</TD>
                <TD>
                  {u.expiryDate ? (
                    <div style={{ color: isExpired ? "#ef4444" : expSoon ? "#f59e0b" : "inherit", fontWeight: (isExpired || expSoon) ? 800 : 400, fontSize: 12 }}>
                      {u.expiryDate}
                      {isExpired && <div style={{ fontSize: 9 }}>EXPIRED</div>}
                    </div>
                  ) : "—"}
                </TD>
                <TD><UnitChip status={u.status} /></TD>
                <TD>{whName(u.warehouseId)}</TD>
                <TD fontSize={11}>{fmtD(u.createdAt)}</TD>
                <TD fontSize={11}>{fmtD(u.confirmedAt)}</TD>
                <TD>
                  <div style={{ display: "flex", gap: 6 }}>
                    <Btn small variant="ghost" title="View Details" onClick={() => setSelUnit(u)}><Eye size={12} /></Btn>
                    <Btn small variant="ghost" title="Print Label" onClick={() => printBarcodeLabels([u], u.productName)}><Printer size={12} /></Btn>
                    {isExpired && u.status === "IN_STOCK" && (
                      <Btn small variant="ghost" style={{ color: "#ef4444" }} title="Mark as Damaged" onClick={() => setDmgUnit(u)}><AlertCircle size={12} /></Btn>
                    )}
                    {isAdmin && <Btn small variant="danger" title="Delete" onClick={() => setDUnit(u)}><Trash2 size={12} /></Btn>}
                  </div>
                </TD>
              </TR>
            );
          }}
        />
        <Pagination total={filtered.length} page={page} onPageChange={setPage} rowsPerPage={rowsPerPage} />
      </Card>

      {dUnit && (
        <Modal title="Delete Unit?" onClose={() => setDUnit(null)}>
          <p className="text-slate-500 mb-6 mt-0 font-medium leading-relaxed">Are you sure you want to delete unit <strong>{dUnit.unitId}</strong>? This will move it to the recycle bin.</p>
          <div className="flex gap-3 justify-end items-center mt-6">
            <Btn variant="ghost" onClick={() => setDUnit(null)}>Cancel</Btn>
            <Btn variant="danger" onClick={() => del(dUnit)}><Trash2 size={13} /> Delete</Btn>
          </div>
        </Modal>
      )}

      {dmgUnit && (
        <Modal title="Mark as Damaged?" onClose={() => setDmgUnit(null)}>
          <p className="text-slate-500 mb-6 mt-0 font-medium leading-relaxed">Mark unit <strong>{dmgUnit.unitId}</strong> as DAMAGED? It will be removed from active stock.</p>
          <div className="flex gap-3 justify-end items-center mt-6">
            <Btn variant="ghost" onClick={() => setDmgUnit(null)}>Cancel</Btn>
            <Btn variant="danger" onClick={() => markDamaged(dmgUnit)}><AlertCircle size={13} /> Mark Damaged</Btn>
          </div>
        </Modal>
      )}

      {selUnit && (
        <Modal title={`Unit ${selUnit.unitId}`} onClose={() => setSelUnit(null)}>
          <div style={{ marginBottom: 10, fontSize: 13, color: "#475569" }}>
            <div><strong>Product:</strong> {selUnit.productName}</div>
            <div><strong>Batch:</strong> {selUnit.batchId}</div>
            <div><strong>Status:</strong> {selUnit.status}</div>
            <div><strong>Warehouse:</strong> {whName(selUnit.warehouseId)}</div>
          </div>
          <BarcodeImg code={selUnit.unitId} bW={1.4} h={40} style={{ maxWidth: 260 }} />
          <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end" }}>
            <Btn onClick={() => printBarcodeLabels([selUnit], selUnit.productName)}><Printer size={13} /> Print Label</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

function BatchesPage({ state, dispatch, notify, isAdmin }) {
  const { batches, units, warehouses } = state;
  const [selBatch, setSelBatch] = useState(null);
  const [menuBatchId, setMenuBatchId] = useState(null);
  const [editBatch, setEditBatch] = useState(null);
  const [deleteBatch, setDeleteBatch] = useState(null);
  const sorted = [...batches].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const whName = (id) => warehouses.find((w) => w.id === id)?.name || "—";

  const batchStats = useMemo(() => {
    const stats = {};
    for (const u of units) {
      if (!u.batchId) continue;
      if (!stats[u.batchId]) stats[u.batchId] = { confirm: 0, pend: 0, units: [] };
      stats[u.batchId].units.push(u);
      if (u.status === "IN_STOCK") stats[u.batchId].confirm++;
      if (u.status === "PENDING") stats[u.batchId].pend++;
    }
    return stats;
  }, [units]);

  const saveBatchMeta = async () => {
    if (!editBatch) return;
    try {
      await saveData(BATCHES_COL, editBatch.id, {
        ...editBatch,
        supplier: editBatch.supplier || "—",
        note: editBatch.note || "",
      });
      await addAuditLog("UPDATE_BATCH", `Updated batch metadata for ${editBatch.id}`);
      notify("success", "Batch updated");
    } catch {
      notify("error", "Failed to update batch");
    } finally {
      setEditBatch(null);
    }
  };

  const confirmDeleteBatch = async () => {
    if (!deleteBatch) return;
    try {
      await moveToTrash(BATCHES_COL, deleteBatch.id, deleteBatch);
      await addAuditLog("TRASH_BATCH", `Moved batch ${deleteBatch.id} to trash`);
      notify("success", "Batch moved to trash");
    } catch {
      notify("error", "Failed to trash batch");
    } finally {
      setDeleteBatch(null);
      if (selBatch?.id === deleteBatch.id) setSelBatch(null);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 900, color: "#0f172a" }}>Batch Manager</h1>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(310px,1fr))", gap: 14 }}>
        {sorted.map((b) => {
          const stats = batchStats[b.id] || { confirm: 0, pend: 0, units: [] };
          const conf = stats.confirm;
          const pend = stats.pend;
          const pct = b.qty > 0 ? Math.round((conf / b.qty) * 100) : 0;
          const done = pend === 0 && conf > 0;
          return (
            <Card key={b.id} style={{ padding: 18, border: done ? "1.5px solid #10b98144" : "1px solid #f1f5f9", position: "relative" }}>
              <div style={{ position: "absolute", top: 10, right: 10 }}>
                <button onClick={() => setMenuBatchId((m) => (m === b.id ? null : b.id))} style={{ background: "transparent", border: "1px solid #e2e8f0", borderRadius: 8, cursor: "pointer", padding: 6 }}>
                  <MoreHorizontal size={14} />
                </button>
                {menuBatchId === b.id && (
                  <div style={{ position: "absolute", right: 0, top: 34, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, boxShadow: "0 8px 20px #0000001f", overflow: "hidden", zIndex: 5 }}>
                    <button onClick={() => { setEditBatch({ ...b }); setMenuBatchId(null); }} style={{ display: "block", width: "100%", background: "#fff", border: "none", padding: "9px 12px", textAlign: "left", cursor: "pointer", fontSize: 12 }}>Edit Batch</button>
                    {isAdmin && <button onClick={() => { setDeleteBatch(b); setMenuBatchId(null); }} style={{ display: "block", width: "100%", background: "#fff", border: "none", padding: "9px 12px", textAlign: "left", cursor: "pointer", color: "#ef4444", fontSize: 12 }}>Delete Batch</button>}
                  </div>
                )}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                <div>
                  <div style={{ fontFamily: "monospace", color: "#6c3bff", fontWeight: 900, fontSize: 13 }}>{b.id}</div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a", marginTop: 2 }}>{b.productName}</div>
                  <div style={{ fontSize: 11, fontFamily: "monospace", color: "#8b5cf6" }}>{b.sku}</div>
                </div>
                {done ? <span style={{ background: "#d1fae5", color: "#059669", fontSize: 11, fontWeight: 800, padding: "3px 9px", borderRadius: 20 }}>Done</span> : <span style={{ background: "#fef3c7", color: "#d97706", fontSize: 11, fontWeight: 800, padding: "3px 9px", borderRadius: 20 }}>{pend} left</span>}
              </div>
              <div style={{ marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, marginBottom: 3 }}><span style={{ color: "#64748b" }}>Confirmation progress</span><span style={{ fontWeight: 700, color: pct === 100 ? "#10b981" : "#f59e0b" }}>{pct}%</span></div>
                <div style={{ height: 7, background: "#f1f5f9", borderRadius: 99, overflow: "hidden" }}><div style={{ height: 7, width: `${pct}%`, background: "linear-gradient(90deg,#10b981,#34d399)", transition: "width 0.5s" }} /></div>
              </div>
              <div style={{ fontSize: 11, color: "#64748b", borderTop: "1px solid #f8fafc", paddingTop: 9, marginBottom: 10 }}>
                <div>Supplier: <strong>{b.supplier}</strong></div>
                <div>Created: {fmtDt(b.createdAt)}</div>
                {b.note && <div>Note: {b.note}</div>}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <Btn small variant="ghost" onClick={() => setSelBatch(b)}><Eye size={12} /> View</Btn>
                <Btn small variant="ghost" onClick={() => printBarcodeLabels(bUnits, b.productName)}><Printer size={12} /> Print All</Btn>
              </div>
            </Card>
          );
        })}
      </div>

      {selBatch && (() => {
        const bUnits = units.filter((u) => u.batchId === selBatch.id);
        return (
          <Modal title={`Batch ${selBatch.id} — ${selBatch.productName}`} onClose={() => setSelBatch(null)} wide>
            <Tbl
              cols={["#", "Unit ID", "Status", "Warehouse", "Confirmed", "By", "Print"]}
              rows={bUnits}
              renderRow={(u, i, style) => (
                <TR key={u.unitId} i={i} style={style}>
                  <TD>{i + 1}</TD>
                  <TD mono color="#6c3bff" bold>{u.unitId}</TD>
                  <TD><UnitChip status={u.status} /></TD>
                  <TD>{whName(u.warehouseId)}</TD>
                  <TD>{fmtDt(u.confirmedAt)}</TD>
                  <TD>{u.confirmedBy || "—"}</TD>
                  <TD><Btn small variant="ghost" onClick={() => printBarcodeLabels([u], selBatch.productName)}><Printer size={12} /> Print Label</Btn></TD>
                </TR>
              )}
            />
          </Modal>
        );
      })()}

      {editBatch && (
        <Modal title={`Edit Batch ${editBatch.id}`} onClose={() => setEditBatch(null)}>
          <Field label="Supplier" required>
            <Inp value={editBatch.supplier || ""} onChange={(e) => setEditBatch((b) => ({ ...b, supplier: e.target.value }))} />
          </Field>
          <Field label="Note">
            <Inp value={editBatch.note || ""} onChange={(e) => setEditBatch((b) => ({ ...b, note: e.target.value }))} />
          </Field>
          <div className="flex gap-3 justify-end items-center mt-6">
            <Btn variant="ghost" onClick={() => setEditBatch(null)}>Cancel</Btn>
            <Btn onClick={saveBatchMeta}><Check size={12} /> Save Batch</Btn>
          </div>
        </Modal>
      )}

      {deleteBatch && (
        <Modal title="Delete Batch?" onClose={() => setDeleteBatch(null)}>
          <p style={{ color: "#475569", marginTop: 0 }}>Are you sure? This will delete the batch and all its units.</p>
          <div className="flex gap-3 justify-end items-center mt-6">
            <Btn variant="ghost" onClick={() => setDeleteBatch(null)}>Cancel</Btn>
            <Btn variant="danger" onClick={confirmDeleteBatch}><Trash2 size={12} /> Delete</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

function CategoriesPage({ state, dispatch, isAdmin, notify }) {
  const { categories, products } = state;
  const [modal, setModal] = useState(false);
  const [dItem, setDItem] = useState(null);
  const [form, setForm] = useState({ name: "", description: "", color: "#6c3bff" });
  const [eId, setEId] = useState(null);
  const [attempted, setAttempted] = useState(false);
  
  const open = (c) => {
    if (c) {
      setForm({ ...c });
      setEId(c.id);
    } else {
      setForm({ name: "", description: "", color: "#6c3bff" });
      setEId(null);
    }
    setAttempted(false);
    setModal(true);
  };
  
  const del = async () => {
    if (!dItem) return;
    try {
      await moveToTrash(CATEGORIES_COL, dItem.id, dItem);
      await addAuditLog("TRASH_CATEGORY", `Moved category ${dItem.name} to trash`);
      notify("success", "Category moved to trash");
    } catch (error) {
      notify("error", "Failed to trash category");
    } finally {
      setDItem(null);
    }
  };

  const nameInvalid = !form.name?.trim();
  const save = async () => {
    setAttempted(true);
    if (nameInvalid) return;
    const id = eId || "C" + Date.now();
    const payload = { ...form, id };
    const currentEId = eId;
    const currentName = form.name;

    // Reset immediately as requested
    setModal(false);
    setForm({ name: "", description: "", color: "#6c3bff" });
    setEId(null);
    setAttempted(false);

    try {
      await saveData(CATEGORIES_COL, id, payload);
      await addAuditLog(currentEId ? "UPDATE_CATEGORY" : "ADD_CATEGORY", `${currentEId ? "Updated" : "Added"} category ${currentName}`);
      notify("success", `Category ${currentEId ? "updated" : "added"}`);
    } catch (e) {
      notify("error", "Failed to save category");
    }
  };
  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center", marginBottom: 22 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 900, color: "#0f172a" }}>Categories</h1>
        {isAdmin && <Btn onClick={() => open(null)}><Plus size={14} /> Add Category</Btn>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(250px,1fr))", gap: 14 }}>
        {categories.map((c) => {
          const cnt = products.filter((p) => p.categoryId === c.id).length;
          return (
            <div key={c.id} style={{ background: "#fff", borderRadius: 16, padding: 20, border: `1.5px solid ${c.color}33`, boxShadow: "0 1px 8px #0000000a" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ width: 42, height: 42, borderRadius: 12, background: c.color + "22", display: "flex", alignItems: "center", justifyContent: "center" }}><Tag size={20} color={c.color} /></div>
                  <div style={{ display: "flex", gap: 6 }}>
                  {isAdmin && <Btn small variant="ghost" onClick={() => open(c)}><Pencil size={12} /></Btn>}
                  {isAdmin && <Btn small variant="danger" onClick={() => setDItem(c)}><Trash2 size={12} /></Btn>}
                </div>
                </div>
              <div style={{ marginTop: 12, fontSize: 16, fontWeight: 800, color: "#0f172a" }}>{c.name}</div>
              <div style={{ fontSize: 13, color: "#64748b", marginTop: 2 }}>{c.description}</div>
              <div style={{ marginTop: 10, fontSize: 12, color: c.color, fontWeight: 700 }}>{cnt} product{cnt !== 1 ? "s" : ""}</div>
            </div>
          );
        })}
      </div>

      {modal && (
        <Modal title={eId ? "Edit Category" : "Add Category"} onClose={() => setModal(false)}>
          <Field label="Name" required error={attempted && nameInvalid ? "This field is required" : ""}><Inp value={form.name} invalid={attempted && nameInvalid} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
          <Field label="Description"><Inp value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></Field>
          <Field label="Color"><div style={{ display: "flex", gap: 10, alignItems: "center" }}><input type="color" value={form.color} onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))} style={{ width: 42, height: 42, borderRadius: 8, border: "1.5px solid #e2e8f0", cursor: "pointer" }} /><Inp value={form.color} onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))} style={{ flex: 1 }} /></div></Field>
          <div className="flex gap-3 justify-end items-center mt-6"><Btn variant="ghost" onClick={() => setModal(false)}>Cancel</Btn><Btn onClick={save} disabled={nameInvalid}><Check size={13} /> Save</Btn></div>
        </Modal>
      )}

      {dItem && (
        <Modal title="Delete Category?" onClose={() => setDItem(null)}>
          <p className="text-slate-500 mb-6 mt-0 font-medium leading-relaxed">Are you sure you want to delete category <strong>{dItem.name}</strong>? This might affect products linked to it.</p>
          <div className="flex gap-3 justify-end items-center mt-6">
            <Btn variant="ghost" onClick={() => setDItem(null)}>Cancel</Btn>
            <Btn variant="danger" onClick={del}><Trash2 size={13} /> Delete</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

function WarehousesPage({ state, dispatch, isAdmin, notify }) {
  const { warehouses, units } = state;
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({});
  const [eId, setEId] = useState(null);
  const [dItem, setDItem] = useState(null);
  const [attempted, setAttempted] = useState(false);

  const open = (w) => {
    if (w) {
      setForm({ ...w });
      setEId(w.id);
    } else {
      setForm({ name: "", location: "", capacity: 1000, used: 0 });
      setEId(null);
    }
    setAttempted(false);
    setModal(true);
  };

  const del = async (w) => {
    setDItem(null);
    try {
      await moveToTrash(WAREHOUSES_COL, w.id, w);
      await addAuditLog("TRASH_WAREHOUSE", `Moved warehouse ${w.name} to trash`);
      notify("success", "Warehouse moved to trash");
    } catch (error) {
      notify("error", "Failed to trash warehouse");
    }
  };

  const req = {
    name: !form.name?.trim(),
    location: !form.location?.trim(),
    capacity: form.capacity === "" || form.capacity === null || Number.isNaN(Number(form.capacity)),
  };
  const invalid = req.name || req.location || req.capacity;
  const save = async () => {
    setAttempted(true);
    if (invalid) return;
    const id = eId || "W" + Date.now();
    const payload = { ...form, id };
    const currentEId = eId;
    const currentName = form.name;

    // Reset immediately as requested
    setModal(false);
    setForm({ name: "", location: "", capacity: 1000, used: 0 });
    setEId(null);
    setAttempted(false);

    try {
      await saveData(WAREHOUSES_COL, id, payload);
      await addAuditLog(currentEId ? "UPDATE_WAREHOUSE" : "ADD_WAREHOUSE", `${currentEId ? "Updated" : "Added"} warehouse ${currentName}`);
      notify("success", `Warehouse ${currentEId ? "updated" : "added"}`);
    } catch (e) {
      notify("error", "Failed to save warehouse");
    }
  };
  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center", marginBottom: 22 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 900, color: "#0f172a" }}>Warehouses</h1>
        {isAdmin && <Btn onClick={() => open(null)}><Plus size={14} /> Add Warehouse</Btn>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(300px,1fr))", gap: 14 }}>
        {warehouses.map((w) => {
          const cnt = units.filter((u) => u.warehouseId === w.id && u.status === "IN_STOCK").length;
          const pct = Math.round((w.used / w.capacity) * 100);
          return (
            <div key={w.id} style={{ background: "#fff", borderRadius: 16, padding: 20, border: "1px solid #f1f5f9", boxShadow: "0 1px 8px #0000000a" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <div style={{ width: 42, height: 42, borderRadius: 12, background: "#0ea5e910", display: "flex", alignItems: "center", justifyContent: "center" }}><Warehouse size={20} color="#0ea5e9" /></div>
                  <div style={{ display: "flex", gap: 6 }}>
                  {isAdmin && <Btn small variant="ghost" onClick={() => open(w)}><Pencil size={12} /></Btn>}
                  {isAdmin && <Btn small variant="danger" onClick={() => setDItem(w)}><Trash2 size={12} /></Btn>}
                </div>
                </div>
              <div style={{ marginTop: 12, fontSize: 16, fontWeight: 800, color: "#0f172a" }}>{w.name}</div>
              <div style={{ fontSize: 13, color: "#64748b" }}>{w.location}</div>
              <div style={{ marginTop: 6, fontSize: 12, color: "#10b981" }}>{cnt} confirmed units</div>
            </div>
          );
        })}
      </div>
      {modal && (
        <Modal title={eId ? "Edit Warehouse" : "Add Warehouse"} onClose={() => setModal(false)}>
          <Field label="Name" required error={attempted && req.name ? "This field is required" : ""}><Inp value={form.name} invalid={attempted && req.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
          <Field label="Location" required error={attempted && req.location ? "This field is required" : ""}><Inp value={form.location} invalid={attempted && req.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} /></Field>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Capacity" required error={attempted && req.capacity ? "This field is required" : ""}><Inp type="number" value={form.capacity} invalid={attempted && req.capacity} onChange={(e) => setForm((f) => ({ ...f, capacity: Number(e.target.value) }))} /></Field>
            <Field label="Used"><Inp type="number" value={form.used} onChange={(e) => setForm((f) => ({ ...f, used: Number(e.target.value) }))} /></Field>
          </div>
          <div className="flex gap-3 justify-end items-center mt-6"><Btn variant="ghost" onClick={() => setModal(false)}>Cancel</Btn><Btn onClick={save} disabled={invalid}><Check size={13} /> Save</Btn></div>
        </Modal>
      )}
      {dItem && (
        <Modal title="Delete Warehouse?" onClose={() => setDItem(null)}>
          <p className="text-slate-500 mb-6 mt-0 font-medium leading-relaxed">Are you sure you want to delete warehouse <strong>{dItem.name}</strong>? This will move it to the recycle bin.</p>
          <div className="flex gap-3 justify-end items-center mt-6">
            <Btn variant="ghost" onClick={() => setDItem(null)}>Cancel</Btn>
            <Btn variant="danger" onClick={() => del(dItem)}><Trash2 size={13} /> Delete</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

function SuppliersPage({ state, dispatch, isAdmin, notify }) {
  const { suppliers, categories } = state;
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({});
  const [eId, setEId] = useState(null);
  const [dItem, setDItem] = useState(null);
  const [attempted, setAttempted] = useState(false);
  const open = (s) => {
    if (s) {
      setForm({ ...s });
      setEId(s.id);
    } else {
      setForm({ name: "", email: "", phone: "", category: categories[0]?.name || "", status: "Active" });
      setEId(null);
    }
    setAttempted(false);
    setModal(true);
  };

  const del = async (s) => {
    setDItem(null);
    try {
      await moveToTrash(SUPPLIERS_COL, s.id, s);
      await addAuditLog("TRASH_SUPPLIER", `Moved supplier ${s.name} to trash`);
      notify("success", "Supplier moved to trash");
    } catch (error) {
      notify("error", "Failed to trash supplier");
    }
  };

  const req = {
    name: !form.name?.trim(),
    email: !form.email?.trim(),
    phone: !form.phone?.trim(),
    category: !form.category?.trim(),
    status: !form.status?.trim(),
  };
  const invalid = Object.values(req).some(Boolean);
  const save = async () => {
    setAttempted(true);
    if (invalid) return;
    const id = eId || "S" + Date.now();
    const payload = { ...form, id };
    const currentEId = eId;
    const currentName = form.name;

    // Reset immediately as requested
    setModal(false);
    setForm({ name: "", email: "", phone: "", category: categories[0]?.name || "", status: "Active" });
    setEId(null);
    setAttempted(false);
    
    try {
      await saveData(SUPPLIERS_COL, id, payload);
      await addAuditLog(currentEId ? "UPDATE_SUPPLIER" : "ADD_SUPPLIER", `${currentEId ? "Updated" : "Added"} supplier ${currentName}`);
      notify("success", `Supplier ${currentEId ? "updated" : "added"}`);
    } catch (e) {
      notify("error", "Failed to save supplier");
    }
  };
  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center", marginBottom: 22 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 900, color: "#0f172a" }}>Suppliers</h1>
        {isAdmin && <Btn onClick={() => open(null)}><Plus size={14} /> Add Supplier</Btn>}
      </div>
      <Card className="overflow-hidden">
        <Tbl
          cols={["Supplier", "Email", "Phone", "Category", "Status", "Actions"]}
          rows={suppliers}
          renderRow={(s, i, style) => (
            <TR key={s.id} i={i} style={style}>
              <TD bold>{s.name}</TD>
              <TD>{s.email}</TD>
              <TD>{s.phone}</TD>
              <TD>{s.category}</TD>
              <TD><Badge label={s.status} color={s.status === "Active" ? "#10b981" : "#ef4444"} /></TD>
              <TD>
                <div style={{ display: "flex", gap: 6 }}>
                  {isAdmin ? <Btn small variant="ghost" onClick={() => open(s)}><Pencil size={12} /></Btn> : "—"}
                  {isAdmin && <Btn small variant="danger" onClick={() => setDItem(s)}><Trash2 size={12} /></Btn>}
                </div>
              </TD>
            </TR>
          )}
        />
      </Card>
      {modal && (
        <Modal title={eId ? "Edit Supplier" : "Add Supplier"} onClose={() => setModal(false)}>
          <Field label="Name" required error={attempted && req.name ? "This field is required" : ""}><Inp value={form.name} invalid={attempted && req.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
          <Field label="Email" required error={attempted && req.email ? "This field is required" : ""}><Inp type="email" value={form.email} invalid={attempted && req.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></Field>
          <Field label="Phone" required error={attempted && req.phone ? "This field is required" : ""}><Inp value={form.phone} invalid={attempted && req.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></Field>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Category" required error={attempted && req.category ? "This field is required" : ""}><Sel value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>{categories.map((c) => <option key={c.id}>{c.name}</option>)}</Sel></Field>
            <Field label="Status" required error={attempted && req.status ? "This field is required" : ""}><Sel value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}><option>Active</option><option>Inactive</option></Sel></Field>
          </div>
          <div className="flex gap-3 justify-end items-center mt-6"><Btn variant="ghost" onClick={() => setModal(false)}>Cancel</Btn><Btn onClick={save} disabled={invalid}><Check size={13} /> Save</Btn></div>
        </Modal>
      )}
      {dItem && (
        <Modal title="Delete Supplier?" onClose={() => setDItem(null)}>
          <p className="text-slate-500 mb-6 mt-0 font-medium leading-relaxed">Are you sure you want to delete supplier <strong>{dItem.name}</strong>? This will move it to the recycle bin.</p>
          <div className="flex gap-3 justify-end items-center mt-6">
            <Btn variant="ghost" onClick={() => setDItem(null)}>Cancel</Btn>
            <Btn variant="danger" onClick={() => del(dItem)}><Trash2 size={13} /> Delete</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

function UsersPage({ state, dispatch, isAdmin, isSuperAdmin, notify }) {
  const { users } = state;
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({});
  const [eId, setEId] = useState(null);
  const [dUser, setDUser] = useState(null);
  const [attempted, setAttempted] = useState(false);
  const open = (u) => {
    if (u) {
      setForm({ ...u });
      setEId(u.id);
    } else {
      setForm({ name: "", email: "", role: "Staff", status: "Active", joined: new Date().toISOString().slice(0, 10) });
      setEId(null);
    }
    setAttempted(false);
    setModal(true);
  };

  const del = async (u) => {
    setDUser(null);
    try {
      await moveToTrash(USERS_COL, u.id, u);
      await addAuditLog("TRASH_USER", `Moved user ${u.name} to trash`);
      notify("success", "User moved to trash");
    } catch (error) {
      notify("error", "Failed to trash user");
    }
  };

  const sendPwdReset = async (email) => {
    notify("success", `Password reset mock sent to ${email} (Local DB)`);
  };

  const req = { name: !form.name?.trim(), email: !form.email?.trim(), role: !form.role?.trim(), status: !form.status?.trim() };
  const invalid = Object.values(req).some(Boolean);
  const save = async () => {
    setAttempted(true);
    if (invalid) return;
    
    // Only require password for new users
    if (!eId && !form.password?.trim()) {
      notify("error", "Password is required for new users.");
      return;
    }

    try {
      let id = eId;
      if (!eId) {
        // mock a local uid
        id = form.email.trim();
      }

      // We don't want to store the password in plain text in Firestore
      const { password, ...payloadData } = form;
      const payload = { ...payloadData, id };
      const currentEId = eId;
      const currentName = form.name;

      // Reset immediately as requested
      setModal(false);
      setForm({ name: "", email: "", password: "", role: "Staff", status: "Active", joined: new Date().toISOString().slice(0, 10) });
      setEId(null);
      setAttempted(false);

      await saveData(USERS_COL, id, payload);
      await addAuditLog(currentEId ? "UPDATE_USER" : "ADD_USER", `${currentEId ? "Updated" : "Added"} user ${currentName}`);
      notify("success", `User ${currentEId ? "updated" : "added"}`);
    } catch (e) {
      console.error(e);
      notify("error", e.message || "Failed to save user");
    }
  };
  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center", marginBottom: 22 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 900, color: "#0f172a" }}>Users</h1>
        {isSuperAdmin && <Btn onClick={() => open(null)}><Plus size={14} /> Add User</Btn>}
      </div>
      <Card className="overflow-hidden">
        <Tbl
          cols={["Name", "Email", "Role", "Status", "Joined", "Actions"]}
          rows={users}
          renderRow={(u, i, style) => (
            <TR key={u.id} i={i} style={style}>
              <TD bold>{u.name}</TD>
              <TD>{u.email}</TD>
              <TD><Badge label={u.role} color={ROLE_C[u.role] || "#64748b"} /></TD>
              <TD><Badge label={u.status} color={u.status === "Active" ? "#10b981" : "#ef4444"} /></TD>
              <TD>{u.joined}</TD>
              <TD>
                <div style={{ display: "flex", gap: 6 }}>
                  {isSuperAdmin && <Btn small variant="ghost" onClick={() => sendPwdReset(u.email)} title="Send Password Reset Email"><RefreshCw size={12} /></Btn>}
                  {isSuperAdmin && <Btn small variant="ghost" onClick={() => open(u)} title="Edit User"><Pencil size={12} /></Btn>}
                  {isSuperAdmin && u.id !== auth.currentUser?.uid && (
                    <Btn small variant="danger" onClick={() => setDUser(u)} title="Delete User"><Trash2 size={12} /></Btn>
                  )}
                </div>
              </TD>
            </TR>
          )}
        />
      </Card>
      {modal && (
        <Modal title={eId ? "Edit User" : "Add User"} onClose={() => setModal(false)}>
          <Field label="Full Name" required error={attempted && req.name ? "This field is required" : ""}><Inp value={form.name} invalid={attempted && req.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
          <Field label="Email" required error={attempted && req.email ? "This field is required" : ""}><Inp type="email" value={form.email} invalid={attempted && req.email} disabled={!!eId} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></Field>
          {!eId && (
            <Field label="Password" required error={attempted && !form.password?.trim() ? "Password is required" : ""}><Inp type="password" value={form.password || ""} invalid={attempted && !form.password?.trim()} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} /></Field>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Role" required error={attempted && req.role ? "This field is required" : ""}>
              <Sel value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}>
                <option>Admin</option>
                <option>Manager</option>
                <option>Staff</option>
                {isSuperAdmin && <option>Super Admin</option>}
              </Sel>
            </Field>
            <Field label="Status" required error={attempted && req.status ? "This field is required" : ""}><Sel value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}><option>Active</option><option>Inactive</option></Sel></Field>
          </div>
          <div className="flex gap-3 justify-end items-center mt-6"><Btn variant="ghost" onClick={() => setModal(false)}>Cancel</Btn><Btn onClick={save} disabled={invalid}><Check size={13} /> Save</Btn></div>
        </Modal>
      )}
      {dUser && (
        <Modal title="Delete User?" onClose={() => setDUser(null)}>
          <p className="text-slate-500 mb-6 mt-0 font-medium leading-relaxed">Are you sure you want to delete user <strong>{dUser.name}</strong>? This will move them to the recycle bin.</p>
          <div className="flex gap-3 justify-end items-center mt-6">
            <Btn variant="ghost" onClick={() => setDUser(null)}>Cancel</Btn>
            <Btn variant="danger" onClick={() => del(dUser)}><Trash2 size={13} /> Delete</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

function LabelDesignerPage({ notify }) {
  const [settings, setSettings] = useState(() => readLabelSettings());
  const template = LABEL_TEMPLATES[settings.templateId] || LABEL_TEMPLATES.standard;
  const sample = {
    unitId: "EL-001-B240501-0001",
    productName: "Samsung Galaxy Tab",
    sku: "EL-001",
    batchId: "B240501",
    supplier: "TechSupply Co.",
    price: 450000,
    status: "IN_STOCK",
  };

  const setTemplate = (templateId) => setSettings((prev) => ({ ...prev, templateId }));
  const toggleField = (field) => setSettings((prev) => ({ ...prev, show: { ...prev.show, [field]: !prev.show[field] } }));

  const saveDefault = () => {
    saveLabelSettings(settings);
    notify("success", "Label template saved as default");
  };

  const printSample = () => {
    printBarcodeLabels([sample], sample.productName, settings.templateId, settings);
  };

  const show = settings.show || {};
  const isQrTemplate = template.fields?.includes("qrCode");
  const previewWidth = template.id === "detailed" ? 300 : template.id === "standard" ? 240 : template.id === "qrcode_3x2" ? 300 : 200;
  const previewLabel = (
    <div style={{ border: "1px solid #e2e8f0", borderRadius: 10, padding: 12, background: "#fff", width: previewWidth }}>
      {isQrTemplate
        ? <QRCodeCanvas value={sample.barcode || sample.unitId} size={120} includeMargin level="M" />
        : <BarcodeImg code={sample.barcode || sample.unitId} bW={1.35} h={36} />}
      {show.productName && <div style={{ fontSize: settings.fontSize, fontWeight: 800, marginTop: 4 }}>{sample.productName}</div>}
      {show.sku && <div style={{ fontSize: settings.fontSize - 1, color: "#64748b" }}>SKU: {sample.sku}</div>}
      {show.batchId && <div style={{ fontSize: settings.fontSize - 1, color: "#64748b" }}>Batch: {sample.batchId}</div>}
      {show.supplier && <div style={{ fontSize: settings.fontSize - 1, color: "#64748b" }}>Supplier: {sample.supplier}</div>}
      {show.unitId && <div style={{ fontFamily: "monospace", fontSize: settings.fontSize - 1, color: "#334155", fontWeight: 700 }}>{sample.unitId}</div>}
      {show.status && <UnitChip status={sample.status} />}
    </div>
  );

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 900, color: "#0f172a" }}>Label Designer</h1>
        <p style={{ margin: "3px 0 0", color: "#64748b", fontSize: 13 }}>Choose a barcode label template for unit and batch printing.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5">
          <div className="font-extrabold text-sm mb-4">Template Selection</div>
          <div className="grid grid-cols-2 gap-2 mb-6">
            {Object.values(LABEL_TEMPLATES).map((tpl) => (
              <button
                key={tpl.id}
                onClick={() => setTemplate(tpl.id)}
                className={cn(
                  "border rounded-xl text-left p-3 pt-2 cursor-pointer transition-all",
                  settings.templateId === tpl.id ? "border-indigo-600 bg-indigo-50/50" : "border-slate-100 bg-white hover:border-slate-200"
                )}
              >
                <div className="text-xs font-black text-slate-900 leading-tight">{tpl.name}</div>
                <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1">{tpl.size}</div>
              </button>
            ))}
          </div>

          <div className="font-extrabold text-sm mb-3">Customization</div>
          <Field label="Font Size">
            <input type="range" min="9" max="16" className="w-full accent-indigo-600" value={settings.fontSize} onChange={(e) => setSettings((prev) => ({ ...prev, fontSize: Number(e.target.value) }))} />
            <div className="text-[10px] text-slate-400 font-black mt-2">{settings.fontSize}px</div>
          </Field>
          <div className="grid grid-cols-2 gap-3 mt-2">
            {[
              ["productName", "Product Name"],
              ["sku", "SKU"],
              ["batchId", "Batch ID"],
              ["supplier", "Supplier"],
              ["price", "Price"],
              ["status", "Status"],
            ].map(([key, label]) => (
              <label key={key} className="text-xs font-semibold text-slate-600 flex gap-2 items-center cursor-pointer select-none">
                <input type="checkbox" className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" checked={!!show[key]} onChange={() => toggleField(key)} />
                {label}
              </label>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <div className="font-extrabold text-sm mb-4">Live Preview</div>
          <div className="flex justify-center items-start min-h-[200px]">
            {template.id === "bulk" || template.id === "qrcode_bulk" ? (
              <div className="grid grid-cols-2 gap-4 w-full">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="scale-75 origin-top-left -mb-10">{previewLabel}</div>
                ))}
              </div>
            ) : (
              previewLabel
            )}
          </div>
        </Card>
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
        <Btn onClick={saveDefault}><Check size={14} /> Save as Default</Btn>
        <Btn variant="ghost" onClick={printSample}><Printer size={14} /> Print Sample</Btn>
      </div>
    </div>
  );
}

function SalesPage({ state, dispatch, notify, forcedTab, onForcedTabApplied, isAdmin }) {
  const { products, units, sales = [], customers = [] } = state;
  const [tab, setTab] = useState("new");
  const [customer, setCustomer] = useState({ customerName: "", phone: "", address: "", orderSource: "Walk-in" });
  const [courierInfo, setCourierInfo] = useState({ courier: "Steadfast", trackingNumber: "" });

  const handlePhoneChange = (val) => {
    setCustomer(p => ({ ...p, phone: val }));
    const found = customers.find(c => c.phone === val.trim());
    if (found) {
      setCustomer(p => ({ ...p, customerName: found.name, address: found.address }));
    }
  };
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [cart, setCart] = useState([]);
  const [saleTotalAmount, setSaleTotalAmount] = useState("");
  const [additionalCost, setAdditionalCost] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [saleAttempted, setSaleAttempted] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  const [packagingOrderId, setPackagingOrderId] = useState(null);
  const [packingScanInput, setPackingScanInput] = useState("");

  const [historySearch, setHistorySearch] = useState("");
  const debouncedHistorySearch = useDebounce(historySearch, 300);
  const [historyStatus, setHistoryStatus] = useState("ALL");
  const [historyPage, setHistoryPage] = useState(1);
  const historyRowsPerPage = 25;

  const [dSaleId, setDSaleId] = useState(null);

  const delSale = async (id) => {
    try {
      const sale = sales.find(s => s.id === id);
      await moveToTrash(SALES_COL, id, sale);
      await addAuditLog("TRASH_SALE", `Moved sale ${id} to trash`);
      notify("success", "Sale record moved to trash");
    } catch {
      notify("error", "Failed to trash sale");
    } finally {
      setDSaleId(null);
    }
  };

  const [returnSearch, setReturnSearch] = useState("");
  const debouncedReturnSearch = useDebounce(returnSearch, 300);
  const [returnPage, setReturnPage] = useState(1);
  const returnRowsPerPage = 25;

  const [bulkUnits, setBulkUnits] = useState([]);
  const [selectedReturnWH, setSelectedReturnWH] = useState("");
  const [isReturnProcessing, setIsReturnProcessing] = useState(false);
  const inStockCount = (productId) => units.filter((u) => u.productId === productId && u.status === "IN_STOCK").length;
  const filteredProducts = useMemo(() => {
    return products.filter((p) => p.name.toLowerCase().includes(debouncedSearch.toLowerCase()) || p.sku.toLowerCase().includes(debouncedSearch.toLowerCase()));
  }, [products, debouncedSearch]);
  const selectedProduct = products.find((p) => p.id === selectedProductId);
  const availableUnits = units.filter((u) => u.productId === selectedProductId && u.status === "IN_STOCK");

  const handleAddToCart = (product, qty = 1) => {
    const q = parseInt(qty);
    if (isNaN(q) || q <= 0) return;
    
    setCart((prev) => {
      const existing = prev.find(item => item.productId === product.id);
      if (existing) {
        return prev.map(item => item.productId === product.id ? { ...item, qty: item.qty + q } : item);
      }
      return [...prev, { 
        productId: product.id, 
        productName: product.name, 
        sku: product.sku || "",
        qty: q,
        pricePerUnit: product.price || 0
      }];
    });
    notify("success", `Added ${q} x ${product.name} to cart`);
  };

  const confirmSale = async () => {
    setSaleAttempted(true);
    setErrorMsg("");
    if (!customer.customerName.trim() || !customer.phone.trim() || !customer.address.trim()) {
      setErrorMsg("Customer name, phone and address are required.");
      return;
    }
    if (cart.length === 0) {
      setErrorMsg("Cart must not be empty before confirming sale.");
      return;
    }

    const tAmt = parseFloat(saleTotalAmount) || 0;
    const aCost = parseFloat(additionalCost) || 0;
    const ts = new Date().toISOString();
    const saleId = `SALE-${Date.now().toString().slice(-6)}`;
    
    const sale = {
      id: saleId,
      customerName: customer.customerName.trim(),
      phone: customer.phone.trim(),
      address: customer.address.trim(),
      orderSource: customer.orderSource,
      saleDate: ts,
      status: "Processing", // Order starts as Processing
      totalAmount: tAmt,
      additionalCost: aCost,
      trackingNumber: "",
      courier: "",
      items: cart, // Items with quantities
      unitIds: [], // Empty initially
      history: [{ event: "ORDER_PLACED", ts, note: `Order placed for ${customer.customerName.trim()}` }],
    };

    const hasStockOut = cart.some(item => inStockCount(item.productId) < item.qty);
    if (hasStockOut) {
      notify("info", "Warning: Some items in cart are out of stock. Order will be placed but cannot be fully packed yet.");
    }

    setIsSaving(true);
    
    // Captured values for background tasks
    const currentCustomer = { ...customer };
    const currentCart = [...cart];
    const currentTAmt = tAmt;
    const currentCourier = { ...courierInfo };

    // Reset immediately as requested
    setCart([]);
    setSaleTotalAmount("");
    setAdditionalCost("");
    setSearch("");
    setCustomer({ customerName: "", phone: "", address: "", orderSource: "Walk-in" });
    setCourierInfo({ courier: "Steadfast", trackingNumber: "" });
    setSaleAttempted(false);
    setErrorMsg("");

    try {
      await sleep(350);
      await createSaleService(sale);
      
      const existingCust = customers.find(c => c.phone === currentCustomer.phone.trim());
      const custId = existingCust?.id || `CUST-${Date.now()}`;
      await saveData(CUSTOMERS_COL, custId, {
        id: custId,
        name: currentCustomer.customerName.trim(),
        phone: currentCustomer.phone.trim(),
        address: currentCustomer.address.trim(),
        ordersCount: (existingCust?.ordersCount || 0) + 1,
        totalSpent: (existingCust?.totalSpent || 0) + currentTAmt,
        lastOrderAt: ts,
        createdAt: existingCust?.createdAt || ts
      });

      notify("success", "Order placed successfully. Waiting for packaging.");
    } catch (error) {
      setErrorMsg("Failed to place order.");
      // Re-restoring cart might be complex, so we just log error
      notify("error", "Failed to place order.");
    } finally {
      setIsSaving(false);
    }
  };

  const handlePackagingScan = async (rawCode) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) return;

    if (!packagingOrderId) {
      notify("error", "Select an order for packaging first");
      return;
    }

    const sale = sales.find(s => s.id === packagingOrderId);
    if (!sale) return;

    const unit = findUnitByScanCode(units, code);
    if (!unit) {
      notify("error", "Unit not found");
      return;
    }

    if (unit.status !== "IN_STOCK") {
      notify("error", `Unit is in ${unit.status} state, cannot fulfill`);
      return;
    }

    const needed = sale.items.find(it => it.productId === unit.productId);
    if (!needed) {
      notify("error", "This product is not part of the selected order");
      return;
    }

    const alreadyFulfilled = (sale.unitIds || []).filter(uid => {
      const u = units.find(ux => ux.unitId === uid);
      return u?.productId === unit.productId;
    }).length;

    if (alreadyFulfilled >= needed.qty) {
      notify("error", "Quantity for this product already fulfilled");
      return;
    }

    if ((sale.unitIds || []).includes(unit.unitId)) {
      notify("error", "Unit already added to this order");
      return;
    }

    try {
      await fulfillUnitForSale(sale.id, unit.unitId, sale.unitIds || []);
      setPackingScanInput("");
      notify("success", `Unit ${unit.unitId} linked to order`);
      
      const updatedSale = sales.find(s => s.id === sale.id);
      if (updatedSale) {
        let allDone = true;
        for (const it of updatedSale.items) {
          const fulfilledCount = (updatedSale.unitIds || []).filter(uid => {
            const ux = units.find(uxt => uxt.unitId === uid);
            return ux?.productId === it.productId;
          }).length;
          if (fulfilledCount < it.qty) allDone = false;
        }
        if (allDone) {
          await saveData(SALES_COL, sale.id, {
            status: "Packed",
            history: [...(updatedSale.history || []), { event: "PACKED", ts: new Date().toISOString(), note: "All items linked and packed" }]
          });
          notify("info", "Order fully packed!");
        }
      }
    } catch {
      notify("error", "Failed to fulfill unit");
    }
  };

  const handleDispatchOrder = async () => {
    if (!packagingOrderId) return;
    const sale = sales.find(s => s.id === packagingOrderId);
    if (!sale) return;

    let allDone = true;
    for (const it of sale.items) {
      const fulfilledCount = (sale.unitIds || []).filter(uid => {
        const ux = units.find(uxt => uxt.unitId === uid);
        return ux?.productId === it.productId;
      }).length;
      if (fulfilledCount < it.qty) allDone = false;
    }

    if (!allDone) {
      notify("error", "Order must be fully packed before dispatch.");
      return;
    }

    try {
      await saveData(SALES_COL, sale.id, {
        status: "In Courier",
        courier: courierInfo.courier,
        trackingNumber: courierInfo.trackingNumber,
        history: [...(sale.history || []), { event: "DISPATCHED", ts: new Date().toISOString(), note: `Dispatched via ${courierInfo.courier}. Tracking: ${courierInfo.trackingNumber || 'N/A'}` }]
      });
      notify("success", "Order dispatched successfully");
      setPackagingOrderId(null);
    } catch {
      notify("error", "Failed to dispatch order");
    }
  };

  const scanner = useBarcodeScanner({ 
    onScan: (code) => {
      if (tab === "packaging") {
        handlePackagingScan(code);
      } else {
        const prod = products.find(p => p.sku === code || p.id === code);
        if (prod) {
          handleAddToCart(prod, 1);
        } else {
          notify("error", "Product not found for scan");
        }
      }
    }
  });

  useEffect(() => {
    if (!forcedTab) return;
    setTab(forcedTab);
    onForcedTabApplied?.();
  }, [forcedTab, onForcedTabApplied]);

  useEffect(() => {
    if (tab === "new" || tab === "packaging") scanner.focusInput(100);
  }, [tab, scanner.focusInput]);

  useEffect(() => {
    const s = sales.find(x => x.id === packagingOrderId);
    if (s) {
      setCourierInfo({ courier: s.courier || "Steadfast", trackingNumber: s.trackingNumber || "" });
    }
  }, [packagingOrderId]);

  const updateSaleStatus = async (sale, nextStatus) => {
    if (sale.status === "Cancelled" && nextStatus !== "Cancelled") {
      const canRevert = (sale.unitIds || []).every((id) => units.find((u) => u.unitId === id)?.status === "RETURN_PENDING");
      if (!canRevert) {
        notify("error", "Cannot change cancelled order after return processing has started");
        return;
      }
    }
    
    try {
      const ts = new Date().toISOString();
      const isCancelling = nextStatus === "Cancelled" && sale.status !== "Cancelled";
      const isRevertingCancel = sale.status === "Cancelled" && nextStatus !== "Cancelled";

      // Update individual units
      if (isCancelling || isRevertingCancel) {
        for (const unitId of sale.unitIds) {
          const u = units.find(x => x.unitId === unitId);
          if (!u) continue;
          const nextUnitStatus = isCancelling ? "RETURN_PENDING" : "SOLD";
          await saveData(UNITS_COL, unitId, {
            status: nextUnitStatus,
            history: [...(u.history || []), { 
              event: isCancelling ? "CANCELLED" : "CANCEL_REVERTED", 
              ts, 
              note: isCancelling ? "Order cancelled. Awaiting return." : "Cancellation reverted." 
            }]
          });
        }
      }

      // Update sale
      await saveData(SALES_COL, sale.id, {
        status: nextStatus,
        returnInitiatedAt: isCancelling ? ts : isRevertingCancel ? null : sale.returnInitiatedAt || null,
        returnConfirmedAt: isRevertingCancel ? null : sale.returnConfirmedAt || null,
        history: [...(sale.history || []), { event: "STATUS_CHANGED", ts, note: `Sale status updated to ${nextStatus}` }],
      });

      await addAuditLog("UPDATE_SALE", `Sale ${sale.id} status updated to ${nextStatus}`);

      if (nextStatus === "Cancelled") {
        notify("success", "Sale cancelled and units moved to return pending");
      } else if (sale.status === "Cancelled" && nextStatus !== "Cancelled") {
        notify("success", "Cancellation reverted successfully");
      } else {
        notify("success", `Sale moved to ${nextStatus}`);
      }
    } catch (e) {
      notify("error", "Failed to update sale status");
    }
  };

  const pendingReturns = units
    .filter((u) => u.status === "RETURN_PENDING")
    .map((u) => {
      const sale = sales.find((s) => (s.unitIds || []).includes(u.unitId));
      return {
        ...u,
        saleId: sale?.id || "—",
        customerName: sale?.customerName || "—",
        returnInitiatedAt: sale?.returnInitiatedAt || sale?.saleDate || null,
      };
    });

  const filteredReturns = useMemo(() => {
    return pendingReturns.filter((r) => {
      if (!debouncedReturnSearch.trim()) return true;
      const q = debouncedReturnSearch.toLowerCase();
      return r.unitId.toLowerCase().includes(q) || r.productName.toLowerCase().includes(q) || r.customerName.toLowerCase().includes(q);
    });
  }, [pendingReturns, debouncedReturnSearch]);

  const pagedReturns = useMemo(() => filteredReturns.slice((returnPage - 1) * returnRowsPerPage, returnPage * returnRowsPerPage), [filteredReturns, returnPage]);

  useEffect(() => {
    setReturnPage(1);
  }, [debouncedReturnSearch]);

  const filteredHistory = useMemo(() => {
    return [...sales]
      .sort((a, b) => new Date(b.saleDate) - new Date(a.saleDate))
      .filter((sale) => {
        const statusOk = historyStatus === "ALL" || sale.status === historyStatus;
        const q = debouncedHistorySearch.trim().toLowerCase();
        const searchOk = !q
          || sale.id.toLowerCase().includes(q)
          || sale.customerName.toLowerCase().includes(q)
          || sale.phone.toLowerCase().includes(q)
          || (sale.unitIds || []).some((id) => id.toLowerCase().includes(q));
        return statusOk && searchOk;
      });
  }, [sales, historyStatus, debouncedHistorySearch]);

  const pagedHistory = useMemo(() => filteredHistory.slice((historyPage - 1) * historyRowsPerPage, historyPage * historyRowsPerPage), [filteredHistory, historyPage]);

  useEffect(() => {
    setHistoryPage(1);
  }, [debouncedHistorySearch, historyStatus]);

  const processReturns = async (unitIds, outcome, targetWarehouseId = null, targetWarehouseName = "") => {
    if (unitIds.length === 0) return;
    setIsReturnProcessing(true);
    try {
      const ts = new Date().toISOString();
      const statusOutcome = outcome === "RESTOCK" ? "IN_STOCK" : "DAMAGED";
      const eventOutcome = outcome === "RESTOCK" ? "RESTOCKED" : "DAMAGED_ON_RETURN";
      const noteOutcome = outcome === "RESTOCK" ? (targetWarehouseName ? `Restocked at ${targetWarehouseName}` : "Returned in good condition") : "Unfit for restock";

      for (const unitId of unitIds) {
        const u = units.find(x => x.unitId === unitId);
        if (!u) continue;
        
        const updateData = {
          status: statusOutcome,
          history: [...(u.history || []), { event: eventOutcome, ts, note: noteOutcome }]
        };
        
        if (outcome === "RESTOCK" && targetWarehouseId) {
          updateData.warehouseId = targetWarehouseId;
        }

        await saveData(UNITS_COL, unitId, updateData);
        
        // Find associated sale
        const sale = sales.find(s => s.unitIds.includes(unitId));
        if (sale) {
          const saleUnits = units.filter(x => sale.unitIds.includes(x.unitId));
          const stillPending = saleUnits.some(x => x.unitId !== unitId && x.status === "RETURN_PENDING");
          if (!stillPending) {
            await saveData(SALES_COL, sale.id, {
              returnConfirmedAt: ts,
              history: [...(sale.history || []), { event: "RETURN_PROCESSED", ts, note: `All units processed: ${outcome}` }]
            });
          }
        }
      }
      
      await addAuditLog("PROCESS_RETURN", `Processed return for ${unitIds.length} units as ${outcome}${targetWarehouseName ? ` to ${targetWarehouseName}` : ""}`);
      setBulkUnits((prev) => prev.filter((id) => !unitIds.includes(id)));
      notify("success", outcome === "RESTOCK" ? "Units restocked" : "Units marked damaged");
    } catch (e) {
      notify("error", "Failed to process returns");
    } finally {
      setIsReturnProcessing(false);
    }
  };

  return (
    <div>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
        <h1 className="text-2xl font-black text-slate-900 tracking-tight m-0">POS & Sales</h1>
        <div className="flex gap-2 flex-wrap sm:flex-nowrap overflow-x-auto no-scrollbar pb-1 sm:pb-0">
          <Btn variant={tab === "new" ? "primary" : "ghost"} onClick={() => setTab("new")} className="whitespace-nowrap flex-1 sm:flex-none">New Sale</Btn>
          <Btn variant={tab === "packaging" ? "primary" : "ghost"} onClick={() => setTab("packaging")} className="whitespace-nowrap flex-1 sm:flex-none">Packaging</Btn>
          <Btn variant={tab === "history" ? "primary" : "ghost"} onClick={() => setTab("history")} className="whitespace-nowrap flex-1 sm:flex-none">History</Btn>
          <Btn variant={tab === "returns" ? "primary" : "ghost"} onClick={() => setTab("returns")} className="whitespace-nowrap flex-1 sm:flex-none">Returns</Btn>
        </div>
      </div>

      {tab === "new" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:grid-cols-[1.2fr_1fr] items-start">
          <Card className="p-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field label="Customer Name" required>
                <Inp invalid={saleAttempted && !customer.customerName.trim()} value={customer.customerName} onChange={(e) => setCustomer((c) => ({ ...c, customerName: e.target.value }))} />
                {saleAttempted && !customer.customerName.trim() && <div style={{ color: "#ef4444", fontSize: 11, marginTop: 4 }}>This field is required</div>}
              </Field>
              <Field label="Phone" required>
                <Inp invalid={saleAttempted && !customer.phone.trim()} value={customer.phone} onChange={(e) => handlePhoneChange(e.target.value)} placeholder="01XXX-XXXXXX" />
                {saleAttempted && !customer.phone.trim() && <div style={{ color: "#ef4444", fontSize: 11, marginTop: 4 }}>This field is required</div>}
              </Field>
            </div>
            <Field label="Address" required>
              <Inp invalid={saleAttempted && !customer.address.trim()} value={customer.address} onChange={(e) => setCustomer((c) => ({ ...c, address: e.target.value }))} />
              {saleAttempted && !customer.address.trim() && <div style={{ color: "#ef4444", fontSize: 11, marginTop: 4 }}>This field is required</div>}
            </Field>
            <Field label="Order Source">
              <Sel value={customer.orderSource} onChange={(e) => setCustomer((c) => ({ ...c, orderSource: e.target.value }))}>
                <option>Website</option>
                <option>Phone</option>
                <option>Walk-in</option>
                <option>Other</option>
              </Sel>
            </Field>

            <div style={{ marginTop: 20, borderTop: "1px solid #f1f5f9", paddingTop: 16 }}>
              <Field label="Search Products to Add">
                <div style={{ position: "relative" }}>
                  <Search size={14} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
                  <Inp 
                    ref={tab === "new" ? scanner.inputRef : null}
                    value={search} 
                    onChange={(e) => setSearch(e.target.value)} 
                    placeholder="Type product name or SKU..." 
                    style={{ paddingLeft: 33 }} 
                  />
                </div>
              </Field>
              
              <div style={{ maxHeight: 250, overflowY: "auto", border: "1px solid #e2e8f0", borderRadius: 10, marginBottom: 14 }}>
                {filteredProducts.map((p) => {
                  const count = inStockCount(p.id);
                  return (
                    <div
                      key={p.id}
                      style={{ borderBottom: "1px solid #f1f5f9", background: "#fff", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px" }}
                    >
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{p.name} <span style={{ color: "#6b7280", fontFamily: "monospace" }}>({p.sku})</span></div>
                        <div style={{ fontSize: 11, color: count > 0 ? "#10b981" : "#ef4444", fontWeight: 700 }}>{count} in stock</div>
                      </div>
                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        {count === 0 && <span style={{ fontSize: 10, color: "#f59e0b", fontWeight: 700, display: "flex", alignItems: "center", gap: 3 }}><AlertTriangle size={10} /> Stock Out</span>}
                        <Btn small onClick={() => handleAddToCart(p, 1)} variant={count === 0 ? "secondary" : "primary"}>
                          <Plus size={14} /> Add
                        </Btn>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>

          <Card style={{ padding: 18 }}>
            <div style={{ fontWeight: 800, marginBottom: 10, display: "flex", justifyContent: "space-between" }}>
              <span>Order Summary</span>
              {cart.length > 0 && <Btn small variant="ghost" onClick={() => setCart([])} style={{ color: "#ef4444" }}>Clear</Btn>}
            </div>
            {cart.length === 0 && <div style={{ textAlign: "center", padding: "30px 0", color: "#94a3b8", fontSize: 13 }}>Cart is empty</div>}
            
            {cart.map((item) => (
              <div key={item.productId} style={{ display: "flex", gap: 12, alignItems: "center", borderBottom: "1px solid #f1f5f9", padding: "10px 0" }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#0f172a" }}>{item.productName}</div>
                  <div style={{ fontSize: 10, color: "#64748b" }}>SKU: {item.sku}</div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Btn xsmall variant="secondary" onClick={() => setCart(prev => prev.map(x => x.productId === item.productId ? { ...x, qty: Math.max(1, x.qty - 1) } : x))}>-</Btn>
                  <span style={{ fontSize: 13, fontWeight: 800, width: 24, textAlign: "center" }}>{item.qty}</span>
                  <Btn xsmall variant="secondary" onClick={() => setCart(prev => prev.map(x => x.productId === item.productId ? { ...x, qty: x.qty + 1 } : x))}>+</Btn>
                </div>
                <div style={{ fontWeight: 700, fontSize: 12, width: 70, textAlign: "right" }}>
                  {fmt(item.pricePerUnit * item.qty)}
                </div>
                <Btn small variant="ghost" style={{ color: "#ef4444" }} onClick={() => setCart((prev) => prev.filter((x) => x.productId !== item.productId))}><Trash2 size={12} /></Btn>
              </div>
            ))}
            
            <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="grid md:grid-cols-2 gap-3">
                <Field label="Total Price">
                  <Inp type="number" min="0" value={saleTotalAmount} onChange={(e) => setSaleTotalAmount(e.target.value)} />
                </Field>
                <Field label={`Extra Cost (${getCurrencySymbol()})`}>
                  <Inp type="number" min="0" value={additionalCost} onChange={(e) => setAdditionalCost(e.target.value)} />
                </Field>
              </div>
            </div>

            {errorMsg && <div style={{ marginTop: 12, padding: 10, background: "#fef2f2", color: "#ef4444", fontSize: 12, borderRadius: 8, border: "1px solid #fecaca" }}>{errorMsg}</div>}
            
            <div style={{ marginTop: 20 }}>
              <Btn onClick={confirmSale} disabled={isSaving || cart.length === 0 || !customer.customerName.trim() || !customer.phone.trim() || !customer.address.trim() || !saleTotalAmount} full large>
                {isSaving ? <><Loader2 size={16} className="animate-spin" /> Placing Order...</> : <><ShoppingCart size={16} /> Place Order</>}
              </Btn>
            </div>
          </Card>
        </div>
      )}

      {tab === "packaging" && (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-4">
          <Card className={cn("max-h-[calc(100vh-200px)] overflow-y-auto", packagingOrderId ? "hidden lg:block" : "block")}>
            <div className="px-4 py-3 border-b border-slate-100 font-extrabold text-slate-900 sticky top-0 bg-white z-10">Orders to Pack</div>
            {sales.filter(s => ["Processing", "Pending Delivery", "Packed"].includes(s.status)).map(sale => (
              <div 
                key={sale.id} 
                onClick={() => setPackagingOrderId(sale.id)}
                className={cn("p-4 border-b border-slate-100 cursor-pointer transition-colors", packagingOrderId === sale.id ? "bg-violet-50 border-l-4 border-l-violet-600" : "bg-white border-l-4 border-l-transparent hover:bg-slate-50")}
              >
                <div className="flex justify-between mb-1">
                  <span className="font-extrabold text-violet-600">{sale.id}</span>
                  <span className="text-[10px] text-slate-500 font-medium">{fmtDt(sale.saleDate)}</span>
                </div>
                <div className="text-sm font-bold text-slate-900">{sale.customerName}</div>
                <div className="text-xs text-slate-500 font-medium mt-1">{sale.items?.length || 0} items</div>
              </div>
            ))}
            {sales.filter(s => ["Processing", "Pending Delivery", "Packed"].includes(s.status)).length === 0 && (
              <div className="p-8 text-center text-slate-400 text-sm font-medium">No orders to pack.</div>
            )}
          </Card>

          <div className={cn(packagingOrderId ? "block" : "hidden lg:block")}>
            {packagingOrderId ? (
              <Card className="p-4 md:p-5">
                {(() => {
                  const sale = sales.find(s => s.id === packagingOrderId);
                  if (!sale) return null;
                  return (
                    <>
                      <div className="flex justify-between items-start mb-5 relative">
                        <Btn variant="ghost" small onClick={() => setPackagingOrderId(null)} className="lg:hidden absolute -top-1 -left-2 text-slate-400"><X size={16} /></Btn>
                        <div className="lg:pl-0 pl-8">
                          <div className="text-lg md:text-xl font-black text-slate-900 leading-tight">Packing: {sale.id}</div>
                          <div className="text-xs md:text-sm text-slate-500 font-medium mt-1">{sale.customerName} • {sale.phone}</div>
                        </div>
                        <Badge label={sale.status} color={SALE_STATUS[sale.status] || "#64748b"} className="shrink-0" />
                      </div>

                      <div className="mb-5">
                        <div className="text-xs font-black text-slate-700 mb-3 tracking-wide uppercase">Order Items</div>
                        {sale.items.map(it => {
                          const fulfilledCount = (sale.unitIds || []).filter(uid => {
                            const u = units.find(ux => ux.unitId === uid);
                            return u?.productId === it.productId;
                          }).length;
                          const isDone = fulfilledCount >= it.qty;
                          return (
                            <div key={it.productId} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", background: isDone ? "#f0fdf4" : "#f8fafc", borderRadius: 8, marginBottom: 6, border: "1px solid", borderColor: isDone ? "#bcf0da" : "#e2e8f0" }}>
                              <div>
                                <div style={{ fontSize: 13, fontWeight: 700 }}>{it.productName}</div>
                                <div style={{ fontSize: 11, color: "#64748b" }}>Required: {it.qty}</div>
                              </div>
                              <div style={{ fontSize: 14, fontWeight: 900, color: isDone ? "#059669" : "#6c3bff" }}>
                                {fulfilledCount} / {it.qty} {isDone && <Check size={14} style={{ verticalAlign: "middle" }} />}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="bg-slate-50 p-4 rounded-xl border border-dashed border-slate-300 mb-4">
                        <div className="flex justify-between items-center mb-3">
                          <div className="text-sm font-bold text-slate-700">Scan Unit to Pack</div>
                          <Btn variant="ghost" small onClick={scanner.openCameraScanner} disabled={!scanner.cameraSupported}><Camera size={14} className="mr-1" /> Camera</Btn>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <div className="relative flex-1">
                            <ScanLine size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <Inp 
                              ref={tab === "packaging" ? scanner.inputRef : null}
                              value={packingScanInput} 
                              onChange={(e) => setPackingScanInput(e.target.value)} 
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handlePackagingScan(packingScanInput);
                              }}
                              placeholder="Scan or type barcode..." 
                              className="pl-9 w-full"
                            />
                          </div>
                          <Btn onClick={() => handlePackagingScan(packingScanInput)} disabled={!packingScanInput.trim()} className="w-full sm:w-auto shrink-0">
                            Pack Unit
                          </Btn>
                        </div>
                        <div className="mt-2 text-[10px] text-slate-400 font-medium tracking-wide">Tip: Press Enter after scanning to link the unit.</div>
                      </div>

                      <div style={{ marginTop: 18 }}>
                        <div style={{ fontSize: 12, fontWeight: 800, color: "#334155", marginBottom: 8 }}>Packed Units</div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                          {(sale.unitIds || []).map(uid => (
                            <div key={uid} style={{ background: "#fff", border: "1px solid #e2e8f0", padding: "4px 8px", borderRadius: 6, fontSize: 10, fontFamily: "monospace", display: "flex", alignItems: "center", gap: 4 }}>
                              <Package size={10} color="#6c3bff" /> {uid}
                            </div>
                          ))}
                        </div>
                      </div>

                      {(() => {
                        let allDone = true;
                        for (const it of sale.items) {
                          const fulfilledCount = (sale.unitIds || []).filter(uid => {
                            const u = units.find(ux => ux.unitId === uid);
                            return u?.productId === it.productId;
                          }).length;
                          if (fulfilledCount < it.qty) allDone = false;
                        }

                        return (
                          <div className="mt-8 border-t border-slate-100 pt-6">
                            <div className="text-sm font-bold text-slate-800 mb-4">Courier & Dispatch Details</div>
                            <div className="grid md:grid-cols-2 gap-3 mb-4">
                              <Field label="Courier">
                                <Sel value={courierInfo.courier} onChange={(e) => setCourierInfo(p => ({ ...p, courier: e.target.value }))}>
                                  <option>Steadfast</option>
                                  <option>RedX</option>
                                  <option>Pathao</option>
                                  <option>Paperfly</option>
                                  <option>Self / Other</option>
                                </Sel>
                              </Field>
                              <Field label="Consignment ID">
                                <Inp 
                                  value={courierInfo.trackingNumber} 
                                  onChange={(e) => setCourierInfo(p => ({ ...p, trackingNumber: e.target.value }))} 
                                  placeholder="e.g. SF123456"
                                />
                              </Field>
                            </div>
                            <Btn onClick={handleDispatchOrder} variant="primary" full disabled={!allDone}>
                              {allDone ? "Dispatch Order" : "Pack all items to dispatch"}
                            </Btn>
                          </div>
                        );
                      })()}
                    </>
                  );
                })()}
              </Card>
            ) : (
              <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 14 }}>
                Select an order to start packaging
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "history" && (
        <>
          <Card className="overflow-hidden">
            <div style={{ padding: "12px 16px", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, borderBottom: "1px solid #f1f5f9" }}>
              <div style={{ fontWeight: 800, color: "#0f172a" }}>Order History</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <Btn small variant="ghost" onClick={() => exportSalesCsv(sales)}><Download size={12} /> Export CSV</Btn>
                <Btn small variant="ghost" onClick={() => printSalesReport(sales)}><Printer size={12} /> Export PDF</Btn>
              </div>
            </div>
            <div style={{ padding: "10px 16px", borderBottom: "1px solid #f8fafc", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <Inp value={historySearch} onChange={(e) => setHistorySearch(e.target.value)} placeholder="Search sale ID, customer, phone, unit" style={{ minWidth: 240, flex: 1 }} />
              <Sel value={historyStatus} onChange={(e) => setHistoryStatus(e.target.value)} style={{ width: "auto" }}>
                <option value="ALL">All Status</option>
                <option>Processing</option>
                <option>Packed</option>
                <option>Pending Delivery</option>
                <option>In Courier</option>
                <option>Delivered</option>
                <option>Cancelled</option>
              </Sel>
              <span style={{ marginLeft: "auto", fontSize: 11, color: "#94a3b8" }}>{filteredHistory.length} orders</span>
            </div>
            <Tbl
              cols={["Sale ID", "Customer", "Date", "Items", "Amount", "Tracking", "Status", "Update"]}
              rows={pagedHistory}
              renderRow={(sale, i, style) => (
                <TR key={sale.id} i={i} style={style}>
                  <TD mono bold color="#6c3bff">{sale.id}</TD>
                  <TD>
                    <div style={{ fontWeight: 700 }}>{sale.customerName}</div>
                    <div style={{ fontSize: 11, color: "#94a3b8" }}>{sale.phone}</div>
                  </TD>
                  <TD fontSize={11}>{fmtDt(sale.saleDate)}</TD>
                  <TD>{sale.unitIds.length}</TD>
                  <TD bold>{fmt(sale.totalAmount)}</TD>
                  <TD>
                    {sale.trackingNumber ? (
                      <div style={{ fontSize: 10 }}>
                        <div style={{ fontWeight: 700, color: "#6366f1" }}>{sale.courier}</div>
                        <div style={{ color: "#64748b" }}>{sale.trackingNumber}</div>
                        {sale.courier === "Steadfast" && (
                          <a 
                            href={`https://steadfast.com.bd/t/${sale.trackingNumber}`} 
                            target="_blank" 
                            rel="noreferrer" 
                            style={{ display: "inline-flex", alignItems: "center", gap: 3, color: "#6c3bff", fontWeight: 800, textDecoration: "none", fontSize: 10, marginTop: 2 }}
                          >
                            Track <ExternalLink size={10} />
                          </a>
                        )}
                      </div>
                    ) : (
                      <span style={{ color: "#cbd5e1", fontSize: 10 }}>N/A</span>
                    )}
                  </TD>
                  <TD><Badge label={sale.status} color={SALE_STATUS[sale.status] || "#64748b"} /></TD>
                  <TD>
                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <Sel disabled={sale.status === "Cancelled" && !!sale.returnConfirmedAt} value={sale.status} onChange={(e) => updateSaleStatus(sale, e.target.value)} style={{ width: 140 }}>
                        <option>Processing</option>
                        <option>Packed</option>
                        <option>Pending Delivery</option>
                        <option>In Courier</option>
                        <option>Delivered</option>
                        <option>Cancelled</option>
                      </Sel>
                      {isAdmin && <Btn small variant="danger" onClick={() => setDSaleId(sale.id)}><Trash2 size={12} /></Btn>}
                    </div>
                    {sale.status === "Cancelled" && sale.returnConfirmedAt && <div style={{ fontSize: 10, color: "#ef4444", marginTop: 2 }}>Locked after return processed</div>}
                  </TD>
                </TR>
              )}
            />
            <Pagination total={filteredHistory.length} page={historyPage} onPageChange={setHistoryPage} rowsPerPage={historyRowsPerPage} />
          </Card>

          {dSaleId && (
            <Modal title="Delete Sale?" onClose={() => setDSaleId(null)}>
              <p className="text-slate-500 mb-6 mt-0 font-medium leading-relaxed">Delete sale record {dSaleId}? Unit status will NOT be automatically reverted.</p>
              <div className="flex gap-3 justify-end items-center mt-6">
                <Btn variant="ghost" onClick={() => setDSaleId(null)}>Cancel</Btn>
                <Btn variant="danger" onClick={() => delSale(dSaleId)}>Delete</Btn>
              </div>
            </Modal>
          )}
        </>
      )}

      {tab === "returns" && (
        <Card className="overflow-hidden">
          <div style={{ padding: "12px 16px", borderBottom: "1px solid #f1f5f9", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <Inp value={returnSearch} onChange={(e) => setReturnSearch(e.target.value)} placeholder="Search by customer, unit ID, product" style={{ maxWidth: 260, flex: 1 }} />
            
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700, color: "#475569" }}>
                <Warehouse size={14} />
                <Sel value={selectedReturnWH} onChange={(e) => setSelectedReturnWH(e.target.value)} style={{ width: 180, padding: "6px 10px", fontSize: 12 }}>
                  <option value="">Auto (Prev Wh)</option>
                  {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                </Sel>
              </div>
              <Btn small onClick={() => processReturns(bulkUnits, "RESTOCK", selectedReturnWH, warehouses.find(w => w.id === selectedReturnWH)?.name)} disabled={bulkUnits.length === 0 || isReturnProcessing}><Check size={12} /> Restock Selected</Btn>
              <Btn small variant="secondary" onClick={() => processReturns(bulkUnits, "DAMAGED")} disabled={bulkUnits.length === 0 || isReturnProcessing}><Trash2 size={12} /> Damaged Selected</Btn>
            </div>
            
            <span style={{ marginLeft: "auto", fontSize: 11, color: "#94a3b8" }}>{filteredReturns.length} pending returns</span>
          </div>
          <Tbl
            cols={["", "Unit", "Product", "Customer", "Sale", "Return Initiated", "Action"]}
            rows={pagedReturns}
            renderRow={(u, i, style) => {
              const checked = bulkUnits.includes(u.unitId);
              return (
                <TR key={u.unitId} i={i} style={style}>
                  <TD>
                    <input type="checkbox" checked={checked} onChange={() => setBulkUnits((prev) => (checked ? prev.filter((id) => id !== u.unitId) : [...prev, u.unitId]))} />
                  </TD>
                  <TD mono color="#6c3bff" bold>{u.unitId}</TD>
                  <TD>{u.productName}</TD>
                  <TD>{u.customerName}</TD>
                  <TD mono>{u.saleId}</TD>
                  <TD>{fmtDt(u.returnInitiatedAt)}</TD>
                  <TD>
                    <div style={{ display: "flex", gap: 6 }}>
                      <Btn small onClick={() => processReturns([u.unitId], "RESTOCK", selectedReturnWH, warehouses.find(w => w.id === selectedReturnWH)?.name)} disabled={isReturnProcessing}>Restock</Btn>
                      <Btn small variant="secondary" onClick={() => processReturns([u.unitId], "DAMAGED")} disabled={isReturnProcessing}>Damaged</Btn>
                    </div>
                  </TD>
                </TR>
              );
            }}
          />
          <Pagination total={filteredReturns.length} page={returnPage} onPageChange={setReturnPage} rowsPerPage={returnRowsPerPage} />
        </Card>
      )}

      {scanner.cameraOpen && (
        <Modal title="Scan with Camera" onClose={scanner.closeCameraScanner}>
          <div style={{ position: "relative", borderRadius: 12, overflow: "hidden", border: "1px solid #e2e8f0", background: "#000" }}>
            <video ref={scanner.videoRef} style={{ width: "100%", maxHeight: 420, display: "block", objectFit: "cover" }} muted playsInline />
            <div style={{ position: "absolute", inset: "20% 18%", border: "2px solid #22c55e", borderRadius: 14, boxShadow: "0 0 0 9999px #00000055" }} />
          </div>
          <div style={{ marginTop: 10, color: "#64748b", fontSize: 12 }}>{scanner.scanningStatus || "Hold steady over barcode"}</div>
          {scanner.isCameraStarting && <div style={{ marginTop: 8, color: "#64748b", fontSize: 12 }}>Starting camera...</div>}
          {scanner.cameraError && <div style={{ marginTop: 8, color: "#ef4444", fontSize: 12 }}>{scanner.cameraError}</div>}
          <div style={{ marginTop: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <Btn variant="ghost" onClick={scanner.toggleTorch} disabled={!scanner.torchSupported}>{scanner.torchOn ? "Torch Off" : "Torch On"}</Btn>
            <Btn variant="ghost" onClick={scanner.closeCameraScanner}>Close</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

import { Settings as SettingsIcon } from "lucide-react";

import { AnalyticsPage } from "./components/AnalyticsPage";
import { SettingsPage } from "./components/SettingsPage";

const NAV_SECTIONS = [
  { label: "OVERVIEW", items: [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard }, { id: "analytics", label: "Analytics", icon: Activity }] },
  {
    label: "UNIT TRACKING",
    items: [
      { id: "addstock", label: "Add Stock Batch", icon: Plus, badge: "NEW" },
      { id: "scan", label: "Warehouse Scan", icon: ScanLine, highlight: true },
      { id: "units", label: "Unit Tracker", icon: PackageSearch },
      { id: "batches", label: "Batch Manager", icon: Layers },
    ],
  },
  {
    label: "INVENTORY",
    items: [
      { id: "products", label: "Products", icon: Package },
      { id: "labeldesigner", label: "Label Designer", icon: Printer },
      { id: "categories", label: "Categories", icon: Tag },
      { id: "warehouses", label: "Warehouses", icon: Warehouse },
    ],
  },
  {
    label: "OPERATIONS",
    items: [
      { id: "sales", label: "POS / Sales", icon: ShoppingCart },
      { id: "customers", label: "Customers (CRM)", icon: UserCheck },
      { id: "suppliers", label: "Suppliers", icon: Store },
      { id: "users", label: "Users", icon: Users, adminOnly: true },
      { id: "audit", label: "Audit Logs", icon: History, adminOnly: true },
    ],
  },
  {
    label: "FINANCIALS",
    items: [
      { id: "expenses", label: "Expenses", icon: Receipt },
      { id: "trash", label: "Trash / Recycle Bin", icon: Trash2, adminOnly: true },
    ],
  },
  {
    label: "SYSTEM",
    items: [
      { id: "settings", label: "Settings", icon: SettingsIcon, adminOnly: true },
    ],
  },
];

function Toasts({ toasts }) {
  return (
    <div style={{ position: "fixed", top: 14, right: 14, zIndex: 1200, display: "flex", flexDirection: "column", gap: 8 }}>
      {toasts.map((t) => (
        <div key={t.id} style={{ minWidth: 220, padding: "10px 14px", borderRadius: 10, color: t.type === "error" ? "#991b1b" : "#065f46", background: t.type === "error" ? "#fee2e2" : "#d1fae5", border: `1px solid ${t.type === "error" ? "#fecaca" : "#a7f3d0"}`, fontSize: 12, fontWeight: 700 }}>
          {t.message}
        </div>
      ))}
    </div>
  );
}

function NotificationBell({ notifications, onOpenNotification }) {
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState([]);
  const wrapRef = useRef(null);

  useEffect(() => {
    const liveIds = new Set(notifications.map((n) => n.id));
    setReadIds((prev) => prev.filter((id) => liveIds.has(id)));
  }, [notifications]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const unreadCount = notifications.filter((n) => !readIds.includes(n.id)).length;

  const markRead = (id) => {
    setReadIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const getIcon = (type) => {
    if (type === "pending") return <Clock size={14} color="#f59e0b" />;
    if (type === "low_stock") return <Package size={14} color="#ef4444" />;
    if (type === "return_pending") return <RefreshCw size={14} color="#0ea5e9" />;
    return <Bell size={14} color="#64748b" />;
  };

  return (
    <div ref={wrapRef} style={{ position: "relative" }}>
      <button onClick={() => setOpen((v) => !v)} style={{ background: "none", border: "none", cursor: "pointer", position: "relative", padding: 2 }}>
        <Bell size={19} color="#64748b" />
        {unreadCount > 0 && (
          <span style={{ position: "absolute", top: -4, right: -6, background: "#ef4444", color: "#fff", borderRadius: 99, minWidth: 16, height: 16, fontSize: 9, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 4px" }}>
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <Card style={{ position: "absolute", right: 0, top: 28, width: 340, maxHeight: 380, overflowY: "auto", zIndex: 1200 }}>
          <div style={{ padding: "12px 14px", borderBottom: "1px solid #f1f5f9", fontSize: 13, fontWeight: 800, color: "#0f172a" }}>Notifications</div>
          {notifications.length === 0 && <div style={{ padding: 16, fontSize: 12, color: "#94a3b8" }}>No active notifications.</div>}
          {notifications.map((n) => {
            const isRead = readIds.includes(n.id);
            return (
              <div
                key={n.id}
                onClick={() => {
                  markRead(n.id);
                  onOpenNotification(n);
                  setOpen(false);
                }}
                style={{ width: "100%", textAlign: "left", border: "none", borderBottom: "1px solid #f8fafc", background: isRead ? "#fff" : "#f8fafc", padding: "10px 12px", cursor: "pointer" }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    markRead(n.id);
                    onOpenNotification(n);
                    setOpen(false);
                  }
                }}
              >
                <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                  <div style={{ marginTop: 2 }}>{getIcon(n.type)}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, fontWeight: 800, color: "#0f172a" }}>{n.title}</div>
                    <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{n.description}</div>
                  </div>
                  {!isRead && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        markRead(n.id);
                      }}
                      style={{ border: "none", background: "transparent", color: "#6c3bff", fontSize: 10, fontWeight: 700, cursor: "pointer" }}
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}

function AuditPage({ state, isAdmin }) {
  const { auditLogs = [] } = state;
  const [page, setPage] = useState(1);
  const rowsPerPage = 25;

  const pagedLogs = useMemo(() => {
    return auditLogs
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice((page - 1) * rowsPerPage, page * rowsPerPage);
  }, [auditLogs, page]);

  return (
    <div>
      <h1 style={{ margin: "0 0 20px", fontSize: 24, fontWeight: 900 }}>Audit Logs</h1>
      <Card className="overflow-hidden">
        <Tbl
          cols={["Timestamp", "User", "Action", "Details"]}
          rows={pagedLogs}
          renderRow={(log, i, style) => (
            <TR key={log.id} i={i} style={style}>
              <TD>{fmtDt(log.timestamp)}</TD>
              <TD bold>{log.userId}</TD>
              <TD><Badge label={log.action} color="#6366f1" /></TD>
              <TD>{log.details}</TD>
            </TR>
          )}
        />
        <Pagination total={auditLogs.length} page={page} onPageChange={setPage} rowsPerPage={rowsPerPage} />
      </Card>
    </div>
  );
}

function TrashPage({ state, notify, isSuperAdmin }) {
  const { trash = [] } = state;
  const [page, setPage] = useState(1);
  const rowsPerPage = 25;
  const [restoreItem, setRestoreItem] = useState(null);
  const [permDeleteItem, setPermDeleteItem] = useState(null);

  const sortedTrash = useMemo(() => {
    return [...trash].sort((a, b) => new Date(b.deletedAt) - new Date(a.deletedAt));
  }, [trash]);

  const pagedTrash = useMemo(() => {
    return sortedTrash.slice((page - 1) * rowsPerPage, page * rowsPerPage);
  }, [sortedTrash, page]);

  const handleRestore = async (item) => {
    setRestoreItem(null);
    try {
      await restoreFromTrash(item.id, item);
      notify("success", "Item restored successfully");
    } catch {
      notify("error", "Failed to restore item");
    }
  };

  const handlePermanentDelete = async (item) => {
    setPermDeleteItem(null);
    if (!isSuperAdmin) {
      notify("error", "Unauthorized: Only Super Admin can delete permanently.");
      return;
    }
    try {
      console.log("Deleting trash item:", item.id);
      await deleteData(TRASH_COL, item.id);
      notify("success", "Item deleted permanently");
    } catch (err) {
      console.error("Delete failed:", err);
      notify("error", `Failed to delete item: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 900 }}>Recycle Bin</h1>
      </div>
      <Card className="overflow-hidden">
        <Tbl
          cols={["Deleted At", "Collection", "Original ID", "Deleted By", "Actions"]}
          rows={pagedTrash}
          renderRow={(item, i, style) => (
            <TR key={item.id} i={i} style={style}>
              <TD>{fmtDt(item.deletedAt)}</TD>
              <TD><Badge label={item.originalCollection} color="#64748b" /></TD>
              <TD bold mono fontSize={11}>{item.originalId}</TD>
              <TD>{item.deletedBy}</TD>
              <TD>
                <div style={{ display: "flex", gap: 6 }}>
                  <Btn small onClick={() => setRestoreItem(item)}><RefreshCw size={12} /> Restore</Btn>
                  {isSuperAdmin && <Btn small variant="danger" onClick={() => setPermDeleteItem(item)}><Trash2 size={12} /> Delete Forever</Btn>}
                </div>
              </TD>
            </TR>
          )}
        />
        <Pagination total={trash.length} page={page} onPageChange={setPage} rowsPerPage={rowsPerPage} />
      </Card>
      
      {trash.length === 0 && (
        <div style={{ textAlign: "center", padding: 40, color: "#94a3b8" }}>
          <Trash2 size={48} style={{ opacity: 0.2, margin: "0 auto 12px" }} />
          <div>Trash is empty</div>
        </div>
      )}

      {restoreItem && (
        <Modal title="Restore Item?" onClose={() => setRestoreItem(null)}>
          <p className="text-slate-500 mb-6 mt-0 font-medium leading-relaxed">Restore <strong>{restoreItem.originalCollection}</strong> item (ID: {restoreItem.originalId}) to its original collection?</p>
          <div className="flex gap-3 justify-end items-center mt-6">
            <Btn variant="ghost" onClick={() => setRestoreItem(null)}>Cancel</Btn>
            <Btn onClick={() => handleRestore(restoreItem)}><RefreshCw size={13} /> Restore</Btn>
          </div>
        </Modal>
      )}

      {permDeleteItem && (
        <Modal title="Permanently Delete?" onClose={() => setPermDeleteItem(null)}>
          <p style={{ color: "#ef4444", fontWeight: 700, marginTop: 0 }}>THIS CANNOT BE UNDONE.</p>
          <p style={{ color: "#64748b" }}>Permanently delete item <strong>{permDeleteItem.originalId}</strong> from database?</p>
          <div className="flex gap-3 justify-end items-center mt-6">
            <Btn variant="ghost" onClick={() => setPermDeleteItem(null)}>Cancel</Btn>
            <Btn variant="danger" onClick={() => handlePermanentDelete(permDeleteItem)}><Trash2 size={13} /> Delete Forever</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

function CustomersPage({ state, notify }) {
  const { customers = [], sales = [] } = state;
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = useState(1);
  const rowsPerPage = 15;

  const filtered = useMemo(() => {
    return customers.filter(c => 
      (c.name || "").toLowerCase().includes(debouncedSearch.toLowerCase()) || 
      (c.phone || "").includes(debouncedSearch)
    ).sort((a, b) => (b.ordersCount || 0) - (a.ordersCount || 0));
  }, [customers, debouncedSearch]);

  const paged = filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage);
  const [selectedCust, setSelectedCust] = useState(null);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 900 }}>Customer Database (CRM)</h1>
        <div style={{ position: "relative", width: 280 }}>
          <Search size={16} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
          <input 
            className="inp" 
            placeholder="Search by name or phone..." 
            style={{ paddingLeft: 38 }} 
            value={search} 
            onChange={e => setSearch(e.target.value)} 
          />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: selectedCust ? "1fr 340px" : "1fr", gap: 20 }}>
        <Card className="overflow-hidden">
          <Tbl
            cols={["Customer Name", "Phone", "Total Spent", "Orders", "Last Order", "Action"]}
            rows={paged}
            renderRow={(c, i, style) => (
              <TR key={c.id} i={i} style={style} active={selectedCust?.id === c.id} onClick={() => setSelectedCust(c)}>
                <TD bold>{c.name}</TD>
                <TD>{c.phone}</TD>
                <TD bold color="#10b981">{fmt(c.totalSpent || 0)}</TD>
                <TD>{c.ordersCount || 0}</TD>
                <TD fontSize={11}>{c.lastOrderAt ? fmtDt(c.lastOrderAt) : "N/A"}</TD>
                <TD><Btn small variant="ghost" onClick={(e) => { e.stopPropagation(); setSelectedCust(c); }}><Eye size={12} /> View History</Btn></TD>
              </TR>
            )}
          />
          <Pagination total={filtered.length} page={page} onPageChange={setPage} rowsPerPage={rowsPerPage} />
        </Card>

        {selectedCust && (
          <Card style={{ padding: 20, animation: "slideInRight 0.3s ease" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ fontWeight: 900, fontSize: 18 }}>Customer Detail</div>
              <Btn small variant="ghost" onClick={() => setSelectedCust(null)}><X size={16} /></Btn>
            </div>
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 14, fontWeight: 800 }}>{selectedCust.name}</div>
              <div style={{ fontSize: 13, color: "#64748b" }}>{selectedCust.phone}</div>
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>{selectedCust.address}</div>
            </div>
            
            <div style={{ fontWeight: 800, fontSize: 12, textTransform: "uppercase", color: "#94a3b8", marginBottom: 10 }}>Order History</div>
            <div className="no-scrollbar" style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: "500px", overflowY: "auto" }}>
              {sales.filter(s => s.phone === selectedCust.phone).sort((a, b) => new Date(b.saleDate) - new Date(a.saleDate)).map(s => (
                <div key={s.id} style={{ padding: 10, background: "#f8fafc", borderRadius: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 2 }}>
                    <div style={{ fontWeight: 700, fontSize: 12 }}>{s.id}</div>
                    <div style={{ fontWeight: 800, fontSize: 12, color: "#10b981" }}>{fmt(s.totalAmount)}</div>
                  </div>
                  <div style={{ fontSize: 10, color: "#94a3b8" }}>{fmtDt(s.saleDate)} • {s.status}</div>
                </div>
              ))}
              {sales.filter(s => s.phone === selectedCust.phone).length === 0 && (
                <div style={{ textAlign: "center", padding: 20, color: "#94a3b8", fontSize: 12 }}>No orders found</div>
              )}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

function ExpensesPage({ state, notify, isAdmin }) {
  const { expenses = [] } = state;
  const [showAdd, setShowAdd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ category: "Rent", amount: "", date: new Date().toISOString().slice(0, 10), note: "" });
  const [dExpId, setDExpId] = useState(null);

  const categories = ["Rent", "Electricity", "Internet", "Water", "Salary", "Transport", "Marketing", "Maintenance", "Others"];

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.category || !form.amount || !form.date) return;
    setLoading(true);
    const id = `EXP-${Date.now()}`;
    const payload = { ...form, amount: parseFloat(form.amount) || 0, id };
    
    // Reset immediately as requested
    setShowAdd(false);
    setForm({ category: "Rent", amount: "", date: new Date().toISOString().slice(0, 10), note: "" });

    try {
      await saveData(EXPENSES_COL, id, payload);
      await addAuditLog("ADD_EXPENSE", `Added expense: ${payload.category} - ${payload.amount}`);
      notify("success", "Expense logged successfully");
    } catch {
      notify("error", "Failed to log expense");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    setDExpId(null);
    if (!isAdmin) return;
    try {
      await deleteData(EXPENSES_COL, id);
      notify("success", "Expense deleted");
    } catch {
      notify("error", "Failed to delete expense");
    }
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 900 }}>Expense Tracking</h1>
        <Btn onClick={() => setShowAdd(true)}><Plus size={16} /> Log Expense</Btn>
      </div>

      <Card className="overflow-hidden">
        <Tbl
          cols={["Date", "Category", "Note", "Amount", "Actions"]}
          rows={expenses.sort((a, b) => new Date(b.date) - new Date(a.date))}
          renderRow={(exp, i, style) => (
            <TR key={exp.id} i={i} style={style}>
              <TD>{exp.date}</TD>
              <TD bold>{exp.category}</TD>
              <TD>{exp.note}</TD>
              <TD bold color="#ef4444">({fmt(exp.amount)})</TD>
              <TD>
                {isAdmin && <button onClick={() => setDExpId(exp.id)} style={{ color: "#ef4444", background: "none", border: "none", cursor: "pointer" }}><Trash2 size={14} /></button>}
              </TD>
            </TR>
          )}
        />
      </Card>

      {dExpId && (
        <Modal title="Delete Expense?" onClose={() => setDExpId(null)}>
          <p className="text-slate-500 mb-6 mt-0 font-medium leading-relaxed">Are you sure you want to delete this expense record? This action cannot be undone.</p>
          <div className="flex gap-3 justify-end items-center mt-6">
            <Btn variant="ghost" onClick={() => setDExpId(null)}>Cancel</Btn>
            <Btn variant="danger" onClick={() => handleDelete(dExpId)}><Trash2 size={13} /> Delete</Btn>
          </div>
        </Modal>
      )}

      {showAdd && (
        <Modal title="Log New Expense" onClose={() => setShowAdd(false)}>
          <form onSubmit={handleAdd} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <label className="lbl">Category</label>
              <select className="inp" value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))}>
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="lbl">Amount</label>
              <input className="inp" type="number" step="any" required value={form.amount} onChange={e => setForm(p => ({ ...p, amount: e.target.value }))} placeholder="0.00" />
            </div>
            <div>
              <label className="lbl">Date</label>
              <input className="inp" type="date" required value={form.date} onChange={e => setForm(p => ({ ...p, date: e.target.value }))} />
            </div>
            <div>
              <label className="lbl">Note (Optional)</label>
              <textarea className="inp" rows={2} value={form.note} onChange={e => setForm(p => ({ ...p, note: e.target.value }))} placeholder="Enter details..." />
            </div>
            <Btn type="submit" disabled={loading} style={{ marginTop: 6, width: "100%" }}>{loading ? "Saving..." : "Log Expense"}</Btn>
          </form>
        </Modal>
      )}
    </div>
  );
}

function LoginForm({ onLogin, notify }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      notify("error", "Please enter both email and password.");
      return;
    }
    setLoading(true);
    try {
      await onLogin(email, password);
    } catch (err) {
      // Error handled by parent
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 sm:bg-[#0d0820] p-0 sm:p-5">
      <div className="w-full min-h-screen sm:min-h-0 sm:max-w-[440px] bg-white sm:rounded-[24px] p-6 sm:p-10 flex flex-col justify-center sm:block text-center shadow-none sm:shadow-[0_20px_50px_rgba(0,0,0,0.4)]">
        <div style={{ width: 64, height: 64, borderRadius: 20, background: "linear-gradient(135deg,#6c3bff,#a855f7)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 24px", boxShadow: "0 10px 20px #6c3bff44" }}>
          <Boxes size={32} color="#fff" />
        </div>
        <h1 style={{ fontSize: 28, fontWeight: 900, color: "#0f172a", marginBottom: 8, letterSpacing: "-0.03em" }}>Ammarah Inventory Pro</h1>
        <p style={{ color: "#64748b", marginBottom: 32 }}>Secure enterprise-grade unit tracking and POS system.</p>
        
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 text-left">
          <Field label="Email Address">
            <Inp type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="Enter your email" />
          </Field>
          <Field label="Password">
            <Inp type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="Enter password" />
          </Field>
          <Btn type="submit" disabled={loading} style={{ height: 52, fontSize: 16, width: "100%", marginTop: 8 }}>
            {loading ? <Loader2 size={18} className="animate-spin" /> : "Sign In"}
          </Btn>
        </form>
        
        <div style={{ marginTop: 24, fontSize: 13, color: "#94a3b8" }}>
          Contact your Super Admin if you need an account.
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [page, setPage] = useState("dashboard");
  const [salesTabTarget, setSalesTabTarget] = useState(null);
  const [side, setSide] = useState(window.innerWidth >= 768);
  const [toasts, setToasts] = useState([]);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (mobile) setSide(false);
      else setSide(true);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const [appState, setAppState] = useState({
    categories: [],
    warehouses: [],
    suppliers: [],
    products: [],
    users: [],
    batches: [],
    units: [],
    sales: [],
    auditLogs: [],
    trash: [],
    customers: [],
    expenses: [],
    settings: [],
  });

  // Sync settings during render so fmt works accurately this frame
  const globalSettings = appState.settings.find((s) => s.id === "global") || {};
  window.__APP_SETTINGS__ = globalSettings;

  useEffect(() => {
    // Apply Theme
    let theme = globalSettings.themeMode || "light";
    if (theme === "system") {
      theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
      // Add a style tag if not present
      let style = document.getElementById("dark-theme-style");
      if (!style) {
        style = document.createElement("style");
        style.id = "dark-theme-style";
        document.head.appendChild(style);
      }
      style.innerHTML = `
        html.dark {
          filter: invert(0.93) hue-rotate(180deg);
          background-color: white; 
        }
        html.dark img, html.dark video, html.dark canvas, html.dark .no-invert {
          filter: invert(1) hue-rotate(180deg);
        }
      `;
    } else {
      document.documentElement.classList.remove("dark");
      let style = document.getElementById("dark-theme-style");
      if (style) style.innerHTML = "";
    }
  }, [globalSettings.themeMode]);

  const notify = useCallback((type, message) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const handleLogin = useCallback(async (email, password) => {
    try {
      let isSA = false;
      if (email.toLowerCase() === "quickmedipreparation@gmail.com") {
        isSA = true;
      }
      const u = {
        uid: email,
        email: email,
        displayName: email.split("@")[0]
      };
      setLocalUser(u);
      setUser(u);
      notify("success", isSA ? "Super Admin account created and logged in!" : "Welcome to Ammarah Inventory Pro");
    } catch (error) {
      console.error("Login failed", error);
      notify("error", "Login failed.");
    }
  }, [notify]);


  const handleLogout = useCallback(async () => {
    try {
      setLocalUser(null);
      setUser(null);
      setPage("dashboard");
      notify("info", "Successfully logged out");
    } catch (error) {
      notify("error", "Logout failed");
    }
  }, [notify]);

  const dispatch = useCallback((action) => {
    console.log("Dispatch action:", action.type);
  }, []);

  const userProfile = useMemo(() => appState.users.find(u => u.id === user?.uid), [appState.users, user]);
  const isSuperAdmin = useMemo(() => 
    userProfile?.role === "Super Admin" || user?.email?.toLowerCase() === "quickmedipreparation@gmail.com", 
    [userProfile, user]
  );
  const isAdmin = useMemo(() => userProfile?.role === "Admin" || isSuperAdmin, [userProfile, isSuperAdmin]);

  const pending = useMemo(() => appState.units.filter((u) => u.status === "PENDING").length, [appState.units]);
  const inStock = useMemo(() => appState.units.filter((u) => u.status === "IN_STOCK").length, [appState.units]);
  
  const notifications = useMemo(() => {
    const lowStockThreshold = 5;
    let pendingCount = 0;
    let returnPendingCount = 0;
    const stockMap = {};

    for (const u of appState.units) {
      if (u.status === "PENDING") pendingCount++;
      else if (u.status === "RETURN_PENDING") returnPendingCount++;
      else if (u.status === "IN_STOCK") {
        stockMap[u.productId] = (stockMap[u.productId] || 0) + 1;
      }
    }

    const lowStockProducts = appState.products
      .map((p) => ({
        ...p,
        inStock: stockMap[p.id] || 0,
      }))
      .filter((p) => p.inStock <= lowStockThreshold);

    const list = [];
    if (pendingCount > 0) {
      list.push({ id: "pending-scan", type: "pending", title: "Pending Warehouse Scans", description: `${pendingCount} units waiting`, page: "scan" });
    }
    for (const p of lowStockProducts) {
      list.push({ id: `low-${p.id}`, type: "low_stock", title: `Low stock: ${p.name}`, description: `${p.inStock} in stock`, page: "products" });
    }
    if (returnPendingCount > 0) {
      list.push({ id: "return-pending", type: "return_pending", title: "Return Hub", description: `${returnPendingCount} awaiting confirm`, page: "sales", tab: "returns" });
    }
    return list;
  }, [appState.units, appState.products]);

  const handleOpenNotification = useCallback((notification) => {
    if (notification.page === "sales" && notification.tab) {
      setSalesTabTarget(notification.tab);
    }
    setPage(notification.page);
  }, []);

  const allNav = useMemo(() => NAV_SECTIONS.flatMap((s) => s.items), []);

  useEffect(() => {
    const u = getLocalUser();
    setUser(u);
    setAuthLoading(false);
    if (u) {
      const isSA = u.email?.toLowerCase() === "quickmedipreparation@gmail.com";
      // Only update if not already in users to avoid overwriting manually set roles
      // and ALWAYS ensure quickmedipreparation is Super Admin
      const existing = appState.users.find(x => x.id === u.uid);
      if (!existing || (isSA && existing.role !== "Super Admin")) {
        const newUser = {
          id: u.uid,
          name: u.displayName || "User",
          email: u.email,
          role: isSA ? "Super Admin" : (existing?.role || "Staff"),
          status: "Active",
          joined: existing?.joined || new Date().toISOString().slice(0, 10),
        };
        // Use our local storage updater directly
        const storedUsersStr = localStorage.getItem("inventory_users");
        let storedUsers = storedUsersStr ? JSON.parse(storedUsersStr) : [];
        if (!storedUsers.find(x => x.id === u.uid)) {
          storedUsers.push(newUser);
          localStorage.setItem("inventory_users", JSON.stringify(storedUsers));
        }
      }
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsubs = [
      subscribeToCollection(CATEGORIES_COL, (v) => setAppState(prev => ({ ...prev, categories: v }))),
      subscribeToCollection(WAREHOUSES_COL, (v) => setAppState(prev => ({ ...prev, warehouses: v }))),
      subscribeToCollection(SUPPLIERS_COL, (v) => setAppState(prev => ({ ...prev, suppliers: v }))),
      subscribeToCollection(PRODUCTS_COL, (v) => setAppState(prev => ({ ...prev, products: v }))),
      subscribeToCollection(USERS_COL, (v) => setAppState(prev => ({ ...prev, users: v }))),
      subscribeToCollection(BATCHES_COL, (v) => setAppState(prev => ({ ...prev, batches: v }))),
      subscribeToCollection(UNITS_COL, (v) => setAppState(prev => ({ ...prev, units: v }))),
      subscribeToCollection(SALES_COL, (v) => setAppState(prev => ({ ...prev, sales: v }))),
      subscribeToCollection(AUDIT_LOGS_COL, (v) => setAppState(prev => ({ ...prev, auditLogs: v }))),
      subscribeToCollection(TRASH_COL, (v) => setAppState(prev => ({ ...prev, trash: v }))),
      subscribeToCollection(CUSTOMERS_COL, (v) => setAppState(prev => ({ ...prev, customers: v }))),
      subscribeToCollection(EXPENSES_COL, (v) => setAppState(prev => ({ ...prev, expenses: v }))),
      subscribeToCollection(SETTINGS_COL, (v) => setAppState(prev => ({ ...prev, settings: v }))),
    ];
    return () => unsubs.forEach(fn => fn());
  }, [user]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 size={42} color="#6c3bff" className="animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <LoginForm onLogin={handleLogin} notify={notify} />;
  }
  return (
    <div className="flex h-screen bg-slate-50 font-sans overflow-hidden">
      <Toasts toasts={toasts} />
      
      {/* Sidebar: Only render on Desktop. On mobile we use the native-feeling BottomNavigation + Menu launcher page. */}
      {!isMobile && (
        <aside className="sidebar sidebar-desktop" style={{ width: 256, marginLeft: side ? 0 : -256 }}>
          <div className="p-5 border-b border-white/5 flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl shrink-0 bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-600/30">
                <Boxes size={22} color="#fff" />
              </div>
              <div>
                <div className="text-white font-black text-sm tracking-tight">Ammarah</div>
                <div className="text-violet-400 font-extrabold text-[9px] tracking-[0.15em] uppercase">Inventory Pro</div>
              </div>
            </div>
          </div>
          <div className="mx-3 my-2 bg-white/5 rounded-xl p-3 backdrop-blur-sm border border-white/5">
            <div className="text-[9px] text-slate-400 font-bold uppercase tracking-[0.08em] mb-2 text-center">Live Unit Status</div>
            <div className="flex gap-2 justify-around">
              {[{ v: pending, label: "PENDING", color: "text-amber-500" }, { v: inStock, label: "IN STOCK", color: "text-emerald-500" }, { v: appState.units.length, label: "TOTAL", color: "text-violet-400" }].map((s) => (
                <div key={s.label} className="text-center flex-1">
                  <div className={`text-lg font-black ${s.color} leading-none mb-1`}>{s.v}</div>
                  <div className={`text-[8px] ${s.color} opacity-70 font-extrabold uppercase`}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
          <nav className="no-scrollbar flex-1 px-3 py-2 overflow-y-auto">
            {NAV_SECTIONS.map((section) => (
              <div key={section.label} className="mb-6">
                <div className="text-[10px] font-black text-slate-500 tracking-widest px-3 mb-2 uppercase select-none opacity-50">{section.label}</div>
                <div className="space-y-1">
                  {section.items.map((n) => {
                    const active = page === n.id;
                    if (n.adminOnly && !isAdmin) return null;
                    return (
                      <button 
                        key={n.id} 
                        onClick={() => { setPage(n.id); }} 
                        className={cn(
                          "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-200 group relative",
                          active 
                            ? "bg-indigo-600 text-white shadow-lg shadow-indigo-900/20" 
                            : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
                        )}
                      >
                        <n.icon size={18} strokeWidth={active ? 2.5 : 2} className={cn("transition-transform", active && "scale-110")}/>
                        <span className="font-bold tracking-tight flex-1 text-left">{n.label}</span>
                        {n.id === "scan" && pending > 0 && (
                          <span className="bg-amber-500 text-white text-[10px] font-black h-5 min-w-[20px] px-1 flex items-center justify-center rounded-lg shadow-sm">
                            {pending}
                          </span>
                        )}
                        {n.badge && !(n.id === "scan" && pending > 0) && (
                          <span className="bg-white/20 text-white text-[10px] font-black h-5 min-w-[20px] px-1 flex items-center justify-center rounded-lg">
                            {n.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
          <div className="p-4 border-t border-white/5 pb-4">
            <div className="flex items-center gap-3">
              {user.photoURL ? (
                <img src={user.photoURL} alt="" className="w-10 h-10 rounded-xl shrink-0 object-cover" />
              ) : (
                <div className="w-10 h-10 rounded-xl shrink-0 bg-gradient-to-br from-indigo-500 to-pink-500 flex items-center justify-center text-sm font-black text-white shadow-inner">
                  {user.displayName?.charAt(0) || user.email?.charAt(0) || "U"}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="text-slate-200 text-sm font-bold truncate">{user.displayName || "Inventory User"}</div>
                <div className="text-slate-500 text-[10px] truncate">{user.email}</div>
              </div>
              <button onClick={handleLogout} className="p-2 text-slate-500 hover:text-rose-400 hover:bg-rose-400/10 rounded-lg transition-colors cursor-pointer bg-transparent border-none">
                <LogOut size={16} />
              </button>
            </div>
          </div>
        </aside>
      )}

      <div className="content-wrapper">
        <header className="main-header sticky top-0">
          <div className="flex items-center gap-3">
            {!isMobile ? (
              <button onClick={() => setSide((s) => !s)} className="p-2 -ml-2 text-slate-500 hover:bg-slate-100 rounded-xl transition-colors shrink-0 border-none cursor-pointer">
                <Menu size={20} />
              </button>
            ) : (
              // On mobile, show a beautiful "Back to system menu" button when on a subpage
              !["dashboard", "scan", "sales", "units", "menu"].includes(page) && (
                <button 
                  onClick={() => setPage("menu")}
                  className="flex items-center gap-1.5 text-indigo-600 font-extrabold text-xs py-2 px-3.5 bg-indigo-50 hover:bg-indigo-100 rounded-xl active:scale-95 transition-all border-none cursor-pointer"
                >
                  ← Back
                </button>
              )
            )}
            <div className="flex items-center gap-1 text-sm font-semibold">
              <span className="text-indigo-600 font-extrabold text-xs tracking-tight sm:text-sm">Ammarah Pro</span>
              <span className="text-slate-300"><ChevronRight size={14} /></span>
              <span className="text-slate-900 truncate max-w-[140px] text-xs sm:text-sm font-bold">
                {page === "menu" ? "System Menu" : (allNav.find((n) => n.id === page)?.label || page)}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {pending > 0 && !isMobile && (
              <button 
                onClick={() => setPage("scan")} 
                className="flex items-center gap-1.5 bg-amber-50 border border-amber-200 text-amber-700 px-3 py-1.5 rounded-xl text-xs font-bold hover:bg-amber-100 transition-colors"
              >
                <AlertTriangle size={14} /> {pending} pending
              </button>
            )}
            <NotificationBell notifications={notifications} onOpenNotification={handleOpenNotification} />
          </div>
        </header>

        <main className={`main-content ${isMobile ? 'safe-bottom' : ''}`}>
          {page === "dashboard" && <DashboardPage state={appState} goTo={setPage} user={user} />}
          {page === "menu" && <MenuPage setPage={setPage} isAdmin={isAdmin} isSuperAdmin={isSuperAdmin} onLogout={handleLogout} pending={pending} state={appState} />}
          {page === "analytics" && <AnalyticsPage state={appState} />}
          {page === "addstock" && <AddStockPage state={appState} dispatch={dispatch} goTo={setPage} notify={notify} />}
          {page === "scan" && <WarehouseScanPage state={appState} dispatch={dispatch} notify={notify} user={user} />}
          {page === "units" && <UnitTrackerPage state={appState} isAdmin={isAdmin} notify={notify} />}
          {page === "batches" && <BatchesPage state={appState} dispatch={dispatch} notify={notify} isAdmin={isAdmin} />}
          {page === "sales" && <SalesPage state={appState} dispatch={dispatch} notify={notify} forcedTab={salesTabTarget} onForcedTabApplied={() => setSalesTabTarget(null)} isAdmin={isAdmin} />}
          {page === "customers" && <CustomersPage state={appState} notify={notify} />}
          {page === "expenses" && <ExpensesPage state={appState} notify={notify} isAdmin={isAdmin} />}
          {page === "products" && <ProductsPage state={appState} dispatch={dispatch} notify={notify} isAdmin={isAdmin} />}
          {page === "labeldesigner" && <LabelDesignerPage notify={notify} />}
          {page === "categories" && <CategoriesPage state={appState} dispatch={dispatch} isAdmin={isAdmin} notify={notify} />}
          {page === "warehouses" && <WarehousesPage state={appState} dispatch={dispatch} isAdmin={isAdmin} notify={notify} />}
          {page === "suppliers" && <SuppliersPage state={appState} dispatch={dispatch} isAdmin={isAdmin} notify={notify} />}
          {page === "users" && <UsersPage state={appState} dispatch={dispatch} isAdmin={isAdmin} isSuperAdmin={isSuperAdmin} notify={notify} />}
          {page === "audit" && <AuditPage state={appState} isAdmin={isAdmin} />}
          {page === "trash" && <TrashPage state={appState} notify={notify} isSuperAdmin={isSuperAdmin} />}
          {page === "settings" && <SettingsPage state={appState} isAdmin={isAdmin} notify={notify} />}
          
          {/* Explicit spacer to ensure scroll clearance above fixed bottom navigation */}
          {isMobile && <div className="h-28 w-full shrink-0"></div>}
        </main>
        <BottomNavigation page={page} setPage={setPage} pending={pending} isAdmin={isAdmin} />
      </div>
    </div>
  );
}

import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Package,
  Truck,
  Droplets,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Clock,
  User,
  Layers,
  Database,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  Search,
  Filter,
  X,
  Loader2,
  Calendar,
  FileText,
  TrendingUp,
} from "lucide-react";
import {
  fetchProductTypes,
  fetchCurrentInventory,
  fetchActiveStockkeepers,
  fetchStockReceiptHistory,
  recordIncomingStock,
  calculateBatchMetrics,
} from "../../api/inventoryService";

// Helper to format bottle size labels nicely
const formatSizeName = (sizeName) => {
  if (!sizeName) return "";
  const s = sizeName.trim();
  if (s === "1/2L") return "500ml (1/2L)";
  if (s === "1/4L") return "250ml (1/4L)";
  return s;
};

// Stock threshold configuration
const CRITICAL_THRESHOLD = 20; // Below 20 cases is Critical Low
const WARNING_THRESHOLD = 50;  // Below 50 cases is Low Warning

export default function ReceiveStock({ onBack }) {
  const navigate = useNavigate();
  // Data state
  const [productTypes, setProductTypes] = useState([]);
  const [currentStock, setCurrentStock] = useState([]);
  const [stockkeepers, setStockkeepers] = useState([]);
  const [receiptHistory, setReceiptHistory] = useState([]);

  // Loading states
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form input state
  const [selectedProductId, setSelectedProductId] = useState("");
  const [quantityInput, setQuantityInput] = useState("");
  const [selectedStockkeeperId, setSelectedStockkeeperId] = useState("");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [formError, setFormError] = useState("");

  // Notification state
  const [notification, setNotification] = useState(null);

  // History search & filter state
  const [historyFilter, setHistoryFilter] = useState("all");
  const [historySearch, setHistorySearch] = useState("");

  const showNotification = (type, message) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification(null);
    }, 4500);
  };

  // Initial data loading
  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const [products, inventory, keepers, history] = await Promise.all([
        fetchProductTypes(),
        fetchCurrentInventory(),
        fetchActiveStockkeepers(),
        fetchStockReceiptHistory(50),
      ]);

      setProductTypes(products);
      setCurrentStock(inventory);
      setStockkeepers(keepers);
      setReceiptHistory(history);

      // Default selections
      if (products.length > 0 && !selectedProductId) {
        setSelectedProductId(products[0].id.toString());
      }
      if (keepers.length > 0 && !selectedStockkeeperId) {
        setSelectedStockkeeperId(keepers[0].id);
      }
    } catch (err) {
      console.error("Failed to load inventory data:", err);
      showNotification("error", "Failed to load inventory data from database.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Currently selected product for real-time calculations
  const selectedProduct = useMemo(() => {
    return productTypes.find((p) => p.id === parseInt(selectedProductId, 10)) || null;
  }, [productTypes, selectedProductId]);

  // Real-time batch metrics calculation
  const batchMetrics = useMemo(() => {
    return calculateBatchMetrics(selectedProduct, quantityInput);
  }, [selectedProduct, quantityInput]);

  // Form submit handler
  const handleReceiveStockSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!selectedProductId) {
      setFormError("Please select a bottle category.");
      return;
    }

    const qty = parseInt(quantityInput, 10);
    if (isNaN(qty) || qty <= 0) {
      setFormError("Quantity must be a positive integer greater than zero.");
      return;
    }

    setIsSubmitting(true);
    try {
      await recordIncomingStock({
        productId: selectedProductId,
        quantity: qty,
        stockkeeperId: selectedStockkeeperId || null,
        notes: deliveryNotes,
        unitPrice: selectedProduct?.base_price_per_packet || 0,
      });

      // Update current stock and history in real-time
      const [updatedInventory, updatedHistory] = await Promise.all([
        fetchCurrentInventory(),
        fetchStockReceiptHistory(50),
      ]);
      setCurrentStock(updatedInventory);
      setReceiptHistory(updatedHistory);

      const sizeLabel = formatSizeName(selectedProduct?.size_name || "Bottles");
      showNotification(
        "success",
        `Successfully logged ${qty} packets of ${sizeLabel} (${batchMetrics.totalLiters.toFixed(1)} L) into warehouse inventory!`
      );

      // Reset quantity and notes
      setQuantityInput("");
      setDeliveryNotes("");
    } catch (err) {
      console.error("Error recording stock delivery:", err);
      setFormError(err.message || "Failed to log incoming stock delivery.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filtered History list
  const filteredHistory = useMemo(() => {
    return receiptHistory.filter((rec) => {
      const item = rec.stock_receipt_items?.[0];
      const prod = item?.product_types;
      const keeperName = rec.users?.name || "";
      const prodName = prod?.size_name || "";
      const notes = rec.notes || "";

      const matchesFilter =
        historyFilter === "all" || prod?.id?.toString() === historyFilter;

      const matchesSearch =
        keeperName.toLowerCase().includes(historySearch.toLowerCase()) ||
        prodName.toLowerCase().includes(historySearch.toLowerCase()) ||
        notes.toLowerCase().includes(historySearch.toLowerCase());

      return matchesFilter && matchesSearch;
    });
  }, [receiptHistory, historyFilter, historySearch]);

  // Overall Inventory Stats
  const inventoryStats = useMemo(() => {
    let totalPackets = 0;
    let totalLiters = 0;
    let criticalCount = 0;
    let totalValue = 0;

    currentStock.forEach((item) => {
      const packets = item.packets_in_stock || 0;
      const prod = item.product_types;
      totalPackets += packets;

      if (packets <= CRITICAL_THRESHOLD) {
        criticalCount += 1;
      }

      if (prod) {
        const bottles = packets * (prod.bottles_per_packet || 1);
        const lpb = prod.size_name === "2L" ? 2 : prod.size_name === "1L" ? 1 : prod.size_name === "1/2L" ? 0.5 : prod.size_name === "1/4L" ? 0.25 : 1;
        totalLiters += bottles * lpb;
        totalValue += packets * (prod.base_price_per_packet || 0);
      }
    });

    return { totalPackets, totalLiters, criticalCount, totalValue };
  }, [currentStock]);

  return (
    <div
      className={
        onBack
          ? "space-y-6 font-sans text-slate-900"
          : "min-h-screen bg-gradient-to-br from-sky-50 via-slate-50 to-cyan-50 text-slate-900 w-full max-w-7xl mx-auto space-y-6 p-4 sm:p-6 pb-16 font-sans"
      }
    >
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-start sm:items-center gap-3">
          <button
            type="button"
            onClick={() => (onBack ? onBack() : navigate("/StockKeeper"))}
            className="inline-flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-xl hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition-all shrink-0"
            title="Back to Stock Keeper Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-sky-50 text-sky-700 border border-sky-100">
                <Truck className="w-5 h-5" />
              </span>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Receive Incoming Stock
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Log physical water deliveries from the factory, auto-calculate volume, and update warehouse stock balances.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => loadAllData(true)}
            disabled={refreshing}
            className="inline-flex cursor-pointer items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-700 rounded-xl hover:bg-sky-600 disabled:opacity-50 transition-colors shadow-sm"
            title="Refresh Inventory"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* Floating Notification Toast */}
      {notification && (
        <div
          className={`flex items-center justify-between p-4 rounded-xl shadow-2xl border ${
            notification.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
              : "bg-red-50 border-red-200 text-red-700"
          } transition-all duration-300`}
        >
          <div className="flex items-center gap-3">
            {notification.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            )}
            <span className="text-sm font-medium text-slate-900">{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-slate-500 hover:text-slate-900 ml-4"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Quick Status KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white/80 p-5 rounded-xl border border-slate-200 shadow-lg flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
              Total Packets on Hand
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {inventoryStats.totalPackets.toLocaleString()}
            </p>
            <span className="text-xs text-slate-500">cases / packs</span>
          </div>
          <div className="p-3 bg-blue-500/20 text-blue-600 rounded-xl border border-blue-500/30">
            <Package className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white/80 p-5 rounded-xl border border-slate-200 shadow-lg flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
              Total Water Volume
            </p>
            <p className="text-2xl font-bold text-cyan-400 mt-1">
              {inventoryStats.totalLiters.toLocaleString(undefined, { maximumFractionDigits: 1 })}
            </p>
            <span className="text-xs text-slate-500">Liters in store</span>
          </div>
          <div className="p-3 bg-cyan-500/20 text-cyan-400 rounded-xl border border-cyan-500/30">
            <Droplets className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white/80 p-5 rounded-xl border border-slate-200 shadow-lg flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
              Critical Low Stock
            </p>
            <p className={`text-2xl font-bold mt-1 ${inventoryStats.criticalCount > 0 ? "text-red-600" : "text-emerald-600"}`}>
              {inventoryStats.criticalCount}
            </p>
            <span className="text-xs text-slate-500">
              {inventoryStats.criticalCount > 0 ? "Needs replenishment" : "All levels healthy"}
            </span>
          </div>
          <div className={`p-3 rounded-xl ${inventoryStats.criticalCount > 0 ? "bg-red-50/20 text-red-600 border border-red-200/30" : "bg-emerald-50/20 text-emerald-600 border border-emerald-200/30"}`}>
            <AlertTriangle className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white/80 p-5 rounded-xl border border-slate-200 shadow-lg flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
              Warehouse Valuation
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {inventoryStats.totalValue.toLocaleString()}
            </p>
            <span className="text-xs text-slate-500">ETB (base value)</span>
          </div>
          <div className="p-3 bg-amber-500/20 text-amber-600 rounded-xl border border-amber-500/30">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* SECTION 1: Receive Incoming Stock Form */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-emerald-500/20 via-teal-500/20 to-cyan-500/20 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 bg-emerald-600 text-slate-900 rounded-lg shadow-sm">
              <Truck className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Log New Factory Delivery
              </h2>
              <p className="text-xs text-slate-600">
                Incoming shipment intake form with automatic volumetric conversion
              </p>
            </div>
          </div>
          <span className="self-start sm:self-auto text-xs text-emerald-600 bg-emerald-900/30 border border-emerald-900/50 px-3 py-1 rounded-full font-semibold">
            Instant Warehouse Sync
          </span>
        </div>

        <form onSubmit={handleReceiveStockSubmit} className="p-6 space-y-6">
          {formError && (
            <div className="p-3.5 rounded-xl bg-red-50/20 border border-red-200/50 flex items-center gap-2 text-sm text-red-300">
              <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Field 1: Water Bottle Category Dropdown */}
            <div>
              <label htmlFor="categorySelect" className="block text-sm font-semibold text-slate-600 mb-1.5">
                Water Bottle Category <span className="text-red-600">*</span>
              </label>
              <div className="relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <Package className="w-4 h-4" />
                </div>
                <select
                  id="categorySelect"
                  value={selectedProductId}
                  onChange={(e) => {
                    setSelectedProductId(e.target.value);
                    if (formError) setFormError("");
                  }}
                  required
                  className="block w-full pl-10 pr-3 py-2.5 border border-slate-600 bg-slate-50 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                >
                  {productTypes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatSizeName(p.size_name)} — ({p.bottles_per_packet} bottles/pack)
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Choose bottle size (e.g. 500ml, 1L, 1.5L, 2L)
              </p>
            </div>

            {/* Field 2: Numeric Quantity (Units/Cases/Packets) */}
            <div>
              <label htmlFor="quantityInput" className="block text-sm font-semibold text-slate-600 mb-1.5">
                Quantity Received (Packets/Cases) <span className="text-red-600">*</span>
              </label>
              <div className="relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <Layers className="w-4 h-4" />
                </div>
                <input
                  type="number"
                  id="quantityInput"
                  min="1"
                  step="1"
                  value={quantityInput}
                  onChange={(e) => {
                    setQuantityInput(e.target.value);
                    if (formError) setFormError("");
                  }}
                  placeholder="e.g. 100"
                  required
                  className="block w-full pl-10 pr-16 py-2.5 border border-slate-600 rounded-xl text-sm font-bold text-slate-900 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs font-semibold text-slate-500 pointer-events-none">
                  Cases
                </div>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Number of physical packets delivered from factory
              </p>
            </div>

            {/* Field 3: Receiving Storekeeper */}
            <div>
              <label htmlFor="storekeeperSelect" className="block text-sm font-semibold text-slate-600 mb-1.5">
                Receiving Storekeeper
              </label>
              <div className="relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <User className="w-4 h-4" />
                </div>
                <select
                  id="storekeeperSelect"
                  value={selectedStockkeeperId}
                  onChange={(e) => setSelectedStockkeeperId(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2.5 border border-slate-600 bg-slate-50 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                >
                  {stockkeepers.length === 0 ? (
                    <option value="">Storekeeper on Duty</option>
                  ) : (
                    stockkeepers.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.name} ({k.role})
                      </option>
                    ))
                  )}
                </select>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Logs which team member accepted physical receipt
              </p>
            </div>
          </div>

          {/* Delivery Notes / Waybill Details */}
          <div>
            <label htmlFor="deliveryNotes" className="block text-sm font-medium text-slate-600 mb-1">
              Delivery Slip / Truck Plate / Notes (Optional)
            </label>
            <div className="relative rounded-xl shadow-sm">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                <FileText className="w-4 h-4" />
              </div>
              <input
                type="text"
                id="deliveryNotes"
                value={deliveryNotes}
                onChange={(e) => setDeliveryNotes(e.target.value)}
                placeholder="e.g. Factory Truck #3, Delivery Batch #A-204, Good condition"
                className="block w-full pl-10 pr-3 py-2 border border-slate-600 rounded-xl text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
            </div>
          </div>

          {/* AUTO-CALCULATED BATCH SUMMARY CARD */}
          <div className="p-5 rounded-xl bg-gradient-to-br from-emerald-50/20 via-slate-50 to-cyan-50/20 border border-emerald-200/30 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Droplets className="w-5 h-5 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Batch Summary & Volume Calculation
                </h3>
              </div>
              <span className="text-xs text-emerald-600 font-mono">
                {selectedProduct ? formatSizeName(selectedProduct.size_name) : "No category selected"}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 shadow-xs">
                <span className="text-xs text-slate-500 uppercase font-semibold">Cases Input</span>
                <p className="text-xl font-bold text-slate-900 mt-0.5">
                  {batchMetrics.packets.toLocaleString()}
                </p>
                <span className="text-[11px] text-slate-500">packets</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 shadow-xs">
                <span className="text-xs text-slate-500 uppercase font-semibold">Total Bottles</span>
                <p className="text-xl font-bold text-blue-600 mt-0.5">
                  {batchMetrics.totalBottles.toLocaleString()}
                </p>
                <span className="text-[11px] text-slate-500">
                  ({batchMetrics.bottlesPerPacket} bottles/pack)
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 shadow-xs ring-2 ring-emerald-500/20">
                <span className="text-xs text-emerald-600 uppercase font-bold">Total Liters Received</span>
                <p className="text-xl font-extrabold text-emerald-600 mt-0.5">
                  {batchMetrics.totalLiters.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                </p>
                <span className="text-[11px] text-emerald-600 font-medium">Liters volume</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 shadow-xs">
                <span className="text-xs text-slate-500 uppercase font-semibold">Estimated Value</span>
                <p className="text-xl font-bold text-slate-900 mt-0.5">
                  {batchMetrics.totalValueETB.toLocaleString()}
                </p>
                <span className="text-[11px] text-slate-500">ETB</span>
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-3 border-t border-slate-100">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Submission automatically increments current warehouse inventory and saves an immutable audit receipt.
              </span>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  setQuantityInput("");
                  setDeliveryNotes("");
                  setFormError("");
                }}
                className="w-full sm:w-auto px-4 py-2.5 text-sm font-medium text-slate-600 bg-white border border-slate-600 rounded-xl hover:bg-slate-50 transition-colors"
              >
                Clear
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !quantityInput || parseInt(quantityInput, 10) <= 0}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-slate-900 bg-emerald-600 rounded-xl hover:bg-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:opacity-50 transition-all shadow-lg shadow-emerald-600/25"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Recording Stock...</span>
                  </>
                ) : (
                  <>
                    <Truck className="w-4 h-4" />
                    <span>Confirm & Receive Stock</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* SECTION 2: Current Warehouse Stock Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="p-5 border-b border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-5 h-5 text-blue-600" />
              <span>Current Warehouse Stock</span>
              <span className="text-xs font-normal text-slate-600 bg-white px-2.5 py-0.5 rounded-full">
                Live Inventory Levels
              </span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Available bottles on hand ready for sales distribution, with threshold warning flags.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 text-emerald-600 bg-emerald-50/20 px-2 py-1 rounded-md border border-emerald-200/30 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-400" /> &ge; 50 Optimal
            </span>
            <span className="inline-flex items-center gap-1 text-amber-600 bg-amber-900/20 px-2 py-1 rounded-md border border-amber-900/30 font-medium">
              <span className="w-2 h-2 rounded-full bg-amber-400" /> &lt; 50 Warning
            </span>
            <span className="inline-flex items-center gap-1 text-red-600 bg-red-50/20 px-2 py-1 rounded-md border border-red-200/30 font-medium">
              <span className="w-2 h-2 rounded-full bg-red-400" /> &le; 20 Critical
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th scope="col" className="px-6 py-3.5">
                  Bottle Size / Category
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Packaging
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Packets in Stock
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Bottles on Hand
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Stock Volume (Liters)
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Stock Level Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-sm">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="px-6 py-4">
                      <div className="h-4 w-28 bg-white rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-20 bg-white rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-6 w-16 bg-white rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-20 bg-white rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-24 bg-white rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-6 w-24 bg-white rounded-full" />
                    </td>
                  </tr>
                ))
              ) : currentStock.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center text-slate-500 text-sm">
                    No warehouse inventory data found.
                  </td>
                </tr>
              ) : (
                currentStock.map((row) => {
                  const prod = row.product_types;
                  const packets = row.packets_in_stock || 0;
                  const bottlesPerPack = prod?.bottles_per_packet || 1;
                  const totalBottles = packets * bottlesPerPack;
                  const litersPerBottle = prod?.size_name === "2L" ? 2 : prod?.size_name === "1L" ? 1 : prod?.size_name === "1/2L" ? 0.5 : prod?.size_name === "1/4L" ? 0.25 : 1;
                  const totalLiters = totalBottles * litersPerBottle;

                  // Status evaluation
                  const isCritical = packets <= CRITICAL_THRESHOLD;
                  const isWarning = packets > CRITICAL_THRESHOLD && packets < WARNING_THRESHOLD;

                  return (
                    <tr
                      key={row.product_id}
                      className={`hover:bg-slate-50/30 transition-colors ${isCritical ? "bg-red-900/10" : ""}`}
                    >
                      {/* Category */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-blue-900/30 border border-blue-800 flex items-center justify-center font-bold text-blue-600 text-xs">
                            {prod?.size_name || "N/A"}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-900">
                              {formatSizeName(prod?.size_name)}
                            </span>
                            <div className="text-xs text-slate-500">
                              Base: {prod?.base_price_per_packet} ETB/pack
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Packaging */}
                      <td className="px-6 py-4 whitespace-nowrap text-slate-600 text-xs font-medium">
                        {bottlesPerPack} bottles / case
                      </td>

                      {/* Packets in Stock */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-base font-bold text-slate-900">
                          {packets.toLocaleString()}
                        </span>
                        <span className="text-xs text-slate-500 ml-1">packs</span>
                      </td>

                      {/* Equivalent Bottles */}
                      <td className="px-6 py-4 whitespace-nowrap text-slate-600 font-mono text-sm">
                        {totalBottles.toLocaleString()} bottles
                      </td>

                      {/* Total Liters */}
                      <td className="px-6 py-4 whitespace-nowrap font-semibold text-cyan-400 text-sm">
                        {totalLiters.toLocaleString(undefined, { maximumFractionDigits: 1 })} L
                      </td>

                      {/* Critical Threshold Indicator Flag */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        {isCritical ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-900/30 text-red-600 border border-red-200/50">
                            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                            <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                            Critical Low ({packets} left)
                          </span>
                        ) : isWarning ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-900/30 text-amber-600 border border-amber-800/50">
                            <span className="w-2 h-2 rounded-full bg-amber-500" />
                            Low Warning ({packets} left)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-900/30 text-emerald-600 border border-emerald-200/50">
                            <span className="w-2 h-2 rounded-full bg-emerald-400" />
                            Healthy ({packets} packs)
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 3: Stock Receipt History */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="p-5 border-b border-slate-100 bg-slate-50/70 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-emerald-600" />
              <span>Stock Receipt History</span>
              <span className="text-xs font-normal text-slate-600 bg-white px-2.5 py-0.5 rounded-full">
                {filteredHistory.length} factory deliveries
              </span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Audit log of factory deliveries, receiving storekeepers, and timestamps.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Search Input */}
            <div className="relative rounded-lg shadow-sm min-w-[200px]">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                placeholder="Search storekeeper, category..."
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 border border-slate-600 rounded-lg text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50"
              />
              {historySearch && (
                <button
                  onClick={() => setHistorySearch("")}
                  className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-500 hover:text-slate-900"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filter by Bottle Size */}
            <select
              value={historyFilter}
              onChange={(e) => setHistoryFilter(e.target.value)}
              className="px-3 py-1.5 text-sm border border-slate-600 rounded-lg bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">All Bottle Sizes</option>
              {productTypes.map((p) => (
                <option key={p.id} value={p.id.toString()}>
                  {formatSizeName(p.size_name)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th scope="col" className="px-6 py-3.5">
                  Receipt Timestamp
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Bottle Category
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Quantity Received
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Volume (Liters)
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Storekeeper
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Delivery Notes
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-sm">
              {loading ? (
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="px-6 py-4">
                      <div className="h-4 w-28 bg-white rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-20 bg-white rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-5 w-16 bg-white rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-20 bg-white rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-32 bg-white rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-36 bg-white rounded" />
                    </td>
                  </tr>
                ))
              ) : filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-10 text-center text-slate-500 text-sm">
                    <div className="max-w-sm mx-auto flex flex-col items-center">
                      <div className="p-3 bg-white text-slate-500 rounded-full mb-2">
                        <Clock className="w-6 h-6" />
                      </div>
                      <p className="font-semibold text-slate-900">No factory delivery logs yet</p>
                      <p className="text-xs text-slate-600 mt-1">
                        {historySearch || historyFilter !== "all"
                          ? "No receipts match the search filters."
                          : "Use the intake form above to log the first factory delivery."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredHistory.map((rec) => {
                  const item = rec.stock_receipt_items?.[0];
                  const prod = item?.product_types;
                  const keeper = rec.users;
                  const packets = item?.packet_count || 0;
                  const bottlesPerPack = prod?.bottles_per_packet || 1;
                  const totalBottles = packets * bottlesPerPack;
                  const lpb = prod?.size_name === "2L" ? 2 : prod?.size_name === "1L" ? 1 : prod?.size_name === "1/2L" ? 0.5 : prod?.size_name === "1/4L" ? 0.25 : 1;
                  const totalLiters = totalBottles * lpb;

                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/30 transition-colors">
                      {/* Timestamp */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2 text-slate-900">
                          <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
                          <span className="font-medium">
                            {new Date(rec.received_date).toLocaleDateString()}
                          </span>
                          <span className="text-xs text-slate-500 font-mono">
                            {new Date(rec.received_date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-900/30 text-blue-600 border border-blue-800/50">
                          {formatSizeName(prod?.size_name || "N/A")}
                        </span>
                      </td>

                      {/* Quantity */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="font-bold text-slate-900">
                          {packets.toLocaleString()}
                        </span>
                        <span className="text-xs text-slate-500 ml-1">cases</span>
                        <div className="text-xs text-slate-500 font-mono">
                          ({totalBottles.toLocaleString()} bottles)
                        </div>
                      </td>

                      {/* Volume in Liters */}
                      <td className="px-6 py-4 whitespace-nowrap font-semibold text-emerald-600">
                        {totalLiters.toLocaleString(undefined, { maximumFractionDigits: 1 })} L
                      </td>

                      {/* Storekeeper */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-medium text-slate-900">
                          {keeper?.name || <span className="text-slate-500 italic">Unassigned</span>}
                        </div>
                        {keeper?.role && (
                          <span className="text-[11px] text-slate-500">
                            {keeper.role}
                          </span>
                        )}
                      </td>

                      {/* Delivery Notes */}
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">
                        {rec.notes ? (
                          <span className="truncate max-w-xs block" title={rec.notes}>
                            {rec.notes}
                          </span>
                        ) : (
                          <span className="text-slate-500 italic">No notes</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Showing {filteredHistory.length} receipt record(s)</span>
          <span className="font-mono">Supabase stock_receipts & current_inventory</span>
        </div>
      </div>
    </div>
  );
}




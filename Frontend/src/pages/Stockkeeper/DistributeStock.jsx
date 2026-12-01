import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Truck,
  Package,
  Users,
  Droplets,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  Search,
  Filter,
  X,
  Loader2,
  Layers,
  ArrowLeft,
  ArrowRight,
  TrendingUp,
  FileCheck,
  UserCheck,
  Phone,
  Check,
} from "lucide-react";
import {
  fetchProductTypes,
  fetchCurrentInventory,
  fetchActiveStockkeepers,
  fetchActiveSalesReps,
  fetchDistributionHistory,
  recordStockDistribution,
  parseLitersPerBottle,
} from "../../api/inventoryService";

// Helper to format bottle size labels nicely
const formatSizeName = (sizeName) => {
  if (!sizeName) return "";
  const s = sizeName.trim();
  if (s === "1/2L") return "500ml (1/2L)";
  if (s === "1/4L") return "250ml (1/4L)";
  return s;
};

export default function DistributeStock({ onBack }) {
  const navigate = useNavigate();
  // Data state
  const [productTypes, setProductTypes] = useState([]);
  const [currentStock, setCurrentStock] = useState([]);
  const [salesReps, setSalesReps] = useState([]);
  const [stockkeepers, setStockkeepers] = useState([]);
  const [distributionHistory, setDistributionHistory] = useState([]);

  // Loading state
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form selections
  const [selectedRepId, setSelectedRepId] = useState("");
  const [selectedStockkeeperId, setSelectedStockkeeperId] = useState("");
  // Quantity allocations map: { [productId]: number | "" }
  const [quantities, setQuantities] = useState({});
  const [formError, setFormError] = useState("");

  // Notification state
  const [notification, setNotification] = useState(null);

  // History filter state
  const [historySearch, setHistorySearch] = useState("");
  const [repFilter, setRepFilter] = useState("all");

  const showNotification = (type, message) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification(null);
    }, 4500);
  };

  // Initial load
  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const [products, inventory, reps, keepers, history] = await Promise.all([
        fetchProductTypes(),
        fetchCurrentInventory(),
        fetchActiveSalesReps(),
        fetchActiveStockkeepers(),
        fetchDistributionHistory(50),
      ]);

      setProductTypes(products);
      setCurrentStock(inventory);
      setSalesReps(reps);
      setStockkeepers(keepers);
      setDistributionHistory(history);

      if (reps.length > 0 && !selectedRepId) {
        setSelectedRepId(reps[0].id);
      }
      if (keepers.length > 0 && !selectedStockkeeperId) {
        setSelectedStockkeeperId(keepers[0].id);
      }

      // Initialize empty quantities for each product
      const initialQty = {};
      products.forEach((p) => {
        initialQty[p.id] = "";
      });
      setQuantities(initialQty);
    } catch (err) {
      console.error("Failed to load distribution data:", err);
      showNotification("error", "Failed to load distribution data from database.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Stock lookup map: productId -> packets_in_stock
  const stockMap = useMemo(() => {
    const map = {};
    currentStock.forEach((item) => {
      map[item.product_id] = item.packets_in_stock || 0;
    });
    return map;
  }, [currentStock]);

  // Handle quantity change for a category
  const handleQuantityChange = (productId, value) => {
    setFormError("");
    const sanitized = value === "" ? "" : Math.max(0, parseInt(value, 10) || 0);
    setQuantities((prev) => ({
      ...prev,
      [productId]: sanitized,
    }));
  };

  // Real-time batch metrics summary for current allocations
  const batchSummary = useMemo(() => {
    let totalPackets = 0;
    let totalBottles = 0;
    let totalLiters = 0;
    let totalValueETB = 0;
    const itemsList = [];

    productTypes.forEach((prod) => {
      const qty = parseInt(quantities[prod.id], 10) || 0;
      if (qty > 0) {
        const bottlesPerPack = prod.bottles_per_packet || 1;
        const bottles = qty * bottlesPerPack;
        const lpb = parseLitersPerBottle(prod.size_name);
        const liters = bottles * lpb;
        const value = qty * (prod.base_price_per_packet || 0);

        totalPackets += qty;
        totalBottles += bottles;
        totalLiters += liters;
        totalValueETB += value;

        itemsList.push({
          productId: prod.id,
          sizeName: prod.size_name,
          packetCount: qty,
          bottles,
          liters,
          value,
        });
      }
    });

    return { totalPackets, totalBottles, totalLiters, totalValueETB, itemsList };
  }, [productTypes, quantities]);

  // Currently selected sales rep details
  const selectedRep = useMemo(() => {
    return salesReps.find((r) => r.id === selectedRepId) || null;
  }, [salesReps, selectedRepId]);

  // Distribution Submit Handler
  const handleDistributeSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!selectedRepId) {
      setFormError("Please select an active sales representative.");
      return;
    }

    if (batchSummary.itemsList.length === 0) {
      setFormError("Please enter a quantity for at least one water bottle category.");
      return;
    }

    // Validate that no item exceeds available warehouse stock
    for (const item of batchSummary.itemsList) {
      const available = stockMap[item.productId] || 0;
      if (item.packetCount > available) {
        setFormError(
          `Cannot distribute ${item.packetCount} packets of ${formatSizeName(
            item.sizeName
          )}. Only ${available} available in warehouse.`
        );
        return;
      }
    }

    setIsSubmitting(true);
    try {
      await recordStockDistribution({
        salesPersonId: selectedRepId,
        stockkeeperId: selectedStockkeeperId || null,
        items: batchSummary.itemsList.map((i) => ({
          productId: i.productId,
          packetCount: i.packetCount,
        })),
      });

      // Refresh stock balances and history log
      const [updatedInventory, updatedHistory] = await Promise.all([
        fetchCurrentInventory(),
        fetchDistributionHistory(50),
      ]);
      setCurrentStock(updatedInventory);
      setDistributionHistory(updatedHistory);

      showNotification(
        "success",
        `Successfully assigned ${batchSummary.totalPackets} cases (${batchSummary.totalLiters.toFixed(
          1
        )} L) to ${selectedRep?.name || "sales representative"}!`
      );

      // Reset quantities
      const resetQty = {};
      productTypes.forEach((p) => {
        resetQty[p.id] = "";
      });
      setQuantities(resetQty);
    } catch (err) {
      console.error("Error distributing stock:", err);
      setFormError(err.message || "Failed to record stock distribution.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filtered Distribution History
  const filteredHistory = useMemo(() => {
    return distributionHistory.filter((dist) => {
      const repName = dist.sales_rep?.name || "";
      const keeperName = dist.keeper?.name || "";
      const repPhone = dist.sales_rep?.phone || "";

      const matchesRep =
        repFilter === "all" || dist.sales_person_id === repFilter;

      const matchesSearch =
        repName.toLowerCase().includes(historySearch.toLowerCase()) ||
        keeperName.toLowerCase().includes(historySearch.toLowerCase()) ||
        repPhone.toLowerCase().includes(historySearch.toLowerCase());

      return matchesRep && matchesSearch;
    });
  }, [distributionHistory, repFilter, historySearch]);

  // Overall warehouse metrics
  const totalAvailableCases = useMemo(() => {
    return currentStock.reduce((acc, row) => acc + (row.packets_in_stock || 0), 0);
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
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-sky-50 text-sky-700 border border-sky-100">
                <Truck className="w-5 h-5" />
              </span>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Distribute Stock to Sales
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Assign physical water bottle cases to sales representatives for daily distribution routes.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => loadAllData(true)}
            disabled={refreshing}
            className="inline-flex cursor-pointer items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-700 rounded-xl hover:bg-sky-600 disabled:opacity-50 transition-colors shadow-sm"
            title="Refresh Stock and Representatives"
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
              Warehouse Available Stock
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {totalAvailableCases.toLocaleString()}
            </p>
            <span className="text-xs text-slate-500">cases on hand</span>
          </div>
          <div className="p-3 bg-blue-500/20 text-blue-600 rounded-xl border border-blue-500/30">
            <Package className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white/80 p-5 rounded-xl border border-slate-200 shadow-lg flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
              Active Sales Reps
            </p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">
              {salesReps.length}
            </p>
            <span className="text-xs text-slate-500">eligible to receive stock</span>
          </div>
          <div className="p-3 bg-emerald-500/20 text-emerald-600 rounded-xl border border-emerald-500/30">
            <Users className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white/80 p-5 rounded-xl border border-slate-200 shadow-lg flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
              Total Logged Dispatches
            </p>
            <p className="text-2xl font-bold text-blue-600 mt-1">
              {distributionHistory.length}
            </p>
            <span className="text-xs text-slate-500">historical shipments</span>
          </div>
          <div className="p-3 bg-indigo-500/20 text-indigo-600 rounded-xl border border-indigo-500/30">
            <FileCheck className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white/80 p-5 rounded-xl border border-slate-200 shadow-lg flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
              Batch Liters Selected
            </p>
            <p className="text-2xl font-bold text-cyan-400 mt-1">
              {batchSummary.totalLiters.toLocaleString(undefined, { maximumFractionDigits: 1 })}
            </p>
            <span className="text-xs text-slate-500">Liters in current batch</span>
          </div>
          <div className="p-3 bg-cyan-500/20 text-cyan-400 rounded-xl border border-cyan-500/30">
            <Droplets className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* SECTION 1: Stock Distribution Form */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-blue-500/20 via-indigo-500/20 to-cyan-500/20 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 bg-blue-600 text-slate-900 rounded-lg shadow-sm">
              <Truck className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Assign Stock to Sales Representative
              </h2>
              <p className="text-xs text-slate-600">
                Select representative and allocate available warehouse stock
              </p>
            </div>
          </div>
          <span className="self-start sm:self-auto text-xs text-blue-600 bg-blue-900/30 border border-blue-900/50 px-3 py-1 rounded-full font-semibold">
            Real-Time Inventory Deduction
          </span>
        </div>

        <form onSubmit={handleDistributeSubmit} className="p-6 space-y-6">
          {formError && (
            <div className="p-3.5 rounded-xl bg-red-50/20 border border-red-200/50 flex items-center gap-2 text-sm text-red-300">
              <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
              <span>{formError}</span>
            </div>
          )}

          {/* Representative & Storekeeper Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Sales Representative Field */}
            <div>
              <label htmlFor="salesRepSelect" className="block text-sm font-semibold text-slate-600 mb-1.5">
                Assign to Sales Representative <span className="text-red-600">*</span>
              </label>
              <div className="relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <UserCheck className="w-4 h-4 text-blue-600" />
                </div>
                <select
                  id="salesRepSelect"
                  value={selectedRepId}
                  onChange={(e) => {
                    setSelectedRepId(e.target.value);
                    if (formError) setFormError("");
                  }}
                  required
                  className="block w-full pl-10 pr-3 py-2.5 border border-slate-600 bg-slate-50 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                >
                  {salesReps.length === 0 ? (
                    <option value="">No active sales reps registered</option>
                  ) : (
                    salesReps.map((rep) => (
                      <option key={rep.id} value={rep.id}>
                        {rep.name} {rep.phone ? `(${rep.phone})` : ""}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Only active sales representatives are permitted to receive physical stock
              </p>
            </div>

            {/* Distributing Storekeeper Field */}
            <div>
              <label htmlFor="keeperSelect" className="block text-sm font-semibold text-slate-600 mb-1.5">
                Dispatched By (Storekeeper on Duty)
              </label>
              <div className="relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <Users className="w-4 h-4" />
                </div>
                <select
                  id="keeperSelect"
                  value={selectedStockkeeperId}
                  onChange={(e) => setSelectedStockkeeperId(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2.5 border border-slate-600 bg-slate-50 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                >
                  {stockkeepers.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.name} ({k.role})
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Logs which team member authorized warehouse stock release
              </p>
            </div>
          </div>

          {/* Bottle Categories Allocation Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Water Bottle Categories &amp; Allocations
              </span>
              <span className="text-xs text-slate-500">
                Enter quantity of cases for each product size
              </span>
            </div>

            <div className="divide-y divide-slate-800">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <div key={idx} className="p-4 flex items-center justify-between animate-pulse">
                    <div className="h-4 w-32 bg-white rounded" />
                    <div className="h-4 w-20 bg-white rounded" />
                    <div className="h-8 w-28 bg-white rounded" />
                  </div>
                ))
              ) : productTypes.length === 0 ? (
                <div className="p-6 text-center text-slate-500 text-sm">
                  No bottle categories found.
                </div>
              ) : (
                productTypes.map((prod) => {
                  const available = stockMap[prod.id] || 0;
                  const currentAlloc = quantities[prod.id];
                  const numericAlloc = parseInt(currentAlloc, 10) || 0;
                  const isExceeding = numericAlloc > available;
                  const isOutOfStock = available <= 0;

                  return (
                    <div
                      key={prod.id}
                      className={`p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 transition-colors ${
                        isExceeding
                          ? "bg-red-900/10"
                          : numericAlloc > 0
                          ? "bg-blue-900/10"
                          : "hover:bg-slate-50/30"
                      }`}
                    >
                      {/* Product Details */}
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div className="w-10 h-10 rounded-lg bg-blue-900/30 border border-blue-800 flex items-center justify-center font-bold text-blue-600 text-xs">
                          {prod.size_name}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">
                            {formatSizeName(prod.size_name)}
                          </div>
                          <div className="text-xs text-slate-500 flex items-center gap-2">
                            <span>{prod.bottles_per_packet} bottles/case</span>
                            <span>•</span>
                            <span>{prod.base_price_per_packet} ETB/case</span>
                          </div>
                        </div>
                      </div>

                      {/* Available Stock Indicator */}
                      <div className="flex items-center gap-2 sm:justify-center">
                        <span className="text-xs text-slate-500">Available:</span>
                        {isOutOfStock ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-900/30 text-red-600 border border-red-200/50">
                            0 cases (Out of Stock)
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              available <= 20
                                ? "bg-amber-900/20 text-amber-600 border-amber-800/50"
                                : "bg-emerald-50/20 text-emerald-600 border-emerald-200/50"
                            }`}
                          >
                            {available.toLocaleString()} cases in store
                          </span>
                        )}
                      </div>

                      {/* Quantity Input */}
                      <div className="flex items-center gap-3 self-end sm:self-auto">
                        <div className="relative rounded-lg shadow-sm w-36">
                          <input
                            type="number"
                            min="0"
                            max={available}
                            disabled={isOutOfStock}
                            value={currentAlloc}
                            onChange={(e) => handleQuantityChange(prod.id, e.target.value)}
                            placeholder="0"
                            className={`block w-full pr-12 pl-3 py-2 border rounded-lg text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 disabled:bg-white disabled:text-slate-500 ${
                              isExceeding
                                ? "border-red-500 ring-2 ring-red-200 bg-red-50/20"
                                : "border-slate-600 focus:ring-blue-500 focus:border-blue-500"
                            }`}
                          />
                          <span className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs font-semibold text-slate-500 pointer-events-none">
                            cases
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* REAL-TIME BATCH SUMMARY CARD */}
          <div className="p-5 rounded-xl bg-gradient-to-br from-blue-50/20 via-slate-50 to-indigo-50/20 border border-blue-200/30 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Distribution Batch Summary for {selectedRep?.name || "Representative"}
                </h3>
              </div>
              <span className="text-xs text-blue-600 font-medium">
                {batchSummary.itemsList.length} product size(s) selected
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 shadow-xs">
                <span className="text-xs text-slate-500 uppercase font-semibold">Total Cases</span>
                <p className="text-xl font-bold text-slate-900 mt-0.5">
                  {batchSummary.totalPackets.toLocaleString()}
                </p>
                <span className="text-[11px] text-slate-500">cases</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 shadow-xs">
                <span className="text-xs text-slate-500 uppercase font-semibold">Total Bottles</span>
                <p className="text-xl font-bold text-blue-600 mt-0.5">
                  {batchSummary.totalBottles.toLocaleString()}
                </p>
                <span className="text-[11px] text-slate-500">units</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 shadow-xs ring-2 ring-blue-500/20">
                <span className="text-xs text-blue-600 uppercase font-bold">Total Volume (Liters)</span>
                <p className="text-xl font-extrabold text-blue-600 mt-0.5">
                  {batchSummary.totalLiters.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                </p>
                <span className="text-[11px] text-blue-600 font-medium">Liters dispatched</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 shadow-xs">
                <span className="text-xs text-slate-500 uppercase font-semibold">Consignment Value</span>
                <p className="text-xl font-bold text-slate-900 mt-0.5">
                  {batchSummary.totalValueETB.toLocaleString()}
                </p>
                <span className="text-[11px] text-slate-500">ETB</span>
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-3 border-t border-slate-100">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
              <span>
                Dispatching automatically decrements available warehouse inventory in Supabase.
              </span>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  const resetQty = {};
                  productTypes.forEach((p) => {
                    resetQty[p.id] = "";
                  });
                  setQuantities(resetQty);
                  setFormError("");
                }}
                className="w-full sm:w-auto px-4 py-2.5 text-sm font-medium text-slate-600 bg-white border border-slate-600 rounded-xl hover:bg-slate-50 transition-colors"
              >
                Clear
              </button>
              <button
                type="submit"
                disabled={isSubmitting || batchSummary.totalPackets <= 0}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-slate-900 bg-blue-600 rounded-xl hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 transition-all shadow-lg shadow-blue-600/25"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processing Distribution...</span>
                  </>
                ) : (
                  <>
                    <Truck className="w-4 h-4" />
                    <span>Confirm &amp; Distribute Stock</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* SECTION 2: Stock Distribution History Log */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="p-5 border-b border-slate-100 bg-slate-50/70 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-600" />
              <span>Distribution History Log</span>
              <span className="text-xs font-normal text-slate-600 bg-white px-2.5 py-0.5 rounded-full">
                {filteredHistory.length} distribution records
              </span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Historical ledger of water bottles dispatched to sales representatives.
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
                placeholder="Search sales rep, storekeeper..."
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 border border-slate-600 rounded-lg text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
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

            {/* Filter by Sales Rep */}
            <select
              value={repFilter}
              onChange={(e) => setRepFilter(e.target.value)}
              className="px-3 py-1.5 text-sm border border-slate-600 rounded-lg bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Sales Representatives</option>
              {salesReps.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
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
                  Dispatch Date &amp; Time
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Sales Representative
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Items Assigned
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Total Volume
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Authorized By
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
                      <div className="h-4 w-32 bg-white rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-5 w-40 bg-white rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-16 bg-white rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-28 bg-white rounded" />
                    </td>
                  </tr>
                ))
              ) : filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-10 text-center text-slate-500 text-sm">
                    <div className="max-w-sm mx-auto flex flex-col items-center">
                      <div className="p-3 bg-white text-slate-500 rounded-full mb-2">
                        <Truck className="w-6 h-6" />
                      </div>
                      <p className="font-semibold text-slate-900">No stock distributions recorded yet</p>
                      <p className="text-xs text-slate-600 mt-1">
                        {historySearch || repFilter !== "all"
                          ? "No distribution logs match your search filters."
                          : "Use the form above to assign water bottles to a sales representative."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredHistory.map((dist) => {
                  const rep = dist.sales_rep;
                  const keeper = dist.keeper;
                  const items = dist.distribution_items || [];

                  let totalLiters = 0;
                  let totalPackets = 0;

                  items.forEach((it) => {
                    const count = it.packet_count || 0;
                    const prod = it.product_types;
                    const bpp = prod?.bottles_per_packet || 1;
                    const lpb = parseLitersPerBottle(prod?.size_name);
                    totalPackets += count;
                    totalLiters += count * bpp * lpb;
                  });

                  return (
                    <tr key={dist.id} className="hover:bg-slate-50/30 transition-colors">
                      {/* Date & Time */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2 text-slate-900">
                          <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
                          <span className="font-medium">
                            {new Date(dist.distribution_date).toLocaleDateString()}
                          </span>
                          <span className="text-xs text-slate-500 font-mono">
                            {new Date(dist.distribution_date).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      </td>

                      {/* Sales Rep */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                          <UserCheck className="w-4 h-4 text-blue-600" />
                          <span>{rep?.name || <span className="text-slate-500 italic">Unknown Rep</span>}</span>
                        </div>
                        {rep?.phone && (
                          <div className="text-xs text-slate-500 font-mono flex items-center gap-1 mt-0.5">
                            <Phone className="w-3 h-3 text-slate-500" />
                            <span>{rep.phone}</span>
                          </div>
                        )}
                      </td>

                      {/* Items Assigned */}
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          {items.length === 0 ? (
                            <span className="text-xs text-slate-500 italic">No line items</span>
                          ) : (
                            items.map((it) => (
                              <span
                                key={it.id}
                                className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-blue-900/30 text-blue-600 border border-blue-800/50"
                              >
                                {it.packet_count} × {formatSizeName(it.product_types?.size_name || "Pack")}
                              </span>
                            ))
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-1 font-mono">
                          Total: {totalPackets} case(s)
                        </div>
                      </td>

                      {/* Total Volume */}
                      <td className="px-6 py-4 whitespace-nowrap font-bold text-cyan-400">
                        {totalLiters.toLocaleString(undefined, { maximumFractionDigits: 1 })} L
                      </td>

                      {/* Authorized Storekeeper */}
                      <td className="px-6 py-4 whitespace-nowrap text-slate-600">
                        <div className="font-medium text-sm">
                          {keeper?.name || <span className="text-slate-500 italic">Storekeeper</span>}
                        </div>
                        <span className="text-[11px] text-slate-500">Warehouse Staff</span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Showing {filteredHistory.length} distribution log(s)</span>
          <span className="font-mono">Supabase distributions &amp; distribution_items</span>
        </div>
      </div>
    </div>
  );
}



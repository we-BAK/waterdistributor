import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Package,
  Droplets,
  Calendar,
  Clock,
  User,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Search,
  Filter,
  Layers,
  ArrowLeft,
  ArrowRight,
  TrendingUp,
  Tag,
  ShieldCheck,
  Phone,
  Truck,
  Sparkles,
  Info,
} from "lucide-react";
import {
  fetchActiveSalesReps,
  fetchAssignedStock,
} from "../../api/salesService";
import { parseLitersPerBottle } from "../../api/inventoryService";

// Helper to format bottle size labels nicely
const formatSizeName = (sizeName) => {
  if (!sizeName) return "";
  const s = sizeName.trim();
  if (s === "1/2L") return "500ml (1/2L)";
  if (s === "1/4L") return "250ml (1/4L)";
  return s;
};

export default function AssignedStock({ onBack }) {
  const navigate = useNavigate();
  // Sales Reps & active rep state
  const [salesReps, setSalesReps] = useState([]);
  const [selectedRepId, setSelectedRepId] = useState("");

  // Assigned stock data
  const [stockData, setStockData] = useState({
    rep: null,
    summary: { totalCases: 0, totalBottles: 0, totalLiters: 0, totalValueETB: 0, totalBatches: 0 },
    categories: [],
    batches: [],
  });

  // UI state
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // History filters
  const [duration, setDuration] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Initial load
  useEffect(() => {
    loadRepsAndStock();
  }, []);

  const loadRepsAndStock = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const reps = await fetchActiveSalesReps();
      setSalesReps(reps);

      let currentRepId = selectedRepId;
      if (!currentRepId && reps.length > 0) {
        currentRepId = reps[0].id;
        setSelectedRepId(currentRepId);
      }

      if (currentRepId) {
        const data = await fetchAssignedStock(currentRepId);
        setStockData(data);
      }
    } catch (err) {
      console.error("Failed to load assigned stock:", err);
      setErrorMessage("Could not connect to database. Please check connection.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // When rep changes
  const handleRepChange = async (repId) => {
    setSelectedRepId(repId);
    setLoading(true);
    try {
      const data = await fetchAssignedStock(repId);
      setStockData(data);
    } catch (err) {
      console.error("Failed to fetch rep stock:", err);
      setErrorMessage("Failed to load assigned stock for this representative.");
    } finally {
      setLoading(false);
    }
  };

  // Filtered batches for history log
  const filteredBatches = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    return (stockData.batches || []).filter((batch) => {
      const batchDate = new Date(batch.distribution_date);
      const batchDateStr = batch.distribution_date?.split("T")[0];

      // Duration filter
      let matchesDuration = true;
      if (duration === "today") {
        matchesDuration = batchDateStr === todayStr;
      } else if (duration === "weekly") {
        matchesDuration = batchDate >= sevenDaysAgo;
      }

      // Search filter
      const keeperName = batch.keeper?.name || "";
      const matchesSearch =
        searchQuery === "" ||
        keeperName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        batchDateStr.includes(searchQuery);

      return matchesDuration && matchesSearch;
    });
  }, [stockData.batches, duration, searchQuery]);

  return (
    <div
      className={
        onBack
          ? "space-y-6 font-sans text-slate-900"
          : "w-full max-w-7xl mx-auto space-y-6 p-4 sm:p-6 pb-16 font-sans text-slate-900"
      }
    >
      {/* Top Header & Representative Selector */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-start sm:items-center gap-3">
          <button
            type="button"
            onClick={() => (onBack ? onBack() : navigate("/Sales"))}
            className="inline-flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-xl hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition-all shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </button>
          <div>
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-sky-50 text-sky-700 border border-sky-100">
                <Package className="w-5 h-5" />
              </span>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                  የተቀበሉ ቦታሎች (Assigned Stock)
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Exact quantity, categories, and volume of water bottles assigned to you by the warehouse storekeeper.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Representative Selector & Refresh */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
            <User className="w-4 h-4 text-sky-700 shrink-0" />
            <label htmlFor="repSelect" className="text-xs font-semibold text-slate-600 shrink-0">
              Representative:
            </label>
            <select
              id="repSelect"
              value={selectedRepId}
              onChange={(e) => handleRepChange(e.target.value)}
              className="text-sm font-bold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
            >
              {salesReps.map((rep) => (
                <option key={rep.id} value={rep.id}>
                  {rep.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => loadRepsAndStock(true)}
            disabled={refreshing}
            className="inline-flex cursor-pointer items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-700 rounded-xl shadow-sm hover:bg-sky-600 disabled:opacity-50 transition-colors"
            title="Refresh Assigned Stock"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Representative Profile Card Banner */}
      {stockData.rep && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50 to-cyan-50 border border-blue-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-blue-600 text-slate-900 font-bold flex items-center justify-center text-sm shadow-sm">
              {stockData.rep.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-gray-900 text-base">
                  {stockData.rep.name}
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                  Active Sales Rep
                </span>
              </div>
              <div className="text-xs text-gray-500 flex items-center gap-3 mt-0.5">
                <span className="flex items-center gap-1 font-mono">
                  <Phone className="w-3 h-3 text-gray-400" />
                  {stockData.rep.phone || "No phone"}
                </span>
                <span>•</span>
                <span>{stockData.summary.totalBatches} warehouse dispatches received</span>
              </div>
            </div>
          </div>
          <div className="text-xs text-blue-700 font-medium bg-blue-100/70 border border-blue-200 px-3 py-1.5 rounded-lg self-start sm:self-auto">
            Live Field Inventory Status
          </div>
        </div>
      )}

      {/* Quick Status KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Card 1: Total Cases */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Total Cases in Hand
            </p>
            <p className="text-xs text-gray-400">የተቀበሉት ጠቅላላ ካርቶን</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">
              {stockData.summary.totalCases.toLocaleString()}
            </p>
            <span className="text-xs text-gray-400">cases on hand</span>
          </div>
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
            <Package className="w-6 h-6" />
          </div>
        </div>

        {/* Card 2: Total Individual Bottles */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Total Bottles
            </p>
            <p className="text-xs text-gray-400">ጠቅላላ ጠርሙሶች</p>
            <p className="text-2xl font-bold text-indigo-600 mt-1">
              {stockData.summary.totalBottles.toLocaleString()}
            </p>
            <span className="text-xs text-gray-400">single bottle units</span>
          </div>
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
            <Layers className="w-6 h-6" />
          </div>
        </div>

        {/* Card 3: Total Liters Volume */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Total Water Volume
            </p>
            <p className="text-xs text-gray-400">ጠቅላላ ሊትር</p>
            <p className="text-2xl font-bold text-cyan-600 mt-1">
              {stockData.summary.totalLiters.toLocaleString(undefined, { maximumFractionDigits: 1 })}
            </p>
            <span className="text-xs text-gray-400">Liters in possession</span>
          </div>
          <div className="p-3 bg-cyan-50 text-cyan-600 rounded-xl">
            <Droplets className="w-6 h-6" />
          </div>
        </div>

        {/* Card 4: Estimated Value */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Consignment Value
            </p>
            <p className="text-xs text-gray-400">ጠቅላላ ዋጋ (ብር)</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">
              {stockData.summary.totalValueETB.toLocaleString()}
            </p>
            <span className="text-xs text-gray-400">ETB (assigned rate)</span>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* SECTION 1: Current Assigned Stock Table */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 bg-gray-50/80 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <Package className="w-5 h-5 text-blue-600" />
              <span>ቀሪ የውሃ ጠርሙሶች (Current Assigned Stock on Hand)</span>
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Breakdown of bottle categories currently in your possession for sales distribution.
            </p>
          </div>
          <span className="text-xs font-mono text-gray-600 bg-gray-200/80 px-2.5 py-1 rounded-full self-start sm:self-auto">
            {stockData.categories.filter((c) => c.onHandCases > 0).length} category sizes with stock
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold uppercase tracking-wider text-gray-500">
                <th scope="col" className="px-6 py-3.5">
                  Bottle Size / Type (አይነት)
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Packaging
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Total Dispatched (የተረከቡት)
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Sold (የተሸጡ)
                </th>
                <th scope="col" className="px-6 py-3.5">
                  On Hand Cases (ቀሪ ካርቶን)
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Bottle Units (ጠቅላላ ጠርሙስ)
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Volume (ሊትር)
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Unit Rate (የአንዱ ዋጋ)
                </th>
                <th scope="col" className="px-6 py-3.5 text-right">
                  Total Amount (ጠቅላላ ብር)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-sm">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="px-6 py-4">
                      <div className="h-5 w-24 bg-gray-200 rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-20 bg-gray-200 rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-5 w-16 bg-gray-200 rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-5 w-16 bg-gray-200 rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-6 w-20 bg-gray-200 rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-5 w-20 bg-gray-200 rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-5 w-16 bg-gray-200 rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-5 w-20 bg-gray-200 rounded" />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="h-6 w-24 bg-gray-200 rounded ml-auto" />
                    </td>
                  </tr>
                ))
              ) : stockData.categories.length === 0 ? (
                <tr>
                  <td colSpan="9" className="px-6 py-10 text-center text-gray-500 text-sm">
                    No bottle categories found.
                  </td>
                </tr>
              ) : (
                stockData.categories.map((cat) => {
                  const hasStock = cat.onHandCases > 0;

                  return (
                    <tr
                      key={cat.productId}
                      className={`hover:bg-gray-50/80 transition-colors ${
                        hasStock ? "bg-white" : "bg-gray-50/30 text-gray-400"
                      }`}
                    >
                      {/* Bottle Category */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs border ${
                              hasStock
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : "bg-gray-100 text-gray-400 border-gray-200"
                            }`}
                          >
                            {cat.sizeName}
                          </div>
                          <div>
                            <span className={`font-semibold ${hasStock ? "text-gray-900" : "text-gray-500"}`}>
                              {formatSizeName(cat.sizeName)}
                            </span>
                            <div className="text-[11px] text-gray-400">
                              ~{cat.litersPerBottle} L per bottle
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Packaging */}
                      <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-600">
                        {cat.bottlesPerPacket} bottles / case
                      </td>

                      {/* Total Dispatched */}
                      <td className="px-6 py-4 whitespace-nowrap font-medium text-gray-700">
                        {cat.distributedCases.toLocaleString()} cases
                      </td>

                      {/* Sold */}
                      <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                        {cat.soldCases.toLocaleString()} cases
                      </td>

                      {/* On Hand Cases */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        {hasStock ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-300">
                            <span className="w-2 h-2 rounded-full bg-blue-600" />
                            {cat.onHandCases.toLocaleString()} cases
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-500">
                            0 cases
                          </span>
                        )}
                      </td>

                      {/* Bottle Units */}
                      <td className="px-6 py-4 whitespace-nowrap font-mono text-gray-900 font-semibold">
                        {cat.onHandBottles.toLocaleString()} bottles
                      </td>

                      {/* Volume in Liters */}
                      <td className="px-6 py-4 whitespace-nowrap font-bold text-cyan-700">
                        {cat.volumeLiters.toLocaleString(undefined, { maximumFractionDigits: 1 })} L
                      </td>

                      {/* Unit Rate */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <span className="font-semibold text-gray-900">
                            {cat.ratePerPacket} ETB
                          </span>
                          {cat.isSpecialRate && (
                            <span
                              className="inline-flex items-center p-0.5 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded"
                              title="Special out-of-town rate set by owner"
                            >
                              Special
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-gray-400">per case</span>
                      </td>

                      {/* Total Amount */}
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <span className="font-extrabold text-emerald-700 text-base">
                          {cat.categoryValue.toLocaleString()} ETB
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {/* Table Footer Totals */}
            <tfoot>
              <tr className="bg-gray-100/80 border-t-2 border-gray-300 font-bold text-gray-900 text-sm">
                <td className="px-6 py-4" colSpan={4}>
                  ጠቅላላ ድምር (Grand Totals On Hand):
                </td>
                <td className="px-6 py-4 text-blue-800">
                  {stockData.summary.totalCases.toLocaleString()} cases
                </td>
                <td className="px-6 py-4 font-mono">
                  {stockData.summary.totalBottles.toLocaleString()} bottles
                </td>
                <td className="px-6 py-4 text-cyan-800">
                  {stockData.summary.totalLiters.toLocaleString(undefined, { maximumFractionDigits: 1 })} L
                </td>
                <td className="px-6 py-4 text-gray-400">—</td>
                <td className="px-6 py-4 text-right text-emerald-800 text-base">
                  {stockData.summary.totalValueETB.toLocaleString()} ETB
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* SECTION 2: Warehouse Dispatch Receipts & History */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-gray-200 bg-gray-50/80 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-indigo-600" />
              <span>የተረከቡበት ታሪክ (Warehouse Dispatches &amp; Delivery Log)</span>
              <span className="text-xs font-normal text-gray-500 bg-gray-200/80 px-2.5 py-0.5 rounded-full">
                {filteredBatches.length} dispatch deliveries
              </span>
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Historical ledger of physical stock handovers from the warehouse storekeeper.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Search Input */}
            <div className="relative rounded-lg shadow-sm min-w-[200px]">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                placeholder="Search storekeeper, date..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              />
            </div>

            {/* Duration Filter */}
            <select
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="today">Today (ዛሬ)</option>
              <option value="weekly">This Week (የዚህ ሳምንት)</option>
              <option value="all">All Time (ሁሉም ጊዜ)</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold uppercase tracking-wider text-gray-500">
                <th scope="col" className="px-6 py-3.5">
                  Delivery Date &amp; Time (ቀን)
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Authorized Storekeeper (ያስረከበው ሰው)
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Categories &amp; Quantity Received (የተረከቡት መጠን)
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Total Cases
                </th>
                <th scope="col" className="px-6 py-3.5">
                  Batch Volume (ሊትር)
                </th>
                <th scope="col" className="px-6 py-3.5 text-right">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-sm">
              {loading ? (
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="px-6 py-4">
                      <div className="h-4 w-28 bg-gray-200 rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-32 bg-gray-200 rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-5 w-40 bg-gray-200 rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-16 bg-gray-200 rounded" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-16 bg-gray-200 rounded" />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="h-6 w-20 bg-gray-200 rounded ml-auto" />
                    </td>
                  </tr>
                ))
              ) : filteredBatches.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-10 text-center text-gray-500 text-sm">
                    <div className="max-w-sm mx-auto flex flex-col items-center">
                      <div className="p-3 bg-gray-100 text-gray-400 rounded-full mb-2">
                        <Truck className="w-6 h-6" />
                      </div>
                      <p className="font-semibold text-gray-900">
                        No delivery records found for this period
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        በዚህ ጊዜ ምንም የተረከቡት መዝገብ አልተገኘም።
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredBatches.map((batch) => {
                  const keeper = batch.keeper;
                  const items = batch.distribution_items || [];

                  let batchCases = 0;
                  let batchLiters = 0;

                  items.forEach((it) => {
                    const count = it.packet_count || 0;
                    const prod = it.product_types;
                    const bpp = prod?.bottles_per_packet || 1;
                    const lpb = parseLitersPerBottle(prod?.size_name);
                    batchCases += count;
                    batchLiters += count * bpp * lpb;
                  });

                  return (
                    <tr key={batch.id} className="hover:bg-gray-50/70 transition-colors">
                      {/* Date & Time */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2 text-gray-900">
                          <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
                          <span className="font-semibold">
                            {new Date(batch.distribution_date).toLocaleDateString()}
                          </span>
                          <span className="text-xs text-gray-400 font-mono">
                            {new Date(batch.distribution_date).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      </td>

                      {/* Storekeeper */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-medium text-gray-900">
                          {keeper?.name || <span className="text-gray-400 italic">Warehouse Storekeeper</span>}
                        </div>
                        {keeper?.phone && (
                          <div className="text-xs text-gray-400 font-mono flex items-center gap-1 mt-0.5">
                            <Phone className="w-3 h-3 text-gray-400" />
                            <span>{keeper.phone}</span>
                          </div>
                        )}
                      </td>

                      {/* Items Received in that Delivery */}
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          {items.length === 0 ? (
                            <span className="text-xs text-gray-400 italic">No line items</span>
                          ) : (
                            items.map((it) => (
                              <span
                                key={it.id}
                                className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200"
                              >
                                {it.packet_count} × {formatSizeName(it.product_types?.size_name || "Pack")}
                              </span>
                            ))
                          )}
                        </div>
                      </td>

                      {/* Total Cases */}
                      <td className="px-6 py-4 whitespace-nowrap font-bold text-gray-900">
                        {batchCases.toLocaleString()} cases
                      </td>

                      {/* Batch Volume */}
                      <td className="px-6 py-4 whitespace-nowrap font-bold text-cyan-700">
                        {batchLiters.toLocaleString(undefined, { maximumFractionDigits: 1 })} L
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Received</span>
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-200 flex items-center justify-between text-xs text-gray-500">
          <span>Showing {filteredBatches.length} dispatch delivery log(s)</span>
          <span className="font-mono">Live Supabase Sync</span>
        </div>
      </div>
    </div>
  );
}




import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import {
  Truck,
  ArrowLeft,
  RefreshCw,
  Search,
  Calendar,
  Filter,
  User,
  Package,
  Milk,
  DollarSign,
  Layers,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { fetchDistributionHistory } from "../api/inventoryService";
import { fetchActiveSalesReps } from "../api/salesService";

const DistributionHistory = () => {
  const navigate = useNavigate();
  const outletCtx = useOutletContext();
  const user = outletCtx?.user;
  const isSalesRole = user?.role?.trim().toLowerCase() === "sales";

  // Data states
  const [distributions, setDistributions] = useState([]);
  const [salesReps, setSalesReps] = useState([]);
  const [selectedRep, setSelectedRep] = useState(isSalesRole && user?.id ? user.id : "all");

  // Filter & Search states
  const [timeFilter, setTimeFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  // UI states
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Load Sales Reps (if not restricted to single sales rep)
  useEffect(() => {
    const loadReps = async () => {
      try {
        const reps = await fetchActiveSalesReps();
        setSalesReps(reps || []);
      } catch (e) {
        console.warn("Could not load sales reps:", e);
      }
    };
    loadReps();
  }, []);

  // Set default rep if user is Sales
  useEffect(() => {
    if (isSalesRole && user?.id) {
      setSelectedRep(user.id);
    }
  }, [isSalesRole, user]);

  // Load Distribution History from Supabase
  const loadHistory = async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const targetRepId = isSalesRole && user?.id ? user.id : selectedRep !== "all" ? selectedRep : null;
      const data = await fetchDistributionHistory(200, targetRepId);
      setDistributions(data || []);
    } catch (err) {
      console.error("Failed to load distribution history:", err);
      setError("የተላለፉ እቃዎች ታሪክን ማምጣት አልተቻለም (Failed to load distribution history from database).");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [selectedRep]);

  // Flatten distribution batches into individual item rows
  const flattenedRows = useMemo(() => {
    const rows = [];
    (distributions || []).forEach((dist) => {
      const repName = dist.sales_rep?.name || "የሽያጭ ሰራተኛ (Sales Rep)";
      const repPhone = dist.sales_rep?.phone || "";
      const keeperName = dist.keeper?.name || "መጋዘን ኃላፊ (Storekeeper)";
      const rawDate = dist.distribution_date ? new Date(dist.distribution_date) : new Date(0);
      const dateStr = dist.distribution_date
        ? new Date(dist.distribution_date).toLocaleDateString()
        : "-";
      const timeStr = dist.distribution_date
        ? new Date(dist.distribution_date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : "";

      const items = dist.distribution_items || [];
      if (items.length === 0) {
        rows.push({
          id: `${dist.id}-empty`,
          distId: dist.id,
          repName,
          repPhone,
          keeperName,
          category: "General",
          quantity: 0,
          bottlesPerPacket: 1,
          totalBottles: 0,
          unitPrice: 0,
          totalValue: 0,
          date: dateStr,
          time: timeStr,
          rawDate,
          notes: dist.notes || "",
        });
      } else {
        items.forEach((item) => {
          const prod = item.product_types || {};
          const size = prod.size_name || "Standard";
          const categoryLabel =
            size === "1/2L" ? "500ml (1/2L)" : size === "1/4L" ? "250ml (1/4L)" : size;
          const qty = item.packet_count || 0;
          const bottlesPerPacket = prod.bottles_per_packet || 1;
          const totalBottles = qty * bottlesPerPacket;
          const unitPrice = prod.base_price_per_packet || 0;
          const totalValue = qty * unitPrice;

          rows.push({
            id: `${dist.id}-${item.id}`,
            distId: dist.id,
            repName,
            repPhone,
            keeperName,
            category: categoryLabel,
            sizeName: size,
            quantity: qty,
            bottlesPerPacket,
            totalBottles,
            unitPrice,
            totalValue,
            date: dateStr,
            time: timeStr,
            rawDate,
            notes: dist.notes || "",
          });
        });
      }
    });
    return rows;
  }, [distributions]);

  // Filter rows based on time and search
  const filteredRows = useMemo(() => {
    const now = new Date();
    const todayStr = now.toDateString();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    return flattenedRows.filter((row) => {
      // Timeframe filter
      let matchesTime = true;
      if (timeFilter === "today") {
        matchesTime = row.rawDate.toDateString() === todayStr;
      } else if (timeFilter === "weekly") {
        matchesTime = row.rawDate >= sevenDaysAgo;
      } else if (timeFilter === "monthly") {
        matchesTime = row.rawDate >= thirtyDaysAgo;
      }

      // Search filter
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        row.repName.toLowerCase().includes(q) ||
        row.keeperName.toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q) ||
        row.date.includes(q);

      return matchesTime && matchesSearch;
    });
  }, [flattenedRows, timeFilter, searchQuery]);

  // Aggregate Metrics
  const totalCases = filteredRows.reduce((sum, item) => sum + item.quantity, 0);
  const totalBottles = filteredRows.reduce((sum, item) => sum + item.totalBottles, 0);
  const totalDistributionValue = filteredRows.reduce((sum, item) => sum + item.totalValue, 0);
  const uniqueDistributions = new Set(filteredRows.map((r) => r.distId)).size;

  return (
    <div className="space-y-6 max-w-7xl mx-auto font-sans p-2 sm:p-4">
      {/* Top Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          {!isSalesRole && (
            <button
              type="button"
              onClick={() => navigate("/StockKeeper")}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all"
              title="Back to Dashboard"
            >
              <ArrowLeft size={16} />
              <span>ወደ ዳሽቦርድ</span>
            </button>
          )}
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Truck className="text-blue-600" size={24} />
              🚚 ለሴልስ የተላለፈ ታሪክ (Distribution History to Sales)
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {isSalesRole
                ? "ከመጋዘን ለእርስዎ የተሰጡ የውሃ እቃዎች ሙሉ ታሪክ (Warehouse dispatches received by you)"
                : "ከመጋዘን ለሽያጭ ሰራተኞች የተላለፉ እቃዎች የቀጥታ ታሪክ (Warehouse dispatches handed over to sales reps)"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => loadHistory(true)}
          disabled={loading || refreshing}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-95 disabled:opacity-50 rounded-xl shadow-sm transition-all self-start sm:self-auto"
        >
          <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
          <span>{refreshing ? "እያደሰ ነው..." : "ያድሱ (Refresh)"}</span>
        </button>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Cases Dispatched */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              የተላለፈ ካርቶን (Dispatched Cases)
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {totalCases.toLocaleString()}
              <span className="text-xs font-normal text-slate-500 ml-1">ደርዘን/ካርቶን</span>
            </p>
            <p className="text-xs text-slate-400 mt-1">{filteredRows.length} የዝውውር መስመሮች</p>
          </div>
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
            <Package size={24} />
          </div>
        </div>

        {/* Total Bottles */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              ጠቅላላ ቦታል (Total Bottles)
            </p>
            <p className="text-2xl font-extrabold text-indigo-600 mt-1">
              {totalBottles.toLocaleString()}
              <span className="text-xs font-normal text-slate-500 ml-1">ነጠላ ቦታል</span>
            </p>
            <p className="text-xs text-slate-400 mt-1">ለሽያጭ የተሰጠ</p>
          </div>
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
            <Milk size={24} />
          </div>
        </div>

        {/* Total Consignment Value */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              ጠቅላላ የተላከ ዋጋ (Total Value)
            </p>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1">
              {totalDistributionValue.toLocaleString()}
              <span className="text-xs font-normal text-emerald-600 ml-1">ETB</span>
            </p>
            <p className="text-xs text-slate-400 mt-1">የተሰጠ እቃ ግምት</p>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <DollarSign size={24} />
          </div>
        </div>

        {/* Total Dispatches / Batches */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              የዝውውር ብዛት (Dispatch Events)
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {uniqueDistributions.toLocaleString()}
              <span className="text-xs font-normal text-slate-500 ml-1">ጊዜያት</span>
            </p>
            <p className="text-xs text-slate-400 mt-1">የተመዘገቡ ርክክቦች</p>
          </div>
          <div className="p-3 bg-purple-50 text-purple-600 rounded-xl">
            <Layers size={24} />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="ፈልግ (በስም፣ በመጠን፣ ወይም በቀን)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50 focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Sales Rep Selector (only show if not restricted or has multiple reps) */}
          {!isSalesRole && (
            <div className="flex items-center gap-2">
              <User size={16} className="text-slate-500" />
              <select
                value={selectedRep}
                onChange={(e) => setSelectedRep(e.target.value)}
                className="border border-slate-200 rounded-xl px-3 py-2 text-sm bg-slate-50 font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">ሁሉም ሻጮች (All Sales Reps)</option>
                {salesReps.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Timeframe Filter Buttons */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setTimeFilter("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                timeFilter === "all" ? "bg-white text-blue-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ሁሉም (All)
            </button>
            <button
              type="button"
              onClick={() => setTimeFilter("today")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                timeFilter === "today" ? "bg-white text-blue-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ዛሬ (Today)
            </button>
            <button
              type="button"
              onClick={() => setTimeFilter("weekly")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                timeFilter === "weekly" ? "bg-white text-blue-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ይህ ሳምንት (Week)
            </button>
            <button
              type="button"
              onClick={() => setTimeFilter("monthly")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                timeFilter === "monthly" ? "bg-white text-blue-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ይህ ወር (Month)
            </button>
          </div>
        </div>
      </div>

      {/* Error message */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button
            onClick={() => loadHistory(true)}
            className="px-3 py-1 bg-red-600 text-white rounded-lg text-xs font-semibold hover:bg-red-700"
          >
            እንደገና ሞክር (Retry)
          </button>
        </div>
      )}

      {/* Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              የተላለፉ እቃዎች ዝርዝር ሰንጠረዥ (Dispatched Stock Breakdown)
            </h2>
            <p className="text-xs text-slate-500">
              ከመጋዘን የተሰጡ የውሃ ካርቶኖችና ጠቅላላ ዋጋ ዝርዝር (Live Supabase Database Sync)
            </p>
          </div>
          <div className="text-xs text-slate-400 flex items-center gap-1">
            <Clock size={14} />
            {filteredRows.length} የተመዘገቡ መስመሮች
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 text-xs font-bold uppercase tracking-wider border-b border-slate-200">
                <th className="py-3.5 px-4 text-center w-14">ተ.ቁ</th>
                <th className="py-3.5 px-4">የተረካቢ ስም (Sales Rep)</th>
                <th className="py-3.5 px-4">የውሃ መጠን (Size)</th>
                <th className="py-3.5 px-4 text-right">የተላከ ብዛት (Cases)</th>
                <th className="py-3.5 px-4 text-right">ጠቅላላ ቦታል</th>
                <th className="py-3.5 px-4 text-right">የአንዱ ዋጋ</th>
                <th className="py-3.5 px-4 text-right">አጠቃላይ ዋጋ (Total)</th>
                <th className="py-3.5 px-4">ያስረከበው ሰራተኛ (Storekeeper)</th>
                <th className="py-3.5 px-4 text-center">ቀን (Date)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <RefreshCw size={24} className="animate-spin text-blue-600" />
                      <span>የተላለፉ እቃዎች መረጃ እየተጫነ ነው (Loading distribution history)...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-slate-500">
                    ምንም የተላለፈ እቃ ታሪክ አልተገኘም (No distribution records found for this period).
                  </td>
                </tr>
              ) : (
                filteredRows.map((item, index) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-4 text-center font-medium text-slate-400">
                      {index + 1}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      <div>
                        <span>{item.repName}</span>
                        {item.repPhone && (
                          <div className="text-[11px] text-slate-400 font-mono">
                            {item.repPhone}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-800">
                      {item.category}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                      {item.quantity.toLocaleString()}
                      <span className="text-xs font-normal text-slate-500 ml-1">ካርቶን</span>
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-600 font-medium">
                      {item.totalBottles.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-700">
                      {item.unitPrice.toLocaleString()} ETB
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-emerald-700">
                      {item.totalValue.toLocaleString()} ETB
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 text-xs">
                      {item.keeperName}
                    </td>
                    <td className="py-3.5 px-4 text-center text-xs text-slate-500">
                      <div>{item.date}</div>
                      {item.time && <div className="text-[10px] text-slate-400">{item.time}</div>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {filteredRows.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100/80 font-bold text-slate-900 border-t-2 border-slate-200 text-sm">
                  <td colSpan="3" className="py-4 px-4 text-slate-800 uppercase tracking-wide">
                    ጠቅላላ ድምር (Grand Total)
                  </td>
                  <td className="py-4 px-4 text-right text-blue-700 font-extrabold text-base">
                    {totalCases.toLocaleString()} ካርቶን
                  </td>
                  <td className="py-4 px-4 text-right text-slate-800">
                    {totalBottles.toLocaleString()} ቦታል
                  </td>
                  <td className="py-4 px-4 text-right text-slate-500">-</td>
                  <td className="py-4 px-4 text-right text-emerald-700 font-extrabold text-base">
                    {totalDistributionValue.toLocaleString()} ETB
                  </td>
                  <td colSpan="2" className="py-4 px-4 text-center text-xs text-slate-500">
                    {uniqueDistributions} ርክክቦች
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};

export default DistributionHistory;

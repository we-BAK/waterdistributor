import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import {
  BarChart3,
  ArrowLeft,
  RefreshCw,
  Search,
  Filter,
  User,
  Package,
  Milk,
  DollarSign,
  Calendar,
  Layers,
  Clock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { fetchSalesHistoryByRep, fetchActiveSalesReps } from "../../api/salesService";

const formatSizeName = (sizeName) => {
  if (!sizeName) return "Standard";
  const s = sizeName.trim();
  if (s === "1/2L") return "500ml (1/2L)";
  if (s === "1/4L") return "250ml (1/4L)";
  return s;
};

export default function SellingHistory({ onBack }) {
  const navigate = useNavigate();
  const outletCtx = useOutletContext();
  const currentUser = outletCtx?.user;
  const isSalesRole = currentUser?.role?.trim().toLowerCase() === "sales";

  // Data states
  const [sales, setSales] = useState([]);
  const [salesReps, setSalesReps] = useState([]);
  const [selectedRepId, setSelectedRepId] = useState(
    isSalesRole && currentUser?.id ? currentUser.id : "all"
  );

  // Filter & Search states
  const [filter, setFilter] = useState("all"); // Default to "all" so records are ALWAYS visible
  const [searchQuery, setSearchQuery] = useState("");

  // UI states
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Load Sales Reps for filter dropdown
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

  // Sync default rep with logged-in user if role is Sales
  useEffect(() => {
    if (isSalesRole && currentUser?.id) {
      setSelectedRepId(currentUser.id);
    }
  }, [isSalesRole, currentUser]);

  // Load Sales History from Database
  const loadHistory = async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const targetId = isSalesRole && currentUser?.id ? currentUser.id : selectedRepId;
      const data = await fetchSalesHistoryByRep(targetId);
      setSales(data || []);
    } catch (err) {
      console.error("Failed to load sales history:", err);
      setError("የሽያጭ ታሪክን ማምጣት አልተቻለም (Failed to load sales history from database).");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [selectedRepId]);

  // Flatten sales records into individual line items
  const flattenedSales = useMemo(() => {
    const rows = [];
    (sales || []).forEach((record) => {
      const repName = record.users?.name || currentUser?.name || "የሽያጭ ሰራተኛ (Sales Rep)";
      const repPhone = record.users?.phone || "";
      const rawDate = record.sale_date ? new Date(record.sale_date) : new Date(0);
      const dateStr = record.sale_date
        ? new Date(record.sale_date).toLocaleDateString()
        : "-";
      const timeStr = record.sale_date
        ? new Date(record.sale_date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : "";

      const items = record.sales_record_items || [];
      if (items.length === 0) {
        rows.push({
          id: `${record.id}-empty`,
          saleId: record.id,
          repName,
          repPhone,
          type: "General",
          quantity: 0,
          bottlesPerPacket: 1,
          totalBottles: 0,
          unitPrice: 0,
          totalPrice: Number(record.total_amount) || 0,
          date: dateStr,
          time: timeStr,
          rawDate,
          notes: record.notes || "",
        });
      } else {
        items.forEach((item) => {
          const prod = item.product_types || {};
          const size = prod.size_name || "Standard";
          const categoryLabel = formatSizeName(size);
          const qty = item.packet_count || 0;
          const bottlesPerPacket = prod.bottles_per_packet || 1;
          const totalBottles = qty * bottlesPerPacket;
          const unitPrice =
            item.unit_price_applied ?? prod.base_price_per_packet ?? 0;
          const totalPrice = qty * unitPrice;

          rows.push({
            id: `${record.id}-${item.id}`,
            saleId: record.id,
            repName,
            repPhone,
            type: categoryLabel,
            sizeName: size,
            quantity: qty,
            bottlesPerPacket,
            totalBottles,
            unitPrice,
            totalPrice,
            date: dateStr,
            time: timeStr,
            rawDate,
            notes: record.notes || "",
          });
        });
      }
    });
    return rows;
  }, [sales, currentUser]);

  // Apply time and search filters
  const filteredSales = useMemo(() => {
    const now = new Date();
    const todayStr = now.toDateString();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const yesterdayStr = yesterday.toDateString();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    return flattenedSales.filter((row) => {
      // Time filter
      let matchesTime = true;
      if (filter === "today") {
        matchesTime = row.rawDate.toDateString() === todayStr;
      } else if (filter === "yesterday") {
        matchesTime = row.rawDate.toDateString() === yesterdayStr;
      } else if (filter === "weekly") {
        matchesTime = row.rawDate >= sevenDaysAgo;
      } else if (filter === "monthly") {
        matchesTime = row.rawDate >= thirtyDaysAgo;
      }

      // Search filter
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        row.repName.toLowerCase().includes(q) ||
        row.type.toLowerCase().includes(q) ||
        row.date.includes(q) ||
        (row.notes && row.notes.toLowerCase().includes(q));

      return matchesTime && matchesSearch;
    });
  }, [flattenedSales, filter, searchQuery]);

  // Aggregate Metrics
  const totalQuantityCases = filteredSales.reduce((sum, item) => sum + item.quantity, 0);
  const totalQuantityBottles = filteredSales.reduce((sum, item) => sum + item.totalBottles, 0);
  const totalRevenue = filteredSales.reduce((sum, item) => sum + item.totalPrice, 0);
  const totalOrdersCount = new Set(filteredSales.map((r) => r.saleId)).size;

  return (
    <div
      className={
        onBack
          ? "space-y-6 font-sans text-slate-900"
          : "min-h-screen bg-gradient-to-br from-sky-50 via-slate-50 to-cyan-50 text-slate-900 space-y-6 p-4 sm:p-6 max-w-7xl mx-auto font-sans"
      }
    >
      {/* Top Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => (onBack ? onBack() : navigate("/Sales"))}
            className="inline-flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-xl hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition-all shrink-0"
          >
            <ArrowLeft size={16} />
            <span>Back to Dashboard</span>
          </button>
          <div className="p-2.5 bg-sky-50 text-sky-700 rounded-xl border border-sky-100">
            <BarChart3 size={22} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
              የሽያጭ ታሪክ (Selling History)
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {isSalesRole
                ? "በእርስዎ የተመዘገቡ የሁሉም የሽያጭ ዝውውሮች የቀጥታ ታሪክ (Your personal sales transactions from database)"
                : "የሽያጭ ሰራተኞች የቀጥታ የሽያጭ ታሪክ (Sales transactions across representatives)"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => loadHistory(true)}
          disabled={loading || refreshing}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-600 active:scale-95 disabled:opacity-50 rounded-xl shadow-sm transition-all cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
          <span>{refreshing ? "እያደሰ ነው..." : "ያድሱ (Refresh)"}</span>
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Cases Sold */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-lg flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              የተሸጡ ካርቶኖች (Total Cases)
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {totalQuantityCases.toLocaleString()}
              <span className="text-xs font-normal text-slate-500 ml-1">ደርዘን/ካርቶን</span>
            </p>
            <p className="text-xs text-slate-500 mt-1">{filteredSales.length} የሽያጭ መስመሮች</p>
          </div>
          <div className="p-3 bg-blue-500/20 text-blue-600 rounded-xl border border-blue-500/30">
            <Package size={24} />
          </div>
        </div>

        {/* Total Individual Bottles */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-lg flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              የተሸጡ ቦታሎች (Bottles Sold)
            </p>
            <p className="text-2xl font-extrabold text-blue-600 mt-1">
              {totalQuantityBottles.toLocaleString()}
              <span className="text-xs font-normal text-slate-500 ml-1">ነጠላ ቦታል</span>
            </p>
            <p className="text-xs text-slate-500 mt-1">ለደንበኞች የተሰራጨ</p>
          </div>
          <div className="p-3 bg-indigo-500/20 text-indigo-600 rounded-xl border border-indigo-500/30">
            <Milk size={24} />
          </div>
        </div>

        {/* Total Sales Revenue */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-lg flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              ጠቅላላ ገቢ (Total Revenue)
            </p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1">
              {totalRevenue.toLocaleString()}
              <span className="text-xs font-normal text-slate-500 ml-1">ETB</span>
            </p>
            <p className="text-xs text-slate-500 mt-1">የሽያጭ ገቢ</p>
          </div>
          <div className="p-3 bg-emerald-500/20 text-emerald-600 rounded-xl border border-emerald-500/30">
            <DollarSign size={24} />
          </div>
        </div>

        {/* Completed Sales Orders */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-lg flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              የሽያጭ ትዕዛዞች (Sales Orders)
            </p>
            <p className="text-2xl font-extrabold text-purple-600 mt-1">
              {totalOrdersCount.toLocaleString()}
              <span className="text-xs font-normal text-slate-500 ml-1">ትዕዛዞች</span>
            </p>
            <p className="text-xs text-slate-500 mt-1">የተመዘገቡ ግብይቶች</p>
          </div>
          <div className="p-3 bg-purple-500/20 text-purple-600 rounded-xl border border-purple-500/30">
            <Layers size={24} />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-lg flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
          <input
            type="text"
            placeholder="ፈልግ (በመጠን፣ በስም፣ ወይም በቀን)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-600 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50 placeholder-slate-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Sales Rep Selector */}
          {!isSalesRole && (
            <div className="flex items-center gap-2">
              <User size={16} className="text-slate-500" />
              <select
                value={selectedRepId}
                onChange={(e) => setSelectedRepId(e.target.value)}
                className="border border-slate-600 rounded-xl px-3 py-2 text-sm bg-slate-50 font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
          <div className="flex items-center bg-slate-50 p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                filter === "all" ? "bg-blue-600 text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-200"
              }`}
            >
              ሁሉም (All)
            </button>
            <button
              type="button"
              onClick={() => setFilter("today")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                filter === "today" ? "bg-blue-600 text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-200"
              }`}
            >
              ዛሬ (Today)
            </button>
            <button
              type="button"
              onClick={() => setFilter("yesterday")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                filter === "yesterday" ? "bg-blue-600 text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-200"
              }`}
            >
              ትናንት (Yesterday)
            </button>
            <button
              type="button"
              onClick={() => setFilter("weekly")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                filter === "weekly" ? "bg-blue-600 text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-200"
              }`}
            >
              ይህ ሳምንት (Week)
            </button>
            <button
              type="button"
              onClick={() => setFilter("monthly")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                filter === "monthly" ? "bg-blue-600 text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-200"
              }`}
            >
              ይህ ወር (Month)
            </button>
          </div>
        </div>
      </div>

      {/* Error Message Banner */}
      {error && (
        <div className="p-4 bg-red-950/50 border border-red-200/50 rounded-xl text-red-300 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button
            onClick={() => loadHistory(true)}
            className="px-3 py-1 bg-red-600 text-slate-900 rounded-lg text-xs font-semibold hover:bg-red-500 cursor-pointer"
          >
            እንደገና ሞክር (Retry)
          </button>
        </div>
      )}

      {/* Sales Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              የተመዘገቡ ሽያጮች ዝርዝር (Sales Transactions Breakdown)
            </h2>
            <p className="text-xs text-slate-600">
              በቀን እና በመጠን የተመዘገቡ የሽያጭ ዝውውሮች (Live Supabase Database Sync)
            </p>
          </div>
          <div className="text-xs text-slate-500 flex items-center gap-1">
            <Clock size={14} />
            {filteredSales.length} የተመዘገቡ መስመሮች
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 text-xs font-bold uppercase tracking-wider border-b border-slate-100">
                <th className="py-3.5 px-4 text-center w-14">ተ.ቁ</th>
                <th className="py-3.5 px-4">የውሃ መጠን (Bottle Size)</th>
                <th className="py-3.5 px-4 text-right">የተሸጠ ብዛት (Cases)</th>
                <th className="py-3.5 px-4 text-right">ቦታል በካርቶን</th>
                <th className="py-3.5 px-4 text-right">ጠቅላላ ቦታል</th>
                <th className="py-3.5 px-4 text-right">የአንዱ ዋጋ (Unit Price)</th>
                <th className="py-3.5 px-4 text-right">ጠቅላላ ገቢ (Total Revenue)</th>
                <th className="py-3.5 px-4">የሸጠው ሰራተኛ (Sales Rep)</th>
                <th className="py-3.5 px-4 text-center">ቀን (Date)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-sm text-slate-600">
              {loading ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <RefreshCw size={24} className="animate-spin text-blue-600" />
                      <span>የሽያጭ ታሪክ መረጃ እየተጫነ ነው (Loading sales records)...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredSales.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-slate-500">
                    ምንም የተመዘገበ የሽያጭ ታሪክ አልተገኘም (No sales records found for this period).
                  </td>
                </tr>
              ) : (
                filteredSales.map((item, index) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/30 transition-colors"
                  >
                    <td className="py-3.5 px-4 text-center font-medium text-slate-500">
                      {index + 1}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      {item.type}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                      {item.quantity.toLocaleString()}
                      <span className="text-xs font-normal text-slate-500 ml-1">ካርቶን</span>
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-500 font-medium">
                      {item.bottlesPerPacket}
                    </td>
                    <td className="py-3.5 px-4 text-right font-medium text-slate-900">
                      {item.totalBottles.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-600">
                      {item.unitPrice.toLocaleString()} ETB
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-emerald-600">
                      {item.totalPrice.toLocaleString()} ETB
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 text-xs">
                      <div>
                        <span className="font-medium text-slate-900">{item.repName}</span>
                        {item.repPhone && (
                          <div className="text-[11px] text-slate-500 font-mono">
                            {item.repPhone}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center text-xs text-slate-500">
                      <div>{item.date}</div>
                      {item.time && <div className="text-[10px] text-slate-500">{item.time}</div>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {filteredSales.length > 0 && (
              <tfoot>
                <tr className="bg-slate-50 font-bold text-slate-900 border-t-2 border-slate-100 text-sm">
                  <td colSpan="2" className="py-4 px-4 text-slate-900 uppercase tracking-wide">
                    ጠቅላላ ድምር (Grand Total)
                  </td>
                  <td className="py-4 px-4 text-right text-blue-600 font-extrabold text-base">
                    {totalQuantityCases.toLocaleString()} ካርቶን
                  </td>
                  <td className="py-4 px-4 text-right text-slate-500">-</td>
                  <td className="py-4 px-4 text-right text-slate-900">
                    {totalQuantityBottles.toLocaleString()} ቦታል
                  </td>
                  <td className="py-4 px-4 text-right text-slate-500">-</td>
                  <td className="py-4 px-4 text-right text-emerald-600 font-extrabold text-base">
                    {totalRevenue.toLocaleString()} ETB
                  </td>
                  <td colSpan="2" className="py-4 px-4 text-center text-xs text-slate-500">
                    {totalOrdersCount} ትዕዛዞች
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}



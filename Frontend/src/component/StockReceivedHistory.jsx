import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Package,
  ArrowLeft,
  RefreshCw,
  Search,
  Calendar,
  Filter,
  User,
  Milk,
  DollarSign,
  Layers,
  Clock,
  History,
  CheckCircle2,
} from "lucide-react";
import { fetchStockReceiptHistory } from "../api/inventoryService";

const StockReceivedHistory = ({ onBack }) => {
  const navigate = useNavigate();

  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [timeFilter, setTimeFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const loadHistory = async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const data = await fetchStockReceiptHistory(200);
      setReceipts(data || []);
    } catch (err) {
      console.error("Failed to load factory stock receipts:", err);
      setError("Failed to load factory stock receipts from database.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const flattenedRows = useMemo(() => {
    const rows = [];
    (receipts || []).forEach((receipt) => {
      const keeperName = receipt.users?.name || "Storekeeper";
      const rawDate = receipt.received_date ? new Date(receipt.received_date) : new Date(0);
      const dateStr = receipt.received_date
        ? new Date(receipt.received_date).toLocaleDateString()
        : "-";
      const timeStr = receipt.received_date
        ? new Date(receipt.received_date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : "";

      const items = receipt.stock_receipt_items || [];
      if (items.length === 0) {
        rows.push({
          id: `${receipt.id}-empty`,
          receiptId: receipt.id,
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
          notes: receipt.notes || "",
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
          const unitPrice =
            item.unit_price_per_packet ?? prod.base_price_per_packet ?? 0;
          const totalValue = qty * unitPrice;

          rows.push({
            id: `${receipt.id}-${item.id}`,
            receiptId: receipt.id,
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
            notes: receipt.notes || "",
          });
        });
      }
    });
    return rows;
  }, [receipts]);

  const filteredRows = useMemo(() => {
    const now = new Date();
    const todayStr = now.toDateString();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    return flattenedRows.filter((row) => {
      let matchesTime = true;
      if (timeFilter === "today") {
        matchesTime = row.rawDate.toDateString() === todayStr;
      } else if (timeFilter === "weekly") {
        matchesTime = row.rawDate >= sevenDaysAgo;
      } else if (timeFilter === "monthly") {
        matchesTime = row.rawDate >= thirtyDaysAgo;
      }

      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        row.keeperName.toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q) ||
        row.date.includes(q) ||
        (row.notes && row.notes.toLowerCase().includes(q));

      return matchesTime && matchesSearch;
    });
  }, [flattenedRows, timeFilter, searchQuery]);

  const totalCases = filteredRows.reduce((sum, item) => sum + item.quantity, 0);
  const totalBottles = filteredRows.reduce((sum, item) => sum + item.totalBottles, 0);
  const totalReceivedValue = filteredRows.reduce((sum, item) => sum + item.totalValue, 0);
  const uniqueBatches = new Set(filteredRows.map((r) => r.receiptId)).size;

  return (
    <div
      className={
        onBack
          ? "space-y-6 font-sans text-slate-900"
          : "min-h-screen bg-gradient-to-br from-sky-50 via-slate-50 to-cyan-50 text-slate-900 space-y-6 p-4 sm:p-6 max-w-7xl mx-auto font-sans"
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => (onBack ? onBack() : navigate("/StockKeeper"))}
            className="inline-flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-xl hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition-all"
            title="Back to Stock Keeper Dashboard"
          >
            <ArrowLeft size={16} />
            <span>Back to Dashboard</span>
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Package className="text-emerald-600" size={24} />
              📦 Stock Received History
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Direct factory delivery intake synchronized with Supabase
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => loadHistory(true)}
          disabled={loading || refreshing}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-xl shadow-lg shadow-blue-600/25 transition-all self-start sm:self-auto"
        >
          <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
          <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-lg flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Cases</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {totalCases.toLocaleString()}
              <span className="text-xs font-normal text-slate-500 ml-1">cases</span>
            </p>
            <p className="text-xs text-slate-500 mt-1">{filteredRows.length} receipt lines</p>
          </div>
          <div className="p-3 bg-blue-100 text-blue-600 rounded-xl border border-blue-200">
            <Package size={24} />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-lg flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Bottles</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {totalBottles.toLocaleString()}
              <span className="text-xs font-normal text-slate-500 ml-1">bottles</span>
            </p>
            <p className="text-xs text-slate-500 mt-1">Received from factory</p>
          </div>
          <div className="p-3 bg-indigo-100 text-indigo-600 rounded-xl border border-indigo-200">
            <Milk size={24} />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-lg flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Value</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {totalReceivedValue.toLocaleString()}
              <span className="text-xs font-normal text-slate-500 ml-1">ETB</span>
            </p>
            <p className="text-xs text-slate-500 mt-1">Factory delivery value</p>
          </div>
          <div className="p-3 bg-emerald-100 text-emerald-600 rounded-xl border border-emerald-200">
            <DollarSign size={24} />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-lg flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Deliveries Count</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {uniqueBatches.toLocaleString()}
              <span className="text-xs font-normal text-slate-500 ml-1">batches</span>
            </p>
            <p className="text-xs text-slate-500 mt-1">Factory deliveries</p>
          </div>
          <div className="p-3 bg-amber-100 text-amber-600 rounded-xl border border-amber-200">
            <History size={24} />
          </div>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-lg flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="Filter (by storekeeper, category, or date)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white placeholder-slate-400 text-slate-900"
          />
        </div>

        <div className="flex items-center bg-slate-50 p-1 rounded-xl border border-slate-200 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setTimeFilter("all")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              timeFilter === "all" ? "bg-white text-blue-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => setTimeFilter("today")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              timeFilter === "today" ? "bg-white text-blue-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setTimeFilter("weekly")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              timeFilter === "weekly" ? "bg-white text-blue-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Week
          </button>
          <button
            type="button"
            onClick={() => setTimeFilter("monthly")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              timeFilter === "monthly" ? "bg-white text-blue-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Month
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button
            onClick={() => loadHistory(true)}
            className="px-3 py-1 bg-red-600 text-white rounded-lg text-xs font-semibold hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Factory Deliveries Breakdown</h2>
            <p className="text-xs text-slate-600">
              Stock received directly from the factory
            </p>
          </div>
          <div className="text-xs text-slate-500 flex items-center gap-1">
            <Clock size={14} />
            {filteredRows.length} receipt lines
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 text-xs font-bold uppercase tracking-wider border-b border-slate-200">
                <th className="py-3.5 px-4 text-center w-14">No.</th>
                <th className="py-3.5 px-4">Bottle Size</th>
                <th className="py-3.5 px-4 text-right">Cases</th>
                <th className="py-3.5 px-4 text-right">Bottles/Case</th>
                <th className="py-3.5 px-4 text-right">Total Bottles</th>
                <th className="py-3.5 px-4 text-right">Unit Price</th>
                <th className="py-3.5 px-4 text-right">Total Value</th>
                <th className="py-3.5 px-4">Storekeeper</th>
                <th className="py-3.5 px-4 text-center">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <RefreshCw size={24} className="animate-spin text-blue-600" />
                      <span>Loading factory stock receipts...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-slate-500">
                    No stock receipt records found for this period.
                  </td>
                </tr>
              ) : (
                filteredRows.map((item, index) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-4 text-center font-medium text-slate-500">
                      {index + 1}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">{item.category}</td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                      {item.quantity.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-600 font-medium">
                      {item.bottlesPerPacket}
                    </td>
                    <td className="py-3.5 px-4 text-right font-medium text-slate-900">
                      {item.totalBottles.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-700">
                      {item.unitPrice.toLocaleString()} ETB
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-emerald-700">
                      {item.totalValue.toLocaleString()} ETB
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 text-xs">{item.keeperName}</td>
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
                <tr className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-200 text-sm">
                  <td colSpan="2" className="py-4 px-4 text-slate-800 uppercase tracking-wide">
                    Grand Total
                  </td>
                  <td className="py-4 px-4 text-right text-blue-700 font-extrabold text-base">
                    {totalCases.toLocaleString()} cases
                  </td>
                  <td className="py-4 px-4 text-right text-slate-500">-</td>
                  <td className="py-4 px-4 text-right text-slate-800">
                    {totalBottles.toLocaleString()} bottles
                  </td>
                  <td className="py-4 px-4 text-right text-slate-500">-</td>
                  <td className="py-4 px-4 text-right text-emerald-700 font-extrabold text-base">
                    {totalReceivedValue.toLocaleString()} ETB
                  </td>
                  <td colSpan="2" className="py-4 px-4 text-center text-xs text-slate-500">
                    {uniqueBatches} batches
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

export default StockReceivedHistory;

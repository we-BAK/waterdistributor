import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  RefreshCw,
  Database,
  Boxes,
  Milk,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  PackageX,
  Clock,
} from "lucide-react";
import { fetchCurrentInventory } from "../api/inventoryService";

const CurrentStockTable = () => {
  const navigate = useNavigate();
  const [stockData, setStockData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadStock = async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const data = await fetchCurrentInventory();
      const mapped = (data || []).map((row) => {
        const prod = row.product_types || {};
        const size = prod.size_name || "Standard";
        const categoryLabel =
          size === "1/2L" ? "500ml (1/2L)" : size === "1/4L" ? "250ml (1/4L)" : size;
        const packets = Number(row.packets_in_stock) || 0;
        const bottlesPerPacket = Number(prod.bottles_per_packet) || 1;
        const unitPrice = Number(prod.base_price_per_packet) || 0;
        const totalBottles = packets * bottlesPerPacket;
        const totalValue = packets * unitPrice;
        const lastUpdated = row.last_updated
          ? new Date(row.last_updated).toLocaleString()
          : "-";

        return {
          productId: row.product_id,
          sizeName: size,
          category: categoryLabel,
          packets,
          bottlesPerPacket,
          totalBottles,
          unitPrice,
          totalValue,
          lastUpdated,
        };
      });

      setStockData(mapped);
    } catch (err) {
      console.error("Failed to fetch live warehouse stock:", err);
      setError("የመጋዘን ክምችት መረጃን ማምጣት አልተቻለም (Failed to load current inventory from database).");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadStock();
  }, []);

  // Summary Metrics
  const totalPackets = stockData.reduce((sum, item) => sum + item.packets, 0);
  const totalBottles = stockData.reduce((sum, item) => sum + item.totalBottles, 0);
  const totalStockValue = stockData.reduce((sum, item) => sum + item.totalValue, 0);
  const lowStockCount = stockData.filter((item) => item.packets > 0 && item.packets <= 15).length;
  const outOfStockCount = stockData.filter((item) => item.packets === 0).length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto font-sans p-2 sm:p-4">
      {/* Top Header & Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/StockKeeper")}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all"
            title="Back to Stock Keeper Dashboard"
          >
            <ArrowLeft size={16} />
            <span>ወደ ዳሽቦርድ (Dashboard)</span>
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Database className="text-blue-600" size={24} />
              ቀራ / አሁን ያለ ክምችት (Current in Store)
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              የመጋዘኑ የቀጥታ ክምችት መጠንና ጠቅላላ ዋጋ (Live warehouse inventory synchronized with database)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => loadStock(true)}
          disabled={loading || refreshing}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-95 disabled:opacity-50 rounded-xl shadow-sm transition-all self-start sm:self-auto"
        >
          <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
          <span>{refreshing ? "እያደሰ ነው..." : "ያድሱ (Refresh)"}</span>
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Packets / Cases */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              አጠቃላይ ካርቶን (Total Cases)
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {totalPackets.toLocaleString()}
              <span className="text-xs font-normal text-slate-500 ml-1">ደርዘን/ካርቶን</span>
            </p>
            <p className="text-xs text-slate-400 mt-1">{stockData.length} የውሃ አይነቶች</p>
          </div>
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
            <Boxes size={24} />
          </div>
        </div>

        {/* Total Individual Bottles */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              አጠቃላይ ቦታሎች (Total Bottles)
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {totalBottles.toLocaleString()}
              <span className="text-xs font-normal text-slate-500 ml-1">ነጠላ ቦታል</span>
            </p>
            <p className="text-xs text-slate-400 mt-1">በመጋዘን ውስጥ ያለ</p>
          </div>
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
            <Milk size={24} />
          </div>
        </div>

        {/* Total Valuation */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              ጠቅላላ ክምችት ዋጋ (Total Value)
            </p>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1">
              {totalStockValue.toLocaleString()}
              <span className="text-xs font-normal text-emerald-600 ml-1">ETB</span>
            </p>
            <p className="text-xs text-slate-400 mt-1">የመጋዘን ንብረት ግምት</p>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <DollarSign size={24} />
          </div>
        </div>

        {/* Stock Alerts */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              የክምችት ሁኔታ (Stock Health)
            </p>
            <div className="flex items-center gap-2 mt-1">
              {outOfStockCount > 0 ? (
                <span className="text-sm font-bold text-red-600 flex items-center gap-1">
                  <PackageX size={16} /> {outOfStockCount} ያለቀበት
                </span>
              ) : lowStockCount > 0 ? (
                <span className="text-sm font-bold text-amber-600 flex items-center gap-1">
                  <AlertTriangle size={16} /> {lowStockCount} ዝቅተኛ
                </span>
              ) : (
                <span className="text-sm font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 size={16} /> ሁሉም በቂ ነው
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {lowStockCount > 0 ? `${lowStockCount} ማዘዝ የሚያስፈልግ` : "መደበኛ ክምችት"}
            </p>
          </div>
          <div
            className={`p-3 rounded-xl ${
              outOfStockCount > 0
                ? "bg-red-50 text-red-600"
                : lowStockCount > 0
                ? "bg-amber-50 text-amber-600"
                : "bg-emerald-50 text-emerald-600"
            }`}
          >
            {outOfStockCount > 0 ? (
              <PackageX size={24} />
            ) : lowStockCount > 0 ? (
              <AlertTriangle size={24} />
            ) : (
              <CheckCircle2 size={24} />
            )}
          </div>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button
            onClick={() => loadStock(true)}
            className="px-3 py-1 bg-red-600 text-white rounded-lg text-xs font-semibold hover:bg-red-700"
          >
            እንደገና ሞክር (Retry)
          </button>
        </div>
      )}

      {/* Main Stock Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              የእቃዎች ዝርዝር ክምችት ሰንጠረዥ (Current Inventory Breakdown)
            </h2>
            <p className="text-xs text-slate-500">
              በየመጠኑ የተመዘገበ የቀጥታ መጋዘን ክምችት
            </p>
          </div>
          <div className="text-xs text-slate-400 flex items-center gap-1">
            <Clock size={14} />
            የቀጥታ ዳታቤዝ ማመሳሰል (Live Supabase Sync)
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 text-xs font-bold uppercase tracking-wider border-b border-slate-200">
                <th className="py-3.5 px-4 text-center w-14">ተ.ቁ</th>
                <th className="py-3.5 px-4">የውሃ መጠን (Bottle Size)</th>
                <th className="py-3.5 px-4 text-right">ያለ ብዛት (Cases)</th>
                <th className="py-3.5 px-4 text-right">ቦታል በካርቶን</th>
                <th className="py-3.5 px-4 text-right">ጠቅላላ ቦታል</th>
                <th className="py-3.5 px-4 text-right">የአንዱ ዋጋ (Unit Price)</th>
                <th className="py-3.5 px-4 text-right">ጠቅላላ ዋጋ (Total Value)</th>
                <th className="py-3.5 px-4 text-center">የክምችት ሁኔታ (Status)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <RefreshCw size={24} className="animate-spin text-blue-600" />
                      <span>የመጋዘን ክምችት መረጃ እየተጫነ ነው (Loading live inventory)...</span>
                    </div>
                  </td>
                </tr>
              ) : stockData.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-500">
                    ምንም የተመዘገበ ክምችት አልተገኘም (No inventory records found in database).
                  </td>
                </tr>
              ) : (
                stockData.map((item, index) => {
                  const isOut = item.packets === 0;
                  const isLow = item.packets > 0 && item.packets <= 15;

                  return (
                    <tr
                      key={item.productId}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-4 text-center font-medium text-slate-400">
                        {index + 1}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        {item.category}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                        {item.packets.toLocaleString()}
                        <span className="text-xs font-normal text-slate-500 ml-1">ካርቶን</span>
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-600">
                        {item.bottlesPerPacket}
                      </td>
                      <td className="py-3.5 px-4 text-right font-medium text-slate-800">
                        {item.totalBottles.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-700">
                        {item.unitPrice.toLocaleString()} ETB
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-emerald-700">
                        {item.totalValue.toLocaleString()} ETB
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {isOut ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200">
                            <PackageX size={12} /> ያለቀበት (Out of Stock)
                          </span>
                        ) : isLow ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                            <AlertTriangle size={12} /> ዝቅተኛ (Low Stock)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            <CheckCircle2 size={12} /> በቂ ነው (In Stock)
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {stockData.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100/80 font-bold text-slate-900 border-t-2 border-slate-200 text-sm">
                  <td colSpan="2" className="py-4 px-4 text-slate-800 uppercase tracking-wide">
                    ጠቅላላ ድምር (Grand Total)
                  </td>
                  <td className="py-4 px-4 text-right text-blue-700 font-extrabold text-base">
                    {totalPackets.toLocaleString()} ካርቶን
                  </td>
                  <td className="py-4 px-4 text-right text-slate-500">-</td>
                  <td className="py-4 px-4 text-right text-slate-800">
                    {totalBottles.toLocaleString()} ቦታል
                  </td>
                  <td className="py-4 px-4 text-right text-slate-500">-</td>
                  <td className="py-4 px-4 text-right text-emerald-700 font-extrabold text-base">
                    {totalStockValue.toLocaleString()} ETB
                  </td>
                  <td className="py-4 px-4 text-center text-xs text-slate-500">
                    {stockData.length} አይነቶች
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

export default CurrentStockTable;

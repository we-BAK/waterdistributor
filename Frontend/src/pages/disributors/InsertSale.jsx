import { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, RefreshCw, User, Truck } from "lucide-react";
import { fetchActiveSalesReps, fetchAssignedStock, recordSale } from "../../api/salesService";

export default function InsertSale() {
  const [reps, setReps] = useState([]);
  const [repId, setRepId] = useState("");
  const [stock, setStock] = useState(null); // result of fetchAssignedStock
  const [quantities, setQuantities] = useState({}); // {productId: number}
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  // Load reps + initial stock
  useEffect(() => {
    (async () => {
      try {
        const r = await fetchActiveSalesReps();
        setReps(r);
        if (r?.[0]) {
          setRepId(r[0].id);
          const s = await fetchAssignedStock(r[0].id);
          setStock(s);
        }
      } catch (e) {
        console.error(e);
        setMsg({ type: "error", text: "Failed to load sales reps." });
      }
    })();
  }, []);

  // When rep changes, reload stock
  const handleRepChange = async (id) => {
    setRepId(id);
    setQuantities({});
    try {
      const s = await fetchAssignedStock(id);
      setStock(s);
    } catch (e) {
      console.error(e);
      setMsg({ type: "error", text: "Failed to load stock for selected rep." });
    }
  };

  const updateQty = (productId, val) => {
    const intVal = parseInt(val, 10) || 0;
    setQuantities((q) => ({ ...q, [productId]: intVal }));
  };

  const totalAmount = stock?.categories?.reduce((sum, cat) => {
    const qty = quantities[cat.productId] || 0;
    return sum + qty * cat.ratePerPacket;
  }, 0);

  const handleSubmit = async () => {
    if (!repId) return;
    const items = stock?.categories
      .filter((c) => (quantities[c.productId] || 0) > 0)
      .map((c) => ({
        productId: c.productId,
        packetCount: quantities[c.productId],
        unitPrice: c.ratePerPacket,
      }));

    if (!items || items.length === 0) {
      setMsg({ type: "error", text: "Enter at least one quantity to sell." });
      return;
    }

    setSaving(true);
    try {
      await recordSale({ salesPersonId: repId, items });
      setMsg({ type: "success", text: "Sale recorded successfully." });
      // Refresh stock view so on‑hand numbers shrink
      const refreshed = await fetchAssignedStock(repId);
      setStock(refreshed);
      setQuantities({});
    } catch (e) {
      console.error(e);
      setMsg({ type: "error", text: "Failed to save sale. See console for details." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 text-slate-100 max-w-4xl mx-auto space-y-6 p-4 sm:p-6 font-sans">
      {/* Header & rep selector */}
      <div className="bg-slate-900/80 backdrop-blur-md border border-slate-700 rounded-2xl p-6 shadow-lg flex items-center justify-between">
        <h1 className="text-2xl font-bold flex items-center gap-2 text-white">
          <Truck className="w-6 h-6 text-blue-400" />
          Record Daily Sale
        </h1>
        <div className="flex items-center gap-3">
          <User className="w-4 h-4 text-slate-400" />
          <select
            value={repId}
            onChange={(e) => handleRepChange(e.target.value)}
            className="bg-slate-950/50 border border-slate-600 rounded-xl px-2 py-1 text-sm text-white focus:ring-2 focus:ring-blue-500 outline-none"
          >
            {reps.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <button
            onClick={() => handleRepChange(repId)}
            disabled={saving}
            className="flex items-center gap-1 px-3 py-1.5 bg-slate-800 border border-slate-600 rounded-xl text-white hover:bg-slate-700 disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${saving ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Notification banner */}
      {msg.text && (
        <div
          className={`p-3 rounded-xl ${{
            error: "bg-red-950/50 border border-red-800/50 text-red-300",
            success: "bg-emerald-950/50 border border-emerald-800/50 text-emerald-300",
          }[msg.type]} flex items-center gap-2 border`}
        >
          {msg.type === "error" ? (
            <AlertCircle className="w-5 h-5 text-red-400" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          )}
          <span className="text-sm">{msg.text}</span>
        </div>
      )}

      {/* Sale entry table */}
      <div className="overflow-x-auto bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-700 shadow-lg">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-950/50 text-xs uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-2">Bottle Size</th>
              <th className="px-4 py-2">Available Cases</th>
              <th className="px-4 py-2">Unit Price (ETB)</th>
              <th className="px-4 py-2">Qty to Sell</th>
              <th className="px-4 py-2">Subtotal (ETB)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 text-sm">
            {stock?.categories?.map((cat) => {
              const max = cat.onHandCases;
              const qty = quantities[cat.productId] || 0;
              const subtotal = qty * cat.ratePerPacket;
              const disabled = max === 0;
              return (
                <tr
                  key={cat.productId}
                  className={`${disabled ? "bg-slate-950/30 text-slate-500" : "bg-slate-900/50"} hover:bg-slate-800/30 transition-colors`}
                >
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-white">{cat.sizeName}</span>
                      {cat.isSpecialRate && (
                        <span className="px-1.5 py-0.5 bg-amber-900/20 text-amber-400 text-xs font-semibold rounded border border-amber-900/30">
                          Special
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2 text-white">{max.toLocaleString()} cases</td>
                  <td className="px-4 py-2 text-white">{cat.ratePerPacket.toLocaleString()} ETB</td>
                  <td className="px-4 py-2">
                    <input
                      type="number"
                      min={0}
                      max={max}
                      value={qty}
                      disabled={disabled}
                      onChange={(e) => updateQty(cat.productId, e.target.value)}
                      className="w-20 border border-slate-600 rounded-xl px-2 py-1 text-sm text-white bg-slate-950/50 focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </td>
                  <td className="px-4 py-2 font-semibold text-white">{subtotal.toLocaleString()} ETB</td>
                </tr>
              );
            })}
            {/* Grand total row */}
            <tr className="bg-slate-950/50 font-bold text-right">
              <td colSpan={4} className="px-4 py-2 text-white">
                Total
              </td>
              <td className="px-4 py-2 text-emerald-400">
                {(totalAmount ?? 0).toLocaleString()} ETB
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Submit button */}
      <div className="flex justify-end">
        <button
          onClick={handleSubmit}
          disabled={saving}
          className="inline-flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-xl hover:bg-emerald-500 disabled:opacity-50 transition-colors shadow-lg shadow-emerald-600/25"
        >
          {saving && <RefreshCw className="w-4 h-4 animate-spin" />}
          Save Sale
        </button>
      </div>
    </div>
  );
}

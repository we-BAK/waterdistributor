import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, AlertCircle, RefreshCw, User, Truck } from "lucide-react";
import { fetchActiveSalesReps, fetchAssignedStock, recordSale } from "../../api/salesService";

export default function InsertSale({ onBack }) {
  const navigate = useNavigate();
  const [reps, setReps] = useState([]);
  const [repId, setRepId] = useState("");
  const [stock, setStock] = useState(null);
  const [quantities, setQuantities] = useState({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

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
    <div
      className={
        onBack
          ? "space-y-6 font-sans text-slate-900"
          : "min-h-screen bg-gradient-to-br from-sky-50 via-slate-50 to-cyan-50 text-slate-900 max-w-4xl mx-auto space-y-6 p-4 sm:p-6 font-sans"
      }
    >
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => (onBack ? onBack() : navigate("/Sales"))}
            className="inline-flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-xl hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition-all shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </button>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2 text-slate-900">
            <Truck className="w-6 h-6 text-sky-700" />
            Record Daily Sale
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <User className="w-4 h-4 text-slate-500" />
          <select
            value={repId}
            onChange={(e) => handleRepChange(e.target.value)}
            className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-sm text-slate-900 focus:ring-2 focus:ring-sky-600 outline-none"
          >
            {reps.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => handleRepChange(repId)}
            disabled={saving}
            className="flex cursor-pointer items-center gap-1.5 px-3.5 py-2 bg-sky-700 text-white text-sm font-semibold rounded-xl hover:bg-sky-600 disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${saving ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {msg.text && (
        <div
          className={`p-3 rounded-xl ${{
            error: "bg-red-50 border border-red-200 text-red-700",
            success: "bg-emerald-50 border border-emerald-200 text-emerald-700",
          }[msg.type]} flex items-center gap-2 border`}
        >
          {msg.type === "error" ? (
            <AlertCircle className="w-5 h-5 text-red-500" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
          )}
          <span className="text-sm">{msg.text}</span>
        </div>
      )}

      <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200 shadow-lg">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-600">
            <tr>
              <th className="px-4 py-2">Bottle Size</th>
              <th className="px-4 py-2">Available Cases</th>
              <th className="px-4 py-2">Unit Price (ETB)</th>
              <th className="px-4 py-2">Qty to Sell</th>
              <th className="px-4 py-2">Subtotal (ETB)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
            {stock?.categories?.map((cat) => {
              const max = cat.onHandCases;
              const qty = quantities[cat.productId] || 0;
              const subtotal = qty * cat.ratePerPacket;
              const disabled = max === 0;
              return (
                <tr
                  key={cat.productId}
                  className={`${disabled ? "bg-red-50 text-red-600" : ""} hover:bg-slate-50 transition-colors`}
                >
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-900">{cat.sizeName}</span>
                      {cat.isSpecialRate && (
                        <span className="px-1.5 py-0.5 bg-amber-100 text-amber-700 text-xs font-semibold rounded border border-amber-200">
                          Special
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2 text-slate-900">{max.toLocaleString()} cases</td>
                  <td className="px-4 py-2 text-slate-900">{cat.ratePerPacket.toLocaleString()} ETB</td>
                  <td className="px-4 py-2">
                    <input
                      type="number"
                      min={0}
                      max={max}
                      value={qty}
                      disabled={disabled}
                      onChange={(e) => updateQty(cat.productId, e.target.value)}
                      className="w-20 border border-slate-200 rounded-xl px-2 py-1 text-sm text-slate-900 bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </td>
                  <td className="px-4 py-2 font-semibold text-slate-900">{subtotal.toLocaleString()} ETB</td>
                </tr>
              );
            })}
            <tr className="bg-slate-50 font-bold text-right">
              <td colSpan={4} className="px-4 py-2 text-slate-900">
                Total
              </td>
              <td className="px-4 py-2 text-emerald-700">
                {(totalAmount ?? 0).toLocaleString()} ETB
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex justify-end">
        <button
          onClick={handleSubmit}
          disabled={saving}
          className="inline-flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-xl hover:bg-emerald-700 disabled:opacity-50 transition-colors shadow-sm"
        >
          {saving && <RefreshCw className="w-4 h-4 animate-spin" />}
          Save Sale
        </button>
      </div>
    </div>
  );
}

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
    <div className="max-w-4xl mx-auto space-y-6 p-4 font-sans text-gray-900">
      {/* Header & rep selector */}
      <div className="flex items-center justify-between border-b pb-4">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Truck className="w-6 h-6 text-blue-600" />
          Record Daily Sale
        </h1>
        <div className="flex items-center gap-3">
          <User className="w-4 h-4 text-gray-600" />
          <select
            value={repId}
            onChange={(e) => handleRepChange(e.target.value)}
            className="border rounded px-2 py-1 text-sm"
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
            className="flex items-center gap-1 px-3 py-1.5 bg-white border rounded hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${saving ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Notification banner */}
      {msg.text && (
        <div
          className={`p-3 rounded ${{
            error: "bg-red-50 border border-red-200 text-red-800",
            success: "bg-emerald-50 border border-emerald-200 text-emerald-800",
          }[msg.type]} flex items-center gap-2`}
        >
          {msg.type === "error" ? (
            <AlertCircle className="w-5 h-5" />
          ) : (
            <CheckCircle2 className="w-5 h-5" />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Sale entry table */}
      <div className="overflow-x-auto bg-white rounded shadow">
        <table className="w-full text-left border-collapse">
          <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
            <tr>
              <th className="px-4 py-2">Bottle Size</th>
              <th className="px-4 py-2">Available Cases</th>
              <th className="px-4 py-2">Unit Price (ETB)</th>
              <th className="px-4 py-2">Qty to Sell</th>
              <th className="px-4 py-2">Subtotal (ETB)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {stock?.categories?.map((cat) => {
              const max = cat.onHandCases;
              const qty = quantities[cat.productId] || 0;
              const subtotal = qty * cat.ratePerPacket;
              const disabled = max === 0;
              return (
                <tr
                  key={cat.productId}
                  className={`${disabled ? "bg-gray-50 text-gray-400" : "bg-white"} hover:bg-gray-50 transition-colors`}
                >
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{cat.sizeName}</span>
                      {cat.isSpecialRate && (
                        <span className="px-1.5 py-0.5 bg-amber-50 text-amber-700 text-xs font-semibold rounded">
                          Special
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2">{max.toLocaleString()} cases</td>
                  <td className="px-4 py-2">{cat.ratePerPacket.toLocaleString()} ETB</td>
                  <td className="px-4 py-2">
                    <input
                      type="number"
                      min={0}
                      max={max}
                      value={qty}
                      disabled={disabled}
                      onChange={(e) => updateQty(cat.productId, e.target.value)}
                      className="w-20 border rounded px-2 py-1 text-sm"
                    />
                  </td>
                  <td className="px-4 py-2 font-semibold">{subtotal.toLocaleString()} ETB</td>
                </tr>
              );
            })}
            {/* Grand total row */}
            <tr className="bg-gray-100 font-bold text-right">
              <td colSpan={4} className="px-4 py-2">
                Total
              </td>
              <td className="px-4 py-2">{(totalAmount ?? 0).toLocaleString()} ETB</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Submit button */}
      <div className="flex justify-end">
        <button
          onClick={handleSubmit}
          disabled={saving}
          className="inline-flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded hover:bg-emerald-700 disabled:opacity-50"
        >
          {saving && <RefreshCw className="w-4 h-4 animate-spin" />}
          Save Sale
        </button>
      </div>
    </div>
  );
}

import React, { useState, useEffect, useMemo } from "react";
import {
  DollarSign,
  Package,
  Users,
  ArrowLeft,
  Check,
  X,
  Edit2,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Tag,
  ShieldCheck,
  Layers,
  Sparkles,
  Trash2,
  Loader2,
  Info,
} from "lucide-react";
import {
  fetchProductTypes,
  updateBasePrice,
  fetchActiveSalesReps,
  fetchSpecialPrices,
  upsertSpecialPrice,
  deleteSpecialPrice,
} from "../../api/priceService";

// Helper to format bottle size labels nicely
const formatSizeName = (sizeName) => {
  if (!sizeName) return "";
  const s = sizeName.trim();
  if (s === "1/2L") return "500ml (1/2L)";
  if (s === "1/4L") return "250ml (1/4L)";
  return s;
};

export default function PriceSetting({ onBack, initialTab = "base" }) {
  // Active Tab: "base" or "special"
  const [activeTab, setActiveTab] = useState(initialTab);

  // Data state
  const [productTypes, setProductTypes] = useState([]);
  const [salesReps, setSalesReps] = useState([]);
  const [specialPrices, setSpecialPrices] = useState([]);

  // Loading state
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Inline editing state for Base Prices
  // Map of productId -> editing price input value
  const [editingBaseId, setEditingBaseId] = useState(null);
  const [editingBaseValue, setEditingBaseValue] = useState("");
  const [isSavingBase, setIsSavingBase] = useState(false);

  // Special Price Form state
  const [selectedRepId, setSelectedRepId] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [specialPriceInput, setSpecialPriceInput] = useState("");
  const [isSubmittingSpecial, setIsSubmittingSpecial] = useState(false);
  const [specialFormError, setSpecialFormError] = useState("");

  // Filter for special rates table
  const [repFilter, setRepFilter] = useState("all");

  // Notifications
  const [notification, setNotification] = useState(null);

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

  const loadAllData = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const [products, reps, specials] = await Promise.all([
        fetchProductTypes(),
        fetchActiveSalesReps(),
        fetchSpecialPrices(),
      ]);

      setProductTypes(products);
      setSalesReps(reps);
      setSpecialPrices(specials);

      // Auto-select first product for special price form if empty
      if (products.length > 0 && !selectedProductId) {
        setSelectedProductId(products[0].id.toString());
      }
    } catch (err) {
      console.error("Failed to load pricing data:", err);
      showNotification("error", "Failed to load pricing data from database. Please check connection.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // --- Base Price Handlers ---
  const handleStartEditBase = (product) => {
    setEditingBaseId(product.id);
    setEditingBaseValue(product.base_price_per_packet.toString());
  };

  const handleCancelEditBase = () => {
    setEditingBaseId(null);
    setEditingBaseValue("");
  };

  const handleSaveBasePrice = async (productId) => {
    const numeric = parseFloat(editingBaseValue);
    if (isNaN(numeric) || numeric <= 0) {
      showNotification("error", "Base price must be a valid number greater than zero.");
      return;
    }

    setIsSavingBase(true);
    try {
      const updated = await updateBasePrice(productId, numeric);
      setProductTypes((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, ...updated } : p))
      );
      setEditingBaseId(null);
      setEditingBaseValue("");
      showNotification("success", `Updated standard base price for ${formatSizeName(updated.size_name)} to ${numeric} ETB.`);
    } catch (err) {
      console.error("Error saving base price:", err);
      showNotification("error", err.message || "Failed to update base price.");
    } finally {
      setIsSavingBase(false);
    }
  };

  // --- Special Price Handlers ---
  const handleSaveSpecialPrice = async (e) => {
    e.preventDefault();
    setSpecialFormError("");

    if (!selectedRepId) {
      setSpecialFormError("Please select a sales representative.");
      return;
    }
    if (!selectedProductId) {
      setSpecialFormError("Please select a bottle category.");
      return;
    }

    const numeric = parseFloat(specialPriceInput);
    if (isNaN(numeric) || numeric <= 0) {
      setSpecialFormError("Special rate must be a valid positive number.");
      return;
    }

    setIsSubmittingSpecial(true);
    try {
      const saved = await upsertSpecialPrice({
        salesPersonId: selectedRepId,
        productId: selectedProductId,
        specialPrice: numeric,
      });

      // Update local special prices state
      setSpecialPrices((prev) => {
        const existingIdx = prev.findIndex(
          (sp) => sp.sales_person_id === selectedRepId && sp.product_id === parseInt(selectedProductId, 10)
        );
        if (existingIdx !== -1) {
          const next = [...prev];
          next[existingIdx] = saved;
          return next;
        }
        return [saved, ...prev];
      });

      const repName = salesReps.find((r) => r.id === selectedRepId)?.name || "Sales Rep";
      const prodName = productTypes.find((p) => p.id === parseInt(selectedProductId, 10))?.size_name || "Product";
      showNotification("success", `Special rate for ${repName} (${formatSizeName(prodName)}) set to ${numeric} ETB.`);

      // Reset special price input
      setSpecialPriceInput("");
    } catch (err) {
      console.error("Error saving special price:", err);
      setSpecialFormError(err.message || "Failed to save special rate.");
    } finally {
      setIsSubmittingSpecial(false);
    }
  };

  const handleDeleteSpecialPrice = async (special) => {
    const confirmDelete = window.confirm(
      `Remove special rate for ${special.users?.name || "this rep"}? The representative will revert to standard retail base pricing.`
    );
    if (!confirmDelete) return;

    try {
      await deleteSpecialPrice(special.id);
      setSpecialPrices((prev) => prev.filter((sp) => sp.id !== special.id));
      showNotification("success", "Special rate removed. Reverted to standard base price.");
    } catch (err) {
      console.error("Error removing special price:", err);
      showNotification("error", "Failed to remove special rate.");
    }
  };

  // Filtered special prices for roster
  const filteredSpecialPrices = useMemo(() => {
    if (repFilter === "all") return specialPrices;
    return specialPrices.filter((sp) => sp.sales_person_id === repFilter);
  }, [specialPrices, repFilter]);

  // Selected product reference for base vs special rate comparison
  const currentlySelectedProduct = useMemo(() => {
    return productTypes.find((p) => p.id === parseInt(selectedProductId, 10));
  }, [productTypes, selectedProductId]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 text-slate-100 w-full max-w-7xl mx-auto space-y-6 pb-12 font-sans">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-700 pb-5">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-300 bg-slate-800 border border-slate-600 rounded-lg hover:bg-slate-700 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Overview</span>
            </button>
          )}
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <DollarSign className="w-7 h-7 text-emerald-400" />
              Price Setting & Special Rates
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Configure standard retail base pricing and assign negotiated out-of-town rates to sales reps.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-end sm:self-auto">
          <button
            onClick={() => loadAllData(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-300 bg-slate-800 border border-slate-600 rounded-lg hover:bg-slate-700 disabled:opacity-50 transition-colors"
            title="Refresh Pricing Data"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-emerald-400" : ""}`} />
            <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* Floating Notification Toast */}
      {notification && (
        <div
          className={`flex items-center justify-between p-4 rounded-xl shadow-2xl border ${
            notification.type === "success"
              ? "bg-emerald-900/50 border-emerald-800/50 text-emerald-300"
              : "bg-red-900/50 border-red-800/50 text-red-300"
          } transition-all duration-300`}
        >
          <div className="flex items-center gap-3">
            {notification.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
            )}
            <span className="text-sm font-medium text-white">{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-slate-500 hover:text-white ml-4"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Segmented Tab Navigation */}
      <div className="flex border-b border-slate-700 bg-slate-900/50 p-1.5 rounded-xl max-w-md backdrop-blur-md">
        <button
          onClick={() => setActiveTab("base")}
          className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2 ${
            activeTab === "base"
              ? "bg-white text-slate-900 shadow-sm font-semibold"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <Package className="w-4 h-4 text-blue-400" />
          <span>Base Retail Prices</span>
        </button>
        <button
          onClick={() => setActiveTab("special")}
          className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2 ${
            activeTab === "special"
              ? "bg-white text-slate-900 shadow-sm font-semibold"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <Sparkles className="w-4 h-4 text-emerald-400" />
          <span>Out-of-Town Special Rates</span>
          {specialPrices.length > 0 && (
            <span className="ml-1 text-xs px-2 py-0.5 rounded-full bg-emerald-900/30 text-emerald-400 font-bold border border-emerald-800/50">
              {specialPrices.length}
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: Base Retail Prices */}
      {activeTab === "base" && (
        <div className="space-y-6">
          {/* Quick Notice Banner */}
          <div className="p-4 rounded-xl bg-blue-900/20 border border-blue-800/30 text-blue-300 flex items-start gap-3">
            <Info className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm">
              <p className="font-semibold text-white">
                Standard Base Retail Price Rules:
              </p>
              <p className="mt-0.5 text-slate-300">
                Base prices are set per packet and apply automatically to all general sales and factory stock deliveries.
                Updating a base price instantly syncs with your catalog.
              </p>
            </div>
          </div>

          {/* Base Prices Table Card */}
          <div className="bg-slate-900/80 backdrop-blur-md rounded-xl border border-slate-700 shadow-lg overflow-hidden">
            <div className="px-6 py-4 bg-slate-950/50 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <Package className="w-5 h-5 text-blue-400" />
                  <span>Standard Product Catalog & Base Prices</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Retail rates stored in Supabase product_types table.
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500 bg-slate-800 px-2.5 py-1 rounded-full border border-slate-800">
                {productTypes.length} bottle categories
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-950/50 border-b border-slate-800 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th scope="col" className="px-6 py-3.5">
                      Bottle Category
                    </th>
                    <th scope="col" className="px-6 py-3.5">
                      Pack Packaging
                    </th>
                    <th scope="col" className="px-6 py-3.5">
                      Standard Price / Packet
                    </th>
                    <th scope="col" className="px-6 py-3.5">
                      Approx. Price / Bottle
                    </th>
                    <th scope="col" className="px-6 py-3.5 text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-sm">
                  {loading ? (
                    // Loading skeleton
                    Array.from({ length: 4 }).map((_, idx) => (
                      <tr key={idx} className="animate-pulse">
                        <td className="px-6 py-4">
                          <div className="h-5 w-24 bg-slate-800 rounded" />
                        </td>
                        <td className="px-6 py-4">
                          <div className="h-4 w-32 bg-slate-800 rounded" />
                        </td>
                        <td className="px-6 py-4">
                          <div className="h-6 w-20 bg-slate-800 rounded" />
                        </td>
                        <td className="px-6 py-4">
                          <div className="h-4 w-16 bg-slate-800 rounded" />
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="h-8 w-20 bg-slate-800 rounded ml-auto" />
                        </td>
                      </tr>
                    ))
                  ) : productTypes.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-6 py-8 text-center text-slate-500 text-sm">
                        No product types found in the database.
                      </td>
                    </tr>
                  ) : (
                    productTypes.map((product) => {
                      const isEditing = editingBaseId === product.id;
                      const unitPrice =
                        product.bottles_per_packet > 0
                          ? (product.base_price_per_packet / product.bottles_per_packet).toFixed(2)
                          : "0.00";

                      return (
                        <tr key={product.id} className="hover:bg-slate-800/30 transition-colors">
                          {/* Bottle Category */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-lg bg-blue-900/30 border border-blue-800 flex items-center justify-center text-blue-400 font-bold text-sm">
                                {product.size_name}
                              </div>
                              <div>
                                <div className="font-semibold text-white">
                                  {formatSizeName(product.size_name)}
                                </div>
                                <div className="text-xs text-slate-500 font-mono">
                                  ID: {product.id}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Packaging info */}
                          <td className="px-6 py-4 whitespace-nowrap text-slate-400">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 text-xs font-medium text-white">
                              <Layers className="w-3.5 h-3.5 text-slate-400" />
                              <span>{product.bottles_per_packet} bottles / pack</span>
                            </div>
                          </td>

                          {/* Base Price per Packet (Inline Editing) */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            {isEditing ? (
                              <div className="flex items-center gap-2">
                                <div className="relative rounded-md shadow-sm w-36">
                                  <input
                                    type="number"
                                    min="0.01"
                                    step="0.5"
                                    value={editingBaseValue}
                                    onChange={(e) => setEditingBaseValue(e.target.value)}
                                    placeholder="Price"
                                    className="block w-full pr-10 pl-3 py-1.5 text-sm border border-blue-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold text-white bg-slate-900"
                                    autoFocus
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") handleSaveBasePrice(product.id);
                                      if (e.key === "Escape") handleCancelEditBase();
                                    }}
                                  />
                                  <span className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs font-bold text-slate-500 pointer-events-none">
                                    ETB
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-baseline gap-1.5">
                                <span className="text-lg font-bold text-white">
                                  {product.base_price_per_packet.toLocaleString()}
                                </span>
                                <span className="text-xs font-medium text-slate-400 uppercase">
                                  ETB / pack
                                </span>
                              </div>
                            )}
                          </td>

                          {/* Unit price calculation */}
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-400 font-mono">
                            ~{unitPrice} ETB / bottle
                          </td>

                          {/* Actions */}
                          <td className="px-6 py-4 whitespace-nowrap text-right">
                            {isEditing ? (
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleSaveBasePrice(product.id)}
                                  disabled={isSavingBase}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-500 disabled:opacity-50 transition-colors shadow-sm"
                                  title="Save price change"
                                >
                                  {isSavingBase ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Check className="w-3.5 h-3.5" />
                                  )}
                                  <span>Save</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={handleCancelEditBase}
                                  disabled={isSavingBase}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-400 bg-slate-800 border border-slate-600 rounded-lg hover:bg-slate-700 transition-colors"
                                  title="Cancel"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>Cancel</span>
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleStartEditBase(product)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-400 bg-blue-900/20 border border-blue-800/30 rounded-lg hover:bg-blue-600 hover:text-white transition-all shadow-sm"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                                <span>Edit Base Price</span>
                              </button>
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
        </div>
      )}

      {/* TAB 2: Out-of-Town Special Pricing */}
      {activeTab === "special" && (
        <div className="space-y-6">
          {/* Section 1: Set Special Rate Form */}
          <div className="bg-slate-900/80 backdrop-blur-md rounded-xl border border-slate-700 shadow-lg overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-emerald-500/20 to-teal-500/20 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-400" />
                <h2 className="text-base font-semibold text-white">
                  Assign Out-of-Town Special Rate
                </h2>
              </div>
              <span className="text-xs text-emerald-400 bg-emerald-900/30 px-2.5 py-1 rounded-full border border-emerald-800/30 font-medium">
                Custom Rep Pricing
              </span>
            </div>

            <form onSubmit={handleSaveSpecialPrice} className="p-6">
              {specialFormError && (
                <div className="mb-4 p-3 rounded-lg bg-red-900/20 border border-red-800/50 flex items-center gap-2 text-sm text-red-300">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                  <span>{specialFormError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Field 1: Active Sales Representative Dropdown */}
                <div>
                  <label htmlFor="salesRepSelect" className="block text-sm font-medium text-slate-400 mb-1">
                    Sales Representative <span className="text-red-400">*</span>
                  </label>
                  <div className="relative rounded-lg shadow-sm">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <Users className="w-4 h-4" />
                    </div>
                    <select
                      id="salesRepSelect"
                      value={selectedRepId}
                      onChange={(e) => {
                        setSelectedRepId(e.target.value);
                        if (specialFormError) setSpecialFormError("");
                      }}
                      required
                      className="block w-full pl-10 pr-3 py-2.5 border border-slate-600 bg-slate-950/50 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                    >
                      <option value="">-- Choose Active Sales Rep --</option>
                      {salesReps.map((rep) => (
                        <option key={rep.id} value={rep.id}>
                          {rep.name} ({rep.phone || "No phone"})
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Only active sales team members are listed
                  </p>
                </div>

                {/* Field 2: Bottle Category */}
                <div>
                  <label htmlFor="bottleSelect" className="block text-sm font-medium text-slate-400 mb-1">
                    Bottle Category <span className="text-red-400">*</span>
                  </label>
                  <div className="relative rounded-lg shadow-sm">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <Package className="w-4 h-4" />
                    </div>
                    <select
                      id="bottleSelect"
                      value={selectedProductId}
                      onChange={(e) => {
                        setSelectedProductId(e.target.value);
                        if (specialFormError) setSpecialFormError("");
                      }}
                      required
                      className="block w-full pl-10 pr-3 py-2.5 border border-slate-600 bg-slate-950/50 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                    >
                      {productTypes.map((p) => (
                        <option key={p.id} value={p.id}>
                          {formatSizeName(p.size_name)} — Base: {p.base_price_per_packet} ETB/pack
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Select product to override standard base rate
                  </p>
                </div>

                {/* Field 3: Special Custom Price Input */}
                <div>
                  <label htmlFor="specialRateInput" className="block text-sm font-medium text-slate-400 mb-1">
                    Special Rate / Packet (ETB) <span className="text-red-400">*</span>
                  </label>
                  <div className="relative rounded-lg shadow-sm">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <Tag className="w-4 h-4" />
                    </div>
                    <input
                      type="number"
                      id="specialRateInput"
                      min="0.01"
                      step="0.5"
                      value={specialPriceInput}
                      onChange={(e) => {
                        setSpecialPriceInput(e.target.value);
                        if (specialFormError) setSpecialFormError("");
                      }}
                      placeholder="e.g. 140"
                      required
                      className="block w-full pl-10 pr-12 py-2.5 border border-slate-600 rounded-lg text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 font-semibold text-white bg-slate-900"
                    />
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs font-bold text-slate-500 pointer-events-none">
                      ETB
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Custom rate for out-of-town distribution
                  </p>
                </div>
              </div>

              {/* Real-time Base Price vs Special Price Visual Delta */}
              {currentlySelectedProduct && specialPriceInput && !isNaN(parseFloat(specialPriceInput)) && (
                <div className="mt-4 p-3 rounded-lg bg-slate-900 border border-slate-700 flex flex-wrap items-center gap-4 text-xs sm:text-sm">
                  <span className="text-slate-400">
                    Standard Base: <strong className="text-white">{currentlySelectedProduct.base_price_per_packet} ETB</strong>
                  </span>
                  <span>→</span>
                  <span className="text-emerald-400 font-semibold">
                    New Special: <strong>{parseFloat(specialPriceInput)} ETB</strong>
                  </span>
                  {(() => {
                    const diff = parseFloat(specialPriceInput) - currentlySelectedProduct.base_price_per_packet;
                    if (diff === 0) return <span className="text-slate-500">(Same as standard base price)</span>;
                    return diff < 0 ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold bg-emerald-900/30 px-2 py-0.5 rounded border border-emerald-800/30">
                        <TrendingDown className="w-3.5 h-3.5" />
                        {Math.abs(diff).toFixed(2)} ETB discount per pack
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-400 font-semibold bg-amber-900/30 px-2 py-0.5 rounded border border-amber-800/30">
                        <TrendingUp className="w-3.5 h-3.5" />
                        +{diff.toFixed(2)} ETB markup per pack
                      </span>
                    );
                  })()}
                </div>
              )}

              <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-800">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Overrides will safely persist in the <strong className="text-white">special_prices</strong> table.</span>
                </div>
                <button
                  type="submit"
                  disabled={isSubmittingSpecial}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:opacity-50 transition-colors shadow-lg shadow-emerald-600/25"
                >
                  {isSubmittingSpecial ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving Rate...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Assign Special Price</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Section 2: Active Special Rates Table */}
          <div className="bg-slate-900/80 backdrop-blur-md rounded-xl border border-slate-700 shadow-lg overflow-hidden">
            <div className="p-5 border-b border-slate-800 bg-slate-950/50 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <Tag className="w-5 h-5 text-emerald-400" />
                  <span>Configured Special Rates Roster</span>
                  <span className="text-xs font-normal text-slate-400 bg-slate-900 px-2.5 py-0.5 rounded-full border border-slate-800">
                    {filteredSpecialPrices.length} active override(s)
                  </span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Assigned custom rates for out-of-town trips. Representatives not listed here use standard base pricing.
                </p>
              </div>

              {/* Filter by Sales Rep */}
              <div className="flex items-center gap-2">
                <label htmlFor="filterRep" className="text-xs font-medium text-slate-400">
                  Filter by Rep:
                </label>
                <select
                  id="filterRep"
                  value={repFilter}
                  onChange={(e) => setRepFilter(e.target.value)}
                  className="px-3 py-1.5 text-sm border border-slate-600 rounded-lg bg-slate-950/50 text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                  <tr className="bg-slate-950/50 border-b border-slate-800 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th scope="col" className="px-6 py-3.5">
                      Sales Representative
                    </th>
                    <th scope="col" className="px-6 py-3.5">
                      Bottle Category
                    </th>
                    <th scope="col" className="px-6 py-3.5">
                      Special Rate / Packet
                    </th>
                    <th scope="col" className="px-6 py-3.5">
                      Standard Base Rate
                    </th>
                    <th scope="col" className="px-6 py-3.5">
                      Pricing Delta
                    </th>
                    <th scope="col" className="px-6 py-3.5 text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-sm">
                  {loading ? (
                    Array.from({ length: 3 }).map((_, idx) => (
                      <tr key={idx} className="animate-pulse">
                        <td className="px-6 py-4">
                          <div className="h-4 w-32 bg-slate-800 rounded" />
                        </td>
                        <td className="px-6 py-4">
                          <div className="h-4 w-20 bg-slate-800 rounded" />
                        </td>
                        <td className="px-6 py-4">
                          <div className="h-5 w-24 bg-slate-800 rounded" />
                        </td>
                        <td className="px-6 py-4">
                          <div className="h-4 w-20 bg-slate-800 rounded" />
                        </td>
                        <td className="px-6 py-4">
                          <div className="h-6 w-16 bg-slate-800 rounded" />
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="h-8 w-20 bg-slate-800 rounded ml-auto" />
                        </td>
                      </tr>
                    ))
                  ) : filteredSpecialPrices.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="px-6 py-10 text-center text-slate-500 text-sm">
                        <div className="max-w-sm mx-auto flex flex-col items-center">
                          <div className="p-3 bg-emerald-900/30 text-emerald-400 rounded-full mb-2 border border-emerald-800/30">
                            <Tag className="w-6 h-6" />
                          </div>
                          <p className="font-semibold text-white">No special rates configured</p>
                          <p className="text-xs text-slate-400 mt-1">
                            {repFilter !== "all"
                              ? "No custom price found for this sales rep. They receive standard base prices."
                              : "Use the form above to assign a custom out-of-town rate to a sales rep."}
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredSpecialPrices.map((sp) => {
                      const rep = sp.users;
                      const product = sp.product_types;
                      const basePrice = product?.base_price_per_packet ?? 0;
                      const specialPrice = sp.special_price_per_packet ?? 0;
                      const diff = specialPrice - basePrice;

                      return (
                        <tr key={sp.id} className="hover:bg-slate-800/30 transition-colors">
                          {/* Sales Rep */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="font-medium text-white">
                              {rep?.name || <span className="text-slate-500 italic">Unknown Rep</span>}
                            </div>
                            <div className="text-xs text-slate-500">
                              {rep?.phone || "No phone"}
                            </div>
                          </td>

                          {/* Category */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-900/30 text-blue-400 border border-blue-800/30">
                              {formatSizeName(product?.size_name || "N/A")}
                            </span>
                          </td>

                          {/* Special Rate */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="text-base font-bold text-emerald-400">
                              {specialPrice.toLocaleString()} ETB
                            </span>
                            <span className="text-xs text-slate-500 ml-1">/ pack</span>
                          </td>

                          {/* Standard Base */}
                          <td className="px-6 py-4 whitespace-nowrap text-slate-400 text-sm">
                            {basePrice.toLocaleString()} ETB / pack
                          </td>

                          {/* Delta */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            {diff === 0 ? (
                              <span className="text-xs text-slate-400 font-medium">Equal to base</span>
                            ) : diff < 0 ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 bg-emerald-900/30 px-2 py-0.5 rounded border border-emerald-800/30">
                                <TrendingDown className="w-3.5 h-3.5" />
                                -{Math.abs(diff).toFixed(2)} ETB
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 bg-amber-900/30 px-2 py-0.5 rounded border border-amber-800/30">
                                <TrendingUp className="w-3.5 h-3.5" />
                                +{diff.toFixed(2)} ETB
                              </span>
                            )}
                          </td>

                          {/* Action: Delete / Revert */}
                          <td className="px-6 py-4 whitespace-nowrap text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteSpecialPrice(sp)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-400 bg-slate-800 border border-red-900/30 rounded-lg hover:bg-red-900/20 hover:text-red-300 transition-colors shadow-sm"
                              title="Revert back to standard base price"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Revert to Base</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-3.5 bg-slate-950/50 border-t border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>Showing {filteredSpecialPrices.length} custom rate override(s)</span>
              <span className="font-mono">special_prices table</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

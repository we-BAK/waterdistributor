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
    <div className="w-full max-w-7xl mx-auto space-y-6 pb-12 font-sans text-gray-900">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 pb-5">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg shadow-sm hover:bg-gray-50 hover:text-blue-600 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Overview</span>
            </button>
          )}
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 flex items-center gap-2">
              <DollarSign className="w-7 h-7 text-emerald-600" />
              Price Setting & Special Rates
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Configure standard retail base pricing and assign negotiated out-of-town rates to sales reps.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-end sm:self-auto">
          <button
            onClick={() => loadAllData(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg shadow-sm hover:bg-gray-50 disabled:opacity-50 transition-colors"
            title="Refresh Pricing Data"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-emerald-600" : ""}`} />
            <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* Floating Notification Toast */}
      {notification && (
        <div
          className={`flex items-center justify-between p-4 rounded-lg shadow-md border ${
            notification.type === "success"
              ? "bg-green-50 border-green-200 text-green-800"
              : "bg-red-50 border-red-200 text-red-800"
          } transition-all duration-300`}
        >
          <div className="flex items-center gap-3">
            {notification.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            )}
            <span className="text-sm font-medium">{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-gray-400 hover:text-gray-600 ml-4"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Segmented Tab Navigation */}
      <div className="flex border-b border-gray-200 bg-gray-100/70 p-1.5 rounded-xl max-w-md">
        <button
          onClick={() => setActiveTab("base")}
          className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2 ${
            activeTab === "base"
              ? "bg-white text-gray-900 shadow-sm font-semibold"
              : "text-gray-600 hover:text-gray-900"
          }`}
        >
          <Package className="w-4 h-4 text-blue-600" />
          <span>Base Retail Prices</span>
        </button>
        <button
          onClick={() => setActiveTab("special")}
          className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2 ${
            activeTab === "special"
              ? "bg-white text-gray-900 shadow-sm font-semibold"
              : "text-gray-600 hover:text-gray-900"
          }`}
        >
          <Sparkles className="w-4 h-4 text-emerald-600" />
          <span>Out-of-Town Special Rates</span>
          {specialPrices.length > 0 && (
            <span className="ml-1 text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
              {specialPrices.length}
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: Base Retail Prices */}
      {activeTab === "base" && (
        <div className="space-y-6">
          {/* Quick Notice Banner */}
          <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 flex items-start gap-3">
            <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm">
              <p className="font-semibold text-blue-950">
                Standard Base Retail Price Rules:
              </p>
              <p className="mt-0.5 text-blue-800">
                Base prices are set per packet and apply automatically to all general sales and factory stock deliveries.
                Updating a base price instantly syncs with your catalog.
              </p>
            </div>
          </div>

          {/* Base Prices Table Card */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                  <Package className="w-5 h-5 text-blue-600" />
                  <span>Standard Product Catalog & Base Prices</span>
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Retail rates stored in Supabase product_types table.
                </p>
              </div>
              <span className="text-xs font-mono text-gray-500 bg-gray-200/80 px-2.5 py-1 rounded-full">
                {productTypes.length} bottle categories
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-200 text-xs font-semibold uppercase tracking-wider text-gray-500">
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
                <tbody className="divide-y divide-gray-200 text-sm">
                  {loading ? (
                    // Loading skeleton
                    Array.from({ length: 4 }).map((_, idx) => (
                      <tr key={idx} className="animate-pulse">
                        <td className="px-6 py-4">
                          <div className="h-5 w-24 bg-gray-200 rounded" />
                        </td>
                        <td className="px-6 py-4">
                          <div className="h-4 w-32 bg-gray-200 rounded" />
                        </td>
                        <td className="px-6 py-4">
                          <div className="h-6 w-20 bg-gray-200 rounded" />
                        </td>
                        <td className="px-6 py-4">
                          <div className="h-4 w-16 bg-gray-200 rounded" />
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="h-8 w-20 bg-gray-200 rounded ml-auto" />
                        </td>
                      </tr>
                    ))
                  ) : productTypes.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-6 py-8 text-center text-gray-500 text-sm">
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
                        <tr key={product.id} className="hover:bg-gray-50/80 transition-colors">
                          {/* Bottle Category */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 font-bold text-sm">
                                {product.size_name}
                              </div>
                              <div>
                                <div className="font-semibold text-gray-900">
                                  {formatSizeName(product.size_name)}
                                </div>
                                <div className="text-xs text-gray-400 font-mono">
                                  ID: {product.id}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Packaging info */}
                          <td className="px-6 py-4 whitespace-nowrap text-gray-700">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-gray-100 text-xs font-medium text-gray-800">
                              <Layers className="w-3.5 h-3.5 text-gray-500" />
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
                                    className="block w-full pr-10 pl-3 py-1.5 text-sm border border-blue-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold"
                                    autoFocus
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") handleSaveBasePrice(product.id);
                                      if (e.key === "Escape") handleCancelEditBase();
                                    }}
                                  />
                                  <span className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs font-bold text-gray-400 pointer-events-none">
                                    ETB
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-baseline gap-1.5">
                                <span className="text-lg font-bold text-gray-900">
                                  {product.base_price_per_packet.toLocaleString()}
                                </span>
                                <span className="text-xs font-medium text-gray-500 uppercase">
                                  ETB / pack
                                </span>
                              </div>
                            )}
                          </td>

                          {/* Unit price calculation */}
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 font-mono">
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
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm"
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
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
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
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-600 hover:text-white transition-all shadow-sm"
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
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-emerald-50 to-teal-50 border-b border-gray-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-600" />
                <h2 className="text-base font-semibold text-gray-900">
                  Assign Out-of-Town Special Rate
                </h2>
              </div>
              <span className="text-xs text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full font-medium">
                Custom Rep Pricing
              </span>
            </div>

            <form onSubmit={handleSaveSpecialPrice} className="p-6">
              {specialFormError && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 flex items-center gap-2 text-sm text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                  <span>{specialFormError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Field 1: Active Sales Representative Dropdown */}
                <div>
                  <label htmlFor="salesRepSelect" className="block text-sm font-medium text-gray-700 mb-1">
                    Sales Representative <span className="text-red-500">*</span>
                  </label>
                  <div className="relative rounded-lg shadow-sm">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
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
                      className="block w-full pl-10 pr-3 py-2.5 border border-gray-300 bg-white rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                    >
                      <option value="">-- Choose Active Sales Rep --</option>
                      {salesReps.map((rep) => (
                        <option key={rep.id} value={rep.id}>
                          {rep.name} ({rep.phone || "No phone"})
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Only active sales team members are listed
                  </p>
                </div>

                {/* Field 2: Bottle Category */}
                <div>
                  <label htmlFor="bottleSelect" className="block text-sm font-medium text-gray-700 mb-1">
                    Bottle Category <span className="text-red-500">*</span>
                  </label>
                  <div className="relative rounded-lg shadow-sm">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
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
                      className="block w-full pl-10 pr-3 py-2.5 border border-gray-300 bg-white rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                    >
                      {productTypes.map((p) => (
                        <option key={p.id} value={p.id}>
                          {formatSizeName(p.size_name)} — Base: {p.base_price_per_packet} ETB/pack
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Select product to override standard base rate
                  </p>
                </div>

                {/* Field 3: Special Custom Price Input */}
                <div>
                  <label htmlFor="specialRateInput" className="block text-sm font-medium text-gray-700 mb-1">
                    Special Rate / Packet (ETB) <span className="text-red-500">*</span>
                  </label>
                  <div className="relative rounded-lg shadow-sm">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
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
                      className="block w-full pl-10 pr-12 py-2.5 border border-gray-300 rounded-lg text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 font-semibold"
                    />
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs font-bold text-gray-400 pointer-events-none">
                      ETB
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Custom rate for out-of-town distribution
                  </p>
                </div>
              </div>

              {/* Real-time Base Price vs Special Price Visual Delta */}
              {currentlySelectedProduct && specialPriceInput && !isNaN(parseFloat(specialPriceInput)) && (
                <div className="mt-4 p-3 rounded-lg bg-gray-50 border border-gray-200 flex flex-wrap items-center gap-4 text-xs sm:text-sm">
                  <span className="text-gray-600">
                    Standard Base: <strong>{currentlySelectedProduct.base_price_per_packet} ETB</strong>
                  </span>
                  <span>→</span>
                  <span className="text-emerald-700 font-semibold">
                    New Special: <strong>{parseFloat(specialPriceInput)} ETB</strong>
                  </span>
                  {(() => {
                    const diff = parseFloat(specialPriceInput) - currentlySelectedProduct.base_price_per_packet;
                    if (diff === 0) return <span className="text-gray-500">(Same as standard base price)</span>;
                    return diff < 0 ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        <TrendingDown className="w-3.5 h-3.5" />
                        {Math.abs(diff).toFixed(2)} ETB discount per pack
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-700 font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        <TrendingUp className="w-3.5 h-3.5" />
                        +{diff.toFixed(2)} ETB markup per pack
                      </span>
                    );
                  })()}
                </div>
              )}

              <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-gray-100">
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Overrides will safely persist in the <strong>special_prices</strong> table.</span>
                </div>
                <button
                  type="submit"
                  disabled={isSubmittingSpecial}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:opacity-50 transition-colors shadow-sm"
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
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-gray-200 bg-gray-50/50 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                  <Tag className="w-5 h-5 text-emerald-600" />
                  <span>Configured Special Rates Roster</span>
                  <span className="text-xs font-normal text-gray-500 bg-gray-200/80 px-2.5 py-0.5 rounded-full">
                    {filteredSpecialPrices.length} active override(s)
                  </span>
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Assigned custom rates for out-of-town trips. Representatives not listed here use standard base pricing.
                </p>
              </div>

              {/* Filter by Sales Rep */}
              <div className="flex items-center gap-2">
                <label htmlFor="filterRep" className="text-xs font-medium text-gray-600">
                  Filter by Rep:
                </label>
                <select
                  id="filterRep"
                  value={repFilter}
                  onChange={(e) => setRepFilter(e.target.value)}
                  className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                  <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold uppercase tracking-wider text-gray-500">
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
                <tbody className="divide-y divide-gray-200 text-sm">
                  {loading ? (
                    Array.from({ length: 3 }).map((_, idx) => (
                      <tr key={idx} className="animate-pulse">
                        <td className="px-6 py-4">
                          <div className="h-4 w-32 bg-gray-200 rounded" />
                        </td>
                        <td className="px-6 py-4">
                          <div className="h-4 w-20 bg-gray-200 rounded" />
                        </td>
                        <td className="px-6 py-4">
                          <div className="h-5 w-24 bg-gray-200 rounded" />
                        </td>
                        <td className="px-6 py-4">
                          <div className="h-4 w-20 bg-gray-200 rounded" />
                        </td>
                        <td className="px-6 py-4">
                          <div className="h-6 w-16 bg-gray-200 rounded" />
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="h-8 w-20 bg-gray-200 rounded ml-auto" />
                        </td>
                      </tr>
                    ))
                  ) : filteredSpecialPrices.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="px-6 py-10 text-center text-gray-500 text-sm">
                        <div className="max-w-sm mx-auto flex flex-col items-center">
                          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-full mb-2">
                            <Tag className="w-6 h-6" />
                          </div>
                          <p className="font-semibold text-gray-900">No special rates configured</p>
                          <p className="text-xs text-gray-500 mt-1">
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
                        <tr key={sp.id} className="hover:bg-gray-50/70 transition-colors">
                          {/* Sales Rep */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="font-medium text-gray-900">
                              {rep?.name || <span className="text-gray-400 italic">Unknown Rep</span>}
                            </div>
                            <div className="text-xs text-gray-500">
                              {rep?.phone || "No phone"}
                            </div>
                          </td>

                          {/* Category */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                              {formatSizeName(product?.size_name || "N/A")}
                            </span>
                          </td>

                          {/* Special Rate */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="text-base font-bold text-emerald-700">
                              {specialPrice.toLocaleString()} ETB
                            </span>
                            <span className="text-xs text-gray-400 ml-1">/ pack</span>
                          </td>

                          {/* Standard Base */}
                          <td className="px-6 py-4 whitespace-nowrap text-gray-600 text-sm">
                            {basePrice.toLocaleString()} ETB / pack
                          </td>

                          {/* Delta */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            {diff === 0 ? (
                              <span className="text-xs text-gray-400 font-medium">Equal to base</span>
                            ) : diff < 0 ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                <TrendingDown className="w-3.5 h-3.5" />
                                -{Math.abs(diff).toFixed(2)} ETB
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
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
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-rose-600 bg-white border border-rose-200 rounded-lg hover:bg-rose-50 hover:text-rose-700 transition-colors shadow-sm"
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

            <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-200 flex items-center justify-between text-xs text-gray-500">
              <span>Showing {filteredSpecialPrices.length} custom rate override(s)</span>
              <span className="font-mono">special_prices table</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


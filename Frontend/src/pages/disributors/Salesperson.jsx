import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useOutletContext } from "react-router-dom";
import {
  LayoutGrid,
  Package,
  FileText,
  BarChart3,
  Truck,
  LogOut,
  Search,
  Bell,
  RefreshCw,
  ChevronRight,
  ChevronDown,
  ArrowUpRight,
  ArrowDownRight,
  Droplet,
  X,
  Menu,
  DollarSign,
  Milk,
} from "lucide-react";
import {
  fetchAssignedStock,
  fetchSalesHistoryByRep,
  fetchActiveSalesReps,
} from "../../api/salesService";
import { fetchDistributionHistory } from "../../api/inventoryService";
import AssignedStock from "./AssignedStock";
import InsertSale from "./InsertSale";
import SellingHistory from "./SellingHistory";
import DistributionHistory from "../../component/DistributionHistory";

const DONUT_COLORS = ["#0369a1", "#06b6d4", "#0c4a6e", "#38bdf8", "#0284c7", "#7dd3fc"];

const formatSizeLabel = (size) => {
  if (!size) return "Pack";
  const s = size.trim();
  if (s === "1/2L") return "500ml (1/2L)";
  if (s === "1/4L") return "250ml (1/4L)";
  return s;
};

export default function Salesperson() {
  const outletContext = useOutletContext() || {};
  const currentUser = outletContext.user || null;
  const onLogout = outletContext.onLogout;
  const isSalesRole = currentUser?.role?.trim().toLowerCase() === "sales";

  const [activeSection, setActiveSection] = useState("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showAlerts, setShowAlerts] = useState(false);
  const alertsRef = useRef(null);

  const [globalSearch, setGlobalSearch] = useState("");
  const [chartRange, setChartRange] = useState("5months");
  const [tableDataset, setTableDataset] = useState("sales"); // 'sales' | 'stock' | 'distributions'
  const [tableCategoryFilter, setTableCategoryFilter] = useState("all");
  const [refreshingAll, setRefreshingAll] = useState(false);

  const [selectedRepId, setSelectedRepId] = useState(
    isSalesRole && currentUser?.id ? currentUser.id : ""
  );
  const [assignedStock, setAssignedStock] = useState({
    rep: null,
    summary: { totalCases: 0, totalBottles: 0, totalLiters: 0, totalValueETB: 0 },
    categories: [],
    batches: [],
  });
  const [loadingStock, setLoadingStock] = useState(true);

  const [salesRows, setSalesRows] = useState([]);
  const [loadingSales, setLoadingSales] = useState(true);

  const [distributionRows, setDistributionRows] = useState([]);
  const [loadingDistributions, setLoadingDistributions] = useState(true);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (alertsRef.current && !alertsRef.current.contains(event.target)) {
        setShowAlerts(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (isSalesRole && currentUser?.id) {
      setSelectedRepId(currentUser.id);
      return;
    }
    if (!selectedRepId) {
      fetchActiveSalesReps()
        .then((reps) => {
          if (reps?.[0]?.id) {
            setSelectedRepId(reps[0].id);
          } else {
            setLoadingStock(false);
            setLoadingSales(false);
            setLoadingDistributions(false);
          }
        })
        .catch(() => {
          setLoadingStock(false);
          setLoadingSales(false);
          setLoadingDistributions(false);
        });
    }
  }, [isSalesRole, currentUser, selectedRepId]);

  const loadSalesOverview = useCallback(async (repId) => {
    if (!repId) return;
    try {
      setLoadingStock(true);
      setLoadingSales(true);
      setLoadingDistributions(true);

      const [stockRes, salesRes, distRes] = await Promise.all([
        fetchAssignedStock(repId),
        fetchSalesHistoryByRep(repId),
        fetchDistributionHistory(200, repId),
      ]);

      setAssignedStock(
        stockRes || {
          rep: null,
          summary: { totalCases: 0, totalBottles: 0, totalLiters: 0, totalValueETB: 0 },
          categories: [],
          batches: [],
        }
      );

      const flattenedSales = [];
      (salesRes || []).forEach((record) => {
        const repName = record.users?.name || currentUser?.name || "Sales Rep";
        const rawDate = record.sale_date ? new Date(record.sale_date) : new Date(0);
        const dateStr = record.sale_date
          ? new Date(record.sale_date).toLocaleDateString()
          : "-";
        (record.sales_record_items || []).forEach((item) => {
          const prod = item.product_types || {};
          const size = prod.size_name || "Standard";
          const qty = item.packet_count || 0;
          const unitPrice = item.unit_price_applied ?? prod.base_price_per_packet ?? 0;
          flattenedSales.push({
            id: `${record.id}-${item.id}`,
            saleId: record.id,
            repName,
            category: formatSizeLabel(size),
            quantity: qty,
            unitPrice,
            totalPrice: qty * unitPrice,
            date: dateStr,
            rawDate,
          });
        });
      });
      setSalesRows(flattenedSales);

      const flattenedDist = [];
      (distRes || []).forEach((dist) => {
        const keeperName = dist.keeper?.name || "Storekeeper";
        const rawDate = dist.distribution_date
          ? new Date(dist.distribution_date)
          : new Date(0);
        const dateStr = dist.distribution_date
          ? new Date(dist.distribution_date).toLocaleDateString()
          : "-";
        (dist.distribution_items || []).forEach((item) => {
          const prod = item.product_types || {};
          const size = prod.size_name || "Standard";
          const qty = item.packet_count || 0;
          const unitPrice = prod.base_price_per_packet || 0;
          flattenedDist.push({
            id: `${dist.id}-${item.id}`,
            distId: dist.id,
            keeperName,
            category: formatSizeLabel(size),
            quantity: qty,
            totalValue: qty * unitPrice,
            date: dateStr,
            rawDate,
          });
        });
      });
      setDistributionRows(flattenedDist);
    } catch (err) {
      console.error("Failed to load sales dashboard data:", err);
    } finally {
      setLoadingStock(false);
      setLoadingSales(false);
      setLoadingDistributions(false);
    }
  }, [currentUser]);

  useEffect(() => {
    if (selectedRepId) {
      loadSalesOverview(selectedRepId);
    }
  }, [selectedRepId, loadSalesOverview]);

  const refreshAllData = async () => {
    if (!selectedRepId) return;
    try {
      setRefreshingAll(true);
      await loadSalesOverview(selectedRepId);
    } finally {
      setRefreshingAll(false);
    }
  };

  // KPI Metrics
  const onHandCases = assignedStock?.summary?.totalCases || 0;
  const totalSoldCases = useMemo(
    () => salesRows.reduce((sum, item) => sum + item.quantity, 0),
    [salesRows]
  );
  const totalSalesRevenue = useMemo(
    () => salesRows.reduce((sum, item) => sum + item.totalPrice, 0),
    [salesRows]
  );
  const totalAssignedCases = useMemo(
    () => distributionRows.reduce((sum, item) => sum + item.quantity, 0),
    [distributionRows]
  );
  const salesOrderCount = useMemo(
    () => new Set(salesRows.map((r) => r.saleId)).size,
    [salesRows]
  );
  const lowStockCategories = useMemo(
    () =>
      (assignedStock?.categories || []).filter(
        (c) => c.distributedCases > 0 && c.onHandCases <= 5
      ),
    [assignedStock]
  );

  // Bar Chart (Assigned vs Sold)
  const monthlyChartData = useMemo(() => {
    const monthsCount = chartRange === "6months" ? 6 : chartRange === "30days" ? 4 : 5;
    const buckets = [];
    const now = new Date();

    if (chartRange === "30days") {
      for (let i = 3; i >= 0; i--) {
        const end = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
        const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
        const label = `Wk ${4 - i}`;
        const assigned = distributionRows
          .filter((r) => r.rawDate >= start && r.rawDate <= end)
          .reduce((s, r) => s + r.quantity, 0);
        const sold = salesRows
          .filter((r) => r.rawDate >= start && r.rawDate <= end)
          .reduce((s, r) => s + r.quantity, 0);
        buckets.push({ label, assigned, sold });
      }
    } else {
      for (let i = monthsCount - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthIdx = d.getMonth();
        const year = d.getFullYear();
        const label = d.toLocaleString("en-US", { month: "long" });
        const assigned = distributionRows
          .filter(
            (r) =>
              r.rawDate instanceof Date &&
              r.rawDate.getMonth() === monthIdx &&
              r.rawDate.getFullYear() === year
          )
          .reduce((s, r) => s + r.quantity, 0);
        const sold = salesRows
          .filter(
            (r) =>
              r.rawDate instanceof Date &&
              r.rawDate.getMonth() === monthIdx &&
              r.rawDate.getFullYear() === year
          )
          .reduce((s, r) => s + r.quantity, 0);
        buckets.push({ label, assigned, sold });
      }
    }

    const maxVal = Math.max(10, ...buckets.flatMap((b) => [b.assigned, b.sold]));
    return { buckets, maxVal };
  }, [chartRange, distributionRows, salesRows]);

  // Donut Ring for Rep's On-Hand Stock
  const stockDonut = useMemo(() => {
    const items = (assignedStock?.categories || []).filter((c) => c.onHandCases > 0);
    const total = items.reduce((sum, c) => sum + c.onHandCases, 0);
    const radius = 52;
    const circumference = 2 * Math.PI * radius;

    if (total === 0) {
      return { total: 0, radius, circumference, segments: [] };
    }

    let offset = 0;
    const segments = items.map((item, idx) => {
      const fraction = item.onHandCases / total;
      const dash = fraction * circumference;
      const seg = {
        ...item,
        label: formatSizeLabel(item.sizeName),
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
        dashArray: `${Math.max(dash - 4, 2)} ${circumference}`,
        dashOffset: -offset,
      };
      offset += dash;
      return seg;
    });

    return { total, radius, circumference, segments };
  }, [assignedStock]);

  // Filtered overview table rows
  const filteredSales = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return salesRows.filter((r) => {
      const matchesCat =
        tableCategoryFilter === "all" ||
        r.category.toLowerCase() === tableCategoryFilter.toLowerCase();
      const matchesSearch =
        !q ||
        r.category.toLowerCase().includes(q) ||
        r.repName.toLowerCase().includes(q) ||
        r.date.includes(q);
      return matchesCat && matchesSearch;
    });
  }, [salesRows, tableCategoryFilter, globalSearch]);

  const filteredStock = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return (assignedStock?.categories || []).filter((c) => {
      const label = formatSizeLabel(c.sizeName);
      const matchesCat =
        tableCategoryFilter === "all" ||
        label.toLowerCase() === tableCategoryFilter.toLowerCase();
      const matchesSearch = !q || label.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [assignedStock, tableCategoryFilter, globalSearch]);

  const filteredDistributions = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return distributionRows.filter((r) => {
      const matchesCat =
        tableCategoryFilter === "all" ||
        r.category.toLowerCase() === tableCategoryFilter.toLowerCase();
      const matchesSearch =
        !q ||
        r.category.toLowerCase().includes(q) ||
        r.keeperName.toLowerCase().includes(q) ||
        r.date.includes(q);
      return matchesCat && matchesSearch;
    });
  }, [distributionRows, tableCategoryFilter, globalSearch]);

  const handleMenuClick = (section, e) => {
    if (e) e.preventDefault();
    setActiveSection(section);
    setMobileMenuOpen(false);
    if (section === "overview") {
      refreshAllData();
    }
  };

  const sidebarItems = [
    { id: "overview", label: "Dashboard", icon: LayoutGrid, hasChevron: false },
    { id: "received", label: "Assigned Stock", icon: Package, hasChevron: true },
    { id: "insert", label: "Record Sale", icon: FileText, hasChevron: true },
    { id: "history", label: "Selling History", icon: BarChart3, hasChevron: true },
    { id: "distributionHistory", label: "Distribution History", icon: Truck, hasChevron: true },
  ];

  const repInitials = (currentUser?.name || currentUser?.role || "SR")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="relative flex min-h-[calc(100vh-3rem)] flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white font-sans text-slate-900 shadow-[0_24px_64px_rgba(2,12,27,0.08)] lg:flex-row">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col justify-between border-r border-slate-200/80 bg-slate-50/95 p-5 transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div>
          {/* Brand Logo */}
          <div className="mb-8 flex items-center justify-between px-2">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-sky-700 text-white shadow-sm shadow-sky-700/25">
                <Droplet className="h-5 w-5 fill-cyan-300/25 text-cyan-200" />
              </span>
              <div className="leading-tight">
                <span className="block text-sm font-bold tracking-tight text-slate-900">
                  Water <span className="font-semibold text-sky-700">Distribution</span>
                </span>
                <span className="block text-[10px] font-medium uppercase tracking-widest text-slate-400">
                  Sales Portal
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Primary Navigation */}
          <nav className="space-y-1.5">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={(e) => handleMenuClick(item.id, e)}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? "bg-sky-700 text-white shadow-sm shadow-sky-700/20"
                      : "text-slate-600 hover:bg-sky-50 hover:text-sky-700"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`h-4 w-4 ${
                        isActive ? "text-cyan-300" : "text-slate-400"
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.hasChevron && (
                    <ChevronRight
                      className={`h-3.5 w-3.5 ${
                        isActive ? "text-sky-200" : "text-slate-400"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Utility Links */}
        <div className="mt-8 space-y-1.5 border-t border-slate-200/80 pt-5">
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-600"
            >
              <LogOut className="h-4 w-4 text-slate-400" />
              <span>Logout</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col bg-white">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-white px-5 py-4 sm:px-7">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="relative w-full max-w-xs sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search sales, stock, dispatches..."
                className="w-full rounded-xl border border-slate-200/90 bg-slate-50/80 py-2 pl-10 pr-8 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:ring-2 focus:ring-sky-600/15"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => setGlobalSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-5">
            <div className="hidden items-center gap-5 text-sm font-medium text-slate-600 md:flex">
              <button
                type="button"
                onClick={(e) => handleMenuClick("insert", e)}
                className={`cursor-pointer transition hover:text-sky-700 ${
                  activeSection === "insert" ? "font-semibold text-sky-700" : ""
                }`}
              >
                Record Sale
              </button>
              <button
                type="button"
                onClick={(e) => handleMenuClick("history", e)}
                className={`cursor-pointer transition hover:text-sky-700 ${
                  activeSection === "history" ? "font-semibold text-sky-700" : ""
                }`}
              >
                Selling History
              </button>
            </div>

            <button
              type="button"
              onClick={refreshAllData}
              disabled={refreshingAll}
              title="Refresh sales dashboard"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50/70 text-slate-600 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshingAll ? "animate-spin text-sky-700" : ""}`}
              />
            </button>

            {/* Rep Stock Alert Bell */}
            <div className="relative" ref={alertsRef}>
              <button
                type="button"
                onClick={() => setShowAlerts((prev) => !prev)}
                title="Assigned stock alerts"
                className="relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50/70 text-slate-600 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
              >
                <Bell className="h-4 w-4" />
                {lowStockCategories.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                    {lowStockCategories.length}
                  </span>
                )}
              </button>

              {showAlerts && (
                <div className="absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      On-Hand Alerts
                    </span>
                    <span className="text-xs font-semibold text-sky-700">
                      {lowStockCategories.length} alert(s)
                    </span>
                  </div>
                  {lowStockCategories.length === 0 ? (
                    <p className="py-3 text-center text-xs text-slate-500">
                      Your assigned stock levels look good.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {lowStockCategories.map((item) => (
                        <div
                          key={item.productId}
                          className="flex items-center justify-between rounded-xl bg-red-50/80 px-3 py-2 text-xs"
                        >
                          <span className="font-semibold text-slate-800">
                            {formatSizeLabel(item.sizeName)}
                          </span>
                          <span className="font-bold text-red-600">
                            {item.onHandCases} cases left
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Sales Rep Avatar Chip */}
            <div className="flex items-center gap-2.5 rounded-full border border-slate-200 bg-slate-50/80 py-1 pl-1 pr-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-700 text-xs font-bold text-white shadow-xs">
                {repInitials}
              </div>
              <div className="hidden text-left text-xs sm:block">
                <p className="font-semibold leading-tight text-slate-900">
                  {currentUser?.name || "Sales Rep"}
                </p>
                <p className="text-[10px] font-medium text-slate-500">
                  {currentUser?.role || "Sales"}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Main Canvas */}
        <div className="flex-1 space-y-6 p-5 sm:p-7">
          {activeSection === "overview" && (
            <>
              {/* Greeting & Quick Actions */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[1.65rem]">
                    Hi, {currentUser?.name || "Sales Rep"}
                  </h1>
                  <p className="mt-0.5 text-sm text-slate-500">
                    This is your assigned stock and daily sales overview so far
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => handleMenuClick("received", e)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
                  >
                    <Package className="h-3.5 w-3.5 text-sky-700" />
                    <span>Assigned Stock</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleMenuClick("insert", e)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-sky-700 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-sky-700/20 transition hover:bg-sky-600"
                  >
                    <FileText className="h-3.5 w-3.5 text-cyan-300" />
                    <span>Record Sale</span>
                  </button>
                </div>
              </div>

              {/* Top Split Grid: 2x2 KPI Cards + Sales & Dispatch Performance */}
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:col-span-5">
                  <button
                    type="button"
                    onClick={(e) => handleMenuClick("received", e)}
                    className="flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 text-left transition hover:border-sky-300 hover:bg-sky-50/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-sky-100 bg-white text-sky-700 shadow-2xs">
                        <Milk className="h-4 w-4" />
                      </span>
                      {lowStockCategories.length > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-600">
                          <ArrowDownRight className="h-3 w-3" />
                          {lowStockCategories.length} low
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Ready
                        </span>
                      )}
                    </div>
                    <div className="mt-5">
                      <p className="text-2xl font-bold tracking-tight text-slate-900">
                        {onHandCases.toLocaleString()}
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-500">
                        On-hand cases
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => handleMenuClick("history", e)}
                    className="flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 text-left transition hover:border-sky-300 hover:bg-sky-50/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-sky-100 bg-white text-sky-700 shadow-2xs">
                        <BarChart3 className="h-4 w-4" />
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        <ArrowUpRight className="h-3 w-3" />
                        {salesOrderCount} sales
                      </span>
                    </div>
                    <div className="mt-5">
                      <p className="text-2xl font-bold tracking-tight text-slate-900">
                        {totalSoldCases.toLocaleString()}
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-500">
                        Total sold cases
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => handleMenuClick("distributionHistory", e)}
                    className="flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 text-left transition hover:border-sky-300 hover:bg-sky-50/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-sky-100 bg-white text-sky-700 shadow-2xs">
                        <Truck className="h-4 w-4" />
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                        {(assignedStock?.batches || []).length} batches
                      </span>
                    </div>
                    <div className="mt-5">
                      <p className="text-2xl font-bold tracking-tight text-slate-900">
                        {totalAssignedCases.toLocaleString()}
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-500">
                        Assigned from store
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => handleMenuClick("history", e)}
                    className="flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 text-left transition hover:border-sky-300 hover:bg-sky-50/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-sky-100 bg-white text-sky-700 shadow-2xs">
                        <DollarSign className="h-4 w-4" />
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        ETB
                      </span>
                    </div>
                    <div className="mt-5">
                      <p className="truncate text-2xl font-bold tracking-tight text-slate-900">
                        {totalSalesRevenue.toLocaleString()}
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-500">
                        Total sales revenue
                      </p>
                    </div>
                  </button>
                </div>

                {/* Right Card: Sales & Dispatch Performance Bar Chart */}
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/50 p-5 sm:p-6 xl:col-span-7">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Sales &amp; Dispatch Performance
                      </h2>
                      <div className="mt-2 flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600">
                        <span className="inline-flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full bg-sky-700" />
                          Assigned Cases
                        </span>
                        <span className="inline-flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
                          Sold Cases
                        </span>
                      </div>
                    </div>

                    <div className="relative">
                      <select
                        value={chartRange}
                        onChange={(e) => setChartRange(e.target.value)}
                        aria-label="Chart timeframe"
                        className="cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white py-1.5 pl-3 pr-8 text-xs font-medium text-slate-700 outline-none focus:border-sky-600"
                      >
                        <option value="5months">Last 5 months</option>
                        <option value="6months">Last 6 months</option>
                        <option value="30days">Last 4 weeks</option>
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    </div>
                  </div>

                  <div className="mt-6 flex items-end gap-4">
                    <div className="hidden h-48 flex-col justify-between pb-6 text-[11px] font-medium text-slate-400 sm:flex">
                      <span>{monthlyChartData.maxVal.toLocaleString()}</span>
                      <span>{Math.round(monthlyChartData.maxVal * 0.66).toLocaleString()}</span>
                      <span>{Math.round(monthlyChartData.maxVal * 0.33).toLocaleString()}</span>
                      <span>0</span>
                    </div>

                    <div className="grid flex-1 grid-cols-4 gap-3 sm:grid-cols-5 sm:gap-5">
                      {monthlyChartData.buckets.map((bucket) => {
                        const assignedHeight = Math.max(
                          6,
                          Math.round((bucket.assigned / monthlyChartData.maxVal) * 100)
                        );
                        const soldHeight = Math.max(
                          6,
                          Math.round((bucket.sold / monthlyChartData.maxVal) * 100)
                        );
                        return (
                          <div key={bucket.label} className="flex flex-col items-center gap-2.5">
                            <div className="flex h-44 w-full items-end justify-center gap-2 sm:gap-2.5">
                              <div className="group relative flex h-full w-3.5 items-end sm:w-4">
                                <div
                                  style={{ height: `${assignedHeight}%` }}
                                  className="w-full rounded-full bg-sky-700 transition-all duration-300 group-hover:bg-sky-600"
                                  title={`Assigned: ${bucket.assigned.toLocaleString()} cases`}
                                />
                              </div>
                              <div className="group relative flex h-full w-3.5 items-end sm:w-4">
                                <div
                                  style={{ height: `${soldHeight}%` }}
                                  className="w-full rounded-full bg-cyan-400 transition-all duration-300 group-hover:bg-cyan-300"
                                  title={`Sold: ${bucket.sold.toLocaleString()} cases`}
                                />
                              </div>
                            </div>
                            <span className="truncate text-[11px] font-medium text-slate-500">
                              {bucket.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Split Grid: Operations Table + On-Hand Stock Mix Donut */}
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                {/* Bottom-Left Table */}
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-5 sm:p-6 xl:col-span-8">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <h2 className="text-base font-bold text-slate-900">
                      {tableDataset === "sales"
                        ? "Recent Sales Transactions"
                        : tableDataset === "stock"
                        ? "Assigned Stock Balance"
                        : "Dispatches Received"}
                    </h2>

                    <div className="relative w-full sm:w-56">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={globalSearch}
                        onChange={(e) => setGlobalSearch(e.target.value)}
                        placeholder="Filter table..."
                        className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-700 outline-none placeholder:text-slate-400 focus:border-sky-600"
                      />
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="relative">
                      <select
                        value={tableDataset}
                        onChange={(e) => {
                          setTableDataset(e.target.value);
                          setTableCategoryFilter("all");
                        }}
                        className="w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white px-3 py-2 pr-8 text-xs font-medium text-slate-700 outline-none focus:border-sky-600"
                      >
                        <option value="sales">Recent Sales</option>
                        <option value="stock">Assigned Stock Balance</option>
                        <option value="distributions">Dispatches Received</option>
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    </div>

                    <div className="relative">
                      <select
                        value={tableCategoryFilter}
                        onChange={(e) => setTableCategoryFilter(e.target.value)}
                        className="w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white px-3 py-2 pr-8 text-xs font-medium text-slate-700 outline-none focus:border-sky-600"
                      >
                        <option value="all">All bottle categories</option>
                        {(assignedStock?.categories || []).map((c) => {
                          const label = formatSizeLabel(c.sizeName);
                          return (
                            <option key={c.productId} value={label}>
                              {label}
                            </option>
                          );
                        })}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    </div>
                  </div>

                  <div className="mt-4 overflow-x-auto rounded-xl bg-white/80">
                    {tableDataset === "sales" ? (
                      <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            <th className="px-4 py-3">Category</th>
                            <th className="px-4 py-3">Sold Cases</th>
                            <th className="px-4 py-3">Unit Price</th>
                            <th className="px-4 py-3">Date</th>
                            <th className="px-4 py-3 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          {loadingSales ? (
                            <tr>
                              <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                                Loading sales records...
                              </td>
                            </tr>
                          ) : filteredSales.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                                No matching sales found.
                              </td>
                            </tr>
                          ) : (
                            filteredSales.slice(0, 6).map((row) => (
                              <tr key={row.id} className="transition hover:bg-sky-50/40">
                                <td className="px-4 py-3 font-semibold text-slate-900">
                                  {row.category}
                                </td>
                                <td className="px-4 py-3">{row.quantity.toLocaleString()} cases</td>
                                <td className="px-4 py-3">{row.unitPrice.toLocaleString()} ETB</td>
                                <td className="px-4 py-3 text-slate-500">{row.date}</td>
                                <td className="px-4 py-3 text-right font-semibold text-sky-700">
                                  {row.totalPrice.toLocaleString()} ETB
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    ) : tableDataset === "stock" ? (
                      <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            <th className="px-4 py-3">Category</th>
                            <th className="px-4 py-3">Assigned</th>
                            <th className="px-4 py-3">Sold</th>
                            <th className="px-4 py-3">On Hand</th>
                            <th className="px-4 py-3 text-right">Rate</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          {loadingStock ? (
                            <tr>
                              <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                                Loading assigned stock...
                              </td>
                            </tr>
                          ) : filteredStock.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                                No matching assigned stock found.
                              </td>
                            </tr>
                          ) : (
                            filteredStock.map((c) => (
                              <tr key={c.productId} className="transition hover:bg-sky-50/40">
                                <td className="px-4 py-3 font-semibold text-slate-900">
                                  {formatSizeLabel(c.sizeName)}
                                </td>
                                <td className="px-4 py-3">{c.distributedCases} cases</td>
                                <td className="px-4 py-3">{c.soldCases} cases</td>
                                <td className="px-4 py-3 font-semibold text-sky-700">
                                  {c.onHandCases} cases
                                </td>
                                <td className="px-4 py-3 text-right">
                                  {c.ratePerPacket.toLocaleString()} ETB
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    ) : (
                      <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            <th className="px-4 py-3">Storekeeper</th>
                            <th className="px-4 py-3">Category</th>
                            <th className="px-4 py-3">Cases</th>
                            <th className="px-4 py-3">Date</th>
                            <th className="px-4 py-3 text-right">Value</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          {loadingDistributions ? (
                            <tr>
                              <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                                Loading dispatches...
                              </td>
                            </tr>
                          ) : filteredDistributions.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                                No matching dispatches found.
                              </td>
                            </tr>
                          ) : (
                            filteredDistributions.slice(0, 6).map((row) => (
                              <tr key={row.id} className="transition hover:bg-sky-50/40">
                                <td className="px-4 py-3 font-semibold text-slate-900">
                                  {row.keeperName}
                                </td>
                                <td className="px-4 py-3">{row.category}</td>
                                <td className="px-4 py-3">{row.quantity.toLocaleString()} cases</td>
                                <td className="px-4 py-3 text-slate-500">{row.date}</td>
                                <td className="px-4 py-3 text-right font-semibold text-sky-700">
                                  {row.totalValue.toLocaleString()} ETB
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>

                {/* Bottom-Right On-Hand Stock Mix Donut */}
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/50 p-5 sm:p-6 xl:col-span-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-slate-900">On-Hand Mix</h2>
                    <button
                      type="button"
                      onClick={(e) => handleMenuClick("received", e)}
                      className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-sky-300 hover:text-sky-700"
                    >
                      All Assigned
                    </button>
                  </div>

                  <div className="my-4 flex items-center justify-center">
                    <div className="relative flex h-40 w-40 items-center justify-center">
                      <svg className="h-40 w-40 -rotate-90" viewBox="0 0 132 132">
                        <circle
                          cx="66"
                          cy="66"
                          r={stockDonut.radius}
                          fill="transparent"
                          stroke="#e2e8f0"
                          strokeWidth="15"
                        />
                        {stockDonut.segments.map((seg) => (
                          <circle
                            key={seg.productId}
                            cx="66"
                            cy="66"
                            r={stockDonut.radius}
                            fill="transparent"
                            stroke={seg.color}
                            strokeWidth="15"
                            strokeLinecap="round"
                            strokeDasharray={seg.dashArray}
                            strokeDashoffset={seg.dashOffset}
                          />
                        ))}
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className="text-2xl font-bold tracking-tight text-slate-900">
                          {stockDonut.total.toLocaleString()}
                        </span>
                        <span className="text-[11px] font-medium text-slate-400">
                          On-Hand Cases
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-slate-200/70 pt-4 text-xs">
                    {(assignedStock?.categories || []).length === 0 ? (
                      <span className="col-span-2 text-center text-slate-400">
                        No assigned stock found.
                      </span>
                    ) : (
                      (assignedStock?.categories || []).map((item, idx) => (
                        <div key={item.productId} className="flex items-center justify-between gap-1.5">
                          <span className="flex min-w-0 items-center gap-1.5 text-slate-600">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{
                                backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length],
                              }}
                            />
                            <span className="truncate font-medium">
                              {formatSizeLabel(item.sizeName)}
                            </span>
                          </span>
                          <span className="font-semibold text-slate-900">{item.onHandCases}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {activeSection === "received" && (
            <AssignedStock onBack={() => handleMenuClick("overview")} />
          )}

          {activeSection === "insert" && (
            <InsertSale onBack={() => handleMenuClick("overview")} />
          )}

          {activeSection === "history" && (
            <SellingHistory onBack={() => handleMenuClick("overview")} />
          )}

          {activeSection === "distributionHistory" && (
            <DistributionHistory onBack={() => handleMenuClick("overview")} />
          )}
        </div>
      </div>
    </div>
  );
}

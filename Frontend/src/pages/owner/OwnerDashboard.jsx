import React, { useState, useEffect, useMemo, useRef } from "react";
import { useOutletContext } from "react-router-dom";
import jsPDF from "jspdf";
import {
  LayoutGrid,
  Package,
  Milk,
  BarChart3,
  FileText,
  Users,
  DollarSign,
  Settings,
  LogOut,
  Search,
  Bell,
  RefreshCw,
  ChevronRight,
  ChevronDown,
  ArrowLeft,
  ArrowUpRight,
  ArrowDownRight,
  Droplet,
  Lock,
  Eye,
  EyeOff,
  X,
  Download,
  Menu,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
} from "lucide-react";
import UserManagement from "./UserManagement";
import PriceSetting from "./PriceSetting";
import {
  fetchStockReceiptHistory,
  fetchCurrentInventory,
} from "../../api/inventoryService";
import { fetchAllSalesRecords } from "../../api/salesService";
import { fetchUsers, toggleUserStatus } from "../../api/userService";

const DONUT_COLORS = ["#0369a1", "#06b6d4", "#0c4a6e", "#38bdf8", "#0284c7", "#7dd3fc"];

const formatSizeLabel = (size) => {
  if (!size) return "Pack";
  const s = size.trim();
  if (s === "1/2L") return "500ml (1/2L)";
  if (s === "1/4L") return "250ml (1/4L)";
  return s;
};

export default function OwnerDashboard() {
  const outletContext = useOutletContext() || {};
  const currentUser = outletContext.user || null;
  const onLogout = outletContext.onLogout;

  const [activeSection, setActiveSection] = useState("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showAlerts, setShowAlerts] = useState(false);
  const alertsRef = useRef(null);

  // Settings / Password modal
  const [showSettings, setShowSettings] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const settingsModalRef = useRef(null);

  // Filters & search
  const [globalSearch, setGlobalSearch] = useState("");
  const [chartRange, setChartRange] = useState("5months");
  const [tableDataset, setTableDataset] = useState("team"); // 'team' | 'sales' | 'received'
  const [tableRoleFilter, setTableRoleFilter] = useState("all");
  const [tableStatusFilter, setTableStatusFilter] = useState("all");
  const [soldFilter, setSoldFilter] = useState("all");
  const [reportFilter, setReportFilter] = useState("all");
  const [reportTab, setReportTab] = useState("reconciliation");
  const [refreshingAll, setRefreshingAll] = useState(false);

  // Data states
  const [totalReceivedData, setTotalReceivedData] = useState([]);
  const [loadingReceived, setLoadingReceived] = useState(true);

  const [totalSoldDataState, setTotalSoldDataState] = useState([]);
  const [loadingSold, setLoadingSold] = useState(true);

  const [currentStockData, setCurrentStockData] = useState([]);
  const [loadingCurrentStock, setLoadingCurrentStock] = useState(true);

  const [staffUsers, setStaffUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [togglingUserId, setTogglingUserId] = useState(null);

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
    if (showSettings) {
      document.body.style.overflow = "hidden";
      const handleEscape = (event) => {
        if (event.key === "Escape") setShowSettings(false);
      };
      document.addEventListener("keydown", handleEscape);
      return () => {
        document.removeEventListener("keydown", handleEscape);
        document.body.style.overflow = "unset";
      };
    }
    document.body.style.overflow = "unset";
  }, [showSettings]);

  const loadReceivedStock = async () => {
    try {
      setLoadingReceived(true);
      const data = await fetchStockReceiptHistory(200);
      const flattened = [];
      (data || []).forEach((receipt) => {
        const keeperName = receipt.users?.name || "Warehouse Storekeeper";
        const dateStr = receipt.received_date
          ? new Date(receipt.received_date).toLocaleDateString()
          : "-";
        const rawDate = receipt.received_date ? new Date(receipt.received_date) : new Date(0);
        const items = receipt.stock_receipt_items || [];
        if (items.length === 0) {
          flattened.push({
            id: receipt.id,
            category: "General",
            quantity: 0,
            unitPrice: 0,
            date: dateStr,
            rawDate,
            storeKeeperName: keeperName,
          });
        } else {
          items.forEach((item) => {
            const size = item.product_types?.size_name || "Pack";
            flattened.push({
              id: `${receipt.id}-${item.id}`,
              category: formatSizeLabel(size),
              quantity: item.packet_count || 0,
              unitPrice:
                item.unit_price_per_packet ?? item.product_types?.base_price_per_packet ?? 0,
              date: dateStr,
              rawDate,
              storeKeeperName: keeperName,
            });
          });
        }
      });
      setTotalReceivedData(flattened);
    } catch (err) {
      console.error("Failed to load received stock:", err);
    } finally {
      setLoadingReceived(false);
    }
  };

  const loadSoldStock = async () => {
    try {
      setLoadingSold(true);
      const data = await fetchAllSalesRecords(200);
      const flattened = [];
      (data || []).forEach((sale) => {
        const salesPersonName = sale.users?.name || "Sales Representative";
        const dateStr = sale.sale_date
          ? new Date(sale.sale_date).toLocaleDateString()
          : "-";
        const rawDate = sale.sale_date ? new Date(sale.sale_date) : new Date(0);
        const items = sale.sales_record_items || [];
        if (items.length === 0) {
          flattened.push({
            id: sale.id,
            category: "General",
            quantity: 0,
            unitPrice: 0,
            price: Number(sale.total_amount) || 0,
            date: dateStr,
            rawDate,
            salesPersonName,
            notes: sale.notes || "",
          });
        } else {
          items.forEach((item) => {
            const size = item.product_types?.size_name || "Pack";
            const qty = item.packet_count || 0;
            const unitPrice =
              item.unit_price_applied ?? item.product_types?.base_price_per_packet ?? 0;
            flattened.push({
              id: `${sale.id}-${item.id}`,
              saleId: sale.id,
              category: formatSizeLabel(size),
              sizeName: size,
              quantity: qty,
              unitPrice,
              price: qty * unitPrice,
              date: dateStr,
              rawDate,
              salesPersonName,
              notes: sale.notes || "",
            });
          });
        }
      });
      setTotalSoldDataState(flattened);
    } catch (err) {
      console.error("Failed to load sold stock:", err);
    } finally {
      setLoadingSold(false);
    }
  };

  const loadCurrentStock = async () => {
    try {
      setLoadingCurrentStock(true);
      const data = await fetchCurrentInventory();
      const mapped = (data || []).map((row) => {
        const prod = row.product_types;
        const size = prod?.size_name || "Pack";
        const qty = row.packets_in_stock || 0;
        const unitPrice = prod?.base_price_per_packet || 0;
        return {
          productId: row.product_id,
          category: formatSizeLabel(size),
          sizeName: size,
          quantity: qty,
          unitPrice,
          price: qty * unitPrice,
          bottles: qty * (prod?.bottles_per_packet || 1),
          lastUpdated: row.last_updated,
        };
      });
      setCurrentStockData(mapped);
    } catch (err) {
      console.error("Failed to load current inventory:", err);
    } finally {
      setLoadingCurrentStock(false);
    }
  };

  const loadStaffUsers = async () => {
    try {
      setLoadingUsers(true);
      const data = await fetchUsers();
      setStaffUsers(data || []);
    } catch (err) {
      console.error("Failed to load users:", err);
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    loadReceivedStock();
    loadSoldStock();
    loadCurrentStock();
    loadStaffUsers();
  }, []);

  const refreshAllData = async () => {
    try {
      setRefreshingAll(true);
      await Promise.all([
        loadReceivedStock(),
        loadSoldStock(),
        loadCurrentStock(),
        loadStaffUsers(),
      ]);
    } catch (e) {
      console.error("Failed to refresh dashboard data:", e);
    } finally {
      setRefreshingAll(false);
    }
  };

  const handleToggleUser = async (usr) => {
    try {
      setTogglingUserId(usr.id);
      const updated = await toggleUserStatus(usr.id, usr.is_active);
      setStaffUsers((prev) => prev.map((u) => (u.id === usr.id ? updated : u)));
    } catch (err) {
      console.error("Failed to toggle user status:", err);
    } finally {
      setTogglingUserId(null);
    }
  };

  // Aggregate KPIs
  const totalReceived = useMemo(
    () => totalReceivedData.reduce((sum, item) => sum + item.quantity, 0),
    [totalReceivedData]
  );
  const totalSold = useMemo(
    () => totalSoldDataState.reduce((sum, item) => sum + item.quantity, 0),
    [totalSoldDataState]
  );
  const totalCurrentStock = useMemo(
    () => currentStockData.reduce((sum, item) => sum + item.quantity, 0),
    [currentStockData]
  );
  const totalRevenue = useMemo(
    () => totalSoldDataState.reduce((sum, item) => sum + item.price, 0),
    [totalSoldDataState]
  );

  const lowStockItems = useMemo(
    () => currentStockData.filter((item) => item.quantity <= 15),
    [currentStockData]
  );

  const sellThroughPct = useMemo(() => {
    if (totalReceived <= 0) return 0;
    return Math.min(100, Math.round((totalSold / totalReceived) * 100));
  }, [totalReceived, totalSold]);

  // Monthly performance bar chart data (last N months)
  const monthlyChartData = useMemo(() => {
    const monthsCount = chartRange === "6months" ? 6 : chartRange === "30days" ? 4 : 5;
    const buckets = [];
    const now = new Date();

    if (chartRange === "30days") {
      // 4 weekly buckets
      for (let i = 3; i >= 0; i--) {
        const end = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
        const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
        const label = `Wk ${4 - i}`;
        const received = totalReceivedData
          .filter((r) => r.rawDate >= start && r.rawDate <= end)
          .reduce((s, r) => s + r.quantity, 0);
        const sold = totalSoldDataState
          .filter((r) => r.rawDate >= start && r.rawDate <= end)
          .reduce((s, r) => s + r.quantity, 0);
        buckets.push({ label, received, sold });
      }
    } else {
      for (let i = monthsCount - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthIdx = d.getMonth();
        const year = d.getFullYear();
        const label = d.toLocaleString("en-US", { month: "long" });
        const received = totalReceivedData
          .filter(
            (r) =>
              r.rawDate instanceof Date &&
              r.rawDate.getMonth() === monthIdx &&
              r.rawDate.getFullYear() === year
          )
          .reduce((s, r) => s + r.quantity, 0);
        const sold = totalSoldDataState
          .filter(
            (r) =>
              r.rawDate instanceof Date &&
              r.rawDate.getMonth() === monthIdx &&
              r.rawDate.getFullYear() === year
          )
          .reduce((s, r) => s + r.quantity, 0);
        buckets.push({ label, received, sold });
      }
    }

    const maxVal = Math.max(10, ...buckets.flatMap((b) => [b.received, b.sold]));
    return { buckets, maxVal };
  }, [chartRange, totalReceivedData, totalSoldDataState]);

  // Donut chart segments for Current Stock
  const stockDonut = useMemo(() => {
    const items = currentStockData.filter((i) => i.quantity > 0);
    const total = items.reduce((sum, i) => sum + i.quantity, 0);
    const radius = 52;
    const circumference = 2 * Math.PI * radius;

    if (total === 0) {
      return { total: 0, radius, circumference, segments: [] };
    }

    let offset = 0;
    const segments = items.map((item, idx) => {
      const fraction = item.quantity / total;
      const dash = fraction * circumference;
      const seg = {
        ...item,
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
        dashArray: `${Math.max(dash - 4, 2)} ${circumference}`,
        dashOffset: -offset,
      };
      offset += dash;
      return seg;
    });

    return { total, radius, circumference, segments };
  }, [currentStockData]);

  // Filtered overview table rows
  const filteredOverviewTeam = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return staffUsers.filter((u) => {
      const matchesRole =
        tableRoleFilter === "all" ||
        (u.role || "").toLowerCase() === tableRoleFilter.toLowerCase();
      const matchesStatus =
        tableStatusFilter === "all" ||
        (tableStatusFilter === "active" ? u.is_active : !u.is_active);
      const matchesSearch =
        !q ||
        (u.name || "").toLowerCase().includes(q) ||
        (u.role || "").toLowerCase().includes(q) ||
        (u.phone || "").toLowerCase().includes(q);
      return matchesRole && matchesStatus && matchesSearch;
    });
  }, [staffUsers, tableRoleFilter, tableStatusFilter, globalSearch]);

  const filteredOverviewSales = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return totalSoldDataState.filter((r) => {
      const matchesCat =
        tableRoleFilter === "all" ||
        (r.category || "").toLowerCase() === tableRoleFilter.toLowerCase();
      const matchesSearch =
        !q ||
        (r.category || "").toLowerCase().includes(q) ||
        (r.salesPersonName || "").toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [totalSoldDataState, tableRoleFilter, globalSearch]);

  const filteredOverviewReceived = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return totalReceivedData.filter((r) => {
      const matchesCat =
        tableRoleFilter === "all" ||
        (r.category || "").toLowerCase() === tableRoleFilter.toLowerCase();
      const matchesSearch =
        !q ||
        (r.category || "").toLowerCase().includes(q) ||
        (r.storeKeeperName || "").toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [totalReceivedData, tableRoleFilter, globalSearch]);

  // Report filtered data (defined BEFORE use)
  const reportData = useMemo(() => {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sixMonthsAgo = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
    const oneYearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);

    let filteredReceived = [...totalReceivedData];
    let filteredSold = [...totalSoldDataState];

    if (reportFilter === "monthly") {
      filteredReceived = totalReceivedData.filter((item) =>
        item.rawDate ? item.rawDate >= thirtyDaysAgo : true
      );
      filteredSold = totalSoldDataState.filter((item) =>
        item.rawDate ? item.rawDate >= thirtyDaysAgo : true
      );
    } else if (reportFilter === "6months") {
      filteredReceived = totalReceivedData.filter((item) =>
        item.rawDate ? item.rawDate >= sixMonthsAgo : true
      );
      filteredSold = totalSoldDataState.filter((item) =>
        item.rawDate ? item.rawDate >= sixMonthsAgo : true
      );
    } else if (reportFilter === "yearly") {
      filteredReceived = totalReceivedData.filter((item) =>
        item.rawDate ? item.rawDate >= oneYearAgo : true
      );
      filteredSold = totalSoldDataState.filter((item) =>
        item.rawDate ? item.rawDate >= oneYearAgo : true
      );
    }

    return {
      totalReceived: filteredReceived,
      currentStock: currentStockData,
      totalSold: filteredSold,
    };
  }, [reportFilter, totalReceivedData, totalSoldDataState, currentStockData]);

  const categoryReconciliation = useMemo(() => {
    const categoryMap = new Map();

    (currentStockData || []).forEach((item) => {
      const cat = item.category || "General";
      if (!categoryMap.has(cat)) {
        categoryMap.set(cat, {
          category: cat,
          receivedCases: 0,
          receivedCost: 0,
          soldCases: 0,
          soldRevenue: 0,
          currentStockCases: item.quantity || 0,
          currentStockValue: item.price || 0,
        });
      } else {
        const entry = categoryMap.get(cat);
        entry.currentStockCases += item.quantity || 0;
        entry.currentStockValue += item.price || 0;
      }
    });

    (reportData.totalReceived || []).forEach((item) => {
      const cat = item.category || "General";
      if (!categoryMap.has(cat)) {
        categoryMap.set(cat, {
          category: cat,
          receivedCases: item.quantity || 0,
          receivedCost: (item.quantity || 0) * (item.unitPrice || 0),
          soldCases: 0,
          soldRevenue: 0,
          currentStockCases: 0,
          currentStockValue: 0,
        });
      } else {
        const entry = categoryMap.get(cat);
        entry.receivedCases += item.quantity || 0;
        entry.receivedCost += (item.quantity || 0) * (item.unitPrice || 0);
      }
    });

    (reportData.totalSold || []).forEach((item) => {
      const cat = item.category || "General";
      if (!categoryMap.has(cat)) {
        categoryMap.set(cat, {
          category: cat,
          receivedCases: 0,
          receivedCost: 0,
          soldCases: item.quantity || 0,
          soldRevenue: item.price || 0,
          currentStockCases: 0,
          currentStockValue: 0,
        });
      } else {
        const entry = categoryMap.get(cat);
        entry.soldCases += item.quantity || 0;
        entry.soldRevenue += item.price || 0;
      }
    });

    return Array.from(categoryMap.values()).sort((a, b) =>
      a.category.localeCompare(b.category)
    );
  }, [currentStockData, reportData]);

  const soldRows = useMemo(() => {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const oneYearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);

    let list = totalSoldDataState;
    if (soldFilter === "weekly") {
      list = totalSoldDataState.filter((r) => (r.rawDate ? r.rawDate >= sevenDaysAgo : true));
    } else if (soldFilter === "monthly") {
      list = totalSoldDataState.filter((r) => (r.rawDate ? r.rawDate >= thirtyDaysAgo : true));
    } else if (soldFilter === "yearly") {
      list = totalSoldDataState.filter((r) => (r.rawDate ? r.rawDate >= oneYearAgo : true));
    }

    const q = globalSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        (r.category || "").toLowerCase().includes(q) ||
        (r.salesPersonName || "").toLowerCase().includes(q)
    );
  }, [soldFilter, totalSoldDataState, globalSearch]);

  const handleExportReportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("Water Distribution - Complete Report", 14, 18);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleString()} | Period: ${reportFilter.toUpperCase()}`, 14, 25);

    const periodReceived = reportData.totalReceived.reduce((s, r) => s + r.quantity, 0);
    const periodSold = reportData.totalSold.reduce((s, r) => s + r.quantity, 0);
    const periodRevenue = reportData.totalSold.reduce((s, r) => s + r.price, 0);

    doc.text(
      `Received: ${periodReceived.toLocaleString()} cases | Sold: ${periodSold.toLocaleString()} cases | Stock: ${totalCurrentStock.toLocaleString()} cases | Revenue: ${periodRevenue.toLocaleString()} ETB`,
      14,
      33
    );

    let y = 44;
    doc.setFontSize(11);
    doc.text("Category Reconciliation", 14, y);
    y += 7;
    doc.setFontSize(9);

    categoryReconciliation.forEach((row) => {
      if (y > 275) {
        doc.addPage();
        y = 20;
      }
      doc.text(
        `${row.category}  |  Recv: ${row.receivedCases}  |  Sold: ${row.soldCases}  |  Stock: ${row.currentStockCases}  |  Rev: ${row.soldRevenue.toLocaleString()} ETB`,
        14,
        y
      );
      y += 6;
    });

    doc.save(`water-distribution-report-${reportFilter}.pdf`);
  };

  const handleMenuClick = (section, e) => {
    if (e) e.preventDefault();
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const handlePasswordChange = (e) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");
    if (
      !passwordForm.currentPassword ||
      !passwordForm.newPassword ||
      !passwordForm.confirmPassword
    ) {
      setPasswordError("All fields are required");
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError("New password and confirm password do not match");
      return;
    }
    if (passwordForm.currentPassword === passwordForm.newPassword) {
      setPasswordError("New password must be different from current password");
      return;
    }
    setTimeout(() => {
      setPasswordSuccess("Password changed successfully!");
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setTimeout(() => {
        setPasswordSuccess("");
      }, 3000);
    }, 500);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setPasswordForm((prev) => ({ ...prev, [name]: value }));
    setPasswordError("");
  };

  const sidebarItems = [
    { id: "overview", label: "Dashboard", icon: LayoutGrid, hasChevron: false },
    { id: "totalReceived", label: "Total Received", icon: Package, hasChevron: true },
    { id: "currentStock", label: "Current Stock", icon: Milk, hasChevron: true },
    { id: "totalSold", label: "Total Sold", icon: BarChart3, hasChevron: true },
    { id: "report", label: "Complete Report", icon: FileText, hasChevron: true },
    { id: "users", label: "User Management", icon: Users, hasChevron: true },
    { id: "setPrices", label: "Set Prices", icon: DollarSign, hasChevron: true },
  ];

  const sectionHeaders = {
    totalReceived: {
      title: "Total Received Water Bottles",
      subtitle: "Complete history of factory stock deliveries into the warehouse.",
    },
    currentStock: {
      title: "Current Warehouse Stock",
      subtitle: "Live on-hand bottle inventory and stock health per category.",
    },
    totalSold: {
      title: "Total Sold Water Bottles",
      subtitle: "Sales transactions and revenue across all sales representatives.",
    },
    report: {
      title: "Complete Operations Report",
      subtitle: "Live audit of factory receipts, warehouse inventory, and sales.",
    },
    users: {
      title: "User Management",
      subtitle: "Create accounts and manage role permissions.",
    },
    setPrices: {
      title: "Price Setting & Special Rates",
      subtitle: "Manage base bottle prices and negotiated representative rates.",
    },
  };

  const ownerInitials = (currentUser?.name || currentUser?.role || "OW")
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

      {/* Left Sidebar (matching reference layout, login sky/slate palette) */}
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
                  Owner Portal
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
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setShowSettings(true);
            }}
            className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-sky-50 hover:text-sky-700"
          >
            <span className="flex items-center gap-3">
              <Settings className="h-4 w-4 text-slate-400" />
              <span>Setting</span>
            </span>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          </button>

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
                placeholder="Search anything..."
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
                onClick={(e) => handleMenuClick("currentStock", e)}
                className={`cursor-pointer transition hover:text-sky-700 ${
                  activeSection === "currentStock" ? "font-semibold text-sky-700" : ""
                }`}
              >
                Inventory
              </button>
              <button
                type="button"
                onClick={(e) => handleMenuClick("report", e)}
                className={`cursor-pointer transition hover:text-sky-700 ${
                  activeSection === "report" ? "font-semibold text-sky-700" : ""
                }`}
              >
                Report
              </button>
            </div>

            <button
              type="button"
              onClick={refreshAllData}
              disabled={refreshingAll}
              title="Refresh all dashboard data"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50/70 text-slate-600 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${refreshingAll ? "animate-spin text-sky-700" : ""}`} />
            </button>

            {/* Stock Alert Bell */}
            <div className="relative" ref={alertsRef}>
              <button
                type="button"
                onClick={() => setShowAlerts((prev) => !prev)}
                title="Stock notifications"
                className="relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50/70 text-slate-600 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
              >
                <Bell className="h-4 w-4" />
                {lowStockItems.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                    {lowStockItems.length}
                  </span>
                )}
              </button>

              {showAlerts && (
                <div className="absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Stock Alerts
                    </span>
                    <span className="text-xs font-semibold text-sky-700">
                      {lowStockItems.length} alert(s)
                    </span>
                  </div>
                  {lowStockItems.length === 0 ? (
                    <p className="py-3 text-center text-xs text-slate-500">
                      All bottle sizes have healthy stock levels.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {lowStockItems.map((item) => (
                        <div
                          key={item.productId}
                          className="flex items-center justify-between rounded-xl bg-red-50/80 px-3 py-2 text-xs"
                        >
                          <span className="font-semibold text-slate-800">{item.category}</span>
                          <span className="font-bold text-red-600">{item.quantity} cases left</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Owner Avatar Chip */}
            <div className="flex items-center gap-2.5 rounded-full border border-slate-200 bg-slate-50/80 py-1 pl-1 pr-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-700 text-xs font-bold text-white shadow-xs">
                {ownerInitials}
              </div>
              <div className="hidden text-left text-xs sm:block">
                <p className="font-semibold leading-tight text-slate-900">
                  {currentUser?.name || "Owner"}
                </p>
                <p className="text-[10px] font-medium text-slate-500">
                  {currentUser?.role || "Owner"}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Main Canvas */}
        <div className="flex-1 space-y-6 p-5 sm:p-7">
          {activeSection === "overview" ? (
            <>
              {/* Greeting Row */}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[1.65rem]">
                    Hi, {currentUser?.name || "Owner"}
                  </h1>
                  <p className="mt-0.5 text-sm text-slate-500">
                    This is your water distribution report so far
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => handleMenuClick("report", e)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-sky-700 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-sky-700/20 transition hover:bg-sky-600"
                  >
                    <FileText className="h-3.5 w-3.5 text-cyan-300" />
                    <span>Complete Report</span>
                  </button>
                </div>
              </div>

              {/* Top Grid: 2x2 KPI Cards + Bar Chart */}
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                {/* 2x2 KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:col-span-5">
                  {/* KPI 1: Total Received */}
                  <button
                    type="button"
                    onClick={(e) => handleMenuClick("totalReceived", e)}
                    className="flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 text-left transition hover:border-sky-300 hover:bg-sky-50/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-sky-100 bg-white text-sky-700 shadow-2xs">
                        <Package className="h-4 w-4" />
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        <ArrowUpRight className="h-3 w-3" />
                        {totalReceivedData.length} logs
                      </span>
                    </div>
                    <div className="mt-5">
                      <p className="text-2xl font-bold tracking-tight text-slate-900">
                        {totalReceived.toLocaleString()}
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-500">
                        Total received cases
                      </p>
                    </div>
                  </button>

                  {/* KPI 2: Current Stock */}
                  <button
                    type="button"
                    onClick={(e) => handleMenuClick("currentStock", e)}
                    className="flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 text-left transition hover:border-sky-300 hover:bg-sky-50/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-sky-100 bg-white text-sky-700 shadow-2xs">
                        <Milk className="h-4 w-4" />
                      </span>
                      {lowStockItems.length > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-600">
                          <ArrowDownRight className="h-3 w-3" />
                          {lowStockItems.length} low
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Healthy
                        </span>
                      )}
                    </div>
                    <div className="mt-5">
                      <p className="text-2xl font-bold tracking-tight text-slate-900">
                        {totalCurrentStock.toLocaleString()}
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-500">
                        Current stock in warehouse
                      </p>
                    </div>
                  </button>

                  {/* KPI 3: Total Sold */}
                  <button
                    type="button"
                    onClick={(e) => handleMenuClick("totalSold", e)}
                    className="flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 text-left transition hover:border-sky-300 hover:bg-sky-50/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-sky-100 bg-white text-sky-700 shadow-2xs">
                        <BarChart3 className="h-4 w-4" />
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                        {sellThroughPct}% rate
                      </span>
                    </div>
                    <div className="mt-5">
                      <p className="text-2xl font-bold tracking-tight text-slate-900">
                        {totalSold.toLocaleString()}
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-500">
                        Total sold cases
                      </p>
                    </div>
                  </button>

                  {/* KPI 4: Total Revenue */}
                  <button
                    type="button"
                    onClick={(e) => handleMenuClick("report", e)}
                    className="flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 text-left transition hover:border-sky-300 hover:bg-sky-50/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-sky-100 bg-white text-sky-700 shadow-2xs">
                        <DollarSign className="h-4 w-4" />
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        <ArrowUpRight className="h-3 w-3" />
                        ETB
                      </span>
                    </div>
                    <div className="mt-5">
                      <p className="truncate text-2xl font-bold tracking-tight text-slate-900">
                        {totalRevenue.toLocaleString()}
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-500">
                        Total sales revenue
                      </p>
                    </div>
                  </button>
                </div>

                {/* Right Card: Distribution Performance Grouped Bar Chart */}
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/50 p-5 sm:p-6 xl:col-span-7">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Distribution Performance
                      </h2>
                      <div className="mt-2 flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600">
                        <span className="inline-flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full bg-sky-700" />
                          Received Stock
                        </span>
                        <span className="inline-flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
                          Sold Stock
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

                  {/* Bar Chart Canvas */}
                  <div className="mt-6 flex items-end gap-4">
                    {/* Y-Axis labels */}
                    <div className="hidden h-48 flex-col justify-between pb-6 text-[11px] font-medium text-slate-400 sm:flex">
                      <span>{monthlyChartData.maxVal.toLocaleString()}</span>
                      <span>{Math.round(monthlyChartData.maxVal * 0.66).toLocaleString()}</span>
                      <span>{Math.round(monthlyChartData.maxVal * 0.33).toLocaleString()}</span>
                      <span>0</span>
                    </div>

                    {/* Bars */}
                    <div className="grid flex-1 grid-cols-4 gap-3 sm:grid-cols-5 sm:gap-5">
                      {monthlyChartData.buckets.map((bucket) => {
                        const recvHeight = Math.max(
                          6,
                          Math.round((bucket.received / monthlyChartData.maxVal) * 100)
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
                                  style={{ height: `${recvHeight}%` }}
                                  className="w-full rounded-full bg-sky-700 transition-all duration-300 group-hover:bg-sky-600"
                                  title={`Received: ${bucket.received.toLocaleString()} cases`}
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

              {/* Bottom Grid: Operations / Team Table + Stock Breakdown Donut */}
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                {/* Bottom-Left: Staff & Operations Table */}
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-5 sm:p-6 xl:col-span-8">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <h2 className="text-base font-bold text-slate-900">
                      {tableDataset === "team"
                        ? "Team Members"
                        : tableDataset === "sales"
                        ? "Recent Sales"
                        : "Recent Stock Received"}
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

                  {/* Filter Pills Row (3 clean dropdowns matching reference) */}
                  <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <div className="relative">
                      <select
                        value={tableDataset}
                        onChange={(e) => {
                          setTableDataset(e.target.value);
                          setTableRoleFilter("all");
                          setTableStatusFilter("all");
                        }}
                        className="w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white px-3 py-2 pr-8 text-xs font-medium text-slate-700 outline-none focus:border-sky-600"
                      >
                        <option value="team">Team Roster</option>
                        <option value="sales">Recent Sales</option>
                        <option value="received">Stock Received</option>
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    </div>

                    <div className="relative">
                      <select
                        value={tableRoleFilter}
                        onChange={(e) => setTableRoleFilter(e.target.value)}
                        className="w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white px-3 py-2 pr-8 text-xs font-medium text-slate-700 outline-none focus:border-sky-600"
                      >
                        {tableDataset === "team" ? (
                          <>
                            <option value="all">All roles</option>
                            <option value="Owner">Owner</option>
                            <option value="Stockkeeper">Stockkeeper</option>
                            <option value="Sales">Sales</option>
                          </>
                        ) : (
                          <>
                            <option value="all">All categories</option>
                            {currentStockData.map((c) => (
                              <option key={c.productId} value={c.category}>
                                {c.category}
                              </option>
                            ))}
                          </>
                        )}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    </div>

                    <div className="relative">
                      <select
                        value={tableStatusFilter}
                        onChange={(e) => setTableStatusFilter(e.target.value)}
                        disabled={tableDataset !== "team"}
                        className="w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white px-3 py-2 pr-8 text-xs font-medium text-slate-700 outline-none focus:border-sky-600 disabled:opacity-60"
                      >
                        <option value="all">All status</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    </div>
                  </div>

                  {/* Table Body */}
                  <div className="mt-4 overflow-x-auto rounded-xl bg-white/80">
                    {tableDataset === "team" ? (
                      <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            <th className="px-4 py-3">Member Name</th>
                            <th className="px-4 py-3">Role</th>
                            <th className="px-4 py-3">Phone</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          {loadingUsers ? (
                            <tr>
                              <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                                Loading team members...
                              </td>
                            </tr>
                          ) : filteredOverviewTeam.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                                No matching team members found.
                              </td>
                            </tr>
                          ) : (
                            filteredOverviewTeam.slice(0, 6).map((member) => (
                              <tr key={member.id} className="transition hover:bg-sky-50/40">
                                <td className="px-4 py-3 font-semibold text-slate-900">
                                  <div className="flex items-center gap-2.5">
                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-100 text-[10px] font-bold text-sky-700">
                                      {(member.name || "U").slice(0, 2).toUpperCase()}
                                    </span>
                                    <span>{member.name || "Unnamed"}</span>
                                  </div>
                                </td>
                                <td className="px-4 py-3">{member.role}</td>
                                <td className="px-4 py-3 text-slate-500">
                                  {member.phone || "—"}
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                      member.is_active
                                        ? "bg-emerald-50 text-emerald-700"
                                        : "bg-red-50 text-red-600"
                                    }`}
                                  >
                                    {member.is_active ? "Active" : "Inactive"}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <button
                                    type="button"
                                    disabled={togglingUserId === member.id}
                                    onClick={() => handleToggleUser(member)}
                                    className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-50"
                                  >
                                    {togglingUserId === member.id
                                      ? "..."
                                      : member.is_active
                                      ? "Deactivate"
                                      : "Activate"}
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    ) : tableDataset === "sales" ? (
                      <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            <th className="px-4 py-3">Sales Rep</th>
                            <th className="px-4 py-3">Category</th>
                            <th className="px-4 py-3">Quantity</th>
                            <th className="px-4 py-3">Date</th>
                            <th className="px-4 py-3 text-right">Revenue</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          {filteredOverviewSales.slice(0, 6).map((row, idx) => (
                            <tr key={row.id || idx} className="transition hover:bg-sky-50/40">
                              <td className="px-4 py-3 font-semibold text-slate-900">
                                {row.salesPersonName}
                              </td>
                              <td className="px-4 py-3">{row.category}</td>
                              <td className="px-4 py-3">{row.quantity.toLocaleString()} cases</td>
                              <td className="px-4 py-3 text-slate-500">{row.date}</td>
                              <td className="px-4 py-3 text-right font-semibold text-sky-700">
                                {row.price.toLocaleString()} ETB
                              </td>
                            </tr>
                          ))}
                          {filteredOverviewSales.length === 0 && (
                            <tr>
                              <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                                No matching sales found.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    ) : (
                      <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            <th className="px-4 py-3">Storekeeper</th>
                            <th className="px-4 py-3">Category</th>
                            <th className="px-4 py-3">Quantity</th>
                            <th className="px-4 py-3">Unit Price</th>
                            <th className="px-4 py-3 text-right">Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          {filteredOverviewReceived.slice(0, 6).map((row, idx) => (
                            <tr key={row.id || idx} className="transition hover:bg-sky-50/40">
                              <td className="px-4 py-3 font-semibold text-slate-900">
                                {row.storeKeeperName}
                              </td>
                              <td className="px-4 py-3">{row.category}</td>
                              <td className="px-4 py-3">{row.quantity.toLocaleString()} cases</td>
                              <td className="px-4 py-3">{row.unitPrice.toLocaleString()} ETB</td>
                              <td className="px-4 py-3 text-right text-slate-500">{row.date}</td>
                            </tr>
                          ))}
                          {filteredOverviewReceived.length === 0 && (
                            <tr>
                              <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                                No matching stock receipts found.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>

                {/* Bottom-Right: Current Stock Donut Ring */}
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/50 p-5 sm:p-6 xl:col-span-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-slate-900">Stock Mix</h2>
                    <button
                      type="button"
                      onClick={(e) => handleMenuClick("currentStock", e)}
                      className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-sky-300 hover:text-sky-700"
                    >
                      All Stock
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
                          Total Cases
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Donut Legend */}
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-slate-200/70 pt-4 text-xs">
                    {currentStockData.length === 0 ? (
                      <span className="col-span-2 text-center text-slate-400">
                        No stock items found.
                      </span>
                    ) : (
                      currentStockData.map((item, idx) => (
                        <div key={item.productId} className="flex items-center justify-between gap-1.5">
                          <span className="flex min-w-0 items-center gap-1.5 text-slate-600">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{
                                backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length],
                              }}
                            />
                            <span className="truncate font-medium">{item.category}</span>
                          </span>
                          <span className="font-semibold text-slate-900">{item.quantity}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            /* Sub-Sections View */
            <div className="space-y-6">
              {/* Sub-section Header */}
              <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={(e) => handleMenuClick("overview", e)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back</span>
                  </button>
                  <div>
                    <h1 className="text-xl font-bold tracking-tight text-slate-900">
                      {sectionHeaders[activeSection]?.title}
                    </h1>
                    <p className="text-xs text-slate-500">
                      {sectionHeaders[activeSection]?.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeSection === "report" && (
                    <button
                      type="button"
                      onClick={handleExportReportPDF}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-sky-600"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export PDF</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={refreshAllData}
                    disabled={refreshingAll}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-sky-300 hover:text-sky-700 disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${refreshingAll ? "animate-spin" : ""}`} />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>

              {/* Total Received Table */}
              {activeSection === "totalReceived" && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <th className="px-5 py-3.5">Category</th>
                          <th className="px-5 py-3.5">Quantity (Cases)</th>
                          <th className="px-5 py-3.5">Unit Price</th>
                          <th className="px-5 py-3.5">Delivery Date</th>
                          <th className="px-5 py-3.5">Storekeeper</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        {loadingReceived ? (
                          <tr>
                            <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                              Loading received stock...
                            </td>
                          </tr>
                        ) : totalReceivedData.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                              No factory delivery records found.
                            </td>
                          </tr>
                        ) : (
                          totalReceivedData
                            .filter(
                              (r) =>
                                !globalSearch ||
                                r.category.toLowerCase().includes(globalSearch.toLowerCase()) ||
                                r.storeKeeperName.toLowerCase().includes(globalSearch.toLowerCase())
                            )
                            .map((record, index) => (
                              <tr key={record.id || index} className="hover:bg-sky-50/40">
                                <td className="px-5 py-3.5 font-semibold text-slate-900">
                                  {record.category}
                                </td>
                                <td className="px-5 py-3.5">{record.quantity.toLocaleString()}</td>
                                <td className="px-5 py-3.5">
                                  {record.unitPrice.toLocaleString()} ETB
                                </td>
                                <td className="px-5 py-3.5 text-slate-500">{record.date}</td>
                                <td className="px-5 py-3.5">{record.storeKeeperName}</td>
                              </tr>
                            ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Current Stock Table */}
              {activeSection === "currentStock" && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <th className="px-5 py-3.5">Category</th>
                          <th className="px-5 py-3.5">Quantity (Cases)</th>
                          <th className="px-5 py-3.5">Unit Price</th>
                          <th className="px-5 py-3.5">Total Value</th>
                          <th className="px-5 py-3.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        {loadingCurrentStock ? (
                          <tr>
                            <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                              Loading current stock...
                            </td>
                          </tr>
                        ) : currentStockData.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                              No inventory records found.
                            </td>
                          </tr>
                        ) : (
                          currentStockData.map((record) => {
                            const isLow = record.quantity <= 15;
                            const isOut = record.quantity === 0;
                            return (
                              <tr key={record.productId} className="hover:bg-sky-50/40">
                                <td className="px-5 py-3.5 font-semibold text-slate-900">
                                  {record.category}
                                </td>
                                <td className="px-5 py-3.5">
                                  {record.quantity.toLocaleString()} cases
                                </td>
                                <td className="px-5 py-3.5">
                                  {record.unitPrice.toLocaleString()} ETB
                                </td>
                                <td className="px-5 py-3.5 font-semibold text-sky-700">
                                  {record.price.toLocaleString()} ETB
                                </td>
                                <td className="px-5 py-3.5">
                                  <span
                                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                      isOut
                                        ? "bg-red-50 text-red-600"
                                        : isLow
                                        ? "bg-amber-50 text-amber-700"
                                        : "bg-emerald-50 text-emerald-700"
                                    }`}
                                  >
                                    {isOut ? "Out of Stock" : isLow ? "Low Stock" : "In Stock"}
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Total Sold Table */}
              {activeSection === "totalSold" && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Filter by period
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {[
                        ["all", "All"],
                        ["weekly", "Weekly"],
                        ["monthly", "Monthly"],
                        ["yearly", "Yearly"],
                      ].map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setSoldFilter(value)}
                          className={`cursor-pointer rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                            soldFilter === value
                              ? "bg-sky-700 text-white"
                              : "border border-slate-200 bg-white text-slate-600 hover:border-sky-300 hover:text-sky-700"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <th className="px-5 py-3.5">Category</th>
                          <th className="px-5 py-3.5">Quantity (Cases)</th>
                          <th className="px-5 py-3.5">Sales Representative</th>
                          <th className="px-5 py-3.5">Sale Date</th>
                          <th className="px-5 py-3.5">Revenue</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        {loadingSold ? (
                          <tr>
                            <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                              Loading sales transactions...
                            </td>
                          </tr>
                        ) : soldRows.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                              No sales found for this period.
                            </td>
                          </tr>
                        ) : (
                          soldRows.map((record, index) => (
                            <tr key={record.id || index} className="hover:bg-sky-50/40">
                              <td className="px-5 py-3.5 font-semibold text-slate-900">
                                {record.category}
                              </td>
                              <td className="px-5 py-3.5">
                                {record.quantity.toLocaleString()} cases
                              </td>
                              <td className="px-5 py-3.5">{record.salesPersonName}</td>
                              <td className="px-5 py-3.5 text-slate-500">{record.date}</td>
                              <td className="px-5 py-3.5 font-semibold text-sky-700">
                                {record.price.toLocaleString()} ETB
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Complete Report Section */}
              {activeSection === "report" && (
                <div className="space-y-5">
                  {/* Report Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4">
                    <div className="flex flex-wrap gap-2">
                      {[
                        ["reconciliation", "Reconciliation"],
                        ["sales", "Sales Log"],
                        ["received", "Received Log"],
                        ["stock", "Stock Balance"],
                      ].map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setReportTab(id)}
                          className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                            reportTab === id
                              ? "bg-sky-700 text-white"
                              : "bg-slate-100 text-slate-600 hover:bg-sky-50 hover:text-sky-700"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {[
                        ["all", "All Time"],
                        ["monthly", "30 Days"],
                        ["6months", "6 Months"],
                        ["yearly", "1 Year"],
                      ].map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setReportFilter(value)}
                          className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                            reportFilter === value
                              ? "bg-sky-100 text-sky-700"
                              : "border border-slate-200 bg-white text-slate-600 hover:border-sky-300"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Report Table */}
                  <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
                    <div className="overflow-x-auto">
                      {reportTab === "reconciliation" && (
                        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                          <thead>
                            <tr className="border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                              <th className="px-5 py-3.5">Category</th>
                              <th className="px-5 py-3.5">Received (Cases)</th>
                              <th className="px-5 py-3.5">Sold (Cases)</th>
                              <th className="px-5 py-3.5">In Stock (Cases)</th>
                              <th className="px-5 py-3.5">Sales Revenue</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-700">
                            {categoryReconciliation.map((row) => (
                              <tr key={row.category} className="hover:bg-sky-50/40">
                                <td className="px-5 py-3.5 font-semibold text-slate-900">
                                  {row.category}
                                </td>
                                <td className="px-5 py-3.5">
                                  {row.receivedCases.toLocaleString()}
                                </td>
                                <td className="px-5 py-3.5">
                                  {row.soldCases.toLocaleString()}
                                </td>
                                <td className="px-5 py-3.5">
                                  {row.currentStockCases.toLocaleString()}
                                </td>
                                <td className="px-5 py-3.5 font-semibold text-sky-700">
                                  {row.soldRevenue.toLocaleString()} ETB
                                </td>
                              </tr>
                            ))}
                            {categoryReconciliation.length === 0 && (
                              <tr>
                                <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                                  No reconciliation data available for this timeframe.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      )}

                      {reportTab === "sales" && (
                        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                          <thead>
                            <tr className="border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                              <th className="px-5 py-3.5">Rep</th>
                              <th className="px-5 py-3.5">Category</th>
                              <th className="px-5 py-3.5">Cases</th>
                              <th className="px-5 py-3.5">Date</th>
                              <th className="px-5 py-3.5">Revenue</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-700">
                            {reportData.totalSold.map((row, idx) => (
                              <tr key={row.id || idx} className="hover:bg-sky-50/40">
                                <td className="px-5 py-3.5 font-semibold text-slate-900">
                                  {row.salesPersonName}
                                </td>
                                <td className="px-5 py-3.5">{row.category}</td>
                                <td className="px-5 py-3.5">{row.quantity}</td>
                                <td className="px-5 py-3.5 text-slate-500">{row.date}</td>
                                <td className="px-5 py-3.5 font-semibold text-sky-700">
                                  {row.price.toLocaleString()} ETB
                                </td>
                              </tr>
                            ))}
                            {reportData.totalSold.length === 0 && (
                              <tr>
                                <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                                  No sales records in this timeframe.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      )}

                      {reportTab === "received" && (
                        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                          <thead>
                            <tr className="border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                              <th className="px-5 py-3.5">Storekeeper</th>
                              <th className="px-5 py-3.5">Category</th>
                              <th className="px-5 py-3.5">Cases</th>
                              <th className="px-5 py-3.5">Unit Price</th>
                              <th className="px-5 py-3.5">Date</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-700">
                            {reportData.totalReceived.map((row, idx) => (
                              <tr key={row.id || idx} className="hover:bg-sky-50/40">
                                <td className="px-5 py-3.5 font-semibold text-slate-900">
                                  {row.storeKeeperName}
                                </td>
                                <td className="px-5 py-3.5">{row.category}</td>
                                <td className="px-5 py-3.5">{row.quantity}</td>
                                <td className="px-5 py-3.5">
                                  {row.unitPrice.toLocaleString()} ETB
                                </td>
                                <td className="px-5 py-3.5 text-slate-500">{row.date}</td>
                              </tr>
                            ))}
                            {reportData.totalReceived.length === 0 && (
                              <tr>
                                <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                                  No received records in this timeframe.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      )}

                      {reportTab === "stock" && (
                        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                          <thead>
                            <tr className="border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                              <th className="px-5 py-3.5">Category</th>
                              <th className="px-5 py-3.5">Cases In Stock</th>
                              <th className="px-5 py-3.5">Bottles</th>
                              <th className="px-5 py-3.5">Stock Value</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-700">
                            {currentStockData.map((row) => (
                              <tr key={row.productId} className="hover:bg-sky-50/40">
                                <td className="px-5 py-3.5 font-semibold text-slate-900">
                                  {row.category}
                                </td>
                                <td className="px-5 py-3.5">{row.quantity.toLocaleString()}</td>
                                <td className="px-5 py-3.5">{row.bottles.toLocaleString()}</td>
                                <td className="px-5 py-3.5 font-semibold text-sky-700">
                                  {row.price.toLocaleString()} ETB
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeSection === "users" && (
                <UserManagement onBack={(e) => handleMenuClick("overview", e)} />
              )}

              {activeSection === "setPrices" && (
                <PriceSetting
                  onBack={(e) => handleMenuClick("overview", e)}
                  initialTab="base"
                />
              )}
            </div>
          )}
        </div>
      </div>

      {/* Password Settings Modal */}
      {showSettings && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl"
            ref={settingsModalRef}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-sky-700" />
                <h2 className="text-lg font-semibold text-slate-900">Account Settings</h2>
              </div>
              <button
                type="button"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                onClick={() => setShowSettings(false)}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="px-6 py-5">
              <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Lock className="h-4 w-4 text-sky-700" />
                Change Password
              </h3>
              <form onSubmit={handlePasswordChange} className="space-y-4">
                {[
                  [
                    "currentPassword",
                    "Current Password",
                    showCurrentPassword,
                    setShowCurrentPassword,
                    "Enter current password",
                  ],
                  [
                    "newPassword",
                    "New Password",
                    showNewPassword,
                    setShowNewPassword,
                    "Enter new password (min 8 characters)",
                  ],
                  [
                    "confirmPassword",
                    "Confirm New Password",
                    showConfirmPassword,
                    setShowConfirmPassword,
                    "Confirm new password",
                  ],
                ].map(([name, label, visible, setVisible, placeholder]) => (
                  <div key={name}>
                    <label
                      htmlFor={name}
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
                    >
                      {label}
                    </label>
                    <div className="relative">
                      <input
                        type={visible ? "text" : "password"}
                        id={name}
                        name={name}
                        value={passwordForm[name]}
                        onChange={handleInputChange}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 pr-11 text-sm text-slate-900 outline-none focus:border-sky-600 focus:bg-white focus:ring-2 focus:ring-sky-600/20"
                        placeholder={placeholder}
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                        onClick={() => setVisible(!visible)}
                      >
                        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                ))}

                {passwordError && (
                  <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>{passwordError}</span>
                  </div>
                )}

                {passwordSuccess && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{passwordSuccess}</span>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    onClick={() => setShowSettings(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="cursor-pointer rounded-xl bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-600"
                  >
                    Change Password
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

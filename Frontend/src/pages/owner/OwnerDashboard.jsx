import React, { useState, useEffect, useRef } from "react";
import {
  Milk,
  X,
  Lock,
  Eye,
  EyeOff,
  Users,
  DollarSign,
  ArrowLeft,
  RefreshCw,
  Package,
  BarChart3,
  FileText,
  Settings,
} from "lucide-react";
import {
  PageHeader,
  StatCard,
  SectionCard,
  DataTable,
  EmptyRow,
  StatusBadge,
  secondaryButtonClass,
  pillActiveClass,
  pillIdleClass,
  fieldClass,
  primaryButtonClass,
  alertErrorClass,
  alertSuccessClass,
  pageClass,
  thClass,
  tdClass,
  tableHeadClass,
  tableRowClass,
} from "../../component/ui/ui";
import UserManagement from "./UserManagement";
import PriceSetting from "./PriceSetting";
import { fetchStockReceiptHistory, fetchCurrentInventory } from "../../api/inventoryService";
import { fetchAllSalesRecords } from "../../api/salesService";

export default function OwnerDashboard() {
  const [activeSection, setActiveSection] = useState("overview");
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

  useEffect(() => {
    if (showSettings) {
      document.body.style.overflow = "hidden";
      const handleEscape = (event) => {
        if (event.key === "Escape") {
          setShowSettings(false);
        }
      };
      document.addEventListener("keydown", handleEscape);
      return () => {
        document.removeEventListener("keydown", handleEscape);
        document.body.style.overflow = "unset";
      };
    } else {
      document.body.style.overflow = "unset";
    }
  }, [showSettings]);

  const [soldFilter, setSoldFilter] = useState("all");
  const [reportFilter, setReportFilter] = useState("all");
  const [refreshingReport, setRefreshingReport] = useState(false);

  const [totalReceivedData, setTotalReceivedData] = useState([]);
  const [loadingReceived, setLoadingReceived] = useState(true);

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
            const categoryLabel =
              size === "1/2L" ? "500ml (1/2L)" : size === "1/4L" ? "250ml (1/4L)" : size;
            flattened.push({
              id: `${receipt.id}-${item.id}`,
              category: categoryLabel,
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
      console.error("Failed to load received stock from Supabase:", err);
    } finally {
      setLoadingReceived(false);
    }
  };

  useEffect(() => {
    loadReceivedStock();
  }, []);

  const [totalSoldDataState, setTotalSoldDataState] = useState([]);
  const [loadingSold, setLoadingSold] = useState(true);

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
            const categoryLabel =
              size === "1/2L" ? "500ml (1/2L)" : size === "1/4L" ? "250ml (1/4L)" : size;
            const qty = item.packet_count || 0;
            const unitPrice =
              item.unit_price_applied ?? item.product_types?.base_price_per_packet ?? 0;
            const itemRevenue = qty * unitPrice;
            flattened.push({
              id: `${sale.id}-${item.id}`,
              saleId: sale.id,
              category: categoryLabel,
              sizeName: size,
              quantity: qty,
              unitPrice,
              price: itemRevenue,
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
      console.error("Failed to load sold stock from Supabase:", err);
    } finally {
      setLoadingSold(false);
    }
  };

  useEffect(() => {
    loadSoldStock();
  }, []);

  const [currentStockData, setCurrentStockData] = useState([]);
  const [loadingCurrentStock, setLoadingCurrentStock] = useState(true);

  const loadCurrentStock = async () => {
    try {
      setLoadingCurrentStock(true);
      const data = await fetchCurrentInventory();
      const mapped = (data || []).map((row) => {
        const prod = row.product_types;
        const size = prod?.size_name || "Pack";
        const categoryLabel =
          size === "1/2L" ? "500ml (1/2L)" : size === "1/4L" ? "250ml (1/4L)" : size;
        const qty = row.packets_in_stock || 0;
        const unitPrice = prod?.base_price_per_packet || 0;
        const totalValue = qty * unitPrice;
        const bottlesCount = qty * (prod?.bottles_per_packet || 1);
        return {
          productId: row.product_id,
          category: categoryLabel,
          sizeName: size,
          quantity: qty,
          unitPrice,
          price: totalValue,
          bottles: bottlesCount,
          lastUpdated: row.last_updated,
        };
      });
      setCurrentStockData(mapped);
    } catch (err) {
      console.error("Failed to load current inventory from Supabase:", err);
    } finally {
      setLoadingCurrentStock(false);
    }
  };

  useEffect(() => {
    loadCurrentStock();
  }, []);

  const totalReceived = totalReceivedData.reduce((sum, item) => sum + item.quantity, 0);
  const totalSold = totalSoldDataState.reduce((sum, item) => sum + item.quantity, 0);
  const totalCurrentStock = currentStockData.reduce((sum, item) => sum + item.quantity, 0);
  const totalRevenue = totalSoldDataState.reduce((sum, item) => sum + item.price, 0);

  const reportData = activeSection === "report" ? getFilteredReportData() : null;

  const getFilteredReportData = () => {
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
  };

  const getCategoryReconciliation = (reportData) => {
    if (!reportData) return [];
    const categoryMap = new Map();
    (currentStockData || []).forEach((item) => {
      const cat = item.category || "General";
      if (!categoryMap.has(cat)) {
        categoryMap.set(cat, {
          category: cat,
          sizeName: item.sizeName || cat,
          receivedCases: 0,
          receivedCost: 0,
          soldCases: 0,
          soldRevenue: 0,
          currentStockCases: item.quantity || 0,
          currentStockValue: item.price || 0,
          unitPrice: item.unitPrice || 0,
        });
      } else {
        const entry = categoryMap.get(cat);
        entry.currentStockCases += item.quantity || 0;
        entry.currentStockValue += item.price || 0;
        if (!entry.unitPrice && item.unitPrice) entry.unitPrice = item.unitPrice;
      }
    });
    (reportData.totalReceived || []).forEach((item) => {
      const cat = item.category || "General";
      if (!categoryMap.has(cat)) {
        categoryMap.set(cat, {
          category: cat,
          sizeName: cat,
          receivedCases: item.quantity || 0,
          receivedCost: (item.quantity || 0) * (item.unitPrice || 0),
          soldCases: 0,
          soldRevenue: 0,
          currentStockCases: 0,
          currentStockValue: 0,
          unitPrice: item.unitPrice || 0,
        });
      } else {
        const entry = categoryMap.get(cat);
        entry.receivedCases += item.quantity || 0;
        entry.receivedCost += (item.quantity || 0) * (item.unitPrice || 0);
        if (!entry.unitPrice && item.unitPrice) entry.unitPrice = item.unitPrice;
      }
    });
    (reportData.totalSold || []).forEach((item) => {
      const cat = item.category || "General";
      if (!categoryMap.has(cat)) {
        categoryMap.set(cat, {
          category: cat,
          sizeName: item.sizeName || cat,
          receivedCases: 0,
          receivedCost: 0,
          soldCases: item.quantity || 0,
          soldRevenue: item.price || 0,
          currentStockCases: 0,
          currentStockValue: 0,
          unitPrice: item.unitPrice || 0,
        });
      } else {
        const entry = categoryMap.get(cat);
        entry.soldCases += item.quantity || 0;
        entry.soldRevenue += item.price || 0;
        if (!entry.unitPrice && item.unitPrice) entry.unitPrice = item.unitPrice;
      }
    });
    return Array.from(categoryMap.values()).sort((a, b) => a.category.localeCompare(b.category));
  };

  const refreshAllReportData = async () => {
    try {
      setRefreshingReport(true);
      await Promise.all([loadReceivedStock(), loadSoldStock(), loadCurrentStock()]);
    } catch (e) {
      console.error("Failed to refresh all report data:", e);
    } finally {
      setRefreshingReport(false);
    }
  };

  const handleMenuClick = (section, e) => {
    e.preventDefault();
    setActiveSection(section);
  };

  const handleSettingsClick = () => {
    setShowSettings(true);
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
    setPasswordForm({
      ...passwordForm,
      [name]: value,
    });
    setPasswordError("");
  };

  const getFilteredSoldData = () => {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const oneYearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);

    if (soldFilter === "weekly") {
      return totalSoldDataState.filter((r) => (r.rawDate ? r.rawDate >= sevenDaysAgo : true));
    }
    if (soldFilter === "monthly") {
      return totalSoldDataState.filter((r) => (r.rawDate ? r.rawDate >= thirtyDaysAgo : true));
    }
    if (soldFilter === "yearly") {
      return totalSoldDataState.filter((r) => (r.rawDate ? r.rawDate >= oneYearAgo : true));
    }
    return totalSoldDataState;
  };

  const sectionCopy = {
    overview: {
      title: "Welcome to Owner Dashboard",
      description: "Manage your water distribution business efficiently and effectively.",
    },
    totalReceived: {
      title: "Total Received Water Bottles",
      description: "Complete history of all stock received from factory.",
    },
    currentStock: {
      title: "Current Stock",
      description: "Current inventory of water bottles in stock.",
    },
    totalSold: {
      title: "Total Sold Water Bottles",
      description: "Complete history of all water bottles sold.",
    },
    report: {
      title: "Complete Report",
      description: "Comprehensive report of all operations.",
    },
    users: {
      title: "User Management",
      description: "Add, manage, and control user access to the system.",
    },
    setPrices: {
      title: "Set Prices",
      description: "Set and manage prices for different water bottle categories.",
    },
  };

  const copy = sectionCopy[activeSection] || sectionCopy.overview;
  const receivedRows = getFilteredReportData().totalReceived;
  const soldRows = getFilteredSoldData();

  const navItems = [
    { id: "totalReceived", title: "Total Received", subtitle: "አጠቃላይ የተረከብነው", icon: Package },
    { id: "currentStock", title: "Current Stock", subtitle: "አሁን ያለ ክምችት", icon: Milk },
    { id: "totalSold", title: "Total Sold", subtitle: "አጠቃላይ የተሸጠ", icon: BarChart3 },
    { id: "report", title: "Report", subtitle: "Complete Report", icon: FileText },
    { id: "users", title: "User Management", subtitle: "Manage Users", icon: Users },
    { id: "setPrices", title: "Set Prices", subtitle: "Manage Prices", icon: DollarSign },
  ];

  const refreshButton = (onClick, spinning, label) => (
    <button type="button" onClick={onClick} disabled={spinning} className={secondaryButtonClass}>
      <RefreshCw size={14} className={spinning ? "animate-spin" : ""} />
      <span>{spinning ? "Refreshing..." : label}</span>
    </button>
  );

  return (
    <div className={pageClass}>
      <PageHeader
        eyebrow="Owner"
        title={copy.title}
        description={copy.description}
        icon={BarChart3}
        actions={
          <>
            {activeSection !== "overview" && (
              <button
                type="button"
                className={secondaryButtonClass}
                onClick={(e) => handleMenuClick("overview", e)}
              >
                <ArrowLeft size={16} />
                Back to Overview
              </button>
            )}
            <button type="button" className={secondaryButtonClass} onClick={handleSettingsClick}>
              <Settings size={16} />
              Settings
            </button>
          </>
        }
      />

      {activeSection === "overview" && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={(e) => handleMenuClick(item.id, e)}
                  className="flex cursor-pointer items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
                >
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600">
                    <Icon size={20} />
                  </span>
                  <span>
                    <span className="block text-base font-semibold text-slate-900">{item.title}</span>
                    <span className="block text-sm text-slate-500">{item.subtitle}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={Package} label="Total Received" value={totalReceived.toLocaleString()} hint="All time" />
            <StatCard icon={Milk} label="Current Stock" value={totalCurrentStock.toLocaleString()} hint="In stock" />
            <StatCard icon={BarChart3} label="Total Sold" value={totalSold.toLocaleString()} hint="All time" />
            <StatCard icon={DollarSign} label="Total Revenue" value={`${totalRevenue.toLocaleString()} ETB`} hint="Total earnings" />
          </div>
        </>
      )}

      {activeSection !== "overview" &&
        activeSection !== "users" &&
        activeSection !== "setPrices" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={
                activeSection === "totalSold"
                  ? BarChart3
                  : activeSection === "report"
                  ? DollarSign
                  : Package
              }
              label={
                activeSection === "totalReceived"
                  ? "Total Received"
                  : activeSection === "currentStock"
                  ? "Current Stock"
                  : activeSection === "totalSold"
                  ? "Total Sold"
                  : "Total Revenue"
              }
              value={
                activeSection === "totalReceived"
                  ? totalReceived.toLocaleString()
                  : activeSection === "currentStock"
                  ? totalCurrentStock.toLocaleString()
                  : activeSection === "totalSold"
                  ? totalSold.toLocaleString()
                  : `${totalRevenue.toLocaleString()} ETB`
              }
              hint={
                activeSection === "currentStock"
                  ? "In stock"
                  : activeSection === "report"
                  ? "Total earnings"
                  : "All time"
              }
            />
          </div>
        )}

      {activeSection === "totalReceived" && (
        <SectionCard>
          <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Received Stock Records</h2>
              <p className="mt-0.5 text-sm text-slate-500">
                All water bottles received from the factory.
              </p>
            </div>
            {refreshButton(loadReceivedStock, loadingReceived, "Refresh")}
          </div>
          <DataTable>
            <thead>
              <tr className={tableHeadClass}>
                <th className={thClass}>Category (Liters)</th>
                <th className={thClass}>Quantity (Cases)</th>
                <th className={thClass}>Unit Price</th>
                <th className={thClass}>Delivery Date</th>
                <th className={thClass}>Store Keeper Name</th>
              </tr>
            </thead>
            <tbody>
              {loadingReceived ? (
                <EmptyRow colSpan={5}>Loading received stock from database...</EmptyRow>
              ) : receivedRows.length === 0 ? (
                <EmptyRow colSpan={5}>No factory delivery records found in the database.</EmptyRow>
              ) : (
                receivedRows.map((record, index) => (
                  <tr key={record.id || index} className={tableRowClass}>
                    <td className={`${tdClass} font-semibold text-slate-900`}>{record.category}</td>
                    <td className={tdClass}>{record.quantity.toLocaleString()}</td>
                    <td className={tdClass}>{record.unitPrice.toLocaleString()} ETB</td>
                    <td className={tdClass}>{record.date}</td>
                    <td className={tdClass}>{record.storeKeeperName}</td>
                  </tr>
                ))
              )}
            </tbody>
          </DataTable>
        </SectionCard>
      )}

      {activeSection === "currentStock" && (
        <SectionCard>
          <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Current Warehouse Stock Records</h2>
              <p className="mt-0.5 text-sm text-slate-500">
                Live inventory on hand per bottle category.
              </p>
            </div>
            {refreshButton(loadCurrentStock, loadingCurrentStock, "Refresh")}
          </div>
          <DataTable>
            <thead>
              <tr className={tableHeadClass}>
                <th className={thClass}>Category (Size)</th>
                <th className={thClass}>Quantity (Cases)</th>
                <th className={thClass}>Unit Price</th>
                <th className={thClass}>Total Value</th>
                <th className={thClass}>Status</th>
              </tr>
            </thead>
            <tbody>
              {loadingCurrentStock ? (
                <EmptyRow colSpan={5}>Loading current stock from database...</EmptyRow>
              ) : currentStockData.length === 0 ? (
                <EmptyRow colSpan={5}>No current inventory records found in database.</EmptyRow>
              ) : (
                currentStockData.map((record) => {
                  const isLowStock = record.quantity <= 15;
                  const isOut = record.quantity === 0;
                  return (
                    <tr key={record.productId} className={tableRowClass}>
                      <td className={`${tdClass} font-semibold text-slate-900`}>{record.category}</td>
                      <td className={tdClass}>{record.quantity.toLocaleString()} cases</td>
                      <td className={tdClass}>{record.unitPrice.toLocaleString()} ETB</td>
                      <td className={tdClass}>{record.price.toLocaleString()} ETB</td>
                      <td className={tdClass}>
                        {isOut ? (
                          <StatusBadge tone="danger">Out of Stock</StatusBadge>
                        ) : isLowStock ? (
                          <StatusBadge tone="warning">Low Stock</StatusBadge>
                        ) : (
                          <StatusBadge tone="success">In Stock</StatusBadge>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </DataTable>
        </SectionCard>
      )}

      {activeSection === "totalSold" && (
        <SectionCard>
          <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Sold Stock Records</h2>
              <p className="mt-0.5 text-sm text-slate-500">
                All water bottles sold by sales representatives.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {[
                ["all", "All"],
                ["weekly", "Weekly"],
                ["monthly", "Monthly"],
                ["yearly", "Yearly"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={soldFilter === value ? pillActiveClass : pillIdleClass}
                  onClick={() => setSoldFilter(value)}
                >
                  {label}
                </button>
              ))}
              {refreshButton(loadSoldStock, loadingSold, "Refresh")}
            </div>
          </div>
          <DataTable>
            <thead>
              <tr className={tableHeadClass}>
                <th className={thClass}>Category (Size)</th>
                <th className={thClass}>Quantity (Cases)</th>
                <th className={thClass}>Sales Representative</th>
                <th className={thClass}>Sale Date</th>
                <th className={thClass}>Total Revenue</th>
              </tr>
            </thead>
            <tbody>
              {loadingSold ? (
                <EmptyRow colSpan={5}>Loading sales transactions from database...</EmptyRow>
              ) : soldRows.length === 0 ? (
                <EmptyRow colSpan={5}>No sales transactions found in database for this period.</EmptyRow>
              ) : (
                soldRows.map((record, index) => (
                  <tr key={record.id || index} className={tableRowClass}>
                    <td className={`${tdClass} font-semibold text-slate-900`}>{record.category}</td>
                    <td className={tdClass}>{record.quantity.toLocaleString()} cases</td>
                    <td className={tdClass}>{record.salesPersonName}</td>
                    <td className={tdClass}>{record.date}</td>
                    <td className={`${tdClass} font-semibold text-slate-900`}>
                      {record.price.toLocaleString()} ETB
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </DataTable>
        </SectionCard>
      )}

      {activeSection === "report" && reportData && (
        <SectionCard padded>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Complete Operations and Financial Report</h2>
              <p className="mt-1 text-sm text-slate-500">
                Live audit of factory receipts, warehouse inventory, and sales.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {[
                ["all", "All Time"],
                ["monthly", "Monthly"],
                ["6months", "6 Months"],
                ["yearly", "Yearly"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={reportFilter === value ? pillActiveClass : pillIdleClass}
                  onClick={() => setReportFilter(value)}
                >
                  {label}
                </button>
              ))}
              {refreshButton(refreshAllReportData, refreshingReport, "Refresh")}
            </div>
          </div>
        </SectionCard>
      )}

      {activeSection === "users" && (
        <UserManagement onBack={(e) => handleMenuClick("overview", e)} />
      )}

      {activeSection === "setPrices" && (
        <PriceSetting onBack={(e) => handleMenuClick("overview", e)} initialTab="base" />
      )}

      {showSettings && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl"
            ref={settingsModalRef}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">Settings</h2>
              <button
                type="button"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                onClick={() => setShowSettings(false)}
              >
                <X size={20} />
              </button>
            </div>
            <div className="px-6 py-5">
              <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Lock size={18} className="text-blue-600" />
                Change Password
              </h3>
              <form onSubmit={handlePasswordChange} className="space-y-4">
                {[
                  ["currentPassword", "Current Password", showCurrentPassword, setShowCurrentPassword, "Enter current password"],
                  ["newPassword", "New Password", showNewPassword, setShowNewPassword, "Enter new password (min 8 characters)"],
                  ["confirmPassword", "Confirm New Password", showConfirmPassword, setShowConfirmPassword, "Confirm new password"],
                ].map(([name, label, visible, setVisible, placeholder]) => (
                  <div key={name}>
                    <label htmlFor={name} className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {label}
                    </label>
                    <div className="relative">
                      <input
                        type={visible ? "text" : "password"}
                        id={name}
                        name={name}
                        value={passwordForm[name]}
                        onChange={handleInputChange}
                        className={`${fieldClass} pr-11`}
                        placeholder={placeholder}
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                        onClick={() => setVisible(!visible)}
                      >
                        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>
                ))}
                {passwordError && <div className={alertErrorClass}>{passwordError}</div>}
                {passwordSuccess && <div className={alertSuccessClass}>{passwordSuccess}</div>}
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" className={secondaryButtonClass} onClick={() => setShowSettings(false)}>
                    Cancel
                  </button>
                  <button type="submit" className={primaryButtonClass}>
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

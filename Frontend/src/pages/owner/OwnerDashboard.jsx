import React, { useState, useEffect, useRef } from "react";
import "./OwnerDashboard.css";
import {
  CircleUser,
  Milk,
  Home,
  X,
  Lock,
  Eye,
  EyeOff,
  Users,
  DollarSign,
  UserPlus,
  Power,
  PowerOff,
  ArrowLeft,
  Download,
  Calendar,
  RefreshCw,
  TrendingUp,
  Package,
  BarChart3,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Filter,
} from "lucide-react";
import jsPDF from "jspdf";
import UserManagement from "./UserManagement";
import PriceSetting from "./PriceSetting";
import { fetchStockReceiptHistory, fetchCurrentInventory } from "../../api/inventoryService";
import { fetchAllSalesRecords } from "../../api/salesService";

export default function OwnerDashboard() {
  const [activeSection, setActiveSection] = useState("overview");
  const [open, setOpen] = useState(false);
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
  const dropdownRef = useRef(null);
  const settingsModalRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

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
  const [reportTab, setReportTab] = useState("reconciliation");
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

  const handleMenuClick = (section, e) => {
    e.preventDefault();
    setActiveSection(section);
  };

  const handleSettingsClick = () => {
    setOpen(false);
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

  const downloadPDF = () => {
    const reportData = getFilteredReportData();
    const reconciliation = getCategoryReconciliation(reportData);
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    const reportPeriodText =
      reportFilter === "all"
        ? "All Time"
        : reportFilter === "monthly"
        ? "Last 30 Days (Monthly)"
        : reportFilter === "6months"
        ? "Last 6 Months"
        : "Yearly (Last 12 Months)";

    const totalRecQty = reportData.totalReceived.reduce((s, i) => s + (i.quantity || 0), 0);
    const totalSoldQty = reportData.totalSold.reduce((s, i) => s + (i.quantity || 0), 0);
    const totalRev = reportData.totalSold.reduce((s, i) => s + (i.price || 0), 0);
    const totalStockQty = reportData.currentStock.reduce((s, i) => s + (i.quantity || 0), 0);
    const totalStockVal = reportData.currentStock.reduce((s, i) => s + (i.price || 0), 0);

    let y = 18;

    doc.setFillColor(30, 64, 175);
    doc.rect(14, 12, pageWidth - 28, 26, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(15);
    doc.setFont("helvetica", "bold");
    doc.text("WATER DISTRIBUTION MANAGEMENT SYSTEM", 20, 23);

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`COMPLETE OPERATIONS & FINANCIAL AUDIT REPORT (${reportPeriodText.toUpperCase()})`, 20, 31);

    y = 44;
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(9);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, y);
    doc.text(`Report Period: ${reportPeriodText}`, pageWidth - 14, y, { align: "right" });

    y += 8;

    doc.setFillColor(241, 245, 249);
    doc.rect(14, y, pageWidth - 28, 28, "F");
    doc.setDrawColor(203, 213, 225);
    doc.rect(14, y, pageWidth - 28, 28, "S");

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("EXECUTIVE SUMMARY (KEY PERFORMANCE INDICATORS)", 18, y + 7);

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(51, 65, 85);

    const colW = (pageWidth - 28) / 4;
    doc.text("Total Received:", 18, y + 15);
    doc.setFont("helvetica", "bold");
    doc.text(`${totalRecQty.toLocaleString()} Cases`, 18, y + 21);

    doc.setFont("helvetica", "normal");
    doc.text("Current In Stock:", 18 + colW, y + 15);
    doc.setFont("helvetica", "bold");
    doc.text(`${totalStockQty.toLocaleString()} Cases`, 18 + colW, y + 21);

    doc.setFont("helvetica", "normal");
    doc.text("Total Sold:", 18 + colW * 2, y + 15);
    doc.setFont("helvetica", "bold");
    doc.text(`${totalSoldQty.toLocaleString()} Cases`, 18 + colW * 2, y + 21);

    doc.setFont("helvetica", "normal");
    doc.text("Gross Revenue:", 18 + colW * 3, y + 15);
    doc.setTextColor(16, 185, 129);
    doc.text(`${totalRev.toLocaleString()} ETB`, 18 + colW * 3, y + 21);

    y += 36;

    doc.setTextColor(30, 64, 175);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("1. INVENTORY & SALES RECONCILIATION BY CATEGORY", 14, y);
    y += 5;

    doc.setFillColor(226, 232, 240);
    doc.rect(14, y, pageWidth - 28, 7, "F");
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("Category", 18, y + 5);
    doc.text("Received (Cases)", 65, y + 5);
    doc.text("Sold (Cases)", 105, y + 5);
    doc.text("In Stock", 140, y + 5);
    doc.text("Revenue (ETB)", pageWidth - 18, y + 5, { align: "right" });
    y += 8;

    doc.setFont("helvetica", "normal");
    doc.setTextColor(51, 65, 85);
    reconciliation.forEach((row, idx) => {
      if (y > pageHeight - 20) {
        doc.addPage();
        y = 20;
      }
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(14, y - 4, pageWidth - 28, 6, "F");
      }
      doc.text(row.category, 18, y);
      doc.text(row.receivedCases.toLocaleString(), 65, y);
      doc.text(row.soldCases.toLocaleString(), 105, y);
      doc.text(row.currentStockCases.toLocaleString(), 140, y);
      doc.text(`${row.soldRevenue.toLocaleString()} ETB`, pageWidth - 18, y, { align: "right" });
      y += 6;
    });

    doc.setFont("helvetica", "bold");
    doc.setFillColor(238, 242, 255);
    doc.rect(14, y - 4, pageWidth - 28, 6.5, "F");
    doc.setTextColor(30, 64, 175);
    doc.text("GRAND TOTAL", 18, y);
    doc.text(totalRecQty.toLocaleString(), 65, y);
    doc.text(totalSoldQty.toLocaleString(), 105, y);
    doc.text(totalStockQty.toLocaleString(), 140, y);
    doc.text(`${totalRev.toLocaleString()} ETB`, pageWidth - 18, y, { align: "right" });

    y += 14;

    doc.setTextColor(30, 64, 175);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("2. SALES TRANSACTIONS AUDIT LOG", 14, y);
    y += 5;

    doc.setFillColor(226, 232, 240);
    doc.rect(14, y, pageWidth - 28, 7, "F");
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("Date", 18, y + 5);
    doc.text("Sales Rep", 45, y + 5);
    doc.text("Category", 95, y + 5);
    doc.text("Quantity", 140, y + 5);
    doc.text("Revenue", pageWidth - 18, y + 5, { align: "right" });
    y += 8;

    doc.setFont("helvetica", "normal");
    doc.setTextColor(51, 65, 85);
    const topSales = reportData.totalSold.slice(0, 30);
    if (topSales.length === 0) {
      doc.text("No sales records found for this period.", 18, y);
      y += 8;
    } else {
      topSales.forEach((rec, idx) => {
        if (y > pageHeight - 20) {
          doc.addPage();
          y = 20;
        }
        if (idx % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(14, y - 4, pageWidth - 28, 6, "F");
        }
        doc.text(rec.date || "-", 18, y);
        doc.text(rec.salesPersonName || "-", 45, y);
        doc.text(rec.category || "-", 95, y);
        doc.text(`${rec.quantity.toLocaleString()} cases`, 140, y);
        doc.text(`${rec.price.toLocaleString()} ETB`, pageWidth - 18, y, { align: "right" });
        y += 6;
      });
    }

    y += 10;

    doc.setTextColor(30, 64, 175);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("3. FACTORY STOCK RECEIPTS LOG", 14, y);
    y += 5;

    doc.setFillColor(226, 232, 240);
    doc.rect(14, y, pageWidth - 28, 7, "F");
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("Date", 18, y + 5);
    doc.text("Store Keeper", 45, y + 5);
    doc.text("Category", 95, y + 5);
    doc.text("Quantity", 140, y + 5);
    doc.text("Unit Price", pageWidth - 18, y + 5, { align: "right" });
    y += 8;

    doc.setFont("helvetica", "normal");
    doc.setTextColor(51, 65, 85);
    const topReceived = reportData.totalReceived.slice(0, 30);
    if (topReceived.length === 0) {
      doc.text("No factory delivery records found for this period.", 18, y);
      y += 8;
    } else {
      topReceived.forEach((rec, idx) => {
        if (y > pageHeight - 20) {
          doc.addPage();
          y = 20;
        }
        if (idx % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(14, y - 4, pageWidth - 28, 6, "F");
        }
        doc.text(rec.date || "-", 18, y);
        doc.text(rec.storeKeeperName || "-", 45, y);
        doc.text(rec.category || "-", 95, y);
        doc.text(`${rec.quantity.toLocaleString()} cases`, 140, y);
        doc.text(`${rec.unitPrice.toLocaleString()} ETB`, pageWidth - 18, y, { align: "right" });
        y += 6;
      });
    }

    const totalPages = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `Water Distribution Management System | Complete Audit Report | Page ${i} of ${totalPages}`,
        pageWidth / 2,
        pageHeight - 8,
        { align: "center" }
      );
    }

    doc.save(`Water_Distribution_Complete_Report_${reportFilter}_${new Date().toISOString().split("T")[0]}.pdf`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-100 to-blue-100 text-slate-900">
      <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
        <header className="bg-white border border-slate-200 rounded-2xl p-6 mb-4 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="header-content">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                {activeSection === "overview" && "Welcome to Owner Dashboard"}
                {activeSection === "totalReceived" && "Total Received Water Bottles"}
                {activeSection === "currentStock" && "Current Stock"}
                {activeSection === "totalSold" && "Total Sold Water Bottles"}
                {activeSection === "report" && "Complete Report"}
                {activeSection === "users" && "User Management"}
                {activeSection === "setPrices" && "Set Prices"}
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                {activeSection === "overview" &&
                  "Manage your water distribution business efficiently and effectively."}
                {activeSection === "totalReceived" &&
                  "Complete history of all stock received from factory."}
                {activeSection === "currentStock" &&
                  "Current inventory of water bottles in stock."}
                {activeSection === "totalSold" &&
                  "Complete history of all water bottles sold."}
                {activeSection === "report" &&
                  "Comprehensive report of all operations."}
                {activeSection === "users" &&
                  "Add, manage, and control user access to the system."}
                {activeSection === "setPrices" &&
                  "Set and manage prices for different water bottle categories."}
              </p>
            </div>
            <div className="profile-area flex items-center gap-4" ref={dropdownRef}>
              <div onClick={() => setOpen(!open)} className="profile-icon">
                <CircleUser color="#3b82f6" size={28} strokeWidth={2.5} />
              </div>

              {open && (
                <div className="dropdown absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-slate-200 py-2">
                  <p className="px-4 py-2 text-slate-900 text-sm font-medium border-b border-slate-100">Aby</p>
                  <button onClick={handleSettingsClick} className="w-full text-left px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors">Settings</button>
                  <button onClick={() => setOpen(false)} className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 hover:text-red-700 transition-colors">Logout</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="content-body">
          {activeSection === "overview" && (
            <div className="overview-container">
              <div className="navigation-cards">
                <div
                  className="nav-card"
                  onClick={(e) => handleMenuClick("totalReceived", e)}
                >
                  <div className="nav-card-icon">
                    <Milk size={32} />
                  </div>
                  <div className="nav-card-content">
                    <h3 className="nav-card-title">Total Received</h3>
                    <p className="nav-card-subtitle">አጠቃላይ የተረከብነው</p>
                  </div>
                </div>
                <div
                  className="nav-card"
                  onClick={(e) => handleMenuClick("currentStock", e)}
                >
                  <div className="nav-card-icon">
                    <Milk size={32} />
                  </div>
                  <div className="nav-card-content">
                    <h3 className="nav-card-title">Current Stock</h3>
                    <p className="nav-card-subtitle">አሁን ያለ ክምችት</p>
                  </div>
                </div>
                <div
                  className="nav-card"
                  onClick={(e) => handleMenuClick("totalSold", e)}
                >
                  <div className="nav-card-icon">📈</div>
                  <div className="nav-card-content">
                    <h3 className="nav-card-title">Total Sold</h3>
                    <p className="nav-card-subtitle">አጠቃላይ የተሸጠ</p>
                  </div>
                </div>
                <div
                  className="nav-card"
                  onClick={(e) => handleMenuClick("report", e)}
                >
                  <div className="nav-card-icon">📄</div>
                  <div className="nav-card-content">
                    <h3 className="nav-card-title">Report</h3>
                    <p className="nav-card-subtitle">Complete Report</p>
                  </div>
                </div>
                <div
                  className="nav-card"
                  onClick={(e) => handleMenuClick("users", e)}
                >
                  <div className="nav-card-icon">
                    <Users size={32} />
                  </div>
                  <div className="nav-card-content">
                    <h3 className="nav-card-title">User Management</h3>
                    <p className="nav-card-subtitle">Manage Users</p>
                  </div>
                </div>
                <div
                  className="nav-card"
                  onClick={(e) => handleMenuClick("setPrices", e)}
                >
                  <div className="nav-card-icon">
                    <DollarSign size={32} />
                  </div>
                  <div className="nav-card-content">
                    <h3 className="nav-card-title">Set Prices</h3>
                    <p className="nav-card-subtitle">Manage Prices</p>
                  </div>
                </div>
              </div>

              <div className="overview-stats">
                <div className="stat-card">
                  <div className="stat-icon">📦</div>
                  <div className="stat-info">
                    <div className="stat-value">{totalReceived.toLocaleString()}</div>
                    <div className="stat-label">Total Received</div>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon">📊</div>
                  <div className="stat-info">
                    <div className="stat-value">{totalCurrentStock.toLocaleString()}</div>
                    <div className="stat-label">Current Stock</div>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon">📈</div>
                  <div className="stat-info">
                    <div className="stat-value">{totalSold.toLocaleString()}</div>
                    <div className="stat-label">Total Sold</div>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon">💰</div>
                  <div className="stat-info">
                    <div className="stat-value">
                      {totalRevenue.toLocaleString()} ETB
                    </div>
                    <div className="stat-label">Total Revenue</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeSection !== "overview" &&
            activeSection !== "users" &&
            activeSection !== "setPrices" && (
              <div className="content-header-section">
                <button
                  className="btn-back"
                  onClick={(e) => handleMenuClick("overview", e)}
                >
                  <ArrowLeft size={20} />
                  Back to Overview
                </button>
                <div className="summary-card">
                  <div className="summary-header">
                    <span className="summary-icon">
                      {activeSection === "totalReceived" && "📦"}
                      {activeSection === "currentStock" && "📦"}
                      {activeSection === "totalSold" && "📈"}
                      {activeSection === "report" && "📄"}
                    </span>
                    <span className="summary-label">
                      {activeSection === "totalReceived" && "Total Received"}
                      {activeSection === "currentStock" && "Current Stock"}
                      {activeSection === "totalSold" && "Total Sold"}
                      {activeSection === "report" && "Total Revenue"}
                    </span>
                  </div>
                  <div className="summary-value">
                    {activeSection === "totalReceived" && totalReceived.toLocaleString()}
                    {activeSection === "currentStock" && totalCurrentStock.toLocaleString()}
                    {activeSection === "totalSold" && totalSold.toLocaleString()}
                    {activeSection === "report" &&
                      `${totalRevenue.toLocaleString()} ETB`}
                  </div>
                  <div className="summary-footer">
                    {activeSection === "totalReceived" && "All time"}
                    {activeSection === "currentStock" && "In stock"}
                    {activeSection === "totalSold" && "All time"}
                    {activeSection === "report" && "Total earnings"}
                  </div>
                </div>
              </div>
            )}

          {activeSection === "totalReceived" && (
            <div className="records-card">
              <div className="records-header">
                <div>
                  <h2 className="records-title">Received Stock Records</h2>
                  <p className="records-subtitle">
                    All water bottles received from the factory (Live Database Sync).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadReceivedStock}
                  disabled={loadingReceived}
                  className="btn-back"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.4rem",
                    padding: "0.45rem 0.85rem",
                    fontSize: "0.825rem",
                    cursor: "pointer",
                  }}
                  title="Refresh records from Supabase"
                >
                  <RefreshCw
                    size={14}
                    className={loadingReceived ? "animate-spin" : ""}
                  />
                  <span>{loadingReceived ? "Refreshing..." : "Refresh"}</span>
                </button>
              </div>

              <div className="table-container">
                <table className="stock-table">
                  <thead>
                    <tr>
                      <th>Category (Liters)</th>
                      <th>Quantity (Cases)</th>
                      <th>Unit Price</th>
                      <th>Delivery Date</th>
                      <th>Store Keeper Name</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingReceived ? (
                      <tr>
                        <td
                          colSpan="5"
                          style={{
                            textAlign: "center",
                            padding: "2rem",
                            color: "#64748b",
                          }}
                        >
                          Loading received stock from database...
                        </td>
                      </tr>
                    ) : getFilteredReportData().totalReceived.length === 0 ? (
                      <tr>
                        <td
                          colSpan="5"
                          style={{
                            textAlign: "center",
                            padding: "2rem",
                            color: "#64748b",
                          }}
                        >
                          No factory delivery records found in the database.
                        </td>
                      </tr>
                    ) : (
                      getFilteredReportData().totalReceived.map((record, index) => (
                        <tr key={record.id || index}>
                          <td><strong>{record.category}</strong></td>
                          <td>{record.quantity.toLocaleString()}</td>
                          <td>{record.unitPrice.toLocaleString()} ETB</td>
                          <td>{record.date}</td>
                          <td>{record.storeKeeperName}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeSection === "currentStock" && (
            <div className="records-card">
              <div className="records-header">
                <div>
                  <h2 className="records-title">Current Warehouse Stock Records</h2>
                  <p className="records-subtitle">
                    Live inventory on hand per bottle category (Supabase Sync).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadCurrentStock}
                  disabled={loadingCurrentStock}
                  className="btn-back"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.4rem",
                    padding: "0.45rem 0.85rem",
                    fontSize: "0.825rem",
                    cursor: "pointer",
                  }}
                  title="Refresh stock from Supabase"
                >
                  <RefreshCw
                    size={14}
                    className={loadingCurrentStock ? "animate-spin" : ""}
                  />
                  <span>{loadingCurrentStock ? "Refreshing..." : "Refresh"}</span>
                </button>
              </div>

              <div className="table-container">
                <table className="stock-table">
                  <thead>
                    <tr>
                      <th>Category (Size)</th>
                      <th>Quantity (Cases)</th>
                      <th>Unit Price</th>
                      <th>Total Value</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingCurrentStock ? (
                      <tr>
                        <td
                          colSpan="5"
                          style={{
                            textAlign: "center",
                            padding: "2rem",
                            color: "#64748b",
                          }}
                        >
                          Loading current stock from database...
                        </td>
                      </tr>
                    ) : currentStockData.length === 0 ? (
                      <tr>
                        <td
                          colSpan="5"
                          style={{
                            textAlign: "center",
                            padding: "2rem",
                            color: "#64748b",
                          }}
                        >
                          No current inventory records found in database.
                        </td>
                      </tr>
                    ) : (
                      currentStockData.map((record) => {
                        const isLowStock = record.quantity <= 15;
                        const isOut = record.quantity === 0;

                        return (
                          <tr key={record.productId}>
                            <td><strong>{record.category}</strong></td>
                            <td>{record.quantity.toLocaleString()} cases</td>
                            <td>{record.unitPrice.toLocaleString()} ETB</td>
                            <td>{record.price.toLocaleString()} ETB</td>
                            <td>
                              {isOut ? (
                                <span
                                  style={{
                                    display: "inline-block",
                                    padding: "0.2rem 0.5rem",
                                    borderRadius: "0.25rem",
                                    fontSize: "0.75rem",
                                    fontWeight: 600,
                                    backgroundColor: "#fee2e2",
                                    color: "#991b1b",
                                  }}
                                >
                                  Out of Stock
                                </span>
                              ) : isLowStock ? (
                                <span
                                  style={{
                                    display: "inline-block",
                                    padding: "0.2rem 0.5rem",
                                    borderRadius: "0.25rem",
                                    fontSize: "0.75rem",
                                    fontWeight: 600,
                                    backgroundColor: "#fef3c7",
                                    color: "#92400e",
                                  }}
                                >
                                  Low Stock
                                </span>
                              ) : (
                                <span
                                  style={{
                                    display: "inline-block",
                                    padding: "0.2rem 0.5rem",
                                    borderRadius: "0.25rem",
                                    fontSize: "0.75rem",
                                    fontWeight: 600,
                                    backgroundColor: "#dcfce7",
                                    color: "#166534",
                                  }}
                                >
                                  In Stock
                                </span>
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
          )}

          {activeSection === "totalSold" && (
            <div className="records-card">
              <div className="records-header">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    width: "100%",
                    flexWrap: "wrap",
                    gap: "12px",
                  }}
                >
                  <div>
                    <h2 className="records-title">Sold Stock Records</h2>
                    <p className="records-subtitle">
                      All water bottles sold by sales representatives (Live Database Sync).
                    </p>
                  </div>
                  <div className="filter-buttons" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <button
                      className={`filter-btn ${soldFilter === "all" ? "active" : ""}`}
                      onClick={() => setSoldFilter("all")}
                    >
                      All
                    </button>
                    <button
                      className={`filter-btn ${soldFilter === "weekly" ? "active" : ""}`}
                      onClick={() => setSoldFilter("weekly")}
                    >
                      Weekly
                    </button>
                    <button
                      className={`filter-btn ${soldFilter === "monthly" ? "active" : ""}`}
                      onClick={() => setSoldFilter("monthly")}
                    >
                      Monthly
                    </button>
                    <button
                      className={`filter-btn ${soldFilter === "yearly" ? "active" : ""}`}
                      onClick={() => setSoldFilter("yearly")}
                    >
                      Yearly
                    </button>
                    <button
                      type="button"
                      onClick={loadSoldStock}
                      disabled={loadingSold}
                      className="btn-back"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.4rem",
                        padding: "0.45rem 0.85rem",
                        fontSize: "0.825rem",
                        cursor: "pointer",
                      }}
                      title="Refresh sales records from Supabase"
                    >
                      <RefreshCw
                        size={14}
                        className={loadingSold ? "animate-spin" : ""}
                      />
                      <span>{loadingSold ? "Refreshing..." : "Refresh"}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="table-container">
                <table className="stock-table">
                  <thead>
                    <tr>
                      <th>Category (Size)</th>
                      <th>Quantity (Cases)</th>
                      <th>Sales Representative</th>
                      <th>Sale Date</th>
                      <th>Total Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingSold ? (
                      <tr>
                        <td
                          colSpan="5"
                          style={{
                            textAlign: "center",
                            padding: "2rem",
                            color: "#64748b",
                          }}
                        >
                          Loading sales transactions from database...
                        </td>
                      </tr>
                    ) : getFilteredSoldData().length === 0 ? (
                      <tr>
                        <td
                          colSpan="5"
                          style={{
                            textAlign: "center",
                            padding: "2rem",
                            color: "#64748b",
                          }}
                        >
                          No sales transactions found in database for this period.
                        </td>
                      </tr>
                    ) : (
                      getFilteredSoldData().map((record, index) => (
                        <tr key={record.id || index}>
                          <td><strong>{record.category}</strong></td>
                          <td>{record.quantity.toLocaleString()} cases</td>
                          <td>{record.salesPersonName}</td>
                          <td>{record.date}</td>
                          <td><strong>{record.price.toLocaleString()} ETB</strong></td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeSection === "report" && (() => {
            const reportData = getFilteredReportData();
            const reconciliation = getCategoryReconciliation(reportData);

            const totalRecCases = reportData.totalReceived.reduce((s, i) => s + (i.quantity || 0), 0);
            const totalRecCost = reportData.totalReceived.reduce((s, i) => s + ((i.quantity || 0) * (i.unitPrice || 0)), 0);
            const totalSoldCases = reportData.totalSold.reduce((s, i) => s + (i.quantity || 0), 0);
            const totalSoldRev = reportData.totalSold.reduce((s, i) => s + (i.price || 0), 0);
            const totalStockCases = reportData.currentStock.reduce((s, i) => s + (i.quantity || 0), 0);
            const totalStockVal = reportData.currentStock.reduce((s, i) => s + (i.price || 0), 0);

            const turnoverRate = totalRecCases > 0 ? ((totalSoldCases / totalRecCases) * 100).toFixed(1) : "0.0";
            const isDataLoading = loadingReceived || loadingSold || loadingCurrentStock || refreshingReport;

            return (
              <div className="report-container" style={{ display: "flex", flexDirection: "column", gap: "24px", width: "100%" }}>
                <div className="records-card">
                  <div className="records-header">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        width: "100%",
                        flexWrap: "wrap",
                        gap: "16px",
                      }}
                    >
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          <BarChart3 size={28} color="#2563eb" />
                          <h2 className="records-title" style={{ margin: 0 }}>Complete Operations & Financial Report</h2>
                        </div>
                        <p className="records-subtitle" style={{ marginTop: "4px" }}>
                          Live audit reconciling factory supply receipts, current warehouse inventory, and sales distribution.
                        </p>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          gap: "10px",
                          alignItems: "center",
                          flexWrap: "wrap",
                        }}
                      >
                        <div className="filter-buttons">
                          <button
                            className={`filter-btn ${reportFilter === "all" ? "active" : ""}`}
                            onClick={() => setReportFilter("all")}
                          >
                            All Time
                          </button>
                          <button
                            className={`filter-btn ${reportFilter === "monthly" ? "active" : ""}`}
                            onClick={() => setReportFilter("monthly")}
                          >
                            Monthly
                          </button>
                          <button
                            className={`filter-btn ${reportFilter === "6months" ? "active" : ""}`}
                            onClick={() => setReportFilter("6months")}
                          >
                            6 Months
                          </button>
                          <button
                            className={`filter-btn ${reportFilter === "yearly" ? "active" : ""}`}
                            onClick={() => setReportFilter("yearly")}
                          >
                            Yearly
                          </button>
                          <button
                            type="button"
                            onClick={refreshAllReportData}
                            disabled={refreshingReport}
                            className="btn-back"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "0.4rem",
                              padding: "0.45rem 0.85rem",
                              fontSize: "0.825rem",
                              cursor: "pointer",
                            }}
                          >
                            <RefreshCw
                              size={14}
                              className={refreshingReport ? "animate-spin" : ""}
                            />
                            <span>{refreshingReport ? "Refreshing..." : "Refresh"}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {activeSection === "users" && (
            <div className="w-full">
              <UserManagement onBack={(e) => handleMenuClick("overview", e)} />
            </div>
          )}

          {activeSection === "setPrices" && (
            <div className="w-full">
              <PriceSetting
                onBack={(e) => handleMenuClick("overview", e)}
                initialTab="base"
              />
            </div>
          )}
        </div>
      </div>

      {showSettings && (
        <div className="modal-overlay" onClick={() => setShowSettings(false)}>
          <div
            className="settings-modal"
            ref={settingsModalRef}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 className="modal-title">Settings</h2>
              <button
                className="modal-close-btn"
                onClick={() => setShowSettings(false)}
              >
                <X size={24} />
              </button>
            </div>

            <div className="modal-content">
              <div className="settings-section">
                <h3 className="settings-section-title">
                  <Lock size={20} />
                  Change Password
                </h3>
                <form onSubmit={handlePasswordChange} className="password-form">
                  <div className="form-group">
                    <label htmlFor="currentPassword">Current Password</label>
                    <div className="password-input-wrapper">
                      <input
                        type={showCurrentPassword ? "text" : "password"}
                        id="currentPassword"
                        name="currentPassword"
                        value={passwordForm.currentPassword}
                        onChange={handleInputChange}
                        className="form-input"
                        placeholder="Enter current password"
                      />
                      <button
                        type="button"
                        className="password-toggle"
                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                      >
                        {showCurrentPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                      </button>
                    </div>
                  </div>

                  <div className="form-group">
                    <label htmlFor="newPassword">New Password</label>
                    <div className="password-input-wrapper">
                      <input
                        type={showNewPassword ? "text" : "password"}
                        id="newPassword"
                        name="newPassword"
                        value={passwordForm.newPassword}
                        onChange={handleInputChange}
                        className="form-input"
                        placeholder="Enter new password (min 8 characters)"
                      />
                      <button
                        type="button"
                        className="password-toggle"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                      >
                        {showNewPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                      </button>
                    </div>
                  </div>

                  <div className="form-group">
                    <label htmlFor="confirmPassword">Confirm New Password</label>
                    <div className="password-input-wrapper">
                      <input
                        type={showConfirmPassword ? "text" : "password"}
                        id="confirmPassword"
                        name="confirmPassword"
                        value={passwordForm.confirmPassword}
                        onChange={handleInputChange}
                        className="form-input"
                        placeholder="Confirm new password"
                      />
                      <button
                        type="button"
                        className="password-toggle"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      >
                        {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                      </button>
                    </div>
                  </div>

                  {passwordError && <div className="form-error">{passwordError}</div>}
                  {passwordSuccess && <div className="form-success">{passwordSuccess}</div>}

                  <div className="form-actions">
                    <button
                      type="button"
                      className="btn-cancel"
                      onClick={() => setShowSettings(false)}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn-submit">
                      Change Password
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

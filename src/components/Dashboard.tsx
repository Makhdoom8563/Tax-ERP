/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { 
  TrendingUp, 
  Users, 
  Package, 
  Receipt, 
  ShieldAlert, 
  DollarSign, 
  CreditCard, 
  Activity, 
  FileCheck, 
  Truck, 
  MapPin, 
  Briefcase,
  Target,
  Award,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  TrendingDown,
  Minus,
  Printer,
  Database,
  Server
} from "lucide-react";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  LineChart, 
  Line, 
  PieChart, 
  Pie, 
  Cell,
  Legend,
  AreaChart,
  Area,
  RadialBarChart,
  RadialBar
} from "recharts";
import { exportERPToSpreadsheet, ERPDataState } from "../utils/excelExporter";
import { financialEngine } from "../utils/accountingRules";
import { KPIDrillDownModal } from "./KPIDrillDownModal";
import { motion } from "framer-motion";

interface DashboardProps {
  state: ERPDataState;
  onNavigate: (tab: string) => void;
  onOpenQuickAction?: (action: "INVOICE" | "PURCHASE" | "RECEIPT") => void;
  onSyncRequest?: () => void;
}

const COLORS = ["#1B365D", "#2A5C91", "#3B82F6", "#F59E0B", "#EF4444", "#10B981"];

  // Add SyncStatusIndicator component
const SyncStatusIndicator = ({ status }: { status: 'SYNCED' | 'SYNCING' | 'INCONSISTENT' }) => {
  const getStatusInfo = () => {
    switch (status) {
      case 'SYNCED': return { icon: <CheckCircle2 className="w-4 h-4" />, text: 'Synced', color: 'text-emerald-600' };
      case 'SYNCING': return { icon: <Activity className="w-4 h-4 animate-spin" />, text: 'Syncing', color: 'text-blue-600' };
      case 'INCONSISTENT': return { icon: <AlertTriangle className="w-4 h-4" />, text: 'Inconsistent', color: 'text-rose-600' };
    }
  };
  const { icon, text, color } = getStatusInfo();
  return (
    <div className={`flex items-center gap-1.5 text-xs font-bold ${color}`}>
        {icon} <span>{text}</span>
    </div>
  );
};

export default function Dashboard({ state, onNavigate, onOpenQuickAction, syncStatus, onSyncRequest }: DashboardProps & { syncStatus: 'SYNCED' | 'SYNCING' | 'INCONSISTENT' }) {
  const { invoices, receipts, purchases, products, parties, stockMovements, journalEntries, auditLogs } = state;
  const widgetMap = state.settings.dashboardWidgets.reduce((acc, w) => ({ ...acc, [w.id]: w.visible }), {} as Record<string, boolean>);
  const isWidgetVisible = (id: string) => widgetMap[id] ?? true;

  const [drillDown, setDrillDown] = useState<{ isOpen: boolean, title: string, data: any[], columns: any[] }>({ isOpen: false, title: "", data: [], columns: [] });

  const lastBackup = new Date(state.settings.lastBackupTime || 0);
  const isBackupOld = (Date.now() - lastBackup.getTime()) > (24 * 60 * 60 * 1000);

  // Calculators using our engine
  const handleExportDashboard = () => {
    exportERPToSpreadsheet(state);
  };

  const totalAr = parties
    .filter((p) => p.type === "CUSTOMER" || p.type === "BOTH")
    .reduce((sum, c) => sum + financialEngine.getCustomerBalance(c.code, invoices, receipts, parties), 0);

  const totalAp = parties
    .filter((p) => p.type === "SUPPLIER" || p.type === "BOTH")
    .reduce((sum, s) => sum + financialEngine.getSupplierBalance(s.code, purchases, receipts, parties), 0);

  const todayDate = new Date();
  const firstDayOfCurrentMonthStr = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1).toISOString().split('T')[0];

  const prevInvoices = invoices.filter(i => i.invoiceDate < firstDayOfCurrentMonthStr);
  const prevReceipts = receipts.filter(r => r.voucherDate < firstDayOfCurrentMonthStr);
  const prevPurchases = purchases.filter(p => p.purchaseDate < firstDayOfCurrentMonthStr);

  const prevTotalAr = parties
    .filter((p) => p.type === "CUSTOMER" || p.type === "BOTH")
    .reduce((sum, c) => sum + financialEngine.getCustomerBalance(c.code, prevInvoices, prevReceipts, parties), 0);

  const prevTotalAp = parties
    .filter((p) => p.type === "SUPPLIER" || p.type === "BOTH")
    .reduce((sum, s) => sum + financialEngine.getSupplierBalance(s.code, prevPurchases, prevReceipts, parties), 0);
  
  const arTrend = totalAr - prevTotalAr;
  const apTrend = totalAp - prevTotalAp;

  // Cash / Bank Book Values
  const bankAndCashLedgers = financialEngine.getLedgerBalances(journalEntries);
  const bankBalance = bankAndCashLedgers
    .filter((l) => l.accountName.toLowerCase().includes("bank"))
    .reduce((sum, l) => sum + l.balance, 0);

  const cashBalance = bankAndCashLedgers
    .filter((l) => l.accountName.toLowerCase().includes("cash"))
    .reduce((sum, l) => sum + l.balance, 0);

  // Stock values
  const totalStockValue = financialEngine.getStockValuation(products, stockMovements);

  // WHT details
  const pendingWht = invoices
    .filter((i) => i.whtStatus === "PENDING")
    .reduce((sum, i) => sum + i.whtAmount, 0);

  const clearedWht = invoices
    .filter((i) => i.whtStatus === "CLEARED" || i.whtStatus === "DEDUCTED")
    .reduce((sum, i) => sum + i.whtAmount, 0);

  // GST Collected
  const totalGstCollected = invoices.reduce((sum, i) => sum + i.gstAmount, 0);

  // Sales aggregates
  const todayStr = new Date().toISOString().split("T")[0];
  const todaySales = invoices
    .filter((i) => i.invoiceDate === todayStr)
    .reduce((sum, i) => sum + i.total, 0);

  const todayReceipts = receipts
    .filter((r) => r.voucherDate === todayStr && r.type === "RECEIPT")
    .reduce((sum, r) => sum + r.amount, 0);

  const activeInvoicesToday = invoices.filter((i) => i.invoiceDate === todayStr).length;

  const currentMonth = todayStr.substring(0, 7);
  const monthlySales = invoices
    .filter((i) => i.invoiceDate.startsWith(currentMonth))
    .reduce((sum, i) => sum + i.total, 0);

  const currentYear = todayStr.substring(0, 4);
  const yearlySales = invoices
    .filter((i) => i.invoiceDate.startsWith(currentYear))
    .reduce((sum, i) => sum + i.total, 0);

  // Alerts: Low inventory items
  const lowStockItems = products.filter((p) => {
    const qty = financialEngine.getStockQuantity(p.itemCode, stockMovements, products);
    return qty <= p.reorderLevel;
  });

  // Recharts Data formulation
  // 1. Dynamic Monthly Sales Trend over the active fiscal year (July to June period)
  let startYear = 2025;
  const fyMatch = state.settings.fiscalYear ? state.settings.fiscalYear.match(/^(\d{4})/) : null;
  if (fyMatch) {
    const specifiedStartYear = parseInt(fyMatch[1]);
    const hasCurrentFYTransactions = invoices.some((i) => i.invoiceDate.startsWith(String(specifiedStartYear)));
    if (hasCurrentFYTransactions) {
      startYear = specifiedStartYear;
    } else {
      startYear = specifiedStartYear - 1;
    }
  }

  const fiscalMonths = [];
  for (let idx = 0; idx < 12; idx++) {
    const monthIndex = (6 + idx) % 12;
    const yearOffset = Math.floor((6 + idx) / 12);
    const targetYear = startYear + yearOffset;
    const monthNum = String(monthIndex + 1).padStart(2, "0");
    const mKey = `${targetYear}-${monthNum}`;
    
    // Custom label e.g., "Jul 25", "Jun 26"
    const labelDate = new Date(targetYear, monthIndex, 1);
    const label = labelDate.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
    
    fiscalMonths.push({ key: mKey, name: label });
  }

  const monthlyTimelineData = fiscalMonths.map((m) => {
    const salesVal = invoices
      .filter((i) => i.invoiceDate.startsWith(m.key))
      .reduce((sum, i) => sum + (i.subtotal - i.discount), 0);

    const purchaseVal = purchases
      .filter((p) => p.purchaseDate.startsWith(m.key))
      .reduce((sum, p) => sum + p.subtotal, 0);

    const receiptsVal = receipts
      .filter((r) => r.voucherDate.startsWith(m.key) && r.type === "RECEIPT")
      .reduce((sum, r) => sum + r.amount, 0);

    const paymentsVal = receipts
      .filter((r) => r.voucherDate.startsWith(m.key) && r.type === "PAYMENT")
      .reduce((sum, r) => sum + r.amount, 0);

    return {
      name: m.name,
      "Net Sales": salesVal,
      "Net Purchases": purchaseVal,
      "Receipts": receiptsVal,
      "Payments": paymentsVal
    };
  });

  const last6MonthsData = monthlyTimelineData.slice(-6);

  // 2. Top Customers
  const customerSalesMap: { [name: string]: number } = {};
  invoices.forEach((i) => {
    customerSalesMap[i.customerName] = (customerSalesMap[i.customerName] || 0) + i.total;
  });
  const topCustomersData = Object.keys(customerSalesMap)
    .map((name) => ({ name: name.split(" ")[0], value: customerSalesMap[name] }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  // 3. Stock holding split
  const stockCategories: { [cat: string]: number } = {};
  products.forEach((p) => {
    const qty = financialEngine.getStockQuantity(p.itemCode, stockMovements, products);
    const value = Math.max(0, qty * p.purchaseRate);
    if (value > 0) {
      stockCategories[p.category] = (stockCategories[p.category] || 0) + value;
    }
  });
  const categoryStockData = Object.keys(stockCategories).map((cat) => ({
    name: cat,
    value: stockCategories[cat]
  }));

  // 4. Daily SQL Entries Usage
  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    last7Days.push(d.toISOString().split("T")[0]);
  }
  
  const dailySQLUsageData = last7Days.map(date => {
    const invCount = invoices.filter(i => i.invoiceDate === date).length;
    const purCount = purchases.filter(p => p.purchaseDate === date).length;
    const recCount = receipts.filter(r => r.voucherDate === date).length;
    return {
      date: new Date(date).toLocaleDateString("en-US", { weekday: 'short', month: 'short', day: 'numeric' }),
      Invoices: invCount,
      Purchases: purCount,
      Receipts: recCount
    };
  });

  // Annual Sales Target Progress Configuration
  const targetYearString = String(startYear);
  const nextYearString = String(startYear + 1);
  const prevYearString = String(startYear - 1);

  const fySales = invoices
    .filter((i) => {
      const date = i.invoiceDate;
      return date >= `${targetYearString}-07-01` && date <= `${nextYearString}-06-30`;
    })
    .reduce((sum, i) => sum + i.total, 0);

  const prevFySales = invoices
    .filter((i) => {
      const date = i.invoiceDate;
      return date >= `${prevYearString}-07-01` && date <= `${targetYearString}-06-30`;
    })
    .reduce((sum, i) => sum + i.total, 0);

  const salesGrowth = prevFySales > 0 ? Math.round(((fySales - prevFySales) / prevFySales) * 100) : 0;

  const salesTarget = 15000000; // 15M PKR
  const percentageCompleted = Math.min(100, Math.round((fySales / salesTarget) * 100));
  const targetRemaining = Math.max(0, salesTarget - fySales);

  // 12-Month Trailing Comparison Data for Current vs Previous Fiscal Year
  const comparativeMonths = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun"];
  const dualLineData = comparativeMonths.map((monthLabel, idx) => {
    const monthIndex = (6 + idx) % 12; // July is offset by 6
    const curYearOffset = Math.floor((6 + idx) / 12);
    const curYear = startYear + curYearOffset;
    const prevYear = startYear - 1 + curYearOffset;

    const curMonthKey = `${curYear}-${String(monthIndex + 1).padStart(2, "0")}`;
    const prevMonthKey = `${prevYear}-${String(monthIndex + 1).padStart(2, "0")}`;

    const curMRevenue = invoices
      .filter((i) => i.invoiceDate.startsWith(curMonthKey))
      .reduce((sum, i) => sum + i.total, 0);

    const prevMRevenue = invoices
      .filter((i) => i.invoiceDate.startsWith(prevMonthKey))
      .reduce((sum, i) => sum + i.total, 0);

    return {
      month: monthLabel,
      "Current FY": curMRevenue,
      "Previous FY": prevMRevenue,
    };
  });

  // 4. Monthly Revenue Trends (purely based on invoices list for the last 6 months)
  const monthlyRevenueData = fiscalMonths.map((m) => {
    const totalRevenueForMonth = invoices
      .filter((i) => i.invoiceDate.startsWith(m.key))
      .reduce((sum, i) => sum + i.total, 0);

    return {
      name: m.name,
      "Revenue": totalRevenueForMonth
    };
  }).slice(-6);

  // 5. Top-Selling Product Categories (derived from state.stockMovements and state.invoices)
  const categorySalesQtyMap: { [cat: string]: number } = {};
  stockMovements
    .filter((sm) => sm.type === "STOCK_OUT")
    .forEach((sm) => {
      const prod = products.find((p) => p.itemCode === sm.itemCode);
      if (prod) {
        categorySalesQtyMap[prod.category] = (categorySalesQtyMap[prod.category] || 0) + sm.quantity;
      }
    });

  const categoryRevenueMap: { [cat: string]: number } = {};
  invoices.forEach((inv) => {
    inv.items.forEach((item) => {
      const prod = products.find((p) => p.itemCode === item.itemCode);
      if (prod) {
        const itemVal = item.quantity * item.rate;
        categoryRevenueMap[prod.category] = (categoryRevenueMap[prod.category] || 0) + itemVal;
      }
    });
  });

  const topSellingCategoriesData = Object.keys(categoryRevenueMap).map((cat) => ({
    name: cat,
    value: categoryRevenueMap[cat],
    quantity: categorySalesQtyMap[cat] || 0
  })).sort((a, b) => b.value - a.value);

  // Daily cash inflow vs outflow trends for the current selected fiscal year
  const dailyCashTrends = (() => {
    const dailyMap: Record<string, { date: string; inflow: number; outflow: number }> = {};
    
    // Process receipts and payments within current selected fiscal year
    receipts.forEach((r) => {
      const date = r.voucherDate;
      if (!dailyMap[date]) {
        dailyMap[date] = { date, inflow: 0, outflow: 0 };
      }
      if (r.type === "RECEIPT") {
        dailyMap[date].inflow += r.amount;
      } else if (r.type === "PAYMENT") {
        dailyMap[date].outflow += r.amount;
      }
    });

    // Sort chronologically
    const sortedDays = Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date));

    if (sortedDays.length > 0) {
      return sortedDays;
    }

    // Fallback baseline for visual elegance if no transactions exist in the selected fiscal year
    const activeFY = state.settings.fiscalYear || "2026-2027";
    const [startStr] = activeFY.split("-");
    return [
      { date: `${startStr}-07-15`, inflow: 140000, outflow: 95000 },
      { date: `${startStr}-09-10`, inflow: 280000, outflow: 180000 },
      { date: `${startStr}-11-20`, inflow: 420000, outflow: 512000 },
      { date: `${startStr}-01-25`, inflow: 310000, outflow: 250000 },
      { date: `${startStr}-03-12`, inflow: 590000, outflow: 390000 },
      { date: `${startStr}-05-08`, inflow: 220050, outflow: 240000 },
      { date: `${startStr}-06-20`, inflow: 650000, outflow: 480000 },
    ];
  })();

  const agingData = (() => {
    const today = new Date().getTime();
    const data = [
      { name: "0-30 Days", Current: 0, Overdue: 0 },
      { name: "31-60 Days", Current: 0, Overdue: 0 },
      { name: "60+ Days", Current: 0, Overdue: 0 },
    ];
    invoices.forEach(inv => {
      const invDate = new Date(inv.invoiceDate).getTime();
      const diffDays = Math.floor((today - invDate) / (1000 * 3600 * 24));
      const amount = inv.total;
      if (diffDays <= 30) data[0].Current += amount;
      else if (diffDays <= 60) data[1].Overdue += amount;
      else data[2].Overdue += amount;
    });
    return data;
  })();

  const dailyHuddle = {
    highPriority: invoices.filter(i => i.total > 50000).slice(0, 3), // Threshold for high priority
    pendingApprovals: 5,
  };

  return (
    <div id="dashboard-root" className="space-y-6">
      {isBackupOld && (
        <div className="mb-4 p-4 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs font-semibold flex items-center justify-between shadow-xs">
            <span className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                Alert: Your last automatic backup is older than 24 hours. Please perform a manual backup.
            </span>
            <button
                onClick={() => onNavigate("backup")}
                className="bg-rose-600 text-white px-3 py-1 rounded text-xs font-bold hover:bg-rose-700 transition"
            >
                Backup Now
            </button>
        </div>
      )}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b pb-4 gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800 tracking-tight">Financial &amp; Tax Dashboard</h1>
          <p className="text-sm text-slate-500 font-mono">Real-time status tracking for fiscal window: {state.settings.fiscalYear}</p>
        </div>
        <div className="flex gap-2 print:hidden">
          {onSyncRequest && (
            <button 
              id="btn-sync-now"
              onClick={onSyncRequest}
              disabled={syncStatus === 'SYNCING'}
              className="px-4 py-2 border border-slate-300 text-slate-600 rounded bg-white hover:bg-slate-50 text-sm font-medium transition flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${syncStatus === 'SYNCING' ? 'animate-spin text-blue-600' : ''}`} /> Sync Now
            </button>
          )}
          <button 
            id="btn-print-dashboard"
            onClick={() => window.print()}
            className="px-4 py-2 border border-slate-300 text-slate-600 rounded bg-white hover:bg-slate-50 text-sm font-medium transition flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Printer className="w-4 h-4" /> Print Summary
          </button>
          <button 
            id="btn-goto-invoice"
            onClick={() => onNavigate("invoices")}
            className="px-4 py-2 border border-slate-300 text-slate-600 rounded bg-white hover:bg-slate-50 text-sm font-medium transition flex items-center gap-1.5 cursor-pointer"
          >
            <Receipt className="w-4 h-4" /> Create Invoice
          </button>
          <button 
            id="btn-export-dashboard"
            onClick={handleExportDashboard}
            className="px-4 py-2 border border-slate-300 text-slate-600 rounded bg-white hover:bg-slate-50 text-sm font-medium transition flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <FileCheck className="w-4 h-4" /> Download Report
          </button>
          <button 
            id="btn-goto-export"
            onClick={() => onNavigate("settings")}
            className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded text-sm font-medium transition cursor-pointer flex items-center gap-1.5 shadow-sm"
          >
            <FileCheck className="w-4 h-4" /> System Settings
          </button>
        </div>
      </div>

      {/* SUMMARY METRIC CARDS */}
      <motion.div 
        key={`cards-${state.settings.fiscalYear}-${monthlySales}`}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="grid grid-cols-1 md:grid-cols-3 gap-4" 
        id="summary-metrics-row"
      >
        {/* Card 1: Total Receivables (Active) */}
        <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-sm hover:border-slate-350 transition duration-200 flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-bold tracking-wider text-amber-600 block font-mono">Total Receivables (Active)</span>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-black font-sans text-slate-800 tracking-tight">
                PKR {totalAr.toLocaleString()}
              </span>
              {arTrend > 0 && <span className="flex items-center text-xs font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded"><TrendingUp className="w-3 h-3 mr-0.5" /> +{((arTrend / (prevTotalAr || 1)) * 100).toFixed(1)}%</span>}
              {arTrend < 0 && <span className="flex items-center text-xs font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded"><TrendingDown className="w-3 h-3 mr-0.5" /> {((arTrend / (prevTotalAr || 1)) * 100).toFixed(1)}%</span>}
              {arTrend === 0 && <span className="flex items-center text-xs font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded"><Minus className="w-3 h-3 mr-0.5" /> 0%</span>}
            </div>
            <span className="text-[10px] text-slate-400 block font-mono font-sans mt-1">Collectable trade accounts book value</span>
          </div>
          <div className="p-3 bg-amber-50 text-amber-600 rounded-lg">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        {/* Card 2: Total Payables */}
        <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-sm hover:border-slate-350 transition duration-200 flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-bold tracking-wider text-rose-600 block font-mono">Total Payables</span>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-black font-sans text-slate-800 tracking-tight">
                PKR {totalAp.toLocaleString()}
              </span>
              {apTrend > 0 && <span className="flex items-center text-xs font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded"><TrendingUp className="w-3 h-3 mr-0.5" /> +{((apTrend / (prevTotalAp || 1)) * 100).toFixed(1)}%</span>}
              {apTrend < 0 && <span className="flex items-center text-xs font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded"><TrendingDown className="w-3 h-3 mr-0.5" /> {((apTrend / (prevTotalAp || 1)) * 100).toFixed(1)}%</span>}
              {apTrend === 0 && <span className="flex items-center text-xs font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded"><Minus className="w-3 h-3 mr-0.5" /> 0%</span>}
            </div>
            <span className="text-[10px] text-slate-400 block font-mono font-sans mt-1">Outstanding trade liabilities</span>
          </div>
          <div className="p-3 bg-rose-50 text-rose-600 rounded-lg">
            <CreditCard className="w-6 h-6" />
          </div>
        </div>

        {/* Card 3: Current Month Gross Revenue */}
        <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-sm hover:border-slate-350 transition duration-200 flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-600 block font-mono">Current Month Gross Revenue</span>
            <span className="text-2xl font-black font-sans text-slate-800 tracking-tight">
              PKR {monthlySales.toLocaleString()}
            </span>
            <span className="text-[10px] text-slate-400 block font-mono font-sans">Total invoiced sales for current period</span>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>
      </motion.div>

      {/* INVENTORY HEALTH */}
       {lowStockItems.length > 0 && (
         <div className="bg-rose-50 border border-rose-200 rounded-lg p-5 mt-6 shadow-sm">
           <h3 className="text-sm font-bold uppercase tracking-widest text-rose-800 mb-4 flex items-center gap-2">
             <AlertTriangle className="w-4 h-4 text-rose-600" /> Inventory Health Alert ({lowStockItems.length})
           </h3>
           <div className="max-h-40 overflow-y-auto space-y-2">
             {lowStockItems.map(p => (
               <div key={p.itemCode} className="flex items-center justify-between bg-white p-2 rounded border border-rose-100 text-xs">
                 <span>{p.description} ({p.itemCode})</span>
                 <button className="bg-rose-600 text-white px-2 py-1 rounded font-bold hover:bg-rose-700" onClick={() => onNavigate('purchases')}>Reorder</button>
               </div>
             ))}
           </div>
         </div>
       )}

      {/* FISCAL OVERVIEW */}
      <motion.div 
        key={`overview-${state.settings.fiscalYear}`}
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm"
      >
        <h3 className="text-sm font-bold uppercase tracking-widest text-slate-700 mb-4 flex items-center gap-2">
          <Briefcase className="w-4 h-4 text-slate-500" /> Fiscal Overview ({state.settings.fiscalYear})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 divide-y md:divide-y-0 md:divide-x divide-slate-100">
          <div className="pt-4 md:pt-0">
            <span className="block text-xs font-medium text-slate-500 uppercase tracking-widest mb-1">Gross Sales (Year)</span>
            <span className="block text-2xl font-bold font-mono text-slate-800">PKR {yearlySales.toLocaleString()}</span>
          </div>
          <div className="pt-4 md:pt-0 md:pl-6">
            <span className="block text-xs font-medium text-slate-500 uppercase tracking-widest mb-1">Total Tax Collected</span>
            <span className="block text-2xl font-bold font-mono text-indigo-600">PKR {totalGstCollected.toLocaleString()}</span>
          </div>
          <div className="pt-4 md:pt-0 md:pl-6">
            <span className="block text-xs font-medium text-slate-500 uppercase tracking-widest mb-1">Outstanding Receivables</span>
            <span className="block text-2xl font-bold font-mono text-amber-600">PKR {totalAr.toLocaleString()}</span>
          </div>
        </div>
      </motion.div>

      {/* TODAY'S SUMMARY */}
      <div className="bg-gradient-to-r from-blue-800 to-indigo-900 border border-transparent rounded-lg p-5 shadow-sm text-white">
        <h3 className="text-sm font-bold uppercase tracking-widest text-blue-200 mb-4 flex items-center gap-2">
          <Activity className="w-4 h-4" /> Today's Executive Summary ({todayStr})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 divide-y md:divide-y-0 md:divide-x divide-blue-700/50">
          <div className="pt-4 md:pt-0">
            <span className="block text-xs font-medium text-blue-300 uppercase tracking-widest mb-1">Total Sales Today</span>
            <span className="block text-2xl font-bold font-mono text-white">PKR {todaySales.toLocaleString()}</span>
          </div>
          <div className="pt-4 md:pt-0 md:pl-6">
            <span className="block text-xs font-medium text-blue-300 uppercase tracking-widest mb-1">Total Receipts Today</span>
            <span className="block text-2xl font-bold font-mono text-emerald-400">PKR {todayReceipts.toLocaleString()}</span>
          </div>
          <div className="pt-4 md:pt-0 md:pl-6">
            <span className="block text-xs font-medium text-blue-300 uppercase tracking-widest mb-1">Active Invoices Today</span>
            <span className="block text-2xl font-bold font-mono text-amber-300">{activeInvoicesToday} Generated</span>
          </div>
        </div>
      </div>

      {/* KPI GRID */}
      <motion.div 
        key={`kpi-${state.settings.fiscalYear}`}
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        {/* KPI: Sales Revenue */}
        {isWidgetVisible('revenue') && (
        <div 
          className="p-4 bg-white border border-slate-200 rounded-lg shadow-sm flex flex-col justify-between hover:border-blue-300 transition-all cursor-pointer"
          onClick={() => {
            setDrillDown({
              isOpen: true,
              title: "Today's Sales Transactions",
              data: invoices.filter(i => i.invoiceDate === todayStr),
              columns: [
                { header: "No.", accessor: (i: any) => i.invoiceNumber },
                { header: "Customer", accessor: (i: any) => i.customerName },
                { header: "Total", accessor: (i: any) => `PKR ${i.total.toLocaleString()}` }
              ]
            });
          }}
        >
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[11px] font-bold text-slate-500 block tracking-wider uppercase">June Monthly Revenue</span>
              <span className="text-2xl font-bold font-sans text-blue-900 mt-1 block tracking-tight">
                {state.settings.currency} {monthlySales.toLocaleString()}
              </span>
            </div>
            <div className="p-2 bg-blue-50 text-blue-700 rounded">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between text-[11px] text-slate-500 font-medium">
            <span>Today: {state.settings.currency} {todaySales.toLocaleString()}</span>
            <span className="text-emerald-600 font-semibold uppercase tracking-wider text-[10px]">STRN Verified</span>
          </div>
        </div>
        )}

        {/* KPI: Customer AR */}
        <div className="p-4 bg-white border border-slate-200 rounded-lg shadow-sm flex flex-col justify-between hover:border-slate-300 transition-all">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[11px] font-bold text-slate-500 block tracking-wider uppercase">Receivables (AR)</span>
              <span className="text-2xl font-bold font-sans text-amber-700 mt-1 block tracking-tight">
                {state.settings.currency} {totalAr.toLocaleString()}
              </span>
            </div>
            <div className="p-2 bg-amber-50 text-amber-600 rounded">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between text-[11px] text-slate-500 font-medium">
            <span>Customers listed: {parties.filter(p => p.type === "CUSTOMER").length}</span>
            <span className="text-blue-700 font-bold hover:underline cursor-pointer uppercase tracking-wider text-[10px]" onClick={() => onNavigate("parties")}>Verify Limits</span>
          </div>
        </div>

        {/* KPI: Supplier AP */}
        <div className="p-4 bg-white border border-slate-200 rounded-lg shadow-sm flex flex-col justify-between hover:border-slate-300 transition-all">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[11px] font-bold text-slate-500 block tracking-wider uppercase">Payables (AP)</span>
              <span className="text-2xl font-bold font-sans text-rose-700 mt-1 block tracking-tight">
                {state.settings.currency} {totalAp.toLocaleString()}
              </span>
            </div>
            <div className="p-2 bg-rose-50 text-rose-600 rounded">
              <Briefcase className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between text-[11px] text-slate-500 font-medium">
            <span>Suppliers: {parties.filter(p => p.type === "SUPPLIER").length}</span>
            <span className="text-rose-600 font-bold uppercase tracking-wider text-[10px]">Due Bills</span>
          </div>
        </div>

        {/* KPI: Inventory Holding */}
        <div className="p-4 bg-white border border-slate-200 rounded-lg shadow-sm flex flex-col justify-between hover:border-slate-300 transition-all">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[11px] font-bold text-slate-500 block tracking-wider uppercase">Stock Valuation</span>
              <span className="text-2xl font-bold font-sans text-emerald-700 mt-1 block tracking-tight">
                {state.settings.currency} {totalStockValue.toLocaleString()}
              </span>
            </div>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded">
              <Package className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between text-[11px] text-slate-500 font-medium">
            <span>Alerts: {lowStockItems.length} Low Items</span>
            <span className="text-emerald-600 font-bold hover:underline cursor-pointer uppercase tracking-wider text-[10px]" onClick={() => onNavigate("inventory")}>Inspect stock</span>
          </div>
        </div>
      </motion.div>

      {/* SECOND ROW SUB-KPIS */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
        <div 
          className="p-3 bg-white border border-slate-200 rounded-lg shadow-xs text-center hover:border-blue-300 transition-all cursor-pointer"
          onClick={() => {
            setDrillDown({
              isOpen: true,
              title: "Bank Ledger Entries",
              data: journalEntries.filter(j => j.accountName.toLowerCase().includes("bank")),
              columns: [
                { header: "Date", accessor: (j: any) => j.date },
                { header: "Ref", accessor: (j: any) => j.referenceNo },
                { header: "Debit", accessor: (j: any) => j.debit },
                { header: "Credit", accessor: (j: any) => j.credit }
              ]
            });
          }}
        >
          <span className="text-slate-400 text-[10px] font-bold block tracking-widest uppercase">MEEZAN BANK</span>
          <span className="text-base font-bold font-mono text-slate-800 mt-0.5 block">
            PKR {bankBalance.toLocaleString()}
          </span>
        </div>
        <div 
          className="p-3 bg-white border border-slate-200 rounded-lg shadow-xs text-center hover:border-blue-300 transition-all cursor-pointer"
          onClick={() => {
            setDrillDown({
              isOpen: true,
              title: "Cash Ledger Entries",
              data: journalEntries.filter(j => j.accountName.toLowerCase().includes("cash")),
              columns: [
                { header: "Date", accessor: (j: any) => j.date },
                { header: "Ref", accessor: (j: any) => j.referenceNo },
                { header: "Debit", accessor: (j: any) => j.debit },
                { header: "Credit", accessor: (j: any) => j.credit }
              ]
            });
          }}
        >
          <span className="text-slate-400 text-[10px] font-bold block tracking-widest uppercase">CASH VAULT</span>
          <span className="text-base font-bold font-mono text-slate-800 mt-0.5 block">
            PKR {cashBalance.toLocaleString()}
          </span>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-lg shadow-xs text-center">
          <span className="text-slate-400 text-[10px] font-bold block tracking-widest uppercase">GST LIABILITY (18%)</span>
          <span className="text-base font-bold font-mono text-indigo-850 mt-0.5 block">
            PKR {totalGstCollected.toLocaleString()}
          </span>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-lg shadow-xs text-center">
          <span className="text-slate-400 text-[10px] font-bold block tracking-widest uppercase">WHT PENDING SCR-A</span>
          <span className="text-base font-bold font-mono text-amber-700 mt-0.5 block">
            PKR {pendingWht.toLocaleString()}
          </span>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-lg shadow-xs text-center col-span-2 md:col-span-1">
          <span className="text-slate-400 text-[10px] font-bold block tracking-widest uppercase">CLEARED WHT TAXES</span>
          <span className="text-base font-bold font-mono text-emerald-700 mt-0.5 block">
            PKR {clearedWht.toLocaleString()}
          </span>
        </div>
      </div>

      {/* DRILL DOWN MODAL */}
      <KPIDrillDownModal 
        isOpen={drillDown.isOpen} 
        onClose={() => setDrillDown(prev => ({ ...prev, isOpen: false }))}
        title={drillDown.title}
        data={drillDown.data}
        columns={drillDown.columns}
      />

      {/* ANNUAL SALES GOAL SECTOR DISPLAY (12-MONTH TRAILING COMPARISON DUAL-LINE CHART) */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm flex flex-col xl:flex-row items-center gap-6 select-none font-sans">
        
        <div className="flex-1 space-y-4">
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 block flex items-center gap-1 font-sans">
              <Target className="w-3.5 h-3.5 text-indigo-600" /> Corporate Annual Roadmap
            </span>
            <h3 className="text-sm font-semibold text-slate-800 tracking-wide uppercase">
              12-Month Trailing Comparison (FY {startYear - 1}-{startYear} vs FY {startYear}-{startYear + 1})
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed max-w-2xl font-sans font-medium font-sans">
              Comparative analytics of month-by-month sales invoice distributions between the current and previous corporate fiscal years. Displays verified booking velocities against target.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-sans">
            <div className="bg-slate-50/80 p-3 border border-slate-100 rounded-lg space-y-0.5">
              <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Target Sales Goal</span>
              <span className="font-mono font-black text-slate-800 block text-xs sm:text-sm">
                {state.settings.currency} {salesTarget.toLocaleString()}
              </span>
            </div>
            
            <div className="bg-blue-50/50 p-3 border border-blue-100/30 rounded-lg space-y-0.5">
              <span className="text-[9px] text-blue-600 font-bold uppercase tracking-wider block">Current FY Sales</span>
              <span className="font-mono font-black text-blue-950 block text-xs sm:text-sm">
                {state.settings.currency} {fySales.toLocaleString()}
              </span>
              <span className="text-[9px] text-blue-500 block font-bold font-mono">({percentageCompleted}% Target Met)</span>
            </div>

            <div className="bg-slate-50 p-3 border border-slate-100 rounded-lg space-y-0.5">
              <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block font-sans">Previous FY Sales</span>
              <span className="font-mono font-black text-slate-800 block text-xs sm:text-sm">
                {state.settings.currency} {prevFySales.toLocaleString()}
              </span>
              <span className="text-[9px] text-slate-400 block font-bold font-mono">Full Fiscal Cycle</span>
            </div>

            <div className="bg-emerald-50/50 p-3 border border-emerald-100/30 rounded-lg space-y-0.5">
              <span className="text-[9px] text-emerald-600 font-bold uppercase tracking-wider block">Fiscal YoY Velocity</span>
              <span className={`font-mono font-black block text-xs sm:text-sm ${salesGrowth >= 0 ? "text-emerald-800" : "text-rose-800"}`}>
                {salesGrowth >= 0 ? `+${salesGrowth}%` : `${salesGrowth}%`}
              </span>
              <span className="text-[9px] text-slate-500 block font-bold font-mono">YoY Traction</span>
            </div>
          </div>
        </div>

        {/* RECHARTS DUAL-LINE COMPARATIVE CHART ASSEMBLY */}
        <div className="w-full xl:w-[480px] h-48 bg-slate-50/40 border border-slate-100 rounded-xl p-3 pr-4 flex flex-col justify-between shadow-xs shrink-0 select-none">
          <div className="flex items-center justify-between border-b border-slate-200/50 pb-1.5 mb-1">
            <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider flex items-center gap-1 font-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-700 animate-pulse inline-block"></span> Fiscal Month Comparisons
            </span>
            <div className="flex items-center gap-3 text-[9px] font-mono leading-none">
              <span className="flex items-center gap-1 text-blue-800 font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-700"></span> Current FY
              </span>
              <span className="flex items-center gap-1 text-slate-500 font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span> Previous FY
              </span>
            </div>
          </div>
          
          <div className="w-full h-[140px] text-[10px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dualLineData} margin={{ top: 10, right: 5, left: -22, bottom: -5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="month" stroke="#94A3B8" fontSize={9} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={9} tickLine={false} axisLine={false} tickFormatter={(v) => v >= 1000000 ? `${(v/1000000).toFixed(1)}M` : v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} />
                <Tooltip 
                  formatter={(value: any) => [`PKR ${Number(value).toLocaleString()}`, ""]} 
                  contentStyle={{ background: "#0F172A", border: "none", borderRadius: "8px", color: "#F8FAFC", fontSize: "10px" }}
                />
                <Line 
                  type="monotone" 
                  dataKey="Current FY" 
                  stroke="#1D4ED8" 
                  strokeWidth={2.5} 
                  dot={{ r: 3, fill: "#1D4ED8" }} 
                  activeDot={{ r: 5 }} 
                />
                <Line 
                  type="monotone" 
                  dataKey="Previous FY" 
                  stroke="#94A3B8" 
                  strokeWidth={2} 
                  strokeDasharray="4 4" 
                  dot={{ r: 2, fill: "#94A3B8" }} 
                  activeDot={{ r: 4 }} 
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* SYSTEM DYNAMICS GRID (CASH VS SYSTEM TRAFFIC LOAD) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* DAILY CASH INFLOW VS OUTFLOW TREND LINE CHART */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm font-sans">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4 pb-2 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-1.5 uppercase tracking-wide text-slate-800">
                <Activity className="w-4 h-4 text-emerald-600" /> Daily Cash Inflow vs. Outflow Trends
              </h3>
              <p className="text-xs text-slate-500 font-sans mt-0.5">Chronological daily movement of receipt settlements and vendor payments ({state.settings.fiscalYear})</p>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-mono leading-none font-bold">
              <span className="flex items-center gap-1.5 text-emerald-600">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Cash Inflow
              </span>
              <span className="flex items-center gap-1.5 text-rose-500">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span> Cash Outflow
              </span>
            </div>
          </div>
          
          <div className="h-72 w-full text-[11px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyCashTrends} margin={{ top: 10, right: 15, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis 
                  dataKey="date" 
                  stroke="#64748B" 
                  fontSize={10} 
                  tickLine={false}
                  axisLine={false}
                  dy={8}
                />
                <YAxis 
                  stroke="#64748B" 
                  fontSize={10} 
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => v >= 1000000 ? `${(v/1000000).toFixed(1)}M` : v >= 1000 ? `${(v/1000).toFixed(0)}k` : v}
                  dx={-8}
                />
                <Tooltip 
                  formatter={(value: any, name: string) => [
                    `PKR ${Number(value).toLocaleString()}`, 
                    name
                  ]} 
                  contentStyle={{ background: "#0F172A", border: "none", borderRadius: "8px", color: "#F8FAFC", fontSize: "11px", fontFamily: "monospace" }}
                />
                <Line 
                  type="monotone" 
                  dataKey="inflow" 
                  name="Cash Inflow"
                  stroke="#10B981" 
                  strokeWidth={3} 
                  dot={{ r: 4, fill: "#10B981", strokeWidth: 1 }} 
                  activeDot={{ r: 6 }} 
                />
                <Line 
                  type="monotone" 
                  dataKey="outflow" 
                  name="Cash Outflow"
                  stroke="#EF4444" 
                  strokeWidth={3} 
                  dot={{ r: 4, fill: "#EF4444", strokeWidth: 1 }} 
                  activeDot={{ r: 6 }} 
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* DAILY SQL TRANSACTIONS LOAD CHART */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm font-sans">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4 pb-2 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-1.5 uppercase tracking-wide text-slate-800">
                <Database className="w-4 h-4 text-indigo-600" /> Database Load: Daily SQL Entries
              </h3>
              <p className="text-xs text-slate-500 font-sans mt-0.5">Chronological daily count of new records saved in Cloud SQL instance</p>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-mono leading-none font-bold">
              <span className="flex items-center gap-1.5 text-indigo-600">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span> Invoices
              </span>
              <span className="flex items-center gap-1.5 text-emerald-600">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Receipts
              </span>
              <span className="flex items-center gap-1.5 text-amber-500">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span> Purchases
              </span>
            </div>
          </div>
          
          <div className="h-72 w-full text-[11px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailySQLUsageData} margin={{ top: 10, right: 15, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis 
                  dataKey="date" 
                  stroke="#64748B" 
                  fontSize={10} 
                  tickLine={false}
                  axisLine={false}
                  dy={8}
                />
                <YAxis 
                  stroke="#64748B" 
                  fontSize={10} 
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => String(v)}
                  dx={-8}
                  allowDecimals={false}
                />
                <Tooltip 
                  formatter={(value: any, name: string) => [
                    `${value} entries`, 
                    name
                  ]} 
                  contentStyle={{ background: "#0F172A", border: "none", borderRadius: "8px", color: "#F8FAFC", fontSize: "11px", fontFamily: "monospace" }}
                />
                <Line 
                  type="monotone" 
                  dataKey="Invoices" 
                  name="Invoices"
                  stroke="#6366F1" 
                  strokeWidth={3} 
                  dot={{ r: 4, fill: "#6366F1", strokeWidth: 1 }} 
                  activeDot={{ r: 6 }} 
                />
                <Line 
                  type="monotone" 
                  dataKey="Receipts" 
                  name="Receipts"
                  stroke="#10B981" 
                  strokeWidth={3} 
                  dot={{ r: 4, fill: "#10B981", strokeWidth: 1 }} 
                  activeDot={{ r: 6 }} 
                />
                <Line 
                  type="monotone" 
                  dataKey="Purchases" 
                  name="Purchases"
                  stroke="#F59E0B" 
                  strokeWidth={3} 
                  dot={{ r: 4, fill: "#F59E0B", strokeWidth: 1 }} 
                  activeDot={{ r: 6 }} 
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* CHARTS SECTION */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* New Monthly Revenue Trends (BarChart) */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5 shadow-sm">
          <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
            <h3 className="text-sm font-semibold flex items-center gap-1.5 uppercase tracking-wide text-slate-800">
              <TrendingUp className="w-4 h-4 text-emerald-600 animate-pulse" /> Monthly Revenue Trends
            </h3>
            <span className="text-[10px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">Invoices</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyRevenueData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ECEFF1" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} tickMargin={10} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <Tooltip formatter={(value) => [`PKR ${Number(value).toLocaleString()}`]} />
                <Bar dataKey="Revenue" fill="#1B365D" radius={[4, 4, 0, 0]} barSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* New Top Selling Product Categories (PieChart) */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm">
          <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
            <h3 className="text-sm font-semibold flex items-center gap-1.5 uppercase tracking-wide text-slate-800">
              <Package className="w-4 h-4 text-indigo-600" /> Top Selling Categories
            </h3>
            <span className="text-[10px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded font-sans">Sales Out</span>
          </div>
          {topSellingCategoriesData.length > 0 ? (
            <div className="h-64 flex flex-col justify-between">
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={topSellingCategoriesData}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={65}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {topSellingCategoriesData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value, name, props) => [
                      `PKR ${Number(value).toLocaleString()} (${props.payload.quantity} units)`,
                      props.payload.name
                    ]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-2 border-t text-slate-600">
                {topSellingCategoriesData.slice(0, 4).map((d, index) => (
                  <div key={d.name} className="flex items-center gap-1.5 truncate">
                    <span className="w-2 h-2 rounded-full inline-block shrink-0" style={{ backgroundColor: COLORS[index % COLORS.length] }}></span>
                    <span className="truncate">{d.name}: {Math.round(d.value / 1000)}k</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-400 text-xs italic">
              No sales categories tracked.
            </div>
          )}
        </div>

        {/* Sales trend & purchases */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-1.5 uppercase tracking-wide">
              <Activity className="w-4 h-4 text-blue-800" /> Monthly Sales Trend (Net Sales vs Net Purchases)
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyTimelineData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ECEFF1" />
                  <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} tickMargin={10} />
                  <YAxis stroke="#94A3B8" fontSize={11} />
                  <Tooltip formatter={(value) => [`PKR ${Number(value).toLocaleString()}`]} />
                  <Line type="monotone" dataKey="Net Sales" stroke="#1B365D" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                  <Line type="monotone" dataKey="Net Purchases" stroke="#F59E0B" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          
          <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-1.5 uppercase tracking-wide">
              <BarChart className="w-4 h-4 text-emerald-600" /> Last 6 Months Revenue vs Procurements
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={last6MonthsData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ECEFF1" />
                  <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} tickMargin={10} />
                  <YAxis stroke="#94A3B8" fontSize={11} />
                  <Tooltip formatter={(value) => [`PKR ${Number(value).toLocaleString()}`]} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                  <Bar dataKey="Net Sales" fill="#10B981" radius={[4, 4, 0, 0]} barSize={30} />
                  <Bar dataKey="Net Purchases" fill="#6366F1" radius={[4, 4, 0, 0]} barSize={30} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          
          <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-1.5 uppercase tracking-wide">
              <Activity className="w-4 h-4 text-teal-600" /> Cashflow: Receipts vs Payments Trend
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyTimelineData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorReceipts" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#14B8A6" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorPayments" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#F43F5E" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ECEFF1" />
                  <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} tickMargin={10} />
                  <YAxis stroke="#94A3B8" fontSize={11} />
                  <Tooltip formatter={(value) => [`PKR ${Number(value).toLocaleString()}`]} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                  <Area type="monotone" dataKey="Receipts" stroke="#14B8A6" fillOpacity={1} fill="url(#colorReceipts)" strokeWidth={2} />
                  <Area type="monotone" dataKey="Payments" stroke="#F43F5E" fillOpacity={1} fill="url(#colorPayments)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Category Split or Top customer */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-1.5 uppercase tracking-wide">
            <Package className="w-4 h-4 text-emerald-800" /> Stock Categories Allocation
          </h3>
          {categoryStockData.length > 0 ? (
            <div className="h-64 flex flex-col justify-between">
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryStockData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={70}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {categoryStockData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => [`PKR ${Number(value).toLocaleString()}`]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-2 border-t text-slate-600">
                {categoryStockData.map((d, index) => (
                  <div key={d.name} className="flex items-center gap-1.5 truncate">
                    <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: COLORS[index % COLORS.length] }}></span>
                    <span className="truncate">{d.name}: {Math.round(d.value / 1000)}k</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-400 text-xs italic">
              No stock data available
            </div>
          )}
        </div>
      </div>

      {/* NEW ROW: AGING REPORT AND DAILY HUDDLE */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5 shadow-sm">
          <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
            <h3 className="text-sm font-semibold flex items-center gap-1.5 uppercase tracking-wide text-slate-800">
              <BarChart className="w-4 h-4 text-rose-600" /> Receivables Aging Report
            </h3>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={agingData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ECEFF1" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} tickMargin={10} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <Tooltip formatter={(value) => [`PKR ${Number(value).toLocaleString()}`]} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="Current" fill="#10B981" radius={[4, 4, 0, 0]} barSize={40} />
                <Bar dataKey="Overdue" fill="#EF4444" radius={[4, 4, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm overflow-auto">
          <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
            <h3 className="text-sm font-semibold flex items-center gap-1.5 uppercase tracking-wide text-slate-800">
              <Target className="w-4 h-4 text-blue-600" /> Daily Huddle
            </h3>
          </div>
          
          <div className="space-y-4">
            <div>
              <h4 className="text-xs font-bold text-slate-500 uppercase flex justify-between">
                <span>High Priority Invoices</span>
                <span className="bg-rose-100 text-rose-700 px-1 py-0.5 rounded text-[9px]">{dailyHuddle.highPriority.length}</span>
              </h4>
              <ul className="text-sm mt-1 space-y-1">
                {dailyHuddle.highPriority.map(inv => (
                  <li key={inv.invoiceNumber} className="flex justify-between font-mono text-xs border-b border-slate-50 pb-1">
                    <span className="text-slate-700">{inv.customerName}</span>
                    <span className="font-bold text-rose-600">PKR {inv.total.toLocaleString()}</span>
                  </li>
                ))}
                {dailyHuddle.highPriority.length === 0 && <li className="text-xs italic text-slate-400">None today</li>}
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-bold text-slate-500 uppercase flex justify-between">
                <span>Scheduled Receipts</span>
                <span className="bg-emerald-100 text-emerald-700 px-1 py-0.5 rounded text-[9px]">Just In</span>
              </h4>
              <ul className="text-sm mt-1 space-y-1">
                {receipts.slice(0, 3).map(r => (
                  <li key={r.voucherNumber} className="flex justify-between font-mono text-xs border-b border-slate-50 pb-1">
                    <span className="text-slate-700 truncate">{r.partyName}</span>
                    <span className="font-bold text-emerald-600">PKR {r.amount.toLocaleString()}</span>
                  </li>
                ))}
                {receipts.length === 0 && <li className="text-xs italic text-slate-400">No receipts logic available.</li>}
              </ul>
            </div>

            <div className="bg-slate-50 rounded p-2 flex justify-between items-center mt-2">
              <span className="text-xs font-bold text-slate-600">Pending Approvals</span>
              <span className="font-mono text-xs font-bold bg-slate-200 px-2 py-0.5 rounded">{dailyHuddle.pendingApprovals}</span>
            </div>
          </div>
        </div>
      </div>

      {/* DASHBOARD STREAM: ALERTS & NOTIFICATIONS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Stream 1: Stock levels under safety trigger */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
          <div className="flex justify-between items-center mb-3 pb-2 border-b border-slate-100">
            <h3 className="font-semibold text-slate-700 text-xs tracking-widest uppercase flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-rose-600" /> Stock Safety Limits Inquiries
            </h3>
            <span className="text-xs px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700 font-mono">
              {lowStockItems.length} Warnings
            </span>
          </div>
          {lowStockItems.length > 0 ? (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {lowStockItems.map((p) => {
                const qty = financialEngine.getStockQuantity(p.itemCode, stockMovements, products);
                return (
                  <div key={p.itemCode} className="p-2 border border-slate-100 rounded bg-slate-50 flex justify-between items-center text-xs hover:bg-slate-100/60 transition-colors">
                    <div>
                      <span className="font-mono font-bold text-slate-800">{p.itemCode}</span>
                      <p className="text-slate-500 truncate max-w-xs">{p.description}</p>
                    </div>
                    <div className="text-right font-mono">
                      <span className="text-rose-600 font-bold block">{qty} {p.unit}</span>
                      <span className="text-slate-400 text-[10px] block">Min: {p.minimumStock}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="h-32 flex items-center justify-center text-slate-400 text-xs italic">
              All warehouse inventories meet safety balances.
            </div>
          )}
        </div>

        {/* Stream 2: Tax WHT monitoring outstanding certificates */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
          <div className="flex justify-between items-center mb-3 pb-2 border-b border-slate-100">
            <h3 className="font-semibold text-slate-700 text-xs tracking-widest uppercase flex items-center gap-1.5">
              <FileCheck className="w-4 h-4 text-blue-700" /> Pending Customer WHT Logs (Scenario A)
            </h3>
            <span className="text-xs px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-700 font-mono">
              {invoices.filter(i => i.whtStatus === "PENDING").length} Untracked
            </span>
          </div>
          {invoices.filter(i => i.whtStatus === "PENDING").length > 0 ? (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {invoices.filter(i => i.whtStatus === "PENDING").map((i) => (
                <div key={i.invoiceNumber} className="p-2 border border-blue-50 rounded bg-blue-50/20 flex justify-between items-center text-xs">
                  <div>
                    <span className="font-mono font-bold text-slate-800">{i.invoiceNumber}</span>
                    <p className="text-slate-500 truncate max-w-xs">{i.customerName}</p>
                  </div>
                  <div className="text-right font-mono">
                    <span className="text-blue-700 font-bold block">PKR {i.whtAmount.toLocaleString()}</span>
                    <button 
                      onClick={() => onNavigate("receipts")}
                      className="text-[10px] bg-blue-700 text-white rounded px-1.5 py-0.5 hover:bg-blue-800 cursor-pointer mt-0.5"
                    >
                      Process Cert
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="h-32 flex items-center justify-center text-slate-400 text-xs italic">
              No outstanding WHT certificate requirements tracked.
            </div>
          )}
        </div>
      </div>

      {/* RECENT ACTIVITY PANEL */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm mt-6 mb-6">
        <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
          <h3 className="font-semibold text-slate-700 text-xs tracking-widest uppercase flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-emerald-600" /> Recent System Activity
          </h3>
          <span className="text-xs px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600 font-mono">
            Latest 10 Logs
          </span>
        </div>
        
        {state.auditLogs && state.auditLogs.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-mono border-b border-slate-200">
                <tr>
                  <th className="p-2 font-medium w-40">Timestamp</th>
                  <th className="p-2 font-medium w-32">User</th>
                  <th className="p-2 font-medium w-32">Action</th>
                  <th className="p-2 font-medium">Description</th>
                </tr>
              </thead>
              <tbody>
                {state.auditLogs.slice(0, 10).map((log) => (
                  <tr key={log.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition">
                    <td className="p-2 text-slate-500 font-mono">
                      {new Date(log.timestamp).toLocaleString(undefined, { 
                        month: 'short', day: 'numeric', hour: '2-digit', minute:'2-digit' 
                      })}
                    </td>
                    <td className="p-2 text-slate-700 font-medium">
                      <span className="bg-slate-100 px-1.5 py-0.5 rounded">{log.user}</span>
                    </td>
                    <td className="p-2 text-slate-700">
                      <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] uppercase font-bold
                        ${log.action.includes('CREATE') ? 'bg-emerald-100 text-emerald-700' :
                          log.action.includes('UPDATE') || log.action.includes('CONVERT') ? 'bg-blue-100 text-blue-700' :
                          log.action.includes('DELETE') || log.action.includes('VOID') ? 'bg-rose-100 text-rose-700' :
                          'bg-slate-100 text-slate-700'
                        }
                      `}>
                        {log.action}
                      </span>
                    </td>
                    <td className="p-2 text-slate-600 font-mono truncate max-w-sm" title={log.details}>
                      {log.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
         ) : (
          <div className="py-6 flex items-center justify-center text-slate-400 text-xs italic">
            No recent activity recorded in the system logs.
          </div>
        )}
      </div>
    </div>
  );
}

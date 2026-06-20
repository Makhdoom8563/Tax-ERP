/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from "react";
import { 
  FileText, 
  Search, 
  Printer, 
  Briefcase, 
  TrendingUp, 
  Calendar, 
  ShieldCheck, 
  BookOpen, 
  BarChart4, 
  FileSpreadsheet, 
  Download, 
  AlertTriangle,
  PlusCircle,
  X,
  Users
} from "lucide-react";
import { ERPDataState, exportToExcel, exportERPToSpreadsheet } from "../utils/excelExporter";
import { financialEngine } from "../utils/accountingRules";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer } from 'recharts';
import { PrintPreviewModal } from "./PrintPreviewModal";
import { DocumentHeader } from "./DocumentHeader";
import { suggestTransactionLabel, TransactionLabel } from "../utils/categorizer";

interface ReportsModuleProps {
  state: ERPDataState;
  onAddAuditLog: (action: string, s: string) => void;
  onUpdateState?: (newState: ERPDataState) => void;
  currentUsername?: string;
}

type ReportType = 
  | "SALES_REGISTER" 
  | "PURCHASE_REGISTER" 
  | "PARTY_LEDGER" 
  | "GST_REGISTER" 
  | "WHT_REGISTER" 
  | "CASH_BANK" 
  | "INVENTORY_VALUATION" 
  | "OUTST_AR_AP" 
  | "TRIAL_BALANCE" 
  | "PROFIT_LOSS" 
  | "PROFIT_LOSS_JOURNAL"
  | "BALANCE_SHEET" 
  | "PRODUCT_PROFITABILITY"
  | "AGING_REPORT"
  | "FBR_TAX_SUMMARY"
  | "FY_SUMMARY"
  | "CUSTOMER_LEDGER";

export default function ReportsModule({ state, onAddAuditLog, onUpdateState, currentUsername }: ReportsModuleProps) {
  const { invoices, purchases, receipts, stockMovements, products, parties, journalEntries, settings } = state;
  const ledgerLogs = journalEntries;

  const generateAP_AR_Trend = () => {
    const now = new Date();
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        label: d.toLocaleString('default', { month: 'short' }) + ' ' + d.getFullYear(),
        year: d.getFullYear(),
        month: d.getMonth()
      });
    }

    return months.map(m => {
      const endsOfMonth = new Date(m.year, m.month + 1, 0, 23, 59, 59);
      let arBalance = 0;
      let apBalance = 0;

      ledgerLogs.forEach(je => {
        const jeDate = new Date(je.date);
        if (jeDate <= endsOfMonth) {
          if (je.accountType === "AR") {
             arBalance += je.debit - je.credit;
          }
          if (je.accountType === "AP") {
             apBalance += je.credit - je.debit;
          }
        }
      });

      return {
        name: m.label,
        "Receivables (AR)": arBalance,
        "Payables (AP)": apBalance
      };
    });
  };

  const trendData = generateAP_AR_Trend();

  const [activeReport, setActiveReport] = useState<ReportType>("PROFIT_LOSS");

  // Filter states
  const [filterParty, setFilterParty] = useState("");
  const [startDate, setStartDate] = useState("2026-01-01");
  const [endDate, setEndDate] = useState("2026-12-31");
  const [isLedgerPrintOpen, setIsLedgerPrintOpen] = useState(false);

  const ledgerData = useMemo(() => {
    let balance = 0;
    const history: any[] = [];
    invoices.filter(i => i.customerName === filterParty).forEach(i => {
      balance += i.total;
      history.push({ date: i.invoiceDate, ref: i.invoiceNumber, desc: "Invoice", debit: i.total, credit: 0, balance });
    });
    receipts.filter(r => r.partyName === filterParty).forEach(r => {
      balance -= r.amount;
      history.push({ date: r.voucherDate, ref: r.voucherNumber, desc: "Receipt", debit: 0, credit: r.amount, balance });
    });
    return history.sort((a,b) => a.date.localeCompare(b.date));
  }, [invoices, receipts, filterParty]);

  const fbrData = useMemo(() => {
    const fbrInvoices = invoices.filter(inv => inv.invoiceDate >= startDate && inv.invoiceDate <= endDate);
    const fbrPurchases = purchases.filter(pur => pur.purchaseDate >= startDate && pur.purchaseDate <= endDate);
    const totalOutputGst = fbrInvoices.reduce((sum, inv) => sum + inv.gstAmount, 0);
    const totalInputGst = fbrPurchases.reduce((sum, pur) => sum + (pur.gstAmount || 0), 0);
    return { totalOutputGst, totalInputGst, netTaxLiability: totalOutputGst - totalInputGst };
  }, [invoices, purchases, startDate, endDate]);

  // Manual Journal Entry States
  const [showManualJournalModal, setShowManualJournalModal] = useState(false);
  const [manualJeDate, setManualJeDate] = useState(new Date().toISOString().split("T")[0]);
  const [manualJeDebitAccount, setManualJeDebitAccount] = useState("EXPENSE");
  const [manualJeCreditAccount, setManualJeCreditAccount] = useState("CASH");
  const [manualJeAmount, setManualJeAmount] = useState(0);
  const [manualJeDescription, setManualJeDescription] = useState("");

  const handleSaveManualJournal = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualJeAmount <= 0) {
      alert("Amount must be greater than 0");
      return;
    }
    if (manualJeDebitAccount === manualJeCreditAccount) {
      alert("Debit and Credit accounts must be different");
      return;
    }
    
    const drId = `je-dr-${Date.now()}`;
    const crId = `je-cr-${Date.now() + 1}`;
    
    const drEntry = {
      id: drId,
      date: manualJeDate,
      referenceNo: "MANUAL",
      accountName: manualJeDebitAccount + " Account",
      accountType: manualJeDebitAccount,
      debit: manualJeAmount,
      credit: 0,
      description: manualJeDescription || "Manual adjusting entry"
    } as import("../types").JournalEntry;

    const crEntry = {
      id: crId,
      date: manualJeDate,
      referenceNo: "MANUAL",
      accountName: manualJeCreditAccount + " Account",
      accountType: manualJeCreditAccount,
      debit: 0,
      credit: manualJeAmount,
      description: manualJeDescription || "Manual adjusting entry"
    } as import("../types").JournalEntry;

    if (onUpdateState) {
      onUpdateState({
        ...state,
        journalEntries: [...state.journalEntries, drEntry, crEntry]
      });
      onAddAuditLog("Journal Entry Booking", `Manually booked balanced journal entry: DR ${manualJeDebitAccount} / CR ${manualJeCreditAccount} of PKR ${manualJeAmount.toLocaleString()}`);
      
      // Reset
      setManualJeAmount(0);
      setManualJeDescription("");
      setShowManualJournalModal(false);
    }
  };

  const runExcelExport = () => {
    exportERPToSpreadsheet(state);
    onAddAuditLog("Export Database Ledger", "Exported complete ERP database registers to multi-sheet standard Spreadsheet ML format");
  };

  const handlePrint = () => {
    window.confirm('Are you sure you want to print this document?') && window.print();
  };

  return (
    <div id="reports-module-root" className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start font-sans">
      {/* SIDEBAR NAVIGATION LIST SELECT */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1 shadow-sm print:hidden block">
        <span className="text-[10px] font-bold text-slate-400 block tracking-wider uppercase font-mono px-3 py-1">FBR Tax Modules</span>
        <button
          onClick={() => setActiveReport("GST_REGISTER")}
          className={`w-full text-left px-3 py-2 text-xs rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer ${activeReport === 'GST_REGISTER' ? 'bg-blue-700 text-white' : 'hover:bg-slate-200/60 text-slate-705'}`}
        >
          <ShieldCheck className="w-3.5 h-3.5" /> Sales Tax Register (18%)
        </button>
        <button
          onClick={() => setActiveReport("WHT_REGISTER")}
          className={`w-full text-left px-3 py-2 text-xs rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer ${activeReport === 'WHT_REGISTER' ? 'bg-blue-700 text-white' : 'hover:bg-slate-200/60 text-slate-705'}`}
        >
          <Briefcase className="w-3.5 h-3.5" /> WHT Tax Ledger (5.5%)
        </button>

        <span className="text-[10px] font-bold text-slate-400 block tracking-wider uppercase font-mono px-3 py-2">General Ledger</span>
        <button
          onClick={() => setActiveReport("PARTY_LEDGER")}
          className={`w-full text-left px-3 py-2 text-xs rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer ${activeReport === 'PARTY_LEDGER' ? 'bg-blue-700 text-white' : 'hover:bg-slate-200/60 text-slate-705'}`}
        >
          <TrendingUp className="w-3.5 h-3.5" /> Account Running Ledger
        </button>
        <button
          onClick={() => setActiveReport("CASH_BANK")}
          className={`w-full text-left px-3 py-2 text-xs rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer ${activeReport === 'CASH_BANK' ? 'bg-blue-700 text-white' : 'hover:bg-slate-200/60 text-slate-705'}`}
        >
          <BookOpen className="w-3.5 h-3.5" /> Bank &amp; Cash Book
        </button>

        <span className="text-[10px] font-bold text-slate-400 block tracking-wider uppercase font-mono px-3 py-2">Summaries &amp; Audit</span>
        <button
          onClick={() => setActiveReport("TRIAL_BALANCE")}
          className={`w-full text-left px-3 py-2 text-xs rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer ${activeReport === 'TRIAL_BALANCE' ? 'bg-blue-700 text-white' : 'hover:bg-slate-200/60 text-slate-705'}`}
        >
          <BarChart4 className="w-3.5 h-3.5" /> Trial Balance (Double Entry)
        </button>
        <button
          onClick={() => setActiveReport("PROFIT_LOSS")}
          className={`w-full text-left px-3 py-2 text-xs rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer ${activeReport === 'PROFIT_LOSS' ? 'bg-blue-700 text-white' : 'hover:bg-slate-200/60 text-slate-705'}`}
        >
          <TrendingUp className="w-3.5 h-3.5" /> Profit &amp; Loss Statement
        </button>
        <button
          onClick={() => setActiveReport("PROFIT_LOSS_JOURNAL")}
          className={`w-full text-left px-3 py-2 text-xs rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer ${activeReport === 'PROFIT_LOSS_JOURNAL' ? 'bg-blue-700 text-white' : 'hover:bg-slate-200/60 text-slate-705'}`}
        >
          <TrendingUp className="w-3.5 h-3.5" /> Profit &amp; Loss (Journal)
        </button>
        <button
          onClick={() => setActiveReport("BALANCE_SHEET")}
          className={`w-full text-left px-3 py-2 text-xs rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer ${activeReport === 'BALANCE_SHEET' ? 'bg-blue-700 text-white' : 'hover:bg-slate-200/60 text-slate-705'}`}
        >
          <Briefcase className="w-3.5 h-3.5" /> Balance Sheet Audited
        </button>
        <button
          onClick={() => setActiveReport("FBR_TAX_SUMMARY")}
          className={`w-full text-left px-3 py-2 text-xs rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer ${activeReport === 'FBR_TAX_SUMMARY' ? 'bg-blue-700 text-white' : 'hover:bg-slate-200/60 text-slate-705'}`}
        >
          <FileText className="w-3.5 h-3.5" /> FBR Sales Tax Summary
        </button>
        <button
          onClick={() => setActiveReport("FY_SUMMARY")}
          className={`w-full text-left px-3 py-2 text-xs rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer ${activeReport === 'FY_SUMMARY' ? 'bg-blue-700 text-white' : 'hover:bg-slate-200/60 text-slate-705'}`}
        >
          <FileText className="w-3.5 h-3.5" /> Export Fiscal Year Report
        </button>
        <button
          onClick={() => setActiveReport("CUSTOMER_LEDGER")}
          className={`w-full text-left px-3 py-2 text-xs rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer ${activeReport === 'CUSTOMER_LEDGER' ? 'bg-blue-700 text-white' : 'hover:bg-slate-200/60 text-slate-705'}`}
        >
          <Users className="w-3.5 h-3.5" /> Customer Ledger
        </button>

        <span className="text-[10px] font-bold text-slate-400 block tracking-wider uppercase font-mono px-3 py-2">Operational Registers</span>
        <button
          onClick={() => setActiveReport("SALES_REGISTER")}
          className={`w-full text-left px-3 py-2 text-xs rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer ${activeReport === 'SALES_REGISTER' ? 'bg-blue-700 text-white' : 'hover:bg-slate-200/60 text-slate-705'}`}
        >
          <FileText className="w-3.5 h-3.5" /> Sales Tax Register
        </button>
        <button
          onClick={() => setActiveReport("PURCHASE_REGISTER")}
          className={`w-full text-left px-3 py-2 text-xs rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer ${activeReport === 'PURCHASE_REGISTER' ? 'bg-blue-700 text-white' : 'hover:bg-slate-200/60 text-slate-705'}`}
        >
          <FileText className="w-3.5 h-3.5" /> Purchase Register
        </button>
        <button
          onClick={() => setActiveReport("INVENTORY_VALUATION")}
          className={`w-full text-left px-3 py-2 text-xs rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer ${activeReport === 'INVENTORY_VALUATION' ? 'bg-blue-700 text-white' : 'hover:bg-slate-200/60 text-slate-705'}`}
        >
          <FileSpreadsheet className="w-3.5 h-3.5" /> Inventory safety status
        </button>
        <button
          onClick={() => setActiveReport("PRODUCT_PROFITABILITY")}
          className={`w-full text-left px-3 py-2 text-xs rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer ${activeReport === 'PRODUCT_PROFITABILITY' ? 'bg-blue-700 text-white' : 'hover:bg-slate-200/60 text-slate-705'}`}
        >
          <TrendingUp className="w-3.5 h-3.5" /> Product Profitability
        </button>
        <button
          onClick={() => setActiveReport("OUTST_AR_AP")}
          className={`w-full text-left px-3 py-2 text-xs rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer ${activeReport === 'OUTST_AR_AP' ? 'bg-blue-700 text-white' : 'hover:bg-slate-200/60 text-slate-705'}`}
        >
          <AlertTriangle className="w-3.5 h-3.5" /> Outstanding AR/AP Aging
        </button>
        <button
          onClick={() => setActiveReport("AGING_REPORT")}
          className={`w-full text-left px-3 py-2 text-xs rounded-md font-bold transition flex items-center gap-1.5 cursor-pointer ${activeReport === 'AGING_REPORT' ? 'bg-blue-700 text-white' : 'hover:bg-slate-200/60 text-slate-705'}`}
        >
          <Calendar className="w-3.5 h-3.5" /> Customer Aging (30 - 90 Days)
        </button>
      </div>

      {/* DETAILED ACTIVE REPORT WORKSPACE VIEW */}
      <div className="md:col-span-3 bg-white border border-slate-200 rounded-lg overflow-hidden p-6 shadow-sm relative print:p-0">
        
        {/* COMMON CONTROLLER BAR */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b pb-4 gap-4 mb-6 print:hidden">
          <div>
            <span className="text-[10px] font-bold text-blue-700 tracking-wider font-mono block uppercase">Operational Audit Reports</span>
            <h2 className="text-xl font-bold text-slate-800 tracking-tight leading-none pt-1">
              {activeReport.replace(/_/g, " ")}
            </h2>
          </div>
          <div className="flex items-center gap-2 font-sans text-xs select-none">
            <button
              onClick={() => setIsLedgerPrintOpen(true)}
              className="px-3 py-1.5 border border-slate-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold rounded-lg shrink-0 flex items-center gap-1.5 cursor-pointer transition shadow-sm"
              id="btn-printable-ledger-view"
            >
              <Printer className="w-4 h-4 text-emerald-600" /> Printable Ledger View
            </button>
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 border border-slate-200 bg-white hover:bg-slate-50 font-bold rounded-lg shrink-0 flex items-center gap-1.5 cursor-pointer text-slate-600 transition shadow-sm"
            >
              <Printer className="w-4 h-4" /> Print PDF Page
            </button>
            <button
              onClick={runExcelExport}
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg shrink-0 flex items-center gap-1.5 cursor-pointer select-none transition shadow-sm"
            >
              <Download className="w-4 h-4" /> Download Full .xlsm ERP
            </button>
          </div>
        </div>

        {/* 1. REPORT: PROFIT AND LOSS */}
        {activeReport === "PROFIT_LOSS" && (
          <div className="space-y-6">
            <div className="text-center pb-4 border-b">
              <h3 className="text-xl font-black text-blue-900 tracking-wide">KHAWAJA PACK MANUFACTURES</h3>
              <p className="text-xs text-slate-500 font-semibold font-mono tracking-wide uppercase mt-1">Sargodha Road, Faisalabad, Pakistan</p>
              <span className="inline-block bg-slate-100 text-slate-700 font-mono text-[11px] px-3 py-1 rounded-full font-bold mt-2">
                Profit &amp; Loss Statement (Sales tax period 2026)
              </span>
            </div>

            {(() => {
              const report = financialEngine.getProfitLossStatement(invoices, purchases, receipts);
              return (
                <div className="space-y-4 font-mono text-sm max-w-xl mx-auto text-slate-700">
                  <div className="flex justify-between border-b pb-2">
                    <span className="font-sans font-bold text-slate-800">Gross Export Revenues (Sales)</span>
                    <span className="font-bold">PKR {report.revenue.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-indigo-700">
                    <span className="font-sans">Less: Material Cost of Sales (COGS / Purchases)</span>
                    <span>- PKR {report.cogs.toLocaleString()}</span>
                  </div>
                  <hr className="border-slate-300" />
                  <div className="flex justify-between text-base font-sans font-black text-slate-900 py-1 bg-slate-50 px-2 rounded">
                    <span>Manufacturing Gross Margin Profit:</span>
                    <span>PKR {report.grossProfit.toLocaleString()}</span>
                  </div>

                  <div className="pt-4 text-xs font-sans font-bold text-slate-500">Allied Expenses:</div>
                  <div className="flex justify-between text-xs">
                    <span className="font-sans">Sundry Admin Logistical Freight</span>
                    <span>PKR {report.freightExp.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="font-sans">General Office Operating Surcharges</span>
                    <span>PKR {report.operatingExp.toLocaleString()}</span>
                  </div>
                  <hr className="border-slate-200" />
                  <div className="flex justify-between text-lg font-sans font-bold text-blue-700 bg-blue-50/50 p-3 rounded-lg border border-blue-100">
                    <span>Net Profit Audit balance:</span>
                    <span className="font-mono">PKR {report.netProfit.toLocaleString()}</span>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* 1.5. REPORT: PROFIT AND LOSS (JOURNAL) */}
        {activeReport === "PROFIT_LOSS_JOURNAL" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between sm:items-end gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200 shadow-sm print:hidden">
              <div className="flex gap-4 items-end">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1 uppercase tracking-wider font-mono">Start Date *</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full text-xs font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700 text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1 uppercase tracking-wider font-mono">End Date *</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full text-xs font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700 text-slate-800"
                  />
                </div>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => setShowManualJournalModal(true)}
                  className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition select-none cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" /> Book Adjusting Journal Entry
                </button>
              </div>
            </div>

            <div className="text-center pb-4 border-b">
              <h3 className="text-xl font-black text-blue-900 tracking-wide">KHAWAJA PACK MANUFACTURES</h3>
              <p className="text-xs text-slate-500 font-semibold font-mono tracking-wide uppercase mt-1">Sargodha Road, Faisalabad, Pakistan</p>
              <span className="inline-block bg-slate-100 text-slate-700 font-mono text-[11px] px-3 py-1 rounded-full font-bold mt-2">
                Profit &amp; Loss Statement (Journal-based)
              </span>
              <p className="mt-2 text-xs font-mono text-slate-500">Period: {startDate} to {endDate}</p>
            </div>

            {(() => {
              let revenue = 0;
              let costOfSales = 0;
              
              ledgerLogs.forEach(entry => {
                const entryDate = entry.date;
                if (entryDate >= startDate && entryDate <= endDate) {
                  if (entry.accountType === "SALES") {
                    revenue += (entry.credit - entry.debit);
                  } else if (entry.accountType === "PURCHASES") {
                    costOfSales += (entry.debit - entry.credit);
                  }
                }
              });

              const grossProfit = revenue - costOfSales;

              return (
                <div className="space-y-4 font-mono text-sm max-w-xl mx-auto text-slate-700">
                  <div className="flex justify-between border-b pb-2">
                    <span className="font-sans font-bold text-slate-800">Total Revenue (Sales)</span>
                    <span className="font-bold">PKR {revenue.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-indigo-700">
                    <span className="font-sans">Less: Total Cost of Sales (Purchases)</span>
                    <span>- PKR {costOfSales.toLocaleString()}</span>
                  </div>
                  <hr className="border-slate-300" />
                  <div className="flex justify-between text-lg font-sans font-black text-blue-700 bg-blue-50/50 p-3 rounded-lg border border-blue-100">
                    <span>Calculated Gross Margin Profit:</span>
                    <span className="font-mono">PKR {grossProfit.toLocaleString()}</span>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* 2. REPORT: BALANCE SHEET */}
        {activeReport === "BALANCE_SHEET" && (
          <div className="space-y-6">
            <div className="text-center pb-4 border-b">
              <h3 className="text-xl font-black text-blue-700 tracking-wide">KHAWAJA PACK MANUFACTURES</h3>
              <p className="text-xs text-slate-500 font-mono font-semibold uppercase mt-1">Small Industrial Estate, Faisalabad</p>
              <span className="inline-block bg-slate-100 text-slate-700 font-mono text-[11px] px-3 py-1 rounded-full font-bold mt-2">
                Balance Sheet (Position Statement 2026)
              </span>
            </div>

            {(() => {
              const sheet = financialEngine.getBalanceSheet(invoices, purchases, receipts, stockMovements, products, ledgerLogs);
              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 font-sans text-xs text-slate-700">
                  {/* ASSETS */}
                  <div className="space-y-3">
                    <h4 className="font-bold text-slate-800 border-b pb-1 tracking-wider uppercase">Active Assets</h4>
                    <div className="flex justify-between font-mono">
                      <span>Cash Vault hand balance</span>
                      <span>PKR {sheet.assets.cashBalance.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between font-mono">
                      <span>Bank Meezan deposits</span>
                      <span>PKR {sheet.assets.bankBalance.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between font-mono">
                      <span>Trade outstanding receivables (AR)</span>
                      <span>PKR {sheet.assets.accountsReceivable.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between font-mono">
                      <span>Warehouse Inventory worth</span>
                      <span>PKR {sheet.assets.inventoryValue.toLocaleString()}</span>
                    </div>
                    <hr className="border-slate-300" />
                    <div className="flex justify-between font-mono font-black text-slate-900 bg-slate-100 p-2 rounded">
                      <span>Total Assets:</span>
                      <span>PKR {sheet.assets.totalAssets.toLocaleString()}</span>
                    </div>
                  </div>

                  {/* LIABILITIES & EQUITIES */}
                  <div className="space-y-3">
                    <h4 className="font-bold text-slate-800 border-b pb-1 tracking-wider uppercase">Liabilities &amp; Retained Equity</h4>
                    <div className="flex justify-between font-mono">
                      <span>Trade Payables accounts (AP)</span>
                      <span>PKR {sheet.liabilities.accountsPayable.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between font-mono">
                      <span>FBR general GST Tax Payable</span>
                      <span>PKR {sheet.liabilities.gstPayable.toLocaleString()}</span>
                    </div>
                    <hr className="border-slate-200" />
                    <div className="flex justify-between font-mono font-bold">
                      <span>Retained Capital Equity sum</span>
                      <span>PKR {sheet.equity.openingEquity.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between font-mono text-emerald-700 font-bold">
                      <span>Net period accounting Profit</span>
                      <span>PKR {sheet.equity.netIncome.toLocaleString()}</span>
                    </div>
                    <hr className="border-slate-300" />
                    <div className="flex justify-between font-mono font-black text-slate-900 bg-slate-100 p-2 rounded">
                      <span>Total Liabilities &amp; Equities:</span>
                      <span>PKR {sheet.equity.totalEquityLiabilities.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* 3. REPORT: GST REGISTER */}
        {activeReport === "GST_REGISTER" && (
          <div className="space-y-6 select-none font-sans">
            <h3 className="text-lg font-bold text-slate-800 border-b pb-2">Sales General GST Tax register period 2026</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                <span className="text-xs text-slate-400 font-mono uppercase font-bold block">FBR Taxable base sales</span>
                <span className="text-xl font-bold mt-1 block">
                  PKR {invoices.reduce((sum, i) => sum + (i.subtotal - i.discount), 0).toLocaleString()}
                </span>
              </div>
              <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-lg">
                <span className="text-xs text-indigo-700 font-mono uppercase font-bold block">18% Sales Tax GST Output Collected</span>
                <span className="text-xl font-black text-indigo-800 mt-1 block">
                  PKR {invoices.reduce((sum, i) => sum + i.gstAmount, 0).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="border bg-white border-slate-200 rounded-lg overflow-x-auto text-xs">
              <table className="min-w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-bold font-mono uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-2.5">Invoice</th>
                    <th className="px-3 py-2.5">Tax Date</th>
                    <th className="px-3 py-2.5 font-sans">Customer</th>
                    <th className="px-3 py-2.5 text-right font-mono">Taxable Base</th>
                    <th className="px-3 py-2.5 text-right font-mono">Sales GST collected</th>
                    <th className="px-3 py-2.5 text-right font-mono">Invoice Gross</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-slate-600 font-mono">
                  {invoices.map((inv) => (
                    <tr key={inv.invoiceNumber} className="hover:bg-slate-50/50">
                      <td className="px-3 py-2 font-bold text-slate-850">{inv.invoiceNumber}</td>
                      <td className="px-3 py-2">{inv.invoiceDate}</td>
                      <td className="px-3 py-2 font-sans font-semibold text-slate-800">{inv.customerName}</td>
                      <td className="px-3 py-2 text-right">PKR {(inv.subtotal - inv.discount).toLocaleString()}</td>
                      <td className="px-3 py-2 text-right text-indigo-700">PKR {inv.gstAmount.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right font-bold text-slate-800">PKR {inv.total.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. REPORT: WHT REGISTER */}
        {activeReport === "WHT_REGISTER" && (
          <div className="space-y-6 font-sans">
            <h3 className="text-lg font-bold text-slate-800 border-b pb-2">Withholding Tax Register period 2026</h3>

            <div className="border bg-white border-slate-200 rounded-lg overflow-x-auto text-xs">
              <table className="min-w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-bold font-mono uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-2.5">Invoice number</th>
                    <th className="px-3 py-2.5">Client Executive</th>
                    <th className="px-3 py-2.5 text-right font-mono">Withheld amount (5.5%)</th>
                    <th className="px-3 py-2.5 text-center">Receipt accounting method</th>
                    <th className="px-3 py-2.5 text-center">WHT status</th>
                    <th className="px-3 py-2.5 font-mono text-right">Accounting code</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-slate-600 font-sans">
                  {invoices.map((inv) => {
                    return (
                      <tr key={inv.invoiceNumber} className="hover:bg-slate-50/50">
                        <td className="px-3 py-2 font-mono font-bold text-slate-800">{inv.invoiceNumber}</td>
                        <td className="px-3 py-2 font-semibold text-slate-800">{inv.customerName}</td>
                        <td className="px-3 py-2 text-right font-mono">PKR {inv.whtAmount.toLocaleString()}</td>
                        <td className="px-3 py-2 text-center text-[10px] font-mono font-medium">
                          {inv.whtStatus === "PENDING" ? "Scenario A " : "Scenario B / Adjust Receipt"}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <span className={`inline-block text-[10px] font-bold font-mono px-2 py-0.5 rounded ${inv.whtStatus === 'CLEARED' || inv.whtStatus === 'DEDUCTED' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                            {inv.whtStatus}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-400">Ledger A440</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 5. REPORT: RUNNING PARTY STATEMENT */}
        {activeReport === "PARTY_LEDGER" && (
          <div className="space-y-6 font-sans">
            <div className="flex gap-4 items-end bg-slate-50 p-3 rounded-lg border border-slate-200 print:hidden select-none">
              <div className="flex-1">
                <label className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase font-mono mb-1">Select Active client / vendor</label>
                <select
                  value={filterParty}
                  onChange={(e) => setFilterParty(e.target.value)}
                  className="w-full text-xs p-2 border border-slate-200 bg-white rounded font-bold text-slate-600 focus:outline-none"
                >
                  <option value="">-- Choose Party Ledger --</option>
                  {parties.map((p) => (
                    <option key={p.code} value={p.code}>
                      [{p.code}] {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase font-mono mb-1">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="p-1.5 text-xs font-mono border border-slate-200 rounded bg-white text-slate-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase font-mono mb-1">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="p-1.5 text-xs font-mono border border-slate-200 rounded bg-white text-slate-600 focus:outline-none"
                />
              </div>
              <div className="ml-auto flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!filterParty) return;
                    const pName = parties.find(p => p.code === filterParty)?.name || filterParty;
                    const logs = financialEngine.getPartyLedgerReport(filterParty, ledgerLogs, parties, startDate, endDate);
                    
                    const doc = new jsPDF();
                    doc.setFontSize(14);
                    doc.text("Ledger Statement: " + pName, 14, 20);
                    doc.setFontSize(10);
                    doc.text(`From: ${startDate}  To: ${endDate}`, 14, 28);
                    
                    const tableColumn = ["Date", "Ref", "Narration", "Debit", "Credit", "Balance"];
                    const tableRows = logs.map(log => [
                      log.date, 
                      log.referenceNo, 
                      log.narration, 
                      log.debit > 0 ? log.debit.toLocaleString() : "-", 
                      log.credit > 0 ? log.credit.toLocaleString() : "-", 
                      log.runningBalance.toLocaleString()
                    ]);
                    
                    autoTable(doc, {
                      head: [tableColumn],
                      body: tableRows,
                      startY: 35,
                      theme: 'striped',
                      styles: { fontSize: 8 },
                      headStyles: { fillColor: [41, 128, 185] }
                    });
                    
                    doc.save(`Ledger_${filterParty}_${startDate}_${endDate}.pdf`);
                  }}
                  disabled={!filterParty}
                  className="px-4 py-1.5 bg-blue-700 disabled:bg-slate-300 hover:bg-blue-800 text-white font-bold rounded-lg shrink-0 flex items-center gap-1.5 cursor-pointer select-none transition shadow-sm text-xs"
                >
                  <FileText className="w-3.5 h-3.5" /> PDF
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!filterParty) return;
                    const logs = financialEngine.getPartyLedgerReport(filterParty, ledgerLogs, parties, startDate, endDate);
                    
                    const csvRows = [
                      ["Date", "Voucher Reference", "Accounting Narration Details", "Debit (Charges)", "Credit (Receipts)", "Closing Ledger Balance"]
                    ];
                    
                    logs.forEach(log => {
                      csvRows.push([
                        log.date,
                        log.referenceNo,
                        log.narration,
                        log.debit.toString(),
                        log.credit.toString(),
                        log.runningBalance.toString()
                      ]);
                    });
                    
                    const csvString = csvRows.map(e => e.map(val => `"${val.replace(/"/g, '""')}"`).join(",")).join("\n");
                    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement("a");
                    link.href = url;
                    link.setAttribute("download", `Ledger_${filterParty}_${startDate}_${endDate}.csv`);
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                  }}
                  disabled={!filterParty}
                  className="px-4 py-1.5 bg-emerald-700 disabled:bg-slate-300 hover:bg-emerald-800 text-white font-bold rounded-lg shrink-0 flex items-center gap-1.5 cursor-pointer select-none transition shadow-sm text-xs"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
              </div>
            </div>

            {filterParty ? (
              <div className="space-y-4">
                <span className="text-xs text-slate-500 font-semibold block tracking-wide uppercase font-mono">
                  Running General balance ledger for {parties.find(p => p.code === filterParty)?.name} ({filterParty})
                </span>

                <div className="border bg-white border-slate-200 rounded-lg overflow-x-auto text-xs font-sans">
                  <table className="min-w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-bold font-mono uppercase text-[10px]">
                      <tr>
                        <th className="px-3 py-2.5">Date</th>
                        <th className="px-3 py-2.5">Voucher Reference</th>
                        <th className="px-3 py-2.5">Accounting Narration Details</th>
                        <th className="px-3 py-2.5 text-right font-mono">Debit (Charges)</th>
                        <th className="px-3 py-2.5 text-right font-mono">Credit (Receipts)</th>
                        <th className="px-3 py-2.5 text-right font-mono">Closing Ledger Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y text-slate-600 font-mono">
                      {financialEngine.getPartyLedgerReport(filterParty, ledgerLogs, parties, startDate, endDate).map((log, i) => (
                        <tr key={i} className="hover:bg-slate-50/50">
                          <td className="px-3 py-2">{log.date}</td>
                          <td className="px-3 py-2 font-bold">{log.referenceNo}</td>
                          <td className="px-3 py-2 font-sans text-slate-700">{log.narration}</td>
                          <td className="px-3 py-2 text-right text-rose-700">
                            {log.debit > 0 ? `PKR ${log.debit.toLocaleString()}` : "-"}
                          </td>
                          <td className="px-3 py-2 text-right text-emerald-700">
                            {log.credit > 0 ? `PKR ${log.credit.toLocaleString()}` : "-"}
                          </td>
                          <td className="px-3 py-2 text-right font-bold text-slate-800">
                            PKR {log.runningBalance.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center bg-slate-50 border rounded-lg text-slate-400 italic text-xs font-mono select-none">
                Please select a Party above to process account statements and chronological running balances.
              </div>
            )}
          </div>
        )}

        {/* 6. REPORT: CASH BANK REGISTER */}
        {activeReport === "CASH_BANK" && (
          <div className="space-y-6 font-sans select-none">
            <h3 className="text-lg font-bold text-slate-800 border-b pb-2 flex items-center gap-2">
              Cash Vault &amp; Bank Books Register
              <span className="text-xs bg-indigo-100 text-indigo-800 py-0.5 px-2 rounded-full font-bold uppercase tracking-wider font-mono animate-pulse"> FBR AI Smart Classifier Active </span>
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                <span className="text-xs text-slate-500 font-semibold font-mono uppercase block">Active Cash-In-Hand balance</span>
                <span className="text-xl font-bold font-mono mt-1 block">
                  PKR {ledgerLogs.filter(l => l.accountType === "CASH").reduce((sum, l) => sum + (l.debit - l.credit), 0).toLocaleString()}
                </span>
              </div>
              <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-lg">
                <span className="text-xs text-indigo-700 font-semibold font-mono uppercase block">Meezan Bank Deposit checks</span>
                <span className="text-xl font-black text-indigo-800 font-mono mt-1 block">
                  PKR {ledgerLogs.filter(l => l.accountType === "BANK").reduce((sum, l) => sum + (l.debit - l.credit), 0).toLocaleString()}
                </span>
              </div>
            </div>

            {/* AUTOMATED REVENUE & EXPENSE CATEGORIZATION SUMMARY */}
            {(() => {
              const categorySummary: Record<string, { debit: number; credit: number; count: number }> = {};
              
              ledgerLogs
                .filter((l) => l.accountType === "BANK" || l.accountType === "CASH")
                .forEach((log) => {
                  const suggestion = suggestTransactionLabel(log.description);
                  const cat = suggestion.label;
                  if (!categorySummary[cat]) {
                    categorySummary[cat] = { debit: 0, credit: 0, count: 0 };
                  }
                  categorySummary[cat].debit += log.debit;
                  categorySummary[cat].credit += log.credit;
                  categorySummary[cat].count += 1;
                });

              // Helper for colors
              const getBadgeColors = (cat: string) => {
                switch (cat) {
                  case "Utility": return "bg-amber-100 text-amber-850 border-amber-200 text-amber-900";
                  case "Payroll": return "bg-indigo-100 text-indigo-850 border-indigo-200 text-indigo-900";
                  case "Material Cost": return "bg-blue-100 text-blue-850 border-blue-200 text-blue-900";
                  case "Operating Expense": return "bg-rose-100 text-rose-850 border-rose-200 text-rose-900";
                  case "Sales Revenue": return "bg-emerald-100 text-emerald-850 border-emerald-200 text-emerald-900";
                  case "Tax Obligation": return "bg-purple-100 text-purple-850 border-purple-200 text-purple-900";
                  case "Finance Cost": return "bg-cyan-100 text-cyan-850 border-cyan-200 text-cyan-900";
                  default: return "bg-slate-100 text-slate-800 border-slate-250";
                }
              };

              return (
                <div className="bg-slate-50 border border-slate-250 rounded-lg p-4 font-sans">
                  <span className="text-xs uppercase font-extrabold tracking-wider text-slate-500 block mb-3 font-mono">
                    Scanned Accounting Granularity (Remarks Suggestion Classifications)
                  </span>
                  
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {Object.entries(categorySummary).map(([cat, stat]) => (
                      <div key={cat} className="bg-white p-3 border border-slate-200 rounded-lg shadow-2xs flex flex-col justify-between">
                        <div>
                          <span className={`inline-block text-[9px] font-bold px-2 py-0.5 rounded-full border ${getBadgeColors(cat)} uppercase font-sans mb-1`}>
                            {cat}
                          </span>
                          <span className="text-[10px] text-slate-400 font-semibold block font-mono">{stat.count} record(s) scanned</span>
                        </div>
                        <div className="pt-2 mt-2 border-t border-slate-100 font-mono text-xs">
                          {stat.credit > 0 && (
                            <div className="flex justify-between text-rose-800">
                              <span>Debit (Out):</span>
                              <span className="font-bold">PKR {stat.credit.toLocaleString()}</span>
                            </div>
                          )}
                          {stat.debit > 0 && (
                            <div className="flex justify-between text-emerald-800">
                              <span>Credit (In):</span>
                              <span className="font-bold">PKR {stat.debit.toLocaleString()}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            <div className="border bg-white border-slate-200 rounded-lg overflow-x-auto text-xs">
              <table className="min-w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-bold font-mono uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5 font-sans">Account Code</th>
                    <th className="px-3 py-2.5">Narration Memo</th>
                    <th className="px-3 py-2.5 font-sans">Suggested Classification</th>
                    <th className="px-3 py-2.5 text-right font-mono font-bold text-rose-705">Cash Out (Payments)</th>
                    <th className="px-3 py-2.5 text-right font-mono font-bold text-emerald-705">Cash In (Debits)</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-slate-600 font-mono">
                  {ledgerLogs
                    .filter((l) => l.accountType === "BANK" || l.accountType === "CASH")
                    .map((log, idx) => {
                      const suggestion = suggestTransactionLabel(log.description);
                      const getSuggestionColor = (label: string) => {
                        switch (label) {
                          case "Utility": return "bg-amber-100 text-amber-900 border-amber-300";
                          case "Payroll": return "bg-indigo-100 text-indigo-900 border-indigo-300";
                          case "Material Cost": return "bg-blue-100 text-blue-900 border-blue-300";
                          case "Operating Expense": return "bg-rose-100 text-rose-900 border-rose-300";
                          case "Sales Revenue": return "bg-emerald-100 text-emerald-900 border-emerald-300";
                          case "Tax Obligation": return "bg-purple-100 text-purple-900 border-purple-300";
                          case "Finance Cost": return "bg-cyan-100 text-cyan-900 border-cyan-300";
                          default: return "bg-slate-100 text-slate-800 border-slate-200";
                        }
                      };

                      return (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="px-3 py-2">{log.date}</td>
                          <td className="px-3 py-2 uppercase font-bold text-slate-500">{log.accountType} Book</td>
                          <td className="px-3 py-2 font-sans truncate max-w-xs">{log.description}</td>
                          <td className="px-3 py-2">
                            <span 
                              className={`px-2 py-0.5 rounded border text-[9px] font-bold inline-flex items-center gap-1 ${getSuggestionColor(suggestion.label)} uppercase`}
                              title={`Rule Matched: ${suggestion.matchedRule} (Confidence: ${suggestion.confidence})`}
                            >
                              <span className="w-1 h-1 rounded-full bg-current"></span>
                              {suggestion.label}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right text-rose-700">
                            {log.credit > 0 ? `PKR ${log.credit.toLocaleString()}` : "-"}
                          </td>
                          <td className="px-3 py-2 text-right text-emerald-700">
                            {log.debit > 0 ? `PKR ${log.debit.toLocaleString()}` : "-"}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 7. REPORT: TRIAL BALANCE */}
        {activeReport === "TRIAL_BALANCE" && (
          <div className="space-y-6">
            <div className="text-center pb-4 border-b">
              <h3 className="text-xl font-black text-blue-705 uppercase tracking-wide font-sans">KHAWAJA PACK MANUFACTURES</h3>
              <p className="text-xs text-slate-500 font-mono font-semibold uppercase mt-1">Sargodha Road, Faisalabad</p>
              <span className="inline-block bg-slate-100 text-slate-700 font-mono text-[11px] px-3 py-1 rounded-full font-bold mt-2">
                Double Entry Trial Balance Period 2026
              </span>
            </div>

            {(() => {
              const trial = financialEngine.getTrialBalance(invoices, purchases, receipts, stockMovements, products, ledgerLogs, parties);
              return (
                <div className="border bg-white rounded-lg overflow-hidden text-xs font-mono max-w-xl mx-auto select-none shadow-xs">
                  <table className="min-w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-mono uppercase text-[9px] font-bold border-b">
                      <tr>
                        <th className="px-4 py-3">Account Head code</th>
                        <th className="px-4 py-3 text-right">Debit Balance</th>
                        <th className="px-4 py-3 text-right">Credit Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y text-slate-700">
                      {trial.map((head, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 font-sans font-medium text-slate-800">{head.accountName}</td>
                          <td className="px-4 py-2.5 text-right font-mono text-rose-700">
                            {head.debit > 0 ? `PKR ${head.debit.toLocaleString()}` : "-"}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-emerald-700">
                            {head.credit > 0 ? `PKR ${head.credit.toLocaleString()}` : "-"}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-slate-100 font-sans font-black text-sm text-slate-900 border-t double-border border-slate-400">
                        <td className="px-4 py-3 font-semibold text-slate-800">TRIAL BALANCE PERFECT MATCH SUM:</td>
                        <td className="px-4 py-3 text-right font-mono">
                          PKR {trial.reduce((s, h) => s + h.debit, 0).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right font-mono">
                          PKR {trial.reduce((s, h) => s + h.credit, 0).toLocaleString()}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        )}

        {/* 8. REPORT: INVENTORY SAFETY VALUATION */}
        {activeReport === "INVENTORY_VALUATION" && (
          <div className="space-y-6 font-sans select-none">
            <h3 className="text-lg font-bold text-slate-800 border-b pb-2">Warehouse stock Valuation safety balances</h3>

            <div className="border bg-white border-slate-200 rounded-lg overflow-x-auto text-xs">
              <table className="min-w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-bold font-mono uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-2.5">Item Code</th>
                    <th className="px-3 py-2.5 font-sans">Material Description</th>
                    <th className="px-3 py-2.5 text-right font-mono">Running physical qty</th>
                    <th className="px-3 py-2.5 text-right font-mono">Base purchase Rate</th>
                    <th className="px-3 py-2.5 text-right font-mono font-bold">Total Val Value</th>
                    <th className="px-3 py-2.5 text-center">Reorder limit</th>
                    <th className="px-3 py-2.5 text-center">Safety State</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-slate-600 font-sans">
                  {products.map((p) => {
                    const qty = financialEngine.getStockQuantity(p.itemCode, stockMovements, products);
                    const val = qty * p.purchaseRate;
                    const isLow = qty <= p.reorderLevel;

                    return (
                      <tr key={p.itemCode} className="hover:bg-slate-50/50">
                        <td className="px-3 py-2 font-mono font-bold text-slate-805">{p.itemCode}</td>
                        <td className="px-3 py-2 font-semibold text-slate-800">{p.description}</td>
                        <td className={isLow ? 'px-3 py-2 text-right font-mono font-bold text-red-700 animate-pulse' : 'px-3 py-2 text-right font-mono font-bold text-emerald-700'}>
                          {qty.toLocaleString()} {p.unit}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">PKR {p.purchaseRate.toLocaleString()}</td>
                        <td className="px-3 py-2 text-right font-mono font-extrabold">PKR {val.toLocaleString()}</td>
                        <td className="px-3 py-2 text-center font-mono text-slate-500">{p.reorderLevel.toLocaleString()}</td>
                        <td className="px-3 py-2 text-center">
                          {isLow ? (
                            <span className="inline-block bg-rose-50 text-rose-700 border border-rose-200 text-[10px] px-2 py-0.5 rounded font-bold font-mono">Low Stock</span>
                          ) : (
                            <span className="inline-block bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] px-2 py-0.5 rounded font-semibold font-mono">Safe</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 9. REPORT: OUTSTANDS AR AP */}
        {activeReport === "OUTST_AR_AP" && (
          <div className="space-y-6 font-sans">
            <h3 className="text-lg font-bold text-slate-800 border-b pb-2">Active Trade Outstanding Receiv/Pay Ledger (Aging Ready)</h3>

            <div className="bg-white border text-sm border-slate-200 rounded-lg p-6 shadow-sm">
              <h4 className="text-slate-500 font-bold mb-4 font-mono uppercase text-xs">A/P vs A/R - 6 Month Trend Analysis</h4>
              <div className="w-full h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} dy={10} />
                    <YAxis 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fontSize: 10, fill: '#64748b' }} 
                      tickFormatter={(val) => `PKR ${(val/1000).toFixed(0)}k`}
                    />
                    <RechartsTooltip 
                      contentStyle={{ borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '11px', fontFamily: 'monospace' }} 
                      formatter={(value: number) => [`PKR ${value.toLocaleString()}`, undefined]}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: 600, color: '#475569' }} />
                    <Line type="monotone" dataKey="Receivables (AR)" stroke="#0ea5e9" strokeWidth={3} dot={{ r: 4, fill: '#0ea5e9' }} activeDot={{ r: 6 }} />
                    <Line type="monotone" dataKey="Payables (AP)" stroke="#f43f5e" strokeWidth={3} dot={{ r: 4, fill: '#f43f5e' }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 select-none">
              {/* CUSTOMERS OUTSTANDINGS LIST */}
              <div className="space-y-3">
                <span className="text-xs text-blue-700 font-mono font-bold block uppercase border-b pb-1">Receivables Ledger Accounts (AR)</span>
                <div className="border bg-white border-slate-200 rounded-lg overflow-x-auto text-[11px]">
                  <table className="min-w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-bold font-mono uppercase text-[9px]">
                      <tr>
                        <th className="px-3 py-2">Customer Code</th>
                        <th className="px-3 py-2">Customer Name</th>
                        <th className="px-3 py-2 text-right font-mono">Oust. Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y text-slate-600 font-mono">
                      {parties
                        .filter(p => p.type === "CUSTOMER" || p.type === "BOTH")
                        .map((p) => {
                          const bal = financialEngine.getPartyRunningBalance(p.code, ledgerLogs, parties);
                          if (bal <= 0) return null;
                          return (
                            <tr key={p.code} className="hover:bg-slate-50/50">
                              <td className="px-3 py-2 font-bold text-slate-800">{p.code}</td>
                              <td className="px-3 py-2 font-sans font-semibold text-slate-850">{p.name}</td>
                              <td className="px-3 py-2 text-right font-extrabold text-amber-700">PKR {bal.toLocaleString()}</td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* SUPPLIERS OUTSTANDINGS LIST */}
              <div className="space-y-3">
                <span className="text-xs text-rose-900 font-mono font-bold block uppercase border-b pb-1">Payables Ledger Accounts (AP)</span>
                <div className="border bg-white border-slate-200 rounded-lg overflow-x-auto text-[11px]">
                  <table className="min-w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-bold font-mono uppercase text-[9px]">
                      <tr>
                        <th className="px-3 py-2">Supplier Code</th>
                        <th className="px-3 py-2">Supplier Name</th>
                        <th className="px-3 py-2 text-right font-mono">Oust. Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y text-slate-600 font-mono">
                      {parties
                        .filter(p => p.type === "SUPPLIER" || p.type === "BOTH")
                        .map((p) => {
                          // AP is represented as standard credit balance in bookkeeping, or running balance checks
                          const bal = Math.abs(financialEngine.getPartyRunningBalance(p.code, ledgerLogs, parties));
                          if (bal <= 0) return null;
                          return (
                            <tr key={p.code} className="hover:bg-slate-50/50">
                              <td className="px-3 py-2 font-bold text-slate-800">{p.code}</td>
                              <td className="px-3 py-2 font-sans font-semibold text-slate-850">{p.name}</td>
                              <td className="px-3 py-2 text-right font-extrabold text-indigo-700">PKR {bal.toLocaleString()}</td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 10. REPORT: CHRONOLOGICAL SALES REGISTER */}
        {activeReport === "SALES_REGISTER" && (
          <div className="space-y-6 font-sans">
            <h3 className="text-lg font-bold text-slate-800 border-b pb-2">Chronological Sales Register (Invoices detailed audit)</h3>

            <div className="border bg-white border-slate-200 rounded-lg overflow-x-auto text-xs">
              <table className="min-w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-bold font-mono uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-2.5">Invoice</th>
                    <th className="px-3 py-2.5">Tax Date</th>
                    <th className="px-3 py-2.5">Client Executive</th>
                    <th className="px-3 py-2.5 text-right font-mono">Discount</th>
                    <th className="px-3 py-2.5 text-right font-mono">GST 18%</th>
                    <th className="px-3 py-2.5 text-right font-mono">Grand Invoiced Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-slate-600 font-mono">
                  {invoices.map((inv) => (
                    <tr key={inv.invoiceNumber} className="hover:bg-slate-50/50">
                      <td className="px-3 py-2 font-bold text-slate-800">{inv.invoiceNumber}</td>
                      <td className="px-3 py-2">{inv.invoiceDate}</td>
                      <td className="px-3 py-2 font-sans font-semibold text-slate-850">{inv.customerName}</td>
                      <td className="px-3 py-2 text-right">- PKR {inv.discount.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right text-indigo-700">PKR {inv.gstAmount.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right font-extrabold text-slate-800">PKR {inv.total.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 11. REPORT: CHRONOLOGICAL PURCHASE REGISTER */}
        {activeReport === "PURCHASE_REGISTER" && (
          <div className="space-y-6 font-sans">
            <h3 className="text-lg font-bold text-slate-800 border-b pb-2">Supplier Purchase Register (Goods Receipt booking)</h3>

            <div className="border bg-white border-slate-200 rounded-lg overflow-x-auto text-xs">
              <table className="min-w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-bold font-mono uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-2.5">Purchase ID</th>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Supplier Name</th>
                    <th className="px-3 py-2.5 font-mono">Supplier Invoice</th>
                    <th className="px-3 py-2.5 text-right font-mono">Taxable Base</th>
                    <th className="px-3 py-2.5 text-right font-mono font-bold text-slate-800">Bill Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-slate-600 font-mono">
                  {purchases.map((pb) => (
                    <tr key={pb.purchaseNumber} className="hover:bg-slate-50/50">
                      <td className="px-3 py-2 font-bold text-slate-800">{pb.purchaseNumber}</td>
                      <td className="px-3 py-2">{pb.purchaseDate}</td>
                      <td className="px-3 py-2 font-sans font-semibold text-slate-850">{pb.supplierName}</td>
                      <td className="px-3 py-2">{pb.supplierInvoiceNo}</td>
                      <td className="px-3 py-2 text-right">PKR {pb.subtotal.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right font-bold text-slate-800">PKR {pb.total.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 12. REPORT: AR CLIENTS AGING */}
        {activeReport === "AGING_REPORT" && (
          <div className="space-y-6 select-none font-sans">
            <h3 className="text-lg font-bold text-slate-800 border-b pb-2">Client Accounts Receivables (AR) Aging schedule analysis</h3>

            <div className="border bg-white border-slate-200 rounded-lg overflow-x-auto text-xs">
              <table className="min-w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-bold font-mono uppercase text-[10px] border-b">
                  <tr>
                    <th className="px-3 py-2.5">Customer Code</th>
                    <th className="px-3 py-2.5 font-sans">Customer Legal Name</th>
                    <th className="px-3 py-2.5 text-right font-mono text-slate-900">Total Outstanding</th>
                    <th className="px-3 py-2.5 text-right font-mono text-emerald-700">0 - 30 Days</th>
                    <th className="px-3 py-2.5 text-right font-mono text-amber-700">31 - 60 Days</th>
                    <th className="px-3 py-2.5 text-right font-mono text-orange-700">61 - 90 Days</th>
                    <th className="px-3 py-2.5 text-right font-mono text-rose-700">90+ days Overdue</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-slate-600 font-mono">
                  {parties
                    .filter(p => p.type === "CUSTOMER" || p.type === "BOTH")
                    .map((p) => {
                      const outstanding = financialEngine.getPartyRunningBalance(p.code, ledgerLogs, parties);
                      if (outstanding <= 0) return null;

                      let current30 = 0;
                      let days31to60 = 0;
                      let days61to90 = 0;
                      let over90 = 0;

                      const now = new Date();
                      let invoiceDue = 0;

                      const customerInvoices = invoices.filter(inv => inv.customerCode === p.code);
                      customerInvoices.forEach(inv => {
                        const due = inv.netPayable - inv.amountPaid;
                        if (due > 0) {
                          invoiceDue += due;
                          const invDate = new Date(inv.invoiceDate);
                          const diffTime = Math.abs(now.getTime() - invDate.getTime());
                          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                          
                          if (diffDays <= 30) current30 += due;
                          else if (diffDays <= 60) days31to60 += due;
                          else if (diffDays <= 90) days61to90 += due;
                          else over90 += due;
                        }
                      });

                      const remainingOutstanding = outstanding - invoiceDue;
                      if (remainingOutstanding > 0) {
                         over90 += remainingOutstanding;
                      } else if (remainingOutstanding < 0) {
                         let credit = -remainingOutstanding;
                         if (over90 > 0) { const ded = Math.min(over90, credit); over90 -= ded; credit -= ded; }
                         if (credit > 0 && days61to90 > 0) { const ded = Math.min(days61to90, credit); days61to90 -= ded; credit -= ded; }
                         if (credit > 0 && days31to60 > 0) { const ded = Math.min(days31to60, credit); days31to60 -= ded; credit -= ded; }
                         if (credit > 0 && current30 > 0) { const ded = Math.min(current30, credit); current30 -= ded; credit -= ded; }
                      }

                      return (
                        <tr key={p.code} className="hover:bg-slate-50/50 text-[11px]">
                          <td className="px-3 py-3 font-bold text-slate-800">{p.code}</td>
                          <td className="px-3 py-3 font-sans font-semibold text-slate-850">{p.name}</td>
                          <td className="px-3 py-3 text-right font-extrabold text-slate-900">PKR {outstanding.toLocaleString()}</td>
                          <td className="px-3 py-3 text-right text-emerald-700">PKR {current30.toLocaleString()}</td>
                          <td className="px-3 py-3 text-right text-amber-700">PKR {days31to60.toLocaleString()}</td>
                          <td className="px-3 py-3 text-right text-orange-700 font-semibold">PKR {days61to90.toLocaleString()}</td>
                          <td className="px-3 py-3 text-right text-rose-700 font-bold">PKR {over90.toLocaleString()}</td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>

      {/* PRINTABLE LEDGER VIEW A4 PREVIEW MODAL */}
      {isLedgerPrintOpen && (
        <PrintPreviewModal
          isOpen={isLedgerPrintOpen}
          onClose={() => setIsLedgerPrintOpen(false)}
          title={`FBR Printable Ledger View - ${activeReport.replace(/_/g, " ")}`}
        >
          <div className="text-slate-800 relative font-sans text-left">
            <DocumentHeader settings={settings}>
              <div className="text-right space-y-1">
                <span className="bg-slate-900/10 text-slate-950 font-extrabold text-xs px-2.5 py-1 rounded tracking-wider uppercase inline-block border border-slate-900/10 select-none">
                  DEPARTMENTAL LEDGER REPORT
                </span>
                <p className="text-[10px] font-mono text-slate-500 mt-1 uppercase">A4 PRINT STANDARDS</p>
              </div>
            </DocumentHeader>

            <div className="pb-4 mb-2">
              <h3 className="text-base font-bold text-slate-900 uppercase">
                {activeReport.replace(/_/g, " ")} STATUS
              </h3>
              <p className="text-xs text-slate-500 font-mono">
                Generated Date: {new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
              </p>
            </div>

            {/* BORDERLESS TABLE AND RENDER CODES */}
            <div className="border border-slate-200/40 rounded-md p-2 bg-white mt-4">
              {(() => {
                switch (activeReport) {
                  case "GST_REGISTER":
                    return (
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="border-b-2 border-slate-900 font-mono text-[9px] font-bold uppercase text-slate-700">
                            <th className="py-2.5 pr-2">Invoice #</th>
                            <th className="py-2.5 px-2">Tax Date</th>
                            <th className="py-2.5 px-2">Customer Name</th>
                            <th className="py-2.5 px-2 text-right font-mono">Taxable Base</th>
                            <th className="py-2.5 px-2 text-right font-mono">GST Output (18%)</th>
                            <th className="py-2.5 pl-2 text-right font-mono">Invoice Gross</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-600 font-mono">
                          {invoices.map((inv) => (
                            <tr key={inv.invoiceNumber} className="hover:bg-slate-50/20">
                              <td className="py-2 pr-2 font-bold text-slate-800">{inv.invoiceNumber}</td>
                              <td className="py-2 px-2">{inv.invoiceDate}</td>
                              <td className="py-2 px-2 font-sans font-semibold text-slate-800">{inv.customerName}</td>
                              <td className="py-2 px-2 text-right">PKR {(inv.subtotal - inv.discount).toLocaleString()}</td>
                              <td className="py-2 px-2 text-right">PKR {inv.gstAmount.toLocaleString()}</td>
                              <td className="py-2 pl-2 text-right font-bold text-slate-800">PKR {inv.total.toLocaleString()}</td>
                            </tr>
                          ))}
                          <tr className="border-t-2 border-slate-900 font-bold bg-slate-50 font-mono">
                            <td className="py-3 px-2 font-semibold" colSpan={3}>GST AGGREGATE SUMMARY:</td>
                            <td className="py-3 px-2 text-right">PKR {invoices.reduce((sum, i) => sum + (i.subtotal - i.discount), 0).toLocaleString()}</td>
                            <td className="py-3 px-2 text-right">PKR {invoices.reduce((sum, i) => sum + i.gstAmount, 0).toLocaleString()}</td>
                            <td className="py-3 pl-2 text-right">PKR {invoices.reduce((sum, i) => sum + i.total, 0).toLocaleString()}</td>
                          </tr>
                        </tbody>
                      </table>
                    );
                  case "WHT_REGISTER":
                    return (
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="border-b-2 border-slate-905 font-mono text-[9px] font-bold uppercase text-slate-700">
                            <th className="py-2.5 pr-2">Invoice #</th>
                            <th className="py-2.5 px-2">Customer Legal Name</th>
                            <th className="py-2.5 px-2 text-right font-mono">Withheld (5.5%)</th>
                            <th className="py-2.5 px-2 text-center">Receipt accounting method</th>
                            <th className="py-2.5 px-2 text-center">WHT status</th>
                            <th className="py-2.5 pl-2 text-right font-mono">Accounting code</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-655 font-sans">
                          {invoices.map((inv) => (
                            <tr key={inv.invoiceNumber} className="hover:bg-slate-50/20">
                              <td className="py-2 pr-2 font-mono font-bold text-slate-800">{inv.invoiceNumber}</td>
                              <td className="py-2 px-2 font-semibold text-slate-800">{inv.customerName}</td>
                              <td className="py-2 px-2 text-right font-mono">PKR {inv.whtAmount.toLocaleString()}</td>
                              <td className="py-2 px-2 text-center text-[10px] font-mono">
                                {inv.whtStatus === "PENDING" ? "Scenario A " : "Scenario B / Adjust Receipt"}
                              </td>
                              <td className="py-2 px-2 text-center">
                                <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100">{inv.whtStatus}</span>
                              </td>
                              <td className="py-2 pl-2 text-right font-mono text-slate-400">Ledger A440</td>
                            </tr>
                          ))}
                          <tr className="border-t-2 border-slate-900 font-bold bg-slate-50 font-mono text-slate-900">
                            <td className="py-3 px-2" colSpan={2}>WHT TOTAL:</td>
                            <td className="py-3 px-2 text-right">PKR {invoices.reduce((sum, i) => sum + i.whtAmount, 0).toLocaleString()}</td>
                            <td className="py-3 text-center" colSpan={4}>—</td>
                          </tr>
                        </tbody>
                      </table>
                    );
                  case "PARTY_LEDGER":
                    if (!filterParty) {
                      return (
                        <div className="text-center py-10 italic text-slate-400">
                          No party selected. Choose a specific active client / vendor ledger on the workspace screen prior to viewing printer layout.
                        </div>
                      );
                    }
                    const plArgs = financialEngine.getPartyLedgerReport(filterParty, ledgerLogs, parties, startDate, endDate);
                    return (
                      <div className="space-y-3">
                        <div className="bg-slate-50 p-2.5 rounded border border-slate-200/50 flex justify-between items-center text-xs">
                          <p><strong>Party Reference:</strong> {parties.find(p => p.code === filterParty)?.name} ({filterParty})</p>
                          <p className="font-mono"><strong>Date Range:</strong> {startDate} to {endDate}</p>
                        </div>
                        <table className="w-full text-xs text-left border-collapse">
                          <thead>
                            <tr className="border-b-2 border-slate-900 font-mono text-[9px] font-bold uppercase text-slate-700">
                              <th className="py-2.5 pr-2">Date</th>
                              <th className="py-2.5 px-2">Voucher Ref</th>
                              <th className="py-2.5 px-2">Narration Memo Details</th>
                              <th className="py-2.5 px-2 text-right font-mono">Debit (+)</th>
                              <th className="py-2.5 px-2 text-right font-mono">Credit (-)</th>
                              <th className="py-2.5 pl-2 text-right font-mono">Running Balance</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-650 font-mono">
                            {plArgs.map((log, i) => (
                              <tr key={i} className="hover:bg-slate-50/20">
                                <td className="py-2 pr-2">{log.date}</td>
                                <td className="py-2 px-2 font-bold text-slate-800">{log.referenceNo}</td>
                                <td className="py-2 px-2 font-sans text-slate-700">{log.narration}</td>
                                <td className="py-2 px-2 text-right text-rose-700">
                                  {log.debit > 0 ? `PKR ${log.debit.toLocaleString()}` : "—"}
                                </td>
                                <td className="py-2 px-2 text-right text-emerald-700">
                                  {log.credit > 0 ? `PKR ${log.credit.toLocaleString()}` : "—"}
                                </td>
                                <td className="py-2 pl-2 text-right font-bold text-slate-950">
                                  PKR {log.runningBalance.toLocaleString()}
                                </td>
                              </tr>
                            ))}
                            <tr className="border-t-2 border-slate-900 font-extrabold bg-slate-50">
                              <td className="py-3 px-2" colSpan={3}>Closing running balance sum:</td>
                              <td className="py-3 px-2 text-right text-rose-700">PKR {plArgs.reduce((sum, x) => sum + x.debit, 0).toLocaleString()}</td>
                              <td className="py-3 px-2 text-right text-emerald-700">PKR {plArgs.reduce((sum, x) => sum + x.credit, 0).toLocaleString()}</td>
                              <td className="py-3 pl-2 text-right text-slate-950">
                                PKR {(plArgs[plArgs.length - 1]?.runningBalance || 0).toLocaleString()}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    );
                  case "CASH_BANK":
                    return (
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="border-b-2 border-slate-900 font-mono text-[9px] font-bold uppercase text-slate-700">
                            <th className="py-2.5 pr-2">Date</th>
                            <th className="py-2.5 px-2">Account Code</th>
                            <th className="py-2.5 px-2">Narration Memo Description</th>
                            <th className="py-2.5 px-2 text-right font-mono">Cash Out (Payments)</th>
                            <th className="py-2.5 pl-2 text-right font-mono">Cash In (Receipts)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-655 font-mono">
                          {ledgerLogs
                            .filter((l) => l.accountType === "BANK" || l.accountType === "CASH")
                            .map((log, idx) => (
                              <tr key={idx} className="hover:bg-slate-50/20">
                                <td className="py-2 pr-2">{log.date}</td>
                                <td className="py-2 px-2 uppercase font-bold text-slate-500">{log.accountType} Book</td>
                                <td className="py-2 px-2 font-sans text-slate-705">{log.description}</td>
                                <td className="py-2 px-2 text-right text-rose-700">
                                  {log.credit > 0 ? `PKR ${log.credit.toLocaleString()}` : "—"}
                                </td>
                                <td className="py-2 pl-2 text-right text-emerald-705">
                                  {log.debit > 0 ? `PKR ${log.debit.toLocaleString()}` : "—"}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    );
                  case "TRIAL_BALANCE":
                    const tbList = financialEngine.getTrialBalance(invoices, purchases, receipts, stockMovements, products, ledgerLogs, parties);
                    return (
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="border-b-2 border-slate-900 font-mono text-[9px] font-bold uppercase text-slate-700">
                            <th className="py-2.5 pr-2">Account Head Head code</th>
                            <th className="py-2.5 px-2 text-right font-mono">Debit Balance</th>
                            <th className="py-2.5 pl-2 text-right font-mono">Credit Balance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700 font-mono">
                          {tbList.map((head, i) => (
                            <tr key={i} className="hover:bg-slate-50/20">
                              <td className="py-2 pr-2 font-sans font-medium text-slate-800">{head.accountName}</td>
                              <td className="py-2 px-2 text-right text-rose-700">
                                {head.debit > 0 ? `PKR ${head.debit.toLocaleString()}` : "—"}
                              </td>
                              <td className="py-2 pl-2 text-right text-emerald-700">
                                {head.credit > 0 ? `PKR ${head.credit.toLocaleString()}` : "—"}
                              </td>
                            </tr>
                          ))}
                          <tr className="border-t-2 border-slate-950 font-black text-slate-955 font-sans bg-slate-50">
                            <td className="py-3 pr-2">TRIAL BALANCE PERFECT MATCH SUM:</td>
                            <td className="py-3 px-2 text-right font-mono">
                              PKR {tbList.reduce((s, h) => s + h.debit, 0).toLocaleString()}
                            </td>
                            <td className="py-3 pl-2 text-right font-mono">
                              PKR {tbList.reduce((s, h) => s + h.credit, 0).toLocaleString()}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    );
                  case "PROFIT_LOSS":
                    const plState = financialEngine.getProfitLossStatement(invoices, purchases, receipts);
                    return (
                      <div className="space-y-4 font-mono text-sm max-w-xl mx-auto text-slate-700 py-4">
                        <div className="flex justify-between border-b pb-2 font-bold text-slate-800">
                          <span>Gross Export Revenues (Sales)</span>
                          <span>PKR {plState.revenue.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between border-b pb-2 text-slate-650">
                          <span>Less: Material Cost of Sales (COGS / Purchases)</span>
                          <span>- PKR {plState.cogs.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between border-b pb-2 font-black text-slate-900 bg-slate-50 px-2 py-1">
                          <span>Manufacturing Gross Margin Profit:</span>
                          <span>PKR {plState.grossProfit.toLocaleString()}</span>
                        </div>
                        <div className="pt-2 text-xs font-sans font-bold text-slate-500">Allied Expenses:</div>
                        <div className="flex justify-between border-b pb-1 text-xs">
                          <span>Sundry Admin Logistical Freight</span>
                          <span>PKR {plState.freightExp.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between border-b pb-1 text-xs">
                          <span>General Office Operating Surcharges</span>
                          <span>PKR {plState.operatingExp.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-base font-extrabold text-[#1B365D] bg-indigo-50/50 p-2.5 rounded border border-indigo-100">
                          <span>Net Profit Audit Balance:</span>
                          <span>PKR {plState.netProfit.toLocaleString()}</span>
                        </div>
                      </div>
                    );
                  case "PROFIT_LOSS_JOURNAL":
                    let pljRevenue = 0;
                    let pljCostOfSales = 0;
                    ledgerLogs.forEach(entry => {
                      const entryDate = entry.date;
                      if (entryDate >= startDate && entryDate <= endDate) {
                        if (entry.accountType === "SALES") {
                          pljRevenue += (entry.credit - entry.debit);
                        } else if (entry.accountType === "PURCHASES") {
                          pljCostOfSales += (entry.debit - entry.credit);
                        }
                      }
                    });
                    const pljGrossProfit = pljRevenue - pljCostOfSales;
                    return (
                      <div className="space-y-4 font-mono text-sm max-w-xl mx-auto text-slate-750 py-4">
                        <div className="bg-slate-50 p-2.5 rounded border border-slate-200/50 flex justify-between items-center text-xs">
                          <p className="font-serif"><strong>Ledger Run:</strong> Profit &amp; Loss Journal</p>
                          <p className="font-mono"><strong>Period:</strong> {startDate} to {endDate}</p>
                        </div>
                        <div className="flex justify-between border-b pb-2 font-bold text-slate-800">
                          <span>Total Revenue (Sales)</span>
                          <span>PKR {pljRevenue.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between border-b pb-2 text-slate-650">
                          <span>Less: Total Cost of Sales (Purchases)</span>
                          <span>- PKR {pljCostOfSales.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-base font-extrabold text-[#1B365D] bg-indigo-50/55 p-2.5 rounded border border-indigo-105">
                          <span>Calculated Gross Margin Profit:</span>
                          <span>PKR {pljGrossProfit.toLocaleString()}</span>
                        </div>
                      </div>
                    );
                  case "BALANCE_SHEET":
                    const bsState = financialEngine.getBalanceSheet(invoices, purchases, receipts, stockMovements, products, ledgerLogs);
                    return (
                      <div className="grid grid-cols-2 gap-8 text-xs text-slate-700">
                        <div className="space-y-3">
                          <h4 className="font-bold text-slate-800 border-b pb-1 tracking-wider uppercase">Active Assets</h4>
                          <div className="flex justify-between font-mono">
                            <span>Cash Vault hand balance</span>
                            <span>PKR {bsState.assets.cashBalance.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between font-mono">
                            <span>Bank Meezan deposits</span>
                            <span>PKR {bsState.assets.bankBalance.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between font-mono">
                            <span>Trade outstanding receivables (AR)</span>
                            <span>PKR {bsState.assets.accountsReceivable.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between font-mono">
                            <span>Warehouse Inventory worth</span>
                            <span>PKR {bsState.assets.inventoryValue.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between font-mono font-black text-slate-900 bg-slate-50 p-2 border-t mt-2">
                            <span>Total Assets:</span>
                            <span>PKR {bsState.assets.totalAssets.toLocaleString()}</span>
                          </div>
                        </div>

                        <div className="space-y-3">
                          <h4 className="font-bold text-slate-800 border-b pb-1 tracking-wider uppercase">Liabilities &amp; Equity</h4>
                          <div className="flex justify-between font-mono">
                            <span>Trade Payables accounts (AP)</span>
                            <span>PKR {bsState.liabilities.accountsPayable.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between font-mono">
                            <span>FBR general GST Tax Payable</span>
                            <span>PKR {bsState.liabilities.gstPayable.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between font-mono">
                            <span>Retained Capital Equity sum</span>
                            <span>PKR {bsState.equity.openingEquity.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between font-mono text-emerald-700 font-bold">
                            <span>Net period accounting Profit</span>
                            <span>PKR {bsState.equity.netIncome.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between font-mono font-black text-slate-900 bg-slate-50 p-2 border-t mt-2">
                            <span>Total Liabilities &amp; Equities:</span>
                            <span>PKR {bsState.equity.totalEquityLiabilities.toLocaleString()}</span>
                          </div>
                        </div>
                      </div>
                    );
                  case "INVENTORY_VALUATION":
                    return (
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="border-b-2 border-slate-905 font-mono text-[9px] font-bold uppercase text-slate-700">
                            <th className="py-2.5 pr-2">Item Code</th>
                            <th className="py-2.5 px-2">Material Description Specified</th>
                            <th className="py-2.5 px-2 text-right font-mono">Running Qty</th>
                            <th className="py-2.5 px-2 text-right font-mono">Purchase Rate</th>
                            <th className="py-2.5 px-2 text-right font-mono">Total Valuation</th>
                            <th className="py-2.5 pl-2 text-center">Safety Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-600 font-sans">
                          {products.map((p) => {
                            const qty = financialEngine.getStockQuantity(p.itemCode, stockMovements, products);
                            const val = qty * p.purchaseRate;
                            const isLow = qty <= p.reorderLevel;
                            return (
                              <tr key={p.itemCode}>
                                <td className="py-2 pr-2 font-mono font-bold text-slate-800">{p.itemCode}</td>
                                <td className="py-2 px-2 font-semibold text-slate-805">{p.description}</td>
                                <td className="py-2 px-2 text-right font-mono font-bold">{qty.toLocaleString()} {p.unit}</td>
                                <td className="py-2 px-2 text-right font-mono">PKR_ {p.purchaseRate.toLocaleString()}</td>
                                <td className="py-2 px-2 text-right font-mono font-extrabold text-slate-900">PKR {val.toLocaleString()}</td>
                                <td className="py-2 pl-2 text-center">
                                  <span className="font-mono text-[10px] font-bold">{isLow ? "Low Stock" : "Safe"}</span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    );
                  case "PRODUCT_PROFITABILITY":
                    const productMargins = products.map(p => {
                      // Calculate weighted average cost from STOCK_IN
                      const stockIns = stockMovements.filter(m => m.itemCode === p.itemCode && m.type === 'STOCK_IN');
                      let totalCost = 0;
                      let totalQty = 0;
                      stockIns.forEach(m => {
                        totalCost += m.totalValue;
                        totalQty += m.quantity;
                      });
                      const weightedAvgCost = totalQty > 0 ? totalCost / totalQty : p.purchaseRate; // Fallback to setup base cost
                      
                      const marginAbs = p.saleRate - weightedAvgCost;
                      const marginPercent = p.saleRate > 0 ? (marginAbs / p.saleRate) * 100 : 0;
                      
                      return {
                        ...p,
                        weightedAvgCost,
                        marginAbs,
                        marginPercent
                      };
                    }).sort((a, b) => b.marginPercent - a.marginPercent); // Sort by highest margin by default

                    return (
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="border-b-2 border-slate-900 font-mono text-[9px] font-bold uppercase text-slate-700">
                            <th className="py-2.5 pr-2">Item Code</th>
                            <th className="py-2.5 px-2">Description</th>
                            <th className="py-2.5 px-2 text-right">Avg Cost (WAC)</th>
                            <th className="py-2.5 px-2 text-right">Current Sale Price</th>
                            <th className="py-2.5 px-2 text-right">Net Margin (PKR)</th>
                            <th className="py-2.5 pl-2 text-right">Margin %</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-600 font-sans">
                          {productMargins.map((p) => (
                            <tr key={p.itemCode} className="hover:bg-slate-50/50">
                              <td className="py-2 pr-2 font-mono font-bold text-slate-800">{p.itemCode}</td>
                              <td className="py-2 px-2 font-semibold">{p.description}</td>
                              <td className="py-2 px-2 text-right font-mono text-rose-600">PKR {p.weightedAvgCost.toLocaleString(undefined, {maximumFractionDigits: 2})}</td>
                              <td className="py-2 px-2 text-right font-mono text-blue-600">PKR {p.saleRate.toLocaleString(undefined, {maximumFractionDigits: 2})}</td>
                              <td className="py-2 px-2 text-right font-mono font-bold text-emerald-600">PKR {p.marginAbs.toLocaleString(undefined, {maximumFractionDigits: 2})}</td>
                              <td className="py-2 pl-2 text-right font-mono font-bold">
                                <span className={`px-2 py-0.5 rounded text-[10px] ${p.marginPercent > 30 ? 'bg-emerald-100 text-emerald-800' : p.marginPercent > 0 ? 'bg-blue-50 text-blue-800' : 'bg-rose-100 text-rose-800'}`}>
                                  {p.marginPercent.toFixed(1)}%
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    );
                  case "OUTST_AR_AP":
                    return (
                      <div className="grid grid-cols-2 gap-8 text-xs text-slate-705">
                        <div className="space-y-2">
                          <h4 className="font-bold text-slate-800 border-b pb-1 uppercase text-[9px] tracking-wider">Receivables (AR) Outstanding</h4>
                          <table className="w-full text-[10px] text-left">
                            <tbody>
                              {parties
                                .filter(p => p.type === "CUSTOMER" || p.type === "BOTH")
                                .map((p) => {
                                  const bal = financialEngine.getPartyRunningBalance(p.code, ledgerLogs, parties);
                                  if (bal <= 0) return null;
                                  return (
                                    <tr key={p.code} className="border-b border-slate-150">
                                      <td className="py-1.5 font-bold font-mono">{p.code}</td>
                                      <td className="py-1.5 font-sans font-semibold text-slate-850">{p.name}</td>
                                      <td className="py-1.5 text-right font-mono text-slate-900 font-bold">PKR {bal.toLocaleString()}</td>
                                    </tr>
                                  );
                                })}
                            </tbody>
                          </table>
                        </div>

                        <div className="space-y-2">
                          <h4 className="font-bold text-slate-800 border-b pb-1 uppercase text-[9px] tracking-wider">Payables (AP) Outstanding</h4>
                          <table className="w-full text-[10px] text-left">
                            <tbody>
                              {parties
                                .filter(p => p.type === "SUPPLIER" || p.type === "BOTH")
                                .map((p) => {
                                  const bal = Math.abs(financialEngine.getPartyRunningBalance(p.code, ledgerLogs, parties));
                                  if (bal <= 0) return null;
                                  return (
                                    <tr key={p.code} className="border-b border-slate-100">
                                      <td className="py-1.5 font-bold font-mono">{p.code}</td>
                                      <td className="py-1.5 font-sans font-semibold text-slate-850">{p.name}</td>
                                      <td className="py-1.5 text-right font-mono text-slate-900 font-bold">PKR {bal.toLocaleString()}</td>
                                    </tr>
                                  );
                                })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  case "SALES_REGISTER":
                    return (
                      <>
                        <div className="flex justify-end mb-4">
                          <button 
                            onClick={() => {
                              const data = [
                                ["Invoice #", "Tax Date", "Customer Legal Name", "Discount", "GST 18%", "Grand Total"],
                                ...invoices.map(inv => [inv.invoiceNumber, inv.invoiceDate, inv.customerName, inv.discount, inv.gstAmount, inv.total])
                              ];
                              exportToExcel(data, "SalesRegister", "Sales Register");
                            }}
                            className="flex items-center gap-2 px-3 py-1 bg-emerald-600 text-white text-xs font-bold rounded cursor-pointer hover:bg-emerald-700"
                          >
                             <FileSpreadsheet className="w-3 h-3" /> Export to Excel
                          </button>
                        </div>
                        <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="border-b-2 border-slate-900 font-mono text-[9px] font-bold uppercase text-slate-700">
                            <th className="py-2.5 pr-2">Invoice #</th>
                            <th className="py-2.5 px-2">Tax Date</th>
                            <th className="py-2.5 px-2">Customer Legal Name</th>
                            <th className="py-2.5 px-2 text-right font-mono">Discount</th>
                            <th className="py-2.5 px-2 text-right font-mono">GST 18%</th>
                            <th className="py-2.5 pl-2 text-right font-mono">Grand Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-650 font-mono">
                          {invoices.map((inv) => (
                            <tr key={inv.invoiceNumber}>
                              <td className="py-2 pr-2 font-bold text-slate-800">{inv.invoiceNumber}</td>
                              <td className="py-2 px-2">{inv.invoiceDate}</td>
                              <td className="py-2 px-2 font-sans font-semibold text-slate-855">{inv.customerName}</td>
                              <td className="py-2 px-2 text-right">- PKR {inv.discount.toLocaleString()}</td>
                              <td className="py-2 px-2 text-right">PKR {inv.gstAmount.toLocaleString()}</td>
                              <td className="py-2 pl-2 text-right font-extrabold text-slate-955">PKR {inv.total.toLocaleString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      </>
                    );
                  case "PURCHASE_REGISTER":
                    return (
                      <>
                        <div className="flex justify-end mb-4">
                          <button 
                            onClick={() => {
                              const data = [
                                ["Purchase Ref", "Date", "Supplier Title", "Supplier Invoice #", "Subtotal", "Bill Total"],
                                ...purchases.map(p => [p.purchaseNumber, p.purchaseDate, p.supplierName, p.supplierInvoiceNo, p.subtotal, p.total])
                              ];
                              exportToExcel(data, "PurchaseRegister", "Purchase Register");
                            }}
                            className="flex items-center gap-2 px-3 py-1 bg-emerald-600 text-white text-xs font-bold rounded cursor-pointer hover:bg-emerald-700"
                          >
                             <FileSpreadsheet className="w-3 h-3" /> Export to Excel
                          </button>
                        </div>
                        <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="border-b-2 border-slate-900 font-mono text-[9px] font-bold uppercase text-slate-700">
                            <th className="py-2.5 pr-2">Purchase ID</th>
                            <th className="py-2.5 px-2">Date</th>
                            <th className="py-2.5 px-2">Supplier Title</th>
                            <th className="py-2.5 px-2 font-mono">Supplier Invoice</th>
                            <th className="py-2.5 px-2 text-right font-mono">Taxable Base</th>
                            <th className="py-2.5 pl-2 text-right font-mono">Bill Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-150 text-slate-600 font-mono">
                          {purchases.map((pb) => (
                            <tr key={pb.purchaseNumber}>
                              <td className="py-2 pr-2 font-bold text-slate-805">{pb.purchaseNumber}</td>
                              <td className="py-2 px-2">{pb.purchaseDate}</td>
                              <td className="py-3 px-2 font-sans font-semibold text-slate-850">{pb.supplierName}</td>
                              <td className="py-2 px-2">{pb.supplierInvoiceNo}</td>
                              <td className="py-2 px-2 text-right">PKR {pb.subtotal.toLocaleString()}</td>
                              <td className="py-2 pl-2 text-right font-bold text-slate-900">PKR {pb.total.toLocaleString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      </>
                    );
                  case "AGING_REPORT":
                    return (
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="border-b-2 border-slate-900 font-mono text-[9px] font-bold uppercase text-slate-700">
                            <th className="py-2.5 pr-2">Code</th>
                            <th className="py-2.5 px-2 font-sans">Customer Name</th>
                            <th className="py-2.5 px-2 text-right font-mono">Outstanding</th>
                            <th className="py-2.5 px-2 text-right font-mono">0-30 Days</th>
                            <th className="py-2.5 px-2 text-right font-mono">31-60 Days</th>
                            <th className="py-2.5 px-2 text-right font-mono">61-90 Days</th>
                            <th className="py-2.5 pl-2 text-right font-mono">90+ Days</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-655 font-mono">
                          {parties
                            .filter(p => p.type === "CUSTOMER" || p.type === "BOTH")
                            .map((p) => {
                              const outstanding = financialEngine.getPartyRunningBalance(p.code, ledgerLogs, parties);
                              if (outstanding <= 0) return null;

                              let current30 = 0;
                              let days31to60 = 0;
                              let days61to90 = 0;
                              let over90 = 0;

                              const now = new Date();
                              let invoiceDue = 0;

                              const customerInvoices = invoices.filter(inv => inv.customerCode === p.code);
                              customerInvoices.forEach(inv => {
                                const due = inv.netPayable - inv.amountPaid;
                                if (due > 0) {
                                  invoiceDue += due;
                                  const invDate = new Date(inv.invoiceDate);
                                  const diffTime = Math.abs(now.getTime() - invDate.getTime());
                                  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                                  
                                  if (diffDays <= 30) current30 += due;
                                  else if (diffDays <= 60) days31to60 += due;
                                  else if (diffDays <= 90) days61to90 += due;
                                  else over90 += due;
                                }
                              });

                              const remainingOutstanding = outstanding - invoiceDue;
                              if (remainingOutstanding > 0) {
                                 over90 += remainingOutstanding;
                              } else if (remainingOutstanding < 0) {
                                 let credit = -remainingOutstanding;
                                 if (over90 > 0) { const ded = Math.min(over90, credit); over90 -= ded; credit -= ded; }
                                 if (credit > 0 && days61to90 > 0) { const ded = Math.min(days61to90, credit); days61to90 -= ded; credit -= ded; }
                                 if (credit > 0 && days31to60 > 0) { const ded = Math.min(days31to60, credit); days31to60 -= ded; credit -= ded; }
                                 if (credit > 0 && current30 > 0) { const ded = Math.min(current30, credit); current30 -= ded; credit -= ded; }
                              }

                              return (
                                <tr key={p.code}>
                                  <td className="py-2 pr-2 font-bold text-slate-805">{p.code}</td>
                                  <td className="py-2 px-2 font-sans font-semibold text-slate-800">{p.name}</td>
                                  <td className="py-2 px-2 text-right font-extrabold text-slate-900">PKR {outstanding.toLocaleString()}</td>
                                  <td className="py-2 px-2 text-right">PKR {current30.toLocaleString()}</td>
                                  <td className="py-2 px-2 text-right">PKR {days31to60.toLocaleString()}</td>
                                  <td className="py-2 px-2 text-right">PKR {days61to90.toLocaleString()}</td>
                                  <td className="py-2 pl-2 text-right font-bold text-rose-700">PKR {over90.toLocaleString()}</td>
                                </tr>
                              );
                            })}
                        </tbody>
                      </table>
                    );
                  case "FBR_TAX_SUMMARY":
                    return (
                      <div className="space-y-6 font-sans p-6">
                        <h3 className="text-xl font-black text-blue-900 tracking-wide">FBR Sales Tax Summary</h3>
                        <p className="text-xs text-slate-500 font-mono">Period: {startDate} to {endDate}</p>
                        
                        <div className="grid grid-cols-2 gap-4">
                          <div className="p-4 bg-emerald-50 rounded-lg">
                            <span className="block text-xs font-bold text-emerald-800">Total Output Tax (18%)</span>
                            <span className="text-2xl font-black text-emerald-900">PKR {fbrData.totalOutputGst.toLocaleString()}</span>
                          </div>
                          <div className="p-4 bg-rose-50 rounded-lg">
                            <span className="block text-xs font-bold text-rose-800">Total Input Tax (Purchases)</span>
                            <span className="text-2xl font-black text-rose-900">PKR {fbrData.totalInputGst.toLocaleString()}</span>
                          </div>
                        </div>
                        <div className="p-4 bg-blue-50 rounded-lg">
                          <span className="block text-xs font-bold text-blue-800">Net Tax Liability</span>
                          <span className="text-2xl font-black text-blue-900">PKR {fbrData.netTaxLiability.toLocaleString()}</span>
                        </div>
                      </div>
                    );

                  case "FY_SUMMARY":
                    return (
                      <div className="space-y-6 font-sans p-6">
                        <h3 className="text-xl font-black text-blue-900">Export Fiscal Year Report</h3>
                        <p className="text-sm text-slate-600">Export all journal entries, invoices, and purchases for the selected fiscal year.</p>
                        <button
                          onClick={() => {
                            const doc = new jsPDF();
                            doc.text("Fiscal Year Summary Report", 14, 15);
                            const invoiceRows = invoices.map(i => [i.invoiceNumber, i.total.toLocaleString()]);
                            const purchaseRows = purchases.map(p => [p.purchaseNumber, p.total.toLocaleString()]);
                            const journalRows = ledgerLogs.map(l => [l.referenceNo, l.debit.toLocaleString(), l.credit.toLocaleString()]);
                            
                            autoTable(doc, { head: [["Number", "Total"]], body: invoiceRows, startY: 20, theme: 'striped' });
                            autoTable(doc, { head: [["Number", "Total"]], body: purchaseRows, theme: 'striped' });
                            autoTable(doc, { head: [["Ref", "Debit", "Credit"]], body: journalRows, theme: 'striped' });
                            doc.save("FY_Summary_Report.pdf");
                          }}
                          className="px-6 py-3 bg-blue-700 text-white font-bold rounded-lg cursor-pointer hover:bg-blue-800"
                        >
                          Download Summary PDF
                        </button>
                      </div>
                    );
                  
                  case "CUSTOMER_LEDGER":
                    return (
                      <div className="space-y-6 font-sans p-6">
                        <h3 className="text-xl font-black text-blue-900 tracking-wide">Customer Ledger</h3>
                        <div>
                          <label className="block text-xs font-bold text-slate-500 mb-1">Select Customer</label>
                          <select 
                            value={filterParty} 
                            onChange={(e) => setFilterParty(e.target.value)}
                            className="w-full text-xs p-2 border rounded"
                          >
                            <option value="">Select a customer...</option>
                            {parties.filter(p => p.type === 'CUSTOMER' || p.type === 'BOTH').map(p => (
                              <option key={p.code} value={p.name}>{p.name}</option>
                            ))}
                          </select>
                        </div>
                        {filterParty && (
                          <div className="border rounded-lg overflow-hidden">
                            <table className="min-w-full text-xs">
                              <thead className="bg-slate-100 text-slate-700 font-bold font-mono">
                                <tr>
                                  <th className="p-2 text-left">Date</th>
                                  <th className="p-2 text-left">Ref Number</th>
                                  <th className="p-2 text-left">Description</th>
                                  <th className="p-2 text-right">Debit</th>
                                  <th className="p-2 text-right">Credit</th>
                                  <th className="p-2 text-right">Running Balance</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y font-mono">
                                {(() => {
                                  let balance = 0;
                                  const history: any[] = [];
                                  
                                  // Simplified logic as requested
                                  invoices.filter(i => i.customerName === filterParty).forEach(i => {
                                    balance += i.total;
                                    history.push({ date: i.invoiceDate, ref: i.invoiceNumber, desc: "Invoice", debit: i.total, credit: 0, balance });
                                  });
                                  receipts.filter(r => r.partyName === filterParty).forEach(r => {
                                    balance -= r.amount;
                                    history.push({ date: r.voucherDate, ref: r.voucherNumber, desc: "Receipt", debit: 0, credit: r.amount, balance });
                                  });
                                  
                                  return history.sort((a,b) => a.date.localeCompare(b.date)).map((h, idx) => (
                                    <tr key={idx}>
                                      <td className="p-2">{h.date}</td>
                                      <td className="p-2">{h.ref}</td>
                                      <td className="p-2">{h.desc}</td>
                                      <td className="p-2 text-right">{h.debit.toLocaleString()}</td>
                                      <td className="p-2 text-right">{h.credit.toLocaleString()}</td>
                                      <td className="p-2 text-right font-bold">{h.balance.toLocaleString()}</td>
                                    </tr>
                                  ));
                                })()}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );

                  default:
                    return <div className="text-center py-6">Select an operational audit module tab to output details.</div>;
                }
              })()}

            {/* Bottom standard signatures */}
            {settings.showSignatureLine !== false && (
              <div className="pt-16 border-t font-mono text-[8px] text-slate-400 uppercase tracking-widest grid grid-cols-2 gap-8 select-none mt-12 signature-block-row">
                <div className="space-y-4">
                  <div className="w-full border-b border-slate-200 h-6 flex items-end justify-start">
                    <span className="font-serif italic text-blue-800 font-bold text-xs tracking-wider select-none translate-y-1.5 leading-none pl-2">
                      ✍️ {currentUsername || "Auditor"}
                    </span>
                  </div>
                  <span>Prepared &amp; Verified By Auditor</span>
                </div>
                <div className="space-y-4 text-right">
                  <div className="w-full border-b border-slate-200 h-6 flex items-end justify-end">
                    <span className="font-serif italic text-rose-800 font-bold text-xs tracking-wider select-none translate-y-1.5 leading-none pr-6">
                      ✍️ {settings.ownerName || "Director Accounts"}
                    </span>
                  </div>
                  <span className="pr-4">Management Authorized Sign-off</span>
                </div>
              </div>
            )}
            </div>
          </div>
        </PrintPreviewModal>
      )}

      {/* MANUAL JOURNAL ENTRY MODAL */}
      {showManualJournalModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-100 max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white p-4 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-sm tracking-tight">Manual General Journal Adjustment</h3>
                <p className="text-[10px] text-slate-400 font-mono">Book balanced debit/credit accounting entries</p>
              </div>
              <button
                type="button"
                className="text-slate-400 hover:text-white transition cursor-pointer"
                onClick={() => setShowManualJournalModal(false)}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveManualJournal} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1 font-mono">Entry Date *</label>
                  <input
                    type="date"
                    required
                    value={manualJeDate}
                    onChange={(e) => setManualJeDate(e.target.value)}
                    className="w-full text-xs p-2 border border-slate-200 bg-white rounded-lg focus:ring-1 focus:ring-blue-700 text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1 font-mono">Adjustment Value (PKR) *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={manualJeAmount || ""}
                    onChange={(e) => setManualJeAmount(Number(e.target.value))}
                    placeholder="e.g. 50000"
                    className="w-full text-xs p-2 border border-slate-200 bg-white rounded-lg focus:ring-1 focus:ring-blue-700 text-slate-800 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1 font-mono font-bold">Debit (Dr) Account *</label>
                  <select
                    value={manualJeDebitAccount}
                    onChange={(e) => setManualJeDebitAccount(e.target.value)}
                    className="w-full text-xs p-2 border border-slate-200 bg-white rounded-lg focus:ring-1 focus:ring-blue-700 text-slate-800 font-mono"
                  >
                    <option value="EXPENSE">EXPENSE - Operating Expenses</option>
                    <option value="PURCHASES">PURCHASES - Raw Resource Procurement</option>
                    <option value="RECEIVABLES">RECEIVABLES - Trade Receivables</option>
                    <option value="CASH">CASH - Physical Vault Balance</option>
                    <option value="BANK">BANK - Meezan Bank Account</option>
                    <option value="TAX">TAX - Sales Tax / WHT Liabilities</option>
                    <option value="SALES">SALES - Sales Revenue Credit</option>
                    <option value="PAYABLES">PAYABLES - Trade Payables</option>
                    <option value="EQUITY">EQUITY - Shareholders Reserves</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1 font-mono font-bold font-bold">Credit (Cr) Account *</label>
                  <select
                    value={manualJeCreditAccount}
                    onChange={(e) => setManualJeCreditAccount(e.target.value)}
                    className="w-full text-xs p-2 border border-slate-200 bg-white rounded-lg focus:ring-1 focus:ring-blue-700 text-slate-800 font-mono"
                  >
                    <option value="CASH">CASH - Physical Vault Balance</option>
                    <option value="BANK">BANK - Meezan Bank Account</option>
                    <option value="SALES">SALES - Sales Revenue Credit</option>
                    <option value="PAYABLES">PAYABLES - Trade Payables</option>
                    <option value="RECEIVABLES">RECEIVABLES - Trade Receivables</option>
                    <option value="TAX">TAX - Sales Tax / WHT Liabilities</option>
                    <option value="EXPENSE">EXPENSE - Operating Expenses</option>
                    <option value="PURCHASES">PURCHASES - Raw Resource Procurement</option>
                    <option value="EQUITY">EQUITY - Shareholders Reserves</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1 font-mono">Journal Entry Narration / Remarks *</label>
                <textarea
                  required
                  rows={2}
                  value={manualJeDescription}
                  onChange={(e) => setManualJeDescription(e.target.value)}
                  placeholder="e.g. Balance adjustments, inventory corrections..."
                  className="w-full text-xs p-2 border border-slate-200 bg-white rounded-lg focus:ring-1 focus:ring-blue-700 text-slate-800"
                ></textarea>
                <div className="mt-1.5 flex flex-wrap gap-1 items-center">
                  <span className="text-[9px] text-slate-400 font-bold uppercase mr-1">Templates:</span>
                  {['Normal Sale', 'Damaged Item', 'Return of Goods', 'Adjusting Entry'].map(temp => (
                    <button
                      key={temp}
                      type="button"
                      onClick={() => setManualJeDescription(temp)}
                      className="px-1.5 py-0.5 text-[9px] font-semibold bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 rounded transition cursor-pointer"
                    >
                      {temp}
                    </button>
                  ))}
                </div>
              </div>

              {manualJeDebitAccount === manualJeCreditAccount && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 text-[10px] font-bold rounded-lg font-mono">
                  ❌ ERROR: Balanced credit and debit legs must bind to different account classifications.
                </div>
              )}

              <div className="pt-4 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowManualJournalModal(false)}
                  className="px-4 py-2 text-xs border border-slate-200 hover:bg-slate-50 rounded-lg text-slate-500 transition font-bold select-none cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={manualJeDebitAccount === manualJeCreditAccount || manualJeAmount <= 0}
                  className="px-4 py-2 text-xs bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg transition font-bold select-none cursor-pointer"
                >
                  Book Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

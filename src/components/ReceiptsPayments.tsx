/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { 
  DollarSign, 
  Plus, 
  Trash2, 
  Printer, 
  ChevronLeft, 
  Eye, 
  Search, 
  ClipboardCheck, 
  Briefcase, 
  CheckCircle, 
  X, 
  AlertCircle 
} from "lucide-react";
import { ReceiptPayment, Invoice, Party } from "../types";
import { ERPDataState } from "../utils/excelExporter";
import CompanyLogo from "./CompanyLogo";
import { QRCodeSVG } from "qrcode.react";
import QuickAddPartyModal from "./QuickAddPartyModal";

interface ReceiptsPaymentsProps {
  state: ERPDataState;
  onSaveReceipt: (receipt: ReceiptPayment) => void;
  onClearWhtScenarioA: (invoiceNo: string, certificateNo: string, certificateDate: string) => void;
  onAddAuditLog: (action: string, s: string) => void;
  onAddParty?: (party: Party) => void;
  isQuickAction?: boolean;
  onCloseQuickAction?: () => void;
  isReadOnly?: boolean;
  currentUsername?: string;
}

export default function ReceiptsPayments({ state, onSaveReceipt, onClearWhtScenarioA, onAddAuditLog, onAddParty, isQuickAction, onCloseQuickAction, isReadOnly, currentUsername }: ReceiptsPaymentsProps) {
  const { receipts, parties, invoices, settings } = state;

  const [viewMode, setViewMode] = useState<"LIST" | "CREATE" | "PRINT" | "WHT_MANAGER" | "BANK_RECON">(isQuickAction ? "CREATE" : "LIST");
  const [selectedPrintReceipt, setSelectedPrintReceipt] = useState<ReceiptPayment | null>(null);
  const [isAddPartyModalOpen, setIsAddPartyModalOpen] = useState(false);

  // Form states
  const [partyCode, setPartyCode] = useState("");
  const [partyType, setPartyType] = useState<"CUSTOMER" | "SUPPLIER">("CUSTOMER");
  const [voucherDate, setVoucherDate] = useState(new Date().toISOString().split("T")[0]);
  const [paymentMode, setPaymentMode] = useState<"CASH" | "BANK">("BANK");
  const [referenceNo, setReferenceNo] = useState(""); // cheque or tran ref ID
  const [remarks, setRemarks] = useState("");
  const [receiptType, setReceiptType] = useState<"RECEIPT" | "PAYMENT">("RECEIPT");

  // Dynamic WHT inputs (Scenario B)
  const [isWhtDeducted, setIsWhtDeducted] = useState(false);
  const [deductedWhtAmount, setDeductedWhtAmount] = useState(0);
  const [whtCertNo, setWhtCertNo] = useState("");
  const [whtCertDate, setWhtCertDate] = useState("");

  // Invoice Allocation Grid mapping
  const [allocatedInvoices, setAllocatedInvoices] = useState<{ [invoiceNo: string]: number }>({});

  // WHT Scenario A quick clearing states
  const [selectedPendingInvoice, setSelectedPendingInvoice] = useState<string>("");
  const [quickCertNo, setQuickCertNo] = useState("");
  const [quickCertDate, setQuickCertDate] = useState("");

  // Error logging
  const [errors, setErrors] = useState<string[]>([]);

  const activeParties = parties.filter((p) => p.type === (receiptType === "RECEIPT" ? "CUSTOMER" : "SUPPLIER") || p.type === "BOTH");

  // Filter invoices for selected customer that are unpaid or partial
  const clientOutstandingInvoices = invoices.filter(
    (i) => i.customerCode === partyCode && (i.status === "UNPAID" || i.status === "PARTIAL")
  );

  const generateNextVoucherNumber = (): string => {
    const defaultPrefix = settings.receiptPrefix; // RV-2026
    const numericVouchers = receipts
      .filter((r) => r.voucherNumber.startsWith(defaultPrefix))
      .map((r) => {
        const parts = r.voucherNumber.split("-");
        const num = Number(parts[parts.length - 1]);
        return isNaN(num) ? 0 : num;
      });

    const maxNum = numericVouchers.length > 0 ? Math.max(...numericVouchers) : 0;
    const nextNum = maxNum + 1;
    return `${defaultPrefix}-${String(nextNum).padStart(6, "0")}`;
  };

  const handleAllocationChange = (invNo: string, amt: number) => {
    setAllocatedInvoices({
      ...allocatedInvoices,
      [invNo]: amt
    });
  };

  const calculateTotalAllocated = (): number => {
    return Object.keys(allocatedInvoices).reduce((sum, key) => sum + (allocatedInvoices[key] || 0), 0);
  };

  const handleSaveReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    const saveErrors: string[] = [];

    const totalAllocated = calculateTotalAllocated();

    if (!partyCode) saveErrors.push("Please select a counterparty Customer or Supplier");
    if (totalAllocated <= 0) saveErrors.push("Please allocate some non-zero cash amount to invoices");
    if (!referenceNo.trim()) saveErrors.push("Please supply a Reference Code (Bank transfer reference, cheque number, or deposit code)");

    if (receiptType === "RECEIPT" && isWhtDeducted) {
      if (deductedWhtAmount <= 0) saveErrors.push("Withheld tax amount must be greater than zero in Scenario B");
      if (!whtCertNo.trim()) saveErrors.push("Please supply the withholding tax certificate number");
      if (!whtCertDate) saveErrors.push("Please provide the tax certificate date");
    }

    if (saveErrors.length > 0) {
      setErrors(saveErrors);
      onAddAuditLog("Data Validation Error", `Failed to save voucher receipt: ${saveErrors.join("; ")}`);
      return;
    }

    const selectedPartyObj = parties.find((p) => p.code === partyCode);
    if (!selectedPartyObj) return;

    const vCode = generateNextVoucherNumber();

    // In Scenario B (Withheld at time of receipt), the actual physical cash received will be:
    // Total Allocated - Deducted WHT
    const netCashAmount = receiptType === "RECEIPT" && isWhtDeducted 
      ? Math.max(0, totalAllocated - deductedWhtAmount) 
      : totalAllocated;

    const allocationList = Object.keys(allocatedInvoices)
      .filter((k) => allocatedInvoices[k] > 0)
      .map((k) => ({
        invoiceNumber: k,
        allocatedAmount: allocatedInvoices[k]
      }));

    const payload: ReceiptPayment = {
      voucherNumber: vCode,
      voucherDate,
      partyCode,
      partyName: selectedPartyObj.name,
      type: receiptType,
      paymentMode,
      referenceNo: referenceNo.trim(),
      amount: netCashAmount,
      allocations: allocationList,
      remarks: remarks.trim() + (isWhtDeducted ? ` [Scenario B: WHT ${deductedWhtAmount} PKR deducted, Cert No: ${whtCertNo}]` : ""),
      storedWhtAdjustment: receiptType === "RECEIPT" && isWhtDeducted ? {
        invoiceNo: allocationList[0]?.invoiceNumber || "",
        deductedAmount: deductedWhtAmount,
        certNo: whtCertNo,
        certDate: whtCertDate
      } : undefined
    };

    onSaveReceipt(payload);
    onAddAuditLog(
      "Create Voucher Entry",
      `Logged Book Voucher ${vCode} (${receiptType}) for ${selectedPartyObj.name}. Net Cash: PKR ${netCashAmount.toLocaleString()}. Allocs: PKR ${totalAllocated.toLocaleString()}`
    );

    setSelectedPrintReceipt(payload);
    setViewMode("PRINT");

    // Reset Form
    setPartyCode("");
    setReferenceNo("");
    setAllocatedInvoices({});
    setRemarks("");
    setIsWhtDeducted(false);
    setDeductedWhtAmount(0);
    setWhtCertNo("");
    setWhtCertDate("");
    setErrors([]);
  };

  // Scenario A quick clearing Action
  const handleClearWhtA = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPendingInvoice) {
      alert("Please select a pending invoice");
      return;
    }
    if (!quickCertNo.trim() || !quickCertDate) {
      alert("Please supply Certificate details");
      return;
    }

    onClearWhtScenarioA(selectedPendingInvoice, quickCertNo.trim(), quickCertDate);
    onAddAuditLog(
      "Withholding Tax Cleared",
      `Tax certificate ${quickCertNo} recorded for invoice ${selectedPendingInvoice}. WHT changed to Cleared (Scenario A).`
    );

    alert(`Receipt success! WHT certificate updated for invoice ${selectedPendingInvoice}.`);
    
    // Reset clearing fields
    setSelectedPendingInvoice("");
    setQuickCertNo("");
    setQuickCertDate("");
    setViewMode("LIST");
  };

  return (
    <div id="receipts-payments-root" className="space-y-6">
      {/* ACTIONS TAB HEADER ROW */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b pb-4 gap-4 select-none">
        <div>
          <h1 className="text-2xl font-bold text-slate-855 tracking-tight">Voucher Cash Bank Ledger</h1>
          <p className="text-sm text-slate-500 font-sans mt-0.5">Process customer payments, Supplier clearings, and WHT adjustments (Scenario A / B)</p>
        </div>
        {!isReadOnly && (
          <div className="flex gap-2 font-sans text-xs">
            <button
              onClick={() => setViewMode("BANK_RECON")}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold cursor-pointer transition shadow-sm"
            >
              Bank Reconciliation
            </button>
            <button
              onClick={() => setViewMode("WHT_MANAGER")}
              className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 rounded-lg font-bold cursor-pointer transition shadow-sm"
            >
              Manage Pending WHT Certs
            </button>
            <button
              id="btn-create-receipt"
              onClick={() => {
                setReceiptType("RECEIPT");
                setViewMode("CREATE");
              }}
              className="bg-emerald-700 hover:bg-emerald-800 text-white rounded px-4 py-2 font-semibold transition cursor-pointer shadow-sm"
            >
              Receive Client Cash
            </button>
            <button
              id="btn-create-payment"
              onClick={() => {
                setReceiptType("PAYMENT");
                setViewMode("CREATE");
              }}
              className="bg-rose-700 hover:bg-rose-800 text-white rounded px-4 py-2 font-semibold transition cursor-pointer shadow-sm"
            >
              Issue Vendor Payment
            </button>
          </div>
        )}
      </div>

      {/* VIEW 1: VOUCHERS REGISTRIES */}
      {viewMode === "LIST" && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto shadow-sm font-sans">
          <table className="min-w-full text-xs text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-400 font-mono text-[11px] uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Voucher Reference</th>
                <th className="px-4 py-3">Booking Date</th>
                <th className="px-4 py-3">Counterparty</th>
                <th className="px-4 py-3">Transaction Class</th>
                <th className="px-4 py-3">Account Mode</th>
                <th className="px-4 py-3">Transaction Reference</th>
                <th className="px-4 py-3 text-right">Net Cash Received / Paid</th>
                <th className="px-4 py-3 text-center">Print A4</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-600">
              {receipts.length > 0 ? (
                receipts.map((r) => (
                  <tr key={r.voucherNumber} className="hover:bg-blue-50/50 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-slate-800">{r.voucherNumber}</td>
                    <td className="px-4 py-3 font-mono">{r.voucherDate}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800">{r.partyName}</div>
                      <span className="text-[10px] text-slate-400 font-mono">Code: {r.partyCode}</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <span className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded ${r.type === 'RECEIPT' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-rose-50 text-rose-700 border border-rose-100'}`}>
                        {r.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-500">{r.paymentMode}</td>
                    <td className="px-4 py-3 font-mono text-xs max-w-xs truncate" title={r.referenceNo}>{r.referenceNo}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-slate-800">PKR {r.amount.toLocaleString()}</td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => {
                          setSelectedPrintReceipt(r);
                          setViewMode("PRINT");
                        }}
                        className="px-3 py-1 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs rounded transition flex items-center gap-1 cursor-pointer mx-auto font-medium"
                      >
                        <Eye className="w-3.5 h-3.5" /> Render
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400 italic font-mono text-xs">
                    No transactions currently cataloged. Click Receive/Pay Cash to build accounts.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {viewMode === "BANK_RECON" && (
        <div className="bg-white p-6 border rounded-lg shadow-sm">
            <h2 className="text-lg font-bold mb-4">Bank Reconciliation</h2>
            <p>This feature will allow statement uploading or manual transaction ticking.</p>
            <button onClick={() => setViewMode("LIST")} className="mt-4 px-4 py-2 bg-slate-200 rounded">Back</button>
        </div>
      )}

      {/* VIEW 2: NEW RECEIPT VOUCHER */}
      {viewMode === "CREATE" && (
        <form onSubmit={handleSaveReceipt} className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
          <div className="p-4 bg-white border-b border-slate-200 flex justify-between items-center bg-slate-100">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode("LIST")}
                className="p-1 hover:bg-slate-100 rounded text-slate-500"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <h2 className="font-bold text-slate-800 text-sm tracking-wide uppercase">
                Process New {receiptType === "RECEIPT" ? "Customer Cash Collection" : "Supplier Payment bill"}
              </h2>
            </div>
            <span className="text-xs font-mono font-bold text-slate-500 bg-slate-200 rounded px-2.5 py-1">
              AUTO-NUMBER: {generateNextVoucherNumber()}
            </span>
          </div>

          <div className="p-6 space-y-6 font-sans">
            {errors.length > 0 && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded text-rose-700 text-xs font-semibold flex items-center gap-1.5 shadow-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errors[0]}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="md:col-span-2">
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-semibold text-slate-500 uppercase">Choose Counterparty Master *</label>
                  {onAddParty && (
                    <button
                      type="button"
                      onClick={() => setIsAddPartyModalOpen(true)}
                      className="text-[10px] font-bold text-blue-800 hover:text-blue-900 flex items-center gap-0.5 cursor-pointer"
                    >
                      + Quick Add
                    </button>
                  )}
                </div>
                <select
                  value={partyCode}
                  onChange={(e) => setPartyCode(e.target.value)}
                  className="w-full text-xs p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700 font-semibold"
                  required
                >
                  <option value="">-- Choose Party --</option>
                  {activeParties.map((p) => (
                    <option key={p.code} value={p.code}>
                      [{p.code}] {p.name} (City: {p.city})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Booking Date *</label>
                <input
                  type="date"
                  value={voucherDate}
                  onChange={(e) => setVoucherDate(e.target.value)}
                  className="w-full text-xs font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Clearance Mode *</label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value as any)}
                  className="w-full text-xs p-2 border bg-white rounded"
                >
                  <option value="BANK">BANK BOOK (Direct Transfer / Cheque)</option>
                  <option value="CASH">CASH BOOK (Cash in Hand Vault)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase font-mono">Cheque Info / Bank Trf Ref Number *</label>
                <input
                  type="text"
                  placeholder="e.g. Meezan Cheque Code 8832101 or Bank transfer ID TR-99321"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  className="w-full text-xs p-2.5 border bg-white rounded font-mono"
                  required
                />
              </div>

              {/* Dynamic WHT Deductions activator for customers Scenario B */}
              {receiptType === "RECEIPT" ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">WHT Withheld? (Scenario B)</label>
                  <select
                    value={isWhtDeducted ? "YES" : "NO"}
                    onChange={(e) => setIsWhtDeducted(e.target.value === "YES")}
                    className="w-full text-xs p-2 border bg-white rounded font-bold text-slate-700"
                  >
                    <option value="NO">Scenario A (Paid in Full / Cert Pending)</option>
                    <option value="YES">Scenario B (Customer Deducted WHT Now)</option>
                  </select>
                </div>
              ) : (
                <div></div>
              )}
            </div>

            {/* If Scenario B is active, show cert field entries */}
            {receiptType === "RECEIPT" && isWhtDeducted && (
              <div className="p-4 bg-blue-50/50 border border-blue-200 rounded-lg grid grid-cols-3 gap-4 font-sans text-xs">
                <div>
                  <label className="block text-xs font-semibold text-blue-900 mb-1 uppercase">Deducted WHT PKR *</label>
                  <input
                    type="number"
                    value={deductedWhtAmount}
                    onChange={(e) => setDeductedWhtAmount(Number(e.target.value))}
                    className="w-full font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  />
                  <span className="text-[10px] text-blue-600 block mt-1">Rule basis: 5.5% of Invoice base</span>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-blue-900 mb-1 uppercase">WHT Certificate Code No. *</label>
                  <input
                    type="text"
                    placeholder="WHT-xxxxx"
                    value={whtCertNo}
                    onChange={(e) => setWhtCertNo(e.target.value)}
                    className="w-full font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-blue-900 mb-1 uppercase">Certificate Issued date *</label>
                  <input
                    type="date"
                    value={whtCertDate}
                    onChange={(e) => setWhtCertDate(e.target.value)}
                    className="w-full font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  />
                </div>
              </div>
            )}

            {/* INVOICES OUTSTANDING LISTS ALLOCATIONS GRID */}
            {partyCode && (
              <div className="p-4 bg-slate-50 border rounded-lg space-y-3 font-sans text-xs">
                <span className="font-bold text-slate-700 block text-xs tracking-wider uppercase font-mono">Invoice Allocation ledger ledger</span>
                {clientOutstandingInvoices.length > 0 ? (
                  <div className="border bg-white rounded overflow-x-auto">
                    <table className="min-w-full text-xs text-left">
                      <thead className="bg-[#1B365D] text-white font-mono uppercase text-[9px]">
                        <tr>
                          <th className="px-3 py-2">Invoice Code No.</th>
                          <th className="px-3 py-2">Invoice Date</th>
                          <th className="px-3 py-2 text-right">Invoiced Gross</th>
                          <th className="px-3 py-2 text-right">WHT withheld</th>
                          <th className="px-3 py-2 text-right">Settled Count</th>
                          <th className="px-3 py-2 text-right">Current Outstanding</th>
                          <th className="px-3 py-2 text-center w-36">Apply Cash allocations PKR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y text-slate-600 font-mono">
                        {clientOutstandingInvoices.map((inv) => {
                          const whtVal = inv.whtAmount;
                          const currentOutstanding = inv.total - inv.amountPaid;
                          return (
                            <tr key={inv.invoiceNumber} className="hover:bg-slate-50/50">
                              <td className="px-3 py-2 font-bold font-mono text-slate-800">{inv.invoiceNumber}</td>
                              <td className="px-3 py-2">{inv.invoiceDate}</td>
                              <td className="px-3 py-2 text-right">PKR {inv.total.toLocaleString()}</td>
                              <td className="px-3 py-2 text-right text-indigo-600">PKR {whtVal.toLocaleString()} (Pending)</td>
                              <td className="px-3 py-2 text-right">PKR {inv.amountPaid.toLocaleString()}</td>
                              <td className="px-3 py-2 text-right font-bold text-amber-700">PKR {currentOutstanding.toLocaleString()}</td>
                              <td className="px-3 py-2 text-center">
                                <input
                                  type="number"
                                  value={allocatedInvoices[inv.invoiceNumber] || ""}
                                  onChange={(e) => handleAllocationChange(inv.invoiceNumber, Number(e.target.value))}
                                  placeholder="0.00"
                                  className="w-28 text-right font-mono border rounded p-1 text-xs bg-lime-50/30 text-lime-900 border-lime-300 font-bold"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-4 text-center bg-white border rounded text-slate-400 italic font-mono text-xs">
                    No outstanding unpaid invoices tracked for this counterparty.
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Particulars Memo / narration</label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. Received partial clearings, outstanding balances..."
                  className="w-full text-xs p-2.5 border bg-white rounded focus:ring-1 focus:ring-blue-700 text-slate-800"
                />
                <div className="mt-1 flex flex-wrap gap-1 items-center">
                  <span className="text-[9px] text-slate-400 font-bold uppercase mr-1">Templates:</span>
                  {['Normal Sale', 'Damaged Item', 'Return of Goods', 'Adjusting Entry'].map(temp => (
                    <button
                      key={temp}
                      type="button"
                      onClick={() => setRemarks(temp)}
                      className="px-1.5 py-0.5 text-[9px] font-semibold bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 rounded transition cursor-pointer"
                    >
                      {temp}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Tally blocks */}
              <div className="bg-slate-50 border rounded-lg p-4 font-mono text-xs space-y-1">
                <div className="flex justify-between text-slate-600">
                  <span>Gross invoices allocations amount:</span>
                  <span className="font-bold">PKR {calculateTotalAllocated().toLocaleString()}</span>
                </div>
                {receiptType === "RECEIPT" && isWhtDeducted && (
                  <div className="flex justify-between text-indigo-700 font-bold">
                    <span>Withholding Tax adjustment (Scenario B):</span>
                    <span>- PKR {deductedWhtAmount.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-sans font-black text-slate-900 pt-2 border-t mt-1">
                  <span>Physically Received / Issued Cash:</span>
                  <span>PKR {((receiptType === "RECEIPT" && isWhtDeducted) ? Math.max(0, calculateTotalAllocated() - deductedWhtAmount) : calculateTotalAllocated()).toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 bg-slate-50 border-t flex justify-end gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => isQuickAction ? onCloseQuickAction?.() : setViewMode("LIST")}
              className="px-4 py-2 border rounded hover:bg-slate-100 text-slate-500 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-800 hover:bg-blue-900 text-white rounded cursor-pointer"
            >
              Save Voucher and Render A4
            </button>
          </div>
        </form>
      )}

      {/* VIEW 3: PRINTABLE CASH BANK RECEIPT VOUCHER */}
      {viewMode === "PRINT" && selectedPrintReceipt && (
        <div className="space-y-4 font-sans text-slate-800">
          <div className="flex justify-between items-center bg-slate-100 p-3 rounded-lg border print:hidden select-none">
            <button
              onClick={() => setViewMode("LIST")}
              className="px-3 py-1.5 border bg-white hover:bg-slate-50 text-xs rounded text-slate-700 font-semibold cursor-pointer"
            >
              Back to Vouchers Registry
            </button>
            <button
              onClick={() => window.confirm('Are you sure you want to print this document?') && window.print()}
              className="px-4 py-1.5 bg-blue-800 hover:bg-blue-900 text-white text-xs rounded transition font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" /> Print Voucher Recpt (A4 format)
            </button>
          </div>

          <div className="bg-white border p-8 shadow-sm max-w-3xl mx-auto rounded-lg printing-layout relative font-sans">
            <div className="flex justify-between border-b pb-6 gap-6 items-start">
              <div>
                <CompanyLogo className="h-12" logoDataUrl={settings.logoDataUrl} />
                <p className="text-xs text-slate-500 mt-3">{settings.address}</p>
              </div>

              <div className="flex justify-between items-start gap-4">
                <div className="text-right space-y-1">
                  <span className="bg-[#1B365D]/10 text-[#1B365D] font-extrabold text-xs px-2.5 py-1 rounded tracking-widest block uppercase text-center border select-none">
                    {selectedPrintReceipt.type} VOUCHER
                  </span>
                  <div className="text-xs font-mono text-slate-600 pt-2">
                    <p><strong>Voucher ref Code:</strong> {selectedPrintReceipt.voucherNumber}</p>
                    <p><strong>Voucher Date:</strong> {selectedPrintReceipt.voucherDate}</p>
                  </div>
                </div>
                <div className="flex flex-col items-center justify-center shrink-0 border border-slate-200 p-1.5 rounded bg-white w-20">
                  <QRCodeSVG 
                    value={`${state.settings.companyName || 'Company'}: Verify ${selectedPrintReceipt.type} ${selectedPrintReceipt.voucherNumber}\nParty: ${selectedPrintReceipt.partyName}\nAmount: PKR ${selectedPrintReceipt.amount.toLocaleString()}`}
                    size={64}
                    level="L"
                    includeMargin={false}
                  />
                  <span className="text-[7px] text-slate-400 font-bold uppercase mt-1 text-center tracking-widest leading-none block whitespace-nowrap">QR<br/>Verify</span>
                </div>
              </div>
            </div>

            {/* Recipient details */}
            <table className="min-w-full text-xs text-left font-mono border-b pb-6 mt-6 border-slate-200">
              <tbody className="divide-y space-y-2">
                <tr>
                  <td className="py-2 text-slate-400 font-sans uppercase">Counterparty Title:</td>
                  <td className="py-2 text-slate-900 font-bold font-sans text-sm">{selectedPrintReceipt.partyName} ({selectedPrintReceipt.partyCode})</td>
                </tr>
                <tr>
                  <td className="py-2 text-slate-400 font-sans uppercase">Financial Book Mode:</td>
                  <td className="py-2 uppercase font-sans font-semibold">{selectedPrintReceipt.paymentMode} BOOK</td>
                </tr>
                <tr>
                  <td className="py-2 text-slate-400 font-sans uppercase">Cheque/Bank Transfer ref:</td>
                  <td className="py-2 font-bold">{selectedPrintReceipt.referenceNo}</td>
                </tr>
                <tr>
                  <td className="py-2 text-slate-400 font-sans uppercase">Memo Particulars:</td>
                  <td className="py-2 font-sans italic text-slate-600 font-medium">"{selectedPrintReceipt.remarks}"</td>
                </tr>
              </tbody>
            </table>

            {/* Allocation tables summaries */}
            <div className="rounded-lg border overflow-hidden mt-6 text-xs font-sans">
              <table className="min-w-full text-[11px] text-left">
                <thead className="bg-[#1B365D] text-white font-mono uppercase text-[9px]">
                  <tr>
                    <th className="px-3 py-2">Allocated Invoice reference No</th>
                    <th className="px-3 py-2 text-right">Settled Allocation amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-slate-600 font-mono">
                  {selectedPrintReceipt.allocations.map((a) => (
                    <tr key={a.invoiceNumber}>
                      <td className="px-3 py-2 font-bold font-mono text-slate-800">{a.invoiceNumber}</td>
                      <td className="px-3 py-2 text-right">PKR {a.allocatedAmount.toLocaleString()}</td>
                    </tr>
                  ))}
                  {selectedPrintReceipt.storedWhtAdjustment && (
                    <tr className="bg-blue-50/50">
                      <td className="px-3 py-2 font-mono text-indigo-700">WHT Withholding deduction (Scenario B) for {selectedPrintReceipt.storedWhtAdjustment.invoiceNo} [Certificate Code: {selectedPrintReceipt.storedWhtAdjustment.certNo}]</td>
                      <td className="px-3 py-2 text-right text-indigo-700 font-bold">PKR {selectedPrintReceipt.storedWhtAdjustment.deductedAmount.toLocaleString()}</td>
                    </tr>
                  )}
                  <tr className="bg-slate-50 font-sans text-xs">
                    <td className="px-3 py-3 font-bold text-slate-800">Physical Net cash received / Issued (PKR):</td>
                    <td className="px-3 py-3 text-right font-mono font-black text-slate-900 text-sm">PKR {selectedPrintReceipt.amount.toLocaleString()}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Bottom signatures */}
            {settings.showSignatureLine !== false && (
              <div className="pt-24 border-t text-center font-mono text-[9px] text-slate-400 uppercase tracking-wider grid grid-cols-2 gap-8 select-none mt-16">
                <div className="space-y-4">
                  <div className="w-full border-b border-slate-200 h-6 flex items-end justify-center">
                    <span className="font-serif italic text-blue-800 font-bold text-xs tracking-wider select-none translate-y-1.5 leading-none">
                      ✍️ {currentUsername || "Accountant"}
                    </span>
                  </div>
                  <span>Audited By Accountant</span>
                </div>
                <div className="space-y-4">
                  <div className="w-full border-b border-slate-200 h-6"></div>
                  <span>Receiver Sign &amp; Stamp</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 4: WHT SCENARIO A TAX CERTIFICATE MANAGER */}
      {viewMode === "WHT_MANAGER" && (
        <div className="space-y-6">
          <div className="flex justify-between items-center border-b pb-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-800 tracking-tight">Pending Withholding Certificate Registry (Scenario A)</h2>
              <p className="text-sm text-slate-500 font-mono">Allocate tax certificates to settle outstanding PENDING WHT balances</p>
            </div>
            <button
              onClick={() => isQuickAction ? onCloseQuickAction?.() : setViewMode("LIST")}
              className="px-3 py-1 bg-slate-100 hover:bg-slate-200 rounded text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Quick Clearing certificate box */}
            <div className="bg-white rounded-lg border p-4 shadow-xs self-start">
              <h3 className="text-xs font-bold text-slate-700 font-mono block uppercase border-b pb-2 mb-4">Record Tax certificate</h3>
              <form  onSubmit={handleClearWhtA} className="space-y-4 text-xs">
                <div>
                  <label className="block text-slate-500 font-semibold mb-1 uppercase">Select invoice *</label>
                  <select
                    value={selectedPendingInvoice}
                    onChange={(e) => setSelectedPendingInvoice(e.target.value)}
                    className="w-full text-xs p-2 border bg-white rounded font-mono font-semibold"
                    required
                  >
                    <option value="">-- Choose Pending --</option>
                    {invoices
                      .filter(i => i.whtStatus === "PENDING")
                      .map(i => (
                        <option key={i.invoiceNumber} value={i.invoiceNumber}>
                          {i.invoiceNumber} - PKR {i.whtAmount.toLocaleString()} WHT
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-500 font-semibold mb-1 uppercase">Withholding Cert Code *</label>
                  <input
                    type="text"
                    placeholder="e.g. WHT-99231"
                    value={quickCertNo}
                    onChange={(e) => setQuickCertNo(e.target.value)}
                    className="w-full font-mono p-2 border bg-white rounded"
                    required
                  />
                </div>

                <div>
                  <label className="block text-slate-500 font-semibold mb-1 uppercase">Certificate date *</label>
                  <input
                    type="date"
                    value={quickCertDate}
                    onChange={(e) => setQuickCertDate(e.target.value)}
                    className="w-full font-mono p-2 border bg-white rounded"
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2 bg-blue-800 hover:bg-blue-900 text-white rounded font-bold cursor-pointer"
                >
                  Verify and Settle Tax Balances
                </button>
              </form>
            </div>

            {/* Pending Invoices listings table */}
            <div className="md:col-span-2 bg-white rounded-lg border shadow-xs overflow-x-auto select-none">
              <table className="min-w-full text-xs text-left">
                <thead className="bg-[#1B365D] text-white font-mono uppercase text-[9px] border-b">
                  <tr>
                    <th className="px-3 py-2.5">Invoice Number</th>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5 font-sans">Customer Name</th>
                    <th className="px-3 py-2.5 text-right font-mono">Invoice Gross</th>
                    <th className="px-3 py-2.5 text-right font-mono">WHT Tax due (5.5%)</th>
                    <th className="px-3 py-2.5 text-center">Tax status</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-slate-600 font-sans">
                  {invoices.filter(i => i.whtStatus === "PENDING").length > 0 ? (
                    invoices
                      .filter(i => i.whtStatus === "PENDING")
                      .map((i) => (
                        <tr key={i.invoiceNumber} className="hover:bg-slate-50/50">
                          <td className="px-3 py-2 font-mono font-bold text-slate-800">{i.invoiceNumber}</td>
                          <td className="px-3 py-2 font-mono">{i.invoiceDate}</td>
                          <td className="px-3 py-2 font-semibold text-slate-800">{i.customerName}</td>
                          <td className="px-3 py-2 text-right font-mono">PKR {i.total.toLocaleString()}</td>
                          <td className="px-3 py-2 text-right font-mono font-bold text-amber-700">PKR {i.whtAmount.toLocaleString()}</td>
                          <td className="px-3 py-2 text-center">
                            <span className="inline-block bg-amber-50 text-amber-700 px-2 py-0.5 rounded font-bold text-[10px] uppercase font-mono tracking-wide animate-pulse">
                              Pending cert
                            </span>
                          </td>
                        </tr>
                      ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center text-slate-400 font-mono italic">
                        No pending withholding tax certificates tracked! All transactions clear.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* QUICK ADD PARTY OVERLAY MODAL */}
      {onAddParty && (
        <QuickAddPartyModal
          isOpen={isAddPartyModalOpen}
          onClose={() => setIsAddPartyModalOpen(false)}
          state={state}
          onAddParty={onAddParty}
          onAddAuditLog={onAddAuditLog}
          onSuccess={(newCode) => {
            setPartyCode(newCode);
            // Deduce and match the partyType automatically if needed
            const created = state.parties.find(p => p.code === newCode) || parties.find(p => p.code === newCode);
            if (created && (created.type === "CUSTOMER" || created.type === "SUPPLIER")) {
              setPartyType(created.type);
            }
          }}
          defaultType={partyType}
        />
      )}
    </div>
  );
}

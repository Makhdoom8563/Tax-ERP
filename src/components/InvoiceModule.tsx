/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { 
  Receipt, 
  Plus, 
  Trash2, 
  Printer, 
  FileText, 
  ChevronLeft, 
  Eye, 
  User, 
  Building, 
  CheckCircle, 
  AlertCircle,
  Download,
  MessageCircle,
  Mail
} from "lucide-react";
import { Invoice, InvoiceItem, Party, Product, RecurringInvoice } from "../types";
import { ERPDataState } from "../utils/excelExporter";
import { generateInvoicePDF } from "../utils/pdfGenerator";
import QuickAddProductModal from "./QuickAddProductModal";
import QuickAddPartyModal from "./QuickAddPartyModal";
import CompanyLogo from "./CompanyLogo";
import { DocumentHeader } from "./DocumentHeader";
import { PrintPreviewModal } from "./PrintPreviewModal";
import RecurringInvoiceManager from "./RecurringInvoiceManager";
import { QRCodeSVG } from "qrcode.react";
import { exportInvoicesList } from "../utils/localExporter";
import { BarcodeScanner } from "./BarcodeScanner";

interface InvoiceModuleProps {
  state: ERPDataState;
  onSaveInvoice: (invoice: Invoice) => void;
  onUpdateBulkInvoices?: (invoices: Invoice[]) => void;
  onSaveRecurringInvoice?: (inv: RecurringInvoice) => void;
  onDeleteRecurringInvoice?: (id: string) => void;
  onVoidInvoice?: (inv: Invoice) => void;
  onAddAuditLog: (action: string, s: string) => void;
  onAddProduct: (prod: Product) => void;
  onAddParty?: (party: Party) => void;
  initialInvoiceNumber?: string;
  isQuickAction?: boolean;
  onCloseQuickAction?: () => void;
  isReadOnly?: boolean;
  currentUsername?: string;
  currentUserRole?: string;
}

export default function InvoiceModule({ state, onSaveInvoice, onUpdateBulkInvoices, onSaveRecurringInvoice, onDeleteRecurringInvoice, onVoidInvoice, onAddAuditLog, onAddProduct, onAddParty, initialInvoiceNumber, isQuickAction, onCloseQuickAction, isReadOnly, currentUsername, currentUserRole }: InvoiceModuleProps) {
  const { invoices, parties, products, settings } = state;

  const [viewMode, setViewMode] = useState<"LIST" | "CREATE" | "RECURRING">(isQuickAction ? "CREATE" : "LIST");
  const [autoPrint, setAutoPrint] = useState(false);
  const [selectedPrintInvoice, setSelectedPrintInvoice] = useState<Invoice | null>(null);
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const [isReceivablesModalOpen, setIsReceivablesModalOpen] = useState(false);
  const [isAddProdModalOpen, setIsAddProdModalOpen] = useState(false);
  const [isAddPartyModalOpen, setIsAddPartyModalOpen] = useState(false);

  // Email Notification modal states
  const [selectedEmailInvoice, setSelectedEmailInvoice] = useState<Invoice | null>(null);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [emailTo, setEmailTo] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  // Bulk Selection States
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<string[]>([]);
  const [isBulkEmailModalOpen, setIsBulkEmailModalOpen] = useState(false);
  const [bulkEmailTime, setBulkEmailTime] = useState("");
  
  const densityClass = settings.tableDensity === "COMPACT" ? "py-1" : settings.tableDensity === "RELAXED" ? "py-4" : "py-2";

  const handleOpenEmailModal = (inv: Invoice) => {
    const customer = parties.find(p => p.code === inv.customerCode);
    const customerEmail = customer?.email || "";
    setSelectedEmailInvoice(inv);
    setEmailTo(customerEmail);
    setEmailSubject(`Tax Invoice #${inv.invoiceNumber} from ${settings.companyName}`);
    setEmailBody(`Dear Customer,\n\nPlease find attached tax invoice #${inv.invoiceNumber} dated ${inv.invoiceDate}.\nTotal Outstanding amount: PKR ${inv.total.toLocaleString()}.\n\nThank you for doing business with us!\n\nBest regards,\n${settings.companyName}`);
    setIsEmailModalOpen(true);
  };

  const handleSendEmail = async () => {
    if (!emailTo) {
      alert("Please enter a valid recipient email address.");
      return;
    }
    setIsSendingEmail(true);
    
    // Simulate API request delay and logs
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    setIsSendingEmail(false);
    setIsEmailModalOpen(false);
    
    // Log in Audit trails
    onAddAuditLog("Email Dispatch Success", `Dispatched PDF Tax Invoice #${selectedEmailInvoice?.invoiceNumber} to ${emailTo}`);
    alert(`Success! Email has been dispatched via SMTP server: ${settings.smtpSettings?.host || "Internal Sandbox Relay"} to recipient ${emailTo}`);
  };

  // Barcode scanner listener
  React.useEffect(() => {
    let barcodeString = "";
    let timeout: NodeJS.Timeout | null = null;
    
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName.toLowerCase();
      if (activeTag === "input" || activeTag === "textarea" || activeTag === "select") {
        return; // Let user type normally in fields
      }

      if (e.key === "Enter") {
        if (barcodeString.length > 0) {
          const productMatch = products.find(p => p.barcode && p.barcode.toLowerCase() === barcodeString.toLowerCase());
          if (productMatch) {
            setItems(prevItems => {
              const existing = prevItems.find(it => it.itemCode === productMatch.itemCode);
              if (existing) {
                return prevItems.map(it => it.itemCode === productMatch.itemCode ? { ...it, quantity: it.quantity + 1 } : it);
              } else {
                return [...prevItems, {
                  id: `line-${Date.now()}`,
                  itemCode: productMatch.itemCode,
                  description: productMatch.description,
                  quantity: 1,
                  rate: productMatch.saleRate,
                  unit: productMatch.unit,
                  gstRate: productMatch.gstRate,
                  discountVal: 0,
                  hsCode: productMatch.hsCode
                }];
              }
            });
          }
          barcodeString = "";
          if (timeout) clearTimeout(timeout);
        }
      } else if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        barcodeString += e.key;
        if (timeout) clearTimeout(timeout);
        timeout = setTimeout(() => {
          barcodeString = ""; // Reset if typing is too slow (manual typing)
        }, 50);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (timeout) clearTimeout(timeout);
    };
  }, [products]);

  React.useEffect(() => {
    if (initialInvoiceNumber) {
      const found = invoices.find((inv) => inv.invoiceNumber === initialInvoiceNumber);
      if (found) {
        setSelectedPrintInvoice(found);
        setViewMode("PRINT");
      }
    }
  }, [initialInvoiceNumber, invoices]);

  // Invoice creation form states
  const [customerCode, setCustomerCode] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split("T")[0]);
  const [remarks, setRemarks] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("30 Days Credit");
  const [customFieldsData, setCustomFieldsData] = useState<Record<string, string>>({});
  
  // Camera scanner
  const [isCameraScannerOpen, setIsCameraScannerOpen] = useState(false);
  
  // Grid tracking
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [currentItemCode, setCurrentItemCode] = useState("");
  const [currentItemVariant, setCurrentItemVariant] = useState("");
  const [currentItemQty, setCurrentItemQty] = useState(1);
  const [currentItemRate, setCurrentItemRate] = useState(0);

  // General parameters
  const [discount, setDiscount] = useState(0);
  const [freight, setFreight] = useState(0);
  const [otherCharges, setOtherCharges] = useState(0);

  // Errors logging
  const [errors, setErrors] = useState<string[]>([]);

  // Get active customers list
  const customersList = parties.filter((p) => p.type === "CUSTOMER" || p.type === "BOTH");

  // Auto increment numbering
  const generateNextInvoiceNumber = (): string => {
    const defaultPrefix = settings.invoicePrefix; // INV-2026
    const numericInvoices = invoices
      .filter((i) => i.invoiceNumber.startsWith(defaultPrefix))
      .map((i) => {
        const parts = i.invoiceNumber.split("-");
        const num = Number(parts[parts.length - 1]);
        return isNaN(num) ? 0 : num;
      });

    const maxNum = numericInvoices.length > 0 ? Math.max(...numericInvoices) : 0;
    const nextNum = maxNum + 1;
    return `${defaultPrefix}-${String(nextNum).padStart(6, "0")}`;
  };

  const handleProductChange = (codeStr: string) => {
    setCurrentItemCode(codeStr);
    setCurrentItemVariant(""); // Reset variant when product changes
    const prod = products.find((p) => p.itemCode === codeStr);
    if (prod) {
      setCurrentItemRate(prod.saleRate);
    }
  };

  const addItemToGrid = () => {
    const validationErrors: string[] = [];
    if (!currentItemCode) validationErrors.push("Select a product first");
    
    // Check if variant required
    const prod = products.find((p) => p.itemCode === currentItemCode);
    if (!prod) return; // Prevent further additions if invalid
    
    if (prod.variants && prod.variants.length > 0 && !currentItemVariant) {
      validationErrors.push("Please select a product variant/attribute");
    }
    
    if (currentItemQty <= 0) validationErrors.push("Quantity must be greater than zero");
    if (currentItemRate < 0) validationErrors.push("Rate cannot be negative");

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    // Duplications grid check
    const matchesExisting = items.find((it) => it.itemCode === currentItemCode && it.variant === currentItemVariant);
    
    if (matchesExisting) {
      setItems(
        items.map((it) =>
          it.itemCode === currentItemCode && it.variant === currentItemVariant
            ? { ...it, quantity: it.quantity + currentItemQty }
            : it
        )
      );
    } else {
      const lineItem: InvoiceItem = {
        id: `line-${Date.now()}`,
        itemCode: currentItemCode,
        variant: currentItemVariant,
        description: prod.description,
        quantity: currentItemQty,
        rate: currentItemRate,
        unit: prod.unit,
        gstRate: prod.gstRate,
        discountVal: 0,
        hsCode: prod.hsCode
      };
      setItems([...items, lineItem]);
    }

    // Reset current entry fields
    setCurrentItemCode("");
    setCurrentItemVariant("");
    setCurrentItemQty(1);
    setCurrentItemRate(0);
    setErrors([]);
  };

  const removeItemFromGrid = (id: string) => {
    setItems(items.filter((it) => it.id !== id));
  };

  // Computations
  const subtotal = items.reduce((sum, it) => sum + it.quantity * it.rate, 0);
  const gstBase = Math.max(0, subtotal - discount);
  const gstAmount = Math.round((gstBase * settings.gstRate) / 100);
  const whtAmount = Math.round((gstBase * settings.whtRate) / 100);
  
  // Grand total includes Tax + additions
  const grandTotal = gstBase + gstAmount + Number(freight) + Number(otherCharges);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const saveErrors: string[] = [];

    if (!customerCode) saveErrors.push("Please select a Customer for the invoice");
    if (items.length === 0) saveErrors.push("Please add at least 1 item to the grid");
    if (discount < 0) saveErrors.push("Discount rate cannot be negative");
    if (freight < 0) saveErrors.push("Freight cost cannot be negative");

    if (saveErrors.length > 0) {
      setErrors(saveErrors);
      onAddAuditLog("Data Validation Error", `Failed to save invoice: ${saveErrors.join("; ")}`);
      return;
    }

    const selectedCust = parties.find((p) => p.code === customerCode);
    if (!selectedCust) return;

    const invoiceNo = generateNextInvoiceNumber();

    const invoicePayload: Invoice = {
      invoiceNumber: invoiceNo,
      invoiceDate,
      customerCode,
      customerName: selectedCust.name,
      ntn: selectedCust.ntn,
      strn: selectedCust.strn,
      currency: settings.currency || "PKR",
      exchangeRate: settings.exchangeRate || 1,
      items,
      subtotal,
      discount,
      gstAmount,
      freight: Number(freight),
      otherCharges: Number(otherCharges),
      total: grandTotal,
      whtAmount,
      netPayable: grandTotal, // Net payable is grand total (WHT of 5.5% will be logged as Scenario A 'Pending' by default)
      whtStatus: "PENDING",
      status: "UNPAID",
      amountPaid: 0,
      remarks,
      paymentTerms,
      customFieldData: customFieldsData,
      approvalStatus: "PENDING",
      revision: 0
    };

    onSaveInvoice(invoicePayload);
    onAddAuditLog("Create Invoice Record", `Logged sales invoice ${invoiceNo} for ${selectedCust.name}. Total: PKR ${grandTotal.toLocaleString()}`);

    // Set printable and change view
    setSelectedPrintInvoice(invoicePayload);
    setIsPrintPreviewOpen(true);
    onAddAuditLog("Print Preview Generated", `Invoice ${invoiceNo} was sent to print preview by ${currentUsername}.`);
    if (autoPrint) {
      setTimeout(() => window.confirm('Are you sure you want to print this document?') && window.print(), 500);
    }

    // Reset Creation form
    setCustomerCode("");
    setItems([]);
    setDiscount(0);
    setFreight(0);
    setOtherCharges(0);
    setRemarks("");
    setErrors([]);
  };

  const handlePrintTrigger = () => {
    window.confirm('Are you sure you want to print this document?') && window.print();
  };

  return (
    <div id="invoice-module-root" className="space-y-6">
      {/* 1. LIST MODULE INVOICES */}
      {viewMode === "LIST" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b pb-4 gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-850 tracking-tight">Sales Tax Invoicing</h1>
              <p className="text-sm text-slate-500 font-sans mt-0.5">Create STRN-compliant Sales Tax Invoice and print on A4 format</p>
            </div>
            {!isReadOnly && (
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    const activeInvoice = invoices.find(inv => inv.invoiceNumber === initialInvoiceNumber);
                    if (activeInvoice) {
                      setSelectedPrintInvoice(activeInvoice);
                      setIsPrintPreviewOpen(true);
                    } else {
                      alert("Please save or select an invoice to preview.");
                    }
                  }}
                  className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded px-4 py-2 font-semibold text-xs transition cursor-pointer shadow-sm"
                >
                  Preview Document
                </button>
                <button
                  onClick={() => setViewMode("RECURRING")}
                  className="bg-purple-600 hover:bg-purple-700 text-white rounded px-4 py-2 font-semibold text-xs transition cursor-pointer"
                >
                  Recurring Invoices
                </button>
                <button
                  id="btn-create-invoice"
                  onClick={() => setViewMode("CREATE")}
                  className="bg-blue-700 hover:bg-blue-800 text-white rounded px-4 py-2 font-semibold text-xs transition flex items-center gap-1.5 cursor-pointer max-w-xs self-start shadow-sm"
                >
                  <Plus className="w-4 h-4" /> Create Sales Tax Invoice
                </button>
              </div>
            )}
          </div>

          {/* Export / Actions Bar */}
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between bg-white border border-slate-200 rounded-lg p-3 shadow-xs font-sans">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 font-sans">Active Database Log (total: {invoices.length})</span>
              {selectedInvoiceIds.length > 0 && (
                <button
                  onClick={() => setIsBulkEmailModalOpen(true)}
                  className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded shadow-sm flex items-center gap-1.5 transition ml-4"
                >
                  <Mail className="w-3.5 h-3.5" /> Queue for Bulk Email ({selectedInvoiceIds.length})
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                id="invoice-print-receivables-summary"
                onClick={() => setIsReceivablesModalOpen(true)}
                className="px-3 py-1.5 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 hover:border-blue-300 rounded transition cursor-pointer flex items-center gap-1.5 shadow-2xs select-none"
              >
                <Printer className="w-3.5 h-3.5" /> Print Receivables Summary
              </button>

              <div className="flex items-center gap-1 border border-slate-200 rounded-lg p-1 bg-slate-50 text-xs font-semibold">
                <span className="text-[10px] text-slate-400 px-2 font-sans font-bold uppercase tracking-wider">Export Invoices:</span>
                <button
                  onClick={() => exportInvoicesList(invoices, "CSV")}
                  className="px-2 py-1 text-[10px] uppercase font-bold text-slate-600 hover:text-blue-700 hover:bg-slate-200 rounded transition cursor-pointer flex items-center gap-1 border border-transparent shadow-xs"
                  id="invoice-export-csv"
                >
                  <Download className="w-3 h-3 text-blue-700" /> CSV
                </button>
                <button
                  onClick={() => exportInvoicesList(invoices, "EXCEL")}
                  className="px-2 py-1 text-[10px] uppercase font-bold text-slate-600 hover:text-emerald-700 hover:bg-slate-200 rounded transition cursor-pointer flex items-center gap-1 border border-transparent shadow-xs"
                  id="invoice-export-excel"
                >
                  <Download className="w-3 h-3 text-emerald-700" /> Excel
                </button>
                <button
                  onClick={() => exportInvoicesList(invoices, "PDF")}
                  className="px-2 py-1 text-[10px] uppercase font-bold text-slate-600 hover:text-rose-700 hover:bg-slate-200 rounded transition cursor-pointer flex items-center gap-1 border border-transparent shadow-xs"
                  id="invoice-export-pdf"
                >
                  <Download className="w-3 h-3 text-rose-700" /> PDF
                </button>
              </div>
            </div>
          </div>

          {/* TABLE */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto shadow-sm">
            <table className="min-w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-400 font-mono text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 w-8">
                    <input 
                      type="checkbox" 
                      onChange={(e) => {
                        if (e.target.checked) setSelectedInvoiceIds(invoices.map(i => i.invoiceNumber));
                        else setSelectedInvoiceIds([]);
                      }}
                      checked={selectedInvoiceIds.length === invoices.length && invoices.length > 0}
                    />
                  </th>
                  <th className="px-4 py-3">Invoice No / ID</th>
                  <th className="px-4 py-3">Tax Date</th>
                  <th className="px-4 py-3">Client Executive</th>
                  <th className="px-4 py-3 text-right">Taxable base</th>
                  <th className="px-4 py-3 text-right">18% GST Tax</th>
                  <th className="px-4 py-3 text-right">Invoice Total</th>
                  <th className="px-4 py-3 text-center">Receipt status</th>
                  <th className="px-4 py-3 text-center">WHT Status (5.5%)</th>
                  <th className="px-4 py-3 text-center">Email Queue</th>
                  <th className="px-4 py-3 text-center">A4 sheet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans text-slate-600">
                {invoices.length > 0 ? (
                  invoices.map((inv) => (
                    <tr key={inv.invoiceNumber} className="hover:bg-blue-50/50 transition-colors">
                      <td className={`px-4 ${densityClass}`}>
                        <input 
                          type="checkbox" 
                          checked={selectedInvoiceIds.includes(inv.invoiceNumber)}
                          onChange={(e) => {
                            if (e.target.checked) setSelectedInvoiceIds([...selectedInvoiceIds, inv.invoiceNumber]);
                            else setSelectedInvoiceIds(selectedInvoiceIds.filter(id => id !== inv.invoiceNumber));
                          }}
                        />
                      </td>
                      <td className={`px-4 ${densityClass} font-mono font-bold text-slate-800`}>{inv.invoiceNumber}
                        {inv.revision && inv.revision > 0 && <span className="ml-1 text-[9px] bg-slate-200 text-slate-600 px-1 rounded-sm">Rev {inv.revision}</span>}
                      </td>
                      <td className={`px-4 ${densityClass} font-mono`}>{inv.invoiceDate}</td>
                      <td className={`px-4 ${densityClass}`}>
                        <div className="font-semibold text-slate-800">{inv.customerName}</div>
                        <span className="text-[10px] text-slate-400 font-mono">STRN: {inv.strn || "N/A"}</span>
                      </td>
                      <td className={`px-4 ${densityClass} text-right font-mono font-medium`}>PKR {inv.subtotal.toLocaleString()}</td>
                      <td className={`px-4 ${densityClass} text-right font-mono text-indigo-600 font-medium`}>PKR {inv.gstAmount.toLocaleString()}</td>
                      <td className={`px-4 ${densityClass} text-right font-mono font-bold text-slate-800`}>PKR {inv.total.toLocaleString()}</td>
                      <td className={`px-4 ${densityClass} text-center`}>
                        <span className={`inline-block text-[10px] px-2 py-0.5 rounded font-bold font-mono uppercase ${inv.status === 'PAID' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                          {inv.status}
                        </span>
                      </td>
                      <td className={`px-4 ${densityClass} text-center`}>
                        <span className={`inline-block text-[10px] px-2 py-0.5 rounded font-bold font-mono uppercase ${inv.whtStatus === 'CLEARED' || inv.whtStatus === 'DEDUCTED' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                          {inv.whtStatus} ({settings.whtRate}%)
                        </span>
                      </td>
                      <td className={`px-4 ${densityClass} text-center`}>
                        {inv.emailQueueStatus ? (
                          <span className={`inline-block text-[10px] px-2 py-0.5 rounded font-bold font-mono uppercase ${inv.emailQueueStatus === 'SENT' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-blue-50 text-blue-700 border border-blue-200'}`}>
                            {inv.emailQueueStatus}
                          </span>
                        ) : <span className="text-[10px] text-slate-400 font-mono">-</span>}
                      </td>
                      <td className={`px-4 ${densityClass} text-center`}>
                        <div className="flex items-center justify-center gap-1.5">
                          {inv.approvalStatus !== 'APPROVED' ? (
                            <>
                              <span className="text-[9px] text-rose-500 font-bold bg-rose-50 px-1 rounded border border-rose-200 whitespace-nowrap">Draft (Unapproved)</span>
                              {currentUserRole === 'MANAGER' && (
                                <button
                                  onClick={() => {
                                    if(confirm("Approve this document?")) {
                                      const appRev = (inv.revision || 0) + 1;
                                      onSaveInvoice({ ...inv, approvalStatus: 'APPROVED', approvedBy: currentUsername, revision: appRev });
                                    }
                                  }}
                                  className="px-2 py-1 bg-emerald-600 text-white hover:bg-emerald-700 text-xs rounded transition flex items-center gap-1 cursor-pointer font-bold shadow-sm"
                                >
                                  <CheckCircle className="w-3 h-3" /> Approve
                                </button>
                              )}
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => {
                                  const party = parties.find(p => p.code === inv.customerCode);
                                  if (party && party.whatsApp) {
                                    const msg = `Hello, here is your invoice: ${inv.invoiceNumber}. Total: ${inv.total}.`;
                                    window.open(`https://wa.me/${party.whatsApp.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(msg)}`, '_blank');
                                  } else {
                                    alert("No WhatsApp number found for this customer.");
                                  }
                                }}
                                className="px-2 py-1 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/80 text-emerald-700 text-xs rounded transition flex items-center gap-1 cursor-pointer font-medium"
                                title="Send via WhatsApp"
                              >
                                <MessageCircle className="w-3 h-3" /> WA
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedPrintInvoice(inv);
                                  setIsPrintPreviewOpen(true);
                                  onAddAuditLog("Print Preview Generated", `Invoice ${inv.invoiceNumber} was sent to print preview by ${currentUsername}.`);
                                }}
                                className="px-2 py-1 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs rounded transition flex items-center gap-1 cursor-pointer font-medium"
                                title="Print tax invoice on A4 format"
                              >
                                <Eye className="w-3 h-3" /> A4
                              </button>
                              <button
                                onClick={async () => { await generateInvoicePDF(inv, settings); }}
                                className="px-2 py-1 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/80 text-emerald-700 text-xs rounded transition flex items-center gap-1 cursor-pointer font-medium"
                                title="Direct download PDF document"
                              >
                                <Download className="w-3 h-3" /> PDF
                              </button>
                              <button
                                onClick={() => handleOpenEmailModal(inv)}
                                className="px-2 py-1 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100/80 text-indigo-700 text-xs rounded transition flex items-center gap-1 cursor-pointer font-medium"
                                title="Directly send PDF invoice to registered client email address"
                              >
                                <Mail className="w-3 h-3" /> Email
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-slate-400 italic font-mono text-xs">
                      No invoices currently logged in standard database.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {/* Floating Action Bar */}
          {selectedInvoiceIds.length > 0 && (
            <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 bg-slate-900 text-white px-6 py-3 rounded-full flex items-center gap-4 shadow-xl z-50">
              <span className="text-xs font-semibold">{selectedInvoiceIds.length} invoices selected</span>
              <button 
                onClick={async () => {
                  for (const id of selectedInvoiceIds) {
                    const inv = invoices.find(i => i.invoiceNumber === id);
                    if (inv) await generateInvoicePDF(inv, settings);
                  }
                }}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-1.5 rounded-full text-xs font-bold transition">
                Batch Print (PDF)
              </button>
            </div>
          )}
        </div>
      )}

      {/* 2. CREATE SALES TAX INVOICE */}
      {viewMode === "CREATE" && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
          <div className="p-4 bg-white border-b border-slate-200 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode("LIST")}
                className="p-1 hover:bg-slate-100 rounded text-slate-500"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <h2 className="font-bold text-slate-800 text-sm uppercase tracking-wide">Generate Compliant STRN Sales Invoice</h2>
            </div>
            <span className="text-xs font-mono font-bold text-blue-800 bg-blue-50 border border-blue-200 rounded px-2.5 py-1">
              AUTO-NUMBER: {generateNextInvoiceNumber()}
            </span>
          </div>

          <div className="p-6 space-y-6">
            {/* Panel validation error logger */}
            {errors.length > 0 && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded text-rose-700 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <span className="block mb-1">Invoice Generation Check Failed Details:</span>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {errors.map((err, i) => <li key={i}>{err}</li>)}
                  </ul>
                </div>
              </div>
            )}

            {/* Top row party select and info checks */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-semibold text-slate-500 uppercase">Select Customer Executive *</label>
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
                  value={customerCode}
                  onChange={(e) => setCustomerCode(e.target.value)}
                  className="w-full text-xs p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  required
                >
                  <option value="">-- Choose Customer --</option>
                  {customersList.map((c) => (
                    <option key={c.code} value={c.code}>
                      [{c.code}] {c.name}
                    </option>
                  ))}
                </select>
                {customerCode && (
                  <div className="mt-2 text-[11px] font-mono text-slate-500 bg-slate-50 p-2 rounded">
                    {(() => {
                      const c = customersList.find((x) => x.code === customerCode);
                      if (!c) return null;
                      return (
                        <>
                          <span className="block"><strong>STRN:</strong> {c.strn || "unregistered"}</span>
                          <span className="block"><strong>NTN:</strong> {c.ntn || "unregistered"}</span>
                          <span className="block"><strong>Limit:</strong> PKR {c.creditLimit.toLocaleString()}</span>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Tax Invoice Date *</label>
                <input
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className="w-full text-xs font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Terms and Credit Period</label>
                <input
                  type="text"
                  placeholder="e.g. 30 Days Credit"
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                  className="w-full text-xs p-2 border bg-white rounded"
                />
              </div>
              
              {settings.customFields?.filter(f => f.entity === 'INVOICE').map(cf => (
                <div key={cf.key}>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">{cf.label}</label>
                  <input
                    type="text"
                    value={customFieldsData[cf.key] || ""}
                    onChange={(e) => setCustomFieldsData({ ...customFieldsData, [cf.key]: e.target.value })}
                    className="w-full text-xs p-2 border bg-white rounded"
                    placeholder={`Enter ${cf.label.toLowerCase()}`}
                  />
                </div>
              ))}
            </div>

            {/* ITEMS SELECTION GRID BAR */}
            <div className="p-4 bg-slate-50 border rounded-lg space-y-4">
              <span className="text-xs font-bold text-slate-700 font-mono block uppercase">Interactive Item Grid Entry</span>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <div className="md:col-span-2 flex flex-col gap-2">
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="block text-[10px] font-semibold text-slate-500 uppercase">Select Product spec</label>
                      <button
                        type="button"
                        onClick={() => setIsAddProdModalOpen(true)}
                        className="text-[10px] font-bold text-blue-800 hover:text-blue-900 flex items-center gap-0.5 cursor-pointer"
                      >
                        + Quick Add
                      </button>
                    </div>
                    <select
                      value={currentItemCode}
                      onChange={(e) => handleProductChange(e.target.value)}
                      className="w-full text-xs p-2 border bg-white rounded"
                    >
                      <option value="">-- Choose Product --</option>
                      {products.map((p) => (
                        <option key={p.itemCode} value={p.itemCode}>
                          [{p.itemCode}] {p.description} (Selling: PKR {p.saleRate})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setIsCameraScannerOpen(true)}
                      className="mt-2 w-full p-2 bg-blue-100 text-blue-700 hover:bg-blue-200 rounded text-xs font-bold transition flex items-center justify-center gap-1"
                    >
                      <AlertCircle className="w-3 h-3" /> Scan Barcode/QR with Camera
                    </button>
                  </div>
                  {/* Variant Selection if available */}
                  {currentItemCode && products.find(p => p.itemCode === currentItemCode)?.variants && products.find(p => p.itemCode === currentItemCode)!.variants!.length > 0 && (
                    <div className="w-full">
                      <label className="block text-[10px] font-semibold text-slate-500 mb-1 uppercase">Select Variant / Attribute</label>
                      <select
                        value={currentItemVariant}
                        onChange={(e) => setCurrentItemVariant(e.target.value)}
                        className="w-full text-xs p-2 border bg-blue-50/50 rounded font-mono font-medium text-blue-800"
                      >
                        <option value="">-- Select Variant --</option>
                        {products.find(p => p.itemCode === currentItemCode)!.variants!.map(v => (
                          <option key={v} value={v}>{v}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1 uppercase">Sale rate (PKR)</label>
                  <input
                    type="number"
                    value={currentItemRate}
                    onChange={(e) => setCurrentItemRate(Number(e.target.value))}
                    className="w-full text-xs font-mono p-2 border bg-white rounded"
                  />
                </div>
                <div className="flex gap-2 items-end">
                  <div className="flex-1">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1 uppercase">QTY</label>
                    <input
                      type="number"
                      value={currentItemQty}
                      onChange={(e) => setCurrentItemQty(Number(e.target.value))}
                      className="w-full text-xs font-mono p-2 border bg-white rounded"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={addItemToGrid}
                    className="bg-blue-800 hover:bg-blue-900 text-white rounded p-2.5 flex items-center justify-center transition cursor-pointer shrink-0"
                    title="Add line item to tax ledger grid"
                  >
                    <Plus className="w-4.5 h-4.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs font-bold text-slate-600">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={autoPrint}
                    onChange={(e) => setAutoPrint(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                  Auto-Print after save
                </label>
              </div>

              {/* Grid List representation */}
              <div className="border bg-white rounded overflow-x-auto">
                <table className="min-w-full text-xs text-left">
                  <thead className="bg-slate-100 font-mono uppercase text-slate-600 text-[10px] border-b">
                    <tr>
                      <th className="px-3 py-2">Item Code</th>
                      <th className="px-3 py-2">Item Description</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Unit Rate</th>
                      <th className="px-3 py-2 text-right">VAT Rate</th>
                      {settings.showHsCode && <th className="px-3 py-2 text-right">HS Code</th>}
                      {settings.showBarcode && <th className="px-3 py-2 text-right">Barcode</th>}
                      <th className="px-3 py-2 text-right">Total (Ex-Tax)</th>
                      <th className="px-3 py-2 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.length > 0 ? (
                      items.map((it) => (
                        <tr key={it.id}>
                          <td className="px-3 py-2 font-mono font-semibold">
                            {it.itemCode}
                            {it.variant && <span className="block mt-0.5 text-[9px] font-bold text-blue-600 bg-blue-50 px-1 py-0.5 rounded w-fit">Var: {it.variant}</span>}
                          </td>
                          <td className="px-3 py-2 text-slate-700">{it.description}</td>
                          <td className="px-3 py-2 text-right font-mono">{it.quantity} {it.unit}</td>
                          <td className="px-3 py-2 text-right font-mono">PKR {it.rate.toLocaleString()}</td>
                          <td className="px-3 py-2 text-right font-mono">{it.gstRate}%</td>
                          {settings.showHsCode && <td className="px-3 py-2 text-right font-mono text-[10px]">{it.hsCode}</td>}
                          {settings.showBarcode && <td className="px-3 py-2 text-right font-mono text-[10px]">{products.find(p => p.itemCode === it.itemCode)?.barcode}</td>}
                          <td className="px-3 py-2 text-right font-mono font-bold">PKR {(it.quantity * it.rate).toLocaleString()}</td>
                          <td className="px-3 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => removeItemFromGrid(it.id)}
                              className="p-1 text-slate-400 hover:text-red-600 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={7} className="px-3 py-4 text-center text-slate-400 italic font-mono">
                          Line grid is empty. Select products above.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* TAX AND TOTAL CALCULATOR SECTION */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Shipper Dispatch Notes / Remarks</label>
                  <textarea
                    placeholder="e.g. Dispatched loaded shipper Mazda. Received by gatekeeper..."
                    rows={3}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    className="w-full text-xs p-2.5 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  />
                </div>
              </div>

              {/* Summary table */}
              <div className="bg-slate-50 border rounded-lg p-4 font-mono text-xs text-slate-600 space-y-2">
                <div className="flex justify-between">
                  <span>Subtotal Ex Tax:</span>
                  <span className="font-bold">PKR {subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center gap-4">
                  <span>General Invoice Discount:</span>
                  <input
                    type="number"
                    value={discount}
                    onChange={(e) => setDiscount(Number(e.target.value))}
                    className="w-28 text-right font-mono text-xs border bg-white rounded p-1"
                  />
                </div>
                <div className="flex justify-between">
                  <span>Tax Base (after Discount):</span>
                  <span>PKR {gstBase.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>FBR Sales GST Collected ({settings.gstRate}%):</span>
                  <span className="text-indigo-600 font-bold">PKR {gstAmount.toLocaleString()}</span>
                </div>
                <hr className="border-slate-200" />
                <div className="flex justify-between items-center gap-4">
                  <span>Shipper Freight Outwards:</span>
                  <input
                    type="number"
                    value={freight}
                    onChange={(e) => setFreight(Number(e.target.value))}
                    className="w-28 text-right font-mono text-xs border bg-white rounded p-1"
                  />
                </div>
                <div className="flex justify-between items-center gap-4">
                  <span>Other Allied Surcharges:</span>
                  <input
                    type="number"
                    value={otherCharges}
                    onChange={(e) => setOtherCharges(Number(e.target.value))}
                    className="w-28 text-right font-mono text-xs border bg-white rounded p-1"
                  />
                </div>
                <div className="flex justify-between text-sm pt-2 border-t font-sans border-slate-300">
                  <span className="font-bold text-slate-800">Invoice Grand Total:</span>
                  <span className="font-extrabold text-slate-800">PKR {grandTotal.toLocaleString()}</span>
                </div>

                {/* Info transparency panel: WHT representation */}
                <div className="bg-blue-50/70 p-2.5 border border-blue-100 rounded text-[11px] font-sans text-blue-800 grid grid-cols-2 gap-2 mt-4 select-none">
                  <div>
                    <span className="block font-semibold">Pending WHT (Scenario A)</span>
                    <span className="block font-mono font-bold mt-0.5">PKR {whtAmount.toLocaleString()} ({settings.whtRate}%)</span>
                  </div>
                  <div>
                    <span className="block font-semibold">Net Expected Cash</span>
                    <span className="block font-mono font-bold mt-0.5">PKR {(grandTotal - whtAmount).toLocaleString()}</span>
                  </div>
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
              Save Invoice &amp; Render A4
            </button>
          </div>
        </form>
      )}

      {/* 3. RECURRING INVOICES MANAGER */}
      {viewMode === "RECURRING" && (
        <div className="bg-white p-6 border rounded-lg shadow-sm">
           <button
            onClick={() => setViewMode("LIST")}
            className="mb-4 flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
          >
            <ChevronLeft className="w-4 h-4" /> Back to Invoices
          </button>
          <RecurringInvoiceManager 
            state={state}
            onSaveRecurringInvoice={(inv) => onSaveRecurringInvoice?.(inv)}
            onDeleteRecurringInvoice={(id) => onDeleteRecurringInvoice?.(id)}
          />
        </div>
      )}

      {/* 4. PRINT PRINTABLE A4 SALES TAX INVOICE */}
      {viewMode === "PRINT" && selectedPrintInvoice && (
        <div className="space-y-4">
          {/* Controls */}
          <div className="flex justify-between items-center bg-slate-100 p-3 rounded-lg border print:hidden select-none">
            <button
              onClick={() => setViewMode("LIST")}
              className="px-3 py-1.5 border hover:bg-slate-50 text-xs rounded transition bg-white text-slate-700 font-semibold cursor-pointer"
            >
              Back to Invoice Registry
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  if (!selectedPrintInvoice) return;
                  // First, generate the professional FBR Sales Tax Invoice PDF with embedded QR check
                  await generateInvoicePDF(selectedPrintInvoice, settings);
                  
                  // Query customer email database
                  const customer = parties.find(p => p.code === selectedPrintInvoice.customerCode);
                  const recipientEmail = customer?.email || "";
                  
                  // Draft subject and highly professional content narrative matching FBR tax guidelines
                  const subject = encodeURIComponent(`Sales Tax Invoice [${selectedPrintInvoice.invoiceNumber}] - ${settings.companyName}`);
                  const emailBodyText = `Dear ${selectedPrintInvoice.customerName},\n\nWe have generated your official Sales Tax Invoice (Invoice #: ${selectedPrintInvoice.invoiceNumber}, Date: ${selectedPrintInvoice.invoiceDate}) which has been downloaded as a secure PDF.\n\nSummary of billing charges:\n- Subtotal Amount: PKR ${selectedPrintInvoice.subtotal.toLocaleString()}\n- Sales Tax (GST ${settings.gstRate}%): PKR ${selectedPrintInvoice.gstAmount.toLocaleString()}\n- Net Payable: PKR ${selectedPrintInvoice.total.toLocaleString()}\n- Stamp Status: ${selectedPrintInvoice.status}\n\nPlease attach the downloaded 'Invoice_${selectedPrintInvoice.invoiceNumber}.pdf' containing our secure FBR QR verification tag onto this email.\n\nThank you for choosing ${settings.companyName}!\n\nBest Regards,\n${settings.companyName}\nAddress: ${settings.address}\nPhone: ${settings.phone}`;
                  const body = encodeURIComponent(emailBodyText);
                  
                  window.location.href = `mailto:${recipientEmail}?subject=${subject}&body=${body}`;
                }}
                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs rounded transition font-bold cursor-pointer flex items-center gap-1.5 shadow-sm hover:shadow"
                title="Generate PDF & Draft Native Email"
              >
                <Mail className="w-4 h-4" /> Share via Email
              </button>
              <button
                type="button"
                id="btn-export-invoice-pdf"
                onClick={async () => {
                  if (selectedPrintInvoice) {
                    await generateInvoicePDF(selectedPrintInvoice, settings);
                  }
                }}
                className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs rounded transition font-semibold cursor-pointer flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Download PDF
              </button>
              <button
                type="button"
                onClick={() => setIsPrintPreviewOpen(true)}
                className="px-4 py-1.5 bg-blue-800 hover:bg-blue-900 text-white text-xs rounded transition font-semibold cursor-pointer flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> Print Tax Invoice (A4 Format)
              </button>
            </div>
          </div>

          {/* Printable container */}
          <div className="bg-white border p-8 shadow-sm max-w-4xl mx-auto rounded-lg text-slate-800 printing-layout relative font-sans">
            <DocumentHeader settings={settings}>
              {/* Legal identity details */}
              <div className="text-right space-y-1">
                <span className="bg-blue-900/10 text-blue-950 font-extrabold text-xs px-2.5 py-1 rounded tracking-widest block uppercase text-center border border-blue-900/20 select-none">
                  FBR Sales Tax Invoice
                </span>
                <div className="text-xs font-mono text-slate-600 pt-2 space-y-0.5">
                  <p><strong>FBR STRN:</strong> {settings.strn}</p>
                  <p><strong>FBR NTN:</strong> {settings.ntn}</p>
                </div>
              </div>
            </DocumentHeader>

            {/* Partner invoicing detail and bill-to */}
            <div className="grid grid-cols-2 gap-8 py-6 text-xs text-slate-700">
              <div className="space-y-2 border-r pr-4">
                <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] block">Billed To Customers:</span>
                <h3 className="font-extrabold text-slate-900 text-sm leading-snug">{selectedPrintInvoice.customerName}</h3>
                <div className="space-y-1 font-mono text-[11px] text-slate-500">
                  {(() => {
                    const c = parties.find((p) => p.code === selectedPrintInvoice.customerCode);
                    if (!c) return null;
                    return (
                      <>
                        <p><strong>Address:</strong> {c.address}, {c.city}</p>
                        <p><strong>Customer NTN:</strong> {c.ntn || "unregistered"}</p>
                        <p><strong>Customer STRN:</strong> {c.strn || "unregistered"}</p>
                        <p><strong>Contact:</strong> {c.mobile} | {c.email || "N/A"}</p>
                      </>
                    );
                  })()}
                </div>
              </div>

              <div className="space-y-1 font-mono text-right text-[11px] pl-4">
                <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] block mb-2">Invoice Specifics:</span>
                <p><strong>Invoice Number:</strong> <span className="text-red-700 font-bold">{selectedPrintInvoice.invoiceNumber}</span></p>
                <p><strong>Tax Invoice Date:</strong> {selectedPrintInvoice.invoiceDate}</p>
                <p><strong>Due Period:</strong> {selectedPrintInvoice.paymentTerms}</p>
                <p><strong>Booking Status:</strong> <span className="font-bold">{selectedPrintInvoice.status}</span></p>
              </div>
            </div>

            {/* Grid listings of sales tax itemizations */}
            <div className="border rounded-lg overflow-hidden mt-2">
              <table className="min-w-full text-[11px] text-left">
                <thead className="bg-[#1B365D] text-white font-mono uppercase text-[9px] border-b">
                  <tr>
                    <th className="px-3 py-2">Code</th>
                    <th className="px-3 py-2">Item Classification &amp; Description</th>
                    <th className="px-3 py-2 text-right">Qty Delivered</th>
                    <th className="px-3 py-2 text-right">Unit Rate</th>
                    <th className="px-3 py-2 text-right">Tax Base</th>
                    <th className="px-3 py-2 text-right">GST ({settings.gstRate}%)</th>
                    <th className="px-3 py-2 text-right">Gross Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans text-slate-600">
                  {selectedPrintInvoice.items.map((it) => {
                    const baseItemVal = it.quantity * it.rate;
                    const gstItemVal = Math.round((baseItemVal * it.gstRate) / 100);
                    return (
                      <tr key={it.id}>
                        <td className="px-3 py-2 font-mono font-bold text-slate-800">
                          <div>{it.itemCode}</div>
                          {it.variant && <div className="text-[10px] font-black text-indigo-700 bg-indigo-50 px-1 py-0.5 rounded uppercase mt-0.5 w-fit">Var: {it.variant}</div>}
                          <div className="text-[9px] font-normal text-slate-400 font-sans mt-0.5">HS: {it.hsCode || "4819.1000"}</div>
                        </td>
                        <td className="px-3 py-2">{it.description}</td>
                        <td className="px-3 py-2 text-right font-mono">{it.quantity} {it.unit}</td>
                        <td className="px-3 py-2 text-right font-mono">PKR {it.rate.toLocaleString()}</td>
                        <td className="px-3 py-2 text-right font-mono">PKR {baseItemVal.toLocaleString()}</td>
                        <td className="px-3 py-2 text-right font-mono text-indigo-600">PKR {gstItemVal.toLocaleString()}</td>
                        <td className="px-3 py-2 text-right font-mono font-bold">PKR {(baseItemVal + gstItemVal).toLocaleString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Total accounts summaries */}
            <div className="grid grid-cols-2 gap-8 pt-6 pb-4 items-start text-xs text-slate-700">
              <div className="space-y-4">
                {/* Bank clearing details for customers payments */}
                <div className="bg-slate-50 p-3 rounded-lg border text-[11px] space-y-1 font-mono flex justify-between gap-4">
                  <div>
                    <span className="font-extrabold text-blue-950 block text-[10px] uppercase border-b pb-1 mb-1">Direct Bank Clearing Details:</span>
                    <p><strong>Bank:</strong> {settings.bankName}</p>
                    <p><strong>Title:</strong> {settings.accountTitle}</p>
                    <p><strong>Account No:</strong> {settings.accountNumber}</p>
                    <p><strong>IBAN Code:</strong> {settings.iban}</p>
                  </div>
                  <div className="flex flex-col items-center justify-center shrink-0 border-l border-slate-200 pl-4 w-24">
                    <QRCodeSVG 
                      value={`${settings.companyName || 'Company'}: Verify INVOICE ${selectedPrintInvoice.invoiceNumber}\nClient: ${selectedPrintInvoice.customerName}\nAmount: PKR ${selectedPrintInvoice.total.toLocaleString()}\nDate: ${selectedPrintInvoice.invoiceDate}`}
                      size={64}
                      level="L"
                      includeMargin={false}
                    />
                    <span className="text-[7px] text-slate-400 font-bold uppercase mt-1 text-center tracking-widest whitespace-nowrap">Verify Doc</span>
                  </div>
                </div>
                {selectedPrintInvoice.remarks && (
                  <p className="text-[10px] italic text-slate-500 bg-slate-50/50 p-2 rounded">
                    <strong>Memo Remarks:</strong> {selectedPrintInvoice.remarks}
                  </p>
                )}
              </div>

              {/* Total tallies */}
              <div className="font-mono text-[11px] text-right space-y-2 pl-6">
                <div className="flex justify-between">
                  <span>Gross Net Subtotal:</span>
                  <span>PKR {selectedPrintInvoice.subtotal.toLocaleString()}</span>
                </div>
                {selectedPrintInvoice.discount > 0 && (
                  <div className="flex justify-between text-red-700">
                    <span>Discount Deducted:</span>
                    <span>- PKR {selectedPrintInvoice.discount.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between text-indigo-700 font-bold border-t pt-1">
                  <span>FBR Sales Output GST (18%):</span>
                  <span>PKR {selectedPrintInvoice.gstAmount.toLocaleString()}</span>
                </div>
                {selectedPrintInvoice.freight > 0 && (
                  <div className="flex justify-between">
                    <span>Invoiced Freight outwards:</span>
                    <span>PKR {selectedPrintInvoice.freight.toLocaleString()}</span>
                  </div>
                )}
                {selectedPrintInvoice.otherCharges > 0 && (
                  <div className="flex justify-between">
                    <span>Sundry Allied Surcharges:</span>
                    <span>PKR {selectedPrintInvoice.otherCharges.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-sans font-black text-slate-900 border-t border-b py-1.5 border-slate-300">
                  <span>Grand Net Payable (PKR):</span>
                  <span>PKR {selectedPrintInvoice.total.toLocaleString()}</span>
                </div>

                {/* Scenario details showing transparency of WHT pending for customer audit */}
                <div className="text-[10px] font-sans text-slate-400 text-right pt-2 space-y-0.5 select-none">
                  <p>* Dynamic WHT Tax Code Deductible: <strong>PKR {selectedPrintInvoice.whtAmount.toLocaleString()} ({settings.whtRate}%)</strong></p>
                  <p>Payable net of Withholding Tax: <strong>PKR {(selectedPrintInvoice.total - selectedPrintInvoice.whtAmount).toLocaleString()}</strong></p>
                </div>
              </div>
            </div>

            {/* Signature blocks */}
            {settings.showSignatureLine !== false && (
              <div className="grid grid-cols-3 gap-8 pt-12 border-t text-center font-mono text-[10px] text-slate-500 uppercase select-none mt-6 signature-block-row">
                <div className="space-y-4 flex flex-col items-center">
                  <div className="w-full border-b border-slate-300 h-10 flex items-end justify-center">
                    <span className="font-serif italic text-blue-800 font-bold text-xs tracking-wider select-none translate-y-1.5 leading-none">
                      ✍️ {currentUsername || "Accounts Operator"}
                    </span>
                  </div>
                  <span>Prepared By Accounts</span>
                </div>
                <div className="space-y-4 flex flex-col items-center">
                  <div className="w-full border-b border-slate-300 h-10 flex items-end justify-center relative">
                    {settings.userSignature ? (
                      <img 
                        src={settings.userSignature} 
                        alt="Authorized Signature" 
                        className="max-h-12 object-contain absolute bottom-1 signature-image-img"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="font-serif italic text-rose-800 font-bold text-xs tracking-wider select-none translate-y-1.5 leading-none">
                        ✍️ {settings.userSignatureName || settings.ownerName || "Director Accounts"}
                      </span>
                    )}
                  </div>
                  <span>Authorized Approval</span>
                </div>
                <div className="space-y-4 flex flex-col items-center">
                  <div className="w-full border-b border-slate-300 h-10"></div>
                  <span>Receiver Sign &amp; Stamp</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Print Button for PRINT view */}
      {viewMode === "PRINT" && selectedPrintInvoice && (
        <button
          onClick={() => setIsPrintPreviewOpen(true)}
          className="fixed bottom-8 right-8 z-50 bg-blue-600 hover:bg-blue-700 text-white p-4 rounded-full shadow-2xl flex flex-col items-center justify-center print:hidden border-2 border-white cursor-pointer group"
        >
          <Printer className="w-6 h-6 group-hover:scale-110 transition-transform" />
          <span className="text-[10px] uppercase font-bold mt-1">Print Preview</span>
        </button>
      )}

      {/* RENDERED TAX INVOICE PRINT PREVIEW MODAL */}
      {isPrintPreviewOpen && selectedPrintInvoice && (
        <PrintPreviewModal
          isOpen={isPrintPreviewOpen}
          onClose={() => setIsPrintPreviewOpen(false)}
          title={`FBR Sales Tax Invoice Print Preview - ${selectedPrintInvoice.invoiceNumber}`}
          watermark={selectedPrintInvoice.approvalStatus === "APPROVED" ? "OFFICIAL" : "DRAFT"}
        >
          <div className="text-slate-800 relative font-sans text-left">
            <DocumentHeader settings={settings}>
              {/* Legal identity details */}
              <div className="text-right space-y-1">
                <span className="bg-blue-900/10 text-blue-950 font-extrabold text-xs px-2.5 py-1 rounded tracking-widest block uppercase text-center border border-blue-900/20 select-none">
                  FBR Sales Tax Invoice
                </span>
                <div className="text-xs font-mono text-slate-600 pt-2 space-y-0.5">
                  <p><strong>FBR STRN:</strong> {settings.strn}</p>
                  <p><strong>FBR NTN:</strong> {settings.ntn}</p>
                </div>
              </div>
            </DocumentHeader>

            {/* Partner invoicing detail and bill-to */}
            <div className="grid grid-cols-2 gap-8 py-6 text-xs text-slate-700">
              <div className="space-y-2 border-r pr-4">
                <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] block font-sans">Billed To Customers:</span>
                <h3 className="font-extrabold text-slate-900 text-sm leading-snug">{selectedPrintInvoice.customerName}</h3>
                <div className="space-y-1 font-mono text-[11px] text-slate-500">
                  {(() => {
                    const c = parties.find((p) => p.code === selectedPrintInvoice.customerCode);
                    if (!c) return null;
                    return (
                      <>
                        <p><strong>Address:</strong> {c.address}, {c.city}</p>
                        <p><strong>Customer NTN:</strong> {c.ntn || "unregistered"}</p>
                        <p><strong>Customer STRN:</strong> {c.strn || "unregistered"}</p>
                        <p><strong>Contact:</strong> {c.mobile} | {c.email || "N/A"}</p>
                      </>
                    );
                  })()}
                </div>
              </div>

              <div className="space-y-1 font-mono text-right text-[11px] pl-4">
                <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] block font-sans mb-2">Invoice Specifics:</span>
                <p><strong>Invoice Number:</strong> <span className="text-red-700 font-bold">{selectedPrintInvoice.invoiceNumber}</span></p>
                {selectedPrintInvoice.revision && selectedPrintInvoice.revision > 0 ? (
                  <p><strong>Revision:</strong> {selectedPrintInvoice.revision}</p>
                ) : null}
                <p><strong>Tax Invoice Date:</strong> {selectedPrintInvoice.invoiceDate}</p>
                <p><strong>Due Period:</strong> {selectedPrintInvoice.paymentTerms}</p>
                <p><strong>Booking Status:</strong> <span className="font-bold">{selectedPrintInvoice.status}</span></p>
                
                {selectedPrintInvoice.customFieldData && Object.entries(selectedPrintInvoice.customFieldData).map(([key, val]) => {
                  const label = settings.customFields?.find(f => f.key === key)?.label || key;
                  return <p key={key}><strong>{label}:</strong> {val as string}</p>;
                })}
              </div>
            </div>

            {/* Grid listings of sales tax itemizations */}
            <div className="border rounded-lg overflow-hidden mt-2">
              <table className="min-w-full text-[11px] text-left">
                <thead className="bg-[#1B365D] text-white font-mono uppercase text-[9px] border-b">
                  <tr>
                    <th className="px-3 py-2">Code</th>
                    <th className="px-3 py-2">Item Classification &amp; Description</th>
                    <th className="px-3 py-2 text-right">Qty Delivered</th>
                    <th className="px-3 py-2 text-right">Unit Rate</th>
                    <th className="px-3 py-2 text-right">Tax Base</th>
                    <th className="px-3 py-2 text-right">GST ({settings.gstRate}%)</th>
                    <th className="px-3 py-2 text-right">Gross Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans text-slate-600">
                  {selectedPrintInvoice.items.map((it) => {
                    const lineTaxBase = it.quantity * it.rate - it.discountVal;
                    const lineGst = lineTaxBase * (it.gstRate / 100);
                    const lineGross = lineTaxBase + lineGst;
                    return (
                      <tr key={it.itemCode + "-" + (it.variant || "")}>
                        <td className="px-3 py-2.5 font-mono font-bold text-slate-800">
                          <div>{it.itemCode}</div>
                          {it.variant && <div className="text-[9px] font-black text-indigo-700 bg-indigo-50 px-1 py-0.5 rounded uppercase mt-0.5 w-fit">Var: {it.variant}</div>}
                          {settings.showHsCode && it.hsCode && <div className="text-[9px] font-normal text-slate-400 font-sans mt-0.5">HS: {it.hsCode}</div>}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-slate-800">{it.description}</div>
                          {it.batchNumber && <div className="text-[9px] text-slate-500 font-mono mt-0.5">Batch: {it.batchNumber} {it.expiryDate && `| Exp: ${it.expiryDate}`}</div>}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">{it.quantity} {it.unit}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{it.rate.toLocaleString()}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{lineTaxBase.toLocaleString()}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{lineGst.toLocaleString()}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">{lineGross.toLocaleString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {selectedPrintInvoice.remarks && (
              <p className="text-[10px] italic text-slate-500 bg-slate-50 p-2 rounded mt-4">
                <strong>Memo Remarks:</strong> {selectedPrintInvoice.remarks}
              </p>
            )}

            {/* Calculations summaries under single-point calculations */}
            <div className="flex justify-between items-start pt-4 border-t mt-4 gap-4">
              <div className="w-1/2">
                  <div className="flex flex-row items-center border p-2 rounded-lg bg-slate-50 border-slate-200 w-fit select-none shadow-sm gap-3">
                    <QRCodeSVG 
                      value={`${settings.companyName || 'Company'}: Verify INVOICE ${selectedPrintInvoice.invoiceNumber}\nClient: ${selectedPrintInvoice.customerName}\nAmount: PKR ${selectedPrintInvoice.total.toLocaleString()}\nDate: ${selectedPrintInvoice.invoiceDate}`}
                      size={64}
                      level="M"
                      includeMargin={false}
                    />
                    <div className="flex flex-col justify-center max-w-[120px]">
                      <span className="text-[9px] font-black text-slate-800 uppercase tracking-widest leading-tight">Authentic<br/>Document</span>
                      <span className="text-[7px] text-slate-500 mt-0.5 leading-tight uppercase font-mono">Scan for verification of original</span>
                    </div>
                  </div>
              </div>

              <div className="w-1/2 max-w-sm space-y-1.5 text-xs text-slate-650">
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold uppercase text-[9px] tracking-wider font-sans">Invoiced Subtotal</span>
                  <span className="font-mono">PKR {selectedPrintInvoice.subtotal.toLocaleString()}</span>
                </div>
                {selectedPrintInvoice.discount > 0 && (
                  <div className="flex justify-between text-rose-600 font-medium">
                    <span className="uppercase text-[9px] tracking-wider font-sans">General discount code</span>
                    <span className="font-mono">- PKR {selectedPrintInvoice.discount.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold uppercase text-[9px] tracking-wider font-sans">Sales Tax (STRN {settings.gstRate}%)</span>
                  <span className="font-mono">PKR {selectedPrintInvoice.gstAmount.toLocaleString()}</span>
                </div>
                {selectedPrintInvoice.freight > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-semibold uppercase text-[9px] tracking-wider font-sans">Freight Dispatch Charges</span>
                    <span className="font-mono">PKR {selectedPrintInvoice.freight.toLocaleString()}</span>
                  </div>
                )}
                {selectedPrintInvoice.otherCharges > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-semibold uppercase text-[9px] tracking-wider font-sans">Other Miscellaneous Charges</span>
                    <span className="font-mono">PKR {selectedPrintInvoice.otherCharges.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-b py-2 text-sm font-extrabold text-[#1B365D]">
                  <span className="font-sans">NET PAYABLE BILLING</span>
                  <span className="font-mono">PKR {selectedPrintInvoice.total.toLocaleString()}</span>
                </div>

                <div className="text-[10px] text-slate-400 space-y-1 font-mono pt-1 text-right">
                  <p>* Dynamic WHT Tax Code Deductible: <strong>PKR {selectedPrintInvoice.whtAmount.toLocaleString()} ({settings.whtRate}%)</strong></p>
                  <p>Payable net of Withholding Tax: <strong>PKR {(selectedPrintInvoice.total - selectedPrintInvoice.whtAmount).toLocaleString()}</strong></p>
                </div>
              </div>
            </div>

            {/* Signature blocks */}
            {settings.showSignatureLine !== false && (
              <div className="grid grid-cols-3 gap-8 pt-10 border-t text-center font-mono text-[9px] text-slate-500 uppercase select-none mt-6 signature-block-row">
                <div className="space-y-4 flex flex-col items-center">
                  <div className="w-full border-b border-slate-300 h-10 flex items-end justify-center">
                    <span className="font-serif italic text-blue-800 font-bold text-xs tracking-wider select-none translate-y-1.5 leading-none">
                      ✍️ {currentUsername || "Accounts Operator"}
                    </span>
                  </div>
                  <span>Prepared By Accounts</span>
                </div>
                <div className="space-y-4 flex flex-col items-center">
                  <div className="w-full border-b border-slate-300 h-10 flex items-end justify-center relative">
                    {settings.userSignature ? (
                      <img 
                        src={settings.userSignature} 
                        alt="Authorized Signature" 
                        className="max-h-12 object-contain absolute bottom-1 signature-image-img"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="font-serif italic text-rose-800 font-bold text-xs tracking-wider select-none translate-y-1.5 leading-none">
                        ✍️ {settings.userSignatureName || settings.ownerName || "Director Accounts"}
                      </span>
                    )}
                  </div>
                  <span>Authorized Approval</span>
                </div>
                <div className="space-y-4 flex flex-col items-center">
                  <div className="w-full border-b border-slate-300 h-10"></div>
                  <span>Receiver Sign &amp; Stamp</span>
                </div>
              </div>
            )}
          </div>
        </PrintPreviewModal>
      )}

      {/* QUICK ADD PRODUCT OVERLAY MODAL */}
      <QuickAddProductModal
        isOpen={isAddProdModalOpen}
        onClose={() => setIsAddProdModalOpen(false)}
        state={state}
        onAddProduct={onAddProduct}
        onAddAuditLog={onAddAuditLog}
        onSuccess={(newCode) => {
          setCurrentItemCode(newCode);
          // Auto select and map the rate
          const match = state.products.find((p) => p.itemCode === newCode) || products.find((p) => p.itemCode === newCode);
          if (match) {
            setCurrentItemRate(match.saleRate);
          } else {
            // Hard coded default fallback just in case
            setCurrentItemRate(0);
          }
        }}
      />

      {/* RENDERED PENDING RECEIVABLES PRINT PREVIEW MODAL */}
      {isReceivablesModalOpen && (
        <PrintPreviewModal
          isOpen={isReceivablesModalOpen}
          onClose={() => setIsReceivablesModalOpen(false)}
          title="Print Receivables Summary Report - A4 Portrait"
        >
          <div className="text-slate-800 relative font-sans text-left space-y-6">
            <DocumentHeader settings={settings}>
              <div className="text-right space-y-1">
                <span className="bg-indigo-900/10 text-indigo-950 font-extrabold text-xs px-2.5 py-1 rounded tracking-widest block uppercase text-center border border-indigo-900/20 select-none">
                  Receivables Summary
                </span>
                <div className="text-xs font-mono text-slate-600 pt-2 space-y-0.5">
                  <p><strong>FBR STRN:</strong> {settings.strn}</p>
                  <p><strong>FBR NTN:</strong> {settings.ntn}</p>
                  <p><strong>As of Date:</strong> 2026-06-17</p>
                </div>
              </div>
            </DocumentHeader>

            <div className="border-t border-b border-slate-200 py-3 grid grid-cols-3 gap-4 text-center">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Total Outstanding Accounts</span>
                <span className="font-mono font-black text-slate-800 text-sm block">
                  {invoices.filter(inv => inv.status !== "PAID").length} Invoices
                </span>
              </div>
              <div className="space-y-1 border-x border-slate-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Total Closed/Paid value</span>
                <span className="font-mono font-black text-emerald-700 text-lg block">
                  PKR {invoices.filter(i => i.status === "PAID").reduce((sum, i) => sum + i.total, 0).toLocaleString()}
                </span>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Total Pending Receivables</span>
                <span className="font-mono font-black text-red-700 text-lg block">
                  PKR {invoices.filter(inv => inv.status !== "PAID").reduce((sum, i) => sum + (i.total - i.amountPaid), 0).toLocaleString()}
                </span>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 font-mono">Pending Receivables Breakdown Table</h4>
              <div className="border border-slate-300 rounded overflow-hidden text-xs">
                <table className="min-w-full text-left table-auto border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-300 font-bold font-mono text-[10px] uppercase tracking-wider text-slate-600">
                    <tr>
                      <th className="px-3 py-2 border-r border-slate-200">Invoice No</th>
                      <th className="px-3 py-2 border-r border-slate-200">Tax Date</th>
                      <th className="px-3 py-2 border-r border-slate-200">Customer Registered Entity</th>
                      <th className="px-3 py-2 border-r border-slate-200">Terms / Credit Limit</th>
                      <th className="px-3 py-2 border-r border-slate-200 text-right">Invoice Total</th>
                      <th className="px-3 py-2 border-r border-slate-200 text-right">Paid Amount</th>
                      <th className="px-3 py-2 border-r border-slate-200 text-right">Outstanding Balance</th>
                      <th className="px-3 py-2 text-center font-sans font-bold">Days Overdue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-slate-700 font-mono">
                    {invoices.filter(inv => inv.status !== "PAID").length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-8 text-center text-slate-400 font-sans font-medium text-xs">
                          Excellent status! There are currently no pending receivables/outstanding balances in this Pakistani Tax Office account directories.
                        </td>
                      </tr>
                    ) : (
                      invoices.filter(inv => inv.status !== "PAID").map((inv) => {
                        const outstandingAmt = inv.total - inv.amountPaid;
                        const invDate = new Date(inv.invoiceDate);
                        const currentRefDate = new Date("2026-06-17");
                        let daysOutstanding = Math.floor((currentRefDate.getTime() - invDate.getTime()) / (1000 * 3600 * 24));
                        if (isNaN(daysOutstanding) || daysOutstanding < 0) daysOutstanding = 0;

                        // Find customer details for NTN/STRN and Credit limit
                        const customer = parties.find(p => p.code === inv.customerCode);
                        const creditLimitStr = customer ? `PKR ${customer.creditLimit.toLocaleString()}` : "N/A";

                        return (
                          <tr key={inv.invoiceNumber} className="hover:bg-slate-50/50">
                            <td className="px-3 py-2 border-r border-slate-200 font-bold">{inv.invoiceNumber}</td>
                            <td className="px-3 py-2 border-r border-slate-200">{inv.invoiceDate}</td>
                            <td className="px-3 py-2 border-r border-slate-200 text-slate-900 font-sans font-semibold">
                              <div>{inv.customerName}</div>
                              {customer && (
                                <div className="text-[9px] text-slate-400 font-mono">NTN: {customer.ntn || "N/A"} | STRN: {customer.strn || "N/A"}</div>
                              )}
                            </td>
                            <td className="px-3 py-2 border-r border-slate-200 font-sans">
                              <div className="font-semibold text-slate-850">{inv.paymentTerms || "N/A"}</div>
                              <div className="text-[9px] text-slate-400 font-mono">Limit: {creditLimitStr}</div>
                            </td>
                            <td className="px-3 py-2 border-r border-slate-200 text-right">PKR {inv.total.toLocaleString()}</td>
                            <td className="px-3 py-2 border-r border-slate-200 text-right text-emerald-700 font-bold">PKR {inv.amountPaid.toLocaleString()}</td>
                            <td className="px-3 py-2 border-r border-slate-200 text-right text-rose-750 font-bold">PKR {outstandingAmt.toLocaleString()}</td>
                            <td className="px-3 py-2 text-center text-amber-800 font-bold">
                              {daysOutstanding} Days
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  {invoices.filter(inv => inv.status !== "PAID").length > 0 && (
                    <tfoot className="bg-slate-50 border-t border-slate-300 font-bold font-mono text-slate-800">
                      <tr>
                        <td colSpan={4} className="px-3 py-2.5 text-right font-sans uppercase text-[10px] tracking-wider text-slate-500">Corporate Sum Totals:</td>
                        <td className="px-3 py-2.5 text-right border-l border-slate-200">
                          PKR {invoices.filter(inv => inv.status !== "PAID").reduce((sum, i) => sum + i.total, 0).toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 text-right text-emerald-700 border-l border-slate-200">
                          PKR {invoices.filter(inv => inv.status !== "PAID").reduce((sum, i) => sum + i.amountPaid, 0).toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 text-right text-rose-700 border-l border-slate-200">
                          PKR {invoices.filter(inv => inv.status !== "PAID").reduce((sum, i) => sum + (i.total - i.amountPaid), 0).toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 bg-slate-100"></td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>

            {/* Standard signatures & legal disclaimers */}
            <div className="grid grid-cols-2 gap-12 pt-12 select-none">
              <div className="space-y-4 text-center">
                <div className="w-full border-b border-slate-300 h-6 font-mono text-xs text-slate-300"></div>
                <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-sans">Authorized Ledger In-Charge</div>
              </div>
              <div className="space-y-4 text-center">
                <div className="w-full border-b border-slate-300 h-6 font-mono text-xs text-slate-300"></div>
                <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-sans">Finance Auditor Approval / CFO Sign</div>
              </div>
            </div>

            <div className="text-[9px] text-slate-400 font-sans border-t pt-4 leading-relaxed italic text-center select-none">
              This is a system-generated outstanding receivables validation ledger sheet specifically designed for audit reconciliation procedures. All listed entities are verified against regional Pakistani sales taxation boards records. Keep files confidential.
            </div>
          </div>
        </PrintPreviewModal>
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
            setCustomerCode(newCode);
          }}
          defaultType="CUSTOMER"
        />
      )}

      {/* EMAIL DISPATCH INVOICE PDF MODAL */}
      {isEmailModalOpen && selectedEmailInvoice && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white border text-left border-slate-200 rounded-xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col font-sans">
            {/* Header */}
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-indigo-400" />
                <div>
                  <h3 className="font-bold text-sm tracking-tight">Direct Invoice Email Engine</h3>
                  <p className="text-[10px] text-slate-400">SMTP Relay System Integration</p>
                </div>
              </div>
              <button
                onClick={() => setIsEmailModalOpen(false)}
                className="text-slate-400 hover:text-white transition cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            {/* Content Info */}
            <div className="p-5 space-y-4">
              <div className="bg-blue-50 border border-blue-200/60 p-3 rounded-lg text-xs leading-relaxed text-blue-950 flex gap-2">
                <AlertCircle className="w-4 h-4 text-blue-800 shrink-0 mt-0.5" />
                <div>
                  Our transaction system compiles the tax invoice PDF in the background and signs it with your cryptographic corporate logo before relaying it directly.
                </div>
              </div>

              {/* Form entries */}
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-500 font-bold mb-1 uppercase text-[9px] tracking-wider font-mono">Recipient Email (Registered Customer Code: {selectedEmailInvoice.customerCode})</label>
                  <input
                    type="email"
                    value={emailTo}
                    onChange={(e) => setEmailTo(e.target.value)}
                    placeholder="e.g. buyer@pakistanimports.pk"
                    className="w-full font-sans font-medium text-xs p-2 border border-slate-200 bg-white rounded-lg focus:ring-1 focus:outline-none focus:ring-indigo-600 hover:border-slate-300"
                  />
                  {!emailTo && (
                    <p className="text-rose-600 font-bold text-[9px] mt-1 flex items-center gap-1 font-sans">
                      ⚠️ No customer email on file! Please enter one manually.
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-slate-500 font-bold mb-1 uppercase text-[9px] tracking-wider font-mono">Email Subject Line</label>
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    className="w-full font-sans font-semibold text-xs p-2 border border-slate-200 bg-white rounded-lg focus:ring-1 focus:outline-none focus:ring-indigo-600 hover:border-slate-300"
                  />
                </div>

                <div>
                  <label className="block text-slate-500 font-bold mb-1 uppercase text-[9px] tracking-wider font-mono">Message Narrative</label>
                  <textarea
                    rows={6}
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    className="w-full font-sans text-xs p-2.5 border border-slate-200 bg-white rounded-lg focus:ring-1 focus:outline-none focus:ring-indigo-600 hover:border-slate-300 resize-none font-mono text-[10px]"
                  />
                </div>

                <div className="bg-slate-50 border rounded-lg p-3 text-[10px] text-slate-500 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-1 px-2 bg-slate-200 text-slate-700 rounded font-mono font-bold text-[8px] uppercase">PDF Attachment</div>
                    <span className="font-mono text-slate-600 font-bold">{selectedEmailInvoice.invoiceNumber}.pdf</span>
                  </div>
                  <span className="font-bold text-slate-400">~148 KB</span>
                </div>
              </div>
            </div>

            {/* Footer buttons */}
            <div className="px-5 py-3.5 bg-slate-50 border-t flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setIsEmailModalOpen(false)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-bold cursor-pointer transition select-none uppercase text-[10px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSendEmail}
                disabled={isSendingEmail}
                className={`px-5 py-2 font-extrabold text-white rounded-lg cursor-pointer transition select-none uppercase text-[10px] flex items-center gap-1.5 ${isSendingEmail ? 'bg-indigo-300 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700 shadow-sm'}`}
              >
                {isSendingEmail ? (
                  <>
                    <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Relaying Email...
                  </>
                ) : (
                  <>
                    <Mail className="w-3.5 h-3.5" /> Dispatch Document
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CAMERA BARCODE SCANNER OVERLAY MODAL */}
      {isCameraScannerOpen && (
        <BarcodeScanner
          onScan={(decodedText) => {
            handleProductChange(decodedText);
            setIsCameraScannerOpen(false);
          }}
          onClose={() => setIsCameraScannerOpen(false)}
        />
      )}

      {/* BULK EMAIL SCHEDULING MODAL */}
      {isBulkEmailModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-[999]" style={{backdropFilter: 'blur(3px)'}}>
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden flex flex-col font-sans relative border border-slate-200">
            <div className="px-5 py-4 border-b flex justify-between items-center bg-slate-50/50">
              <h2 className="text-sm font-black text-slate-800 tracking-tight flex items-center gap-1.5 uppercase">
                <Mail className="w-4 h-4 text-indigo-600" /> Queue Email Dispatch
              </h2>
            </div>
            <div className="p-5 flex-1 overflow-y-auto">
              <p className="text-xs text-slate-600 font-medium mb-4">
                You are about to queue <strong>{selectedInvoiceIds.length}</strong> invoices for automated PDF dispatch. Set a scheduled time for sending.
              </p>
              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1 tracking-wider">Scheduled Time</label>
                <input
                  type="datetime-local"
                  value={bulkEmailTime}
                  onChange={e => setBulkEmailTime(e.target.value)}
                  className="w-full text-xs p-2 border bg-white rounded focus:ring-1 focus:ring-indigo-600"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setIsBulkEmailModalOpen(false)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-bold cursor-pointer transition select-none uppercase text-[10px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if(onUpdateBulkInvoices) {
                    const queued = invoices.filter(i => selectedInvoiceIds.includes(i.invoiceNumber)).map(i => ({
                      ...i,
                      emailQueueStatus: "PENDING" as const,
                      emailScheduledTime: bulkEmailTime || new Date().toISOString()
                    }));
                    onUpdateBulkInvoices(queued);
                    onAddAuditLog("Bulk Email Queued", `Queued ${queued.length} invoices for automated email dispatch at ${bulkEmailTime || 'immediately'}.`);
                    setSelectedInvoiceIds([]);
                    setIsBulkEmailModalOpen(false);
                    alert("Invoices queued successfully!");
                  }
                }}
                className="px-5 py-2 font-extrabold text-white rounded-lg cursor-pointer transition select-none uppercase text-[10px] flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 shadow-sm"
              >
                Queue Selected
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

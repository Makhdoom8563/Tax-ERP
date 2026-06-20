/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { 
  FileText, 
  Plus, 
  Trash2, 
  Printer, 
  ChevronLeft, 
  Eye, 
  ArrowRightLeft, 
  Sparkles, 
  CheckCircle, 
  AlertTriangle,
  Download,
  MessageCircle,
  Mail
} from "lucide-react";
import { Quotation, InvoiceItem, Party, Product, Invoice } from "../types";
import { ERPDataState } from "../utils/excelExporter";
import { generateQuotationPDF } from "../utils/pdfGenerator";
import CompanyLogo from "./CompanyLogo";
import { DocumentHeader } from "./DocumentHeader";
import { PrintPreviewModal } from "./PrintPreviewModal";
import { QRCodeSVG } from "qrcode.react";
import QuickAddProductModal from "./QuickAddProductModal";
import QuickAddPartyModal from "./QuickAddPartyModal";

interface QuotationModuleProps {
  state: ERPDataState;
  onSaveQuotation: (quote: Quotation) => void;
  onConvertQuoteToInvoice: (quoteNo: string, invoice: Invoice) => void;
  onAddAuditLog: (action: string, s: string) => void;
  onAddParty?: (party: Party) => void;
  onAddProduct?: (product: Product) => void;
  currentUsername?: string;
  currentUserRole?: string;
}

export default function QuotationModule({ state, onSaveQuotation, onConvertQuoteToInvoice, onAddAuditLog, onAddParty, onAddProduct, currentUsername, currentUserRole }: QuotationModuleProps) {
  const { quotations, parties, products, settings, invoices } = state;
  const densityHover = "hover:bg-slate-50";
  const densityClass = settings.uiDensity === "Compact" ? "py-1.5" : settings.uiDensity === "Relaxed" ? "py-4" : "py-2.5";

  const [viewMode, setViewMode] = useState<"LIST" | "CREATE">("LIST");
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const [selectedPrintQuote, setSelectedPrintQuote] = useState<Quotation | null>(null);
  const [isAddProdModalOpen, setIsAddProdModalOpen] = useState(false);
  const [isAddPartyModalOpen, setIsAddPartyModalOpen] = useState(false);

  // Form states
  const [customerCode, setCustomerCode] = useState("");
  const [quotationDate, setQuotationDate] = useState(new Date().toISOString().split("T")[0]);
  const [validityDays, setValidityDays] = useState(15);
  const [terms, setTerms] = useState("Quoted rates are firm for 15 days from quote date due to paper GSM market fluctuations.");
  const [freight, setFreight] = useState(0);

  // Grid list
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [currentItemCode, setCurrentItemCode] = useState("");
  const [currentItemQty, setCurrentItemQty] = useState(1);
  const [currentItemRate, setCurrentItemRate] = useState(0);

  // General parameters
  const [discount, setDiscount] = useState(0);

  // Local errors logger
  const [errors, setErrors] = useState<string[]>([]);

  const customersList = parties.filter((p) => p.type === "CUSTOMER" || p.type === "BOTH");

  // Auto Number calculation
  const generateNextQuotationNumber = (): string => {
    const defaultPrefix = settings.quotationPrefix; // QN-2026
    const numericQuotes = quotations
      .filter((q) => q.quotationNumber.startsWith(defaultPrefix))
      .map((q) => {
        const parts = q.quotationNumber.split("-");
        const num = Number(parts[parts.length - 1]);
        return isNaN(num) ? 0 : num;
      });

    const maxNum = numericQuotes.length > 0 ? Math.max(...numericQuotes) : 0;
    const nextNum = maxNum + 1;
    return `${defaultPrefix}-${String(nextNum).padStart(6, "0")}`;
  };

  const handleProductChange = (codeStr: string) => {
    setCurrentItemCode(codeStr);
    const prod = products.find((p) => p.itemCode === codeStr);
    if (prod) {
      setCurrentItemRate(prod.saleRate);
    }
  };

  const addItemToGrid = () => {
    if (!currentItemCode) {
      setErrors(["Product selection is mandatory to add to quotation grid"]);
      return;
    }
    if (currentItemQty <= 0) {
      setErrors(["Quantity must be a positive integer"]);
      return;
    }

    const prod = products.find((p) => p.itemCode === currentItemCode);
    if (!prod) return;

    if (items.some((it) => it.itemCode === currentItemCode)) {
      setItems(items.map((it) => it.itemCode === currentItemCode ? { ...it, quantity: it.quantity + currentItemQty } : it));
    } else {
      const colLine: InvoiceItem = {
        id: `qline-${Date.now()}`,
        itemCode: currentItemCode,
        description: prod.description,
        quantity: currentItemQty,
        rate: currentItemRate,
        unit: prod.unit,
        gstRate: prod.gstRate,
        discountVal: 0,
        hsCode: prod.hsCode
      };
      setItems([...items, colLine]);
    }
    setCurrentItemCode("");
    setCurrentItemQty(1);
    setCurrentItemRate(0);
    setErrors([]);
  };

  const removeItemFromGrid = (id: string) => {
    setItems(items.filter((it) => it.id !== id));
  };

  const subtotal = items.reduce((sum, it) => sum + it.quantity * it.rate, 0);
  const gstBase = Math.max(0, subtotal - discount);
  const gstAmount = Math.round((gstBase * settings.gstRate) / 100);
  const total = gstBase + gstAmount + Number(freight);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerCode) {
      setErrors(["Please select a client for this commercial quotation"]);
      return;
    }
    if (items.length === 0) {
      setErrors(["At least 1 item is required in the proposal grid"]);
      return;
    }

    const selectedCust = parties.find((p) => p.code === customerCode);
    if (!selectedCust) return;

    const qnNumber = generateNextQuotationNumber();

    const quotePayload: Quotation = {
      quotationNumber: qnNumber,
      quotationDate,
      customerCode,
      customerName: selectedCust.name,
      items,
      subtotal,
      discount,
      gstAmount,
      freight: Number(freight),
      total,
      validityDays,
      terms,
      status: "PENDING",
      approvalStatus: "PENDING"
    };

    onSaveQuotation(quotePayload);
    onAddAuditLog("Create Quotation Record", `Saved commercial quotation ${qnNumber} for client ${selectedCust.name}. Value: PKR ${total.toLocaleString()}`);

    setSelectedPrintQuote(quotePayload);
    setViewMode("PRINT");

    setCustomerCode("");
    setItems([]);
    setDiscount(0);
    setFreight(0);
    setErrors([]);
  };

  // Convert Quotation into dynamic Sales Invoice Record (1 Click!)
  const handleConvertCommand = (quoteObj: Quotation) => {
    // Generate Invoice auto numbers
    const defaultPrefix = settings.invoicePrefix;
    const numericInvoices = invoices
      .filter((i) => i.invoiceNumber.startsWith(defaultPrefix))
      .map((i) => {
        const parts = i.invoiceNumber.split("-");
        const num = Number(parts[parts.length - 1]);
        return isNaN(num) ? 0 : num;
      });
    const maxNum = numericInvoices.length > 0 ? Math.max(...numericInvoices) : 0;
    const nextInvNo = `${defaultPrefix}-${String(maxNum + 1).padStart(6, "0")}`;

    const custObj = parties.find((p) => p.code === quoteObj.customerCode);
    const whtPercent = settings.whtRate;
    const computedWhtVal = Math.round(((quoteObj.subtotal - quoteObj.discount) * whtPercent) / 100);

    const convertedInv: Invoice = {
      invoiceNumber: nextInvNo,
      invoiceDate: new Date().toISOString().split("T")[0],
      customerCode: quoteObj.customerCode,
      customerName: quoteObj.customerName,
      ntn: custObj ? custObj.ntn : "",
      strn: custObj ? custObj.strn : "",
      currency: settings.currency || "PKR",
      exchangeRate: settings.exchangeRate || 1,
      items: quoteObj.items.map(it => ({ ...it, id: `converted-${it.id}` })),
      subtotal: quoteObj.subtotal,
      discount: quoteObj.discount,
      gstAmount: quoteObj.gstAmount,
      freight: quoteObj.freight,
      otherCharges: 0,
      total: quoteObj.total,
      whtAmount: computedWhtVal,
      netPayable: quoteObj.total,
      whtStatus: "PENDING",
      status: "UNPAID",
      amountPaid: 0,
      remarks: `Automatically converted from commercial quotation ref code ${quoteObj.quotationNumber}.`,
      paymentTerms: custObj ? custObj.paymentTerms : "15 Days",
      approvalStatus: "PENDING",
      revision: 0
    };

    onConvertQuoteToInvoice(quoteObj.quotationNumber, convertedInv);
    onAddAuditLog("Convert Quotation to Invoice", `Successfully converted proposal ${quoteObj.quotationNumber} in single-click task into Sales Invoice ${nextInvNo}.`);
    
    // Toast action
    alert(`Quotation successfully converted! Rendered Sales Invoice: ${nextInvNo}`);
    setViewMode("LIST");
  };

  return (
    <div id="quotation-module-root" className="space-y-6">
      {/* VIEW 1: DRAFT LISTS */}
      {viewMode === "LIST" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b pb-4 gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-850 tracking-tight font-sans">Commercial Quotations</h1>
              <p className="text-sm text-slate-500 font-sans mt-0.5">Draft material offers and convert them immediately to standard invoices in 1 click</p>
            </div>
            <button
              id="btn-create-quotation"
              onClick={() => setViewMode("CREATE")}
              className="bg-blue-700 hover:bg-blue-800 text-white rounded px-4 py-2 font-semibold text-xs transition flex items-center gap-1.5 cursor-pointer max-w-xs self-start shadow-sm"
            >
              <Plus className="w-4 h-4" /> Create Material Quotation
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto shadow-sm">
            <table className="min-w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-400 font-mono text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Quote Number</th>
                  <th className="px-4 py-3">Proposal Date</th>
                  <th className="px-4 py-3">Customer Target</th>
                  <th className="px-4 py-3 text-right">Taxable Subtotal</th>
                  <th className="px-4 py-3 text-right">Draft total (Inc. Tax)</th>
                  <th className="px-4 py-3 text-center">Validity</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-center">A4 sheet preview</th>
                  <th className="px-4 py-3 text-center">Invoice conversion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans text-slate-600">
                {quotations.length > 0 ? (
                  quotations.map((q) => (
                    <tr key={q.quotationNumber} className="hover:bg-blue-50/50 transition-colors">
                      <td className={`px-4 ${densityClass} font-mono font-bold text-slate-800`}>{q.quotationNumber}</td>
                      <td className={`px-4 ${densityClass} font-mono`}>{q.quotationDate}</td>
                      <td className={`px-4 ${densityClass} font-semibold text-slate-800`}>{q.customerName}</td>
                      <td className={`px-4 ${densityClass} text-right font-mono font-medium`}>PKR {q.subtotal.toLocaleString()}</td>
                      <td className={`px-4 ${densityClass} text-right font-mono font-bold text-slate-855`}>PKR {q.total.toLocaleString()}</td>
                      <td className={`px-4 ${densityClass} text-center font-mono`}>{q.validityDays} Days</td>
                      <td className={`px-4 ${densityClass} text-center`}>
                        <span className={`inline-block text-[10px] px-2 py-0.5 rounded font-bold font-mono tracking-wide ${q.status === 'CONVERTED' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                          {q.status}
                        </span>
                      </td>
                      <td className={`px-4 ${densityClass} text-center`}>
                        <div className="flex items-center justify-center gap-1.5">
                          {q.approvalStatus !== 'APPROVED' ? (
                            <>
                              <span className="text-[9px] text-rose-500 font-bold bg-rose-50 px-1 rounded border border-rose-200 whitespace-nowrap">Draft (Unapproved)</span>
                              {currentUserRole === 'MANAGER' && (
                                <button
                                  onClick={() => {
                                    if(confirm("Approve this quotation?")) {
                                      onSaveQuotation({ ...q, approvalStatus: 'APPROVED', approvedBy: currentUsername });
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
                                  const party = parties.find(p => p.code === q.customerCode);
                                  if (party && party.whatsApp) {
                                    const msg = `Hello, here is your quotation: ${q.quotationNumber}. Total: ${q.total}.`;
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
                                  setSelectedPrintQuote(q);
                                  setIsPrintPreviewOpen(true);
                                  onAddAuditLog("Print Preview Generated", `Quotation ${q.quotationNumber} was sent to print preview by ${currentUsername}.`);
                                }}
                                className="px-2 py-1 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs rounded transition flex items-center gap-1 cursor-pointer font-medium"
                                title="Print quotation on A4 format"
                              >
                                <Eye className="w-3 h-3" /> A4
                              </button>
                              <button
                                onClick={() => generateQuotationPDF(q, settings)}
                                className="px-2 py-1 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/80 text-emerald-700 text-xs rounded transition flex items-center gap-1 cursor-pointer font-medium"
                                title="Direct download PDF quotation document"
                              >
                                <Download className="w-3 h-3" /> PDF
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                      <td className={`px-4 ${densityClass} text-center`}>
                        {q.status === 'PENDING' && q.approvalStatus === 'APPROVED' ? (
                          <button
                            onClick={() => handleConvertCommand(q)}
                            className="bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-700 text-xs font-bold px-2.5 py-1.5 rounded cursor-pointer font-sans inline-flex items-center gap-1 transition"
                            title="Directly create FBR compliant sales invoice from quote"
                          >
                            <ArrowRightLeft className="w-3 h-3 text-indigo-600" /> Convert 1-Click
                          </button>
                        ) : (
                          q.status === 'PENDING' ? (
                            <span className="text-[10px] text-slate-400 font-bold block w-full whitespace-nowrap">
                              Requires Approval
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400 font-mono italic">
                              Converted ({q.convertedInvoiceNumber})
                            </span>
                          )
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-slate-400 italic font-mono text-xs">
                      No material proposals registered. Click Create to compile.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: NEW PROPOSAL GENERATION */}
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
              <h2 className="font-bold text-slate-800 text-sm tracking-wide uppercase">Draft Commercial Quotation Proposal</h2>
            </div>
            <span className="text-xs font-mono font-bold text-slate-500 bg-slate-200 rounded px-2.5 py-1">
              AUTO-NUMBER: {generateNextQuotationNumber()}
            </span>
          </div>

          <div className="p-6 space-y-6">
            {errors.length > 0 && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded text-rose-700 text-xs font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errors[0]}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-semibold text-slate-500 uppercase">Target Customer *</label>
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
                  <option value="">-- Choose Client --</option>
                  {customersList.map((c) => (
                    <option key={c.code} value={c.code}>
                      [{c.code}] {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Proposal Date *</label>
                <input
                  type="date"
                  value={quotationDate}
                  onChange={(e) => setQuotationDate(e.target.value)}
                  className="w-full text-xs font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Validity period (Days)</label>
                <input
                  type="number"
                  value={validityDays}
                  onChange={(e) => setValidityDays(Number(e.target.value))}
                  className="w-full text-xs font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                />
              </div>
            </div>

            {/* SELECTION GRID */}
            <div className="p-4 bg-slate-50 border rounded-lg space-y-4">
              <span className="text-xs font-bold text-slate-700 font-mono block uppercase">Interactive Proposal Grid</span>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <div className="md:col-span-2">
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-[10px] font-semibold text-slate-500 uppercase">Choose catalog product</label>
                    {onAddProduct && (
                      <button
                        type="button"
                        onClick={() => setIsAddProdModalOpen(true)}
                        className="text-[10px] font-bold text-blue-800 hover:text-blue-900 flex items-center gap-0.5 cursor-pointer"
                      >
                        + Quick Add
                      </button>
                    )}
                  </div>
                  <select
                    value={currentItemCode}
                    onChange={(e) => handleProductChange(e.target.value)}
                    className="w-full text-xs p-2 border bg-white rounded"
                  >
                    <option value="">-- Choose Item --</option>
                    {products.map((p) => (
                      <option key={p.itemCode} value={p.itemCode}>
                        [{p.itemCode}] {p.description} (Selling: PKR {p.saleRate})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1 uppercase">Quoted price rate</label>
                  <input
                    type="number"
                    value={currentItemRate}
                    onChange={(e) => setCurrentItemRate(Number(e.target.value))}
                    className="w-full text-xs font-mono p-2 border bg-white rounded"
                  />
                </div>
                <div className="flex gap-2 items-end">
                  <div className="flex-1">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1 uppercase">Order Qty</label>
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
                    className="bg-blue-800 hover:bg-blue-900 text-white rounded p-2.5 flex items-center justify-center cursor-pointer transition shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Proposals line lists */}
              <div className="border bg-white rounded overflow-x-auto">
                <table className="min-w-full text-xs text-left">
                  <thead className="bg-slate-100 font-mono uppercase text-slate-600 text-[10px] border-b">
                    <tr>
                      <th className="px-3 py-2">Item Code</th>
                      <th className="px-3 py-2">Description</th>
                      <th className="px-3 py-2 text-right">Order Qty</th>
                      <th className="px-3 py-2 text-right">Quoted price</th>
                      {settings.showHsCode && <th className="px-3 py-2 text-right">HS Code</th>}
                      {settings.showBarcode && <th className="px-3 py-2 text-right">Barcode</th>}
                      <th className="px-3 py-2 text-right">Line value (Ex-Tax)</th>
                      <th className="px-3 py-2 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.length > 0 ? (
                      items.map((it) => (
                        <tr key={it.id}>
                          <td className="px-3 py-2 font-mono font-semibold">{it.itemCode}</td>
                          <td className="px-3 py-2 text-slate-700">{it.description}</td>
                          <td className="px-3 py-2 text-right font-mono">{it.quantity} {it.unit}</td>
                          <td className="px-3 py-2 text-right font-mono">PKR {it.rate.toLocaleString()}</td>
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
                        <td colSpan={6} className="px-3 py-4 text-center text-slate-400 italic font-mono">
                          No lines proposed. Add active items.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* COMMERCIAL DETAILS SUMS */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Special Terms &amp; Dispatch Clauses</label>
                <textarea
                  rows={3}
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  className="w-full text-xs p-2.5 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                />
              </div>

              {/* Summaries dynamic tallies */}
              <div className="bg-slate-50 border rounded-lg p-4 font-mono text-xs text-slate-600 space-y-2">
                <div className="flex justify-between">
                  <span>Draft Subtotal:</span>
                  <span className="font-bold text-slate-800">PKR {subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center gap-4">
                  <span>Discount Allowance:</span>
                  <input
                    type="number"
                    value={discount}
                    onChange={(e) => setDiscount(Number(e.target.value))}
                    className="w-28 text-right font-mono text-xs border bg-white rounded p-1"
                  />
                </div>
                <div className="flex justify-between">
                  <span>Estimated FBR GST Tax ({settings.gstRate}%):</span>
                  <span className="font-bold text-indigo-600">PKR {gstAmount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center gap-4">
                  <span>Freight transport estimates:</span>
                  <input
                    type="number"
                    value={freight}
                    onChange={(e) => setFreight(Number(e.target.value))}
                    className="w-28 text-right font-mono text-xs border bg-white rounded p-1"
                  />
                </div>
                <div className="flex justify-between text-sm pt-2 border-t font-sans border-slate-300 font-extrabold text-slate-900">
                  <span>Estimated Net Offer Total:</span>
                  <span>PKR {total.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 bg-slate-50 border-t flex justify-end gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode("LIST")}
              className="px-4 py-2 border rounded hover:bg-slate-100 text-slate-500 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-800 hover:bg-blue-900 text-white rounded cursor-pointer"
            >
              Save Proposal and Preview A4
            </button>
          </div>
        </form>
      )}

      {/* VIEW 3: PRINTABLE A4 PROPOSAL DOCUMENT */}
      {viewMode === "PRINT" && selectedPrintQuote && (
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-slate-100 p-3 rounded-lg border print:hidden select-none">
            <button
              onClick={() => setViewMode("LIST")}
              className="px-3 py-1.5 border bg-white hover:bg-slate-50 text-xs rounded transition text-slate-700 font-semibold cursor-pointer"
            >
              Back to Proposals Registry
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  if (!selectedPrintQuote) return;
                  // First generate the Quotation A4 PDF
                  await generateQuotationPDF(selectedPrintQuote, settings);
                  
                  // Retrieve registered customer’s email info
                  const customer = parties.find(p => p.code === selectedPrintQuote.customerCode);
                  const recipientEmail = customer?.email || "";
                  
                  // Compose a premium, highly professional proposal draft matching standard trade codes
                  const subject = encodeURIComponent(`Quotation Proposal [${selectedPrintQuote.quotationNumber}] - ${settings.companyName}`);
                  const emailBodyText = `Dear ${selectedPrintQuote.customerName},\n\nWe are pleased to present our pricing proposal and formal Quotation (Quotation #: ${selectedPrintQuote.quotationNumber}, Date: ${selectedPrintQuote.quotationDate}) which has been downloaded as a PDF.\n\nSummary of Proposed Charges:\n- Subtotal Base Amount: PKR ${selectedPrintQuote.subtotal.toLocaleString()}\n- Sales Tax (GST): PKR ${selectedPrintQuote.gstAmount.toLocaleString()}\n- Final Quotation Amount: PKR ${selectedPrintQuote.total.toLocaleString()}\n- Validity Period: ${selectedPrintQuote.validityDays} Days\n\nPlease attach the downloaded 'Proposal_${selectedPrintQuote.quotationNumber}.pdf' document onto this email for your administrative review.\n\nThank you for giving us the opportunity to quote. We look forward to doing business. \n\nBest Regards,\n${settings.companyName}\nAddress: ${settings.address}\nPhone: ${settings.phone}`;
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
                id="btn-export-quotation-pdf"
                onClick={async () => {
                  if (selectedPrintQuote) {
                    await generateQuotationPDF(selectedPrintQuote, settings);
                  }
                }}
                className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs rounded transition font-semibold cursor-pointer flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Download PDF
              </button>
              <button
                type="button"
                onClick={() => window.confirm('Are you sure you want to print this document?') && window.print()}
                className="px-4 py-1.5 bg-blue-800 hover:bg-blue-900 text-white text-xs rounded transition font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Print Commercial Offer (A4 Format)
              </button>
            </div>
          </div>

          {/* Printable Layout A4 page sheets */}
          <div className="bg-white border p-8 shadow-sm max-w-4xl mx-auto rounded-lg text-slate-800 printing-layout relative font-sans">
            <div className="flex justify-between border-b pb-6 gap-6 items-start">
              <div>
                <div className="flex items-center gap-3">
                  <CompanyLogo className="h-12" logoDataUrl={settings.logoDataUrl} />
                  <div>
                    <h1 className="text-xl font-bold text-slate-900">{settings.companyName}</h1>
                    <p className="text-xs text-slate-500">{settings.address}</p>
                    <p className="text-xs text-slate-500 font-mono">Tel: {settings.phone}</p>
                  </div>
                </div>
              </div>

              <div className="text-right space-y-1">
                <span className="bg-amber-600/10 text-amber-950 font-extrabold text-xs px-2.5 py-1 rounded tracking-widest block uppercase text-center border border-amber-600/20 select-none">
                  Commercial Quotation
                </span>
                <div className="text-xs font-mono text-slate-600 pt-2">
                  <p><strong>Offer ref Code:</strong> {selectedPrintQuote.quotationNumber}</p>
                  <p><strong>Issue Date:</strong> {selectedPrintQuote.quotationDate}</p>
                </div>
              </div>
            </div>

            {/* Proposal billing and items */}
            <div className="py-6 border-b text-xs text-slate-700 grid grid-cols-2 gap-8">
              <div className="space-y-1.5">
                <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] block">Customer Target:</span>
                <h3 className="font-extrabold text-slate-900 text-sm leading-snug">{selectedPrintQuote.customerName}</h3>
                <p className="text-slate-500">Code reference: <strong className="font-mono">{selectedPrintQuote.customerCode}</strong></p>
              </div>
              <div className="space-y-1.5 text-right font-mono text-[11px] text-slate-500">
                <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] block mb-1">Validity Terms:</span>
                <p><strong>Tender Validity:</strong> {selectedPrintQuote.validityDays} Days</p>
                <p><strong>Quote Currency:</strong> {settings.currency}</p>
              </div>
            </div>

            <div className="border rounded-lg overflow-hidden mt-6">
              <table className="min-w-full text-xs text-left">
                <thead className="bg-[#1B365D] text-white font-mono uppercase text-[9px] border-b">
                  <tr>
                    <th className="px-3 py-2">Item Code</th>
                    <th className="px-3 py-2">Classification Specification Details</th>
                    <th className="px-3 py-2 text-right">Target Volume</th>
                    <th className="px-3 py-2 text-right">Quoted price</th>
                    <th className="px-3 py-2 text-right">Ext. Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans text-slate-600 text-[11px]">
                  {selectedPrintQuote.items.map((it) => (
                    <tr key={it.id}>
                      <td className="px-3 py-2 font-mono font-bold text-slate-800">
                        <div>{it.itemCode}</div>
                        <div className="text-[9px] font-normal text-slate-400 font-sans mt-0.5">HS: {it.hsCode || "4819.1000"}</div>
                      </td>
                      <td className="px-3 py-2">{it.description}</td>
                      <td className="px-3 py-2 text-right font-mono">{it.quantity} {it.unit}</td>
                      <td className="px-3 py-2 text-right font-mono">PKR {it.rate.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right font-mono font-bold">PKR {(it.quantity * it.rate).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Sum section */}
            <div className="grid grid-cols-2 gap-8 pt-6 pb-6 text-xs text-slate-700">
              <div className="space-y-4">
                <div className="bg-amber-50/50 p-3 rounded-lg border border-amber-200/50 text-[11px] font-sans text-slate-600 flex justify-between gap-4">
                  <div className="space-y-1">
                    <span className="font-bold text-amber-950 uppercase text-[9px] block border-b border-amber-200/50 pb-1 mb-1">Terms of proposal agreements:</span>
                    <p className="italic leading-snug">{selectedPrintQuote.terms}</p>
                  </div>
                  <div className="flex flex-col items-center justify-center shrink-0 border-l border-amber-200 pl-4 w-24">
                    <QRCodeSVG 
                      value={`${settings.companyName || 'Company'}: Verify QUOTE ${selectedPrintQuote.quotationNumber}\nClient: ${selectedPrintQuote.customerName}\nAmount: PKR ${selectedPrintQuote.total.toLocaleString()}\nDate: ${selectedPrintQuote.quotationDate}`}
                      size={64}
                      level="L"
                      includeMargin={false}
                    />
                    <span className="text-[7px] text-amber-600 font-bold uppercase mt-1 text-center tracking-widest whitespace-nowrap">Verify Doc</span>
                  </div>
                </div>
              </div>

              <div className="font-mono text-[11px] text-right space-y-2">
                <div className="flex justify-between">
                  <span>Proposal Subtotal:</span>
                  <span>PKR {selectedPrintQuote.subtotal.toLocaleString()}</span>
                </div>
                {selectedPrintQuote.discount > 0 && (
                  <div className="flex justify-between text-red-700">
                    <span>Discount applied:</span>
                    <span>- PKR {selectedPrintQuote.discount.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-400">
                  <span>FBR General Tax estimate ({settings.gstRate}%):</span>
                  <span>PKR {selectedPrintQuote.gstAmount.toLocaleString()}</span>
                </div>
                {selectedPrintQuote.freight > 0 && (
                  <div className="flex justify-between">
                    <span>Estimated freight outwards:</span>
                    <span>PKR {selectedPrintQuote.freight.toLocaleString()}</span>
                  </div>
                )}
                <hr />
                <div className="flex justify-between text-sm font-sans font-black text-slate-900 border-b pb-1 border-slate-300">
                  <span>Quoted gross Total sum:</span>
                  <span>PKR {selectedPrintQuote.total.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* Bottom signatures */}
            {settings.showSignatureLine !== false && (
              <div className="pt-16 border-t text-center font-mono text-[9px] text-slate-400 uppercase tracking-wider grid grid-cols-2 gap-8 select-none">
                <div className="space-y-4">
                  <div className="w-full border-b border-slate-200 h-6 flex items-end justify-center">
                    <span className="font-serif italic text-blue-800 font-bold text-xs tracking-wider select-none translate-y-1.5 leading-none">
                      ✍️ {currentUsername || "Sales Manager"}
                    </span>
                  </div>
                  <span>Sales Manager Signature</span>
                </div>
                <div className="space-y-4">
                  <div className="w-full border-b border-slate-200 h-6"></div>
                  <span>Tender Client acceptance Sign & Stamp</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Floating Print Button for PRINT view */}
      {viewMode === "PRINT" && selectedPrintQuote && (
        <button
          onClick={() => window.confirm('Are you sure you want to print this document?') && window.print()}
          className="fixed bottom-8 right-8 z-50 bg-blue-600 hover:bg-blue-700 text-white p-4 rounded-full shadow-2xl flex flex-col items-center justify-center print:hidden border-2 border-white cursor-pointer group"
        >
          <Printer className="w-6 h-6 group-hover:scale-110 transition-transform" />
          <span className="text-[10px] uppercase font-bold mt-1">Print Preview</span>
        </button>
      )}

      {/* QUICK ADD PRODUCT OVERLAY MODAL */}
      {onAddProduct && (
        <QuickAddProductModal
          isOpen={isAddProdModalOpen}
          onClose={() => setIsAddProdModalOpen(false)}
          state={state}
          onAddProduct={onAddProduct}
          onAddAuditLog={onAddAuditLog}
          onSuccess={(newCode) => {
            setCurrentItemCode(newCode);
            const match = state.products.find((p) => p.itemCode === newCode) || products.find((p) => p.itemCode === newCode);
            if (match) {
              setCurrentItemRate(match.saleRate);
            } else {
              setCurrentItemRate(0);
            }
          }}
        />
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
    </div>
  );
}

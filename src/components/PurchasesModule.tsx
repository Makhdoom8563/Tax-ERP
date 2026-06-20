/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { 
  Building2, 
  Plus, 
  Trash2, 
  Printer, 
  ChevronLeft, 
  Eye, 
  CheckSquare, 
  ShoppingBag, 
  AlertCircle 
} from "lucide-react";
import { Purchase, PurchaseItem, Party, Product, StockMovement } from "../types";
import { ERPDataState } from "../utils/excelExporter";
import QuickAddProductModal from "./QuickAddProductModal";
import QuickAddPartyModal from "./QuickAddPartyModal";
import CompanyLogo from "./CompanyLogo";
import { QRCodeSVG } from "qrcode.react";

interface PurchasesModuleProps {
  state: ERPDataState;
  onSavePurchase: (purchase: Purchase) => void;
  onAddAuditLog: (action: string, s: string) => void;
  onAddProduct: (prod: Product) => void;
  onAddParty?: (party: Party) => void;
  isQuickAction?: boolean;
  onCloseQuickAction?: () => void;
  isReadOnly?: boolean;
  currentUsername?: string;
}

export default function PurchasesModule({ state, onSavePurchase, onAddAuditLog, onAddProduct, onAddParty, isQuickAction, onCloseQuickAction, isReadOnly, currentUsername }: PurchasesModuleProps) {
  const { purchases, parties, products, settings } = state;

  const [viewMode, setViewMode] = useState<"LIST" | "CREATE" | "PRINT">(isQuickAction ? "CREATE" : "LIST");
  const [autoPrint, setAutoPrint] = useState(false);
  const [selectedPrintPurchase, setSelectedPrintPurchase] = useState<Purchase | null>(null);
  const [isAddProdModalOpen, setIsAddProdModalOpen] = useState(false);
  const [isAddPartyModalOpen, setIsAddPartyModalOpen] = useState(false);

  // Form states
  const [supplierCode, setSupplierCode] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().split("T")[0]);
  const [invoiceRefNo, setInvoiceRefNo] = useState("");
  const [remarks, setRemarks] = useState("");

  // Items grid lists
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [currentItemCode, setCurrentItemCode] = useState("");
  const [currentItemVariant, setCurrentItemVariant] = useState("");
  const [currentItemQty, setCurrentItemQty] = useState(1);
  const [currentItemRate, setCurrentItemRate] = useState(0);

  // General adjustments
  const [otherCharges, setOtherCharges] = useState(0);

  // Errors panel tracker
  const [errors, setErrors] = useState<string[]>([]);

  const suppliersList = parties.filter((p) => p.type === "SUPPLIER" || p.type === "BOTH");

  const generateNextPurchaseNo = (): string => {
    // Generate like PB-2026-000001
    const prefix = "PB-2026";
    const numericPB = purchases
      .filter((p) => p.purchaseNumber.startsWith(prefix))
      .map((p) => {
        const parts = p.purchaseNumber.split("-");
        const num = Number(parts[parts.length - 1]);
        return isNaN(num) ? 0 : num;
      });

    const maxNum = numericPB.length > 0 ? Math.max(...numericPB) : 0;
    const nextNum = maxNum + 1;
    return `${prefix}-${String(nextNum).padStart(6, "0")}`;
  };

  const handleProductChange = (codeStr: string) => {
    setCurrentItemCode(codeStr);
    setCurrentItemVariant("");
    const prod = products.find(p => p.itemCode === codeStr);
    if (prod) {
      setCurrentItemRate(prod.purchaseRate);
    }
  };

  const addItemToGrid = () => {
    if (!currentItemCode) {
      setErrors(["Product selection is mandatory to add purchase grid lines"]);
      return;
    }

    const prod = products.find(p => p.itemCode === currentItemCode);
    if (!prod) return;

    if (prod.variants && prod.variants.length > 0 && !currentItemVariant) {
      setErrors(["Please select a product variant/attribute"]);
      return;
    }

    if (currentItemQty <= 0) {
      setErrors(["Quantity must be a positive integer"]);
      return;
    }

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
      const lineItem: PurchaseItem = {
        id: `pline-${Date.now()}`,
        itemCode: currentItemCode,
        variant: currentItemVariant,
        description: prod.description,
        quantity: currentItemQty,
        rate: currentItemRate,
        unit: prod.unit,
        gstRate: prod.gstRate,
        hsCode: prod.hsCode
      };
      setItems([...items, lineItem]);
    }

    setCurrentItemCode("");
    setCurrentItemVariant("");
    setCurrentItemQty(1);
    setCurrentItemRate(0);
    setErrors([]);
  };

  const removeItemFromGrid = (id: string) => {
    setItems(items.filter((it) => it.id !== id));
  };

  const subtotal = items.reduce((sum, it) => sum + it.quantity * it.rate, 0);
  const gstAmount = items.reduce((sum, it) => sum + Math.round((it.quantity * it.rate * it.gstRate) / 100), 0);
  const total = subtotal + gstAmount + Number(otherCharges);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const saveErrors: string[] = [];

    if (!supplierCode) saveErrors.push("Please choose a Supplier Party");
    if (!invoiceRefNo.trim()) saveErrors.push("Supplier Invoice Reference No is mandatory for audit checks");
    if (items.length === 0) saveErrors.push("Please add at least 1 material product line item");

    if (saveErrors.length > 0) {
      setErrors(saveErrors);
      onAddAuditLog("Data Validation Error", `Failed to save purchase bill: ${saveErrors.join("; ")}`);
      return;
    }

    const suppObj = parties.find(p => p.code === supplierCode);
    if (!suppObj) return;

    const pbNo = generateNextPurchaseNo();

    const pbPayload: Purchase = {
      purchaseNumber: pbNo,
      purchaseDate,
      supplierCode,
      supplierName: suppObj.name,
      supplierInvoiceNo: invoiceRefNo.trim(),
      currency: settings.currency || "PKR",
      exchangeRate: settings.exchangeRate || 1,
      items,
      subtotal,
      gstAmount,
      otherCharges: Number(otherCharges),
      total,
      status: "UNPAID",
      amountPaid: 0,
      remarks: remarks.trim()
    };

    onSavePurchase(pbPayload);
    onAddAuditLog("Create Purchase Record", `Logged Purchase bill ${pbNo} from ${suppObj.name} for materials. Value: PKR ${total.toLocaleString()}`);

    setSelectedPrintPurchase(pbPayload);
    setViewMode("PRINT");
    if (autoPrint) {
      setTimeout(() => window.confirm('Are you sure you want to print this document?') && window.print(), 500);
    }

    // Reset Creation form
    setSupplierCode("");
    setInvoiceRefNo("");
    setItems([]);
    setOtherCharges(0);
    setRemarks("");
    setErrors([]);
  };

  const handlePrintTrigger = () => {
    window.confirm('Are you sure you want to print this document?') && window.print();
  };

  return (
    <div id="purchases-module-root" className="space-y-6">
      {/* 1. LIST MODULE PURCHASES */}
      {viewMode === "LIST" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b pb-4 gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-855 tracking-tight">Supplier Purchases</h1>
              <p className="text-sm text-slate-500 font-sans mt-0.5">Log procurement of paper, starch, adhesives, and warehouse stock additions</p>
            </div>
            {!isReadOnly && (
              <button
                id="btn-create-purchase"
                onClick={() => setViewMode("CREATE")}
                className="bg-blue-700 hover:bg-blue-800 text-white rounded px-4 py-2 font-semibold text-xs transition flex items-center gap-1.5 cursor-pointer max-w-xs self-start shadow-sm"
              >
                <Plus className="w-4 h-4" /> Log Supplier Purchase Bill
              </button>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto shadow-sm select-none">
            <table className="min-w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-400 font-mono text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Purchase ID No</th>
                  <th className="px-4 py-3">Ref Invoice Date</th>
                  <th className="px-4 py-3">Supplier Name</th>
                  <th className="px-4 py-3 font-mono">Supplier Invoice Code</th>
                  <th className="px-4 py-3 text-right">Taxable base</th>
                  <th className="px-4 py-3 text-right">Input GST</th>
                  <th className="px-4 py-3 text-right">Purchase Gross</th>
                  <th className="px-4 py-3 text-center">Settlement</th>
                  <th className="px-4 py-3 text-center">Print A4</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans text-slate-600">
                {purchases.length > 0 ? (
                  purchases.map((pb) => (
                    <tr key={pb.purchaseNumber} className="hover:bg-blue-50/50 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-slate-800">{pb.purchaseNumber}</td>
                      <td className="px-4 py-3 font-mono">{pb.purchaseDate}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-800">{pb.supplierName}</div>
                        <span className="text-[10px] text-slate-400 font-mono">Code: {pb.supplierCode}</span>
                      </td>
                      <td className="px-4 py-3 font-mono">{pb.supplierInvoiceNo}</td>
                      <td className="px-4 py-3 text-right font-mono font-medium">PKR {pb.subtotal.toLocaleString()}</td>
                      <td className="px-4 py-3 text-right font-mono text-indigo-600 font-medium">PKR {pb.gstAmount.toLocaleString()}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-slate-800">PKR {pb.total.toLocaleString()}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-block text-[10px] px-2 py-0.5 rounded font-bold font-mono tracking-wide ${pb.status === 'PAID' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                          {pb.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          onClick={() => {
                            setSelectedPrintPurchase(pb);
                            setViewMode("PRINT");
                          }}
                          className="px-3 py-1 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs rounded transition flex items-center gap-1 cursor-pointer mx-auto font-medium"
                        >
                          <Eye className="w-3.5 h-3.5" /> Print
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-slate-400 italic font-mono text-xs">
                      No purchase records currently loaded in standard ledger.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. CREATE PURCHASE BILL */}
      {viewMode === "CREATE" && (
        <form onSubmit={handleSubmit} className="bg-white border rounded-xl overflow-hidden shadow-sm font-sans text-sm text-slate-700">
          <div className="p-4 bg-slate-50 border-b flex justify-between items-center bg-slate-100">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode("LIST")}
                className="p-1 hover:bg-slate-200 rounded text-slate-500"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <h2 className="font-semibold text-slate-800 uppercase tracking-wide">Record Vendor Procurement Bill</h2>
            </div>
            <span className="text-xs font-mono font-bold text-slate-500 bg-slate-200 rounded px-2.5 py-1">
              AUTO-NUMBER: {generateNextPurchaseNo()}
            </span>
          </div>

          <div className="p-6 space-y-6">
            {errors.length > 0 && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded text-rose-700 text-xs font-semibold flex items-center gap-1.5 shadow-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errors[0]}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-semibold text-slate-500 uppercase">Select Supplier counterparty *</label>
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
                  value={supplierCode}
                  onChange={(e) => setSupplierCode(e.target.value)}
                  className="w-full text-xs p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700 font-semibold"
                  required
                >
                  <option value="">-- Choose Supplier --</option>
                  {suppliersList.map((s) => (
                    <option key={s.code} value={s.code}>
                      [{s.code}] {s.name} (Address: {s.address})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Vendor Invoice Ref No *</label>
                <input
                  type="text"
                  placeholder="e.g. INV-99231-RAW"
                  value={invoiceRefNo}
                  onChange={(e) => setInvoiceRefNo(e.target.value)}
                  className="w-full text-xs font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Date Received *</label>
                <input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="w-full text-xs font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  required
                />
              </div>
            </div>

            {/* SELECTION GRID ENTRY */}
            <div className="p-4 bg-slate-50 border rounded-lg space-y-4">
              <span className="text-xs font-bold text-slate-700 font-mono block uppercase">Interactive items entry grid</span>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <div className="md:col-span-2 flex flex-col gap-2">
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="block text-[10px] font-semibold text-slate-500 uppercase">Product item received</label>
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
                          [{p.itemCode}] {p.description} (Standard cost: PKR {p.purchaseRate})
                        </option>
                      ))}
                    </select>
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
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1 uppercase font-mono">Purchase cost rate</label>
                  <input
                    type="number"
                    value={currentItemRate}
                    onChange={(e) => setCurrentItemRate(Number(e.target.value))}
                    className="w-full text-xs font-mono p-2 border bg-white rounded"
                  />
                </div>
                <div className="flex gap-2 items-end">
                  <div className="flex-1">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1 uppercase font-mono">Qty count</label>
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
                    className="bg-blue-800 hover:bg-blue-900 text-white rounded p-2.5 flex items-center justify-center transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="border bg-white rounded overflow-x-auto">
                <table className="min-w-full text-xs text-left">
                  <thead className="bg-slate-100 font-mono uppercase text-slate-600 border-b text-[10px]">
                    <tr>
                      <th className="px-3 py-2">Item Code</th>
                      <th className="px-3 py-2">Material Description</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Cost Rate</th>
                      <th className="px-3 py-2 text-right">GST Input %</th>
                      <th className="px-3 py-2 text-right">Total Base (Ex-Tax)</th>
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
                          <td className="px-3 py-2 text-right font-mono">{it.gstRate}% GST</td>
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
                          Purchasing lines are empty. Choose products above.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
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
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Memo / remarks</label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. Starch starch bags and paper GSM reels. Quality audit clear..."
                  className="w-full text-xs p-2.5 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                />
              </div>

              {/* live tally */}
              <div className="bg-slate-50 border rounded-lg p-4 font-mono text-xs text-slate-600 space-y-2">
                <div className="flex justify-between">
                  <span>Purchases raw subtotal:</span>
                  <span className="font-bold text-slate-800">PKR {subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Input Sales GST paid:</span>
                  <span className="text-emerald-700 font-bold">PKR {gstAmount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center gap-4">
                  <span>Sundry raw handling charges:</span>
                  <input
                    type="number"
                    value={otherCharges}
                    onChange={(e) => setOtherCharges(Number(e.target.value))}
                    className="w-28 text-right font-mono border bg-white rounded p-1"
                  />
                </div>
                <div className="flex justify-between text-sm pt-2 border-t font-sans border-slate-300 font-extrabold text-slate-900">
                  <span>Net Supplier Bill total:</span>
                  <span>PKR {total.toLocaleString()}</span>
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
              Log Bill and Render A4
            </button>
          </div>
        </form>
      )}

      {/* 3. PRINT PRINTABLE PB A4 */}
      {viewMode === "PRINT" && selectedPrintPurchase && (
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-slate-100 p-3 rounded-lg border print:hidden select-none">
            <button
              onClick={() => setViewMode("LIST")}
              className="px-3 py-1.5 border bg-white hover:bg-slate-50 text-xs rounded transition text-slate-700 font-semibold cursor-pointer"
            >
              Back to Procurement Registry
            </button>
            <button
              onClick={handlePrintTrigger}
              className="px-4 py-1.5 bg-blue-800 hover:bg-blue-900 text-white text-xs rounded transition font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" /> Print Purchase Voucher (A4 Format)
            </button>
          </div>

          <div className="bg-white border p-8 shadow-sm max-w-4xl mx-auto rounded-lg text-slate-800 printing-layout relative font-sans">
            <div className="flex justify-between border-b pb-6 gap-6 items-start">
              <div>
                <CompanyLogo className="h-12" logoDataUrl={settings.logoDataUrl} />
                <div className="text-xs text-slate-500 mt-3">
                  <p>{settings.address}</p>
                </div>
              </div>

              <div className="flex justify-between items-start gap-4">
                <div className="text-right space-y-1">
                  <span className="bg-slate-900/10 text-slate-950 font-extrabold text-xs px-2.5 py-1 rounded tracking-widest block uppercase text-center border select-none">
                    Supplier Purchase bill
                  </span>
                  <div className="text-xs font-mono text-slate-600 pt-2">
                    <p><strong>GRN booking Code:</strong> {selectedPrintPurchase.purchaseNumber}</p>
                    <p><strong>Booking date:</strong> {selectedPrintPurchase.purchaseDate}</p>
                  </div>
                </div>
                <div className="flex flex-col items-center justify-center shrink-0 border border-slate-200 p-1.5 rounded bg-white w-20">
                  <QRCodeSVG 
                    value={`${state.settings.companyName || 'Company'}: Verify PURCHASE ${selectedPrintPurchase.purchaseNumber}\nSupplier: ${selectedPrintPurchase.supplierName}\nAmount: PKR ${selectedPrintPurchase.total.toLocaleString()}\nDate: ${selectedPrintPurchase.purchaseDate}`}
                    size={64}
                    level="L"
                    includeMargin={false}
                  />
                  <span className="text-[7px] text-slate-400 font-bold uppercase mt-1 text-center tracking-widest leading-none block whitespace-nowrap">QR<br/>Verify</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-8 py-6 text-xs text-slate-700">
              <div className="space-y-1.5 border-r pr-4">
                <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] block">Supplier Party Details:</span>
                <h3 className="font-extrabold text-slate-900 text-sm leading-snug">{selectedPrintPurchase.supplierName}</h3>
                <div className="space-y-1 font-mono text-[11px] text-slate-500">
                  {(() => {
                    const s = parties.find(p => p.code === selectedPrintPurchase.supplierCode);
                    if (!s) return null;
                    return (
                      <>
                        <p><strong>Address:</strong> {s.address}</p>
                        <p><strong>Supplier NTN:</strong> {s.ntn || "unregistered"}</p>
                        <p><strong>Supplier STRN:</strong> {s.strn || "unregistered"}</p>
                      </>
                    );
                  })()}
                </div>
              </div>

              <div className="space-y-1 pl-4 font-mono text-right text-[11px] text-slate-500">
                <input type="hidden" />
                <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] block font-sans mb-1">Financial Check Reference:</span>
                <p><strong>Vendor physical invoice:</strong> {selectedPrintPurchase.supplierInvoiceNo}</p>
                <p><strong>Clearing status:</strong> <span className="font-bold">{selectedPrintPurchase.status}</span></p>
              </div>
            </div>

            <div className="border rounded-lg overflow-hidden mt-6">
              <table className="min-w-full text-xs text-left">
                <thead className="bg-[#1B365D] text-white font-mono uppercase text-[9px] border-b">
                  <tr>
                    <th className="px-3 py-2">Item Code</th>
                    <th className="px-3 py-2">Material Specification Details</th>
                    <th className="px-3 py-2 text-right font-mono">Qty Audited</th>
                    <th className="px-3 py-2 text-right font-mono">Agreed Rate</th>
                    <th className="px-3 py-2 text-right font-mono">GST Input</th>
                    <th className="px-3 py-2 text-right font-mono">Grand Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans text-slate-600 text-[11px]">
                  {selectedPrintPurchase.items.map((it) => {
                    const grossLineVal = it.quantity * it.rate;
                    const taxLineVal = Math.round((grossLineVal * it.gstRate) / 100);
                    return (
                      <tr key={it.id}>
                        <td className="px-3 py-2 font-mono font-bold text-slate-800">
                          <div>{it.itemCode}</div>
                          {it.variant && <div className="text-[10px] font-black text-indigo-700 bg-indigo-50 px-1 py-0.5 rounded uppercase mt-0.5 w-fit">Var: {it.variant}</div>}
                        </td>
                        <td className="px-3 py-2">{it.description}</td>
                        <td className="px-3 py-2 text-right font-mono">{it.quantity} {it.unit}</td>
                        <td className="px-3 py-2 text-right font-mono">PKR {it.rate.toLocaleString()}</td>
                        <td className="px-3 py-2 text-right font-mono text-indigo-600">PKR {taxLineVal.toLocaleString()} ({it.gstRate}%)</td>
                        <td className="px-3 py-2 text-right font-mono font-bold">PKR {(grossLineVal + taxLineVal).toLocaleString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-2 gap-8 pt-6 pb-6 text-xs text-slate-700">
              <div className="space-y-4">
                {selectedPrintPurchase.remarks && (
                  <p className="text-[10px] italic text-slate-500 bg-slate-50 p-2 rounded">
                    <strong>Booking remarks:</strong> {selectedPrintPurchase.remarks}
                  </p>
                )}
              </div>

              <div className="font-mono text-[11px] text-right space-y-2">
                <div className="flex justify-between">
                  <span>Raw Goods Subtotal:</span>
                  <span>PKR {selectedPrintPurchase.subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-indigo-700 font-bold border-t pt-1">
                  <span>Input Sales General Tax:</span>
                  <span>PKR {selectedPrintPurchase.gstAmount.toLocaleString()}</span>
                </div>
                {selectedPrintPurchase.otherCharges > 0 && (
                  <div className="flex justify-between text-indigo-700 font-bold border-t pt-1">
                    <span>Vendor allied charges:</span>
                    <span>PKR {selectedPrintPurchase.otherCharges.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-sans font-black text-slate-900 border-t border-b py-1.5 border-slate-300">
                  <span>Purchase Bill Net Payable:</span>
                  <span className="font-extrabold">PKR {selectedPrintPurchase.total.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {settings.showSignatureLine !== false && (
              <div className="pt-16 border-t text-center font-mono text-[9px] text-slate-400 uppercase tracking-wider grid grid-cols-2 gap-8 select-none mt-12 signature-block-row">
                <div className="space-y-4 flex flex-col items-center">
                  <div className="w-full border-b border-slate-200 h-10 font-semibold"></div>
                  <span>Goods Receiver Supervisor</span>
                </div>
                <div className="space-y-4 flex flex-col items-center">
                  <div className="w-full border-b border-slate-200 h-10 flex items-end justify-center relative">
                    {settings.userSignature ? (
                      <img 
                        src={settings.userSignature} 
                        alt="Authorized Signature" 
                        className="max-h-12 object-contain absolute bottom-1 signature-image-img"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="font-serif italic text-blue-800 font-bold text-xs tracking-wider select-none translate-y-1.5 leading-none">
                        ✍️ {settings.userSignatureName || currentUsername || "Auditor"}
                      </span>
                    )}
                  </div>
                  <span>Finance Audit Settle</span>
                </div>
              </div>
            )}
          </div>
        </div>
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
          // Auto select and map the purchase rate
          const match = state.products.find((p) => p.itemCode === newCode) || products.find((p) => p.itemCode === newCode);
          if (match) {
            setCurrentItemRate(match.purchaseRate);
          } else {
            setCurrentItemRate(0);
          }
        }}
      />

      {/* QUICK ADD PARTY OVERLAY MODAL */}
      {onAddParty && (
        <QuickAddPartyModal
          isOpen={isAddPartyModalOpen}
          onClose={() => setIsAddPartyModalOpen(false)}
          state={state}
          onAddParty={onAddParty}
          onAddAuditLog={onAddAuditLog}
          onSuccess={(newCode) => {
            setSupplierCode(newCode);
          }}
          defaultType="SUPPLIER"
        />
      )}
    </div>
  );
}

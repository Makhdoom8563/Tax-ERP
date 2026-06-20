/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { 
  Truck, 
  Plus, 
  Trash2, 
  Printer, 
  ChevronLeft, 
  Eye, 
  Navigation, 
  UserSquare, 
  CheckCircle2, 
  AlertCircle,
  Download
} from "lucide-react";
import { DeliveryNote, Invoice, Party, Product } from "../types";
import { ERPDataState } from "../utils/excelExporter";
import { generateDeliveryNotePDF } from "../utils/pdfGenerator";
import CompanyLogo from "./CompanyLogo";
import { QRCodeSVG } from "qrcode.react";
import { PrintPreviewModal } from "./PrintPreviewModal";
import QuickAddProductModal from "./QuickAddProductModal";
import QuickAddPartyModal from "./QuickAddPartyModal";

interface DeliveryNoteModuleProps {
  state: ERPDataState;
  onSaveDeliveryNote: (dn: DeliveryNote) => void;
  onAddAuditLog: (action: string, s: string) => void;
  onAddParty?: (party: Party) => void;
  onAddProduct?: (product: Product) => void;
  currentUsername?: string;
}

export default function DeliveryNoteModule({ state, onSaveDeliveryNote, onAddAuditLog, onAddParty, onAddProduct, currentUsername }: DeliveryNoteModuleProps) {
  const { deliveryNotes, parties, products, invoices, settings } = state;

  const [viewMode, setViewMode] = useState<"LIST" | "CREATE">("LIST");
  const [selectedPrintDN, setSelectedPrintDN] = useState<DeliveryNote | null>(null);
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const [isAddProdModalOpen, setIsAddProdModalOpen] = useState(false);
  const [isAddPartyModalOpen, setIsAddPartyModalOpen] = useState(false);

  // Form states
  const [customerCode, setCustomerCode] = useState("");
  const [referenceType, setReferenceType] = useState<"INVOICE" | "QUOTATION" | "NONE">("INVOICE");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [dispatchDate, setDispatchDate] = useState(new Date().toISOString().split("T")[0]);
  const [vehicleDetails, setVehicleDetails] = useState("");
  const [driverName, setDriverName] = useState("");
  const [remarks, setRemarks] = useState("");

  // Items to load
  const [items, setItems] = useState<{ itemCode: string; variant?: string; description: string; quantity: number; unit: string; hsCode?: string }[]>([]);
  const [currentItemCode, setCurrentItemCode] = useState("");
  const [currentItemVariant, setCurrentItemVariant] = useState("");
  const [currentItemQty, setCurrentItemQty] = useState(1);

  // Errors tracker
  const [errors, setErrors] = useState<string[]>([]);

  const customersList = parties.filter((p) => p.type === "CUSTOMER" || p.type === "BOTH");

  // Auto Numbering
  const generateNextDNNumber = (): string => {
    const defaultPrefix = settings.deliveryNotePrefix; // DN-2026
    const numericDNs = deliveryNotes
      .filter((d) => d.deliveryNoteNumber.startsWith(defaultPrefix))
      .map((d) => {
        const parts = d.deliveryNoteNumber.split("-");
        const num = Number(parts[parts.length - 1]);
        return isNaN(num) ? 0 : num;
      });

    const maxNum = numericDNs.length > 0 ? Math.max(...numericDNs) : 0;
    const nextNum = maxNum + 1;
    return `${defaultPrefix}-${String(nextNum).padStart(6, "0")}`;
  };

  const handleLinkReference = (refNo: string) => {
    setReferenceNumber(refNo);
    const targetInv = invoices.find(i => i.invoiceNumber === refNo);
    if (targetInv) {
      setCustomerCode(targetInv.customerCode);
      setItems(targetInv.items.map(it => ({
        itemCode: it.itemCode,
        variant: it.variant,
        description: it.description,
        quantity: it.quantity,
        unit: it.unit,
        hsCode: it.hsCode
      })));
    }
  };

  const addItemToDNList = () => {
    if (!currentItemCode) {
      setErrors(["Product selection is mandatory to add to delivery ledger grid"]);
      return;
    }
    if (currentItemQty <= 0) {
      setErrors(["Quantity must be a positive integer"]);
      return;
    }

    const prod = products.find(p => p.itemCode === currentItemCode);
    if (!prod) return;

    if (prod.variants && prod.variants.length > 0 && !currentItemVariant) {
      setErrors(["Please select a product variant/attribute"]);
      return;
    }

    const matchesExisting = items.find((it) => it.itemCode === currentItemCode && it.variant === currentItemVariant);

    if (matchesExisting) {
      setItems(items.map(it => (it.itemCode === currentItemCode && it.variant === currentItemVariant) ? { ...it, quantity: it.quantity + currentItemQty } : it));
    } else {
      setItems([...items, {
        itemCode: currentItemCode,
        variant: currentItemVariant,
        description: prod.description,
        quantity: currentItemQty,
        unit: prod.unit,
        hsCode: prod.hsCode
      }]);
    }
    setCurrentItemCode("");
    setCurrentItemVariant("");
    setCurrentItemQty(1);
    setErrors([]);
  };

  const removeItemFromDNList = (code: string, variant: string | undefined = undefined) => {
    setItems(items.filter(it => !(it.itemCode === code && it.variant === variant)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const subErrors: string[] = [];

    if (!customerCode) subErrors.push("Please select a target Client");
    if (!vehicleDetails.trim()) subErrors.push("Vehicle details (Mazda, Careem etc) are mandatory");
    if (!driverName.trim()) subErrors.push("Driver name is mandatory");
    if (items.length === 0) subErrors.push("Add at least 1 material load in the list");

    if (subErrors.length > 0) {
      setErrors(subErrors);
      onAddAuditLog("Data Validation Error", `Failed to save delivery note: ${subErrors.join("; ")}`);
      return;
    }

    const custObj = parties.find(p => p.code === customerCode);
    if (!custObj) return;

    const dnNo = generateNextDNNumber();

    const dnPayload: DeliveryNote = {
      deliveryNoteNumber: dnNo,
      dnDate: dispatchDate,
      referenceType,
      referenceNumber,
      customerCode,
      customerName: custObj.name,
      items,
      dispatchDate,
      vehicleDetails: vehicleDetails.trim(),
      driverName: driverName.trim(),
      receiverSignature: "",
      remarks: remarks.trim(),
      status: "DISPATCHED"
    };

    onSaveDeliveryNote(dnPayload);
    onAddAuditLog("Create Delivery Note", `Loaded and dispatched Delivery Note ${dnNo}. Transport: ${vehicleDetails}. Driver: ${driverName}.`);

    setSelectedPrintDN(dnPayload);
    setViewMode("PRINT");

    // Reset Form
    setCustomerCode("");
    setReferenceNumber("");
    setVehicleDetails("");
    setDriverName("");
    setItems([]);
    setRemarks("");
    setErrors([]);
  };

  const handlePrintTrigger = () => {
    window.confirm('Are you sure you want to print this document?') && window.print();
  };

  return (
    <div id="delivery-note-module-root" className="space-y-6">
      {/* VIEW 1: DISPATCH REGISTRY LISTS */}
      {viewMode === "LIST" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b pb-4 gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-850 tracking-tight">Delivery Challans &amp; Notes</h1>
              <p className="text-sm text-slate-500 font-sans mt-0.5">Draft gate passes for vehicle dispatches, linked to FBR invoices</p>
            </div>
            <button
              id="btn-create-dn"
              onClick={() => setViewMode("CREATE")}
              className="bg-blue-700 hover:bg-blue-800 text-white rounded px-4 py-2 font-semibold text-xs transition flex items-center gap-1.5 cursor-pointer max-w-xs self-start shadow-sm"
            >
              <Plus className="w-4 h-4" /> Create Vehicle Delivery pass
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto shadow-sm">
            <table className="min-w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-400 font-mono text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Delivery Note No</th>
                  <th className="px-4 py-3">Dispatch Date</th>
                  <th className="px-4 py-3">Transport vehicle</th>
                  <th className="px-4 py-3">Registered Driver</th>
                  <th className="px-4 py-3">Client Target</th>
                  <th className="px-4 py-3">Linked Invoice Ref No.</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-center">A4 sheet Challan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans text-slate-600">
                {deliveryNotes.length > 0 ? (
                  deliveryNotes.map((dn) => (
                    <tr key={dn.deliveryNoteNumber} className="hover:bg-blue-50/50 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-slate-800">{dn.deliveryNoteNumber}</td>
                      <td className="px-4 py-3 font-mono">{dn.dnDate}</td>
                      <td className="px-4 py-3">{dn.vehicleDetails}</td>
                      <td className="px-4 py-3 font-semibold">{dn.driverName}</td>
                      <td className="px-4 py-3">{dn.customerName}</td>
                      <td className="px-4 py-3 font-mono text-xs text-blue-700">{dn.referenceNumber || "Direct dispatch"}</td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-block text-[10px] bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-0.5 rounded font-bold font-mono tracking-wide">
                          {dn.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedPrintDN(dn);
                              setIsPrintPreviewOpen(true);
                              onAddAuditLog("Print Preview Generated", `Delivery Note ${dn.deliveryNoteNumber} was sent to print preview by ${currentUsername}.`);
                            }}
                            className="px-2 py-1 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs rounded transition flex items-center gap-1 cursor-pointer font-medium"
                            title="Print delivery gate pass on A4 format"
                          >
                            <Eye className="w-3 h-3" /> A4
                          </button>
                          <button
                            onClick={() => generateDeliveryNotePDF(dn, settings)}
                            className="px-2 py-1 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/80 text-emerald-700 text-xs rounded transition flex items-center gap-1 cursor-pointer font-medium"
                            title="Direct download PDF Delivery Gate Pass document"
                          >
                            <Download className="w-3 h-3" /> PDF
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-400 italic font-mono text-xs">
                      No loader passes logged. Click Create to dispatch.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: DISPATCH DRAFTER INVOICE LINKER */}
      {viewMode === "CREATE" && (
        <form onSubmit={handleSubmit} className="bg-white border rounded-xl overflow-hidden shadow-sm">
          <div className="p-4 bg-slate-50 border-b flex justify-between items-center bg-slate-100">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode("LIST")}
                className="p-1 hover:bg-slate-200 rounded text-slate-500"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <h2 className="font-semibold text-slate-800 text-sm tracking-wide uppercase">Draft Vehicle Delivery Challan &amp; Gate Pass</h2>
            </div>
            <span className="text-xs font-mono font-bold text-slate-500 bg-slate-200 rounded px-2.5 py-1">
              AUTO-NUMBER: {generateNextDNNumber()}
            </span>
          </div>

          <div className="p-6 space-y-6">
            {errors.length > 0 && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded text-rose-700 text-xs font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errors[0]}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Link to FBR Invoice *</label>
                <select
                  value={referenceNumber}
                  onChange={(e) => handleLinkReference(e.target.value)}
                  className="w-full text-xs p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                >
                  <option value="">-- Direct Dispatch (No Invoice Link) --</option>
                  {invoices.map((inv) => (
                    <option key={inv.invoiceNumber} value={inv.invoiceNumber}>
                      {inv.invoiceNumber} - {inv.customerName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-semibold text-slate-500 uppercase">Target Customer (Auto Link)</label>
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
                  <option value="">-- Select Customer --</option>
                  {customersList.map((c) => (
                    <option key={c.code} value={c.code}>
                      [{c.code}] {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Dispatch Loading date *</label>
                <input
                  type="date"
                  value={dispatchDate}
                  onChange={(e) => setDispatchDate(e.target.value)}
                  className="w-full text-xs font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase font-mono">Loader Vehicle details *</label>
                <input
                  type="text"
                  placeholder="e.g. Mazda 3500 Truck - FDT-8890"
                  value={vehicleDetails}
                  onChange={(e) => setVehicleDetails(e.target.value)}
                  className="w-full text-xs p-2 border bg-white rounded font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase font-mono">Authorized Driver name *</label>
                <input
                  type="text"
                  placeholder="e.g. Muhammad Hanif"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  className="w-full text-xs p-2 border bg-white rounded font-mono"
                  required
                />
              </div>
            </div>

            {/* LOADER LISTS ELEMENTS */}
            <div className="p-4 bg-slate-50 border rounded-lg space-y-4">
              <span className="text-xs font-bold text-slate-700 font-mono block uppercase">Loaded material quantities list</span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div className="md:col-span-2 flex flex-col gap-2">
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="block text-[10px] font-semibold text-slate-500 uppercase">Product Details</label>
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
                      onChange={(e) => {
                        setCurrentItemCode(e.target.value);
                        setCurrentItemVariant("");
                      }}
                      className="w-full text-xs p-2 border bg-white rounded"
                    >
                      <option value="">-- Choose Item --</option>
                      {products.map(p => (
                        <option key={p.itemCode} value={p.itemCode}>
                          [{p.itemCode}] {p.description} (Stock units: {p.unit})
                        </option>
                      ))}
                    </select>
                  </div>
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
                <div className="flex gap-2 items-end">
                  <div className="flex-1">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">Loaded Count</label>
                    <input
                      type="number"
                      value={currentItemQty}
                      onChange={(e) => setCurrentItemQty(Number(e.target.value))}
                      className="w-full text-xs font-mono p-2 border bg-white rounded"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={addItemToDNList}
                    className="bg-blue-800 hover:bg-blue-900 text-white rounded p-2.5 flex items-center justify-center cursor-pointer transition shrink-0"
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
                      <th className="px-3 py-2 text-right">Loaded count quantity</th>
                      <th className="px-3 py-2 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.length > 0 ? (
                      items.map((it) => (
                        <tr key={it.itemCode + "-" + (it.variant || "")}>
                          <td className="px-3 py-2 font-mono font-semibold">
                            {it.itemCode}
                            {it.variant && <span className="block mt-0.5 text-[9px] font-bold text-blue-600 bg-blue-50 px-1 py-0.5 rounded w-fit">Var: {it.variant}</span>}
                          </td>
                          <td className="px-3 py-2 text-slate-700">{it.description}</td>
                          <td className="px-3 py-2 text-right font-mono font-bold text-slate-800">{it.quantity} {it.unit}</td>
                          <td className="px-3 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => removeItemFromDNList(it.itemCode, it.variant)}
                              className="p-1 text-slate-400 hover:text-red-600 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="px-3 py-4 text-center text-slate-400 italic font-mono">
                          No items loaded yet. Choose items above.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Dispatch remarks</label>
              <textarea
                rows={2}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Gate check verification, weather parameters, driver phone details..."
                className="w-full text-xs p-2.5 border bg-white rounded focus:ring-1 focus:ring-blue-700"
              />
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
              Dispatch Gate Pass &amp; Render A4
            </button>
          </div>
        </form>
      )}

      {/* VIEW 3: PRINTABLE VEHICLE PASS */}
      {viewMode === "PRINT" && selectedPrintDN && (
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-slate-100 p-3 rounded-lg border print:hidden select-none">
            <button
              onClick={() => setViewMode("LIST")}
              className="px-3 py-1.5 border bg-white hover:bg-slate-50 text-xs rounded transition text-slate-700 font-semibold cursor-pointer"
            >
              Back to Pass Registries
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                id="btn-export-deliverynote-pdf"
                onClick={() => generateDeliveryNotePDF(selectedPrintDN, settings)}
                className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs rounded transition font-semibold cursor-pointer flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Export to PDF
              </button>
              <button
                type="button"
                onClick={() => setIsPrintPreviewOpen(true)}
                className="px-4 py-1.5 bg-blue-800 hover:bg-blue-900 text-white text-xs rounded transition font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Print Delivery Pass (A4 Format)
              </button>
            </div>
          </div>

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
                <span className="bg-indigo-900/10 text-indigo-950 font-extrabold text-xs px-2.5 py-1 rounded tracking-widest block uppercase text-center border border-indigo-900/20 select-none">
                  Delivery Note Pass
                </span>
                <div className="text-xs font-mono text-slate-600 pt-2 flex flex-col items-end gap-2">
                  <div className="text-right">
                    <p><strong>Note pass Number:</strong> {selectedPrintDN.deliveryNoteNumber}</p>
                    <p><strong>Issue Date:</strong> {selectedPrintDN.dnDate}</p>
                  </div>
                  <div className="flex flex-col items-center justify-center shrink-0 border border-slate-200 p-1.5 rounded bg-white w-20">
                    <QRCodeSVG 
                      value={`${settings?.companyName || 'Company'}: Verify DELIVERY NOTE ${selectedPrintDN.deliveryNoteNumber}\nClient: ${selectedPrintDN.customerName}\nDate: ${selectedPrintDN.dnDate}`}
                      size={64}
                      level="L"
                      includeMargin={false}
                    />
                    <span className="text-[7px] text-slate-400 font-bold uppercase mt-1 text-center tracking-widest leading-none block whitespace-nowrap">QR<br/>Verify</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Transport loading details with drivers */}
            <div className="grid grid-cols-2 gap-8 py-6 border-b text-xs text-slate-700">
              <div className="space-y-1.5 border-r pr-4">
                <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] block">Consignee Customer:</span>
                <h3 className="font-extrabold text-slate-900 text-sm leading-snug">{selectedPrintDN.customerName}</h3>
                <p>Code reference: <strong className="font-mono">{selectedPrintDN.customerCode}</strong></p>
              </div>

              <div className="space-y-1.5 pl-4 font-mono text-[11px] text-slate-600">
                <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] block font-sans mb-1">Dispatch Vehicle Details:</span>
                <p><strong>Vehicle model:</strong> {selectedPrintDN.vehicleDetails}</p>
                <p><strong>Driver In-charge:</strong> {selectedPrintDN.driverName}</p>
                <p><strong>Reference Document:</strong> {selectedPrintDN.referenceNumber || "Direct Material Outflow"}</p>
              </div>
            </div>

            {/* Material counts */}
            <div className="border rounded-lg overflow-hidden mt-6">
              <table className="min-w-full text-xs text-left">
                <thead className="bg-[#1B365D] text-white font-mono uppercase text-[9px] border-b">
                  <tr>
                    <th className="px-3 py-2">Item Code Reference</th>
                    <th className="px-3 py-2">Material Specification Description</th>
                    <th className="px-3 py-2 text-right">Delivered Quantity count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans text-slate-600 text-[11px]">
                  {selectedPrintDN.items.map((it) => (
                    <tr key={it.itemCode + "-" + (it.variant || "")}>
                      <td className="px-3 py-2 font-mono font-bold text-slate-800">
                        <div>{it.itemCode}</div>
                        {it.variant && <div className="text-[10px] font-black text-indigo-700 bg-indigo-50 px-1 py-0.5 rounded uppercase mt-0.5 w-fit">Var: {it.variant}</div>}
                        <div className="text-[9px] font-normal text-slate-400 font-sans mt-0.5">HS: {it.hsCode || "4819.1000"}</div>
                      </td>
                      <td className="px-3 py-2">{it.description}</td>
                      <td className="px-3 py-2 text-right font-mono font-black text-slate-900">{it.quantity} {it.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedPrintDN.remarks && (
              <p className="text-[10px] italic text-slate-500 bg-slate-50 p-2 rounded mt-4">
                <strong>Dispatch notes remarks:</strong> {selectedPrintDN.remarks}
              </p>
            )}

            {/* Bottom signatures */}
            {settings.showSignatureLine !== false && (
              <div className="pt-24 border-t text-center font-mono text-[9px] text-slate-400 uppercase tracking-wider grid grid-cols-3 gap-8 select-none mt-12 signature-block-row">
                <div className="space-y-4 flex flex-col items-center">
                  <div className="w-full border-b border-slate-200 h-10"></div>
                  <span>Gate Out Charge</span>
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
                        ✍️ {settings.userSignatureName || currentUsername || "Supervisor"}
                      </span>
                    )}
                  </div>
                  <span>Authorized Dispatch Supervisor</span>
                </div>
                <div className="space-y-4 flex flex-col items-center">
                  <div className="w-full border-b border-slate-200 h-10"></div>
                  <span>Consignee Receiver Sign &amp; Stamp</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* RENDERED DELIVERY NOTE PRINT PREVIEW MODAL */}
      {isPrintPreviewOpen && selectedPrintDN && (
        <PrintPreviewModal
          isOpen={isPrintPreviewOpen}
          onClose={() => setIsPrintPreviewOpen(false)}
          title={`Delivery Gate Pass Print Preview - ${selectedPrintDN.deliveryNoteNumber}`}
          watermark={selectedPrintDN.status === "DELIVERED" || selectedPrintDN.status === "RECEIVED" ? "OFFICIAL" : "DRAFT"}
        >
          <div className="text-slate-800 relative font-sans text-left">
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
                <span className="bg-indigo-900/10 text-indigo-950 font-extrabold text-xs px-2.5 py-1 rounded tracking-widest block uppercase text-center border border-indigo-900/20 select-none font-sans">
                  Delivery Note Pass
                </span>
                <div className="text-xs font-mono text-slate-600 pt-2 flex flex-col items-end gap-2">
                  <div className="text-right">
                    <p><strong>Note pass Number:</strong> {selectedPrintDN.deliveryNoteNumber}</p>
                    <p><strong>Issue Date:</strong> {selectedPrintDN.dnDate}</p>
                  </div>
                  <div className="flex flex-col items-center justify-center shrink-0 border border-slate-200 p-1.5 rounded bg-white w-20">
                    <QRCodeSVG 
                      value={`${settings?.companyName || 'Company'}: Verify DELIVERY NOTE ${selectedPrintDN.deliveryNoteNumber}\nClient: ${selectedPrintDN.customerName}\nDate: ${selectedPrintDN.dnDate}`}
                      size={64}
                      level="L"
                      includeMargin={false}
                    />
                    <span className="text-[7px] text-slate-400 font-bold uppercase mt-1 text-center tracking-widest leading-none block font-sans whitespace-nowrap">QR<br/>Verify</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Transport loading details with drivers */}
            <div className="grid grid-cols-2 gap-8 py-6 border-b text-xs text-slate-700">
              <div className="space-y-1.5 border-r pr-4">
                <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] block font-sans">Consignee Customer:</span>
                <h3 className="font-extrabold text-slate-900 text-sm leading-snug">{selectedPrintDN.customerName}</h3>
                <p>Code reference: <strong className="font-mono">{selectedPrintDN.customerCode}</strong></p>
              </div>

              <div className="space-y-1.5 pl-4 font-mono text-[11px] text-slate-600">
                <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] block font-sans mb-1">Dispatch Vehicle Details:</span>
                <p><strong>Vehicle model:</strong> {selectedPrintDN.vehicleDetails}</p>
                <p><strong>Driver In-charge:</strong> {selectedPrintDN.driverName}</p>
                <p><strong>Reference Document:</strong> {selectedPrintDN.referenceNumber || "Direct Material Outflow"}</p>
              </div>
            </div>

            {/* Material counts */}
            <div className="border rounded-lg overflow-hidden mt-6">
              <table className="min-w-full text-xs text-left">
                <thead className="bg-[#1B365D] text-white font-mono uppercase text-[9px] border-b">
                  <tr>
                    <th className="px-3 py-2">Item Code Reference</th>
                    <th className="px-3 py-2">Material Specification Description</th>
                    <th className="px-3 py-2 text-right">Delivered Quantity count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans text-slate-600 text-[11px]">
                  {selectedPrintDN.items.map((it) => (
                    <tr key={it.itemCode + "-" + (it.variant || "")}>
                      <td className="px-3 py-2 font-mono font-bold text-slate-800">
                        <div>{it.itemCode}</div>
                        {it.variant && <div className="text-[10px] font-black text-indigo-700 bg-indigo-50 px-1 py-0.5 rounded uppercase mt-0.5 w-fit">Var: {it.variant}</div>}
                        <div className="text-[9px] font-normal text-slate-400 font-sans mt-0.5">HS: {it.hsCode || "4819.1000"}</div>
                      </td>
                      <td className="px-3 py-2">{it.description}</td>
                      <td className="px-3 py-2 text-right font-mono font-black text-slate-900">{it.quantity} {it.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedPrintDN.remarks && (
              <p className="text-[10px] italic text-slate-500 bg-slate-50 p-2 rounded mt-4">
                <strong>Dispatch notes remarks:</strong> {selectedPrintDN.remarks}
              </p>
            )}

            {/* Bottom signatures */}
            {settings.showSignatureLine !== false && (
              <div className="pt-20 border-t text-center font-mono text-[9px] text-slate-400 uppercase tracking-wider grid grid-cols-3 gap-8 select-none mt-12 signature-block-row">
                <div className="space-y-4 flex flex-col items-center">
                  <div className="w-full border-b border-slate-200 h-10"></div>
                  <span>Gate Out Charge</span>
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
                        ✍️ {settings.userSignatureName || currentUsername || "Supervisor"}
                      </span>
                    )}
                  </div>
                  <span>Authorized Dispatch Supervisor</span>
                </div>
                <div className="space-y-4 flex flex-col items-center">
                  <div className="w-full border-b border-slate-200 h-10"></div>
                  <span>Receiver Sign &amp; Stamp</span>
                </div>
              </div>
            )}
          </div>
        </PrintPreviewModal>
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
            setCurrentItemVariant("");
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

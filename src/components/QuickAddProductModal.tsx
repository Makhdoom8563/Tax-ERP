/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { X, Sparkles, AlertTriangle } from "lucide-react";
import { Product } from "../types";
import { ERPDataState } from "../utils/excelExporter";

interface QuickAddProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: ERPDataState;
  onAddProduct: (prod: Product) => void;
  onAddAuditLog: (action: string, details: string) => void;
  onSuccess: (newProductCode: string) => void;
}

export default function QuickAddProductModal({
  isOpen,
  onClose,
  state,
  onAddProduct,
  onAddAuditLog,
  onSuccess
}: QuickAddProductModalProps) {
  const { products, settings } = state;

  const [itemCode, setItemCode] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Corrugated Boxes");
  const [unit, setUnit] = useState("Pcs");
  const [hsCode, setHsCode] = useState("4819.1000");
  const [barcode, setBarcode] = useState("");
  const [purchaseRate, setPurchaseRate] = useState(0);
  const [saleRate, setSaleRate] = useState(0);
  const [gstRate, setGstRate] = useState(settings?.gstRate || 18);
  const [errors, setErrors] = useState<string[]>([]);

  const [hasVariants, setHasVariants] = useState(false);
  const [variantsString, setVariantsString] = useState("");

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors: string[] = [];

    const trimmedCode = itemCode.trim().toUpperCase();
    const trimmedDesc = description.trim();
    const variantsArray = hasVariants ? variantsString.split(",").map(v => v.trim()).filter(v => v) : [];

    if (!trimmedCode) validationErrors.push("Item Code is mandatory");
    if (!trimmedDesc) validationErrors.push("Item Description is mandatory");
    if (purchaseRate < 0) validationErrors.push("Purchase Rate cannot be negative");
    if (saleRate < 0) validationErrors.push("Sale Rate cannot be negative");

    // Unique Code Validation
    if (products.some((p) => p.itemCode.toLowerCase() === trimmedCode.toLowerCase())) {
      validationErrors.push(`Duplicate Code Violation: Item Code "${trimmedCode}" is already registered!`);
    }

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      onAddAuditLog("Quick Item Register Failure", `Validation failed for direct code entry: ${validationErrors.join("; ")}`);
      return;
    }

    const payload: Product = {
      itemCode: trimmedCode,
      description: trimmedDesc,
      category: category.trim(),
      unit: unit.trim(),
      hsCode: hsCode.trim(),
      barcode: barcode.trim(),
      purchaseRate: Number(purchaseRate),
      saleRate: Number(saleRate),
      gstRate: Number(gstRate),
      openingStock: 0,
      minimumStock: 100,
      maximumStock: 10000,
      reorderLevel: 500,
      status: "ACTIVE",
      variants: variantsArray
    };

    onAddProduct(payload);
    onAddAuditLog("Create Catalog File (Quick)", `Registered new item code ${payload.itemCode} - ${payload.description} during billing/procurement workflow.`);
    
    // Clear and execute callbacks
    setErrors([]);
    onSuccess(payload.itemCode);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 select-text">
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col font-sans">
        
        {/* Header */}
        <div className="bg-[#1B365D] text-white p-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4.5 h-4.5 text-yellow-300" />
            <div>
              <h3 className="text-sm font-bold tracking-tight uppercase">Quick Product Registry</h3>
              <p className="text-[10px] text-slate-300 font-medium">Add a new item to unified catalog registers instantly</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 hover:bg-white/10 rounded-full transition cursor-pointer"
          >
            <X className="w-5 h-5 text-slate-200" />
          </button>
        </div>

        {/* Content Form */}
        <form onSubmit={handleSave} className="p-6 space-y-4 overflow-y-auto max-h-[75vh]">
          {errors.length > 0 && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs font-semibold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <span className="block">Please correct the entries to continue:</span>
                <ul className="list-disc pl-4 font-mono font-medium text-[11px] space-y-0.5 leading-relaxed">
                  {errors.map((err, idx) => (
                    <li key={idx}>{err}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-4">
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-[10px] font-bold text-slate-500 uppercase">Item Code *</label>
                <button
                  type="button"
                  onClick={() => {
                    const prefix = "PROD";
                    const numProds = products.filter(p => p.itemCode.startsWith(prefix)).length;
                    let nextNum = numProds + 1;
                    let candidate = `${prefix}-${String(nextNum).padStart(3, "0")}`;
                    while (products.some(p => p.itemCode === candidate)) {
                      nextNum++;
                      candidate = `${prefix}-${String(nextNum).padStart(3, "0")}`;
                    }
                    setItemCode(candidate);
                  }}
                  className="text-[9px] font-bold text-blue-700 hover:text-blue-900 cursor-pointer"
                >
                  ⚡ Auto Gen
                </button>
              </div>
              <input
                type="text"
                value={itemCode}
                onChange={(e) => setItemCode(e.target.value)}
                placeholder="e.g. KP-BOX-025"
                className="w-full text-xs p-2 border border-slate-200 rounded-lg focus:border-blue-600 focus:outline-none uppercase font-mono font-bold"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">HS Code *</label>
              <input
                type="text"
                value={hsCode}
                onChange={(e) => setHsCode(e.target.value)}
                placeholder="e.g. 4819.1000"
                className="w-full text-xs p-2 border border-slate-200 rounded-lg focus:border-blue-600 focus:outline-none font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Barcode</label>
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="Optional Scanner String"
                className="w-full text-xs p-2 border border-slate-200 rounded-lg focus:border-blue-600 focus:outline-none font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Description *</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Full dimensions, style and item grade"
              className="w-full text-xs p-2 border border-slate-200 rounded-lg focus:border-blue-600 focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full text-xs p-2 border border-slate-200 bg-white rounded-lg focus:outline-none"
              >
                <option value="Corrugated Boxes">Corrugated Boxes</option>
                <option value="Duplex Cartons">Duplex Cartons</option>
                <option value="Raw Materials (Kraft Paper)">Raw Material</option>
                <option value="Industrial Consumables">Consumables</option>
                <option value="Inks & Diluents">Inks &amp; Diluents</option>
                <option value="Packing Tapes">Packing Tapes</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Unit of Measure</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full text-xs p-2 border border-slate-200 bg-white rounded-lg focus:outline-none"
              >
                <option value="Pcs">Pcs (Pieces)</option>
                <option value="Kg">Kg (Kilograms)</option>
                <option value="Meters">Meters</option>
                <option value="Rolls">Rolls</option>
                <option value="Sft">Sft (Square Feet)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Purchase Rate (PKR)</label>
              <input
                type="number"
                value={purchaseRate}
                onChange={(e) => setPurchaseRate(Math.max(0, Number(e.target.value)))}
                className="w-full text-xs font-mono p-2 border border-slate-200 rounded-lg focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Sale Rate (PKR)</label>
              <input
                type="number"
                value={saleRate}
                onChange={(e) => setSaleRate(Math.max(0, Number(e.target.value)))}
                className="w-full text-xs font-mono p-2 border border-slate-200 rounded-lg focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">GST Rate %</label>
              <input
                type="number"
                value={gstRate}
                onChange={(e) => setGstRate(Math.max(0, Number(e.target.value)))}
                className="w-full text-xs font-mono p-2 border border-slate-200 rounded-lg focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <label className="flex items-center gap-2 cursor-pointer mt-2 mb-2">
              <input 
                type="checkbox" 
                checked={hasVariants}
                onChange={(e) => setHasVariants(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded"
              />
              <span className="font-semibold text-[10px] uppercase text-slate-600">Product has variations (Colors, Sizes, Grades, etc.)</span>
            </label>
            {hasVariants && (
              <div>
                <input
                  type="text"
                  value={variantsString}
                  onChange={(e) => setVariantsString(e.target.value)}
                  placeholder="e.g. Red, Blue, Green, XL, Medium"
                  className="w-full text-xs p-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 font-mono"
                />
                <p className="text-[10px] text-slate-400 mt-1">Comma-separated list of attributes</p>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="py-2 px-4 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-lg text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="py-2 px-5 bg-blue-800 hover:bg-blue-900 text-white rounded-lg text-xs font-bold cursor-pointer transition shadow-xs"
            >
              Save Product &amp; Select
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { PackageOpen, Search, Edit3, X, Sparkles, Sliders, AlertTriangle, Download, Scale, RefreshCw } from "lucide-react";
import { Product } from "../types";
import { ERPDataState } from "../utils/excelExporter";
import { financialEngine } from "../utils/accountingRules";
import { exportProductsList } from "../utils/localExporter";
import { BarcodeScanner } from "./BarcodeScanner";

interface ProductMasterProps {
  state: ERPDataState;
  onAddProduct: (prod: Product) => void;
  onUpdateProduct: (prod: Product) => void;
  onAddAuditLog: (action: string, details: string) => void;
  onSaveStockAdjustment: (adj: { itemCode: string; quantity: number; rate: number; date: string; remarks: string }) => void;
  initialSearch?: string;
}

export default function ProductMaster({ 
  state, 
  onAddProduct, 
  onUpdateProduct, 
  onAddAuditLog, 
  onSaveStockAdjustment,
  initialSearch = "" 
}: ProductMasterProps) {
  const { products, stockMovements } = state;

  const [search, setSearch] = useState(initialSearch);

  React.useEffect(() => {
    if (initialSearch) {
      setSearch(initialSearch);
    }
  }, [initialSearch]);
  const [filterCategory, setFilterCategory] = useState<string>("ALL");
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Quick Stock Adjustment States
  const [showAdjModal, setShowAdjModal] = useState(false);
  const [adjProduct, setAdjProduct] = useState<Product | null>(null);
  const [adjQuantity, setAdjQuantity] = useState<number>(10);
  const [adjType, setAdjType] = useState<"ADD" | "SUBTRACT">("ADD");
  const [adjRemarks, setAdjRemarks] = useState("Discrepancy correction following physical audit");
  const [adjRate, setAdjRate] = useState<number>(0);
  const [adjDate, setAdjDate] = useState<string>(new Date().toISOString().split("T")[0]);

  const handleOpenAdjModal = (p: Product) => {
    setAdjProduct(p);
    setAdjRate(p.purchaseRate);
    setAdjQuantity(10);
    setAdjType("ADD");
    setAdjRemarks("Discrepancy correction following physical inventory audit");
    setShowAdjModal(true);
  };

  // Error tracking panel validation
  const [errors, setErrors] = useState<string[]>([]);

  // Form states
  const [itemCode, setItemCode] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Corrugated Boxes");
  const [unit, setUnit] = useState("Pcs");
  const [hsCode, setHsCode] = useState("4819.1000");
  const [purchaseRate, setPurchaseRate] = useState(0);
  const [saleRate, setSaleRate] = useState(0);
  const [gstRate, setGstRate] = useState(state.settings.gstRate);
  const [barcode, setBarcode] = useState("");
  const [openingStock, setOpeningStock] = useState(0);
  const [minimumStock, setMinimumStock] = useState(100);
  const [maximumStock, setMaximumStock] = useState(10000);
  const [reorderLevel, setReorderLevel] = useState(500);

  const [hasVariants, setHasVariants] = useState(false);
  const [variantsString, setVariantsString] = useState("");
  const [isCameraScannerOpen, setIsCameraScannerOpen] = useState(false);

  const [showBulkImportModal, setShowBulkImportModal] = useState(false);
  const [csvData, setCsvData] = useState("");

  const categories = Array.from(new Set(products.map((p) => p.category)));

  const resetForm = () => {
    setItemCode("");
    setDescription("");
    setCategory("Corrugated Boxes");
    setUnit("Pcs");
    setHsCode("4819.1000");
    setPurchaseRate(0);
    setSaleRate(0);
    setGstRate(state.settings.gstRate);
    setBarcode("");
    setOpeningStock(0);
    setMinimumStock(100);
    setMaximumStock(10000);
    setReorderLevel(500);
    setHasVariants(false);
    setVariantsString("");
    setErrors([]);
    setEditingProduct(null);
  };

  const handleEdit = (p: Product) => {
    setEditingProduct(p);
    setItemCode(p.itemCode);
    setDescription(p.description);
    setCategory(p.category);
    setUnit(p.unit);
    setHsCode(p.hsCode);
    setPurchaseRate(p.purchaseRate);
    setSaleRate(p.saleRate);
    setGstRate(p.gstRate);
    setBarcode(p.barcode);
    setOpeningStock(p.openingStock);
    setMinimumStock(p.minimumStock);
    setMaximumStock(p.maximumStock);
    setReorderLevel(p.reorderLevel);
    setHasVariants(!!(p.variants && p.variants.length > 0));
    setVariantsString(p.variants ? p.variants.join(", ") : "");
    setShowModal(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors: string[] = [];

    // Validations
    if (!itemCode.trim()) validationErrors.push("Item Code is mandatory");
    if (!description.trim()) validationErrors.push("Item Description is mandatory");
    if (purchaseRate < 0) validationErrors.push("Purchase Rate cannot be negative");
    if (saleRate < 0) validationErrors.push("Sale Rate cannot be negative");
    if (openingStock < 0) validationErrors.push("Opening Stock cannot be negative");
    if (reorderLevel < 0) validationErrors.push("Reorder level cannot be negative");

    const variantsArray = hasVariants ? variantsString.split(",").map(v => v.trim()).filter(v => v) : [];

    // Unique Code Validation
    if (!editingProduct && products.some((p) => p.itemCode.toLowerCase() === itemCode.trim().toLowerCase())) {
      validationErrors.push(`Duplicate Code Violation: Item Code "${itemCode}" is already registered!`);
    }

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      onAddAuditLog("Data Validation Error", `Failed to save product: ${validationErrors.join("; ")}`);
      return;
    }

    const payload: Product = {
      itemCode: itemCode.trim().toUpperCase(),
      description: description.trim(),
      category: category.trim(),
      unit: unit.trim(),
      hsCode: hsCode.trim(),
      purchaseRate: Number(purchaseRate),
      saleRate: Number(saleRate),
      gstRate: Number(gstRate),
      barcode: barcode.trim(),
      openingStock: Number(openingStock),
      minimumStock: Number(minimumStock),
      maximumStock: Number(maximumStock),
      reorderLevel: Number(reorderLevel),
      status: "ACTIVE",
      variants: variantsArray
    };

    if (editingProduct) {
      onUpdateProduct(payload);
      onAddAuditLog("Update Catalog File", `Updated item profile details for Code ${payload.itemCode} - ${payload.description}`);
    } else {
      onAddProduct(payload);
      onAddAuditLog("Create Catalog File", `Registered new item code ${payload.itemCode} - ${payload.description}`);
    }

    setShowModal(false);
    resetForm();
  };

  const handleBulkImport = () => {
    if (!csvData.trim()) return;
    const lines = csvData.split("\n");
    let imported = 0;
    lines.forEach(line => {
      const parts = line.split(",").map(p => p.trim());
      if (parts.length >= 2 && parts[0] && parts[0] !== "ItemCode") {
        const itemCode = parts[0];
        const description = parts[1];
        const category = parts[2] || "General";
        const unit = parts[3] || "Pcs";
        const hsCode = parts[4] || "0000.0000";
        const purchaseRate = parseFloat(parts[5]) || 0;
        const saleRate = parseFloat(parts[6]) || 0;
        const gstRate = parseFloat(parts[7]) || 18;
        const openingStock = parseFloat(parts[8]) || 0;
        const bc = parts[9] || "";
        
        // Ensure not duplicate
        if (!products.some(p => p.itemCode === itemCode)) {
          const newProduct: Product = {
            itemCode,
            description,
            category,
            unit,
            hsCode,
            barcode: bc,
            purchaseRate,
            saleRate,
            gstRate,
            openingStock,
            minimumStock: 100,
            reorderLevel: 500,
            maximumStock: 10000,
            status: "ACTIVE"
          };
          onAddProduct(newProduct);
          imported++;
        }
      }
    });

    onAddAuditLog("Bulk Import", `Imported ${imported} products via CSV paste.`);
    setShowBulkImportModal(false);
    setCsvData("");
  };

  const handleSaveAdjustmentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjProduct) return;
    
    if (adjQuantity <= 0) {
      alert("Adjustment amount must be a positive quantity.");
      return;
    }

    const netQuantity = adjType === "ADD" ? adjQuantity : -adjQuantity;
    onSaveStockAdjustment({
      itemCode: adjProduct.itemCode,
      quantity: netQuantity,
      rate: adjRate,
      date: adjDate,
      remarks: adjRemarks
    });

    setShowAdjModal(false);
  };

  // Searching logic
  const filteredProducts = products.filter((p) => {
    const term = search.toLowerCase();
    const matchesSearch =
      p.itemCode.toLowerCase().includes(term) ||
      p.description.toLowerCase().includes(term) ||
      p.category.toLowerCase().includes(term) ||
      p.hsCode.toLowerCase().includes(term) ||
      p.barcode.toLowerCase().includes(term);

    const matchesCategory =
      filterCategory === "ALL" || p.category === filterCategory;

    return matchesSearch && matchesCategory;
  });

  return (
    <div id="products-root" className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b pb-4 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-850 tracking-tight">Active Product Directory</h1>
          <p className="text-sm text-slate-500 font-sans mt-0.5">Manage inventory items, HS Codes, and Sales/Purchase specifications</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowBulkImportModal(true)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white rounded px-4 py-2 font-semibold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            Bulk Import CSV
          </button>
          <button
            id="btn-add-product"
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="bg-blue-700 hover:bg-blue-800 text-white rounded px-4 py-2 font-semibold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <PackageOpen className="w-4 h-4" /> Register New Item
          </button>
        </div>
      </div>

      {/* FILTERS AND TOOLS */}
      <div className="flex flex-col sm:flex-row gap-3 items-center bg-white p-4 rounded-lg border border-slate-200 shadow-sm">
        <div className="relative w-full sm:max-w-md">
          <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
            <Search className="w-4 h-4" />
          </span>
          <input
            id="product-search"
            type="text"
            placeholder="Search by description, code, barcode, HS Code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 pr-4 py-2 w-full text-xs border border-slate-200 bg-white rounded-lg focus:outline-hidden focus:ring-1 focus:ring-blue-700 font-sans text-slate-800"
          />
        </div>
        <div className="flex items-center gap-2 self-stretch sm:self-auto font-mono text-xs">
          <span className="text-slate-400 select-none font-bold text-[10px]">CATEGORY:</span>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="border border-slate-200 bg-slate-50 rounded-lg p-2 text-slate-700 font-bold text-xs focus:outline-none cursor-pointer"
          >
            <option value="ALL">ALL CATEGORIES</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat.toUpperCase()}
              </option>
            ))}
          </select>
        </div>

        {/* Local Export Buttons */}
        <div className="flex items-center gap-1 border border-slate-200 rounded-lg p-1 bg-slate-50 text-xs font-semibold ml-auto w-full sm:w-auto justify-center sm:justify-start">
          <span className="text-[10px] text-slate-400 px-2 font-sans font-bold uppercase tracking-wider">Export filtered:</span>
          <button
            onClick={() => exportProductsList(filteredProducts, "CSV")}
            className="px-2 py-1 text-[10px] uppercase font-bold text-slate-600 hover:text-blue-700 hover:bg-slate-200 rounded transition cursor-pointer flex items-center gap-1 border border-transparent shadow-xs"
            id="product-export-csv"
          >
            <Download className="w-3 h-3 text-blue-700" /> CSV
          </button>
          <button
            onClick={() => exportProductsList(filteredProducts, "EXCEL")}
            className="px-2 py-1 text-[10px] uppercase font-bold text-slate-600 hover:text-emerald-700 hover:bg-slate-200 rounded transition cursor-pointer flex items-center gap-1 border border-transparent shadow-xs"
            id="product-export-excel"
          >
            <Download className="w-3 h-3 text-emerald-700" /> Excel
          </button>
          <button
            onClick={() => exportProductsList(filteredProducts, "PDF")}
            className="px-2 py-1 text-[10px] uppercase font-bold text-slate-600 hover:text-rose-700 hover:bg-slate-200 rounded transition cursor-pointer flex items-center gap-1 border border-transparent shadow-xs"
            id="product-export-pdf"
          >
            <Download className="w-3 h-3 text-rose-700" /> PDF
          </button>
        </div>
      </div>

      {/* PRODUCTS DIRECTORY GRAPHIC TABLE */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto shadow-sm">
        <table className="min-w-full text-xs text-left border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-400 font-mono text-[11px] uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3">Catalog Code</th>
              <th className="px-4 py-3">Description</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">HS Code</th>
              <th className="px-4 py-3 text-right">Purchase Rate</th>
              <th className="px-4 py-3 text-right">Sale Rate</th>
              <th className="px-4 py-3 text-right">FBR Sales GST</th>
              <th className="px-4 py-3 text-right">Warehouse balance</th>
              <th className="px-4 py-3 text-center">Alert</th>
              <th className="px-4 py-3 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-sans text-slate-600">
            {filteredProducts.length > 0 ? (
              filteredProducts.map((p) => {
                const qty = financialEngine.getStockQuantity(p.itemCode, stockMovements, products);
                const isLow = qty <= p.reorderLevel;

                return (
                  <tr key={p.itemCode} className="hover:bg-slate-50/50">
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-slate-800">
                      {p.itemCode}
                    </td>
                    <td className="px-4 py-3.5 font-sans">
                      <div className="font-semibold text-slate-800">{p.description}</div>
                      {p.barcode && <span className="text-[10px] text-slate-400 font-mono">BC: {p.barcode}</span>}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-500 text-xs uppercase">{p.category}</td>
                    <td className="px-4 py-3.5 font-mono text-xs">{p.hsCode}</td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-500">
                      PKR {p.purchaseRate.toLocaleString()} ({p.unit})
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-slate-800">
                      PKR {p.saleRate.toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-indigo-600">{p.gstRate}% GST</td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-bold">
                      <span className={isLow ? "text-rose-600 font-bold" : "text-emerald-700"}>
                        {qty.toLocaleString()} {p.unit}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      {isLow ? (
                        <span className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 text-rose-700 text-[10px] px-2 py-0.5 rounded font-bold font-mono uppercase animate-pulse">
                          <AlertTriangle className="w-3 h-3 shrink-0" /> Low Stock
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] px-2 py-0.5 rounded font-bold font-mono uppercase">
                          Safe
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => handleOpenAdjModal(p)}
                          className="p-1 px-2 border border-blue-100 hover:border-blue-200 bg-blue-50/50 hover:bg-blue-50 text-blue-700 hover:text-blue-800 rounded text-[10px] font-bold uppercase tracking-wider transition cursor-pointer flex items-center gap-1"
                          title="Adjust Stock Level"
                        >
                          <Scale className="w-3.5 h-3.5 animate-pulse" /> Adjust
                        </button>
                        <button
                          onClick={() => handleEdit(p)}
                          className="p-1 text-slate-400 hover:text-blue-700 rounded transition"
                          title="Update Product Specifications"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-slate-400 italic font-mono text-xs">
                  No catalog products found matching search terms.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* FORM REGISTRATION PANEL MODAL */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-lg max-w-xl w-full border shadow-xl flex flex-col max-h-[90vh]">
            <div className="p-4 border-b flex justify-between items-center bg-slate-50 rounded-t-lg">
              <h2 className="font-semibold text-slate-800 text-lg">
                {editingProduct ? `Edit Specifications: ${editingProduct.itemCode}` : "Register New Product Spec"}
              </h2>
              <button onClick={() => { setShowModal(false); resetForm(); }} className="p-1 hover:bg-slate-200 rounded">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleSave} className="overflow-y-auto p-6 space-y-4 flex-1 font-sans">
              {/* Errors log */}
              {errors.length > 0 && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded text-rose-700 text-xs font-semibold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="block mb-1">Operational Product Validation Error log:</span>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {errors.map((err, i) => <li key={i}>{err}</li>)}
                    </ul>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-semibold text-slate-500 uppercase">Item Stock Code *</label>
                    {!editingProduct && (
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
                        className="text-[10px] font-bold text-blue-700 hover:text-blue-900 cursor-pointer"
                      >
                        ⚡ Auto Gen
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder="e.g. KP-KRAFT-150"
                    value={itemCode}
                    onChange={(e) => setItemCode(e.target.value)}
                    disabled={!!editingProduct}
                    className="w-full text-xs font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700 disabled:bg-slate-100 disabled:text-slate-400"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">FBR PCT HS Code *</label>
                  <input
                    type="text"
                    placeholder="e.g. 4819.1000"
                    value={hsCode}
                    onChange={(e) => setHsCode(e.target.value)}
                    className="w-full text-xs font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Detailed Description *</label>
                <input
                  type="text"
                  placeholder="e.g. Fluting medium Kraft paper rolls - GSM 125 High Crush"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full text-xs p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full text-xs p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  >
                    <option value="Corrugated Boxes">Corrugated Boxes</option>
                    <option value="Raw Material">Raw Material</option>
                    <option value="Packaging Rolls">Packaging Rolls</option>
                    <option value="Adhesives">Adhesives</option>
                    <option value="Other Utility">Other Utility</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Measuring Unit</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full text-xs p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  >
                    <option value="Pcs">Pcs</option>
                    <option value="KG">KG</option>
                    <option value="Roll">Roll</option>
                    <option value="Bag">Bag</option>
                    <option value="Ltr">Ltr</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">FBR Sales GST %</label>
                  <input
                    type="number"
                    value={gstRate}
                    onChange={(e) => setGstRate(Number(e.target.value))}
                    className="w-full text-xs font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Purchase Cost Rate (PKR)</label>
                  <input
                    type="number"
                    value={purchaseRate}
                    onChange={(e) => setPurchaseRate(Number(e.target.value))}
                    className="w-full text-xs font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Standard Selling Rate (PKR)</label>
                  <input
                    type="number"
                    value={saleRate}
                    onChange={(e) => setSaleRate(Number(e.target.value))}
                    className="w-full text-xs font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Opening Stock Qty</label>
                  <input
                    type="number"
                    value={openingStock}
                    onChange={(e) => setOpeningStock(Number(e.target.value))}
                    disabled={!!editingProduct}
                    className="w-full text-xs font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700 disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Min Stock Safety</label>
                  <input
                    type="number"
                    value={minimumStock}
                    onChange={(e) => setMinimumStock(Number(e.target.value))}
                    className="w-full text-xs font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Reorder Level alert</label>
                  <input
                    type="number"
                    value={reorderLevel}
                    onChange={(e) => setReorderLevel(Number(e.target.value))}
                    className="w-full text-xs font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <label className="flex items-center gap-2 cursor-pointer mb-2">
                  <input 
                    type="checkbox" 
                    checked={hasVariants}
                    onChange={(e) => setHasVariants(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded cursor-pointer"
                  />
                  <span className="font-semibold text-[10px] uppercase text-slate-600">Product has attribute variations (e.g., Colors, Sizes, Material Grades)</span>
                </label>
                {hasVariants && (
                  <div>
                    <input
                      type="text"
                      value={variantsString}
                      onChange={(e) => setVariantsString(e.target.value)}
                      placeholder="e.g. Red, Blue, Green, XL, Medium"
                      className="w-full text-xs p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700 font-mono"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">Comma-separated list of attributes for user selection during Billing/Purchasing</p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Barcode String</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. 890123450011"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    className="w-full text-xs font-mono p-2 border bg-white rounded focus:ring-1 focus:ring-blue-700"
                  />
                  <button
                    type="button"
                    onClick={() => setIsCameraScannerOpen(true)}
                    className="p-2 bg-blue-100 text-blue-700 hover:bg-blue-200 rounded text-xs font-bold transition flex items-center justify-center gap-1 min-w-fit px-3"
                  >
                    Scan
                  </button>
                </div>
              </div>

              <div className="p-4 bg-slate-50 border-t flex justify-end gap-2 -mx-6 -mb-6">
                <button
                  type="button"
                  onClick={() => { setShowModal(false); resetForm(); }}
                  className="px-4 py-2 border rounded hover:bg-slate-100 text-xs font-semibold text-slate-500 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-800 hover:bg-blue-900 text-white rounded text-xs font-semibold cursor-pointer"
                >
                  Save Product File
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Import Modal */}
      {showBulkImportModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-white rounded-lg max-w-2xl w-full border shadow-xl flex flex-col">
            <div className="p-4 border-b flex justify-between items-center bg-slate-50 rounded-t-lg">
              <h2 className="font-semibold text-slate-800 text-lg">
                Bulk Import Catalog (CSV Format)
              </h2>
              <button onClick={() => { setShowBulkImportModal(false); setCsvData(""); }} className="p-1 hover:bg-slate-200 rounded cursor-pointer">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            
            <div className="p-6 space-y-4 flex-1 font-sans">
              <p className="text-sm text-slate-500">
                Paste raw CSV data down below. Data format should be:<br/>
                <code className="text-xs bg-slate-100 p-1 rounded font-mono text-slate-700 mt-2 block">ItemCode, Description, Category, Unit, HSCode, PurchaseRate, SaleRate, GSTRate, OpeningStock, Barcode</code>
              </p>
              <textarea
                value={csvData}
                onChange={e => setCsvData(e.target.value)}
                className="w-full h-64 p-3 font-mono text-xs border border-slate-200 rounded-lg focus:ring-1 focus:outline-none focus:ring-blue-700 bg-slate-50 relative"
                placeholder="ITEM-01, Premium Box, Boxes, Pcs, 4819.1000, 50, 80, 18, 1000, BC1234..."
              ></textarea>
            </div>
            
            <div className="p-4 bg-slate-50 border-t flex justify-end gap-2 rounded-b-lg">
              <button
                onClick={() => { setShowBulkImportModal(false); setCsvData(""); }}
                className="px-4 py-2 border rounded hover:bg-slate-100 text-xs font-semibold text-slate-500 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleBulkImport}
                disabled={!csvData.trim()}
                className="px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold transition flex flex-row items-center cursor-pointer shadow-sm disabled:opacity-50"
              >
                Confirm Mass Import
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Stock Adjustment Modal */}
      {showAdjModal && adjProduct && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-white rounded-lg max-w-lg w-full border shadow-xl flex flex-col max-h-[90vh]">
            <div className="p-4 border-b flex justify-between items-center bg-slate-50 rounded-t-lg">
              <div className="flex items-center gap-2">
                <Scale className="w-5 h-5 text-blue-705 font-bold text-blue-800" />
                <h2 className="font-bold text-slate-800 text-base uppercase tracking-wide">
                  Manual Stock Adjustment File
                </h2>
              </div>
              <button onClick={() => { setShowAdjModal(false); }} className="p-1 hover:bg-slate-200 rounded cursor-pointer">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleSaveAdjustmentSubmit} className="overflow-y-auto p-6 space-y-4 flex-1 font-sans text-xs">
              <div className="bg-slate-50 p-4 border border-slate-100 rounded-lg space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase text-[9px]">Catalog Item Code:</span>
                  <span className="font-mono font-bold text-slate-800">{adjProduct.itemCode}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase text-[9px]">Description:</span>
                  <span className="font-semibold text-slate-800 text-right">{adjProduct.description}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase text-[9px]">Standard Purchasing Rate:</span>
                  <span className="font-mono font-bold text-slate-800">{state.settings.currency} {adjProduct.purchaseRate.toLocaleString()} ({adjProduct.unit})</span>
                </div>
                <div className="flex justify-between border-t border-slate-200/60 pt-2 mt-1">
                  <span className="text-slate-500 font-bold text-[10px] uppercase">Warehouse Book Stocks:</span>
                  <span className="font-mono font-black text-blue-700 text-sm">
                    {financialEngine.getStockQuantity(adjProduct.itemCode, stockMovements, products).toLocaleString()} {adjProduct.unit}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase tracking-wider text-[9px]">Adjustment Operation</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setAdjType("ADD")}
                    className={`p-3 border rounded-lg text-center font-bold tracking-wide flex items-center justify-center gap-2 transition cursor-pointer ${
                      adjType === "ADD" 
                        ? "border-emerald-500 bg-emerald-50/50 text-emerald-800 text-xs shadow-xs" 
                        : "border-slate-200 text-slate-500 hover:bg-slate-50"
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-ping"></span>
                    ADD STOCK (IN)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjType("SUBTRACT")}
                    className={`p-3 border rounded-lg text-center font-bold tracking-wide flex items-center justify-center gap-2 transition cursor-pointer ${
                      adjType === "SUBTRACT" 
                        ? "border-rose-500 bg-rose-50/50 text-rose-800 text-xs shadow-xs" 
                        : "border-slate-200 text-slate-500 hover:bg-slate-50"
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block"></span>
                    REDUCE STOCK (OUT)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1 uppercase text-[9px]">Adjustment Quantity ({adjProduct.unit})</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={adjQuantity}
                    onChange={(e) => setAdjQuantity(Math.max(1, parseInt(e.target.value) || 0))}
                    className="w-full text-xs font-mono p-2.5 border border-slate-200 bg-white rounded-lg focus:ring-1 focus:ring-blue-800 font-bold text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1 uppercase text-[9px]">Valuation Rate ({state.settings.currency})</label>
                  <input
                    type="number"
                    required
                    value={adjRate}
                    onChange={(e) => setAdjRate(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full text-xs font-mono p-2.5 border border-slate-200 bg-white rounded-lg focus:ring-1 focus:ring-blue-800 font-bold text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1 uppercase text-[9px]">Adjustment Accounting Logging Date</label>
                <input
                  type="date"
                  required
                  value={adjDate}
                  onChange={(e) => setAdjDate(e.target.value)}
                  className="w-full text-xs font-mono p-2.5 border border-slate-200 bg-white rounded-lg focus:ring-1 focus:ring-blue-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1 uppercase text-[9px]">Audit Discrepancy Remarks *</label>
                <textarea
                  required
                  rows={2}
                  value={adjRemarks}
                  onChange={(e) => setAdjRemarks(e.target.value)}
                  placeholder="e.g. Discrepancy counted in quarterly audit..."
                  className="w-full text-xs p-2.5 border border-slate-200 bg-white rounded-lg focus:ring-1 focus:ring-blue-800 text-slate-800"
                ></textarea>
                <div className="mt-1 flex flex-wrap gap-1 items-center">
                  <span className="text-[9px] text-slate-400 font-bold uppercase mr-1">Templates:</span>
                  {['Normal Sale', 'Damaged Item', 'Return of Goods', 'Adjusting Entry'].map(temp => (
                    <button
                      key={temp}
                      type="button"
                      onClick={() => setAdjRemarks(temp)}
                      className="px-1.5 py-0.5 text-[9px] font-semibold bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 rounded transition cursor-pointer"
                    >
                      {temp}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dynamic Balanced Journal Entry Preview Panel */}
              <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg text-slate-200 space-y-2 select-none">
                <div className="flex items-center justify-between border-b border-slate-800 pb-1.5 text-[9px]">
                  <span className="text-blue-400 font-bold uppercase tracking-wider flex items-center gap-1">
                    <RefreshCw className="w-3 h-3 text-amber-400 animate-spin" /> Double-Entry General Ledger Simulation
                  </span>
                  <span className="text-emerald-400 font-mono font-bold uppercase tracking-wider">Balanced</span>
                </div>
                
                <div className="space-y-1 font-mono text-[10px] leading-relaxed">
                  {adjType === "ADD" ? (
                    <>
                      <div className="flex justify-between items-center text-emerald-400">
                        <span>DR Purchases (Resource Inventory Asset)</span>
                        <span className="font-bold">+{state.settings.currency} {(adjQuantity * adjRate).toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between items-center text-slate-400 pl-3">
                        <span>CR Expense (Inventory Variance Gain Adjustment)</span>
                        <span className="font-bold">+{state.settings.currency} {(adjQuantity * adjRate).toLocaleString()}</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between items-center text-rose-400">
                        <span>DR Expense (Inventory Variance Loss Adjustment)</span>
                        <span className="font-bold">+{state.settings.currency} {(adjQuantity * adjRate).toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between items-center text-slate-400 pl-3">
                        <span>CR Purchases (Resource Inventory Asset Output)</span>
                        <span className="font-bold">-{state.settings.currency} {(adjQuantity * adjRate).toLocaleString()}</span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="p-4 bg-slate-50 border-t flex justify-end gap-2 -mx-6 -mb-6 rounded-b-lg">
                <button
                  type="button"
                  onClick={() => { setShowAdjModal(false); }}
                  className="px-4 py-2 border border-slate-200 rounded hover:bg-slate-100 text-xs font-semibold text-slate-500 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-850 hover:bg-blue-950 bg-blue-800 text-white rounded text-xs font-bold cursor-pointer transition flex items-center gap-1.5 shadow-sm"
                >
                  <Scale className="w-3.5 h-3.5" /> Book Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CAMERA BARCODE SCANNER OVERLAY MODAL */}
      {isCameraScannerOpen && (
        <BarcodeScanner
          onScan={(decodedText) => {
            setBarcode(decodedText);
            setIsCameraScannerOpen(false);
          }}
          onClose={() => setIsCameraScannerOpen(false)}
        />
      )}
    </div>
  );
}

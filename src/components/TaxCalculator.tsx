/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Calculator, Copy, Check, Info, FileSpreadsheet, Download, RefreshCw, HelpCircle } from "lucide-react";
import jsPDF from "jspdf";

export default function TaxCalculator() {
  const [amountStr, setAmountStr] = useState("100000");
  const [calcBasis, setCalcBasis] = useState<"EXCLUSIVE" | "INCLUSIVE">("EXCLUSIVE");
  
  // Custom rate overrides (initialized with defaults requested: 18% and 5.5%)
  const [salesTaxRate, setSalesTaxRate] = useState<number>(18);
  const [whtRate, setWhtRate] = useState<number>(5.5);
  
  const [copied, setCopied] = useState(false);
  const [presetTooltip, setPresetTooltip] = useState("");

  const amount = Math.max(0, Number(amountStr) || 0);

  // Core Math
  let salesTaxAmount = 0;
  let taxableBase = 0;
  let grossTotal = 0;
  let whtAmount = 0;
  let netPayable = 0;

  if (calcBasis === "EXCLUSIVE") {
    taxableBase = amount;
    salesTaxAmount = (taxableBase * salesTaxRate) / 100;
    grossTotal = taxableBase + salesTaxAmount;
    whtAmount = (taxableBase * whtRate) / 100;
    netPayable = grossTotal - whtAmount;
  } else {
    // Inclusive: Tax-exclusive amount is derived out of the total received/quoted amount.
    grossTotal = amount;
    taxableBase = grossTotal / (1 + salesTaxRate / 100);
    salesTaxAmount = grossTotal - taxableBase;
    whtAmount = (taxableBase * whtRate) / 100;
    netPayable = grossTotal - whtAmount;
  }

  const handleCopyText = () => {
    const textToCopy = `--- KHAWAJA PACK TAX CALCULATION ---
Calculation Basis: ${calcBasis === "EXCLUSIVE" ? "Tax-Exclusive (Add Tax on Top)" : "Tax-Inclusive (De-bundle Taxes)"}
Taxable Base Amount: PKR ${taxableBase.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
Sales Tax Rate: ${salesTaxRate}%
Sales Tax Amount (FBR STRN): PKR ${salesTaxAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
Gross Total (Before WHT): PKR ${grossTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
Withholding Tax (WHT) Rate: ${whtRate}%
Withholding Tax Amount: PKR ${whtAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
Net Cash Payable (STRN Compliant): PKR ${netPayable.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
Generated on: ${new Date().toLocaleString()}`;
    
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const exportPDFReceipt = () => {
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a5"
    });

    // Elegant Receipt Layout
    doc.setFillColor(30, 58, 138); // 1e3a8a
    doc.rect(0, 0, 148, 18, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("Helvetica", "bold");
    doc.setFontSize(13);
    doc.text("KHAWAJA PACK ERP - TAX MEMO", 10, 11);

    doc.setTextColor(115, 115, 115);
    doc.setFont("Helvetica", "normal");
    doc.setFontSize(8);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 10, 24);
    doc.text(`Formula Mode: ${calcBasis === "EXCLUSIVE" ? "Base amount is tax-excluded" : "Base amount is tax-inclusive"}`, 10, 28);

    doc.setLineWidth(0.3);
    doc.setDrawColor(226, 232, 240);
    doc.line(10, 32, 138, 32);

    // Grid data
    const rows = [
      ["Calculated Variable", "Basis Rate", "Total PKR Amount"],
      ["Taxable Base Amount", "-", taxableBase.toLocaleString(undefined, { minimumFractionDigits: 2 })],
      [`Sales Tax (FBR Output)`, `${salesTaxRate}%`, salesTaxAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })],
      ["Gross Total Price", "-", grossTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })],
      [`Withholding Tax (WHT)`, `${whtRate}%`, whtAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })],
      ["Net Cash Payable", "-", netPayable.toLocaleString(undefined, { minimumFractionDigits: 2 })]
    ];

    let startY = 40;
    (doc as any).autoTable({
      startY: startY,
      head: [rows[0]],
      body: rows.slice(1),
      theme: "grid",
      headStyles: { fillColor: [30, 58, 138], fontSize: 9 },
      bodyStyles: { fontSize: 8.5 },
      columnStyles: {
        2: { halign: "right", fontStyle: "bold" }
      },
      margin: { left: 10, right: 10 }
    });

    // Regulatory Compliance Warning
    const endY = (doc as any).lastAutoTable.finalY + 12;
    doc.setFillColor(248, 250, 252); // slate-50
    doc.rect(10, endY, 128, 18, "F");
    doc.setDrawColor(203, 213, 225); // slate-300
    doc.rect(10, endY, 128, 18, "D");

    doc.setTextColor(30, 41, 59);
    doc.setFont("Helvetica", "bold");
    doc.setFontSize(8);
    doc.text("FBR Compliance Advisory:", 13, endY + 5);
    doc.setFont("Helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text("Verify whether the party is an Active Taxpayer List (ATL) filer.", 13, endY + 9);
    doc.text("WHT is reduced for active taxpayers, but may double (11%) for non-filers.", 13, endY + 13);

    // Save
    doc.save(`FBR_Quick_Tax_Memo_${new Date().toISOString().split("T")[0]}.pdf`);
  };

  const loadAmountPreset = (preset: number) => {
    setAmountStr(String(preset));
    setPresetTooltip(`Set to ${preset.toLocaleString()} PKR`);
    setTimeout(() => setPresetTooltip(""), 1500);
  };

  return (
    <div id="tax-calculator-root" className="space-y-6 font-sans">
      <div className="border-b pb-4">
        <h1 className="text-2xl font-bold text-slate-850 flex items-center gap-2.5">
          <Calculator className="w-6 h-6 text-blue-700" id="icon-calc" /> Standalone Tax &amp; ATL Compliance Calculator
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Instantly verify FBR Sales Tax (18%) and WHT (5.5%) calculations on custom bases to ensure audit compliance.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* INPUT PANEL CARD */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-5">
          <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400 border-b pb-2">
            Tax Engine Parameters
          </h2>

          <div className="space-y-4 text-xs">
            {/* Input Amount Type Preset Row */}
            <div className="space-y-1.5">
              <label className="block text-slate-500 font-bold uppercase text-[10px]">Basis Amount (PKR)</label>
              <input
                type="number"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="e.g. 500000"
                className="w-full text-sm font-semibold font-mono p-3 border border-slate-200 rounded bg-slate-50 text-slate-800 focus:bg-white focus:ring-1 focus:ring-blue-700 focus:outline-hidden"
              />
              <div className="flex flex-wrap gap-1 mt-1.5">
                {[10000, 50000, 100000, 500000, 1000000].map((pr) => (
                  <button
                    key={pr}
                    onClick={() => loadAmountPreset(pr)}
                    className="px-2 py-1 bg-slate-100 hover:bg-slate-200 font-mono text-[10px] text-slate-600 rounded transition cursor-pointer"
                  >
                    PKR {pr.toLocaleString()}
                  </button>
                ))}
              </div>
              {presetTooltip && (
                <p className="text-[10px] text-emerald-600 font-bold transition-all animate-pulse mt-0.5">{presetTooltip}</p>
              )}
            </div>

            {/* Calculation Model / Inclusive vs Exclusive */}
            <div className="space-y-1.5">
              <label className="block text-slate-500 font-bold uppercase text-[10px]">Calculation Basis Mode</label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 border rounded-lg font-mono">
                <button
                  type="button"
                  onClick={() => setCalcBasis("EXCLUSIVE")}
                  className={`py-2 rounded font-bold text-center transition ${calcBasis === "EXCLUSIVE" ? "bg-blue-700 text-white shadow-xs" : "text-slate-600 hover:bg-slate-200"}`}
                >
                  TAX EXCLUSIVE
                </button>
                <button
                  type="button"
                  onClick={() => setCalcBasis("INCLUSIVE")}
                  className={`py-2 rounded font-bold text-center transition ${calcBasis === "INCLUSIVE" ? "bg-blue-700 text-white shadow-xs" : "text-slate-600 hover:bg-slate-200"}`}
                >
                  TAX INCLUSIVE
                </button>
              </div>
              <p className="text-[10px] text-slate-400 mt-1 leading-normal italic font-medium">
                {calcBasis === "EXCLUSIVE" 
                  ? "Base amount is exclusive of taxes. Output tax (18%) will be added on top."
                  : "Base amount is the comprehensive invoice total. We extract 18% tax from this total amount."}
              </p>
            </div>

            {/* Rates overrides adjustments */}
            <div className="border-t pt-4 space-y-3.5">
              <div className="flex justify-between items-center">
                <span className="font-bold text-slate-600 text-[10px] uppercase">FBR General Sales Tax Rate</span>
                <span className="font-mono font-bold text-blue-700 text-xs px-2 py-0.5 bg-blue-50 rounded">{salesTaxRate}%</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="0"
                  max="35"
                  step="1"
                  value={salesTaxRate}
                  onChange={(e) => setSalesTaxRate(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-700"
                />
                <button
                  onClick={() => setSalesTaxRate(18)}
                  title="Reset to 18% standard rate"
                  className="text-[10px] text-slate-400 font-bold hover:text-blue-700 hover:bg-slate-100 p-1 rounded font-mono cursor-pointer transition flex items-center gap-0.5"
                >
                  <RefreshCw className="w-2.5 h-2.5" /> reset
                </button>
              </div>

              <div className="flex justify-between items-center pt-1">
                <span className="font-bold text-slate-600 text-[10px] uppercase">FBR Withholding Tax Rate</span>
                <span className="font-mono font-bold text-blue-700 text-xs px-2 py-0.5 bg-blue-50 rounded">{whtRate}%</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="0"
                  max="20"
                  step="0.5"
                  value={whtRate}
                  onChange={(e) => setWhtRate(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-700"
                />
                <button
                  onClick={() => setWhtRate(5.5)}
                  title="Reset to 5.5% standard rate"
                  className="text-[10px] text-slate-400 font-bold hover:text-blue-700 hover:bg-slate-100 p-1 rounded font-mono cursor-pointer transition flex items-center gap-0.5"
                >
                  <RefreshCw className="w-2.5 h-2.5" /> reset
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* OUTPUT ANALYSIS BAR GRID */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-6 shadow-md text-white space-y-6 relative overflow-hidden">
            {/* Visual accent ring */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl pointer-events-none" />

            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-widest block mb-1">
                  Compliance Calculations Ledger
                </span>
                <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                  Summary Matrix <span className="text-[10px] bg-blue-900 text-blue-300 px-2 py-0.5 rounded font-mono font-bold">FBR ATL COMPLIANT</span>
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopyText}
                  className="p-1.5 hover:bg-slate-850 rounded text-slate-400 hover:text-white cursor-pointer transition flex items-center gap-1 font-mono text-[10px]"
                  title="Copy formatted summary text"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "COPIED" : "COPY TEXT"}
                </button>
                <button
                  onClick={exportPDFReceipt}
                  className="p-1.5 bg-blue-700 hover:bg-blue-800 rounded text-white font-bold cursor-pointer transition flex items-center gap-1 font-mono text-[10px]"
                  title="Download PDF Memo Memo"
                >
                  <Download className="w-3.5 h-3.5" /> MEMO PDF
                </button>
              </div>
            </div>

            {/* Calculations displays */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-slate-850 p-4 rounded-lg border border-slate-800">
                <span className="block text-[10px] text-slate-400 font-mono font-bold uppercase mb-1">
                  1. Taxable Base (Base Amount)
                </span>
                <p className="text-xl font-mono text-slate-100 font-bold">
                  PKR {taxableBase.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <span className="text-[9px] text-slate-500">Subject portion for FBR tax calculation</span>
              </div>

              <div className="bg-slate-850 p-4 rounded-lg border border-slate-800">
                <span className="block text-[10px] text-indigo-400 font-mono font-bold uppercase mb-1 flex items-center gap-1.5">
                  2. Sales Tax Output ({salesTaxRate}%)
                </span>
                <p className="text-xl font-mono text-indigo-300 font-bold">
                  PKR {salesTaxAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <span className="text-[9px] text-slate-500">Government sales tax booking</span>
              </div>

              <div className="bg-slate-850 p-4 rounded-lg border border-slate-850">
                <span className="block text-[10px] text-rose-400 font-mono font-bold uppercase mb-1">
                  3. FBR Withholding (WHT {whtRate}%)
                </span>
                <p className="text-xl font-mono text-rose-300 font-semibold text-rose-400">
                  PKR {whtAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <span className="text-[9px] text-slate-500">Deduction amount at payment source</span>
              </div>

              <div className="bg-slate-850 p-4 rounded-lg border border-slate-850">
                <span className="block text-[10px] text-emerald-400 font-mono font-bold uppercase mb-1">
                  4. Cash Receivable (Net)
                </span>
                <p className="text-xl font-mono text-emerald-300 font-bold">
                  PKR {netPayable.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <span className="text-[9px] text-slate-500">Income received post ATL deductions</span>
              </div>
            </div>

            {/* Total invoice level */}
            <div className="border-t border-slate-800 pt-5 flex items-center justify-between">
              <div>
                <span className="font-mono text-[10px] text-slate-400 font-bold uppercase block">Gross Face Value</span>
                <span className="text-xs text-slate-500">Base total + general sales tax book</span>
              </div>
              <p className="text-2xl font-mono font-bold text-white">
                PKR {grossTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
          </div>

          {/* LAWS & ADVISORIES COMPLIANCE CHECKLIST */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 text-slate-700 text-xs shadow-xs space-y-4">
            <h4 className="font-bold text-slate-800 text-xs border-b pb-2 flex items-center gap-1.5">
              <Info className="w-4 h-4 text-slate-500" /> Regulatory Compliance Guidelines (FBR Advisory)
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div className="flex gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                  <div>
                    <strong className="text-slate-840 block">Corporate Tax Withholding</strong>
                    <span className="text-[10px] text-slate-500 leading-normal block mt-0.5">
                      Standard withholding tax on supplies for registered corporate filers is 5.5% (or 4.5% if a public limited company).
                    </span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                  <div>
                    <strong className="text-slate-840 block">Non-ATL Filer Penalty</strong>
                    <span className="text-[10px] text-slate-500 leading-normal block mt-0.5">
                      Under Section 236A, if the customer or vendor is not an Active Taxpayer, the withholding rate doubles to 11%.
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                  <div>
                    <strong className="text-slate-840 block">STRN Output Compliances</strong>
                    <span className="text-[10px] text-slate-500 leading-normal block mt-0.5">
                      Check registration status of your customer before applying 18% general sales tax. Third-schedule items are calculated on retail price.
                    </span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                  <div>
                    <strong className="text-slate-840 block">Audit-Ready Vouchers</strong>
                    <span className="text-[10px] text-slate-400 leading-normal block mt-0.5">
                      Generate and append withholding deposit challans as a mandatory attachment during quarterly audit evaluations.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

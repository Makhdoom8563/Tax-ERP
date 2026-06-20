/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from "react";
import { 
  Download, 
  Upload, 
  RefreshCw, 
  FileJson, 
  Database,
  CheckCircle, 
  AlertTriangle, 
  ShieldAlert,
  Info
} from "lucide-react";
import { ERPDataState } from "../utils/excelExporter";
import { INITIAL_STATE } from "../data/initialData";

interface BackupRestoreProps {
  state: ERPDataState;
  onRestoreState: (newState: ERPDataState) => void;
  onAddAuditLog: (action: string, s: string) => void;
}

export default function BackupRestore({ state, onRestoreState, onAddAuditLog }: BackupRestoreProps) {
  const [dragActive, setDragActive] = useState(false);
  const [uploadedState, setUploadedState] = useState<ERPDataState | null>(null);
  const [validationReport, setValidationReport] = useState<{
    isValid: boolean;
    errors: string[];
    summary: {
      parties: number;
      products: number;
      invoices: number;
      quotations: number;
      deliveries: number;
      receipts: number;
      purchases: number;
    } | null;
  } | null>(null);

  const [resetPromptOpen, setResetPromptOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Backup downloader handler
  const handleDownloadBackup = () => {
    try {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state, null, 2));
      const downloadAnchor = document.createElement("a");
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `Khawaja_ERP_State_Backup_${timestamp}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();

      onAddAuditLog("Backup Exported", `Saved offline JSON backup of current system databases containing ${state.invoices.length} invoices, ${state.parties.length} customers/vendors.`);
      onRestoreState({ ...state, settings: { ...state.settings, lastBackupTime: new Date().toISOString() } });
      setSuccessMessage("JSON state backup downloaded successfully!");
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (e) {
      console.error("Backup failed", e);
    }
  };

  // State parser and schema validator
  const parseAndValidateJSON = (jsonText: string) => {
    let parsed: any;
    try {
      parsed = JSON.parse(jsonText);
    } catch (e) {
      setValidationReport({
        isValid: false,
        errors: ["Invalid file format. Please upload a valid JSON backup file."],
        summary: null
      });
      return;
    }

    const errors: string[] = [];

    // Keys verification
    const expectedKeys = ["settings", "parties", "products", "invoices", "quotations", "deliveryNotes", "receiptsPayments", "purchases", "journalEntries", "auditLogs"];
    expectedKeys.forEach((key) => {
      if (!parsed[key]) {
        errors.push(`Missing data structure node: "${key}"`);
      } else if (key !== "settings" && !Array.isArray(parsed[key])) {
        errors.push(`Data node "${key}" must be a list/array.`);
      }
    });

    if (parsed.settings && typeof parsed.settings !== "object") {
      errors.push("Invalid 'settings' property schema.");
    }

    if (errors.length > 0) {
      setValidationReport({
        isValid: false,
        errors,
        summary: null
      });
      setUploadedState(null);
    } else {
      // Formulate metadata summary
      setValidationReport({
        isValid: true,
        errors: [],
        summary: {
          parties: parsed.parties?.length || 0,
          products: parsed.products?.length || 0,
          invoices: parsed.invoices?.length || 0,
          quotations: parsed.quotations?.length || 0,
          deliveries: parsed.deliveryNotes?.length || 0,
          receipts: parsed.receiptsPayments?.length || 0,
          purchases: parsed.purchases?.length || 0,
        }
      });
      setUploadedState(parsed as ERPDataState);
    }
  };

  // Drag-and-drop mechanics
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          parseAndValidateJSON(event.target.result as string);
        }
      };
      reader.readAsText(file);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          parseAndValidateJSON(event.target.result as string);
        }
      };
      reader.readAsText(file);
    }
  };

  // Confirm and overwrite the state
  const handleConfirmRestore = () => {
    if (!uploadedState) return;
    onRestoreState(uploadedState);
    onAddAuditLog("System Restored", `Overwrote internal state database with backup. Invoices restored: ${uploadedState.invoices.length}`);
    setSuccessMessage("System database state imported and restored successfully!");
    setUploadedState(null);
    setValidationReport(null);
    setTimeout(() => setSuccessMessage(null), 5000);
  };

  // Reset to initial baseline
  const handleConfirmReset = () => {
    onRestoreState(INITIAL_STATE);
    onAddAuditLog("Factory Reset System", "Purged current transaction cached history and restored starting baseline registers.");
    setSuccessMessage("System caches cleared. Factory starting registers restored!");
    setResetPromptOpen(false);
    setTimeout(() => setSuccessMessage(null), 5000);
  };

  return (
    <div id="backup-restore-root" className="space-y-6 max-w-4xl font-sans">
      <div>
        <h1 className="text-2xl font-bold text-slate-850 tracking-tight">Offline Backup &amp; Restore</h1>
        <p className="text-sm text-slate-500 font-sans mt-0.5">Maintain offline persistent caches, download security registers, or restore system backups</p>
      </div>

      {successMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs font-semibold flex items-center gap-2.5 shadow-sm">
          <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* CARD 1: BACKUP */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-sm flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="w-10 h-10 bg-blue-50 text-blue-950 flex items-center justify-center rounded-lg border border-blue-100 select-none">
              <Download className="w-5 h-5 text-blue-900" />
            </div>
            <h3 className="text-sm font-semibold text-slate-800 uppercase tracking-wide">Export Cash Reserve &amp; Sales Database</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Export the entire ERP state &mdash; including settings parameters, customer/supplier ledgers, stock levels, sales invoices, quotations, delivery notes, and security audit trails &mdash; into a single portable backup file. Keep this offline on your hard disk for local archive security.
            </p>
          </div>
          <div className="bg-slate-50 p-3 rounded border border-slate-100 space-y-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase font-mono block">Current registers to be downloaded:</span>
            <div className="grid grid-cols-2 gap-y-1.5 text-[11px] text-slate-600 font-mono">
              <div>• Parties/Staff: <strong>{state.parties.length}</strong></div>
              <div>• Catalog Goods: <strong>{state.products.length}</strong></div>
              <div>• Sales Invoices: <strong>{state.invoices.length}</strong></div>
              <div>• Quotes Draft: <strong>{state.quotations.length}</strong></div>
              <div>• Gate Passes: <strong>{state.deliveryNotes.length}</strong></div>
              <div>• Accounts Ledger: <strong>{state.journalEntries.length}</strong></div>
            </div>
          </div>
          <button
            onClick={handleDownloadBackup}
            id="btn-export-full-database"
            className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded flex items-center justify-center gap-2 cursor-pointer transition shadow-md hover:scale-[1.01] active:scale-[0.99]"
          >
            <Database className="w-4 h-4 text-emerald-100" /> Export Full Database
          </button>
          <div className="text-[10px] text-slate-400 text-center font-semibold italic">
            * Recommended: Save a complete local system replica prior to performing upgrades or ledger rollbacks.
          </div>
        </div>

        {/* CARD 2: RESTORE */}
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 shadow-sm flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="w-10 h-10 bg-indigo-50 text-indigo-950 flex items-center justify-center rounded-lg border border-indigo-100 select-none">
              <Upload className="w-5 h-5 text-indigo-900" />
            </div>
            <h3 className="text-sm font-semibold text-slate-800 uppercase tracking-wide">Import and Overwrite internal database</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Upload a previously downloaded `.json` system state file. This process will completely replace the active memory registers, including active tax ledger transactions.
            </p>
          </div>

          {/* Drag & Drop Area */}
          <div
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-lg p-5 text-center cursor-pointer transition-all ${
              dragActive 
                ? "border-blue-500 bg-blue-50/50" 
                : "border-slate-200 hover:bg-slate-50/50"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileSelect}
              className="hidden"
            />
            <FileJson className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-xs text-slate-600 font-semibold">
              Drop JSON file here, or <span className="text-blue-800 underline">browse</span>
            </p>
            <p className="text-[10px] text-slate-400 mt-1">Accepts only active system `.json` state formats</p>
          </div>
        </div>
      </div>

      {/* VALIDATION RESULTS PREVIEW PANEL */}
      {validationReport && (
        <div className={`border rounded-lg p-5 space-y-4 shadow-xs ${
          validationReport.isValid ? "bg-emerald-50/30 border-emerald-250" : "bg-rose-50/30 border-rose-250"
        }`}>
          <div className="flex items-center gap-2 border-b pb-25">
            {validationReport.isValid ? (
              <CheckCircle className="w-5 h-5 text-emerald-600" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-600" />
            )}
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide">
              {validationReport.isValid ? "Valid System State Detected" : "Invalid Backup JSON Detected"}
            </h3>
          </div>

          {!validationReport.isValid ? (
            <div className="space-y-2">
              <p className="text-xs text-rose-800 font-semibold">We cannot import this file because of structural schema mismatch:</p>
              <ul className="list-disc leading-relaxed pl-5 text-xs text-rose-700 font-mono space-y-1">
                {validationReport.errors.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            </div>
          ) : (
            validationReport.summary && (
              <div className="space-y-4">
                <div className="p-3 bg-white border rounded text-xs space-y-2 text-slate-700">
                  <p className="font-semibold flex items-center gap-1 text-slate-800">
                    <Info className="w-4 h-4 text-emerald-600" /> Database summary of components to write:
                  </p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono text-[11px] pt-1">
                    <div className="bg-slate-50 p-2 rounded border border-slate-100">
                      <span className="block text-slate-400 text-[9px] uppercase">Parties / Staff</span>
                      <strong className="text-slate-800 text-sm">{validationReport.summary.parties}</strong>
                    </div>
                    <div className="bg-slate-50 p-2 rounded border border-slate-100">
                      <span className="block text-slate-400 text-[9px] uppercase">Products</span>
                      <strong className="text-slate-800 text-sm">{validationReport.summary.products}</strong>
                    </div>
                    <div className="bg-slate-50 p-2 rounded border border-slate-100">
                      <span className="block text-slate-400 text-[9px] uppercase">Sales Invoices</span>
                      <strong className="text-slate-800 text-sm">{validationReport.summary.invoices}</strong>
                    </div>
                    <div className="bg-slate-50 p-2 rounded border border-slate-100">
                      <span className="block text-slate-400 text-[9px] uppercase">Gate Passes</span>
                      <strong className="text-slate-800 text-sm">{validationReport.summary.deliveries}</strong>
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-amber-50 border border-amber-200 rounded text-xs text-amber-800 flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    <strong>Warning:</strong> Restoring this backup will completely replace all current data. Make sure you have exported any unsaved transactions to prevent active record losses.
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={handleConfirmRestore}
                    className="py-2 px-5 bg-emerald-700 hover:bg-emerald-850 text-white rounded text-xs font-bold cursor-pointer"
                  >
                    Yes, overwrite memory and restore state
                  </button>
                  <button
                    onClick={() => {
                      setUploadedState(null);
                      setValidationReport(null);
                    }}
                    className="py-2 px-4 bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 rounded text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      )}

      {/* FACTORY ROLLBACK DIAGNOSTIC SYSTEM */}
      <div className="bg-rose-50/20 border border-rose-200 rounded-lg p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-rose-900 uppercase tracking-wide flex items-center gap-1.5">
            <RefreshCw className="w-4 h-4 text-rose-700" /> Factory Rollback &amp; Hard Cache Purge
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Reverts all registers, system taxes, and accounts back to the initial sample baseline database setup. Everything created since login will be deleted in compliance with security guidelines.
          </p>
        </div>

        {!resetPromptOpen ? (
          <button
            onClick={() => setResetPromptOpen(true)}
            className="py-2 px-4 bg-rose-900 hover:bg-rose-950 text-white text-xs font-bold rounded cursor-pointer flex items-center gap-1.5 transition"
          >
            Rollback registers to starting default
          </button>
        ) : (
          <div className="p-4 bg-white border border-rose-200 rounded space-y-3">
            <p className="text-xs text-rose-900 font-bold flex items-center gap-1">
              <AlertTriangle className="w-4 h-4 text-rose-700" /> Are you absolutely sure?
            </p>
            <p className="text-xs text-slate-600">
              This destructive command will clear your entire active browser persistent database. This is non-reversible.
            </p>
            <div className="flex gap-2 pt-1">
              <button
                onClick={handleConfirmReset}
                className="py-1.5 px-3 bg-rose-700 hover:bg-rose-800 text-white rounded text-xs font-bold cursor-pointer"
              >
                Yes, Purge and Reset
              </button>
              <button
                onClick={() => setResetPromptOpen(false)}
                className="py-1.5 px-3 bg-white border border-slate-200 text-slate-600 rounded text-xs font-semibold cursor-pointer"
              >
                No, cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

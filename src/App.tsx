/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, FormEvent, useMemo } from "react";
import { 
  BarChart3, 
  Users, 
  Calculator,
  FolderTree, 
  ClipboardList, 
  FileText, 
  Truck, 
  CreditCard, 
  ShoppingBag, 
  TrendingUp, 
  ShieldCheck, 
  SlidersHorizontal, 
  Settings, 
  Database, 
  UserCheck, 
  Plus, 
  FileCheck,
  Search,
  Bell,
  AlertTriangle,
  AlertCircle,
  X,
  Briefcase,
  CheckCircle2,
  LogOut,
  Receipt,
  Package,
  RefreshCw
} from "lucide-react";

import { ERPDataState } from "./utils/excelExporter";
import { 
  Party, 
  Product, 
  Invoice, 
  Quotation, 
  DeliveryNote, 
  ReceiptPayment, 
  Purchase, 
  JournalEntry, 
  AuditLog, 
  StockMovement,
  SystemConfigLog,
  RecurringInvoice
} from "./types";
import { INITIAL_STATE } from "./data/initialData";
import { financialEngine } from "./utils/accountingRules";

// Components Imports
import CompanyLogo from "./components/CompanyLogo";
import Dashboard from "./components/Dashboard";
import PartyMaster from "./components/PartyMaster";
import ProductMaster from "./components/ProductMaster";
import InvoiceModule from "./components/InvoiceModule";
import QuotationModule from "./components/QuotationModule";
import DeliveryNoteModule from "./components/DeliveryNoteModule";
import ReceiptsPayments from "./components/ReceiptsPayments";
import PurchasesModule from "./components/PurchasesModule";
import ReportsModule from "./components/ReportsModule";
import SettingsModule from "./components/SettingsModule";
import BackupRestore from "./components/BackupRestore";
import TaxCalculator from "./components/TaxCalculator";
import SecurityCheckpoint from "./components/SecurityCheckpoint";
import LoginForm from "./components/LoginForm";

type TabView = 
  | "DASHBOARD" 
  | "PARTIES" 
  | "PRODUCTS" 
  | "INVOICES" 
  | "QUOTATIONS" 
  | "DELIVERIES" 
  | "RECEIPTS" 
  | "PURCHASES" 
  | "REPORTS" 
  | "SETTINGS" 
  | "AUDIT"
  | "BACKUP_RESTORE"
  | "TAX_CALCULATOR";

export default function App() {
  const [state, setState] = useState<ERPDataState>(INITIAL_STATE);
  const [isLocalStateLoaded, setIsLocalStateLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState<TabView>("DASHBOARD");
  const [auditTab, setAuditTab] = useState<"GENERAL" | "PRINT_HISTORY">("GENERAL");

  // Authentication/RBAC
  const [currentUserId, setCurrentUserId] = useState<string>("usr-1");
  const usersArray = state.users || INITIAL_STATE.users;
  const currentUser = usersArray.find(u => u.id === currentUserId) || usersArray[0];
  const [adminUnlocked, setAdminUnlocked] = useState<boolean>(false);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);

  // GLOBAL SEARCH STATES
  const [globalSearchQuery, setGlobalSearchQuery] = useState("");
  const [activeProductSearch, setActiveProductSearch] = useState("");
  const [activePartySearch, setActivePartySearch] = useState("");
  const [voidedNotifications, setVoidedNotifications] = useState<{id: string, message: string}[]>([]);
  const [activeInvoiceNumber, setActiveInvoiceNumber] = useState("");
  const [syncStatus, setSyncStatus] = useState<'SYNCED' | 'SYNCING' | 'INCONSISTENT'>('SYNCED');
  const [syncTrigger, setSyncTrigger] = useState<number>(0);

  const handleSyncRequest = () => {
    setSyncStatus('SYNCING');
    setTimeout(() => {
      setSyncTrigger(prev => prev + 1);
      setSyncStatus('SYNCED');
    }, 600);
  };

  // NOTIFICATION STATES
  const [showNotifications, setShowNotifications] = useState(false);
  const [syncToast, setSyncToast] = useState<boolean>(false);
  
  const integrityReport = useMemo(() => {
    const findings: { type: string, message: string }[] = [];
    
    // Check invoice totals vs journal entries
    state.invoices.filter(i => i.status !== 'VOID').forEach(inv => {
      const relatedJournals = state.journalEntries.filter(j => j.referenceNo === inv.invoiceNumber);
      const totalJournalCredit = relatedJournals.reduce((sum, j) => sum + j.credit, 0);
      
      if (Math.abs(totalJournalCredit - inv.total) > 0.01) {
        findings.push({
          type: 'BALANCE_MISMATCH',
          message: `Invoice ${inv.invoiceNumber} total (${inv.total}) does not match ledger entries (${totalJournalCredit}).`
        });
      }
    });

    return findings;
  }, [state.invoices, state.journalEntries]);
  
  // Dynamically derive filteredState representing strictly active taxpayers fiscal year records
  const filteredState = useMemo(() => {
    const selectedFY = state.settings.fiscalYear || "2026-2027";
    const [startStr, endStr] = selectedFY.split("-");
    const startDate = `${startStr}-07-01`;
    const endDate = `${endStr}-06-30`;

    const isWithinFY = (dateStr: string) => {
      if (!dateStr) return false;
      return dateStr >= startDate && dateStr <= endDate;
    };

    return {
      ...state,
      invoices: state.invoices.filter(i => isWithinFY(i.invoiceDate)),
      purchases: state.purchases.filter(p => isWithinFY(p.purchaseDate)),
      receipts: state.receipts.filter(rp => isWithinFY(rp.voucherDate)),
      journalEntries: state.journalEntries.filter(j => isWithinFY(j.date)),
      stockMovements: state.stockMovements.filter(sm => isWithinFY(sm.date)),
    };
  }, [state, state.settings.fiscalYear, syncTrigger]);
  
  // Calculate Notifications
  const notifications = useMemo(() => {
    const notes: { id: string, type: 'WARNING' | 'ALERT', message: string, onClick?: () => void }[] = [];
    
    voidedNotifications.forEach(n => {
      notes.push({
        id: n.id,
        type: 'ALERT',
        message: n.message
      });
    });

    // Overdue Invoices
    const now = new Date();
    state.invoices.forEach(inv => {
      if (inv.status === 'UNPAID' || inv.status === 'PARTIAL') {
        const invDate = new Date(inv.invoiceDate);
        const daysOld = Math.floor((now.getTime() - invDate.getTime()) / (1000 * 3600 * 24));
        if (daysOld > 30) {
          notes.push({
            id: `overdue-${inv.invoiceNumber}`,
            type: 'ALERT',
            message: `Invoice ${inv.invoiceNumber} for ${inv.customerName} is ${daysOld} days overdue.`,
            onClick: () => {
              setActiveInvoiceNumber(inv.invoiceNumber);
              setActiveTab('INVOICES');
              setShowNotifications(false);
            }
          });
        }
      }
    });

    // Low Stock Warnings
    state.products.forEach(p => {
      const currentQty = financialEngine.getStockQuantity(p.itemCode, state.stockMovements, state.products);
      if (currentQty <= p.minimumStock) {
        notes.push({
          id: `lowstock-${p.itemCode}`,
          type: 'WARNING',
          message: `Low stock for ${p.itemCode} - ${p.description}. Current: ${currentQty}, Min: ${p.minimumStock}.`,
          onClick: () => {
            setActiveProductSearch(p.itemCode);
            setActiveTab('PRODUCTS');
            setShowNotifications(false);
          }
        });
      }
    });

    return notes;
  }, [state.invoices, state.products, state.stockMovements, voidedNotifications]);

  // QUICK ACTIONS MODAL
  const [quickActionModal, setQuickActionModal] = useState<"INVOICE" | "PURCHASE" | "RECEIPT" | null>(null);

  // Auto clean search sub queries upon tab activation changes selectively
  useEffect(() => {
    if (activeTab !== "PRODUCTS") setActiveProductSearch("");
    if (activeTab !== "PARTIES") setActivePartySearch("");
    if (activeTab !== "INVOICES") setActiveInvoiceNumber("");
  }, [activeTab]);

  // Local storage backup integration
  useEffect(() => {
    import("idb-keyval").then(({ get }) => {
      get("KHAWAJA_ERP_STATE_V2").then((backup) => {
        if (backup) {
          try {
            const parsed = typeof backup === 'string' ? JSON.parse(backup) : backup;
            setState({
              ...INITIAL_STATE,
              ...parsed,
              users: parsed.users || INITIAL_STATE.users,
              configLogs: parsed.configLogs || [],
              auditLogs: parsed.auditLogs || INITIAL_STATE.auditLogs,
              products: parsed.products || INITIAL_STATE.products,
              parties: parsed.parties || INITIAL_STATE.parties,
              invoices: parsed.invoices || INITIAL_STATE.invoices,
              quotations: parsed.quotations || INITIAL_STATE.quotations,
              deliveryNotes: parsed.deliveryNotes || INITIAL_STATE.deliveryNotes,
              receipts: parsed.receipts || INITIAL_STATE.receipts,
              purchases: parsed.purchases || INITIAL_STATE.purchases,
              stockMovements: parsed.stockMovements || INITIAL_STATE.stockMovements,
              journalEntries: parsed.journalEntries || INITIAL_STATE.journalEntries,
              settings: { ...INITIAL_STATE.settings, ...(parsed.settings || {}) }
            });
          } catch (e) {
            console.error("Failed to restore cached ERP state ledger:", e);
          }
        }
        setIsLocalStateLoaded(true);
      }).catch((err) => {
        console.error("IndexedDB load error:", err);
        setIsLocalStateLoaded(true);
      });
    }).catch((err) => {
      console.error("IndexedDB import error:", err);
      setIsLocalStateLoaded(true);
    });
  }, []);

  // Sync theme
  useEffect(() => {
    document.documentElement.style.setProperty('--primary-color', state.settings.primaryColor || '#1e3a8a');
    document.documentElement.style.setProperty('--font-density', state.settings.fontDensity?.toString() || '1.0');
    
    if (state.settings.highContrastMode) {
      document.documentElement.classList.add('high-contrast');
    } else {
      document.documentElement.classList.remove('high-contrast');
    }
  }, [state.settings.primaryColor, state.settings.fontDensity, state.settings.highContrastMode]);

  // AUTOBACKUP SCHEDULER (1 Hour Idle)
  const lastStateChangeRef = useRef<number>(Date.now());
  const backupAttemptedRef = useRef<boolean>(false);

  useEffect(() => {
    lastStateChangeRef.current = Date.now();
    backupAttemptedRef.current = false;
  }, [state]);

  useEffect(() => {
    const backupInterval = setInterval(() => {
      if (backupAttemptedRef.current) return;
      const hoursSinceChange = (Date.now() - lastStateChangeRef.current) / (1000 * 60 * 60);
      if (hoursSinceChange >= 1) {
        // Trigger autobackup download
        const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `KhawajaERP_AutoBackup_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        saveStateToBackup({ ...state, settings: { ...state.settings, lastBackupTime: new Date().toISOString() } });
        
        backupAttemptedRef.current = true;
        notifications.push({
          id: `autobackup-${Date.now()}`,
          type: 'WARNING',
          message: 'Automatic JSON full backup completed successfully after 1 hour of inactivity.',
          onClick: () => setShowNotifications(true)
        });
      }
    }, 60000); // Check every minute
    return () => clearInterval(backupInterval);
  }, [state, notifications]);

  const [cloudSQLStatus, setCloudSQLStatus] = useState<"IDLE" | "SYNCING" | "SUCCESS" | "ERROR">("IDLE");
  const [cloudSQLLastSync, setCloudSQLLastSync] = useState<string>("");

  const forceSyncCloudSQL = async (currentState: ERPDataState = state) => {
    setCloudSQLStatus("SYNCING");
    try {
      const res = await fetch("/api/sync-transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newInvoices: currentState.invoices,
          newPurchases: currentState.purchases,
          newReceipts: currentState.receipts,
          newJournalEntries: currentState.journalEntries
        })
      });
      const data = await res.json();
      if (data.status === "success" || data.status === "ok" || data.status === "success") {
        setCloudSQLStatus("SUCCESS");
        setCloudSQLLastSync(new Date().toLocaleTimeString());
        return true;
      } else {
        setCloudSQLStatus("ERROR");
        return false;
      }
    } catch (err) {
      console.error("Cloud SQL Sync failed:", err);
      setCloudSQLStatus("ERROR");
      return false;
    }
  };

  const saveStateToBackup = (newState: ERPDataState) => {
    try {
      import("idb-keyval").then(({ set }) => {
        set("KHAWAJA_ERP_STATE_V2", JSON.stringify(newState)).then(() => {
          setSyncToast(true);
          setTimeout(() => setSyncToast(false), 2000);
        }).catch((e: any) => {
          if (e.name === "QuotaExceededError" || e.code === 22) {
            alert("Storage Limit Exceeded: The image uploaded in settings or the combined data size is too large. Please go to settings and remove or upload a smaller logo.");
          } else {
            console.error("Local storage save error:", e);
          }
        });
      });
      setState(newState);

      // Trigger Cloud SQL Sync via shared function
      forceSyncCloudSQL(newState);

    } catch (e: any) {
      console.error("Save state error:", e);
      setCloudSQLStatus("ERROR");
    }
  };

  // Fetch latest transactions from Cloud SQL on mount to support direct database persistence
  useEffect(() => {
    if (!isLocalStateLoaded) return;

    const fetchLatestTransactions = async () => {
      try {
        const [invoicesRes, purchasesRes, receiptsRes, journalsRes] = await Promise.all([
          fetch("/api/invoices"),
          fetch("/api/purchases"),
          fetch("/api/receipt-payments"),
          fetch("/api/journal-entries")
        ]);

        if (invoicesRes.ok && purchasesRes.ok && receiptsRes.ok && journalsRes.ok) {
          const [invoicesData, purchasesData, receiptsData, journalsData] = await Promise.all([
            invoicesRes.json(),
            purchasesRes.json(),
            receiptsRes.json(),
            journalsRes.json()
          ]);

          const formattedInvoices = invoicesData.map((inv: any) => ({
            ...inv,
            subtotal: Number(inv.subtotal),
            discount: Number(inv.discount),
            gstAmount: Number(inv.gstAmount),
            freight: Number(inv.freight),
            otherCharges: Number(inv.otherCharges),
            total: Number(inv.total),
            amountPaid: Number(inv.amountPaid)
          }));

          const formattedPurchases = purchasesData.map((p: any) => ({
            ...p,
            subtotal: Number(p.subtotal),
            gstAmount: Number(p.gstAmount),
            total: Number(p.total),
            amountPaid: Number(p.amountPaid)
          }));

          const formattedReceipts = receiptsData.map((r: any) => ({
            ...r,
            amount: Number(r.amount)
          }));

          const formattedJournals = journalsData.map((je: any) => ({
            id: je.id ? String(je.id) : `je-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
            date: je.entryDate,
            referenceNo: je.referenceNo,
            accountName: je.accountName,
            accountType: je.accountType,
            debit: Number(je.debit || 0),
            credit: Number(je.credit || 0),
            description: je.description || ""
          }));

          setState(s => {
            const mergedInvoices = [...s.invoices];
            formattedInvoices.forEach((dbInv: any) => {
              const idx = mergedInvoices.findIndex((i) => i.invoiceNumber === dbInv.invoiceNumber);
              if (idx > -1) {
                mergedInvoices[idx] = dbInv;
              } else {
                mergedInvoices.push(dbInv);
              }
            });

            const mergedPurchases = [...s.purchases];
            formattedPurchases.forEach((dbPur: any) => {
              const idx = mergedPurchases.findIndex((p) => p.purchaseNumber === dbPur.purchaseNumber);
              if (idx > -1) {
                mergedPurchases[idx] = dbPur;
              } else {
                mergedPurchases.push(dbPur);
              }
            });

            const mergedReceipts = [...s.receipts];
            formattedReceipts.forEach((dbRec: any) => {
              const idx = mergedReceipts.findIndex((r) => r.voucherNumber === dbRec.voucherNumber);
              if (idx > -1) {
                mergedReceipts[idx] = dbRec;
              } else {
                mergedReceipts.push(dbRec);
              }
            });

            const dbRefNos = new Set(formattedJournals.map((je: any) => je.referenceNo));
            const mergedJournals = s.journalEntries.filter((je: any) => !dbRefNos.has(je.referenceNo));
            mergedJournals.push(...formattedJournals);

            return {
              ...s,
              invoices: mergedInvoices,
              purchases: mergedPurchases,
              receipts: mergedReceipts,
              journalEntries: mergedJournals
            };
          });

          setCloudSQLStatus("SUCCESS");
          setCloudSQLLastSync(new Date().toLocaleTimeString());
        }
      } catch (err) {
        console.error("Failed to load real-time database transactions:", err);
      }
    };

    fetchLatestTransactions();
  }, [isLocalStateLoaded]);

  // CONFIGURATION LOG RECORDER
  const handleAddConfigLog = (log: Omit<SystemConfigLog, "id">) => {
    const configLog = {
      ...log,
      id: `cfg-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`
    };
    const newState = {
      ...state,
      configLogs: [configLog, ...(state.configLogs || [])]
    };
    saveStateToBackup(newState);
  };

  // AUDIT LOG RECORDER
  const handleAddAuditLog = (action: string, s: string) => {
    const log: AuditLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      timestamp: new Date().toUTCString(),
      user: currentUser.username,
      action: action,
      details: s
    };
    const newState = {
      ...state,
      auditLogs: [log, ...state.auditLogs]
    };
    saveStateToBackup(newState);
  };


  // PARTY ACTIONS
  const handleAddParty = (p: Party) => {
    const newState = {
      ...state,
      parties: [...state.parties, p]
    };
    saveStateToBackup(newState);
  };

  const handleUpdateParty = (p: Party) => {
    // If update, replace party details
    const newState = {
      ...state,
      parties: state.parties.map((x) => (x.code === p.code ? p : x))
    };
    saveStateToBackup(newState);
  };

  // PRODUCT ACTIONS
  const handleAddProduct = (prod: Product) => {
    const newState = {
      ...state,
      products: [...state.products, prod]
    };
    saveStateToBackup(newState);
  };

  const handleUpdateProduct = (prod: Product) => {
    const newState = {
      ...state,
      products: state.products.map((x) => (x.itemCode === prod.itemCode ? prod : x))
    };
    saveStateToBackup(newState);
  };

  const handleSaveStockAdjustment = (adj: { itemCode: string; quantity: number; rate: number; date: string; remarks: string }) => {
    const adjId = `ADJ-${Date.now()}`;
    const value = Math.abs(adj.quantity) * adj.rate;

    const movement: StockMovement = {
      id: `mv-adj-${Date.now()}`,
      itemCode: adj.itemCode,
      date: adj.date,
      type: "ADJUSTMENT",
      quantity: adj.quantity,
      rate: adj.rate,
      totalValue: value,
      referenceNo: adjId,
      remarks: adj.remarks
    };

    let drEntry: JournalEntry;
    let crEntry: JournalEntry;

    if (adj.quantity >= 0) {
      drEntry = {
        id: `ledger-adj-dr-${Date.now()}-1`,
        date: adj.date,
        referenceNo: adjId,
        accountName: "Raw Industrial Packaging Materials Inventory Assets",
        accountType: "PURCHASES",
        debit: value,
        credit: 0,
        description: `Positive stock adjustment for ${adj.itemCode}: ${adj.remarks}`
      };
      crEntry = {
        id: `ledger-adj-cr-${Date.now()}-2`,
        date: adj.date,
        referenceNo: adjId,
        accountName: "Inventory Adjustment Gain/Loss Support",
        accountType: "EXPENSE",
        debit: 0,
        credit: value,
        description: `Credit-contra offset for positive stock gain discrepancy`
      };
    } else {
      drEntry = {
        id: `ledger-adj-dr-${Date.now()}-1`,
        date: adj.date,
        referenceNo: adjId,
        accountName: "Inventory Adjustment Gain/Loss Support",
        accountType: "EXPENSE",
        debit: value,
        credit: 0,
        description: `Negative stock adjustment (loss) for ${adj.itemCode}: ${adj.remarks}`
      };
      crEntry = {
        id: `ledger-adj-cr-${Date.now()}-2`,
        date: adj.date,
        referenceNo: adjId,
        accountName: "Raw Industrial Packaging Materials Inventory Assets",
        accountType: "PURCHASES",
        debit: 0,
        credit: value,
        description: `Credit-contra offset reducing inventory raw resources`
      };
    }

    const newState = {
      ...state,
      stockMovements: [...state.stockMovements, movement],
      journalEntries: [...state.journalEntries, drEntry, crEntry]
    };
    saveStateToBackup(newState);
    handleAddAuditLog("Stock Adjustment", `Manually adjusted item ${adj.itemCode} by ${adj.quantity >= 0 ? "+" : ""}${adj.quantity} with balanced journal entries.`);
  };

  // SAVE INVOICE (With Stock Deduction and Journal Ledger records!)
  const handleSaveInvoice = (inv: Invoice) => {
    // Stricter data validation and recalculation
    const recalculatedSubtotal = inv.items.reduce((sum, item) => sum + (item.quantity * item.rate), 0);
    const recalculatedGstAmount = inv.items.reduce((sum, item) => sum + ((item.quantity * item.rate) * (item.gstRate / 100)), 0);
    const recalculatedTotal = recalculatedSubtotal + recalculatedGstAmount - inv.discount + inv.freight + inv.otherCharges;
    
    // Update invoice with recalculated values
    inv = {
      ...inv,
      subtotal: recalculatedSubtotal,
      gstAmount: recalculatedGstAmount,
      total: recalculatedTotal,
      netPayable: recalculatedTotal - inv.whtAmount // Assuming whtAmount is handled separately
    };
    
    // Check if updating an existing invoice
    const isUpdate = state.invoices.some(i => i.invoiceNumber === inv.invoiceNumber);

    let stockOutflows: StockMovement[] = [];
    let journalLogs: JournalEntry[] = [];

    if (!isUpdate) {
      // 1. Decr stock for each line item (Generate STOCK_OUT)
      stockOutflows = inv.items.map((it) => ({
        id: `mv-out-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        date: inv.invoiceDate,
        itemCode: it.itemCode,
        type: "STOCK_OUT",
        quantity: it.quantity,
        rate: it.rate,
        totalValue: it.quantity * it.rate,
        referenceNo: inv.invoiceNumber,
        remarks: `Sales Tax invoice dispatch voucher ${inv.invoiceNumber} for ${inv.customerName}`
      }));

      // 2. Generate double-entry Bookkeeping entries
      const arDebitLog: JournalEntry = {
        id: `ledger-ar-${Date.now()}-1`,
        date: inv.invoiceDate,
        accountType: "AR",
        accountName: "Trade Customer Receivables (Control)",
        debit: inv.total,
        credit: 0,
        referenceNo: inv.invoiceNumber,
        description: `Sales Invoice booking for ${inv.customerName}`
      };

      const salesRevenueLog: JournalEntry = {
        id: `ledger-sales-${Date.now()}-2`,
        date: inv.invoiceDate,
        accountType: "SALES",
        accountName: "Manufacturing Export Sales Revenue",
        debit: 0,
        credit: inv.subtotal - inv.discount,
        referenceNo: inv.invoiceNumber,
        description: `Sales Revenue (Ex-Tax) for ${inv.customerName}`
      };

      const gstLiabilityLog: JournalEntry = {
        id: `ledger-gst-${Date.now()}-3`,
        date: inv.invoiceDate,
        accountType: "GST_PAYABLE",
        accountName: "FBR Sales Tax GST Output Payable (18%)",
        debit: 0,
        credit: inv.gstAmount,
        referenceNo: inv.invoiceNumber,
        description: `General Output Tax Collected on invoice ${inv.invoiceNumber}`
      };
      
      journalLogs = [arDebitLog, salesRevenueLog, gstLiabilityLog];
    }

    const newState: ERPDataState = {
      ...state,
      invoices: isUpdate 
        ? state.invoices.map(i => i.invoiceNumber === inv.invoiceNumber ? inv : i)
        : [...state.invoices, inv],
      stockMovements: [...state.stockMovements, ...stockOutflows],
      journalEntries: [...state.journalEntries, ...journalLogs]
    };
    saveStateToBackup(newState);
  };

  const handleUpdateBulkInvoices = (updatedInvoices: Invoice[]) => {
    let newInvoices = [...state.invoices];
    updatedInvoices.forEach(upd => {
      newInvoices = newInvoices.map(ex => ex.invoiceNumber === upd.invoiceNumber ? upd : ex);
    });
    saveStateToBackup({ ...state, invoices: newInvoices });
  };

  const handleSaveRecurringInvoice = (inv: RecurringInvoice) => {
    saveStateToBackup({
      ...state,
      recurringInvoices: [...state.recurringInvoices, inv]
    });
    handleAddAuditLog("Recurring Rule Created", `New recurring invoice setup for customer ${inv.customerCode}`);
  };

  const handleDeleteRecurringInvoice = (id: string) => {
    saveStateToBackup({
      ...state,
      recurringInvoices: state.recurringInvoices.filter(ri => ri.id !== id)
    });
    handleAddAuditLog("Recurring Rule Deleted", `Deleted recurring invoice rule with id: ${id}`);
  };

  const handleVoidInvoice = (inv: Invoice) => {
    const reversingEntries: JournalEntry[] = [
      {                
        id: `ledger-rev-sales-${Date.now()}-1`,                
        date: new Date().toISOString().split("T")[0],                
        accountType: "SALES",                
        accountName: "Manufacturing Export Sales Revenue",                
        debit: inv.subtotal - inv.discount,                
        credit: 0,                
        referenceNo: `VOID-${inv.invoiceNumber}`,                
        description: `Reversing Sales Revenue for VOID invoice ${inv.invoiceNumber}`                
      },                
      {                
        id: `ledger-rev-gst-${Date.now()}-2`,                
        date: new Date().toISOString().split("T")[0],                
        accountType: "GST_PAYABLE",                
        accountName: "FBR Sales Tax GST Output Payable (18%)",                
        debit: inv.gstAmount,                
        credit: 0,                
        referenceNo: `VOID-${inv.invoiceNumber}`,                
        description: `Reversing GST Payable for VOID invoice ${inv.invoiceNumber}`                
      },                
      {                
        id: `ledger-rev-ar-${Date.now()}-3`,                
        date: new Date().toISOString().split("T")[0],                
        accountType: "AR",                
        accountName: "Trade Customer Receivables (Control)",                
        debit: 0,                
        credit: inv.total,                
        referenceNo: `VOID-${inv.invoiceNumber}`,                
        description: `Reversing AR for VOID invoice ${inv.invoiceNumber}`                
      }
    ];

    const newState = {
      ...state,
      invoices: state.invoices.map(i => i.invoiceNumber === inv.invoiceNumber ? {...i, status: 'VOID' as const} : i),
      journalEntries: [...state.journalEntries, ...reversingEntries]
    };
    saveStateToBackup(newState);
    handleAddAuditLog("Invoice Voided", `Voided invoice ${inv.invoiceNumber} and generated reversing journal entries.`);
    setVoidedNotifications(prev => [...prev, { id: `void-${inv.invoiceNumber}-${Date.now()}`, message: `Invoice ${inv.invoiceNumber} was voided by ${currentUser.username}.` }]);
  };

  // DIRECT REFRESH RESET SYSTEM
  const handleClearERPDatabase = () => {
    if (confirm("WARNING: Are you sure you want to completely clear the transaction workspace? This resets with default pre-populated data.")) {
      import("idb-keyval").then(({ del }) => {
        del("KHAWAJA_ERP_STATE_V2");
      });
      setState(INITIAL_STATE);
      handleAddAuditLog("Hard Reset Database", "Re-initialized ERP database structure to core default variables");
      alert("Database successfully reset!");
      setActiveTab("DASHBOARD");
    }
  };

  // SAVE QUOTATION PROPOSAL
  const handleSaveQuotation = (q: Quotation) => {
    const isUpdate = state.quotations.some(x => x.quotationNumber === q.quotationNumber);
    const newState = {
      ...state,
      quotations: isUpdate 
        ? state.quotations.map(x => x.quotationNumber === q.quotationNumber ? q : x)
        : [...state.quotations, q]
    };
    saveStateToBackup(newState);
  };

  // CONVERT QUOTATION TO DYNAMIC SALES INVOICE (1-Click)
  const handleConvertQuoteToInvoice = (quoteNo: string, inv: Invoice) => {
    // 1. Mark Quote status
    const updatedQuotes = state.quotations.map(q => 
      q.quotationNumber === quoteNo 
        ? { ...q, status: "CONVERTED" as const, convertedInvoiceNumber: inv.invoiceNumber }
        : q
    );

    // 2. Call Save Invoice routine logic (decrement stock and log journal booking)
    // 1. Outflow stock
    const stockOutflows: StockMovement[] = inv.items.map((it) => ({
      id: `mv-out-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      date: inv.invoiceDate,
      itemCode: it.itemCode,
      type: "STOCK_OUT",
      quantity: it.quantity,
      rate: it.rate,
      totalValue: it.quantity * it.rate,
      referenceNo: inv.invoiceNumber,
      remarks: `Sales Tax invoice dispatch converted from Quotation ${quoteNo}`
    }));

    // 2. Journals accounts DR/CR
    const arDebitLog: JournalEntry = {
      id: `ledger-ar-${Date.now()}-1`,
      date: inv.invoiceDate,
      accountType: "AR",
      accountName: "Trade Customer Receivables (Control)",
      debit: inv.total,
      credit: 0,
      referenceNo: inv.invoiceNumber,
      description: `Invoice conversion from Quotation ${quoteNo} for ${inv.customerName}`
    };

    const salesRevenueLog: JournalEntry = {
      id: `ledger-sales-${Date.now()}-2`,
      date: inv.invoiceDate,
      accountType: "SALES",
      accountName: "Manufacturing Export Sales Revenue",
      debit: 0,
      credit: inv.subtotal - inv.discount,
      referenceNo: inv.invoiceNumber,
      description: `Sales Revenue from Quote conversion ${quoteNo}`
    };

    const gstLiabilityLog: JournalEntry = {
      id: `ledger-gst-${Date.now()}-3`,
      date: inv.invoiceDate,
      accountType: "GST_PAYABLE",
      accountName: "FBR Sales Tax GST Output Payable (18%)",
      debit: 0,
      credit: inv.gstAmount,
      referenceNo: inv.invoiceNumber,
      description: `Output Tax Collected on Converted Invoice ${inv.invoiceNumber}`
    };

    const newState: ERPDataState = {
      ...state,
      quotations: updatedQuotes,
      invoices: [...state.invoices, inv],
      stockMovements: [...state.stockMovements, ...stockOutflows],
      journalEntries: [...state.journalEntries, arDebitLog, salesRevenueLog, gstLiabilityLog]
    };
    saveStateToBackup(newState);
  };

  // SAVE DELIVERY CHALLAN
  const handleSaveDeliveryNote = (dn: DeliveryNote) => {
    const newState = {
      ...state,
      deliveryNotes: [...state.deliveryNotes, dn]
    };
    saveStateToBackup(newState);
  };

  // PROCESS RECEIPT OR PAYMENT VOUCHER
  const handleSaveReceipt = (r: ReceiptPayment) => {
    // 1. Keep track of affected Invoices allocations to update outstanding paid balances
    let updatedInvoices = [...state.invoices];
    let arJournalReceiptRecords: JournalEntry[] = [];

    if (r.type === "RECEIPT") {
      // It limits outstanding invoices
      r.allocations.forEach((alloc) => {
        updatedInvoices = updatedInvoices.map((inv) => {
          if (inv.invoiceNumber === alloc.invoiceNumber) {
            const nextPaid = inv.amountPaid + alloc.allocatedAmount;
            const fullyPaid = nextPaid >= inv.total;

            let whtStat = inv.whtStatus;
            if (r.storedWhtAdjustment && r.storedWhtAdjustment.invoiceNo === inv.invoiceNumber) {
              whtStat = "DEDUCTED"; // Scenario B (Deducted with certificate details recorded inside voucher receipts!)
            }

            return {
              ...inv,
              amountPaid: nextPaid,
              status: fullyPaid ? "PAID" as const : "PARTIAL" as const,
              whtStatus: whtStat
            };
          }
          return inv;
        });
      });

      // DR Cash or Bank Book
      const drCashBankVoucher: JournalEntry = {
        id: `ledger-cashbank-${Date.now()}-1`,
        date: r.voucherDate,
        accountType: r.paymentMode,
        accountName: r.paymentMode === "CASH" ? "Cash Hand Vault assets" : "Meezan Bank deposits assets",
        debit: r.amount, // Net Cash received physical
        credit: 0,
        referenceNo: r.voucherNumber,
        description: `Cash Received from ${r.partyName} on voucher ${r.voucherNumber}`
      };
      arJournalReceiptRecords.push(drCashBankVoucher);

      // If Scenario B is mapped, record DR withholding tax certificate assets
      if (r.storedWhtAdjustment) {
        const drWhtAssetLog: JournalEntry = {
          id: `ledger-whtasset-${Date.now()}-wht`,
          date: r.voucherDate,
          accountType: "WHT_RECEIVABLE",
          accountName: "Withholding Tax Prepaid ( Scenario B Certificates)",
          debit: r.storedWhtAdjustment.deductedAmount,
          credit: 0,
          referenceNo: r.storedWhtAdjustment.certNo,
          description: `WHT Deduction Cert ${r.storedWhtAdjustment.certNo} allocated for Invoice ${r.storedWhtAdjustment.invoiceNo}`
        };
        arJournalReceiptRecords.push(drWhtAssetLog);
      }

      // CR Customer AR receivables
      const crCustomerLogVal = r.allocations.reduce((s, a) => s + a.allocatedAmount, 0);
      const crCustomerAR: JournalEntry = {
        id: `ledger-crar-${Date.now()}-ar`,
        date: r.voucherDate,
        accountType: "AR",
        accountName: "Trade Customer Receivables (Control)",
        debit: 0,
        credit: crCustomerLogVal,
        referenceNo: r.voucherNumber,
        description: `Outstanding settle adjustment for ${r.partyName}`
      };
      arJournalReceiptRecords.push(crCustomerAR);

    } else {
      // It's a payment to supplier (Procurement PB settling)
      let updatedPurchases = [...state.purchases];
      r.allocations.forEach((alloc) => {
        updatedPurchases = updatedPurchases.map((pb) => {
          if (pb.purchaseNumber === alloc.invoiceNumber) {
            const nextPaid = pb.amountPaid + alloc.allocatedAmount;
            const fullyPaid = nextPaid >= pb.total;
            return {
              ...pb,
              amountPaid: nextPaid,
              status: fullyPaid ? "PAID" as const : "PARTIAL" as const
            };
          }
          return pb;
        });
      });

      // DR Vendor AP payables, CR Bank/Cash
      const drSupplierAP: JournalEntry = {
        id: `ledger-drap-${Date.now()}-ap`,
        date: r.voucherDate,
        accountType: "AP",
        accountName: "Trade Supplier Payables (Control)",
        debit: r.amount,
        credit: 0,
        referenceNo: r.voucherNumber,
        description: `Procurement Bill settled on voucher payment ${r.voucherNumber}`
      };
      const crBankCash: JournalEntry = {
        id: `ledger-crbc-${Date.now()}-bc`,
        date: r.voucherDate,
        accountType: r.paymentMode,
        accountName: r.paymentMode === "CASH" ? "Cash Hand Vault assets" : "Meezan Bank deposits assets",
        debit: 0,
        credit: r.amount,
        referenceNo: r.voucherNumber,
        description: `Cash Paid to Supplier ${r.partyName}`
      };

      arJournalReceiptRecords.push(drSupplierAP, crBankCash);
      
      const nextFinalState: ERPDataState = {
        ...state,
        receipts: [...state.receipts, r],
        purchases: updatedPurchases,
        journalEntries: [...state.journalEntries, ...arJournalReceiptRecords]
      };
      saveStateToBackup(nextFinalState);
      return;
    }

    const nextFinalState: ERPDataState = {
      ...state,
      receipts: [...state.receipts, r],
      invoices: updatedInvoices,
      journalEntries: [...state.journalEntries, ...arJournalReceiptRecords]
    };
    saveStateToBackup(nextFinalState);
  };

  // CLEAR WHT SCENARIO A (Allocate certificates to pending tax outstanding later!)
  const handleClearWhtScenarioA = (invoiceNo: string, certNo: string, certDate: string) => {
    const updatedInvoices = state.invoices.map((inv) => {
      if (inv.invoiceNumber === invoiceNo) {
        return {
          ...inv,
          whtStatus: "CLEARED" as const // marked cleared Scenario A
        };
      }
      return inv;
    });

    // Journal Entry Booking matching Scenario A clearance
    const targetInv = state.invoices.find(i => i.invoiceNumber === invoiceNo);
    const whtValAmount = targetInv ? targetInv.whtAmount : 0;

    const drPrepaidWht: JournalEntry = {
      id: `ledger-clearwht-dr-${Date.now()}`,
      date: certDate,
      accountType: "WHT_RECEIVABLE",
      accountName: "Withholding Tax Prepaid (Settle Scenario A)",
      debit: whtValAmount,
      credit: 0,
      referenceNo: certNo,
      description: `Clearing WHT Certificate allocation Code: ${certNo} for Invoice ${invoiceNo}`
    };

    const newState: ERPDataState = {
      ...state,
      invoices: updatedInvoices,
      journalEntries: [...state.journalEntries, drPrepaidWht]
    };
    saveStateToBackup(newState);
  };

  // VENDOR PURCHASES
  const handleSavePurchase = (pb: Purchase) => {
    // 1. Increment warehouse quantities (Generate STOCK_IN)
    const stockInflows: StockMovement[] = pb.items.map((it) => ({
      id: `mv-in-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      date: pb.purchaseDate,
      itemCode: it.itemCode,
      type: "STOCK_IN",
      quantity: it.quantity,
      rate: it.rate,
      totalValue: it.quantity * it.rate,
      referenceNo: pb.purchaseNumber,
      remarks: `Purchase GRN goods voucher ${pb.purchaseNumber} from Seller ${pb.supplierName}`
    }));

    // 2. Journal bookings DR Raw materials, DR Input GST asset, CR Accounts Payable
    const drRawInventoryVal: JournalEntry = {
      id: `ledger-grn-inv-${Date.now()}-1`,
      date: pb.purchaseDate,
      accountType: "PURCHASES",
      accountName: "Raw Industrial Packaging Materials Inventory Assets",
      debit: pb.subtotal,
      credit: 0,
      referenceNo: pb.purchaseNumber,
      description: `Raw Goods received on GRN ${pb.purchaseNumber}`
    };

    const drInputGst: JournalEntry = {
      id: `ledger-grn-inputgst-${Date.now()}-2`,
      date: pb.purchaseDate,
      accountType: "WHT_RECEIVABLE", // Or other ledger class
      accountName: "Prepaid Input GST (Purchases)",
      debit: pb.gstAmount,
      credit: 0,
      referenceNo: pb.purchaseNumber,
      description: `Value Added Tax paid on raw purchases GRN ${pb.purchaseNumber}`
    };

    const crSupplierAP: JournalEntry = {
      id: `ledger-grn-ap-${Date.now()}-3`,
      date: pb.purchaseDate,
      accountType: "AP",
      accountName: "Trade Supplier Payables (Control)",
      debit: 0,
      credit: pb.total,
      referenceNo: pb.purchaseNumber,
      description: `Procurement Accounts Payable booking`
    };

    const newState: ERPDataState = {
      ...state,
      purchases: [...state.purchases, pb],
      stockMovements: [...state.stockMovements, ...stockInflows],
      journalEntries: [...state.journalEntries, drRawInventoryVal, drInputGst, crSupplierAP]
    };
    saveStateToBackup(newState);
  };



  if (!isLoggedIn) {
    return (
      <LoginForm 
        users={usersArray}
        onLoginSuccess={(userId) => {
          setCurrentUserId(userId);
          setIsLoggedIn(true);
          const loggedUser = usersArray.find(u => u.id === userId);
          if (loggedUser && loggedUser.role !== "ADMIN") {
            setAdminUnlocked(false);
          }
        }}
      />
    );
  }

  return (
    <div id="erp-full-wrapper" className="h-screen print:h-auto overflow-hidden print:overflow-visible bg-slate-50 flex flex-col text-slate-900 font-sans">
      
      {/* PROFESSIONAL EXECUTIVE HEADER BANNER ROW */}
      <header className="bg-white text-slate-800 h-16 shrink-0 px-6 flex flex-row justify-between items-center border-b border-slate-200 print:hidden select-none">
        <div className="flex items-center gap-5 shrink-0">
          <CompanyLogo className="h-10" showText={true} logoDataUrl={state.settings.logoDataUrl} />
          <div className="hidden md:block h-6 w-[1px] bg-slate-200"></div>
          <span className="text-[11px] text-slate-500 font-medium tracking-tight uppercase hidden md:inline-block">
            Industrial Packaging — Faisalabad, Pakistan
          </span>
        </div>

        {/* REVOLUTIONARY SIMULTANEOUS GLOBAL SEARCH BAR */}
        <div className="flex-1 max-w-lg mx-8 relative select-text z-50 shrink-0">

          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3">
              <Search className="w-4 h-4 text-slate-400" />
            </span>
            <input
              type="text"
              id="global-universal-search-input"
              value={globalSearchQuery}
              onChange={(e) => setGlobalSearchQuery(e.target.value)}
              placeholder="Search Invoices, Customers, Products..."
              className="w-full pl-9 pr-4 py-1.5 bg-slate-50 hover:bg-slate-100/70 focus:bg-white text-xs text-slate-800 font-sans border border-slate-200 focus:border-blue-600 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-600 transition"
            />
            {globalSearchQuery && (
              <button
                type="button"
                onClick={() => setGlobalSearchQuery("")}
                className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-650 text-[11px] font-sans font-bold"
              >
                Clear
              </button>
            )}
          </div>

          {globalSearchQuery && (() => {
            const q = globalSearchQuery.toLowerCase().trim();

            const matchedInvoices = state.invoices.filter((inv) => 
              inv.invoiceNumber.toLowerCase().includes(q) ||
              inv.customerName.toLowerCase().includes(q) ||
              inv.total.toString().includes(q) ||
              (inv.remarks && inv.remarks.toLowerCase().includes(q))
            ).slice(0, 5);

            const matchedParties = state.parties.filter((party) => 
              (party.type === "CUSTOMER" || party.type === "BOTH") && (
                party.name.toLowerCase().includes(q) ||
                party.code.toLowerCase().includes(q) ||
                (party.ntn && party.ntn.toLowerCase().includes(q)) ||
                (party.strn && party.strn.toLowerCase().includes(q))
              )
            ).slice(0, 5);

            const matchedProducts = state.products.filter((prod) => 
              prod.description.toLowerCase().includes(q) ||
              prod.itemCode.toLowerCase().includes(q) ||
              prod.category.toLowerCase().includes(q)
            ).slice(0, 5);

            const totalCount = matchedInvoices.length + matchedParties.length + matchedProducts.length;

            return (
              <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden max-h-96 overflow-y-auto text-xs text-slate-700">
                <div className="p-2 bg-slate-50 border-b border-slate-150 font-bold block text-[10px] uppercase tracking-wider text-slate-400 font-mono flex justify-between select-none">
                  <span>Simultaneous Search Results</span>
                  <span>{totalCount} matches</span>
                </div>

                {totalCount === 0 ? (
                  <div className="p-4 text-center text-slate-450 italic font-medium select-none">No matches found across databases</div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {/* CUSTOMERS MATCHES */}
                    {matchedParties.length > 0 && (
                      <div className="p-2">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-blue-800 font-mono mb-1 select-none">Customers / Parties</span>
                        <div className="space-y-1">
                          {matchedParties.map(p => (
                            <button
                              key={p.code}
                              type="button"
                              onClick={() => {
                                setActivePartySearch(p.name);
                                setActiveTab("PARTIES");
                                setGlobalSearchQuery("");
                              }}
                              className="w-full text-left p-1.5 hover:bg-slate-50 rounded flex justify-between items-center transition cursor-pointer"
                            >
                              <div className="pr-2">
                                <span className="font-semibold text-slate-800">[{p.code}] {p.name}</span>
                                <span className="block text-[10px] text-slate-400">NTN: {p.ntn || "Unregistered"} | STRN: {p.strn || "N/A"}</span>
                              </div>
                              <span className="text-[10px] shrink-0 font-medium bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-mono select-none">Jump</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* INVOICES MATCHES */}
                    {matchedInvoices.length > 0 && (
                      <div className="p-2">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-800 font-mono mb-1 select-none">STRN Invoices</span>
                        <div className="space-y-1">
                          {matchedInvoices.map(inv => (
                            <button
                              key={inv.invoiceNumber}
                              type="button"
                              onClick={() => {
                                setActiveInvoiceNumber(inv.invoiceNumber);
                                setActiveTab("INVOICES");
                                setGlobalSearchQuery("");
                              }}
                              className="w-full text-left p-1.5 hover:bg-slate-50 rounded flex justify-between items-center transition cursor-pointer"
                            >
                              <div className="pr-2">
                                <span className="font-semibold text-slate-800">{inv.invoiceNumber} — {inv.customerName}</span>
                                <span className="block text-[10px] text-slate-400">Date: {inv.invoiceDate} | Amount: PKR {inv.total.toLocaleString()}</span>
                              </div>
                              <span className="text-[10px] shrink-0 font-medium bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded font-mono select-none">View A4</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* PRODUCTS MATCHES */}
                    {matchedProducts.length > 0 && (
                      <div className="p-2">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-800 font-mono mb-1 select-none">Catalog Products</span>
                        <div className="space-y-1">
                          {matchedProducts.map(prod => (
                            <button
                              key={prod.itemCode}
                              type="button"
                              onClick={() => {
                                setActiveProductSearch(prod.itemCode);
                                setActiveTab("PRODUCTS");
                                setGlobalSearchQuery("");
                              }}
                              className="w-full text-left p-1.5 hover:bg-slate-50 rounded flex justify-between items-center transition cursor-pointer"
                            >
                              <div className="pr-2">
                                <span className="font-semibold text-slate-800">[{prod.itemCode}] {prod.description}</span>
                                <span className="block text-[10px] text-slate-400">Category: {prod.category} | Sale: PKR {prod.saleRate}</span>
                              </div>
                              <span className="text-[10px] shrink-0 font-medium bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded font-mono select-none">Stock</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        <div className="flex items-center gap-4 text-xs font-mono font-medium shrink-0">
          
          {/* NOTIFICATION CENTER */}
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="p-2 rounded-full hover:bg-slate-100 transition relative text-slate-500 hover:text-slate-700 cursor-pointer"
            >
              <Bell className="w-5 h-5" />
              {notifications.length > 0 && (
                <span className="absolute top-1 right-1.5 w-2 h-2 bg-rose-500 rounded-full border border-white"></span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 shadow-xl rounded-md z-50 overflow-hidden font-sans">
                <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 flex justify-between items-center">
                  <span className="font-semibold text-slate-700">Notifications ({notifications.length})</span>
                  <button onClick={() => setShowNotifications(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="max-h-96 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-slate-500 text-sm">
                      <Bell className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                      All caught up! No active warnings.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {notifications.map(n => (
                        <div 
                          key={n.id} 
                          className="px-4 py-3 hover:bg-slate-50 transition cursor-pointer flex gap-3"
                          onClick={n.onClick}
                        >
                          <div className={`mt-0.5 shrink-0 ${n.type === 'ALERT' ? 'text-rose-500' : 'text-amber-500'}`}>
                            {n.type === 'ALERT' ? <AlertCircle className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                          </div>
                          <div>
                            <p className="text-sm text-slate-800 leading-snug">{n.message}</p>
                            <span className="text-[10px] uppercase font-bold mt-1 block text-slate-400">{n.type}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* SECURED ACTIVE USER PROFILE & LOGOUT ACCESS */}
          <div className="flex items-center gap-3 pr-4 border-r border-slate-200 select-none">
            <div className="flex flex-col text-right font-sans">
              <span className="text-[9px] uppercase text-slate-400 font-bold leading-none mb-1">Session Filer</span>
              <span className="text-xs font-bold text-blue-800">
                {currentUser.username} <span className="text-[10px] uppercase text-slate-500 font-mono font-medium bg-slate-100 px-1.5 py-0.5 rounded ml-1">{currentUser.role}</span>
              </span>
            </div>
            
            <button
              onClick={() => {
                setIsLoggedIn(false);
                setAdminUnlocked(false);
              }}
              title="Revoke session tokens and log out"
              className="p-1.5 hover:bg-rose-50/50 rounded-lg text-slate-500 hover:text-rose-600 border border-transparent hover:border-rose-100/30 transition-all cursor-pointer font-sans text-xs flex items-center gap-1 font-bold"
              id="header-logout-btn"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
          <div className="flex flex-col text-right">
            <span className="text-[10px] uppercase text-slate-400 font-bold leading-none mb-1">Fiscal FY: {state.settings.fiscalYear}</span>
            <div className="text-[11px] font-semibold flex flex-col items-end gap-0.5 leading-none">
              <span className="text-emerald-600 inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse inline-block"></span>
                System Online
              </span>
              <span className="text-[9px] uppercase font-mono font-medium mt-1">
                {cloudSQLStatus === 'SYNCING' && (
                  <span className="text-amber-500 animate-pulse">⚡ Syncing SQL...</span>
                )}
                {cloudSQLStatus === 'SUCCESS' && (
                  <span className="text-slate-400" title={`Last synced to Postgres at ${cloudSQLLastSync || 'now'}`}>● SQL Saved {cloudSQLLastSync && `(${cloudSQLLastSync})`}</span>
                )}
                {cloudSQLStatus === 'ERROR' && (
                  <button 
                    type="button" 
                    onClick={() => forceSyncCloudSQL()} 
                    className="text-red-500 hover:text-red-600 hover:underline cursor-pointer font-bold flex items-center gap-0.5"
                    title="Database sync failed. Click here to force save/upload state to Postgres database"
                  >
                    ⚠ Sync Fail (Click Retry)
                  </button>
                )}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* CORE WORKSPACE SPLITTER LAYOUT */}
      <div className="flex-1 flex overflow-hidden print:overflow-visible text-left">
        
        {/* SIDE BAR NAVIGATION DRAWER */}
        <aside className="w-64 shrink-0 bg-slate-900 text-slate-300 flex flex-col border-r border-slate-800 select-none print:hidden overflow-y-auto">
          <nav className="p-4 space-y-1 font-medium text-xs flex-1">

            <span className="text-[10px] text-slate-500 font-mono font-bold block pb-1 tracking-wider uppercase">Overview</span>
            <button
              id="sidebar-dashboard"
              onClick={() => setActiveTab("DASHBOARD")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded transition-all text-left ${activeTab === 'DASHBOARD' ? 'bg-blue-600/20 text-white border-l-4 border-blue-500' : 'hover:bg-slate-800 text-slate-300 border-l-4 border-transparent'}`}
            >
              <BarChart3 className="w-4 h-4 text-blue-400" /> Executive Dashboard
            </button>
            <button
              onClick={() => setActiveTab("REPORTS")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded transition-all text-left ${activeTab === 'REPORTS' ? 'bg-blue-600/20 text-white border-l-4 border-blue-500' : 'hover:bg-slate-800 text-slate-300 border-l-4 border-transparent'}`}
            >
              <TrendingUp className="w-4 h-4 text-rose-400" /> Audited Reports &amp; Registers
            </button>
            <button
              id="sidebar-tax-calculator"
              onClick={() => setActiveTab("TAX_CALCULATOR")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded transition-all text-left ${activeTab === "TAX_CALCULATOR" ? "bg-blue-600/20 text-white border-l-4 border-blue-500" : "hover:bg-slate-800 text-slate-300 border-l-4 border-transparent"}`}
            >
              <Calculator className="w-4 h-4 text-indigo-400" /> Standalone Tax Calculator
            </button>

            <span className="text-[10px] text-slate-500 font-mono font-bold block pt-4 pb-1 tracking-wider uppercase">Master Catalogs</span>
            <button
              id="sidebar-parties"
              onClick={() => setActiveTab("PARTIES")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded transition-all text-left ${activeTab === 'PARTIES' ? 'bg-blue-600/20 text-white border-l-4 border-blue-500' : 'hover:bg-slate-800 text-slate-300 border-l-4 border-transparent'}`}
            >
              <Users className="w-4 h-4 text-slate-400" /> Party Directory (Client/Vendor)
            </button>
            {['ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER', 'ACCOUNTANT'].includes(currentUser.role) && (
              <button
                id="sidebar-products"
                onClick={() => setActiveTab("PRODUCTS")}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded transition-all text-left ${activeTab === 'PRODUCTS' ? 'bg-blue-600/20 text-white border-l-4 border-blue-500' : 'hover:bg-slate-800 text-slate-300'}`}
              >
                <FolderTree className="w-4 h-4 text-slate-400" /> Product &amp; Finished goods Catalog
              </button>
            )}

            <span className="text-[10px] text-slate-500 font-mono font-bold block pt-4 pb-1 tracking-wider uppercase">Sales tax documents</span>
            <button
              id="sidebar-invoices"
              onClick={() => setActiveTab("INVOICES")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded transition-all text-left ${activeTab === 'INVOICES' ? 'bg-blue-600/20 text-white border-l-4 border-blue-500' : 'hover:bg-slate-800 text-slate-300 border-l-4 border-transparent'}`}
            >
              <FileCheck className="w-4 h-4 text-emerald-400" /> Sales Tax Invoicing
            </button>
            <button
              id="sidebar-quotations"
              onClick={() => setActiveTab("QUOTATIONS")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded transition-all text-left ${activeTab === 'QUOTATIONS' ? 'bg-blue-600/20 text-white border-l-4 border-blue-500' : 'hover:bg-slate-800 text-slate-300 border-l-4 border-transparent'}`}
            >
              <FileText className="w-4 h-4 text-amber-400" /> Quotations proposals
            </button>
            <button
              id="sidebar-deliveries"
              onClick={() => setActiveTab("DELIVERIES")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded transition-all text-left ${activeTab === 'DELIVERIES' ? 'bg-blue-600/20 text-white border-l-4 border-blue-500' : 'hover:bg-slate-800 text-slate-300 border-l-4 border-transparent'}`}
            >
              <Truck className="w-4 h-4 text-sky-400" /> Delivery Gate passes
            </button>

            <span className="text-[10px] text-slate-500 font-mono font-bold block pt-4 pb-1 tracking-wider uppercase">Tally Ledger</span>
            {['ADMIN', 'MANAGER', 'ACCOUNTANT'].includes(currentUser.role) && (
              <button
                id="sidebar-receipts"
                onClick={() => setActiveTab("RECEIPTS")}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded transition-all text-left ${activeTab === 'RECEIPTS' ? 'bg-blue-600/20 text-white border-l-4 border-blue-500' : 'hover:bg-slate-800 text-slate-300'}`}
              >
                <CreditCard className="w-4 h-4 text-teal-400" /> Cheques Receipts &amp; Payments
              </button>
            )}
            {['ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER', 'ACCOUNTANT'].includes(currentUser.role) && (
              <button
                id="sidebar-purchases"
                onClick={() => setActiveTab("PURCHASES")}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded transition-all text-left ${activeTab === 'PURCHASES' ? 'bg-blue-600/20 text-white border-l-4 border-blue-500' : 'hover:bg-slate-800 text-slate-300'}`}
              >
                <ShoppingBag className="w-4 h-4 text-indigo-400" /> Supplier procurement bills
              </button>
            )}

            {currentUser.role === 'ADMIN' && (
              <>
                <span className="text-[10px] text-slate-500 font-mono font-bold block pt-4 pb-1 tracking-wider uppercase">Operations</span>
                <button
                  onClick={() => setActiveTab("SETTINGS")}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded transition-all text-left ${activeTab === 'SETTINGS' ? 'bg-blue-600/20 text-white border-l-4 border-blue-500' : 'hover:bg-slate-800 text-slate-300'}`}
                >
                  <Settings className="w-4 h-4 text-purple-400" /> System Settings Workspace
                </button>
                <button
                  onClick={() => setActiveTab("AUDIT")}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded transition-all text-left ${activeTab === 'AUDIT' ? 'bg-blue-600/20 text-white border-l-4 border-blue-500' : 'hover:bg-slate-800 text-slate-300'}`}
                >
                  <Database className="w-4 h-4 text-pink-400" /> Audit trail security logs
                </button>
                <button
                  onClick={() => setActiveTab("BACKUP_RESTORE")}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded transition-all text-left ${activeTab === 'BACKUP_RESTORE' ? 'bg-blue-600/20 text-white border-l-4 border-blue-500' : 'hover:bg-slate-800 text-slate-300'}`}
                >
                  <Database className="w-4 h-4 text-emerald-400" /> Offline Backup &amp; Restore
                </button>
              </>
            )}
          </nav>

          {/* SIDE DISK CLEANER ACCORDION */}
          <div className="p-4 border-t border-slate-800 bg-slate-950 text-[11px] leading-relaxed select-none space-y-3">
            <div>
              <p className="opacity-50 uppercase font-bold text-[10px] mb-1 tracking-wider text-slate-400">Company License</p>
              <p className="text-slate-300 font-mono">STRN: 32-7787-616-54-01</p>
              <p className="text-slate-300 font-mono">NTN: 3019000-2</p>
            </div>
            <div className="border-t border-slate-800/80 pt-2.5">
              <button
                onClick={handleClearERPDatabase}
                className="w-full text-center p-1.5 bg-red-950/40 hover:bg-red-900 border border-red-900/40 text-red-200 rounded text-[10px] font-bold transition cursor-pointer"
              >
                Purge Cache &amp; Reset
              </button>
            </div>
          </div>
        </aside>

        {/* WORKSPACE CENTRAL MAIN PANEL */}
        <main className="flex-1 p-6 md:p-8 overflow-y-auto print:overflow-visible print:h-auto print:p-0 bg-slate-50 relative space-y-6">
          
          {adminUnlocked && ["SETTINGS", "BACKUP_RESTORE"].includes(activeTab) && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3.5 flex justify-between items-center text-xs text-blue-800 shadow-sm transition-all">
              <span className="flex items-center gap-2 font-bold font-sans">
                <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse inline-block"></span>
                Secure Administrator Session Verification Active (Logged-in User: {currentUser.username})
              </span>
              <button
                onClick={() => setAdminUnlocked(false)}
                className="px-3 py-1 bg-white hover:bg-rose-50 border border-slate-300 hover:border-rose-200 text-slate-700 hover:text-rose-600 rounded font-bold cursor-pointer font-sans transition-all flex items-center gap-1 shadow-2xs"
                id="btn-lock-admin-session"
              >
                🔒 Clear authentication &amp; lock tab
              </button>
            </div>
          )}

          {/* TAB ROUTER INJECTION WORKSPACE */}
          {activeTab === "DASHBOARD" && (
            <Dashboard 
              state={filteredState} 
              onNavigate={setActiveTab} 
              onOpenQuickAction={setQuickActionModal} 
              syncStatus={syncStatus} 
              onSyncRequest={handleSyncRequest} 
            />
          )}

          {activeTab === "TAX_CALCULATOR" && (
            <TaxCalculator />
          )}

          {activeTab === "PARTIES" && (
            <PartyMaster 
              state={state} 
              onAddParty={handleAddParty} 
              onUpdateParty={handleUpdateParty}
              onAddAuditLog={handleAddAuditLog}
              initialSearch={activePartySearch}
            />
          )}

          {activeTab === "PRODUCTS" && (
            <ProductMaster 
              state={filteredState}
              onAddProduct={handleAddProduct}
              onUpdateProduct={handleUpdateProduct}
              onAddAuditLog={handleAddAuditLog}
              onSaveStockAdjustment={handleSaveStockAdjustment}
              initialSearch={activeProductSearch}
            />
          )}

          {activeTab === "INVOICES" && (
            <InvoiceModule 
              state={filteredState}
              onSaveInvoice={handleSaveInvoice}
              onUpdateBulkInvoices={handleUpdateBulkInvoices}
              onSaveRecurringInvoice={handleSaveRecurringInvoice}
              onDeleteRecurringInvoice={handleDeleteRecurringInvoice}
              onVoidInvoice={handleVoidInvoice}
              onAddAuditLog={handleAddAuditLog}
              onAddProduct={handleAddProduct}
              onAddParty={handleAddParty}
              initialInvoiceNumber={activeInvoiceNumber}
              isReadOnly={currentUser.role === 'READ_ONLY'}
              currentUsername={currentUser.username}
              currentUserRole={currentUser.role}
            />
          )}

          {activeTab === "QUOTATIONS" && (
            <QuotationModule 
              state={filteredState}
              onSaveQuotation={handleSaveQuotation}
              onConvertQuoteToInvoice={handleConvertQuoteToInvoice}
              onAddAuditLog={handleAddAuditLog}
              onAddParty={handleAddParty}
              onAddProduct={handleAddProduct}
              currentUsername={currentUser.username}
              currentUserRole={currentUser.role}
            />
          )}

          {activeTab === "DELIVERIES" && (
            <DeliveryNoteModule 
              state={filteredState}
              onSaveDeliveryNote={handleSaveDeliveryNote}
              onAddAuditLog={handleAddAuditLog}
              onAddParty={handleAddParty}
              onAddProduct={handleAddProduct}
              currentUsername={currentUser.username}
            />
          )}

          {activeTab === "RECEIPTS" && (
            <ReceiptsPayments 
              state={filteredState}
              onSaveReceipt={handleSaveReceipt}
              onClearWhtScenarioA={handleClearWhtScenarioA}
              onAddAuditLog={handleAddAuditLog}
              onAddParty={handleAddParty}
              isReadOnly={currentUser.role === 'READ_ONLY'}
              currentUsername={currentUser.username}
            />
          )}

          {activeTab === "PURCHASES" && (
            <PurchasesModule 
              state={filteredState}
              onSavePurchase={handleSavePurchase}
              onAddAuditLog={handleAddAuditLog}
              onAddProduct={handleAddProduct}
              onAddParty={handleAddParty}
              isReadOnly={currentUser.role === 'READ_ONLY'}
              currentUsername={currentUser.username}
            />
          )}

          {activeTab === "REPORTS" && (
            <ReportsModule 
              state={filteredState}
              onAddAuditLog={handleAddAuditLog}
              onUpdateState={saveStateToBackup}
              currentUsername={currentUser.username}
            />
          )}

          {/* TAB: SYSTEM SETTINGS PARAMETERS */}
          {activeTab === "SETTINGS" && (
            !adminUnlocked ? (
              <SecurityCheckpoint 
                currentUserRole={currentUser.role}
                currentUsername={currentUser.username}
                onUnlockSuccess={() => setAdminUnlocked(true)}
              />
            ) : (
              <SettingsModule 
                state={state}
                onUpdateState={saveStateToBackup}
                onNavigate={setActiveTab}
                onAddAuditLog={handleAddAuditLog}
                onAddConfigLog={handleAddConfigLog}
                currentUser={currentUser}
              />
            )
          )}

          {/* TAB: SECURITY AUDIT SECURITIES REGISTRY */}
          {activeTab === "AUDIT" && (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-800 tracking-tight leading-none">Security and Audit Trial logger</h2>
                  <p className="text-sm text-slate-500 font-mono mt-1">Immutable tracker recording administrative changes done by mill management staff</p>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-3 bg-white border border-slate-200 px-4 py-2 rounded-lg text-xs shadow-sm shadow-indigo-100/30">
                    <div className="flex items-center gap-1.5 font-mono">
                      <span className="relative flex h-2.5 w-2.5">
                        {cloudSQLStatus === 'SYNCING' ? (
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                        ) : cloudSQLStatus === 'SUCCESS' ? (
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                        ) : null}
                        <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                          cloudSQLStatus === 'SUCCESS' ? 'bg-emerald-500' :
                          cloudSQLStatus === 'ERROR' ? 'bg-rose-500' :
                          cloudSQLStatus === 'SYNCING' ? 'bg-amber-500' : 'bg-slate-400'
                        }`} />
                      </span>
                      <span className="text-slate-500 font-semibold font-mono">Relational Batch:</span>
                      <span className={`font-bold uppercase ${
                        cloudSQLStatus === 'SUCCESS' ? 'text-emerald-600' :
                        cloudSQLStatus === 'ERROR' ? 'text-rose-600' :
                        cloudSQLStatus === 'SYNCING' ? 'text-amber-500' : 'text-slate-500'
                      }`}>
                        {cloudSQLStatus === 'SUCCESS' ? 'PERSISTED_OK' : cloudSQLStatus}
                      </span>
                    </div>

                    <div className="h-4 border-l border-slate-200" />

                    <div className="text-[10px] text-slate-500 font-sans font-medium">
                      {cloudSQLStatus === 'SUCCESS' 
                        ? `Transaction batch is fully recorded across SQL. Last save at ${cloudSQLLastSync || 'Now'}` 
                        : cloudSQLStatus === 'SYNCING' 
                        ? 'Writing transactions buffer directly to Postgres...' 
                        : cloudSQLStatus === 'ERROR' 
                        ? 'Alert: Could not sync transaction buffer!' 
                        : 'No pending batches in buffer'}
                    </div>

                    <button
                      onClick={() => forceSyncCloudSQL()}
                      disabled={cloudSQLStatus === 'SYNCING'}
                      className="px-2.5 py-1 bg-indigo-50 border border-indigo-100 text-indigo-705 hover:bg-indigo-100 transition rounded font-bold font-sans text-[10px] flex items-center gap-1 disabled:opacity-50 select-none cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${cloudSQLStatus === 'SYNCING' ? 'animate-spin' : ''}`} />
                      Force Sync Batch
                    </button>
                  </div>
                  <div className="flex border rounded-lg bg-slate-50 p-1">
                    <button onClick={() => setAuditTab("GENERAL")} className={`px-4 py-1.5 text-xs font-bold rounded ${auditTab === "GENERAL" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700"} transition`}>General Logs</button>
                    <button onClick={() => setAuditTab("PRINT_HISTORY")} className={`px-4 py-1.5 text-xs font-bold rounded ${auditTab === "PRINT_HISTORY" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700"} transition`}>Print History</button>
                  </div>
                </div>
              </div>

              <div className="bg-white border rounded-lg overflow-x-auto text-xs font-mono">
                <table className="min-w-full text-left">
                  <thead className="bg-slate-900 text-white font-mono uppercase text-[9px]">
                    <tr>
                      <th className="px-3 py-2.5">Chronological stamp</th>
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">User operator</th>
                      <th className="px-3 py-2.5">Workplace category classification</th>
                      <th className="px-3 py-2.5">Audit log Action detail description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y text-slate-600">
                    {state.auditLogs
                      .filter(log => auditTab === "GENERAL" ? log.action !== "Print Preview Generated" : log.action === "Print Preview Generated")
                      .map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 text-slate-400 font-mono text-[10px]">{log.timestamp}</td>
                        <td className="px-3 py-2">{new Date(log.timestamp).toISOString().split("T")[0]}</td>
                        <td className="px-3 py-2 font-semibold text-slate-800 uppercase">{log.user}</td>
                        <td className="px-3 py-2">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold font-sans uppercase ${auditTab === "PRINT_HISTORY" ? "bg-indigo-50 text-indigo-700" : "bg-[#1B365D]/10 text-[#1B365D]"}`}>
                            {log.action}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-sans font-medium text-slate-700">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "BACKUP_RESTORE" && (
            !adminUnlocked ? (
              <SecurityCheckpoint 
                currentUserRole={currentUser.role}
                currentUsername={currentUser.username}
                onUnlockSuccess={() => setAdminUnlocked(true)}
              />
            ) : (
              <BackupRestore 
                state={state}
                onRestoreState={saveStateToBackup}
                onAddAuditLog={handleAddAuditLog}
              />
            )
          )}

          {/* QUICK ACTIONS MODAL OVERLAY */}
          {quickActionModal && (
            <div className="fixed inset-0 bg-slate-900/60 z-[200] p-4 md:p-8 flex items-center justify-center backdrop-blur-sm">
              <div className="bg-slate-50 w-full h-full rounded-2xl shadow-2xl flex flex-col overflow-hidden relative border border-slate-300">
                
                {/* Modal Overlay Override Header */}
                <div className="flex justify-between items-center p-4 bg-white border-b border-slate-200 shrink-0 shadow-sm z-10">
                  <h2 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                    <Briefcase className="w-5 h-5 text-blue-600" />
                    {quickActionModal === "INVOICE" ? "Quick Create: Sales Tax Invoice" : 
                     quickActionModal === "PURCHASE" ? "Quick Create: Supplier Purchase" : 
                     "Quick Create: Receipt / Payment"}
                  </h2>
                  <button onClick={() => setQuickActionModal(null)} className="flex items-center gap-2 px-4 py-2 bg-white rounded-lg text-slate-600 hover:text-rose-600 hover:bg-rose-50 shadow-sm border border-slate-200 transition font-medium cursor-pointer">
                    <X className="w-4 h-4" /> Close Quick Tool
                  </button>
                </div>

                <div className="flex-1 overflow-auto relative">
                  {quickActionModal === "INVOICE" && (
                    <InvoiceModule 
                      state={state} 
                      onSaveInvoice={(inv) => { handleSaveInvoice(inv); setQuickActionModal(null); }} 
                      onAddAuditLog={handleAddAuditLog} 
                      onAddProduct={handleAddProduct} 
                      onAddParty={handleAddParty}
                      isQuickAction={true} 
                      onCloseQuickAction={() => setQuickActionModal(null)} 
                      isReadOnly={currentUser.role === 'READ_ONLY'}
                    />
                  )}
                  {quickActionModal === "PURCHASE" && (
                     <PurchasesModule 
                       state={state} 
                       onSavePurchase={(p) => { handleSavePurchase(p); setQuickActionModal(null); }} 
                       onAddAuditLog={handleAddAuditLog} 
                       onAddProduct={handleAddProduct} 
                       onAddParty={handleAddParty}
                       isQuickAction={true} 
                       onCloseQuickAction={() => setQuickActionModal(null)} 
                       isReadOnly={currentUser.role === 'READ_ONLY'}
                     />
                  )}
                  {quickActionModal === "RECEIPT" && (
                     <ReceiptsPayments 
                       state={state} 
                       onSaveReceipt={(r) => { handleSaveReceipt(r); setQuickActionModal(null); }} 
                       onClearWhtScenarioA={(i, c, d) => { /* simplified */ setQuickActionModal(null); }} 
                       onAddAuditLog={handleAddAuditLog} 
                       onAddParty={handleAddParty}
                       isQuickAction={true} 
                       onCloseQuickAction={() => setQuickActionModal(null)} 
                       isReadOnly={currentUser.role === 'READ_ONLY'}
                     />
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Sync Toast Notification */}
          {syncToast && (
            <div className="fixed bottom-6 right-6 bg-emerald-600 text-white px-4 py-3 rounded-lg shadow-xl flex items-center gap-2 text-sm z-50 transition-opacity animate-in fade-in slide-in-from-bottom-4">
              <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
              <span className="font-medium">Data successfully synchronized to local storage</span>
            </div>
          )}

          {/* QUICK ACTIONS FLOATING BUTTON */}
          <div className="fixed bottom-8 right-8 z-[100] group print:hidden">
            <div className="absolute bottom-full right-0 mb-4 flex-col gap-2 items-end hidden group-hover:flex">
              <button 
                onClick={() => setQuickActionModal("RECEIPT")}
                className="bg-white shadow-lg border border-slate-200 text-slate-700 hover:text-emerald-600 hover:bg-emerald-50 px-4 py-2 rounded-full font-medium text-sm flex items-center gap-2 whitespace-nowrap cursor-pointer transition-all"
              >
                <span>New Receipt</span>
                <div className="bg-emerald-100 p-1.5 rounded-full"><Receipt className="w-4 h-4 text-emerald-600" /></div>
              </button>
              <button 
                onClick={() => setQuickActionModal("PURCHASE")}
                className="bg-white shadow-lg border border-slate-200 text-slate-700 hover:text-indigo-600 hover:bg-indigo-50 px-4 py-2 rounded-full font-medium text-sm flex items-center gap-2 whitespace-nowrap cursor-pointer transition-all"
              >
                <span>New Purchase</span>
                <div className="bg-indigo-100 p-1.5 rounded-full"><Package className="w-4 h-4 text-indigo-600" /></div>
              </button>
              <button 
                onClick={() => setQuickActionModal("INVOICE")}
                className="bg-white shadow-lg border border-slate-200 text-slate-700 hover:text-blue-600 hover:bg-blue-50 px-4 py-2 rounded-full font-medium text-sm flex items-center gap-2 whitespace-nowrap cursor-pointer transition-all"
              >
                <span>New Invoice</span>
                <div className="bg-blue-100 p-1.5 rounded-full"><FileCheck className="w-4 h-4 text-blue-600" /></div>
              </button>
            </div>
            <button className="bg-blue-600 hover:bg-blue-700 text-white p-4 rounded-full shadow-2xl shadow-blue-500/40 flex items-center justify-center transition-transform hover:scale-110 cursor-pointer text-white">
              <Briefcase className="w-6 h-6" />
            </button>
          </div>

        </main>
      </div>

      {/* FOOTER */}
      <footer className="bg-slate-900 text-slate-500 py-3 text-center text-[10px] font-mono border-t border-slate-800 print:hidden select-none">
        &copy; 2026 Khawaja Pack ERP and Accounting System. Designed and Compiled for direct FBR Sales Tax Inquiries.
      </footer>
    </div>
  );
}

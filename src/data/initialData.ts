/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SystemSettings, Party, Product, Invoice, Quotation, DeliveryNote, ReceiptPayment, Purchase, StockMovement, JournalEntry, AuditLog, User } from "../types";
import { ERPDataState } from "../utils/excelExporter";


export const initialSettings: SystemSettings = {
  gstRate: 18,
  whtRate: 5.5,
  currency: "PKR",
  exchangeRate: 1.0, // Default exchange rate
  fiscalYear: "2026-2027",
  invoicePrefix: "INV-2026",
  receiptPrefix: "RV-2026",
  quotationPrefix: "QN-2026",
  deliveryNotePrefix: "DN-2026",
  purchasePrefix: "PUR-2026",
  backupFolder: "D:\\KhawajaPack_Backup\\",
  companyName: "Khawaja Pack",
  address: "53-54/C, Small Industrial Estate, Sargodha Road, Faisalabad, Pakistan",
  phone: "041-8868018, 041-8868918",
  ntn: "3019000-2",
  strn: "32-7787-616-54-01",
  bankName: "Meezan Bank",
  accountTitle: "Khawaja Pack",
  accountNumber: "0402-0104619111",
  iban: "PK09MEZN0004020104619111",
  primaryColor: "#1e3a8a", // Navy blue
  fontDensity: 1.0,
  showHsCode: true,
  showBarcode: true,
  autoPrint: false,
  highContrastMode: false,
  dashboardWidgets: [
    { id: "revenue", visible: true },
    { id: "ar", visible: true },
    { id: "ap", visible: true },
    { id: "stock", visible: true },
    { id: "ledger", visible: true },
    { id: "charts", visible: true },
    { id: "alerts", visible: true }
  ]
};

export const initialParties: Party[] = [
  { code: "CUST-001", name: "Sample Customer Ltd", businessName: "Sample Customer Ltd", contactPerson: "John", mobile: "123", whatsApp: "123", email: "john@cust.com", city: "Faisalabad", country: "Pakistan", openingBalance: 0, openingWht: 0, status: "ACTIVE", remarks: "", type: "CUSTOMER", address: "123 Business Road", ntn: "1234567-8", strn: "09-8765-432-1", creditLimit: 500000, paymentTerms: "30 Days Net" },
  { code: "VEND-001", name: "Sample Supplier Corp", businessName: "Sample Supplier Corp", contactPerson: "Jane", mobile: "456", whatsApp: "456", email: "jane@supp.com", city: "Lahore", country: "Pakistan", openingBalance: 0, openingWht: 0, status: "ACTIVE", remarks: "", type: "SUPPLIER", address: "456 Industrial Park", ntn: "9876543-2", strn: "12-3456-789-0", creditLimit: 200000, paymentTerms: "15 Days" }
];
export const initialProducts: Product[] = [
  { itemCode: "ITEM-001", description: "Corrugated Box 24x24x24", category: "FINISHED", unit: "PCS", minimumStock: 100, maximumStock: 1000, reorderLevel: 500, saleRate: 150, purchaseRate: 120, openingStock: 250, gstRate: 18, hsCode: "4819.1000", barcode: "123456789", status: "ACTIVE" }
];
export const initialInvoices: Invoice[] = [
  { 
    invoiceNumber: "INV-2026-0001", invoiceDate: "2026-06-15", customerCode: "CUST-001", 
    customerName: "Sample Customer Ltd", currency: "PKR", exchangeRate: 1.0, ntn: "1234567-8", strn: "09-8765-432-1", items: [
      { id: "inv-it-1", itemCode: "ITEM-001", description: "Corrugated Box 24x24x24", quantity: 100, rate: 150, unit: "PCS", gstRate: 18, discountVal: 0 }
    ], 
    subtotal: 15000, discount: 0, gstAmount: 2700, freight: 0, otherCharges: 0, total: 17700, whtAmount: 825, netPayable: 17700,
    status: "UNPAID", amountPaid: 0, whtStatus: "PENDING", paymentTerms: "30 Days Net", remarks: "" 
  }
];
export const initialQuotations: Quotation[] = [
  {
    quotationNumber: "QN-2026-0001", quotationDate: "2026-06-14", validityDays: 15,
    customerCode: "CUST-001", customerName: "Sample Customer Ltd", items: [
      { id: "qtn-it-1", itemCode: "ITEM-001", description: "Corrugated Box 24x24x24", quantity: 500, rate: 145, unit: "PCS", gstRate: 18, discountVal: 0 }
    ],
    subtotal: 72500, discount: 0, gstAmount: 13050, freight: 500, total: 86050, terms: "Standard delivery within 3 days of PO.", status: "PENDING"
  }
];
export const initialDeliveryNotes: DeliveryNote[] = [
  {
    deliveryNoteNumber: "DN-2026-0001", dnDate: "2026-06-15", referenceType: "INVOICE", referenceNumber: "INV-2026-0001",
    customerCode: "CUST-001", customerName: "Sample Customer Ltd",
    items: [
      { itemCode: "ITEM-001", description: "Corrugated Box 24x24x24", quantity: 100, unit: "PCS" }
    ], dispatchDate: "2026-06-15", receiverSignature: "",
    vehicleDetails: "Truck LEA-1234", driverName: "John Doe", status: "DISPATCHED", remarks: ""
  }
];
export const initialReceipts: ReceiptPayment[] = [
  {
    voucherNumber: "RV-2026-0001", voucherDate: "2026-06-16",
    type: "RECEIPT", partyCode: "CUST-001", partyName: "Sample Customer Ltd",
    amount: 5000, paymentMode: "BANK", referenceNo: "CHQ-999888",
    remarks: "Advance payment for upcoming order", allocations: []
  }
];
export const initialPurchases: Purchase[] = [
  {
    purchaseNumber: "PUR-2026-0001", purchaseDate: "2026-06-10", currency: "PKR", exchangeRate: 1.0,
    supplierCode: "VEND-001", supplierName: "Sample Supplier Corp",
    supplierInvoiceNo: "SID-2026-X1", items: [
      { id: "pur-it-1", itemCode: "ITEM-001", description: "Corrugated Box 24x24x24", quantity: 1000, rate: 120, unit: "PCS", gstRate: 18 }
    ],
    subtotal: 120000, gstAmount: 21600, otherCharges: 0, total: 141600, amountPaid: 0, status: "UNPAID", remarks: ""
  }
];
export const initialStockMovements: StockMovement[] = [
  {
    id: "sm-1", date: "2026-06-10", itemCode: "ITEM-001", type: "STOCK_IN",
    quantity: 1000, rate: 120, totalValue: 120000, referenceNo: "PUR-2026-0001", remarks: "Initial Stock Purchase"
  },
  {
    id: "sm-2", date: "2026-06-15", itemCode: "ITEM-001", type: "STOCK_OUT",
    quantity: 100, rate: 150, totalValue: 15000, referenceNo: "INV-2026-0001", remarks: "Sales Dispatch"
  }
];
export const initialJournal: JournalEntry[] = [
  { id: "je-1", date: "2026-06-10", accountType: "PURCHASES", accountName: "Purchases", debit: 120000, credit: 0, referenceNo: "PUR-2026-0001", description: "Purchased items" },
  { id: "je-2", date: "2026-06-10", accountType: "AP", accountName: "Accounts Payable", debit: 0, credit: 141600, referenceNo: "PUR-2026-0001", description: "Vendor Liability" }
];
export const initialAuditLogs: AuditLog[] = [
  { id: "aud-1", timestamp: new Date().toISOString(), user: "usr-1", action: "System Initialize", details: "Populated sample initial data." }
];

export const initialUsers: User[] = [
  { id: "usr-1", username: "admin", role: "ADMIN", status: "ACTIVE" },
  { id: "usr-2", username: "manager1", role: "MANAGER", status: "ACTIVE" },
  { id: "usr-3", username: "staff_sales", role: "STAFF", status: "ACTIVE" },
  { id: "usr-4", username: "auditor_guest", role: "READ_ONLY", status: "ACTIVE" }
];

export const INITIAL_STATE: ERPDataState = {
  settings: initialSettings,
  users: initialUsers,
  parties: initialParties,
  products: initialProducts,
  invoices: initialInvoices,
  quotations: initialQuotations,
  deliveryNotes: initialDeliveryNotes,
  receipts: initialReceipts,
  purchases: initialPurchases,
  stockMovements: initialStockMovements,
  journalEntries: initialJournal,
  auditLogs: initialAuditLogs,
  recurringInvoices: [],
  configLogs: []
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface User {
  id: string;
  username: string;
  role: "ADMIN" | "ACCOUNTANT" | "SALES_AGENT" | "WAREHOUSE_MANAGER" | "MANAGER" | "STAFF" | "READ_ONLY";
  status: "ACTIVE" | "SUSPENDED";
}

export interface SystemSettings {
  gstRate: number; // e.g. 18
  whtRate: number; // e.g. 5.5
  currency: string; // "PKR"
  exchangeRate: number; // For multi-currency default
  fiscalYear: string; // "2026-2027"
  invoicePrefix: string; // "INV"
  receiptPrefix: string; // "RV"
  quotationPrefix: string; // "QN"
  deliveryNotePrefix: string; // "DN"
  purchasePrefix: string; // "PUR"
  backupFolder: string;
  companyName: string;
  address: string;
  phone: string;
  ntn: string;
  strn: string;
  bankName: string;
  accountTitle: string;
  accountNumber: string;
  iban: string;
  logoDataUrl?: string;
  userSignature?: string;
  userSignatureName?: string;
  ownerName?: string;
  printMargins?: string;
  defaultPrinter?: string;
  showSignatureLine?: boolean;
  primaryColor?: string; // Tailwind color hex
  fontDensity?: number; // scale factor
  uiDensity?: string; // e.g. "Compact", "Relaxed"
  customFieldsEnabled?: boolean;
  customFieldsConfig?: { label: string; fieldType: string }[];
  smtpSettings?: {
    host: string;
    port: number;
    user: string;
    pass: string;
    from: string;
  };
  showHsCode: boolean;
  showBarcode: boolean;
  autoPrint: boolean; // Global auto-print toggle
  dashboardWidgets: { id: string; visible: boolean }[]; // Widget visibility configuration
  highContrastMode?: boolean;
  tableDensity?: "COMPACT" | "COMFORTABLE" | "RELAXED";
  fiscalBudgetThreshold?: number;
  lastBackupTime?: string;
  customFields?: {
    entity: "INVOICE" | "PARTY";
    label: string;
    key: string;
  }[];
}

export interface RecurringInvoice {
  id: string;
  customerCode: string;
  frequency: "MONTHLY" | "QUARTERLY" | "YEARLY";
  nextGenerationDate: string;
  items: InvoiceItem[];
  subtotal: number;
  discount: number;
  gstAmount: number;
  total: number;
  status: "ACTIVE" | "PAUSED";
}

export interface Party {
  code: string; // Auto-generated or custom (e.g., CUST-001, SUPP-001)
  type: "CUSTOMER" | "SUPPLIER" | "BOTH";
  name: string;
  businessName: string;
  contactPerson: string;
  mobile: string;
  whatsApp: string;
  email: string;
  address: string;
  city: string;
  country: string;
  ntn: string;
  strn: string;
  creditLimit: number;
  paymentTerms: string;
  openingBalance: number;
  openingWht: number;
  status: "ACTIVE" | "INACTIVE";
  remarks: string;
  customFieldData?: Record<string, string>;
}

export interface Product {
  itemCode: string; // e.g. KP-BOX-001
  description: string;
  category: string;
  unit: string;
  hsCode: string;
  purchaseRate: number;
  saleRate: number;
  gstRate: number; // e.g. 18
  barcode: string;
  openingStock: number;
  minimumStock: number;
  maximumStock: number;
  reorderLevel: number;
  status: "ACTIVE" | "INACTIVE";
  variants?: string[]; // e.g. ["Red", "Blue", "Size 10"]
}

export interface InvoiceItem {
  id: string;
  itemCode: string;
  description: string;
  quantity: number;
  rate: number;
  unit: string;
  gstRate: number; // e.g. 18
  discountVal: number; // numeric discount for this line
  hsCode?: string;
  variant?: string;
  batchNumber?: string;
  expiryDate?: string;
}

export interface Invoice {
  invoiceNumber: string; // e.g. INV-2026-000001
  invoiceDate: string; // YYYY-MM-DD
  customerCode: string;
  customerName: string;
  ntn: string;
  strn: string;
  currency: string;
  exchangeRate: number;
  items: InvoiceItem[];
  subtotal: number;
  discount: number; // general invoice discount
  gstAmount: number;
  freight: number;
  otherCharges: number;
  total: number;
  whtAmount: number; // calculated e.g. 5.5% of taxable base if deduction scenario or separate
  netPayable: number; // Subtotal + GST + Freight + Other - Discount - WHT (if Scenario B)
  whtStatus: "PENDING" | "CLEARED" | "DEDUCTED"; // Scenario A (PENDING/CLEARED), Scenario B (DEDUCTED)
  whtCertificateNo?: string;
  whtCertificateDate?: string;
  status: "UNPAID" | "PARTIAL" | "PAID" | "VOID";
  amountPaid: number;
  remarks: string;
  paymentTerms: string;
  revision?: number;
  approvedBy?: string;
  approvalStatus?: "PENDING" | "APPROVED";
  customFieldData?: Record<string, string>;
  emailQueueStatus?: "PENDING" | "SENT" | "FAILED";
  emailScheduledTime?: string;
}

export interface Quotation {
  quotationNumber: string; // e.g. QN-2026-000001
  quotationDate: string;
  customerCode: string;
  customerName: string;
  items: InvoiceItem[];
  subtotal: number;
  discount: number;
  gstAmount: number;
  freight: number;
  total: number;
  validityDays: number;
  terms: string;
  status: "PENDING" | "CONVERTED" | "EXPIRED" | "CANCELLED";
  convertedInvoiceNumber?: string;
  approvedBy?: string;
  approvalStatus?: "PENDING" | "APPROVED";
}

export interface DeliveryNote {
  deliveryNoteNumber: string; // e.g. DN-2026-000001
  dnDate: string;
  referenceType: "INVOICE" | "QUOTATION" | "NONE";
  referenceNumber: string;
  customerCode: string;
  customerName: string;
  items: {
    itemCode: string;
    description: string;
    quantity: number;
    unit: string;
    hsCode?: string;
    variant?: string;
  }[];
  dispatchDate: string;
  vehicleDetails: string;
  driverName: string;
  receiverSignature: string;
  remarks: string;
  status: "DISPATCHED" | "DELIVERED" | "CANCELLED";
}

export interface ReceiptPayment {
  voucherNumber: string; // e.g. RV-2026-000001
  voucherDate: string;
  partyCode: string;
  partyName: string;
  type: "RECEIPT" | "PAYMENT";
  paymentMode: "CASH" | "BANK";
  referenceNo: string; // cheque number, bank transfer reference, etc.
  amount: number;
  allocations: {
    invoiceNumber: string;
    allocatedAmount: number;
  }[];
  remarks: string;
  storedWhtAdjustment?: {
    invoiceNo: string;
    deductedAmount: number;
    certNo: string;
    certDate: string;
  };
}

export interface PurchaseItem {
  id?: string;
  itemCode: string;
  description: string;
  quantity: number;
  rate: number;
  unit: string;
  gstRate: number;
  total?: number;
  hsCode?: string;
  variant?: string;
  batchNumber?: string;
  expiryDate?: string;
}

export interface Purchase {
  purchaseNumber: string; // e.g. PUR-2026-000001
  purchaseDate: string;
  supplierInvoiceNo?: string; // Vendor's tax invoice number Optional
  supplierCode: string;
  supplierName: string;
  contactPerson?: string;
  currency: string;
  exchangeRate: number;
  items: PurchaseItem[];
  subtotal: number;
  gstAmount: number;
  otherCharges?: number;
  total: number;
  amountPaid: number;
  status: "PAID" | "PARTIAL" | "UNPAID";
  remarks: string;
}

export interface StockMovement {
  id: string;
  itemCode: string;
  date: string;
  type: "STOCK_IN" | "STOCK_OUT" | "OPENING" | "ADJUSTMENT";
  referenceNo: string; // Primary transaction No (e.g. INV-..., PUR-..., DN-...)
  quantity: number;
  rate: number;
  totalValue: number;
  remarks: string;
  batchNumber?: string;
  expiryDate?: string;
}

export interface JournalEntry {
  id: string;
  date: string;
  referenceNo: string;
  accountName: string;
  accountType: "CASH" | "BANK" | "AR" | "AP" | "SALES" | "PURCHASES" | "GST_PAYABLE" | "WHT_RECEIVABLE" | "EXPENSE" | "CAPITAL";
  debit: number;
  credit: number;
  description: string;
}

export interface SystemConfigLog {
  id: string;
  timestamp: string;
  user: string;
  field: string;
  previousValue: string;
  newValue: string;
}

export interface AuditLog {
  id: string;
  timestamp: string; // ISO string or format
  user: string;
  action: string;
  details: string;
}

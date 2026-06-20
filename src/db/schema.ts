import { pgTable, serial, text, numeric, jsonb, timestamp } from "drizzle-orm/pg-core";

export const invoices = pgTable("invoices", {
  id: serial("id").primaryKey(),
  invoiceNumber: text("invoice_number").unique().notNull(),
  invoiceDate: text("invoice_date").notNull(),
  customerCode: text("customer_code").notNull(),
  customerName: text("customer_name").notNull(),
  ntn: text("ntn"),
  strn: text("strn"),
  items: jsonb("items").$type<any[]>().notNull(),
  subtotal: numeric("subtotal").notNull(),
  discount: numeric("discount").notNull(),
  gstAmount: numeric("gst_amount").notNull(),
  freight: numeric("freight").notNull(),
  otherCharges: numeric("other_charges").notNull(),
  total: numeric("total").notNull(),
  amountPaid: numeric("amount_paid").notNull(),
  status: text("status").notNull(),
  remarks: text("remarks"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const purchases = pgTable("purchases", {
  id: serial("id").primaryKey(),
  purchaseNumber: text("purchase_number").unique().notNull(),
  purchaseDate: text("purchase_date").notNull(),
  supplierCode: text("supplier_code").notNull(),
  supplierName: text("supplier_name").notNull(),
  items: jsonb("items").$type<any[]>().notNull(),
  subtotal: numeric("subtotal").notNull(),
  gstAmount: numeric("gst_amount").notNull(),
  total: numeric("total").notNull(),
  amountPaid: numeric("amount_paid").notNull(),
  status: text("status").notNull(),
  remarks: text("remarks"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const receiptPayments = pgTable("receipt_payments", {
  id: serial("id").primaryKey(),
  voucherNumber: text("voucher_number").unique().notNull(),
  voucherDate: text("voucher_date").notNull(),
  partyCode: text("party_code").notNull(),
  partyName: text("party_name").notNull(),
  type: text("type").notNull(), // "RECEIPT" | "PAYMENT"
  paymentMode: text("payment_mode").notNull(),
  amount: numeric("amount").notNull(),
  allocations: jsonb("allocations").$type<any[]>(),
  remarks: text("remarks"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const journalEntries = pgTable("journal_entries", {
  id: serial("id").primaryKey(),
  entryDate: text("entry_date").notNull(),
  referenceNo: text("reference_no").notNull(),
  accountName: text("account_name").notNull(),
  accountType: text("account_type").notNull(),
  debit: numeric("debit").notNull(),
  credit: numeric("credit").notNull(),
  description: text("description").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

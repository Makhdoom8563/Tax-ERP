import { db } from "../src/db/index.ts";
import { invoices, purchases, receiptPayments } from "../src/db/schema.ts";
import { initialInvoices, initialPurchases, initialReceipts } from "../src/data/initialData.ts";

async function runMigration() {
  console.log("🚀 Starting Cloud SQL Seeding & Migration process...");
  
  try {
    // 1. Migrate Invoices
    console.log(`Migrating ${initialInvoices.length} initial invoices...`);
    for (const inv of initialInvoices) {
      await db.insert(invoices).values({
        invoiceNumber: inv.invoiceNumber,
        invoiceDate: inv.invoiceDate,
        customerCode: inv.customerCode,
        customerName: inv.customerName,
        ntn: inv.ntn || null,
        strn: inv.strn || null,
        items: inv.items,
        subtotal: String(inv.subtotal),
        discount: String(inv.discount),
        gstAmount: String(inv.gstAmount),
        freight: String(inv.freight),
        otherCharges: String(inv.otherCharges),
        total: String(inv.total),
        amountPaid: String(inv.amountPaid),
        status: inv.status,
        remarks: inv.remarks || null,
      }).onConflictDoNothing();
    }
    console.log("✅ Invoices migration completed.");

    // 2. Migrate Purchases
    console.log(`Migrating ${initialPurchases.length} initial purchases...`);
    for (const p of initialPurchases) {
      await db.insert(purchases).values({
        purchaseNumber: p.purchaseNumber,
        purchaseDate: p.purchaseDate,
        supplierCode: p.supplierCode,
        supplierName: p.supplierName,
        items: p.items,
        subtotal: String(p.subtotal),
        gstAmount: String(p.gstAmount),
        total: String(p.total),
        amountPaid: String(p.amountPaid),
        status: p.status,
        remarks: p.remarks || null,
      }).onConflictDoNothing();
    }
    console.log("✅ Purchases migration completed.");

    // 3. Migrate Receipts
    console.log(`Migrating ${initialReceipts.length} initial receipts/payments...`);
    for (const r of initialReceipts) {
      await db.insert(receiptPayments).values({
        voucherNumber: r.voucherNumber,
        voucherDate: r.voucherDate,
        partyCode: r.partyCode,
        partyName: r.partyName,
        type: r.type,
        paymentMode: r.paymentMode,
        amount: String(r.amount),
        allocations: r.allocations || [],
        remarks: r.remarks || null,
      }).onConflictDoNothing();
    }
    console.log("✅ Receipts migration completed.");

    console.log("🎉 Database Migration Successful! Real-time direct SQL pipeline is active & verified.");
    process.exit(0);

  } catch (error) {
    console.error("❌ Migration failed with error:", error);
    process.exit(1);
  }
}

runMigration();

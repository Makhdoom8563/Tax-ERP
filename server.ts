import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { db } from "./src/db/index.ts";
import { invoices, purchases, receiptPayments, journalEntries } from "./src/db/schema.ts";
import { desc } from "drizzle-orm";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API ROUTES
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Fetch Invoices
  app.get("/api/invoices", async (req, res) => {
    try {
      const data = await db.select().from(invoices).orderBy(desc(invoices.createdAt));
      res.json(data);
    } catch (error: any) {
      console.error("Failed to fetch invoices:", error);
      res.status(500).json({ error: error.message || "Failed to fetch invoices" });
    }
  });

  // Fetch Purchases
  app.get("/api/purchases", async (req, res) => {
    try {
      const data = await db.select().from(purchases).orderBy(desc(purchases.createdAt));
      res.json(data);
    } catch (error: any) {
      console.error("Failed to fetch purchases:", error);
      res.status(500).json({ error: error.message || "Failed to fetch purchases" });
    }
  });

  // Fetch Receipt Payments
  app.get("/api/receipt-payments", async (req, res) => {
    try {
      const data = await db.select().from(receiptPayments).orderBy(desc(receiptPayments.createdAt));
      res.json(data);
    } catch (error: any) {
      console.error("Failed to fetch receipt payments:", error);
      res.status(500).json({ error: error.message || "Failed to fetch receipt payments" });
    }
  });

  // Fetch Journal Entries
  app.get("/api/journal-entries", async (req, res) => {
    try {
      const data = await db.select().from(journalEntries).orderBy(desc(journalEntries.createdAt));
      res.json(data);
    } catch (error: any) {
      console.error("Failed to fetch journal entries:", error);
      res.status(500).json({ error: error.message || "Failed to fetch journal entries" });
    }
  });

  // Sync Transactions
  app.post("/api/sync-transactions", async (req, res) => {
    try {
      const { newInvoices, newPurchases, newReceipts, newJournalEntries } = req.body;
      
      if (newInvoices && newInvoices.length > 0) {
        for (const inv of newInvoices) {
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
          }).onConflictDoUpdate({
            target: invoices.invoiceNumber,
            set: {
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
            }
          });
        }
      }

      if (newPurchases && newPurchases.length > 0) {
        for (const p of newPurchases) {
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
          }).onConflictDoUpdate({
            target: purchases.purchaseNumber,
            set: {
              items: p.items,
              subtotal: String(p.subtotal),
              gstAmount: String(p.gstAmount),
              total: String(p.total),
              amountPaid: String(p.amountPaid),
              status: p.status,
              remarks: p.remarks || null,
            }
          });
        }
      }

      if (newReceipts && newReceipts.length > 0) {
        for (const r of newReceipts) {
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
          }).onConflictDoUpdate({
            target: receiptPayments.voucherNumber,
            set: {
              amount: String(r.amount),
              allocations: r.allocations || [],
              remarks: r.remarks || null,
            }
          });
        }
      }

      if (newJournalEntries) {
        // Clear all previous journal accounts list
        await db.delete(journalEntries);
        
        // Populate current set
        if (newJournalEntries.length > 0) {
          const chunks = [];
          for (let i = 0; i < newJournalEntries.length; i += 100) {
            chunks.push(newJournalEntries.slice(i, i + 100));
          }
          
          for (const chunk of chunks) {
            await db.insert(journalEntries).values(
              chunk.map((je: any) => ({
                entryDate: je.date,
                referenceNo: je.referenceNo,
                accountName: je.accountName,
                accountType: je.accountType,
                debit: String(je.debit || 0),
                credit: String(je.credit || 0),
                description: je.description || "",
              }))
            );
          }
        }
      }
      
      res.json({ status: "success" });
    } catch (error: any) {
      console.error("Failed to sync transactions:", error);
      res.status(500).json({ error: error.message || "Failed to sync transactions" });
    }
  });

  // Setup Vite middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

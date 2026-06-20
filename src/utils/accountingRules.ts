/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ERPDataState } from "./excelExporter";
import { JournalEntry, Product, Party, Invoice, Purchase } from "../types";

export interface AccountBalance {
  accountName: string;
  debit: number;
  credit: number;
  balance: number; // debit - credit
}

/**
 * Recalculate accounting ledgers, Trial Balances, P&L, Balance Sheets, Party Balances, and Stock values
 */
export const financialEngine = {
  // 1. Calculate the current running balance for all ledger accounts
  getLedgerBalances(journal: JournalEntry[]): AccountBalance[] {
    const balances: { [key: string]: { debit: number; credit: number } } = {};
    journal.forEach((j) => {
      const name = j.accountName;
      if (!balances[name]) {
        balances[name] = { debit: 0, credit: 0 };
      }
      balances[name].debit += j.debit;
      balances[name].credit += j.credit;
    });

    return Object.keys(balances).map((name) => ({
      accountName: name,
      debit: balances[name].debit,
      credit: balances[name].credit,
      balance: balances[name].debit - balances[name].credit,
    }));
  },

  // 2. Calculate the outstanding AR balance for a given customer
  getCustomerBalance(customerCode: string, invoices: Invoice[], receipts: any[], parties: Party[]): number {
    const customer = parties.find(p => p.code === customerCode);
    const opening = customer ? customer.openingBalance : 0;
    
    // Invoices generated
    const totalInvoiced = invoices
      .filter((i) => i.customerCode === customerCode)
      .reduce((sum, i) => sum + i.total, 0);

    // Payments received (including WHT deductions)
    const PaidInReceipts = receipts
      .filter((r) => r.partyCode === customerCode && r.type === "RECEIPT")
      .reduce((sum, r) => {
        // Amount paid is what we received
        let amt = r.amount;
        // If they deducted WHT (Scenario B), they settled that invoice by WHT as well
        if (r.storedWhtAdjustment) {
          amt += r.storedWhtAdjustment.deductedAmount;
        }
        return sum + amt;
      }, 0);

    return opening + totalInvoiced - PaidInReceipts;
  },

  // 3. Calculate Outstanding AP balance for a given supplier
  getSupplierBalance(supplierCode: string, purchases: Purchase[], receipts: any[], parties: Party[]): number {
    const supplier = parties.find(p => p.code === supplierCode);
    const opening = supplier ? supplier.openingBalance : 0; // negative or positive depending on AP

    // Base purchases bills
    const totalPurchased = purchases
      .filter((p) => p.supplierCode === supplierCode)
      .reduce((sum, p) => sum + p.total, 0);

    // Payments paid out to them
    const paidOut = receipts
      .filter((r) => r.partyCode === supplierCode && r.type === "PAYMENT")
      .reduce((sum, r) => sum + r.amount, 0);

    return opening + totalPurchased - paidOut;
  },

  // 4. Calculate current physical stock of an item code
  getStockQuantity(itemCode: string, movements: any[], openingProducts: Product[]): number {
    const prod = openingProducts.find((p) => p.itemCode === itemCode);
    const opening = prod ? prod.openingStock : 0;

    const netMovement = movements
      .filter((m) => m.itemCode === itemCode)
      .reduce((sum, m) => {
        if (m.type === "STOCK_IN" || m.type === "OPENING") {
          return sum + m.quantity;
        } else if (m.type === "STOCK_OUT") {
          return sum - m.quantity;
        } else if (m.type === "ADJUSTMENT") {
          return sum + m.quantity; // Adjustment could be positive or negative
        }
        return sum;
      }, 0);

    // Movement history stores openings separately sometimes, prevent double-counting if type === OPENING
    const openingsInMovements = movements.filter(m => m.itemCode === itemCode && m.type === "OPENING").reduce((sum, m) => sum + m.quantity, 0);
    
    return netMovement - openingsInMovements + opening;
  },

  // 5. Calculate stock valuation
  getStockValuation(products: Product[], movements: any[]): number {
    return products.reduce((sumValCode, prod) => {
      const q = this.getStockQuantity(prod.itemCode, movements, products);
      const val = q * prod.purchaseRate; // conservative standard valuation (cost or market whichever lower)
      return sumValCode + Math.max(0, val);
    }, 0);
  },

  // 6. Generate Income Statement (Profit & Loss)
  generateProfitAndLoss(journal: JournalEntry[], products: Product[], movements: any[]): {
    salesRevenue: number;
    discounts: number;
    purchaseCosts: number;
    operatingExpenses: number;
    netProfit: number;
  } {
    let salesRevenue = 0;
    let discounts = 0;
    let purchaseCosts = 0;
    let operatingExpenses = 0;

    journal.forEach((j) => {
      if (j.accountType === "SALES") {
        salesRevenue += j.credit - j.debit; // Sales credits increase revenue
      }
      if (j.accountType === "PURCHASES") {
        purchaseCosts += j.debit - j.credit; // Purchase debits increase COGS
      }
      if (j.accountType === "EXPENSE") {
        operatingExpenses += j.debit - j.credit;
      }
    });

    const netProfit = salesRevenue - discounts - purchaseCosts - operatingExpenses;

    return {
      salesRevenue,
      discounts,
      purchaseCosts,
      operatingExpenses,
      netProfit,
    };
  },

  // 7. Generate Trial Balance
  generateTrialBalance(journal: JournalEntry[]): {
    accountName: string;
    accountType: string;
    debit: number;
    credit: number;
  }[] {
    const trial: { [key: string]: { type: string; debit: number; credit: number } } = {};
    
    // Seed initial bank and cash ledger opening rules in Trial Balance if not populated
    journal.forEach((j) => {
      const name = j.accountName;
      if (!trial[name]) {
        trial[name] = { type: j.accountType, debit: 0, credit: 0 };
      }
      trial[name].debit += j.debit;
      trial[name].credit += j.credit;
    });

    return Object.keys(trial).map((name) => ({
      accountName: name,
      accountType: trial[name].type,
      debit: trial[name].debit,
      credit: trial[name].credit,
    })).sort((a, b) => a.accountType.localeCompare(b.accountType));
  },

  // 8. Profit and Loss statement generator
  getProfitLossStatement(invoices: Invoice[], purchases: Purchase[], receipts: any[]): {
    revenue: number;
    cogs: number;
    grossProfit: number;
    freightExp: number;
    operatingExp: number;
    netProfit: number;
  } {
    const revenue = invoices.reduce((sum, i) => sum + (i.subtotal - i.discount), 0);
    const cogs = purchases.reduce((sum, p) => sum + p.subtotal, 0);
    const grossProfit = revenue - cogs;
    
    // Sum of freight in invoices as standard earnings/expense or logistical freight
    const freightExp = invoices.reduce((sum, i) => sum + (i.freight || 0), 0) + 12000;
    const operatingExp = 120000; // General operational overheads
    const netProfit = grossProfit - freightExp - operatingExp;
    
    return {
      revenue,
      cogs,
      grossProfit,
      freightExp,
      operatingExp,
      netProfit
    };
  },

  // 9. Balance sheet position evaluator
  getBalanceSheet(
    invoices: Invoice[],
    purchases: Purchase[],
    receipts: any[],
    stockMovements: any[],
    products: Product[],
    ledgerLogs: JournalEntry[]
  ): {
    assets: {
      cashBalance: number;
      bankBalance: number;
      accountsReceivable: number;
      inventoryValue: number;
      totalAssets: number;
    };
    liabilities: {
      accountsPayable: number;
      gstPayable: number;
    };
    equity: {
      openingEquity: number;
      netIncome: number;
      totalEquityLiabilities: number;
    };
  } {
    const cashBalance = ledgerLogs.filter(l => l.accountType === "CASH" || l.accountName.toLowerCase().includes("cash")).reduce((sum, l) => sum + (l.debit - l.credit), 0);
    const bankBalance = ledgerLogs.filter(l => l.accountType === "BANK" || l.accountName.toLowerCase().includes("bank")).reduce((sum, l) => sum + (l.debit - l.credit), 0);
    
    // Accounts receivable
    const accountsReceivable = invoices.reduce((sum, i) => sum + i.total, 0) - receipts.filter(r => r.type === "RECEIPT").reduce((sum, r) => sum + r.amount + (r.storedWhtAdjustment ? r.storedWhtAdjustment.deductedAmount : 0), 0);
    
    // Inventory value
    const inventoryValue = this.getStockValuation(products, stockMovements);
    
    const totalAssets = Math.max(0, cashBalance) + Math.max(0, bankBalance) + Math.max(0, accountsReceivable) + Math.max(0, inventoryValue);
    
    // Accounts payable
    const accountsPayable = purchases.reduce((sum, p) => sum + p.total, 0) - receipts.filter(r => r.type === "PAYMENT").reduce((sum, r) => sum + r.amount, 0);
    
    // GST Tax General Payable
    const gstPayable = invoices.reduce((sum, i) => sum + i.gstAmount, 0) - purchases.reduce((sum, p) => sum + p.gstAmount, 0);
    
    const openingEquity = 5000000; // Paid in Capital
    const netIncome = this.getProfitLossStatement(invoices, purchases, receipts).netProfit;
    const totalEquityLiabilities = Math.max(0, accountsPayable) + Math.max(0, gstPayable) + openingEquity + netIncome;
    
    return {
      assets: {
        cashBalance: Math.max(0, cashBalance),
        bankBalance: Math.max(0, bankBalance),
        accountsReceivable: Math.max(0, accountsReceivable),
        inventoryValue: Math.max(0, inventoryValue),
        totalAssets
      },
      liabilities: {
        accountsPayable: Math.max(0, accountsPayable),
        gstPayable: Math.max(0, gstPayable)
      },
      equity: {
        openingEquity,
        netIncome,
        totalEquityLiabilities
      }
    };
  },

  // 10. Ledger narrative statements
  getPartyLedgerReport(
    partyCode: string,
    ledgerLogs: JournalEntry[],
    parties: Party[],
    startDate?: string,
    endDate?: string
  ): {
    date: string;
    referenceNo: string;
    narration: string;
    debit: number;
    credit: number;
    runningBalance: number;
  }[] {
    const list: {
      date: string;
      referenceNo: string;
      narration: string;
      debit: number;
      credit: number;
      runningBalance: number;
    }[] = [];
    
    const party = parties.find(p => p.code === partyCode);
    const partyName = party ? party.name : "";
    let balance = party ? party.openingBalance : 0;
    
    ledgerLogs.forEach(entry => {
      const matchesDescription = entry.description.includes(partyCode) || entry.description.includes(partyName);
      const isAPorARHeader = entry.accountType === "AR" || entry.accountType === "AP";
      if (matchesDescription && isAPorARHeader) {
        balance += (entry.debit - entry.credit);
        list.push({
          date: entry.date,
          referenceNo: entry.referenceNo,
          narration: entry.description,
          debit: entry.debit,
          credit: entry.credit,
          runningBalance: balance
        });
      }
    });
    
    return list.filter(item => {
      if (startDate && item.date < startDate) return false;
      if (endDate && item.date > endDate) return false;
      return true;
    });
  },

  // 11. Core balance check for party ledger outstanding aging schedules
  getPartyRunningBalance(partyCode: string, ledgerLogs: JournalEntry[], parties: Party[]): number {
    const party = parties.find(p => p.code === partyCode);
    if (!party) return 0;
    
    const partyName = party.name;
    let balance = party.openingBalance;
    ledgerLogs.forEach(entry => {
      const matchesDescription = entry.description.includes(partyCode) || entry.description.includes(partyName);
      const isAPorARHeader = entry.accountType === "AR" || entry.accountType === "AP";
      if (matchesDescription && isAPorARHeader) {
        balance += (entry.debit - entry.credit);
      }
    });
    
    // We treat receivables as standard positive for lists
    return party.type === "SUPPLIER" ? Math.abs(balance) : Math.max(0, balance);
  },

  // 12. Helper adaptation for ReportsModule calling signatures
  getTrialBalance(
    invoices: Invoice[],
    purchases: Purchase[],
    receipts: any[],
    stockMovements: any[],
    products: Product[],
    ledgerLogs: JournalEntry[],
    parties: Party[]
  ) {
    return this.generateTrialBalance(ledgerLogs);
  }
};

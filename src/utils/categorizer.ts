/**
 * Automated Expense/Revenue Categorization Engine
 * Analyzes transaction remarks/descriptions then dynamically predicts financial category labels
 */

export type TransactionLabel = 
  | "Utility" 
  | "Payroll" 
  | "Material Cost" 
  | "Operating Expense" 
  | "Sales Revenue" 
  | "Tax Obligation" 
  | "Finance Cost"
  | "General";

export interface LabelSuggestion {
  label: TransactionLabel;
  confidence: "HIGH" | "MEDIUM" | "LOW";
  matchedRule: string;
}

export function suggestTransactionLabel(description: string): LabelSuggestion {
  const desc = (description || "").toLowerCase();

  // 1. Tax & Statutory Obligations Rule
  if (
    desc.includes("tax") || 
    desc.includes("gst") || 
    desc.includes("wht") || 
    desc.includes("withholding") || 
    desc.includes("withhold") || 
    desc.includes("fbr") || 
    desc.includes("duty") || 
    desc.includes("customs")
  ) {
    return { label: "Tax Obligation", confidence: "HIGH", matchedRule: "Tax / duties keywords detected" };
  }

  // 2. Utility Bills Rule
  if (
    desc.includes("utility") || 
    desc.includes("electric") || 
    desc.includes("electricity") || 
    desc.includes("lesco") || 
    desc.includes("k-electric") || 
    desc.includes("mepco") || 
    desc.includes("power") || 
    desc.includes("water") || 
    desc.includes("gas") || 
    desc.includes("sui gas") || 
    desc.includes("ptcl") || 
    desc.includes("internet") || 
    desc.includes("telephone") || 
    desc.includes("broadband") || 
    desc.includes("wifi")
  ) {
    return { label: "Utility", confidence: "HIGH", matchedRule: "Public utility service pattern match" };
  }

  // 3. Payroll / Human Resources Rule
  if (
    desc.includes("payroll") || 
    desc.includes("salary") || 
    desc.includes("salaries") || 
    desc.includes("wage") || 
    desc.includes("wages") || 
    desc.includes("pf") || 
    desc.includes("provident fund") || 
    desc.includes("employee") || 
    desc.includes("bonus") || 
    desc.includes("allowance") || 
    desc.includes("stipend") || 
    desc.includes("compensation")
  ) {
    return { label: "Payroll", confidence: "HIGH", matchedRule: "Human resource compensation signature" };
  }

  // 4. Material Cost (Raw Materials, Procurement, Adjustments)
  if (
    desc.includes("material") || 
    desc.includes("procurement") || 
    desc.includes("purchase") || 
    desc.includes("inventory") || 
    desc.includes("raw mat") || 
    desc.includes("item-") || 
    desc.includes("grn") || 
    desc.includes("goods receipt") || 
    desc.includes("supplier") || 
    desc.includes("vendor") || 
    desc.includes("stock adjustment") || 
    desc.includes("discrepancy") || 
    desc.includes("variance") || 
    desc.includes("packing") || 
    desc.includes("carton") || 
    desc.includes("boxes")
  ) {
    return { label: "Material Cost", confidence: "HIGH", matchedRule: "Direct production raw materials matched" };
  }

  // 5. Operating/Administrative Expenses Rule
  if (
    desc.includes("rent") || 
    desc.includes("office rent") || 
    desc.includes("depreciation") || 
    desc.includes("travel") || 
    desc.includes("fuel") || 
    desc.includes("diesel") || 
    desc.includes("petrol") || 
    desc.includes("courier") || 
    desc.includes("shipping") || 
    desc.includes("postage") || 
    desc.includes("refreshment") || 
    desc.includes("tea") || 
    desc.includes("stationery") || 
    desc.includes("audit") || 
    desc.includes("legal") || 
    desc.includes("consulting") || 
    desc.includes("repairs") || 
    desc.includes("maintenance") || 
    desc.includes("insurance")
  ) {
    return { label: "Operating Expense", confidence: "MEDIUM", matchedRule: "Company administrative outflow keyword" };
  }

  // 6. Sales / Invoicing Revenue Rule
  if (
    desc.includes("sale") || 
    desc.includes("sales") || 
    desc.includes("invoice") || 
    desc.includes("inv-") || 
    desc.includes("revenue") || 
    desc.includes("customer") || 
    desc.includes("buyer") || 
    desc.includes("commercial quotation") || 
    desc.includes("delivered") || 
    desc.includes("dispatch") || 
    desc.includes("order")
  ) {
    return { label: "Sales Revenue", confidence: "HIGH", matchedRule: "Commercial output invoicing track" };
  }

  // 7. Finance Costs
  if (
    desc.includes("bank charge") || 
    desc.includes("commission") || 
    desc.includes("finance") || 
    desc.includes("interest") || 
    desc.includes("markup")
  ) {
    return { label: "Finance Cost", confidence: "HIGH", matchedRule: "Bank service markup indicators" };
  }

  // Default fallback category suggestions
  return { 
    label: "General", 
    confidence: "LOW", 
    matchedRule: "Unrecognized description, assigned general ledger routing" 
  };
}

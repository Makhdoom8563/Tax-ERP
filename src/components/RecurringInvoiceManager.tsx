import React, { useState } from "react";
import { Plus, Trash2, Edit2, Calendar, CheckCircle } from "lucide-react";
import { RecurringInvoice, Party, Product, InvoiceItem } from "../types";
import { ERPDataState } from "../utils/excelExporter";

interface Props {
  state: ERPDataState;
  onSaveRecurringInvoice: (inv: RecurringInvoice) => void;
  onDeleteRecurringInvoice: (id: string) => void;
}

export default function RecurringInvoiceManager({ state, onSaveRecurringInvoice, onDeleteRecurringInvoice }: Props) {
  const { recurringInvoices, parties, products } = state;
  const [isCreating, setIsCreating] = useState(false);

  // Form State
  const [customerCode, setCustomerCode] = useState("");
  const [frequency, setFrequency] = useState<"MONTHLY"|"QUARTERLY"|"YEARLY">("MONTHLY");
  const [nextDate, setNextDate] = useState("");
  const [selectedProductCode, setSelectedProductCode] = useState("");
  const [qty, setQty] = useState(1);

  const handleSaveProduct = () => {
    if (!customerCode || !selectedProductCode || !nextDate) return alert("Please fill required fields");
    
    const prod = products.find(p => p.itemCode === selectedProductCode);
    if (!prod) return;

    const item: InvoiceItem = {
      id: `it-${Date.now()}`,
      itemCode: prod.itemCode,
      description: prod.description,
      quantity: qty,
      rate: prod.saleRate,
      unit: prod.unit,
      gstRate: prod.gstRate,
      discountVal: 0
    };

    const subtotal = item.quantity * item.rate;
    const gst = subtotal * (item.gstRate / 100);

    const newRule: RecurringInvoice = {
      id: `rec-${Date.now()}`,
      customerCode,
      frequency,
      nextGenerationDate: nextDate,
      items: [item],
      subtotal,
      discount: 0,
      gstAmount: gst,
      total: subtotal + gst,
      status: "ACTIVE"
    };

    onSaveRecurringInvoice(newRule);
    setIsCreating(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center border-b pb-4">
        <h2 className="text-xl font-bold text-slate-850 tracking-tight">Recurring Invoice Automations</h2>
        <button onClick={() => setIsCreating(!isCreating)} className="bg-purple-600 hover:bg-purple-700 transition text-white px-4 py-2 rounded text-xs font-semibold">
          {isCreating ? "Cancel" : "Setup New Rule"}
        </button>
      </div>

      {isCreating && (
        <div className="bg-slate-50 border border-slate-200 p-4 rounded-lg flex flex-col gap-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Customer</label>
              <select value={customerCode} onChange={e => setCustomerCode(e.target.value)} className="w-full p-2 text-xs border rounded bg-white">
                <option value="">Select...</option>
                {parties.filter(p => p.type === 'CUSTOMER' || p.type === 'BOTH').map(p => (
                  <option key={p.code} value={p.code}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Frequency</label>
              <select value={frequency} onChange={e => setFrequency(e.target.value as any)} className="w-full p-2 text-xs border rounded bg-white">
                <option value="MONTHLY">Monthly</option>
                <option value="QUARTERLY">Quarterly</option>
                <option value="YEARLY">Yearly</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Next Run Date</label>
              <input type="date" value={nextDate} onChange={e => setNextDate(e.target.value)} className="w-full p-2 text-xs border rounded bg-white" />
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="col-span-2">
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Service / Product</label>
              <select value={selectedProductCode} onChange={e => setSelectedProductCode(e.target.value)} className="w-full p-2 text-xs border rounded bg-white">
                <option value="">Select...</option>
                {products.map(p => (
                  <option key={p.itemCode} value={p.itemCode}>{p.description} (PKR {p.saleRate})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Quantity</label>
              <input type="number" value={qty} onChange={e => setQty(Number(e.target.value))} className="w-full p-2 text-xs border rounded bg-white" min={1} />
            </div>
            <div className="flex items-end">
              <button onClick={handleSaveProduct} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2 rounded transition">
                Create Automation
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white border rounded-lg overflow-x-auto shadow-sm">
        <table className="min-w-full text-xs text-left border-collapse">
            <thead className="bg-slate-50 border-b font-bold text-slate-400 font-mono text-[11px] uppercase tracking-wider">
                <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Frequency</th>
                    <th className="px-4 py-3">Next Run</th>
                    <th className="px-4 py-3 text-right">Total Amount</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-center">Action</th>
                </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-sans text-slate-600">
                {recurringInvoices.map(inv => (
                    <tr key={inv.id}>
                        <td className="px-4 py-3">{parties.find(p => p.code === inv.customerCode)?.name}</td>
                        <td className="px-4 py-3">{inv.frequency}</td>
                        <td className="px-4 py-3 font-mono">{inv.nextGenerationDate}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold">PKR {inv.total.toLocaleString()}</td>
                        <td className="px-4 py-3 text-center">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${inv.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100'}`}>
                                {inv.status}
                            </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                            <button onClick={() => onDeleteRecurringInvoice(inv.id)} className="text-red-600 hover:text-red-800"><Trash2 className="w-4 h-4"/></button>
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
      </div>
    </div>
  );
}

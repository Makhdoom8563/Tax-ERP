/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { UserPlus, Search, Edit3, X, AlertCircle, Download } from "lucide-react";
import { Party } from "../types";
import { ERPDataState } from "../utils/excelExporter";
import { financialEngine } from "../utils/accountingRules";
import { exportPartiesList } from "../utils/localExporter";

interface PartyMasterProps {
  state: ERPDataState;
  onAddParty: (party: Party) => void;
  onUpdateParty: (party: Party) => void;
  onAddAuditLog: (action: string, s: string) => void;
  initialSearch?: string;
}

export default function PartyMaster({ state, onAddParty, onUpdateParty, onAddAuditLog, initialSearch = "" }: PartyMasterProps) {
  const { parties, invoices, receipts, purchases } = state;

  const [search, setSearch] = useState(initialSearch);

  React.useEffect(() => {
    if (initialSearch) {
      setSearch(initialSearch);
    }
  }, [initialSearch]);
  const [filterType, setFilterType] = useState<"ALL" | "CUSTOMER" | "SUPPLIER">("ALL");
  const [showModal, setShowModal] = useState(false);
  const [editingParty, setEditingParty] = useState<Party | null>(null);

  // Error tracking state for data validation auditing
  const [errors, setErrors] = useState<string[]>([]);

  // Form states
  const [code, setCode] = useState("");
  const [type, setType] = useState<"CUSTOMER" | "SUPPLIER" | "BOTH">("CUSTOMER");
  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [mobile, setMobile] = useState("");
  const [whatsApp, setWhatsApp] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("Pakistan");
  const [ntn, setNtn] = useState("");
  const [strn, setStrn] = useState("");
  const [creditLimit, setCreditLimit] = useState(1000000);
  const [paymentTerms, setPaymentTerms] = useState("30 Days Credit");
  const [openingBalance, setOpeningBalance] = useState(0);
  const [openingWht, setOpeningWht] = useState(0);
  const [remarks, setRemarks] = useState("");

  const [showBulkImportModal, setShowBulkImportModal] = useState(false);
  const [csvData, setCsvData] = useState("");

  const resetForm = () => {
    setCode("");
    setType("CUSTOMER");
    setName("");
    setBusinessName("");
    setContactPerson("");
    setMobile("");
    setWhatsApp("");
    setEmail("");
    setAddress("");
    setCity("");
    setCountry("Pakistan");
    setNtn("");
    setStrn("");
    setCreditLimit(1000000);
    setPaymentTerms("30 Days Credit");
    setOpeningBalance(0);
    setOpeningWht(0);
    setRemarks("");
    setErrors([]);
    setEditingParty(null);
  };

  const handleEdit = (p: Party) => {
    setEditingParty(p);
    setCode(p.code);
    setType(p.type);
    setName(p.name);
    setBusinessName(p.businessName);
    setContactPerson(p.contactPerson);
    setMobile(p.mobile);
    setWhatsApp(p.whatsApp);
    setEmail(p.email);
    setAddress(p.address);
    setCity(p.city);
    setCountry(p.country);
    setNtn(p.ntn);
    setStrn(p.strn);
    setCreditLimit(p.creditLimit);
    setPaymentTerms(p.paymentTerms);
    setOpeningBalance(p.openingBalance);
    setOpeningWht(p.openingWht);
    setRemarks(p.remarks);
    setShowModal(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors: string[] = [];

    // Mandatory checks
    if (!code.trim()) validationErrors.push("Code is required");
    if (!name.trim()) validationErrors.push("Company Name is required");
    if (!mobile.trim()) validationErrors.push("Mobile number is required");
    if (!city.trim()) validationErrors.push("City is required");

    // Code uniqueness check (only if creating a new one)
    if (!editingParty && parties.some((p) => p.code.toLowerCase() === code.trim().toLowerCase())) {
      validationErrors.push(`Duplicate code violation: Code "${code}" is already used by another entity!`);
    }

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      // Log errors in the operational sequence
      onAddAuditLog("Data Validation Error", `Failed to save party: ${validationErrors.join("; ")}`);
      return;
    }

    const payload: Party = {
      code: code.trim().toUpperCase(),
      type,
      name: name.trim(),
      businessName: businessName.trim() || name.trim(),
      contactPerson: contactPerson.trim(),
      mobile: mobile.trim(),
      whatsApp: whatsApp.trim() || mobile.trim(),
      email: email.trim(),
      address: address.trim(),
      city: city.trim(),
      country: country.trim(),
      ntn: ntn.trim(),
      strn: strn.trim(),
      creditLimit: Number(creditLimit),
      paymentTerms,
      openingBalance: Number(openingBalance),
      openingWht: Number(openingWht),
      status: "ACTIVE",
      remarks: remarks.trim(),
    };

    if (editingParty) {
      onUpdateParty(payload);
      onAddAuditLog("Update Master File", `Updated profile details for partner ${payload.code} - ${payload.name}`);
    } else {
      onAddParty(payload);
      onAddAuditLog("Create Master File", `Registered new commercial partner code ${payload.code} - ${payload.name}`);
    }

    setShowModal(false);
    resetForm();
  };

  const handleBulkImport = () => {
    if (!csvData.trim()) return;
    const lines = csvData.split("\n");
    let imported = 0;
    lines.forEach(line => {
      const parts = line.split(",").map(p => p.trim());
      if (parts.length >= 2 && parts[0] && parts[0] !== "Code") {
        const code = parts[0].toUpperCase();
        const typeStr = parts[1].toUpperCase();
        const type: "CUSTOMER"|"SUPPLIER"|"BOTH" = ["CUSTOMER","SUPPLIER","BOTH"].includes(typeStr) ? (typeStr as "CUSTOMER"|"SUPPLIER"|"BOTH") : "CUSTOMER";
        const name = parts[2] || "Unknown Client";
        const contactPerson = parts[3] || "";
        const mobile = parts[4] || "";
        const city = parts[5] || "";
        
        if (!parties.some(p => p.code === code)) {
          const newParty: Party = {
            code,
            type,
            name,
            businessName: name,
            contactPerson,
            mobile,
            whatsApp: mobile,
            email: "",
            address: "",
            city,
            country: "Pakistan",
            ntn: "",
            strn: "",
            creditLimit: 1000000,
            paymentTerms: "30 Days Credit",
            openingBalance: 0,
            openingWht: 0,
            remarks: "Imported via CSV",
            status: "ACTIVE"
          };
          onAddParty(newParty);
          imported++;
        }
      }
    });

    onAddAuditLog("Bulk Import", `Imported ${imported} parties via CSV paste.`);
    setShowBulkImportModal(false);
    setCsvData("");
  };

  // Filter and lookup
  const filteredParties = parties.filter((p) => {
    const term = search.toLowerCase();
    const matchesSearch =
      p.name.toLowerCase().includes(term) ||
      p.code.toLowerCase().includes(term) ||
      p.contactPerson.toLowerCase().includes(term) ||
      p.mobile.replace(/\s+/g, "").includes(term) ||
      p.ntn.includes(term) ||
      p.strn.includes(term);

    const matchesType =
      filterType === "ALL" ||
      p.type === filterType ||
      p.type === "BOTH";

    return matchesSearch && matchesType;
  });

  return (
    <div id="parties-root" className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b pb-4 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-850 tracking-tight">Party &amp; Client Director</h1>
          <p className="text-sm text-slate-500 font-sans mt-0.5">Manage Customers, Suppliers and Commercial Credit terms</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowBulkImportModal(true)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white rounded px-4 py-2 font-semibold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            Bulk Import CSV
          </button>
          <button
            id="btn-add-partner"
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="bg-blue-700 hover:bg-blue-800 text-white rounded px-4 py-2 font-semibold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <UserPlus className="w-4 h-4" /> Add Commercial Partner
          </button>
        </div>
      </div>

      {/* FILTER & SEARCH ROW */}
      <div className="flex flex-col sm:flex-row gap-3 items-center bg-white p-4 rounded-lg border border-slate-200 shadow-sm">
        <div className="relative w-full sm:max-w-md">
          <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
            <Search className="w-4 h-4" />
          </span>
          <input
            id="party-search"
            type="text"
            placeholder="Search by name, code, contact, STRN, NTN..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 pr-4 py-2 w-full text-xs border border-slate-200 bg-white rounded-lg focus:outline-hidden focus:ring-1 focus:ring-blue-700 text-slate-800"
          />
        </div>
        <div className="flex bg-slate-50 border border-slate-200 rounded-lg p-1 font-mono text-xs font-semibold gap-1 self-stretch sm:self-auto">
          <button
            onClick={() => setFilterType("ALL")}
            className={`px-3 py-1.5 rounded transition ${filterType === "ALL" ? "bg-blue-700 text-white" : "text-slate-600 hover:bg-slate-200"}`}
          >
            ALL
          </button>
          <button
            onClick={() => setFilterType("CUSTOMER")}
            className={`px-3 py-1.5 rounded transition ${filterType === "CUSTOMER" ? "bg-blue-700 text-white" : "text-slate-600 hover:bg-slate-200"}`}
          >
            CUSTOMERS
          </button>
          <button
            onClick={() => setFilterType("SUPPLIER")}
            className={`px-3 py-1.5 rounded transition ${filterType === "SUPPLIER" ? "bg-blue-700 text-white" : "text-slate-600 hover:bg-slate-200"}`}
          >
            SUPPLIERS
          </button>
        </div>

        {/* Local Export Buttons */}
        <div className="flex items-center gap-1 border border-slate-200 rounded-lg p-1 bg-slate-50 text-xs font-semibold ml-auto w-full sm:w-auto justify-center sm:justify-start">
          <span className="text-[10px] text-slate-400 px-2 font-sans font-bold uppercase tracking-wider">Export filtered:</span>
          <button
            onClick={() => exportPartiesList(filteredParties, "CSV")}
            className="px-2 py-1 text-[10px] uppercase font-bold text-slate-600 hover:text-blue-700 hover:bg-slate-200 rounded transition cursor-pointer flex items-center gap-1 border border-transparent shadow-xs"
            id="party-export-csv"
          >
            <Download className="w-3 h-3 text-blue-700" /> CSV
          </button>
          <button
            onClick={() => exportPartiesList(filteredParties, "EXCEL")}
            className="px-2 py-1 text-[10px] uppercase font-bold text-slate-600 hover:text-emerald-700 hover:bg-slate-200 rounded transition cursor-pointer flex items-center gap-1 border border-transparent shadow-xs"
            id="party-export-excel"
          >
            <Download className="w-3 h-3 text-emerald-700" /> Excel
          </button>
          <button
            onClick={() => exportPartiesList(filteredParties, "PDF")}
            className="px-2 py-1 text-[10px] uppercase font-bold text-slate-600 hover:text-rose-700 hover:bg-slate-200 rounded transition cursor-pointer flex items-center gap-1 border border-transparent shadow-xs"
            id="party-export-pdf"
          >
            <Download className="w-3 h-3 text-rose-700" /> PDF
          </button>
        </div>
      </div>

      {/* DATABASE GRID */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto shadow-sm">
        <table className="min-w-full text-xs text-left border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-400 font-mono text-[11px] uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3">Code / ID</th>
              <th className="px-4 py-3">Legal Name</th>
              <th className="px-4 py-3">NTN / STRN</th>
              <th className="px-4 py-3">Contact Person</th>
              <th className="px-4 py-3">Mobil / Email</th>
              <th className="px-4 py-3 text-right">Credit Limit</th>
              <th className="px-4 py-3 text-right">Current Ledger Balance</th>
              <th className="px-4 py-3 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-sans text-slate-600">
            {filteredParties.length > 0 ? (
              filteredParties.map((p) => {
                const currentBalance = p.type === "CUSTOMER" || p.type === "BOTH"
                  ? financialEngine.getCustomerBalance(p.code, invoices, receipts, parties)
                  : financialEngine.getSupplierBalance(p.code, purchases, receipts, parties);

                return (
                  <tr key={p.code} className="hover:bg-slate-50/50">
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <span className={`w-1.5 h-1.5 rounded-full ${p.type === 'CUSTOMER' ? 'bg-indigo-600' : 'bg-emerald-600'}`}></span>
                      {p.code}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-800">{p.name}</div>
                      <span className="text-xs text-slate-400 font-mono block">{p.businessName}</span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs">
                      <div>NTN: {p.ntn || "unregistered"}</div>
                      <span className="text-slate-400">STRN: {p.strn || "unregistered"}</span>
                    </td>
                    <td className="px-4 py-3.5">{p.contactPerson}</td>
                    <td className="px-4 py-3.5 text-xs">
                      <div className="font-mono">{p.mobile}</div>
                      <span className="text-slate-400 font-mono">{p.email}</span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold">
                      PKR {p.creditLimit.toLocaleString()}
                    </td>
                    <td className={`px-4 py-3.5 text-right font-mono text-xs font-bold ${currentBalance > 0 ? 'text-amber-700' : currentBalance < 0 ? 'text-emerald-700' : 'text-slate-500'}`}>
                      PKR {Math.abs(currentBalance).toLocaleString()} {currentBalance >= 0 ? "(Dr)" : "(Cr)"}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <button
                        onClick={() => handleEdit(p)}
                        className="p-1 text-slate-400 hover:text-blue-700 rounded transition"
                        title="Edit profile"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-400 italic font-mono text-xs">
                  No partners found matching parameters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL EDIT / FORM ENTRY */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-lg max-w-2xl w-full border shadow-xl flex flex-col max-h-[90vh]">
            <div className="p-4 border-b flex justify-between items-center bg-slate-50 rounded-t-lg">
              <h2 className="font-semibold text-slate-800 text-lg">
                {editingParty ? `Edit Commecial Partner — ${editingParty.code}` : "Add Commercial Partner (Customer / Supplier)"}
              </h2>
              <button onClick={() => { setShowModal(false); resetForm(); }} className="p-1 hover:bg-slate-200 rounded">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleSave} className="overflow-y-auto p-6 space-y-4 flex-1">
              {/* Audit Error Logger Panel */}
              {errors.length > 0 && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded text-rose-700 text-xs font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="block mb-1">Operational Data Entry Validation Failure:</span>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {errors.map((err, i) => <li key={i}>{err}</li>)}
                    </ul>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-semibold text-slate-500 uppercase">Partner Code *</label>
                    {!editingParty && (
                      <button
                        type="button"
                        onClick={() => {
                          const prefix = type === "CUSTOMER" ? "CUST" : type === "SUPPLIER" ? "SUPP" : "PTY";
                          const numParties = parties.filter(p => p.code.startsWith(prefix)).length;
                          let nextNum = numParties + 1;
                          let candidate = `${prefix}-${String(nextNum).padStart(3, "0")}`;
                          while (parties.some(p => p.code === candidate)) {
                            nextNum++;
                            candidate = `${prefix}-${String(nextNum).padStart(3, "0")}`;
                          }
                          setCode(candidate);
                        }}
                        className="text-[10px] font-bold text-blue-700 hover:text-blue-900 cursor-pointer"
                      >
                        ⚡ Auto Gen
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder="e.g. CUST-010 or SUPP-005"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    disabled={!!editingParty}
                    className="w-full text-xs font-mono p-2 border bg-white rounded disabled:bg-slate-100 disabled:text-slate-400"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Partner Group *</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as any)}
                    className="w-full text-xs p-2 border bg-white rounded"
                  >
                    <option value="CUSTOMER">CUSTOMER</option>
                    <option value="SUPPLIER">SUPPLIER</option>
                    <option value="BOTH">BOTH (Customer &amp; Supplier)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Legal Company Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. Faisal Mill Shippers"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full text-xs p-2 border bg-white rounded"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Brand / Trading Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Faisal Packaging"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full text-xs p-2 border bg-white rounded"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Primary Contact Person</label>
                  <input
                    type="text"
                    placeholder="e.g. Muhammad Asif"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    className="w-full text-xs p-2 border bg-white rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Mobile Phone *</label>
                  <input
                    type="text"
                    placeholder="+92 300 0000000"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="w-full text-xs font-mono p-2 border bg-white rounded"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">WhatsApp Number</label>
                  <input
                    type="text"
                    placeholder="+92 300 0000000"
                    value={whatsApp}
                    onChange={(e) => setWhatsApp(e.target.value)}
                    className="w-full text-xs font-mono p-2 border bg-white rounded"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">FBR NTN Number</label>
                  <input
                    type="text"
                    placeholder="e.g. 1234567-8"
                    value={ntn}
                    onChange={(e) => setNtn(e.target.value)}
                    className="w-full text-xs font-mono p-2 border bg-white rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">FBR STRN (Tax ID)</label>
                  <input
                    type="text"
                    placeholder="e.g. 12-34-5678-901-23"
                    value={strn}
                    onChange={(e) => setStrn(e.target.value)}
                    className="w-full text-xs font-mono p-2 border bg-white rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Credit Limit (PKR)</label>
                  <input
                    type="number"
                    value={creditLimit}
                    onChange={(e) => setCreditLimit(Number(e.target.value))}
                    className="w-full text-xs font-mono p-2 border bg-white rounded"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Payment terms</label>
                  <input
                    type="text"
                    placeholder="e.g. 30 Days Credit"
                    value={paymentTerms}
                    onChange={(e) => setPaymentTerms(e.target.value)}
                    className="w-full text-xs p-2 border bg-white rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Opening Balance</label>
                  <input
                    type="number"
                    placeholder="Positive if customer owes us"
                    value={openingBalance}
                    onChange={(e) => setOpeningBalance(Number(e.target.value))}
                    className="w-full text-xs font-mono p-2 border bg-white rounded"
                    disabled={!!editingParty}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full text-xs p-2 border bg-white rounded"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Permanent physical address</label>
                <textarea
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street, Industrial Area address..."
                  rows={2}
                  className="w-full text-xs p-2 border bg-white rounded"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase">Office remarks</label>
                <textarea
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Special terms, payment trust record..."
                  rows={2}
                  className="w-full text-xs p-2 border bg-white rounded"
                />
              </div>

              <div className="p-4 bg-slate-50 border-t flex justify-end gap-2 -mx-6 -mb-6">
                <button
                  type="button"
                  onClick={() => { setShowModal(false); resetForm(); }}
                  className="px-4 py-2 border rounded hover:bg-slate-100 text-xs font-semibold cursor-pointer text-slate-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-800 hover:bg-blue-900 text-white rounded text-xs font-semibold cursor-pointer"
                >
                  Save Partner File
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Import Modal */}
      {showBulkImportModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-white rounded-lg max-w-2xl w-full border shadow-xl flex flex-col">
            <div className="p-4 border-b flex justify-between items-center bg-slate-50 rounded-t-lg">
              <h2 className="font-semibold text-slate-800 text-lg">
                Bulk Import Contacts (CSV Format)
              </h2>
              <button onClick={() => { setShowBulkImportModal(false); setCsvData(""); }} className="p-1 hover:bg-slate-200 rounded cursor-pointer">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            
            <div className="p-6 space-y-4 flex-1 font-sans">
              <p className="text-sm text-slate-500">
                Paste raw CSV data down below. Data format should be:<br/>
                <code className="text-xs bg-slate-100 p-1 rounded font-mono text-slate-700 mt-2 block">Code, Type(Customer/Supplier/Both), FullName, ContactPerson, Mobile, City</code>
              </p>
              <textarea
                value={csvData}
                onChange={e => setCsvData(e.target.value)}
                className="w-full h-64 p-3 font-mono text-xs border border-slate-200 rounded-lg focus:ring-1 focus:outline-none focus:ring-blue-700 bg-slate-50 relative"
                placeholder="CUST-01, CUSTOMER, Acme Packaging, John Doe, 03001234567, Lahore..."
              ></textarea>
            </div>
            
            <div className="p-4 bg-slate-50 border-t flex justify-end gap-2 rounded-b-lg">
              <button
                onClick={() => { setShowBulkImportModal(false); setCsvData(""); }}
                className="px-4 py-2 border rounded hover:bg-slate-100 text-xs font-semibold text-slate-500 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleBulkImport}
                disabled={!csvData.trim()}
                className="px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold transition flex flex-row items-center cursor-pointer shadow-sm disabled:opacity-50"
              >
                Confirm Mass Import
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

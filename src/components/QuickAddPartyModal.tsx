/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { X, Sparkles, AlertTriangle } from "lucide-react";
import { Party } from "../types";
import { ERPDataState } from "../utils/excelExporter";

interface QuickAddPartyModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: ERPDataState;
  onAddParty: (party: Party) => void;
  onAddAuditLog: (action: string, details: string) => void;
  onSuccess: (newPartyCode: string) => void;
  defaultType?: "CUSTOMER" | "SUPPLIER" | "BOTH";
}

export default function QuickAddPartyModal({
  isOpen,
  onClose,
  state,
  onAddParty,
  onAddAuditLog,
  onSuccess,
  defaultType = "CUSTOMER"
}: QuickAddPartyModalProps) {
  const { parties } = state;

  const [code, setCode] = useState("");
  const [type, setType] = useState<"CUSTOMER" | "SUPPLIER" | "BOTH">(defaultType);
  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [mobile, setMobile] = useState("");
  const [whatsApp, setWhatsApp] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Faisalabad");
  const [country, setCountry] = useState("Pakistan");
  const [ntn, setNtn] = useState("");
  const [strn, setStrn] = useState("");
  const [creditLimit, setCreditLimit] = useState(1000000);
  const [paymentTerms, setPaymentTerms] = useState("30 Days Net");
  const [openingBalance, setOpeningBalance] = useState(0);
  const [openingWht, setOpeningWht] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors: string[] = [];

    const trimmedCode = code.trim().toUpperCase();
    const trimmedName = name.trim();

    if (!trimmedCode) validationErrors.push("Partner Code is required");
    if (!trimmedName) validationErrors.push("Partner Full Name is required");

    if (parties.some((p) => p.code.toLowerCase() === trimmedCode.toLowerCase())) {
      validationErrors.push(`Duplicate code violation: Code "${trimmedCode}" is already taken!`);
    }

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    const newParty: Party = {
      code: trimmedCode,
      type,
      name: trimmedName,
      businessName: businessName.trim() || trimmedName,
      contactPerson: contactPerson.trim(),
      mobile: mobile.trim(),
      whatsApp: whatsApp.trim(),
      email: email.trim(),
      address: address.trim(),
      city: city.trim(),
      country: country.trim(),
      ntn: ntn.trim(),
      strn: strn.trim(),
      creditLimit,
      paymentTerms,
      openingBalance,
      openingWht,
      status: "ACTIVE",
      remarks: "Registered via transaction quick-add modal window"
    };

    onAddParty(newParty);
    onAddAuditLog("Create Master File", `Registered partner ${newParty.code} - ${newParty.name} via transaction Quick-Add`);
    onSuccess(newParty.code);
    onClose();
    
    // Reset state
    setCode("");
    setName("");
    setBusinessName("");
    setContactPerson("");
    setMobile("");
    setWhatsApp("");
    setEmail("");
    setAddress("");
    setNtn("");
    setStrn("");
  };

  const handleAutoCode = () => {
    const prefix = type === "CUSTOMER" ? "CUST" : type === "SUPPLIER" ? "SUPP" : "PTY";
    const numParties = parties.filter(p => p.code.startsWith(prefix)).length;
    let nextNum = numParties + 1;
    let candidate = `${prefix}-${String(nextNum).padStart(3, "0")}`;
    while (parties.some(p => p.code === candidate)) {
      nextNum++;
      candidate = `${prefix}-${String(nextNum).padStart(3, "0")}`;
    }
    setCode(candidate);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4 transition-opacity font-sans">
      <div className="bg-white border rounded-xl overflow-hidden shadow-2xl max-w-2xl w-full flex flex-col max-h-[90vh]">
        {/* Header banner */}
        <div className="bg-gradient-to-r from-blue-800 to-slate-900 text-white p-4 flex justify-between items-center select-none">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-400 animate-pulse animate-duration-1000" />
            <span className="font-bold text-sm tracking-wide uppercase">Quick Add Commercial Partner</span>
          </div>
          <button 
            type="button" 
            onClick={onClose} 
            className="text-slate-300 hover:text-white cursor-pointer transition p-1 hover:bg-white/10 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4 overflow-y-auto max-h-[75vh]">
          {errors.length > 0 && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-xs font-semibold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span className="block mb-1 font-bold">Please correct the following:</span>
                <ul className="list-disc pl-4 space-y-0.5 font-mono">
                  {errors.map((e, idx) => <li key={idx}>{e}</li>)}
                </ul>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Partner Type *</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as any)}
                className="w-full text-xs p-2 border border-slate-200 rounded-lg focus:border-blue-600 focus:outline-none bg-white font-semibold"
              >
                <option value="CUSTOMER">CUSTOMER</option>
                <option value="SUPPLIER">SUPPLIER</option>
                <option value="BOTH">BOTH (Customer & Supplier)</option>
              </select>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-[10px] font-bold text-slate-500 uppercase">Partner Code *</label>
                <button
                  type="button"
                  onClick={handleAutoCode}
                  className="text-[9px] font-bold text-blue-700 hover:text-blue-900 cursor-pointer"
                >
                  ⚡ Auto Gen
                </button>
              </div>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. CUST-010"
                className="w-full text-xs p-2 border border-slate-200 rounded-lg focus:border-blue-600 focus:outline-none uppercase font-mono font-bold"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Authorized Legal Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Faisalabad Packaging Pvt Ltd"
                className="w-full text-xs p-2 border border-slate-200 rounded-lg focus:border-blue-600 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Trade Business Name</label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Leave blank to copy legal name"
                className="w-full text-xs p-2 border border-slate-200 rounded-lg focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Contact Person</label>
              <input
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="e.g. M. Ahmad"
                className="w-full text-xs p-2 border border-slate-200 rounded-lg focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Mobile No *</label>
              <input
                type="text"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="e.g. 0300-1234567"
                className="w-full text-xs p-2 border border-slate-200 rounded-lg focus:border-blue-600 focus:outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full text-xs p-2 border border-slate-200 rounded-lg focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Sales Tax STRN (18% FBR)</label>
              <input
                type="text"
                value={strn}
                onChange={(e) => setStrn(e.target.value)}
                placeholder="e.g. 17-00-1234-567-18"
                className="w-full text-xs p-2 border border-slate-200 rounded-lg focus:border-blue-600 focus:outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">National Tax Number NTN</label>
              <input
                type="text"
                value={ntn}
                onChange={(e) => setNtn(e.target.value)}
                placeholder="e.g. 1234567-8"
                className="w-full text-xs p-2 border border-slate-200 rounded-lg focus:border-blue-600 focus:outline-none font-mono"
              />
            </div>
          </div>

          <div className="pt-4 border-t flex justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="py-1.5 px-4 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold cursor-pointer select-none transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="py-1.5 px-5 bg-blue-800 hover:bg-blue-900 text-white rounded text-xs font-bold cursor-pointer transition shadow-xs"
            >
              Save Partner
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { ShieldAlert, ShieldCheck, KeyRound, Eye, EyeOff, AlertCircle, LogIn, RefreshCcw } from "lucide-react";

interface SecurityCheckpointProps {
  currentUserRole: string;
  currentUsername: string;
  onUnlockSuccess: () => void;
}

export default function SecurityCheckpoint({
  currentUserRole,
  currentUsername,
  onUnlockSuccess
}: SecurityCheckpointProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [attempts, setAttempts] = useState(0);

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const normalizedPass = password.trim();
    if (normalizedPass === "admin123" || normalizedPass === "admin") {
      onUnlockSuccess();
    } else {
      setAttempts(prev => prev + 1);
      if (password === "") {
        setErrorMsg("Please enter a password key.");
      } else {
        setErrorMsg("Access Denied: Invalid administrator passphrase entered.");
      }
    }
  };

  const isRoleAuthorized = currentUserRole === "ADMIN";

  return (
    <div className="max-w-md mx-auto my-12 p-6 bg-white border border-slate-200 rounded-xl shadow-md space-y-6 font-sans">
      
      {/* Visual Header Icon */}
      <div className="flex flex-col items-center text-center space-y-3">
        <div className={`p-4 rounded-full ${isRoleAuthorized ? "bg-amber-50 text-amber-600 border border-amber-200" : "bg-rose-50 text-rose-600 border border-rose-200"}`}>
          {isRoleAuthorized ? (
            <KeyRound className="w-8 h-8 animate-pulse" />
          ) : (
            <ShieldAlert className="w-8 h-8" />
          )}
        </div>
        
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            {isRoleAuthorized ? "Administrator Security Gate" : "Authorized Clearance Required"}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {isRoleAuthorized 
              ? `Verification challenge for active user account [${currentUsername}]`
              : "This administrative control center has strict security policies."}
          </p>
        </div>
      </div>

      {/* Access Denied State (Not Admin) */}
      {!isRoleAuthorized && (
        <div className="space-y-4">
          <div className="bg-rose-50 border border-rose-200 rounded-lg p-4 text-xs text-rose-800 space-y-2">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" /> Insufficient Role Permission
            </div>
            <p className="leading-relaxed">
              Your logged-in session account role is <span className="font-mono bg-rose-100 px-1.5 py-0.5 rounded font-bold">{currentUserRole}</span>. 
              Only users belonging to the <strong className="font-semibold text-rose-900">ADMIN</strong> role are permitted to view or alter 
              sensitive settings parameters and system backup files.
            </p>
          </div>

          <div className="bg-slate-50 border rounded-lg p-3.5 text-xs text-slate-650 space-y-2.5">
            <span className="block font-bold uppercase text-[10px] tracking-wider text-slate-400">Resolution:</span>
            <p className="leading-snug text-[11px]">
              Use the <strong className="text-slate-800">Current Session</strong> dropdown switcher at the top-right header 
              of the screen to change your user profile to <span className="font-bold underline">admin [ADMIN]</span>, then attempt access again.
            </p>
          </div>
        </div>
      )}

      {/* Access Authentication Form (Is Admin) */}
      {isRoleAuthorized && (
        <form onSubmit={handleVerify} className="space-y-4 text-xs text-slate-700">
          <div className="space-y-2">
            <label className="block text-[10px] uppercase font-bold text-slate-400 tracking-wider">
              Enter Admin Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (Hint: admin123)"
                className="w-full text-sm font-semibold font-mono p-3 pr-10 border border-slate-200 rounded bg-slate-50 text-slate-800 focus:bg-white focus:ring-1 focus:ring-blue-700 focus:outline-hidden"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 text-[11px] text-rose-700 font-medium flex items-start gap-1.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="bg-slate-50 border rounded-lg p-3 font-mono text-[10px] text-slate-500">
            <div className="flex justify-between items-center">
              <span>Security Challenge Type:</span>
              <span className="font-bold text-slate-700">SHA-Passphrase</span>
            </div>
            <div className="flex justify-between items-center mt-1">
              <span>Authentication hint:</span>
              <span className="font-bold text-emerald-600">admin123</span>
            </div>
            {attempts > 0 && (
              <div className="flex justify-between items-center mt-1 border-t pt-1 border-slate-200">
                <span>Failed Attempts count:</span>
                <span className="font-bold text-rose-600">{attempts}</span>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full bg-blue-700 hover:bg-blue-800 text-white font-bold py-3 px-4 rounded transition flex items-center justify-center gap-1.5 shadow-sm text-sm cursor-pointer"
          >
            <LogIn className="w-4 h-4" /> Unlock Workspace Tab
          </button>
        </form>
      )}

    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { ShieldCheck, Eye, EyeOff, AlertCircle, LogIn, Sparkles, Building2, HelpCircle } from "lucide-react";
import { User } from "../types";

interface LoginFormProps {
  users: User[];
  onLoginSuccess: (userId: string) => void;
}

export default function LoginForm({ users, onLoginSuccess }: LoginFormProps) {
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("admin123");
  const [showPassword, setShowPassword] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setIsLoading(true);

    // Simulate standard delay for professional UX feel
    setTimeout(() => {
      const selectedUser = users.find(
        (u) => u.username.toLowerCase() === username.trim().toLowerCase()
      );

      if (!selectedUser) {
        setErrorMsg("Authentication Failed: Username not found in local directories.");
        setIsLoading(false);
        return;
      }

      if (selectedUser.status !== "ACTIVE") {
        setErrorMsg("Access Refused: This user account has been disabled. Contact admin.");
        setIsLoading(false);
        return;
      }

      const normalizedPassword = password.trim();
      if (!normalizedPassword) {
        setErrorMsg("Verification Error: Password field cannot be empty.");
        setIsLoading(false);
        return;
      }

      // Check if password has a sensible minimum (e.g., matching common admin/passphrase hints)
      // Accept 'admin123' as standard default or pass for development
      if (normalizedPassword !== "admin123" && normalizedPassword !== "password" && normalizedPassword.length < 4) {
        setErrorMsg("Passphrase Error: Invalid credential sequence.");
        setIsLoading(false);
        return;
      }

      // Success!
      onLoginSuccess(selectedUser.id);
      setIsLoading(false);
    }, 400); // Quick professional feel feedback delay
  };

  const handleShortcutLogin = (user: User) => {
    setUsername(user.username);
    setPassword("admin123");
    setErrorMsg("");
  };

  return (
    <div id="login-module-container" className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 relative overflow-hidden font-sans">
      {/* Visual background atmospheric elements */}
      <div className="absolute top-0 left-0 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none select-none" />
      <div className="absolute bottom-0 right-0 w-[450px] h-[450px] bg-indigo-600/10 rounded-full blur-3xl pointer-events-none select-none" />

      <div className="w-full max-w-md bg-slate-850/90 backdrop-blur-md border border-slate-800 rounded-2xl shadow-2xl p-8 relative space-y-6 z-10 transition-all">
        
        {/* Company Branding & Logo Assembly */}
        <div className="flex flex-col items-center text-center space-y-2.5">
          <div className="p-3 bg-blue-600/10 border border-blue-500/20 text-blue-400 rounded-xl shadow-inner">
            <Building2 className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-white font-sans sm:text-2xl">
              Khawaja Pack ERP Portal
            </h1>
            <p className="text-xs text-slate-400 mt-1 font-medium select-none">
              Faisalabad Industrial Area Packaging Suite &amp; ATL Hub
            </p>
          </div>
        </div>

        {/* Access Refusal Display alerts */}
        {errorMsg && (
          <div className="bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-lg p-3.5 text-xs flex items-start gap-2.5 animate-shake">
            <AlertCircle className="w-4.5 h-4.5 text-rose-400 shrink-0 mt-0.5" />
            <div className="leading-snug">
              <strong className="block font-bold mb-0.5">Authentication Failed</strong>
              <span>{errorMsg}</span>
            </div>
          </div>
        )}

        {/* Primary Login Input Form Elements */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          
          {/* User accounts Input Selection */}
          <div className="space-y-1.5">
            <label className="block text-slate-400 font-bold uppercase text-[10px] tracking-wider select-none">
              System Username
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. admin"
              className="w-full text-sm font-semibold p-3 border border-slate-700/60 rounded-xl bg-slate-800/80 text-white placeholder-slate-500 focus:bg-slate-800 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden transition-all font-sans"
            />
          </div>

          {/* Secure Alphanumeric Password Text Field */}
          <div className="space-y-1.5">
            <label className="block text-slate-400 font-bold uppercase text-[10px] tracking-wider select-none">
              Security Account Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (Preset hint below)"
                className="w-full text-sm font-semibold font-mono p-3 pr-10 border border-slate-700/60 rounded-xl bg-slate-800/80 text-white placeholder-slate-500 focus:bg-slate-800 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-3.5 flex items-center text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowHint(!showHint)}
              className="text-[10px] text-blue-400 hover:text-blue-300 font-bold mt-2 cursor-pointer flex items-center gap-1"
            >
              <HelpCircle className="w-3 h-3" /> Forgot Password?
            </button>
            {showHint && (
              <p className="text-[10px] text-amber-500 bg-amber-500/10 p-2 rounded border border-amber-500/20 mt-2">
                Security Question: What was the name of your first primary school? <br/>
                <span className="font-bold">Hint: The default test password is 'admin123'</span>
              </p>
            )}
          </div>

          {/* Locked Submit Trigger Button */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-slate-705 text-white font-bold py-3 px-4 rounded-xl shadow-md border border-blue-500/20 transition duration-150 flex items-center justify-center gap-2 hover:gap-3 text-sm cursor-pointer disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <span className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin"></span>
            ) : (
              <>
                <LogIn className="w-4 h-4" /> Access Accounts Ledger
              </>
            )}
          </button>
        </form>

        {/* Directory Accounts Shortcuts (for testing convenience) */}
        <div className="pt-4 border-t border-slate-800 space-y-2.5">
          <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center select-none">
            Directory Filer Switch Shortcuts
          </span>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            {users.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => handleShortcutLogin(u)}
                className={`py-2 px-2.5 rounded-lg border text-left font-sans transition-all cursor-pointer flex flex-col justify-center ${username === u.username ? "bg-blue-600/15 border-blue-500 text-blue-300" : "bg-slate-800 border-slate-700/80 hover:bg-slate-750 text-slate-300"}`}
              >
                <span className="font-bold block tracking-tight">{u.username}</span>
                <span className="text-[9px] text-slate-400 mt-0.5 uppercase tracking-wider font-semibold">Role: {u.role}</span>
              </button>
            ))}
          </div>
          <p className="text-[10px] text-slate-500 text-center select-none pt-1">
            * All simulated filer accounts accept standard password: <strong className="font-mono text-slate-400">admin123</strong>
          </p>
        </div>

      </div>

      {/* Compliance Legal Footer */}
      <div className="text-center text-[11px] text-slate-600 font-medium select-none mt-6 space-y-1">
        <p>© 2026 Khawaja Pack (Pvt) Ltd. All Rights Reserved.</p>
        <p className="text-slate-700">FBR Authorized Taxpayer Audit Platform</p>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { Printer } from 'lucide-react';

interface PrintPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  watermark?: "OFFICIAL" | "DRAFT" | "NONE" | string;
}

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({ 
  isOpen, 
  onClose, 
  title, 
  children,
  watermark = "NONE"
}) => {
  if (!isOpen) return null;

  const [watermarkState, setWatermarkState] = useState<string>(watermark);
  const [sigSpacing, setSigSpacing] = useState<number>(32); // margin in px
  const [sigAlignment, setSigAlignment] = useState<string>("space-between");

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 print:p-0 font-sans print-modal-wrapper">
      <style>{`
        /* Dynamic Screen & Print Overrides based on user selection in preview controls */
        .printable-content-a4 .signature-block-row {
          margin-top: ${sigSpacing}px !important;
          display: flex !important;
          flex-direction: row !important;
          flex-wrap: nowrap !important;
          justify-content: ${sigAlignment} !important;
        }
        
        .printable-content-a4 .signature-block-row > div {
          ${sigAlignment === "space-between" ? "width: 25% !important;" : "width: auto !important; min-width: 155px !important;"}
          margin-left: ${sigAlignment === "flex-end" || sigAlignment === "center" ? "16px" : "0px"} !important;
          margin-right: ${sigAlignment === "flex-start" || sigAlignment === "center" ? "16px" : "0px"} !important;
        }

        @media print {
          /* Hide everything in root except the modal wrapper */
          #root > *:not(.print-modal-wrapper) {
            display: none !important;
          }
          body > *:not(#root):not(.print-modal-wrapper) {
            display: none !important;
          }
          
          /* Fullscreen page-dimension configurations for standards A4 portrait page */
          @page {
            size: A4 portrait;
            margin: 10mm 15mm 10mm 15mm;
          }
          
          html, body {
            background-color: #ffffff !important;
            color: #000000 !important;
            width: 210mm !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          /* Reset absolute backdrop structures for standard flow printed rendering */
          .print-modal-wrapper {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            right: 0 !important;
            bottom: 0 !important;
            background: #ffffff !important;
            backdrop-filter: none !important;
            padding: 0 !important;
            margin: 0 !important;
            display: block !important;
            overflow: visible !important;
            z-index: 99999 !important;
          }

          /* Modal card expansion rules */
          .print-modal-container {
            max-width: none !important;
            max-height: none !important;
            width: 100% !important;
            height: 100% !important;
            box-shadow: none !important;
            border: none !important;
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          /* Hide print preview controls during real processing */
          .print-controls-header {
            display: none !important;
          }

          .print-content-scroll {
            overflow: visible !important;
            height: auto !important;
            padding: 0 !important;
            margin: 0 !important;
            background: #ffffff !important;
          }

          /* Strict printable content A4 specification layout */
          .printable-content-a4 {
            width: 100% !important;
            max-width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
            box-shadow: none !important;
            border: none !important;
            background: #ffffff !important;
            visibility: visible !important;
            position: relative !important;
          }

          /* Avoid breaking items or signature blocks midway through standard lines */
          tr, .signature-block-row {
            page-break-inside: avoid !important;
          }
          
          thead {
            display: table-header-group !important;
          }

          .signature-block-row {
            margin-top: ${sigSpacing}px !important;
            display: flex !important;
            flex-direction: row !important;
            flex-wrap: nowrap !important;
            justify-content: ${sigAlignment} !important;
          }
          .signature-block-row > div {
            ${sigAlignment === "space-between" ? "width: 25% !important;" : "width: auto !important; min-width: 155px !important;"}
            margin-left: ${sigAlignment === "flex-end" || sigAlignment === "center" ? "16px" : "0px"} !important;
            margin-right: ${sigAlignment === "flex-start" || sigAlignment === "center" ? "16px" : "0px"} !important;
          }
        }
      `}</style>
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden print-modal-container">
        {/* TOP STATUSHEADER BAR */}
        <div className="p-4 border-b flex justify-between items-center print-controls-header select-none bg-slate-900 text-white">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse"></span>
            <h2 className="text-xs font-bold font-mono uppercase tracking-widest text-slate-100">{title}</h2>
          </div>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700 rounded cursor-pointer transition select-none"
            >
              Close Preview
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded cursor-pointer transition shadow-xs select-none"
            >
              <Printer size={14} /> Confirm &amp; Print
            </button>
          </div>
        </div>

        {/* INTERACTIVE CONTROLS TOOLBAR */}
        <div className="bg-slate-50 border-b p-3 flex flex-wrap gap-6 items-center print-controls-header text-slate-700 select-none">
          {/* Status Watermark Toggle */}
          <div className="space-y-1">
            <span className="block font-bold text-slate-400 uppercase text-[9px] font-mono">Status Watermark</span>
            <div className="flex bg-white rounded-lg border border-slate-200 p-0.5 shadow-2xs">
              {["OFFICIAL", "DRAFT", "NONE"].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWatermarkState(w)}
                  className={`px-3 py-1 rounded font-bold text-[9px] uppercase cursor-pointer transition ${
                    watermarkState === w 
                      ? "bg-slate-900 text-white shadow-2xs" 
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>

          {/* Signature Vertical Margin Spacing */}
          <div className="space-y-1">
            <span className="block font-bold text-slate-400 uppercase text-[9px] font-mono">Signature Space (Y)</span>
            <div className="flex bg-white rounded-lg border border-slate-200 p-0.5 shadow-2xs">
              {[
                { name: "Compact", val: 12 },
                { name: "Balanced", val: 32 },
                { name: "Spacious", val: 64 },
                { name: "Generous", val: 110 }
              ].map((sp) => (
                <button
                  key={sp.name}
                  type="button"
                  onClick={() => setSigSpacing(sp.val)}
                  className={`px-2.5 py-1 rounded font-bold text-[9px] cursor-pointer transition ${
                    sigSpacing === sp.val 
                      ? "bg-slate-900 text-white shadow-2xs" 
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {sp.name}
                </button>
              ))}
            </div>
          </div>

          {/* Signature Grid Alignment Placement */}
          <div className="space-y-1">
            <span className="block font-bold text-slate-400 uppercase text-[9px] font-mono">Signature Position (X)</span>
            <div className="flex bg-white rounded-lg border border-slate-200 p-0.5 shadow-2xs">
              {[
                { name: "Spread", val: "space-between" },
                { name: "Left Align", val: "flex-start" },
                { name: "Centered", val: "center" },
                { name: "Right Align", val: "flex-end" }
              ].map((al) => (
                <button
                  key={al.name}
                  type="button"
                  onClick={() => setSigAlignment(al.val)}
                  className={`px-2.5 py-1 rounded font-bold text-[9px] cursor-pointer transition ${
                    sigAlignment === al.val 
                      ? "bg-slate-900 text-white shadow-2xs" 
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {al.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* PRINT PORTRAIT VIEW CONTAINER */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-100 print-content-scroll">
          <div 
            className="bg-white shadow-md mx-auto text-slate-800 printable-content-a4 border border-slate-200/50"
            style={{
              width: "210mm",
              minHeight: "297mm",
              padding: "20mm 15mm",
              position: "relative",
              boxSizing: "border-box"
            }}
          >
            {/* Watermark Stamp Overlay */}
            {watermarkState !== "NONE" && (
              <div 
                className="absolute select-none pointer-events-none text-center font-mono opacity-[0.06] print:opacity-[0.05] uppercase tracking-widest leading-none z-0"
                style={{
                  top: "45%",
                  left: "50%",
                  transform: "translate(-50%, -50%) rotate(-35deg)",
                  fontSize: watermarkState === "OFFICIAL" ? "100px" : "110px",
                  fontWeight: 900,
                  whiteSpace: "nowrap",
                  color: watermarkState === "OFFICIAL" ? "#10b981" : "#f43f5e",
                  border: `12px double ${watermarkState === "OFFICIAL" ? "#10b981" : "#f43f5e"}`,
                  padding: "16px 40px",
                  borderRadius: "24px",
                  letterSpacing: "0.4rem"
                }}
              >
                {watermarkState}
              </div>
            )}

            {/* Inner Content Component Wrapper */}
            <div className="relative z-10">
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

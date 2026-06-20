import React, { useEffect, useRef, useState } from "react";
import { Html5QrcodeScanner } from "html5-qrcode";

interface BarcodeScannerProps {
  onScan: (code: string) => void;
  onClose: () => void;
}

export function BarcodeScanner({ onScan, onClose }: BarcodeScannerProps) {
  const [error, setError] = useState<string>("");

  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      "qr-reader",
      { fps: 10, qrbox: { width: 250, height: 150 }, rememberLastUsedCamera: true },
      /* verbose= */ false
    );

    scanner.render(
      (decodedText) => {
        scanner.clear().catch(console.error);
        onScan(decodedText);
      },
      (errorMessage) => {
        // We usually don't display error to UI on every missed frame, just on start failure
        console.log(errorMessage);
      }
    );

    return () => {
      scanner.clear().catch(console.error);
    };
  }, [onScan]);

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex justify-center items-center p-4 z-[9999]">
      <div className="bg-white rounded-lg p-6 max-w-sm w-full shadow-2xl relative flex flex-col items-center">
        <h3 className="font-bold text-slate-800 mb-4 text-center">Scan Barcode / QR Code</h3>
        <div id="qr-reader" className="w-full text-center"></div>
        {error && <p className="text-red-500 text-xs mt-2">{error}</p>}
        <button
          onClick={onClose}
          className="mt-6 px-4 py-2 bg-slate-200 text-slate-800 rounded font-bold hover:bg-slate-300 w-full"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

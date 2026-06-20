import React from 'react';
import { ERPDataState } from '../utils/excelExporter';
import { X } from 'lucide-react';

interface KPIDrillDownModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  data: any[];
  columns: { header: string, accessor: (item: any) => React.ReactNode }[];
}

export const KPIDrillDownModal: React.FC<KPIDrillDownModalProps> = ({ isOpen, onClose, title, data, columns }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[80vh] flex flex-col">
        <div className="p-4 border-b flex justify-between items-center">
          <h2 className="text-lg font-bold text-slate-800">{title}</h2>
          <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto flex-1">
          <table className="min-w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px]">
              <tr>
                {columns.map((col, i) => <th key={i} className="px-4 py-2">{col.header}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y text-slate-700">
              {data.map((item, i) => (
                <tr key={i} className="hover:bg-slate-50">
                  {columns.map((col, j) => <td key={j} className="px-4 py-2 font-mono">{col.accessor(item)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

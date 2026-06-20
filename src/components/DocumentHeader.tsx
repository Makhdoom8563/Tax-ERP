import React from 'react';
import CompanyLogo from './CompanyLogo';
import { getCompanyBranding } from '../utils/branding-utils';

interface DocumentHeaderProps {
  settings: {
    companyName: string;
    address: string;
    phone: string;
    logoDataUrl?: string;
  };
  children?: React.ReactNode;
  showBorder?: boolean;
}

export const DocumentHeader: React.FC<DocumentHeaderProps> = ({ settings, children, showBorder = true }) => {
  return (
    <div className={`flex items-start justify-between gap-4 w-full ${showBorder ? 'border-b pb-6 mb-6' : ''} print-header`}>
      <div className="flex items-center gap-4">
        <CompanyLogo className="h-16" logoDataUrl={settings.logoDataUrl} />
        <div className="flex flex-col">
          <h1 className="text-2xl font-bold text-slate-900">{settings.companyName}</h1>
          <p className="text-sm text-slate-600">{settings.address}</p>
          <p className="text-sm text-slate-600 font-mono">Tel: {settings.phone}</p>
        </div>
      </div>
      {children}
    </div>
  );
};

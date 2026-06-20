/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SystemSettings, Party, Product, Invoice, Quotation, DeliveryNote, ReceiptPayment, Purchase, StockMovement, JournalEntry, AuditLog, User, SystemConfigLog, RecurringInvoice } from "../types";

export interface ERPDataState {
  settings: SystemSettings;
  users: User[];
  parties: Party[];
  products: Product[];
  invoices: Invoice[];
  quotations: Quotation[];
  deliveryNotes: DeliveryNote[];
  receipts: ReceiptPayment[];
  purchases: Purchase[];
  stockMovements: StockMovement[];
  journalEntries: JournalEntry[];
  recurringInvoices: RecurringInvoice[];
  auditLogs: AuditLog[];
  configLogs: SystemConfigLog[];
}

function escapeXML(str: string | undefined | null): string {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function exportERPToExcelXML(state: ERPDataState): string {
  const {
    settings,
    parties,
    products,
    invoices,
    quotations,
    deliveryNotes,
    receipts,
    purchases,
    stockMovements,
    journalEntries,
    auditLogs
  } = state;

  // Header and styling templates
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
  <DocumentProperties xmlns="urn:schemas-microsoft-com:office:office">
    <Author>Khawaja Pack ERP System</Author>
    <LastAuthor>Khawaja Pack Accountant</LastAuthor>
    <Created>${escapeXML(new Date().toISOString())}</Created>
    <Company>Khawaja Pack</Company>
    <Version>16.00</Version>
  </DocumentProperties>
  <OfficeDocumentSettings xmlns="urn:schemas-microsoft-com:office:office">
    <AllowPNG/>
  </OfficeDocumentSettings>
  <ExcelWorkbook xmlns="urn:schemas-microsoft-com:office:excel">
    <WindowHeight>11640</WindowHeight>
    <WindowWidth>25020</WindowWidth>
    <WindowTopX>0</WindowTopX>
    <WindowTopY>0</WindowTopY>
    <ProtectStructure>False</ProtectStructure>
    <ProtectWindows>False</ProtectWindows>
  </ExcelWorkbook>
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Alignment ss:Vertical="Bottom"/>
      <Borders/>
      <Font ss:FontName="Segoe UI" x:Family="Swiss" ss:Size="10" ss:Color="#333333"/>
      <Interior/>
      <NumberFormat/>
      <Protection/>
    </Style>
    <Style ss:ID="TitleBar">
      <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#1B365D"/>
      </Borders>
      <Font ss:FontName="Segoe UI" ss:Bold="1" ss:Size="14" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#1B365D" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="TableHead">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
      <Borders>
        <Border ss:Position="All" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#D2D6DC"/>
      </Borders>
      <Font ss:FontName="Segoe UI" ss:Bold="1" ss:Size="10" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#2A5C91" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="TableHeadAccent">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
      <Borders>
        <Border ss:Position="All" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#D2D6DC"/>
      </Borders>
      <Font ss:FontName="Segoe UI" ss:Bold="1" ss:Size="10" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#D97706" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="CellLeft">
      <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
      <Borders>
        <Border ss:Position="All" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E5E7EB"/>
      </Borders>
      <Font ss:FontName="Segoe UI" ss:Size="9"/>
    </Style>
    <Style ss:ID="CellLeftBold">
      <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
      <Borders>
        <Border ss:Position="All" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#D2D6DC"/>
      </Borders>
      <Font ss:FontName="Segoe UI" ss:Bold="1" ss:Size="9"/>
      <Interior ss:Color="#F9FAFB" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="CellCenter">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Borders>
        <Border ss:Position="All" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E5E7EB"/>
      </Borders>
      <Font ss:FontName="Segoe UI" ss:Size="9"/>
    </Style>
    <Style ss:ID="CellRightFormat">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <Borders>
        <Border ss:Position="All" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E5E7EB"/>
      </Borders>
      <Font ss:FontName="Segoe UI" ss:Size="9"/>
      <NumberFormat ss:Format="#,##0"/>
    </Style>
    <Style ss:ID="CellRightFormatBold">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <Borders>
        <Border ss:Position="All" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#D2D6DC"/>
      </Borders>
      <Font ss:FontName="Segoe UI" ss:Bold="1" ss:Size="9"/>
      <Interior ss:Color="#F9FAFB" ss:Pattern="Solid"/>
      <NumberFormat ss:Format="#,##0"/>
    </Style>
    <Style ss:ID="CellSummary">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <Borders>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#4B5563"/>
        <Border ss:Position="Bottom" ss:LineStyle="Double" ss:Weight="3" ss:Color="#4B5563"/>
      </Borders>
      <Font ss:FontName="Segoe UI" ss:Bold="1" ss:Size="10" ss:Color="#1B365D"/>
      <Interior ss:Color="#EFF6FF" ss:Pattern="Solid"/>
      <NumberFormat ss:Format="#,##0.00"/>
    </Style>
    <Style ss:ID="KPIBlock">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
      <Borders>
        <Border ss:Position="All" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#1B365D"/>
      </Borders>
      <Font ss:FontName="Segoe UI" ss:Bold="1" ss:Size="11" ss:Color="#1B365D"/>
      <Interior ss:Color="#EEF2F6" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="KPILabel">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Segoe UI" ss:Size="9" ss:Color="#475569"/>
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
    </Style>
  </Styles>
`;

  // SHEET 1: DASHBOARD AND KPIS
  xml += `  <Worksheet ss:Name="Overview_Dashboard">
    <Table ss:ExpandedColumnCount="12" ss:ExpandedRowCount="25" x:FullColumns="1" x:FullRows="1" ss:DefaultRowHeight="18">
      <Column ss:AutoFitWidth="0" ss:Width="30"/>
      <Column ss:AutoFitWidth="0" ss:Width="170"/>
      <Column ss:AutoFitWidth="0" ss:Width="110"/>
      <Column ss:AutoFitWidth="0" ss:Width="110"/>
      <Column ss:AutoFitWidth="0" ss:Width="30"/>
      <Column ss:AutoFitWidth="0" ss:Width="160"/>
      <Column ss:AutoFitWidth="0" ss:Width="110"/>
      <Column ss:AutoFitWidth="0" ss:Width="110"/>
      <Column ss:AutoFitWidth="0" ss:Width="30"/>
      
      <Row ss:Index="2" ss:Height="30" ss:StyleID="TitleBar">
        <Cell ss:Index="2" ss:MergeAcross="6"><Data ss:Type="String"> KHAWAJA PACK ERP - CONVERSATIONAL INTERACTIVE DASHBOARD SUMMARY</Data></Cell>
      </Row>
      <Row ss:Height="12"></Row>
      
      <!-- KPI Row 1 -->
      <Row ss:Height="22">
        <Cell ss:Index="2" ss:StyleID="KPILabel"><Data ss:Type="String">TOTAL INVOICED REVENUE (GST Inc.)</Data></Cell>
        <Cell ss:StyleID="KPILabel"><Data ss:Type="String">TOTAL GST COLLECTED (18%)</Data></Cell>
        <Cell ss:StyleID="KPILabel"><Data ss:Type="String">TOTAL OUTSTANDING (A/R)</Data></Cell>
        <Cell ss:Index="6" ss:StyleID="KPILabel"><Data ss:Type="String">TOTAL PURCHASES BILLS</Data></Cell>
        <Cell ss:StyleID="KPILabel"><Data ss:Type="String">TOTAL OUTSTANDING AP (Creditors)</Data></Cell>
        <Cell ss:StyleID="KPILabel"><Data ss:Type="String">PENDING WHT SCR-A</Data></Cell>
      </Row>
      <Row ss:Height="28">
        <Cell ss:Index="2" ss:StyleID="KPIBlock" ss:Formula="=SUM(DB_Invoices!G:G)"><Data ss:Type="Number">0</Data></Cell>
        <Cell ss:StyleID="KPIBlock" ss:Formula="=SUM(DB_Invoices!E:E)"><Data ss:Type="Number">0</Data></Cell>
        <Cell ss:StyleID="KPIBlock" ss:Formula="=SUM(DB_Invoices!G:G)-SUM(DB_Invoices!J:J)"><Data ss:Type="Number">0</Data></Cell>
        <Cell ss:Index="6" ss:StyleID="KPIBlock" ss:Formula="=SUM(DB_Purchases!F:F)"><Data ss:Type="Number">0</Data></Cell>
        <Cell ss:StyleID="KPIBlock" ss:Formula="=SUM(DB_Purchases!F:F)-SUM(DB_Purchases!G:G)"><Data ss:Type="Number">0</Data></Cell>
        <Cell ss:StyleID="KPIBlock" ss:Formula="=SUMIF(DB_Invoices!I:I,&quot;PENDING&quot;,DB_Invoices!H:H)"><Data ss:Type="Number">0</Data></Cell>
      </Row>
      
      <Row ss:Height="20"></Row>

      <!-- KPI Row 2 -->
      <Row ss:Height="22">
        <Cell ss:Index="2" ss:StyleID="KPILabel"><Data ss:Type="String">TOTAL CASH BANK BALANCES</Data></Cell>
        <Cell ss:StyleID="KPILabel"><Data ss:Type="String">TOTAL ESTIMATED STOCK VALUE</Data></Cell>
        <Cell ss:StyleID="KPILabel"><Data ss:Type="String">CLEARED WHT SCR-A/B</Data></Cell>
        <Cell ss:Index="6" ss:StyleID="KPILabel"><Data ss:Type="String">FISCAL YEAR</Data></Cell>
        <Cell ss:StyleID="KPILabel"><Data ss:Type="String">GST STRN NUMBER</Data></Cell>
        <Cell ss:StyleID="KPILabel"><Data ss:Type="String">FBR NTN NUMBER</Data></Cell>
      </Row>
      <Row ss:Height="28">
        <!-- Sum of cash + bank balances (Opening cash + opening bank + debits - credits in journal)-->
        <Cell ss:Index="2" ss:StyleID="KPIBlock" ss:Formula="=4650000+SUMIF(DB_Journal!E:E,&quot;CASH&quot;,DB_Journal!F:F)-SUMIF(DB_Journal!E:E,&quot;CASH&quot;,DB_Journal!G:G)+SUMIF(DB_Journal!E:E,&quot;BANK&quot;,DB_Journal!F:F)-SUMIF(DB_Journal!E:E,&quot;BANK&quot;,DB_Journal!G:G)"><Data ss:Type="Number">0</Data></Cell>
        <Cell ss:StyleID="KPIBlock" ss:Formula="=SUM(DB_Products!H:H)"><Data ss:Type="Number">0</Data></Cell>
        <Cell ss:StyleID="KPIBlock" ss:Formula="=SUMIF(DB_Invoices!I:I,&quot;CLEARED&quot;,DB_Invoices!H:H)+SUMIF(DB_Invoices!I:I,&quot;DEDUCTED&quot;,DB_Invoices!H:H)"><Data ss:Type="Number">0</Data></Cell>
        <Cell ss:Index="6" ss:StyleID="KPIBlock"><Data ss:Type="String">${escapeXML(settings.fiscalYear)}</Data></Cell>
        <Cell ss:StyleID="KPIBlock"><Data ss:Type="String">${escapeXML(settings.strn)}</Data></Cell>
        <Cell ss:StyleID="KPIBlock"><Data ss:Type="String">${escapeXML(settings.ntn)}</Data></Cell>
      </Row>

      <Row ss:Height="30"></Row>
      <Row ss:Height="20" ss:StyleID="TitleBar">
        <Cell ss:Index="2" ss:MergeAcross="6"><Data ss:Type="String"> QUICK REFERENCE SUMMARY METRICS &amp; RATIOS</Data></Cell>
      </Row>
      <Row ss:Height="10"></Row>
      <Row ss:Height="18">
        <Cell ss:Index="2" ss:StyleID="CellLeftBold"><Data ss:Type="String">Total Number of Customers / Supporters</Data></Cell>
        <Cell ss:StyleID="CellRightFormatBold" ss:Formula="=COUNTA(DB_Parties!A:A)-1"><Data ss:Type="Number">0</Data></Cell>
        <Cell ss:Index="5" ss:StyleID="CellLeftBold"><Data ss:Type="String">Total Dynamic Products Listed</Data></Cell>
        <Cell ss:StyleID="CellRightFormatBold" ss:Formula="=COUNTA(DB_Products!A:A)-1"><Data ss:Type="Number">0</Data></Cell>
      </Row>
      <Row ss:Height="18">
        <Cell ss:Index="2" ss:StyleID="CellLeftBold"><Data ss:Type="String">Recorded Sales Tax Invoices count</Data></Cell>
        <Cell ss:StyleID="CellRightFormatBold" ss:Formula="=COUNTA(DB_Invoices!A:A)-1"><Data ss:Type="Number">0</Data></Cell>
        <Cell ss:Index="5" ss:StyleID="CellLeftBold"><Data ss:Type="String">Direct Purchases Orders logged</Data></Cell>
        <Cell ss:StyleID="CellRightFormatBold" ss:Formula="=COUNTA(DB_Purchases!A:A)-1"><Data ss:Type="Number">0</Data></Cell>
      </Row>
      <Row ss:Height="18">
        <Cell ss:Index="2" ss:StyleID="CellLeftBold"><Data ss:Type="String">Cleaving Standard Cash in Bank</Data></Cell>
        <Cell ss:StyleID="CellRightFormatBold" ss:Formula="=4500000+SUMIF(DB_Journal!E:E,&quot;BANK&quot;,DB_Journal!F:F)-SUMIF(DB_Journal!E:E,&quot;BANK&quot;,DB_Journal!G:G)"><Data ss:Type="Number">0</Data></Cell>
        <Cell ss:Index="5" ss:StyleID="CellLeftBold"><Data ss:Type="String">Direct Vault Cash Account</Data></Cell>
        <Cell ss:StyleID="CellRightFormatBold" ss:Formula="=150000+SUMIF(DB_Journal!E:E,&quot;CASH&quot;,DB_Journal!F:F)-SUMIF(DB_Journal!E:E,&quot;CASH&quot;,DB_Journal!G:G)"><Data ss:Type="Number">0</Data></Cell>
      </Row>
    </Table>
    <WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">
      <Selected/>
      <ProtectObjects>False</ProtectObjects>
      <ProtectScenarios>False</ProtectScenarios>
    </WorksheetOptions>
  </Worksheet>
`;

  // SHEET 2: SETTINGS
  xml += `  <Worksheet ss:Name="DB_Settings">
    <Table ss:ExpandedColumnCount="5" ss:ExpandedRowCount="25" x:FullColumns="1" x:FullRows="1" ss:DefaultRowHeight="16">
      <Column ss:Width="180"/>
      <Column ss:Width="300"/>
      <Row ss:Height="24" ss:StyleID="TitleBar">
        <Cell><Data ss:Type="String">SYSTEM PARAMETERS</Data></Cell>
        <Cell><Data ss:Type="String">CONFIGURED VALUES</Data></Cell>
      </Row>
      <Row><Cell ss:StyleID="CellLeftBold"><Data ss:Type="String">Company Name</Data></Cell><Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(settings.companyName)}</Data></Cell></Row>
      <Row><Cell ss:StyleID="CellLeftBold"><Data ss:Type="String">STRN Number</Data></Cell><Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(settings.strn)}</Data></Cell></Row>
      <Row><Cell ss:StyleID="CellLeftBold"><Data ss:Type="String">NTN Number</Data></Cell><Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(settings.ntn)}</Data></Cell></Row>
      <Row><Cell ss:StyleID="CellLeftBold"><Data ss:Type="String">Business Address</Data></Cell><Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(settings.address)}</Data></Cell></Row>
      <Row><Cell ss:StyleID="CellLeftBold"><Data ss:Type="String">Contact Lines</Data></Cell><Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(settings.phone)}</Data></Cell></Row>
      <Row><Cell ss:StyleID="CellLeftBold"><Data ss:Type="String">Corporate Bank Title</Data></Cell><Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(settings.bankName)}</Data></Cell></Row>
      <Row><Cell ss:StyleID="CellLeftBold"><Data ss:Type="String">Account Title</Data></Cell><Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(settings.accountTitle)}</Data></Cell></Row>
      <Row><Cell ss:StyleID="CellLeftBold"><Data ss:Type="String">Account Account No.</Data></Cell><Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(settings.accountNumber)}</Data></Cell></Row>
      <Row><Cell ss:StyleID="CellLeftBold"><Data ss:Type="String">IBAN Standard Code</Data></Cell><Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(settings.iban)}</Data></Cell></Row>
      <Row><Cell ss:StyleID="CellLeftBold"><Data ss:Type="String">Base VAT / GST (%)</Data></Cell><Cell ss:StyleID="CellLeft"><Data ss:Type="Number">${settings.gstRate}</Data></Cell></Row>
      <Row><Cell ss:StyleID="CellLeftBold"><Data ss:Type="String">Base WHT Tax Rate (%)</Data></Cell><Cell ss:StyleID="CellLeft"><Data ss:Type="Number">${settings.whtRate}</Data></Cell></Row>
      <Row><Cell ss:StyleID="CellLeftBold"><Data ss:Type="String">Fiscal Calendar Year</Data></Cell><Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(settings.fiscalYear)}</Data></Cell></Row>
      <Row><Cell ss:StyleID="CellLeftBold"><Data ss:Type="String">Base Sales Currency</Data></Cell><Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(settings.currency)}</Data></Cell></Row>
      <Row><Cell ss:StyleID="CellLeftBold"><Data ss:Type="String">Invoice Prefix Setup</Data></Cell><Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(settings.invoicePrefix)}</Data></Cell></Row>
      <Row><Cell ss:StyleID="CellLeftBold"><Data ss:Type="String">Receipt Prefix Setup</Data></Cell><Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(settings.receiptPrefix)}</Data></Cell></Row>
      <Row><Cell ss:StyleID="CellLeftBold"><Data ss:Type="String">Quotation Prefix Setup</Data></Cell><Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(settings.quotationPrefix)}</Data></Cell></Row>
      <Row><Cell ss:StyleID="CellLeftBold"><Data ss:Type="String">Delivery Note Prefix Setup</Data></Cell><Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(settings.deliveryNotePrefix)}</Data></Cell></Row>
      <Row><Cell ss:StyleID="CellLeftBold"><Data ss:Type="String">Local Backup Directive</Data></Cell><Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(settings.backupFolder)}</Data></Cell></Row>
    </Table>
  </Worksheet>
`;

  // SHEET 3: PARTIES (Customers/Suppliers)
  xml += `  <Worksheet ss:Name="DB_Parties">
    <Table ss:ExpandedColumnCount="18" ss:ExpandedRowCount="${parties.length + 5}" x:FullColumns="1" x:FullRows="1" ss:DefaultRowHeight="16">
      <Column ss:Width="80"/>
      <Column ss:Width="60"/>
      <Column ss:Width="180"/>
      <Column ss:Width="150"/>
      <Column ss:Width="100"/>
      <Column ss:Width="100"/>
      <Column ss:Width="100"/>
      <Column ss:Width="120"/>
      <Column ss:Width="80"/>
      <Column ss:Width="80"/>
      <Column ss:Width="80"/>
      <Column ss:Width="100"/>
      <Column ss:Width="100"/>
      <Column ss:Width="100"/>
      <Column ss:Width="120"/>
      <Column ss:Width="100"/>
      <Column ss:Width="60"/>
      <Column ss:Width="140"/>
      
      <Row ss:Height="24">
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Entity Code</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Type</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Corporate Name</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Trade / Brand Name</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Primary Contact</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Mobile No</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">WhatsApp</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Email Address</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">City</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Country</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">National NTN</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Sales Tax STRN</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Credit Limit</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Payment Terms</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Opening Balance</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Opening WHT</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Status</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Operational Notes</Data></Cell>
      </Row>
`;
  parties.forEach(p => {
    xml += `      <Row>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(p.code)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(p.type)}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(p.name)}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(p.businessName)}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(p.contactPerson)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(p.mobile)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(p.whatsApp)}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(p.email)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(p.city)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(p.country)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(p.ntn)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(p.strn)}</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${p.creditLimit}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(p.paymentTerms)}</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${p.openingBalance}</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${p.openingWht}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(p.status)}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(p.remarks)}</Data></Cell>
      </Row>\n`;
  });
  xml += `    </Table>
  </Worksheet>
`;

  // SHEET 4: PRODUCTS
  xml += `  <Worksheet ss:Name="DB_Products">
    <Table ss:ExpandedColumnCount="15" ss:ExpandedRowCount="${products.length + 5}" x:FullColumns="1" x:FullRows="1" ss:DefaultRowHeight="16">
      <Column ss:Width="100"/>
      <Column ss:Width="250"/>
      <Column ss:Width="100"/>
      <Column ss:Width="60"/>
      <Column ss:Width="80"/>
      <Column ss:Width="90"/>
      <Column ss:Width="90"/>
      <Column ss:Width="70"/>
      <Column ss:Width="110"/>
      <Column ss:Width="90"/>
      <Column ss:Width="90"/>
      <Column ss:Width="90"/>
      <Column ss:Width="90"/>
      <Column ss:Width="80"/>
      
      <Row ss:Height="24">
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Item Code</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Item Description</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Category</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Unit</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">HS Code</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Purchase Rate</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Sale Rate</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">VAT Rate %</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Barcode</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Opening Stock Qty</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Current Qty</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Min Stock Level</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Reorder Level</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Status</Data></Cell>
      </Row>
`;
  products.forEach(prod => {
    xml += `      <Row>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(prod.itemCode)}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(prod.description)}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(prod.category)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(prod.unit)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(prod.hsCode)}</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${prod.purchaseRate}</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${prod.saleRate}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${prod.gstRate}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(prod.barcode)}</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${prod.openingStock}</Data></Cell>
        <!-- Excel Real Formula for live inventory calculation based on DB_StockMovements -->
        <Cell ss:StyleID="CellRightFormatBold" ss:Formula="=RC[-1]+SUMIFS(DB_StockMovements!F:F,DB_StockMovements!B:B,RC[-10],DB_StockMovements!D:D,&quot;STOCK_IN&quot;)+SUMIFS(DB_StockMovements!F:F,DB_StockMovements!B:B,RC[-10],DB_StockMovements!D:D,&quot;ADJUSTMENT&quot;)-SUMIFS(DB_StockMovements!F:F,DB_StockMovements!B:B,RC[-10],DB_StockMovements!D:D,&quot;STOCK_OUT&quot;)"><Data ss:Type="Number">0</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${prod.minimumStock}</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${prod.reorderLevel}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(prod.status)}</Data></Cell>
      </Row>\n`;
  });
  xml += `    </Table>
  </Worksheet>
`;

  // SHEET 5: INVOICES
  xml += `  <Worksheet ss:Name="DB_Invoices">
    <Table ss:ExpandedColumnCount="15" ss:ExpandedRowCount="${invoices.length + 5}" x:FullColumns="1" x:FullRows="1" ss:DefaultRowHeight="16">
      <Column ss:Width="110"/>
      <Column ss:Width="80"/>
      <Column ss:Width="80"/>
      <Column ss:Width="180"/>
      <Column ss:Width="100"/>
      <Column ss:Width="100"/>
      <Column ss:Width="100"/>
      <Column ss:Width="100"/>
      <Column ss:Width="100"/>
      <Column ss:Width="100"/>
      <Column ss:Width="100"/>
      <Column ss:Width="110"/>
      <Column ss:Width="100"/>
      
      <Row ss:Height="24">
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Invoice No.</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Date</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Client Code</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Customer Executive</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">GST STRN</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Taxable Subtotal</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">GST Tax (18%)</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Grand Total</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">WHT Deductible</Data></Cell>
        <Cell ss:StyleID="TableHeadAccent"><Data ss:Type="String">WHT Status</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Paid In Cash/Bk</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Receipt Status</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">WHT Cert Code</Data></Cell>
      </Row>
`;
  invoices.forEach(inv => {
    xml += `      <Row>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(inv.invoiceNumber)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(inv.invoiceDate)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(inv.customerCode)}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(inv.customerName)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(inv.strn)}</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${inv.subtotal - inv.discount}</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${inv.gstAmount}</Data></Cell>
        <Cell ss:StyleID="CellRightFormatBold"><Data ss:Type="Number">${inv.total}</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${inv.whtAmount}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(inv.whtStatus)}</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${inv.amountPaid}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(inv.status)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(inv.whtCertificateNo || "N/A")}</Data></Cell>
      </Row>\n`;
  });
  xml += `    </Table>
  </Worksheet>
`;

  // SHEET 6: RECEIPTS & PAYMENTS
  xml += `  <Worksheet ss:Name="DB_Receipts">
    <Table ss:ExpandedColumnCount="10" ss:ExpandedRowCount="${receipts.length + 5}" x:FullColumns="1" x:FullRows="1" ss:DefaultRowHeight="16">
      <Column ss:Width="110"/>
      <Column ss:Width="80"/>
      <Column ss:Width="80"/>
      <Column ss:Width="180"/>
      <Column ss:Width="100"/>
      <Column ss:Width="90"/>
      <Column ss:Width="110"/>
      <Column ss:Width="110"/>
      <Column ss:Width="250"/>
      
      <Row ss:Height="24">
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Voucher No.</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Date</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Party Code</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Organization Name</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Type</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Paid Mode</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Cheque / Ref No.</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Net Paid / Recv</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Remarks</Data></Cell>
      </Row>
`;
  receipts.forEach(rec => {
    xml += `      <Row>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(rec.voucherNumber)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(rec.voucherDate)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(rec.partyCode)}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(rec.partyName)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(rec.type)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(rec.paymentMode)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(rec.referenceNo)}</Data></Cell>
        <Cell ss:StyleID="CellRightFormatBold"><Data ss:Type="Number">${rec.amount}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(rec.remarks)}</Data></Cell>
      </Row>\n`;
  });
  xml += `    </Table>
  </Worksheet>
`;

  // SHEET 7: PURCHASES
  xml += `  <Worksheet ss:Name="DB_Purchases">
    <Table ss:ExpandedColumnCount="10" ss:ExpandedRowCount="${purchases.length + 5}" x:FullColumns="1" x:FullRows="1" ss:DefaultRowHeight="16">
      <Column ss:Width="110"/>
      <Column ss:Width="80"/>
      <Column ss:Width="80"/>
      <Column ss:Width="180"/>
      <Column ss:Width="100"/>
      <Column ss:Width="100"/>
      <Column ss:Width="100"/>
      <Column ss:Width="100"/>
      <Column ss:Width="180"/>
      
      <Row ss:Height="24">
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Purchase Ref</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Bill Date</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Supplier Code</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Supplier Name</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Subtotal</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Input VAT</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Total Payable</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Amount Settled</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Particulars</Data></Cell>
      </Row>
`;
  purchases.forEach(p => {
    xml += `      <Row>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(p.purchaseNumber)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(p.purchaseDate)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(p.supplierCode)}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(p.supplierName)}</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${p.subtotal}</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${p.gstAmount}</Data></Cell>
        <Cell ss:StyleID="CellRightFormatBold"><Data ss:Type="Number">${p.total}</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${p.amountPaid}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(p.remarks)}</Data></Cell>
      </Row>\n`;
  });
  xml += `    </Table>
  </Worksheet>
`;

  // SHEET 8: STOCK MOVEMENTS
  xml += `  <Worksheet ss:Name="DB_StockMovements">
    <Table ss:ExpandedColumnCount="9" ss:ExpandedRowCount="${stockMovements.length + 5}" x:FullColumns="1" x:FullRows="1" ss:DefaultRowHeight="16">
      <Column ss:Width="110"/>
      <Column ss:Width="100"/>
      <Column ss:Width="80"/>
      <Column ss:Width="90"/>
      <Column ss:Width="110"/>
      <Column ss:Width="80"/>
      <Column ss:Width="80"/>
      <Column ss:Width="110"/>
      <Column ss:Width="200"/>
      
      <Row ss:Height="24">
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Movement ID</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Item Code</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Date</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Movement Type</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Ref Code / Voucher</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Quantity</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Rate (PKR)</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Valuation Base</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Item Narrative</Data></Cell>
      </Row>
`;
  stockMovements.forEach(m => {
    xml += `      <Row>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(m.id)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(m.itemCode)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(m.date)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(m.type)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(m.referenceNo)}</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${m.quantity}</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${m.rate}</Data></Cell>
        <Cell ss:StyleID="CellRightFormatBold"><Data ss:Type="Number">${m.totalValue}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(m.remarks)}</Data></Cell>
      </Row>\n`;
  });
  xml += `    </Table>
  </Worksheet>
`;

  // SHEET 9: GENERAL LEDGER JOURNAL ENTRIES
  xml += `  <Worksheet ss:Name="DB_Journal">
    <Table ss:ExpandedColumnCount="9" ss:ExpandedRowCount="${journalEntries.length + 5}" x:FullColumns="1" x:FullRows="1" ss:DefaultRowHeight="16">
      <Column ss:Width="80"/>
      <Column ss:Width="80"/>
      <Column ss:Width="100"/>
      <Column ss:Width="200"/>
      <Column ss:Width="110"/>
      <Column ss:Width="100"/>
      <Column ss:Width="100"/>
      <Column ss:Width="250"/>
      
      <Row ss:Height="24">
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Entry ID</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Booking Date</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Voucher Ref No.</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Account Title</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Account Class</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Debit (PKR)</Data></Cell>
        <Cell ss:StyleID="TableHeadAccent"><Data ss:Type="String">Credit (PKR)</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Ledger Narrative Details</Data></Cell>
      </Row>
`;
  journalEntries.forEach(j => {
    xml += `      <Row>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(j.id)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(j.date)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(j.referenceNo)}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(j.accountName)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(j.accountType)}</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${j.debit}</Data></Cell>
        <Cell ss:StyleID="CellRightFormat"><Data ss:Type="Number">${j.credit}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(j.description)}</Data></Cell>
      </Row>\n`;
  });
  xml += `    </Table>
  </Worksheet>
`;

  // SHEET 10: AUDIT LOGS
  xml += `  <Worksheet ss:Name="AuditLog">
    <Table ss:ExpandedColumnCount="6" ss:ExpandedRowCount="${auditLogs.length + 5}" x:FullColumns="1" x:FullRows="1" ss:DefaultRowHeight="16">
      <Column ss:Width="80"/>
      <Column ss:Width="150"/>
      <Column ss:Width="120"/>
      <Column ss:Width="180"/>
      <Column ss:Width="350"/>
      
      <Row ss:Height="24">
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Log ID</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Timestamp</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">User Identity</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Action Performed</Data></Cell>
        <Cell ss:StyleID="TableHead"><Data ss:Type="String">Detailed Audit Log Trail</Data></Cell>
      </Row>
`;
  auditLogs.forEach(l => {
    xml += `      <Row>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(l.id)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXML(l.timestamp)}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(l.user)}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(l.action)}</Data></Cell>
        <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(l.details)}</Data></Cell>
      </Row>\n`;
  });
  xml += `    </Table>
  </Worksheet>
</Workbook>`;

  return xml;
}

export function exportToExcel(data: any[][], fileName: string, sheetName: string) {
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="${escapeXML(sheetName)}">
    <Table>
      ${data.map(row => `
        <Row>${row.map(cell => `<Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXML(String(cell))}</Data></Cell>`).join('')}</Row>
      `).join('')}
    </Table>
  </Worksheet>
</Workbook>`;

  const blob = new Blob([xml], { type: "application/vnd.ms-excel;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${fileName}.xls`;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportERPToSpreadsheet(state: ERPDataState) {
  const xml = exportERPToExcelXML(state);
  const blob = new Blob([xml], { type: "application/vnd.ms-excel;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `KhawajaPack_ERP_Data_${new Date().toISOString().split('T')[0]}.xls`;
  link.click();
  URL.revokeObjectURL(url);
}


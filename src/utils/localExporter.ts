/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import jsPDF from "jspdf";
import "jspdf-autotable";
import { Party, Product, Invoice } from "../types";

// Helper to escape CSV values
function escapeCSV(value: any): string {
  if (value === undefined || value === null) return "";
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// Download file helper
function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Helper to escape XML for Excel format
function escapeXML(str: string | undefined | null): string {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// Single sheet Excel XML template generator
function generateExcelXML(sheetName: string, headers: string[], rows: any[][]): string {
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Alignment ss:Vertical="Bottom"/>
      <Borders/>
      <Font ss:FontName="Calibri" x:Family="Swiss" ss:Size="11" ss:Color="#000000"/>
      <Interior/>
      <NumberFormat/>
      <Protection/>
    </Style>
    <Style ss:ID="HeaderStyle">
      <Font ss:FontName="Calibri" x:Family="Swiss" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#1E3A8A" ss:Pattern="Solid"/>
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
    </Style>
    <Style ss:ID="BoldCell">
      <Font ss:FontName="Calibri" x:Family="Swiss" ss:Size="11" ss:Bold="1"/>
    </Style>
  </Styles>
  <Worksheet ss:Name="${sheetName}">
    <Table>
      <Row ss:Height="25">`;
  
  // Headers
  headers.forEach(h => {
    xml += `        <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">${escapeXML(h)}</Data></Cell>\n`;
  });
  xml += `      </Row>\n`;

  // Rows
  rows.forEach(row => {
    xml += `      <Row ss:Height="20">`;
    row.forEach(val => {
      const isNum = typeof val === "number";
      const valType = isNum ? "Number" : "String";
      xml += `        <Cell><Data ss:Type="${valType}">${escapeXML(String(val ?? ""))}</Data></Cell>`;
    });
    xml += `      </Row>\n`;
  });

  xml += `    </Table>
  </Worksheet>
</Workbook>`;
  return xml;
}

// 1. Export Parties List
export function exportPartiesList(parties: Party[], format: "CSV" | "PDF" | "EXCEL") {
  const headers = ["Party Code", "Name", "Business Title", "Type", "Contact Mobile", "Address", "FBR NTN", "FBR STRN", "Credit Limit", "Payment Terms", "Opening Balance", "Status"];
  
  const mappedRows = parties.map(p => [
    p.code,
    p.name,
    p.businessName,
    p.type,
    p.mobile,
    p.address,
    p.ntn,
    p.strn,
    p.creditLimit,
    p.paymentTerms,
    p.openingBalance,
    p.status
  ]);

  const filenameDate = new Date().toISOString().split("T")[0];

  if (format === "CSV") {
    let csvContent = "\uFEFF" + headers.join(",") + "\n";
    mappedRows.forEach(row => {
      csvContent += row.map(val => escapeCSV(val)).join(",") + "\n";
    });
    triggerDownload(csvContent, `KhawajaPack_Parties_${filenameDate}.csv`, "text/csv;charset=utf-8;");
  } else if (format === "EXCEL") {
    const excelXML = generateExcelXML("Parties Master", headers, mappedRows);
    triggerDownload(excelXML, `KhawajaPack_Parties_${filenameDate}.xls`, "application/vnd.ms-excel;charset=utf-8;");
  } else if (format === "PDF") {
    const doc = new jsPDF("l", "mm", "a4");
    
    // Header
    doc.setFontSize(16);
    doc.setTextColor(30, 58, 138); // 1e3a8a
    doc.text("Khawaja Pack ERP - Parties Directory List", 14, 15);
    doc.setFontSize(10);
    doc.setTextColor(115, 115, 115);
    doc.text(`Generated Date: ${new Date().toLocaleString()} | Total Records: ${parties.length}`, 14, 21);
    
    (doc as any).autoTable({
      startY: 25,
      head: [headers],
      body: mappedRows,
      theme: "striped",
      headStyles: { fillColor: [30, 58, 138], fontSize: 8 },
      bodyStyles: { fontSize: 7, font: "Helvetica" },
      margin: { left: 10, right: 10 }
    });
    
    doc.save(`KhawajaPack_Parties_${filenameDate}.pdf`);
  }
}

// 2. Export Products List
export function exportProductsList(products: Product[], format: "CSV" | "PDF" | "EXCEL") {
  const headers = ["Item Code", "Description", "Category", "Sales Unit", "HS Code", "Purchase Rate", "Sale Rate", "GST Rate (%)", "Barcode", "Minimum Stock", "Reorder Level", "Status"];
  
  const mappedRows = products.map(p => [
    p.itemCode,
    p.description,
    p.category,
    p.unit,
    p.hsCode,
    p.purchaseRate,
    p.saleRate,
    p.gstRate,
    p.barcode,
    p.minimumStock,
    p.reorderLevel,
    p.status
  ]);

  const filenameDate = new Date().toISOString().split("T")[0];

  if (format === "CSV") {
    let csvContent = "\uFEFF" + headers.join(",") + "\n";
    mappedRows.forEach(row => {
      csvContent += row.map(val => escapeCSV(val)).join(",") + "\n";
    });
    triggerDownload(csvContent, `KhawajaPack_Products_${filenameDate}.csv`, "text/csv;charset=utf-8;");
  } else if (format === "EXCEL") {
    const excelXML = generateExcelXML("Products Master", headers, mappedRows);
    triggerDownload(excelXML, `KhawajaPack_Products_${filenameDate}.xls`, "application/vnd.ms-excel;charset=utf-8;");
  } else if (format === "PDF") {
    const doc = new jsPDF("l", "mm", "a4");
    
    // Header
    doc.setFontSize(16);
    doc.setTextColor(30, 58, 138); // 1e3a8a
    doc.text("Khawaja Pack ERP - Product Inventory Catalog", 14, 15);
    doc.setFontSize(10);
    doc.setTextColor(115, 115, 115);
    doc.text(`Generated Date: ${new Date().toLocaleString()} | Total Records: ${products.length}`, 14, 21);
    
    (doc as any).autoTable({
      startY: 25,
      head: [headers],
      body: mappedRows,
      theme: "striped",
      headStyles: { fillColor: [30, 58, 138], fontSize: 8 },
      bodyStyles: { fontSize: 7, font: "Helvetica" },
      margin: { left: 10, right: 10 }
    });
    
    doc.save(`KhawajaPack_Products_${filenameDate}.pdf`);
  }
}

// 3. Export Invoices List
export function exportInvoicesList(invoices: Invoice[], format: "CSV" | "PDF" | "EXCEL") {
  const headers = ["Invoice Number", "Tax Date", "Customer Code", "Customer Name", "Subtotal", "General Discount", "GST Amount", "Freight charges", "Total Gross", "WHT Deduction", "Net Payable", "Status"];
  
  const mappedRows = invoices.map(inv => [
    inv.invoiceNumber,
    inv.invoiceDate,
    inv.customerCode,
    inv.customerName,
    inv.subtotal,
    inv.discount,
    inv.gstAmount,
    inv.freight,
    inv.total,
    inv.whtAmount,
    inv.netPayable,
    inv.status
  ]);

  const filenameDate = new Date().toISOString().split("T")[0];

  if (format === "CSV") {
    let csvContent = "\uFEFF" + headers.join(",") + "\n";
    mappedRows.forEach(row => {
      csvContent += row.map(val => escapeCSV(val)).join(",") + "\n";
    });
    triggerDownload(csvContent, `KhawajaPack_Invoices_${filenameDate}.csv`, "text/csv;charset=utf-8;");
  } else if (format === "EXCEL") {
    const excelXML = generateExcelXML("Invoices Log", headers, mappedRows);
    triggerDownload(excelXML, `KhawajaPack_Invoices_${filenameDate}.xls`, "application/vnd.ms-excel;charset=utf-8;");
  } else if (format === "PDF") {
    const doc = new jsPDF("l", "mm", "a4");
    
    // Header
    doc.setFontSize(16);
    doc.setTextColor(30, 58, 138); // 1e3a8a
    doc.text("Khawaja Pack ERP - Sales Tax Invoices Registered", 14, 15);
    doc.setFontSize(10);
    doc.setTextColor(115, 115, 115);
    doc.text(`Generated Date: ${new Date().toLocaleString()} | Total Records: ${invoices.length}`, 14, 21);
    
    (doc as any).autoTable({
      startY: 25,
      head: [headers],
      body: mappedRows,
      theme: "striped",
      headStyles: { fillColor: [30, 58, 138], fontSize: 8 },
      bodyStyles: { fontSize: 7, font: "Helvetica" },
      margin: { left: 10, right: 10 }
    });
    
    doc.save(`KhawajaPack_Invoices_${filenameDate}.pdf`);
  }
}

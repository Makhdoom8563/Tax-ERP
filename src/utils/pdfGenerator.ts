/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import { Invoice, Quotation, DeliveryNote, SystemSettings } from "../types";

const primaryColor = [27, 54, 93]; // #1B365D (Navy)
const lightGray = [245, 245, 245];
const borderGray = [220, 220, 220];

export async function generateInvoicePDF(invoice: Invoice, settings: SystemSettings) {
  const doc = new jsPDF("p", "mm", "a4");

  // Premium corporate header banner
  doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.rect(0, 0, 210, 40, "F");

  // Corporate branding details
  doc.setTextColor(255, 255, 255);
  doc.addImage("/logo.jpg", "JPEG", 15, 8, 20, 20);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text(settings.companyName.toUpperCase(), 40, 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const cleanAddress = settings.address || "Small Industrial Estate, Faisalabad, Pakistan";
  doc.text(cleanAddress, 40, 25);
  doc.text(`Phone: ${settings.phone}  |  NTN: ${settings.ntn}  |  STRN: ${settings.strn}`, 40, 30);

  // Document Title label
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("SALES TAX INVOICE", 140, 18);

  // Rest of document body colors
  doc.setTextColor(50, 50, 50);

  // Meta Info Box (Invoice #, Date, NTN/STRN)
  let y = 50;
  doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
  doc.setFillColor(lightGray[0], lightGray[1], lightGray[2]);
  
  doc.rect(15, y, 85, 32, "F");
  doc.rect(15, y, 85, 32, "S");

  doc.rect(110, y, 85, 32, "F");
  doc.rect(110, y, 85, 32, "S");

  // Invoice Details Left Box
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("INVOICE DETAILS:", 18, y + 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Invoice No:     ${invoice.invoiceNumber}`, 18, y + 13);
  doc.text(`Invoice Date:   ${invoice.invoiceDate}`, 18, y + 19);
  doc.text(`Payment Terms:  ${invoice.paymentTerms || "30 Days Credit"}`, 18, y + 25);

  // Customer Details Right Box
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("BILL TO (CUSTOMER):", 113, y + 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Name:   ${invoice.customerName}`, 113, y + 13);
  doc.text(`NTN:    ${invoice.ntn || "N/A"}`, 113, y + 19);
  doc.text(`STRN:   ${invoice.strn || "N/A"}`, 113, y + 25);

  // Draw autotable of items with HS Code column included
  const tableData = invoice.items.map((item) => {
    const baseVal = item.quantity * item.rate;
    const itemTax = Math.round(baseVal * (item.gstRate / 100));
    const finalItemTotal = baseVal + itemTax - (item.discountVal || 0);
    return [
      item.itemCode,
      item.hsCode || "4819.1000",
      item.description,
      item.quantity.toLocaleString(),
      item.unit,
      `PKR ${item.rate.toLocaleString()}`,
      `GST ${item.gstRate}%`,
      `PKR ${finalItemTotal.toLocaleString()}`
    ];
  });

  autoTable(doc, {
    startY: 90,
    margin: { left: 15, right: 15 },
    head: [["Item Code", "HS Code", "Product Decription", "Qty", "UoM", "Rate", "Tax Code", "Line Total"]],
    body: tableData,
    theme: "striped",
    headStyles: {
      fillColor: [27, 54, 93],
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: "bold",
      halign: "left"
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [50, 50, 50]
    },
    columnStyles: {
      0: { cellWidth: 20 },
      1: { cellWidth: 20 },
      2: { cellWidth: "auto" },
      3: { cellWidth: 15, halign: "center" },
      4: { cellWidth: 12, halign: "center" },
      5: { cellWidth: 22, halign: "right" },
      6: { cellWidth: 15, halign: "center" },
      7: { cellWidth: 25, halign: "right" }
    },
    styles: {
      font: "helvetica",
      lineWidth: 0.1,
      lineColor: [230, 230, 230]
    }
  });

  // Calculate coordinates after the table completes to place remaining components dynamically
  let finY = (doc as any).lastAutoTable.finalY + 8;
  if (finY > 230) {
    doc.addPage();
    finY = 20;
  }

  // Left-side Company Bank Details
  doc.setFillColor(lightGray[0], lightGray[1], lightGray[2]);
  doc.rect(15, finY, 95, 35, "F");
  doc.rect(15, finY, 95, 35, "S");

  doc.setTextColor(27, 54, 93);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("PAYMENT & SETTLEMENT DETAILS:", 18, finY + 5);
  doc.setTextColor(50, 50, 50);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text(`Bank Name:     ${settings.bankName || "Meezan Bank"}`, 18, finY + 11);
  doc.text(`Account Title: ${settings.accountTitle || "Khawaja Pack"}`, 18, finY + 16);
  doc.text(`Account No:   ${settings.accountNumber || "0402-0104619111"}`, 18, finY + 21);
  doc.text(`IBAN:         ${settings.iban || "N/A"}`, 18, finY + 26);
  
  const truncatedRemarks = invoice.remarks 
    ? (invoice.remarks.length > 50 ? invoice.remarks.slice(0, 48) + "..." : invoice.remarks)
    : "No special conditions";
  doc.text(`Remarks:      ${truncatedRemarks}`, 18, finY + 31);

  // Right-side Financial Math
  const summaryX_Label = 118;
  const summaryX_Value = 195;
  let summaryY = finY + 4;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);

  const writeSummaryLine = (label: string, value: number, prefix: string = "PKR ") => {
    doc.text(label, summaryX_Label, summaryY);
    const textVal = value < 0 
      ? `(${prefix}${Math.abs(value).toLocaleString()})` 
      : `${prefix}${value.toLocaleString()}`;
    doc.text(textVal, summaryX_Value, summaryY, { align: "right" });
    summaryY += 5;
  };

  writeSummaryLine("Gross Subtotal:", invoice.subtotal);
  if (invoice.discount > 0) {
    writeSummaryLine("Special Discount:", -invoice.discount);
  }
  writeSummaryLine(`Calculated GST Tax (${settings.gstRate}%):`, invoice.gstAmount);
  if (invoice.freight > 0) {
    writeSummaryLine("Transportation & Freight:", invoice.freight);
  }
  if (invoice.otherCharges > 0) {
    writeSummaryLine("Other Surcharges:", invoice.otherCharges);
  }
  if (invoice.whtAmount > 0) {
    writeSummaryLine(`Tax Withheld (${settings.whtRate}%):`, -invoice.whtAmount);
  }

  // Draw box around Grand Total
  doc.setDrawColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.rect(116, summaryY - 3.5, 79, 7.5, "S");
  doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  
  summaryY += 1.8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("GRAND TRANS-PAYABLE:", summaryX_Label + 2, summaryY);
  doc.text(`PKR ${invoice.total.toLocaleString()}`, summaryX_Value - 2, summaryY, { align: "right" });

  // Signature lines
  let sigY = finY + 44;
  if (sigY > 270) {
    doc.addPage();
    sigY = 40;
  }
  doc.setDrawColor(200, 200, 200);
  doc.line(20, sigY, 70, sigY);
  doc.line(135, sigY, 185, sigY);

  doc.setTextColor(100, 100, 100);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text("Prepared By (Mill Staff Signature)", 25, sigY + 4.5);
  doc.text("Approved Stamp (Managing Director)", 138, sigY + 4.5);

  // Embed FBR-style Verification QR Code in Invoice PDF
  try {
    const webAppUrl = typeof window !== "undefined" ? window.location.origin : "https://fbr.gov.pk";
    const qrText = `${webAppUrl}/verify/invoice?id=${invoice.invoiceNumber}&date=${invoice.invoiceDate}&amount=${invoice.total}&company=${encodeURIComponent(settings.companyName)}`;
    
    // Generate QR using the direct, native 'qrcode' package
    const qrDataUrl = await QRCode.toDataURL(qrText, { margin: 1, width: 100 });
    // Add image in between bottom signatures (centered)
    doc.addImage(qrDataUrl, "PNG", 92, sigY - 16, 25, 25);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(5.5);
    doc.setTextColor(120, 120, 120);
    doc.text("FBR SECURE QR VERIFY", 104.5, sigY + 12.5, { align: "center" });
  } catch (err) {
    console.error("Failed to generate and embed FBR QR verification utility:", err);
  }

  // Footer note
  doc.setTextColor(150, 150, 150);
  doc.setFontSize(7);
  doc.text("Thank you for your business. This is an official computer-generated document, valid under FBR tax rules.", 105, 287, { align: "center" });

  doc.save(`Invoice_${invoice.invoiceNumber}.pdf`);
}

export function generateQuotationPDF(quote: Quotation, settings: SystemSettings) {
  const doc = new jsPDF("p", "mm", "a4");

  // Header Banner
  doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.rect(0, 0, 210, 40, "F");

  doc.setTextColor(255, 255, 255);
  doc.addImage("/logo.jpg", "JPEG", 15, 8, 20, 20);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text(settings.companyName.toUpperCase(), 40, 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const cleanAddress = settings.address || "Small Industrial Estate, Faisalabad, Pakistan";
  doc.text(cleanAddress, 40, 25);
  doc.text(`Phone: ${settings.phone}  |  NTN: ${settings.ntn}  |  STRN: ${settings.strn}`, 40, 30);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("QUOTATION PROPOSAL", 132, 18);

  // Rest of body
  doc.setTextColor(50, 50, 50);

  // Boxes
  let y = 50;
  doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
  doc.setFillColor(lightGray[0], lightGray[1], lightGray[2]);
  
  doc.rect(15, y, 85, 32, "F");
  doc.rect(15, y, 85, 32, "S");

  doc.rect(110, y, 85, 32, "F");
  doc.rect(110, y, 85, 32, "S");

  // Quotation Details
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("QUOTATION INFO:", 18, y + 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Quotation No:   ${quote.quotationNumber}`, 18, y + 13);
  doc.text(`Proposal Date:  ${quote.quotationDate}`, 18, y + 19);
  doc.text(`Validity Period: ${quote.validityDays} Days`, 18, y + 25);

  // Client Details
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("PROPOSED TO (CLIENT):", 113, y + 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Customer Name:  ${quote.customerName}`, 113, y + 13);
  doc.text(`Customer Code:  ${quote.customerCode}`, 113, y + 19);
  doc.text(`Inquiry Status: ${quote.status}`, 113, y + 25);

  // Build items grid with HS Code column
  const tableData = quote.items.map((item) => {
    const baseVal = item.quantity * item.rate;
    return [
      item.itemCode,
      item.hsCode || "4819.1000",
      item.description,
      item.quantity.toLocaleString(),
      item.unit,
      `PKR ${item.rate.toLocaleString()}`,
      `PKR ${baseVal.toLocaleString()}`
    ];
  });

  autoTable(doc, {
    startY: 90,
    margin: { left: 15, right: 15 },
    head: [["Item Code", "HS Code", "Product Decription", "Qty", "UoM", "Unit Rate", "Material Subtotal"]],
    body: tableData,
    theme: "striped",
    headStyles: {
      fillColor: [27, 54, 93],
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: "bold",
      halign: "left"
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [50, 50, 50]
    },
    columnStyles: {
      0: { cellWidth: 20 },
      1: { cellWidth: 20 },
      2: { cellWidth: "auto" },
      3: { cellWidth: 15, halign: "center" },
      4: { cellWidth: 12, halign: "center" },
      5: { cellWidth: 25, halign: "right" },
      6: { cellWidth: 30, halign: "right" }
    },
    styles: {
      font: "helvetica",
      lineWidth: 0.1,
      lineColor: [230, 230, 230]
    }
  });

  // Calculate coordinates dynamic placing
  let finY = (doc as any).lastAutoTable.finalY + 8;
  if (finY > 230) {
    doc.addPage();
    finY = 20;
  }

  // Quotation Notes left-box
  doc.setFillColor(lightGray[0], lightGray[1], lightGray[2]);
  doc.rect(15, finY, 95, 32, "F");
  doc.rect(15, finY, 95, 32, "S");

  doc.setTextColor(27, 54, 93);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("PROPOSAL SCOPE & TERMS OF VALIDITY:", 18, finY + 5);
  doc.setTextColor(50, 50, 50);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text(`* Deliveries are subject to available inventory slots.`, 18, finY + 11);
  doc.text(`* Pricing includes custom packaging printing raw plates.`, 18, finY + 16);
  doc.text(`* Payment terms: ${quote.terms || "Standard dispatch credit rules"}`, 18, finY + 21);
  doc.text(`* Tax rate computed under current GST rules.`, 18, finY + 26);

  // Financial summary on right
  const summaryX_Label = 118;
  const summaryX_Value = 195;
  let summaryY = finY + 4;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);

  const writeSummaryLine = (label: string, value: number) => {
    doc.text(label, summaryX_Label, summaryY);
    const textVal = value < 0 
      ? `(PKR ${Math.abs(value).toLocaleString()})` 
      : `PKR ${value.toLocaleString()}`;
    doc.text(textVal, summaryX_Value, summaryY, { align: "right" });
    summaryY += 5;
  };

  writeSummaryLine("Estimate Subtotal:", quote.subtotal);
  if (quote.discount > 0) {
    writeSummaryLine("Special Client Discount:", -quote.discount);
  }
  writeSummaryLine(`Calculated GST Tax estimation (${settings.gstRate}%):`, quote.gstAmount);
  if (quote.freight && quote.freight > 0) {
    writeSummaryLine("Logistical Delivery Freight:", quote.freight);
  }

  // Grand Total box
  doc.setDrawColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.rect(116, summaryY - 3.5, 79, 7.5, "S");
  doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  
  summaryY += 1.8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("TOTAL PROP ESTIMATED:", summaryX_Label + 2, summaryY);
  doc.text(`PKR ${quote.total.toLocaleString()}`, summaryX_Value - 2, summaryY, { align: "right" });

  // Authorized Signatures
  let sigY = finY + 42;
  if (sigY > 270) {
    doc.addPage();
    sigY = 40;
  }
  doc.setDrawColor(200, 200, 200);
  doc.line(20, sigY, 70, sigY);
  doc.line(135, sigY, 185, sigY);

  doc.setTextColor(100, 100, 100);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text("Sales Representative Signature", 23, sigY + 4.5);
  doc.text("Customer Approval Sign & Stamp", 138, sigY + 4.5);

  // Footer note
  doc.setTextColor(150, 150, 150);
  doc.setFontSize(7);
  doc.text("Thank you for your interest. We look forward to receiving your valuable purchase order.", 105, 287, { align: "center" });

  doc.save(`Quotation_${quote.quotationNumber}.pdf`);
}

export function generateDeliveryNotePDF(dn: DeliveryNote, settings: SystemSettings) {
  const doc = new jsPDF("p", "mm", "a4");

  // Header Banner
  doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.rect(0, 0, 210, 40, "F");

  doc.setTextColor(255, 255, 255);
  doc.addImage("/logo.jpg", "JPEG", 15, 8, 20, 20);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text(settings.companyName.toUpperCase(), 40, 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const cleanAddress = settings.address || "Small Industrial Estate, Faisalabad, Pakistan";
  doc.text(cleanAddress, 40, 25);
  doc.text(`Phone: ${settings.phone}  |  NTN: ${settings.ntn}  |  STRN: ${settings.strn}`, 40, 30);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("DELIVERY GATE PASS", 132, 18);

  // Rest of body
  doc.setTextColor(50, 50, 50);

  // Meta details boxes
  let y = 50;
  doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
  doc.setFillColor(lightGray[0], lightGray[1], lightGray[2]);
  
  doc.rect(15, y, 85, 35, "F");
  doc.rect(15, y, 85, 35, "S");

  doc.rect(110, y, 85, 35, "F");
  doc.rect(110, y, 85, 35, "S");

  // Dispatch details
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("DELIVERY GATE DETAILS:", 18, y + 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Gate Pass No:   ${dn.deliveryNoteNumber}`, 18, y + 13);
  doc.text(`Reference Type: ${dn.referenceType} (${dn.referenceNumber})`, 18, y + 19);
  doc.text(`Dispatch Date:  ${dn.dispatchDate}`, 18, y + 25);
  doc.text(`Status:         ${dn.status}`, 18, y + 31);

  // Consignee details
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("CONSIGNEE (CUSTOMER TO RECEIVE):", 113, y + 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Customer Name:  ${dn.customerName}`, 113, y + 13);
  doc.text(`Customer Code:  ${dn.customerCode}`, 113, y + 19);
  doc.text(`Delivery Location: Faisalabad Division`, 113, y + 25);

  // Logistics carrier box
  let logisticsY = y + 40;
  doc.setFillColor(240, 245, 250);
  doc.setDrawColor(180, 200, 220);
  doc.rect(15, logisticsY, 180, 18, "F");
  doc.rect(15, logisticsY, 180, 18, "S");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(27, 54, 93);
  doc.text("VEHICLE & FLEET DISPATCH LOGISTICS:", 18, logisticsY + 5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(50, 50, 50);
  doc.text(`Vehicle Plate/Details:  ${dn.vehicleDetails || "N/A"}`, 18, logisticsY + 12);
  doc.text(`Assigned Driver Name:  ${dn.driverName || "N/A"}`, 115, logisticsY + 12);

  // Build items grid with HS Code column
  const tableData = dn.items.map((item) => {
    return [
      item.itemCode,
      item.hsCode || "4819.1000",
      item.description,
      item.quantity.toLocaleString(),
      item.unit
    ];
  });

  autoTable(doc, {
    startY: logisticsY + 24,
    margin: { left: 15, right: 15 },
    head: [["Item Code", "HS Code", "Product/Finished Goods Description", "Dispatched Qty", "UoM"]],
    body: tableData,
    theme: "striped",
    headStyles: {
      fillColor: [27, 54, 93],
      textColor: [255, 255, 255],
      fontSize: 8.5,
      fontStyle: "bold",
      halign: "left"
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [50, 50, 50]
    },
    columnStyles: {
      0: { cellWidth: 25 },
      1: { cellWidth: 25 },
      2: { cellWidth: "auto" },
      3: { cellWidth: 25, halign: "center" },
      4: { cellWidth: 20, halign: "center" }
    },
    styles: {
      font: "helvetica",
      lineWidth: 0.1,
      lineColor: [230, 230, 230]
    }
  });

  // Calculate coordinates dynamic placing
  let finY = (doc as any).lastAutoTable.finalY + 8;
  if (finY > 230) {
    doc.addPage();
    finY = 20;
  }

  // Remarks box
  doc.setFillColor(lightGray[0], lightGray[1], lightGray[2]);
  doc.rect(15, finY, 180, 16, "F");
  doc.rect(15, finY, 180, 16, "S");
  doc.setTextColor(27, 54, 93);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("OFFICE REMARKS & SPECIAL INSTRUCTIONS:", 18, finY + 5);
  doc.setTextColor(50, 50, 50);
  doc.setFont("helvetica", "normal");
  doc.text(dn.remarks || "No exceptional route conditions. Material is dispatched on standard pallet packs.", 18, finY + 11);

  // Acknowledgment structures at the bottom
  let sigY = finY + 36;
  if (sigY > 270) {
    doc.addPage();
    sigY = 40;
  }
  doc.setDrawColor(200, 200, 200);
  doc.line(15, sigY, 55, sigY);
  doc.line(75, sigY, 115, sigY);
  doc.line(135, sigY, 195, sigY);

  doc.setTextColor(100, 100, 100);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text("Security Gate Officer Signature", 15, sigY + 4.5);
  doc.text("Assigned Driver Dispatch Approval", 75, sigY + 4.5);
  doc.text("Receiver Stamp & Sig (Upon Check)", 135, sigY + 4.5);

  // Footer note
  doc.setTextColor(150, 150, 150);
  doc.setFontSize(7);
  doc.text("This delivery gate note acts as proof of transit. Consignee should inspect standard 5 Ply quality count.", 105, 287, { align: "center" });

  doc.save(`DeliveryNote_${dn.deliveryNoteNumber}.pdf`);
}

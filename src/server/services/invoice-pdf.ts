import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { TCU_BILLING_DEFAULTS } from "@/lib/constants/tcu-billing";
import { TCU_LOGO_DARK_BASE64 } from "@/lib/constants/tcu-logo-dark";
import { formatDateTimeInZone } from "@/lib/dates/ist";
import { assertIntegerPaise } from "@/lib/money/paise";
import {
  DEFAULT_TIMEZONE,
  type BrandDoc,
  type InvoiceDoc,
  type OrganizationDoc,
  type PaymentDoc,
} from "@/types/domain";

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;
const MARGIN = 40;
const CONTENT_WIDTH = A4_WIDTH - MARGIN * 2;

const TCU_NAVY = rgb(0 / 255, 17 / 255, 44 / 255);
const TCU_BLUE = rgb(4 / 255, 102 / 255, 209 / 255);
const TCU_LIME = rgb(176 / 255, 251 / 255, 36 / 255);
const TCU_MAGENTA = rgb(238 / 255, 0 / 255, 174 / 255);
const SLATE_BG = rgb(245 / 255, 247 / 255, 250 / 255);
const BORDER_SUBTLE = rgb(226 / 255, 231 / 255, 239 / 255);
const TEXT_MUTED = rgb(107 / 255, 114 / 255, 128 / 255);
const EMERALD = rgb(4 / 255, 120 / 255, 87 / 255);
const AMBER = rgb(180 / 255, 83 / 255, 9 / 255);
const ROSE = rgb(190 / 255, 18 / 255, 60 / 255);
const WHITE = rgb(1, 1, 1);

/**
 * Standard Helvetica uses WinAnsi encoding (no ₹ U+20B9 or Unicode arrows).
 * Normalize common punctuation and strip unsupported glyphs safely.
 */
export function toWinAnsiSafeText(input: string): string {
  return input
    .replaceAll("₹", "INR ")
    .replaceAll("→", "->")
    .replaceAll("–", "-")
    .replaceAll("—", "-")
    .replaceAll("’", "'")
    .replaceAll("‘", "'")
    .replaceAll("“", '"')
    .replaceAll("”", '"')
    .replaceAll("·", "|")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

function formatPdfMoney(amountPaise: number, currency = "INR"): string {
  assertIntegerPaise(amountPaise, "amountPaise");
  const isNeg = amountPaise < 0;
  const abs = Math.abs(amountPaise);
  const major = Math.floor(abs / 100);
  const minor = abs % 100;
  const formattedMajor = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(major);
  const prefix = isNeg ? "-" : "";
  const cur = currency.toUpperCase();
  if (minor === 0) {
    return `${prefix}${cur} ${formattedMajor}`;
  }
  return `${prefix}${cur} ${formattedMajor}.${String(minor).padStart(2, "0")}`;
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const safe = toWinAnsiSafeText(text).trim();
  if (!safe) return [""];
  const words = safe.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function generateInvoicePdfBytes(params: {
  invoice: InvoiceDoc;
  brand?: BrandDoc | null;
  organization?: OrganizationDoc | null;
  payments?: PaymentDoc[];
}): Promise<Uint8Array> {
  const { invoice, brand, organization, payments = [] } = params;

  const orgName = organization?.name || TCU_BILLING_DEFAULTS.organizationName;
  const tagline = organization?.tagline || TCU_BILLING_DEFAULTS.tagline;
  const registeredAddress =
    organization?.registeredAddress || TCU_BILLING_DEFAULTS.registeredAddress;
  const billingEmail = organization?.billingEmail || TCU_BILLING_DEFAULTS.billingEmail;
  const billingPhone = organization?.billingPhone || TCU_BILLING_DEFAULTS.billingPhone;
  const bankAccountName = organization?.bankAccountName || TCU_BILLING_DEFAULTS.bankAccountName;
  const bankNameBranch = organization?.bankNameBranch || TCU_BILLING_DEFAULTS.bankNameBranch;
  const bankAccountNumber =
    organization?.bankAccountNumber || TCU_BILLING_DEFAULTS.bankAccountNumber;
  const bankIfsc = organization?.bankIfsc || TCU_BILLING_DEFAULTS.bankIfsc;
  const upiId = organization?.upiId || TCU_BILLING_DEFAULTS.upiId;
  const signatoryLabel = organization?.signatoryLabel || TCU_BILLING_DEFAULTS.signatoryLabel;

  const pdf = await PDFDocument.create();
  pdf.setTitle(toWinAnsiSafeText(`Invoice ${invoice.invoiceNumber} - ${invoice.brandName}`));
  pdf.setAuthor(toWinAnsiSafeText(orgName));
  pdf.setCreator("TCU Agency OS");

  const fontRegular = await pdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);

  let page: PDFPage = pdf.addPage([A4_WIDTH, A4_HEIGHT]);
  let y = A4_HEIGHT;

  function drawAccentStrip(targetPage: PDFPage) {
    const stripH = 5;
    const third = A4_WIDTH / 3;
    targetPage.drawRectangle({ x: 0, y: A4_HEIGHT - stripH, width: third, height: stripH, color: TCU_LIME });
    targetPage.drawRectangle({ x: third, y: A4_HEIGHT - stripH, width: third, height: stripH, color: TCU_BLUE });
    targetPage.drawRectangle({ x: third * 2, y: A4_HEIGHT - stripH, width: third, height: stripH, color: TCU_MAGENTA });
  }

  function ensureSpace(requiredHeight: number) {
    if (y - requiredHeight >= MARGIN + 30) return;
    page = pdf.addPage([A4_WIDTH, A4_HEIGHT]);
    drawAccentStrip(page);
    y = A4_HEIGHT - MARGIN;
  }

  drawAccentStrip(page);
  y = A4_HEIGHT - 28;

  // Header Left: Official TCU dark-on-light PNG logo
  const logoBytes = Uint8Array.from(atob(TCU_LOGO_DARK_BASE64), (c) => c.charCodeAt(0));
  const logoImg = await pdf.embedPng(logoBytes);
  const logoDims = logoImg.scaleToFit(148, 38);
  page.drawImage(logoImg, {
    x: MARGIN,
    y: y - logoDims.height,
    width: logoDims.width,
    height: logoDims.height,
  });
  page.drawText(toWinAnsiSafeText(tagline).slice(0, 68), {
    x: MARGIN,
    y: y - logoDims.height - 11,
    size: 7.5,
    font: fontRegular,
    color: TEXT_MUTED,
  });

  // Header Right: TAX INVOICE, invoice #, status badge
  const taxHeading = "TAX INVOICE";
  const taxHeadingW = fontBold.widthOfTextAtSize(taxHeading, 8.5);
  page.drawText(taxHeading, {
    x: A4_WIDTH - MARGIN - taxHeadingW,
    y: y - 8,
    size: 8.5,
    font: fontBold,
    color: TEXT_MUTED,
  });

  const invNumText = toWinAnsiSafeText(invoice.invoiceNumber);
  const invNumW = fontBold.widthOfTextAtSize(invNumText, 16);
  page.drawText(invNumText, {
    x: A4_WIDTH - MARGIN - invNumW,
    y: y - 26,
    size: 16,
    font: fontBold,
    color: TCU_NAVY,
  });

  const statusText = invoice.status.replaceAll("_", " ");
  const statusColor =
    invoice.status === "PAID"
      ? EMERALD
      : invoice.status === "OVERDUE" || invoice.status === "CANCELLED"
        ? ROSE
        : invoice.status === "PARTIALLY_PAID"
          ? AMBER
          : TCU_BLUE;
  const statusW = fontBold.widthOfTextAtSize(statusText, 7.5) + 14;
  page.drawRectangle({
    x: A4_WIDTH - MARGIN - statusW,
    y: y - 44,
    width: statusW,
    height: 15,
    color: SLATE_BG,
    borderColor: statusColor,
    borderWidth: 0.75,
  });
  page.drawText(statusText, {
    x: A4_WIDTH - MARGIN - statusW + 7,
    y: y - 39,
    size: 7.5,
    font: fontBold,
    color: statusColor,
  });

  // Agency contact & GSTIN/PAN lines below logo + tagline
  y -= logoDims.height + 24;
  const agencyLines: string[] = [
    registeredAddress,
    ...(organization?.gstin || organization?.pan
      ? [
          [
            organization?.gstin ? `GSTIN: ${organization.gstin}` : "",
            organization?.pan ? `PAN: ${organization.pan}` : "",
          ]
            .filter(Boolean)
            .join(" | "),
        ]
      : []),
    `Email: ${billingEmail} | Phone: ${billingPhone}`,
  ];

  for (const line of agencyLines) {
    page.drawText(toWinAnsiSafeText(line), {
      x: MARGIN,
      y,
      size: 8,
      font: fontRegular,
      color: TEXT_MUTED,
    });
    y -= 11;
  }

  y -= 6;
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: A4_WIDTH - MARGIN, y },
    thickness: 0.75,
    color: BORDER_SUBTLE,
  });
  y -= 16;

  // Two-column Billed To & Invoice Metadata cards
  const boxH = 98;
  const colW = (CONTENT_WIDTH - 14) / 2;

  page.drawRectangle({
    x: MARGIN,
    y: y - boxH,
    width: colW,
    height: boxH,
    color: SLATE_BG,
    borderColor: BORDER_SUBTLE,
    borderWidth: 0.75,
  });
  page.drawText("BILLED TO", {
    x: MARGIN + 12,
    y: y - 15,
    size: 7.5,
    font: fontBold,
    color: TEXT_MUTED,
  });

  const clientTitle = toWinAnsiSafeText(brand?.legalName || invoice.brandName);
  page.drawText(clientTitle.slice(0, 44), {
    x: MARGIN + 12,
    y: y - 30,
    size: 10,
    font: fontBold,
    color: TCU_NAVY,
  });

  const clientMetaLines: string[] = [
    ...(invoice.clientContactName ? [`Attn: ${invoice.clientContactName}`] : []),
    ...(brand?.billingAddress ? wrapText(brand.billingAddress, fontRegular, 8, colW - 24).slice(0, 2) : []),
    ...(brand?.gstin ? [`Client GSTIN: ${brand.gstin}`] : []),
    ...(brand?.placeOfSupply ? [`Place of Supply: ${brand.placeOfSupply}`] : []),
    ...(!brand?.billingAddress && brand?.sector ? [`Sector: ${brand.sector}`] : []),
  ];

  let cY = y - 44;
  for (const cl of clientMetaLines.slice(0, 4)) {
    page.drawText(toWinAnsiSafeText(cl), {
      x: MARGIN + 12,
      y: cY,
      size: 8,
      font: fontRegular,
      color: TEXT_MUTED,
    });
    cY -= 12;
  }

  const rightBoxX = MARGIN + colW + 14;
  page.drawRectangle({
    x: rightBoxX,
    y: y - boxH,
    width: colW,
    height: boxH,
    color: SLATE_BG,
    borderColor: BORDER_SUBTLE,
    borderWidth: 0.75,
  });
  page.drawText("INVOICE METADATA", {
    x: rightBoxX + 12,
    y: y - 15,
    size: 7.5,
    font: fontBold,
    color: TEXT_MUTED,
  });

  const tz = organization?.timezone ?? DEFAULT_TIMEZONE;
  const paymentTerms =
    invoice.paymentTerms || organization?.defaultPaymentTerms || TCU_BILLING_DEFAULTS.defaultPaymentTerms;
  const metaRows: Array<[string, string]> = [
    ["Billing Period", `${invoice.billingPeriodStart} to ${invoice.billingPeriodEnd}`],
    [
      "Issued Date",
      invoice.issuedAt ? formatDateTimeInZone(invoice.issuedAt, tz, { dateStyle: "medium" }) : "Draft",
    ],
    [
      "Due Date",
      invoice.dueAt ? formatDateTimeInZone(invoice.dueAt, tz, { dateStyle: "medium" }) : "On Receipt",
    ],
    ["Currency / Terms", `${invoice.currency} | ${paymentTerms}`],
  ];

  let metaY = y - 32;
  for (const [k, v] of metaRows) {
    page.drawText(toWinAnsiSafeText(k), {
      x: rightBoxX + 12,
      y: metaY,
      size: 8,
      font: fontRegular,
      color: TEXT_MUTED,
    });
    const safeV = toWinAnsiSafeText(v);
    const vW = fontBold.widthOfTextAtSize(safeV, 8);
    page.drawText(safeV, {
      x: rightBoxX + colW - 12 - vW,
      y: metaY,
      size: 8,
      font: fontBold,
      color: TCU_NAVY,
    });
    metaY -= 16;
  }

  y -= boxH + 18;

  // 6-Column Line Items Table: # | Description | SAC | Qty | Unit Rate | Line Total
  page.drawRectangle({
    x: MARGIN,
    y: y - 24,
    width: CONTENT_WIDTH,
    height: 24,
    color: TCU_NAVY,
  });
  page.drawText("#", { x: MARGIN + 8, y: y - 15, size: 7.5, font: fontBold, color: WHITE });
  page.drawText("SERVICE / DELIVERABLE DESCRIPTION", {
    x: MARGIN + 26,
    y: y - 15,
    size: 7.5,
    font: fontBold,
    color: WHITE,
  });
  page.drawText("SAC", { x: MARGIN + 278, y: y - 15, size: 7.5, font: fontBold, color: WHITE });
  page.drawText("QTY", { x: MARGIN + 332, y: y - 15, size: 7.5, font: fontBold, color: WHITE });
  page.drawText("UNIT RATE", { x: MARGIN + 370, y: y - 15, size: 7.5, font: fontBold, color: WHITE });
  const totH = "LINE TOTAL";
  const totW = fontBold.widthOfTextAtSize(totH, 7.5);
  page.drawText(totH, {
    x: A4_WIDTH - MARGIN - 8 - totW,
    y: y - 15,
    size: 7.5,
    font: fontBold,
    color: WHITE,
  });
  y -= 24;

  invoice.lineItems.forEach((item, index) => {
    const descLines = wrapText(item.description, fontBold, 8.5, 240);
    const detailLines = item.details
      ? wrapText(item.details, fontRegular, 7.5, 240).slice(0, 2)
      : [];
    const totalLineCount = descLines.length + detailLines.length;
    const rowH = Math.max(26, totalLineCount * 11 + 12);
    ensureSpace(rowH);

    page.drawRectangle({
      x: MARGIN,
      y: y - rowH,
      width: CONTENT_WIDTH,
      height: rowH,
      borderColor: BORDER_SUBTLE,
      borderWidth: 0.5,
    });

    page.drawText(String(index + 1), {
      x: MARGIN + 8,
      y: y - 15,
      size: 8.5,
      font: fontRegular,
      color: TEXT_MUTED,
    });

    let lineY = y - 14;
    for (const line of descLines) {
      page.drawText(line, { x: MARGIN + 26, y: lineY, size: 8.5, font: fontBold, color: TCU_NAVY });
      lineY -= 11;
    }
    for (const dLine of detailLines) {
      page.drawText(dLine, {
        x: MARGIN + 26,
        y: lineY,
        size: 7.5,
        font: fontRegular,
        color: TEXT_MUTED,
      });
      lineY -= 10;
    }

    page.drawText(toWinAnsiSafeText(item.sacCode || TCU_BILLING_DEFAULTS.defaultSacCode), {
      x: MARGIN + 278,
      y: y - 15,
      size: 8,
      font: fontRegular,
      color: TEXT_MUTED,
    });
    page.drawText(String(item.quantity), {
      x: MARGIN + 336,
      y: y - 15,
      size: 8.5,
      font: fontRegular,
      color: TCU_NAVY,
    });
    page.drawText(formatPdfMoney(item.unitAmountPaise, invoice.currency), {
      x: MARGIN + 370,
      y: y - 15,
      size: 8.5,
      font: fontRegular,
      color: TCU_NAVY,
    });

    const lineTotStr = formatPdfMoney(item.lineTotalPaise, invoice.currency);
    const lineTotW = fontBold.widthOfTextAtSize(lineTotStr, 8.5);
    page.drawText(lineTotStr, {
      x: A4_WIDTH - MARGIN - 8 - lineTotW,
      y: y - 15,
      size: 8.5,
      font: fontBold,
      color: TCU_NAVY,
    });

    y -= rowH;
  });

  y -= 16;
  const twoColH = 122;
  ensureSpace(twoColH + 20);

  // Left: Bank & UPI Remittance Details card
  page.drawRectangle({
    x: MARGIN,
    y: y - twoColH,
    width: colW,
    height: twoColH,
    color: SLATE_BG,
    borderColor: BORDER_SUBTLE,
    borderWidth: 0.75,
  });
  page.drawText("BANK & UPI REMITTANCE DETAILS", {
    x: MARGIN + 12,
    y: y - 15,
    size: 7.5,
    font: fontBold,
    color: TEXT_MUTED,
  });

  const bankRows: Array<[string, string]> = [
    ["Account Name", `${bankAccountName} (${TCU_BILLING_DEFAULTS.bankAccountType})`],
    ["Bank & Branch", bankNameBranch],
    ["Account No.", bankAccountNumber],
    ["IFSC Code", bankIfsc],
    ["UPI ID", upiId],
  ];

  let bY = y - 31;
  for (const [k, v] of bankRows) {
    page.drawText(k, { x: MARGIN + 12, y: bY, size: 7.8, font: fontRegular, color: TEXT_MUTED });
    const safeVal = toWinAnsiSafeText(v);
    const vw = fontBold.widthOfTextAtSize(safeVal, 7.8);
    page.drawText(safeVal, {
      x: MARGIN + colW - 12 - vw,
      y: bY,
      size: 7.8,
      font: fontBold,
      color: TCU_NAVY,
    });
    bY -= 14;
  }

  page.drawText(toWinAnsiSafeText(`Quote ${invoice.invoiceNumber} in transfer remarks.`), {
    x: MARGIN + 12,
    y: y - twoColH + 10,
    size: 7.5,
    font: fontRegular,
    color: TEXT_MUTED,
  });

  // Right: Totals Breakdown card
  page.drawRectangle({
    x: rightBoxX,
    y: y - twoColH,
    width: colW,
    height: twoColH,
    color: SLATE_BG,
    borderColor: BORDER_SUBTLE,
    borderWidth: 0.75,
  });

  const taxHeadingLabel = invoice.taxLabel?.trim() || "Tax / GST";
  const summaryRows: Array<{ label: string; value: string; bold?: boolean; color?: typeof TCU_NAVY }> = [
    { label: "Subtotal", value: formatPdfMoney(invoice.subtotalPaise, invoice.currency) },
    { label: taxHeadingLabel, value: formatPdfMoney(invoice.taxPaise, invoice.currency) },
    {
      label: "Invoice Total",
      value: formatPdfMoney(invoice.totalPaise, invoice.currency),
      bold: true,
      color: TCU_NAVY,
    },
    {
      label: "Paid to Date",
      value: `- ${formatPdfMoney(invoice.paidPaise, invoice.currency)}`,
      color: EMERALD,
    },
    {
      label: "Balance Due",
      value: formatPdfMoney(invoice.outstandingPaise, invoice.currency),
      bold: true,
      color: invoice.outstandingPaise > 0 ? AMBER : EMERALD,
    },
  ];

  let sumY = y - 20;
  for (const row of summaryRows) {
    const f = row.bold ? fontBold : fontRegular;
    const sz = row.bold ? 9.5 : 8.2;
    page.drawText(toWinAnsiSafeText(row.label), {
      x: rightBoxX + 12,
      y: sumY,
      size: sz,
      font: f,
      color: row.color ?? TEXT_MUTED,
    });
    const vw = f.widthOfTextAtSize(row.value, sz);
    page.drawText(row.value, {
      x: rightBoxX + colW - 12 - vw,
      y: sumY,
      size: sz,
      font: f,
      color: row.color ?? TCU_NAVY,
    });
    sumY -= 21;
  }

  y -= twoColH + 18;

  // Payment & Receipt Ledger
  if (payments.length > 0) {
    ensureSpace(50 + payments.length * 20);
    page.drawText("PAYMENT & RECEIPT LEDGER", {
      x: MARGIN,
      y,
      size: 8,
      font: fontBold,
      color: TEXT_MUTED,
    });
    y -= 8;

    page.drawRectangle({
      x: MARGIN,
      y: y - 18,
      width: CONTENT_WIDTH,
      height: 18,
      color: SLATE_BG,
      borderColor: BORDER_SUBTLE,
      borderWidth: 0.5,
    });
    page.drawText("DATE", { x: MARGIN + 8, y: y - 12, size: 7.5, font: fontBold, color: TEXT_MUTED });
    page.drawText("METHOD", { x: MARGIN + 95, y: y - 12, size: 7.5, font: fontBold, color: TEXT_MUTED });
    page.drawText("REFERENCE / UTR", { x: MARGIN + 175, y: y - 12, size: 7.5, font: fontBold, color: TEXT_MUTED });
    page.drawText("STATUS", { x: MARGIN + 335, y: y - 12, size: 7.5, font: fontBold, color: TEXT_MUTED });
    const aH = "AMOUNT";
    const aHW = fontBold.widthOfTextAtSize(aH, 7.5);
    page.drawText(aH, {
      x: A4_WIDTH - MARGIN - 8 - aHW,
      y: y - 12,
      size: 7.5,
      font: fontBold,
      color: TEXT_MUTED,
    });
    y -= 18;

    for (const p of payments.slice(0, 10)) {
      ensureSpace(22);
      page.drawRectangle({
        x: MARGIN,
        y: y - 20,
        width: CONTENT_WIDTH,
        height: 20,
        borderColor: BORDER_SUBTLE,
        borderWidth: 0.5,
      });

      page.drawText(
        toWinAnsiSafeText(formatDateTimeInZone(p.paidAt, tz, { dateStyle: "medium" })),
        { x: MARGIN + 8, y: y - 13, size: 8, font: fontRegular, color: TCU_NAVY },
      );
      page.drawText(toWinAnsiSafeText(p.method), {
        x: MARGIN + 95,
        y: y - 13,
        size: 8,
        font: fontRegular,
        color: TCU_NAVY,
      });
      page.drawText(toWinAnsiSafeText(p.transactionReference), {
        x: MARGIN + 175,
        y: y - 13,
        size: 8,
        font: fontRegular,
        color: TEXT_MUTED,
      });
      page.drawText(p.status, {
        x: MARGIN + 335,
        y: y - 13,
        size: 7.5,
        font: fontBold,
        color: p.status === "REFUNDED" ? AMBER : EMERALD,
      });

      const amt = `${p.status === "REFUNDED" ? "-" : ""}${formatPdfMoney(p.amountPaise, p.currency)}`;
      const amtW = fontBold.widthOfTextAtSize(amt, 8.5);
      page.drawText(amt, {
        x: A4_WIDTH - MARGIN - 8 - amtW,
        y: y - 13,
        size: 8.5,
        font: fontBold,
        color: TCU_NAVY,
      });

      y -= 20;
    }
    y -= 14;
  }

  // Footer Notes & Authorized Signatory
  ensureSpace(64);
  page.drawLine({
    start: { x: MARGIN, y: Math.max(y, MARGIN + 58) },
    end: { x: A4_WIDTH - MARGIN, y: Math.max(y, MARGIN + 58) },
    thickness: 0.5,
    color: BORDER_SUBTLE,
  });

  const footerTopY = Math.max(y, MARGIN + 58) - 14;
  page.drawText("NOTES & TERMS", {
    x: MARGIN,
    y: footerTopY,
    size: 7.5,
    font: fontBold,
    color: TCU_NAVY,
  });

  const termsText =
    invoice.notes?.trim() ||
    organization?.defaultInvoiceNotes?.trim() ||
    "1. Invoices are payable by the due date via NEFT/RTGS/Bank Transfer or UPI. 2. Final unwatermarked masters are released upon milestone settlement per agreement.";
  let fY = footerTopY - 12;
  for (const line of wrapText(termsText, fontRegular, 7.5, 340).slice(0, 3)) {
    page.drawText(line, { x: MARGIN, y: fY, size: 7.5, font: fontRegular, color: TEXT_MUTED });
    fY -= 10;
  }

  const forText = toWinAnsiSafeText(`For ${orgName}`);
  const forW = fontRegular.widthOfTextAtSize(forText, 8);
  page.drawText(forText, {
    x: A4_WIDTH - MARGIN - forW,
    y: footerTopY,
    size: 8,
    font: fontRegular,
    color: TEXT_MUTED,
  });

  const sigSafe = toWinAnsiSafeText(signatoryLabel);
  const sigW = fontBold.widthOfTextAtSize(sigSafe, 8.5);
  page.drawText(sigSafe, {
    x: A4_WIDTH - MARGIN - sigW,
    y: footerTopY - 30,
    size: 8.5,
    font: fontBold,
    color: TCU_NAVY,
  });

  return pdf.save();
}

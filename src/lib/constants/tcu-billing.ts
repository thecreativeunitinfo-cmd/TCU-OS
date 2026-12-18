/**
 * Official billing & contact defaults extracted from TCU brand assets:
 * - D:\TCU\Bank Details Card.pdf
 * - D:\TCU\TCU business cards.pdf
 */
export const TCU_BILLING_DEFAULTS = {
  organizationName: "The Creative Unit",
  tagline: "Creative · Branding · Digital Marketing · Production",
  registeredAddress: "Chhatrapati Sambhajinagar, Maharashtra",
  billingEmail: "thecreativeunit.info@gmail.com",
  billingPhone: "+91 77097 75505",
  website: "thecreativeunit.in",
  bankAccountName: "The Creative Unit",
  bankAccountType: "Current",
  bankAccountNumber: "60573297682",
  bankIfsc: "MAHB0001230",
  bankNameBranch: "Bank of Maharashtra — Bajrang Chowk",
  upiId: "thecreativeunit@mahb",
  defaultPaymentTerms: "Net 15 Days",
  defaultSacCode: "998361",
  signatoryLabel: "Authorized Signatory",
} as const;

import { z } from "zod";
import {
  APPROVAL_REVIEW_TYPES,
  APPROVAL_STATUSES,
  BRAND_STATUSES,
  COMMUNICATION_CHANNELS,
  COMMUNICATION_STATUSES,
  CONTENT_TYPES,
  CONTENT_WORKFLOW_STATUSES,
  CURRENT_SCHEMA_VERSION,
  DEFAULT_CURRENCY,
  DEFAULT_TIMEZONE,
  DELIVERABLE_COUNTING_RULES,
  EXPENSE_STATUSES,
  FILE_CATEGORIES,
  PENDING_PARTIES,
  PLATFORMS,
  PRIORITIES,
  PUBLICATION_STATUSES,
  ROLES,
  SHOOT_STATUSES,
  SHOOT_TYPES,
  TASK_STATUSES,
} from "@/types/domain";
import { isValidIsoDate } from "@/lib/dates/ist";

export const isoDateSchema = z
  .string()
  .refine(isValidIsoDate, { message: "Expected valid YYYY-MM-DD calendar date." });

export const isoTimestampSchema = z.string().datetime({ offset: true });

export const paiseSchema = z
  .number()
  .int("Monetary amount must be an integer in paise.")
  .nonnegative("Monetary amount cannot be negative.");

export const positivePaiseSchema = z
  .number()
  .int("Monetary amount must be an integer in paise.")
  .positive("Monetary amount must be greater than zero.");

export const currencySchema = z
  .string()
  .trim()
  .length(3, "Currency must be a 3-letter ISO code.")
  .transform((val) => val.toUpperCase())
  .default(DEFAULT_CURRENCY);

export const brandCodeSchema = z
  .string()
  .trim()
  .regex(/^[A-Z0-9_-]{2,20}$/, "Brand code must be 2–20 uppercase alphanumeric characters.");

export const organizationSettingsSchema = z.object({
  name: z.string().trim().min(2).max(120),
  timezone: z.string().trim().min(1).default(DEFAULT_TIMEZONE),
  defaultCurrency: currencySchema,
  deliverableCountingRule: z.enum(DELIVERABLE_COUNTING_RULES).default("CREATIVE"),
  schemaVersion: z.number().int().positive().default(CURRENT_SCHEMA_VERSION),
});

export const updateOrganizationSettingsSchema = organizationSettingsSchema
  .omit({ schemaVersion: true })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one setting field must be provided.",
  });

export const createInvitationSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  displayName: z.string().trim().min(2).max(120),
  role: z.enum(ROLES),
  assignedBrandIds: z.array(z.string().trim().min(1)).max(50).default([]),
  permissions: z.array(z.string().trim().min(1)).max(50).default([]),
  expiresInDays: z.number().int().min(1).max(30).default(7),
});

export const signupRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8, "Password must be at least 8 characters."),
  displayName: z.string().trim().min(2).max(120).optional(),
});

export const updateMemberSchema = z
  .object({
    role: z.enum(ROLES).optional(),
    assignedBrandIds: z.array(z.string().trim().min(1)).max(50).optional(),
    permissions: z.array(z.string().trim().min(1)).max(50).optional(),
    isActive: z.boolean().optional(),
    displayName: z.string().trim().min(2).max(120).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one member field must be provided.",
  });

export const createBrandSchema = z.object({
  brandCode: brandCodeSchema,
  name: z.string().trim().min(2).max(120),
  legalName: z.string().trim().max(160).optional(),
  status: z.enum(BRAND_STATUSES).default("ONBOARDING"),
  packageName: z.string().trim().max(100).optional(),
  monthlyFeePaise: paiseSchema.default(0),
  currency: currencySchema,
  billingDay: z.number().int().min(1).max(31).optional(),
  startDate: isoDateSchema.optional(),
  renewalDate: isoDateSchema.optional(),
  accountManagerId: z.string().trim().min(1).optional(),
  notes: z.string().trim().max(4000).optional(),
});

export const updateBrandSchema = createBrandSchema
  .omit({ brandCode: true })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one brand field must be provided.",
  });

export const createContentItemSchema = z.object({
  brandId: z.string().trim().min(1),
  contentCode: z.string().trim().min(2).max(40),
  title: z.string().trim().min(2).max(200),
  contentType: z.enum(CONTENT_TYPES),
  platforms: z.array(z.enum(PLATFORMS)).min(1).max(10),
  brief: z.string().trim().max(8000).default(""),
  referenceUrls: z.array(z.string().url()).max(20).default([]),
  caption: z.string().trim().max(5000).optional(),
  cta: z.string().trim().max(500).optional(),
  hashtags: z.array(z.string().trim().max(80)).max(30).optional(),
  priority: z.enum(PRIORITIES).default("MEDIUM"),
  workflowStatus: z.enum(CONTENT_WORKFLOW_STATUSES).default("BACKLOG"),
  plannedDate: isoDateSchema.optional(),
  targetPublishDate: isoDateSchema.optional(),
  ownerId: z.string().trim().min(1).optional(),
  campaignName: z.string().trim().max(120).optional(),
});

export const createShootSchema = z
  .object({
    brandId: z.string().trim().min(1),
    title: z.string().trim().min(2).max(200),
    shootType: z.enum(SHOOT_TYPES),
    startsAt: isoTimestampSchema,
    endsAt: isoTimestampSchema,
    timezone: z.string().trim().min(1).default(DEFAULT_TIMEZONE),
    location: z.string().trim().min(2).max(300),
    status: z.enum(SHOOT_STATUSES).default("PLANNED"),
    shotList: z.array(z.string().trim().min(1).max(300)).max(100).default([]),
    props: z.array(z.string().trim().min(1).max(200)).max(50).default([]),
    crew: z
      .array(
        z.object({
          uid: z.string().trim().min(1),
          name: z.string().trim().min(1).max(120),
          responsibility: z.string().trim().min(1).max(120),
        }),
      )
      .max(25)
      .default([]),
    contentIds: z.array(z.string().trim().min(1)).max(50).default([]),
    notes: z.string().trim().max(4000).optional(),
  })
  .refine((val) => Date.parse(val.endsAt) > Date.parse(val.startsAt), {
    message: "Shoot endsAt must be after startsAt.",
    path: ["endsAt"],
  });

export const createTaskSchema = z
  .object({
    brandId: z.string().trim().min(1).optional(),
    contentId: z.string().trim().min(1).optional(),
    shootId: z.string().trim().min(1).optional(),
    title: z.string().trim().min(2).max(200),
    description: z.string().trim().max(4000).default(""),
    taskType: z.string().trim().min(2).max(60),
    assigneeId: z.string().trim().min(1).optional(),
    status: z.enum(TASK_STATUSES).default("NOT_STARTED"),
    blockerReason: z.string().trim().max(500).optional(),
    priority: z.enum(PRIORITIES).default("MEDIUM"),
    startDate: isoDateSchema.optional(),
    dueAt: isoTimestampSchema.optional(),
    estimatedMinutes: z.number().int().positive().max(10000).optional(),
  })
  .refine((val) => val.status !== "BLOCKED" || Boolean(val.blockerReason?.trim()), {
    message: "Blocked tasks require a blockerReason.",
    path: ["blockerReason"],
  });

export const submitApprovalSchema = z.object({
  brandId: z.string().trim().min(1),
  contentId: z.string().trim().min(1),
  reviewType: z.enum(APPROVAL_REVIEW_TYPES),
  reviewerId: z.string().trim().min(1).optional(),
  draftFileId: z.string().trim().min(1).optional(),
  draftUrl: z.string().url().optional(),
});

export const approvalDecisionSchema = z
  .object({
    decision: z.enum(APPROVAL_STATUSES).refine((s) => s !== "PENDING", {
      message: "Decision must be APPROVED, REVISION_REQUIRED, or REJECTED.",
    }),
    feedback: z.string().trim().max(4000).optional(),
    finalFileId: z.string().trim().min(1).optional(),
    finalUrl: z.string().url().optional(),
  })
  .refine(
    (val) =>
      val.decision === "APPROVED" || Boolean(val.feedback && val.feedback.trim().length > 0),
    {
      message: "Feedback is required when requesting revision or rejecting.",
      path: ["feedback"],
    },
  );

export const createPublicationSchema = z.object({
  brandId: z.string().trim().min(1),
  contentId: z.string().trim().min(1),
  platform: z.enum(PLATFORMS),
  scheduledAt: isoTimestampSchema.optional(),
  status: z.enum(PUBLICATION_STATUSES).default("DRAFT"),
});

export const markPublishedSchema = z.object({
  publishedAt: isoTimestampSchema,
  postUrl: z.string().url(),
});

export const createInvoiceSchema = z.object({
  brandId: z.string().trim().min(1),
  invoiceNumber: z.string().trim().min(2).max(50),
  billingPeriodStart: isoDateSchema,
  billingPeriodEnd: isoDateSchema,
  dueAt: isoTimestampSchema.optional(),
  currency: currencySchema,
  lineItems: z
    .array(
      z.object({
        description: z.string().trim().min(1).max(300),
        quantity: z.number().int().positive().max(10000),
        unitAmountPaise: paiseSchema,
      }),
    )
    .min(1)
    .max(50),
  taxPaise: paiseSchema.default(0),
  notes: z.string().trim().max(2000).optional(),
});

export const recordPaymentSchema = z.object({
  amountPaise: positivePaiseSchema,
  currency: currencySchema,
  paidAt: isoTimestampSchema,
  method: z.string().trim().min(2).max(60),
  transactionReference: z.string().trim().min(1).max(120),
  idempotencyKey: z.string().trim().min(8).max(128),
  notes: z.string().trim().max(1000).optional(),
});

export const createExpenseSchema = z.object({
  expenseCode: z.string().trim().min(2).max(50),
  category: z.string().trim().min(2).max(80),
  vendorOrPayee: z.string().trim().min(2).max(160),
  description: z.string().trim().min(2).max(500),
  incurredAt: isoTimestampSchema,
  amountPaise: positivePaiseSchema,
  currency: currencySchema,
  paymentMethod: z.string().trim().min(2).max(60),
  status: z.enum(EXPENSE_STATUSES).default("PENDING"),
  brandId: z.string().trim().min(1).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export const createCommunicationSchema = z.object({
  brandId: z.string().trim().min(1),
  contactId: z.string().trim().min(1).optional(),
  occurredAt: isoTimestampSchema,
  channel: z.enum(COMMUNICATION_CHANNELS),
  summary: z.string().trim().min(2).max(4000),
  pendingFrom: z.enum(PENDING_PARTIES).default("NONE"),
  followUpAt: isoTimestampSchema.optional(),
  status: z.enum(COMMUNICATION_STATUSES).default("OPEN"),
});

export const fileUploadUrlSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(3).max(120),
  sizeBytes: z.number().int().positive().max(50 * 1024 * 1024),
  category: z.enum(FILE_CATEGORIES),
  relatedEntityType: z.enum(["brand", "content", "shoot", "approval", "invoice", "expense"]),
  relatedEntityId: z.string().trim().min(1).max(120),
  brandId: z.string().trim().min(1).max(60).optional(),
});

export const fileCompleteSchema = z.object({
  fileId: z.string().trim().min(1).max(120),
});

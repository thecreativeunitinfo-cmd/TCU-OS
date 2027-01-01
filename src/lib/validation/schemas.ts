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
  EMPLOYMENT_TYPES,
  ENGAGEMENT_TYPES,
  EXPENSE_STATUSES,
  FILE_CATEGORIES,
  METRIC_SOURCES,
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
  tagline: z.string().trim().max(200).optional(),
  registeredAddress: z.string().trim().max(400).optional(),
  billingEmail: z.string().trim().email().optional().or(z.literal("")),
  billingPhone: z.string().trim().max(40).optional(),
  website: z.string().trim().max(120).optional(),
  gstin: z.string().trim().max(20).optional(),
  pan: z.string().trim().max(20).optional(),
  bankAccountName: z.string().trim().max(120).optional(),
  bankAccountType: z.string().trim().max(40).optional(),
  bankAccountNumber: z.string().trim().max(40).optional(),
  bankIfsc: z.string().trim().max(20).optional(),
  bankNameBranch: z.string().trim().max(160).optional(),
  upiId: z.string().trim().max(120).optional(),
  defaultPaymentTerms: z.string().trim().max(80).optional(),
  defaultInvoiceNotes: z.string().trim().max(2000).optional(),
  signatoryLabel: z.string().trim().max(120).optional(),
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
  employmentType: z.enum(EMPLOYMENT_TYPES).default("IN_HOUSE"),
  specialty: z.string().trim().max(100).optional(),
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
    employmentType: z.enum(EMPLOYMENT_TYPES).optional(),
    specialty: z.string().trim().max(100).nullable().optional(),
    reportsToUid: z.string().trim().min(1).max(120).nullable().optional(),
    assignedBrandIds: z.array(z.string().trim().min(1)).max(50).optional(),
    permissions: z.array(z.string().trim().min(1)).max(50).optional(),
    isActive: z.boolean().optional(),
    displayName: z.string().trim().min(2).max(120).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one member field must be provided.",
  });

export const createBrandSchema = z.object({
  brandCode: brandCodeSchema.optional(),
  name: z.string().trim().min(2).max(120),
  legalName: z.string().trim().max(160).optional(),
  sector: z.string().trim().max(100).optional(),
  instagramHandle: z.string().trim().max(80).optional(),
  caseStudyUrl: z.string().url().optional(),
  services: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
  engagementType: z.enum(ENGAGEMENT_TYPES).default("RETAINER"),
  status: z.enum(BRAND_STATUSES).default("ONBOARDING"),
  packageName: z.string().trim().max(100).optional(),
  monthlyFeePaise: paiseSchema.default(0),
  advanceReceived: z.boolean().optional(),
  advanceAmountPaise: paiseSchema.optional(),
  reelCount: z.number().int().min(0).max(500).optional(),
  postCarouselCount: z.number().int().min(0).max(500).optional(),
  storyCount: z.number().int().min(0).max(1000).optional(),
  currency: currencySchema,
  billingDay: z.number().int().min(1).max(31).optional(),
  startDate: isoDateSchema.optional(),
  renewalDate: isoDateSchema.optional(),
  accountManagerId: z.string().trim().min(1).optional(),
  billingAddress: z.string().trim().max(400).optional(),
  gstin: z.string().trim().max(20).optional(),
  placeOfSupply: z.string().trim().max(120).optional(),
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

export const createPublicationSchema = z
  .object({
    brandId: z.string().trim().min(1),
    contentId: z.string().trim().min(1),
    platform: z.enum(PLATFORMS),
    scheduledAt: isoTimestampSchema.optional(),
    status: z
      .enum(PUBLICATION_STATUSES)
      .refine((s) => s !== "PUBLISHED", {
        message: "Use mark-published workflow to mark a post PUBLISHED.",
      })
      .default("DRAFT"),
  })
  .refine((val) => val.status !== "SCHEDULED" || Boolean(val.scheduledAt), {
    message: "Scheduled publications require a scheduledAt timestamp.",
    path: ["scheduledAt"],
  });

export const markPublishedSchema = z.object({
  publishedAt: isoTimestampSchema,
  postUrl: z.string().url(),
  publishedById: z.string().trim().min(1).optional(),
});

export const createInvoiceSchema = z
  .object({
    brandId: z.string().trim().min(1),
    clientContactName: z.string().trim().max(120).optional(),
    invoiceNumber: z.string().trim().min(2).max(50),
    billingPeriodStart: isoDateSchema,
    billingPeriodEnd: isoDateSchema,
    dueAt: isoTimestampSchema.optional(),
    paymentTerms: z.string().trim().max(80).optional(),
    taxLabel: z.string().trim().max(80).optional(),
    currency: currencySchema,
    lineItems: z
      .array(
        z.object({
          description: z.string().trim().min(1).max(300),
          details: z.string().trim().max(400).optional(),
          sacCode: z.string().trim().max(20).optional(),
          quantity: z.number().int().positive().max(10000),
          unitAmountPaise: paiseSchema,
        }),
      )
      .min(1)
      .max(50),
    taxPaise: paiseSchema.default(0),
    invoiceFileId: z.string().trim().min(1).optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .refine((v) => v.billingPeriodEnd >= v.billingPeriodStart, {
    message: "billingPeriodEnd must be on or after billingPeriodStart.",
    path: ["billingPeriodEnd"],
  });

export const recordPaymentSchema = z.object({
  amountPaise: positivePaiseSchema,
  currency: currencySchema,
  paidAt: isoTimestampSchema,
  method: z.string().trim().min(2).max(60),
  transactionReference: z.string().trim().min(1).max(120),
  proofFileId: z.string().trim().min(1).optional(),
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
  paidById: z.string().trim().min(1).optional(),
  paidAt: isoTimestampSchema.optional(),
  receiptFileId: z.string().trim().min(1).optional(),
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

export const createBrandContactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  designation: z.string().trim().max(100).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional(),
  isPrimary: z.boolean().default(false),
  notes: z.string().trim().max(1000).optional(),
});

const deliverableTargetRuleSchema = z.object({
  targetCount: z.number().int().min(0).max(500),
  countingRule: z.enum(DELIVERABLE_COUNTING_RULES).default("CREATIVE"),
});

export const deliverableTargetsMapSchema = z
  .object({
    REEL: deliverableTargetRuleSchema.optional(),
    CAROUSEL: deliverableTargetRuleSchema.optional(),
    STORY: deliverableTargetRuleSchema.optional(),
    STATIC_POST: deliverableTargetRuleSchema.optional(),
    OTHER: deliverableTargetRuleSchema.optional(),
  })
  .default({});

export const createBrandPackageSchema = z
  .object({
    packageName: z.string().trim().min(2).max(100),
    effectiveFrom: isoDateSchema,
    effectiveTo: isoDateSchema.optional(),
    feePaise: paiseSchema,
    currency: currencySchema,
    deliverableRules: deliverableTargetsMapSchema,
    notes: z.string().trim().max(1000).optional(),
  })
  .refine((v) => !v.effectiveTo || v.effectiveTo >= v.effectiveFrom, {
    message: "effectiveTo must be on or after effectiveFrom.",
    path: ["effectiveTo"],
  });

export const updateContentItemSchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    contentType: z.enum(CONTENT_TYPES).optional(),
    platforms: z.array(z.enum(PLATFORMS)).min(1).max(10).optional(),
    brief: z.string().trim().max(8000).optional(),
    referenceUrls: z.array(z.string().url()).max(20).optional(),
    caption: z.string().trim().max(5000).optional(),
    cta: z.string().trim().max(500).optional(),
    hashtags: z.array(z.string().trim().max(80)).max(30).optional(),
    priority: z.enum(PRIORITIES).optional(),
    workflowStatus: z.enum(CONTENT_WORKFLOW_STATUSES).optional(),
    cancellationReason: z.string().trim().max(500).optional(),
    plannedDate: isoDateSchema.nullable().optional(),
    targetPublishDate: isoDateSchema.nullable().optional(),
    ownerId: z.string().trim().min(1).nullable().optional(),
    campaignName: z.string().trim().max(120).nullable().optional(),
    manualDeliveryException: z
      .object({
        delivered: z.boolean(),
        reason: z.string().trim().min(3).max(500),
      })
      .nullable()
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one content field must be provided.",
  });

export const createDeliverablePlanSchema = z
  .object({
    brandId: z.string().trim().min(1),
    periodStart: isoDateSchema,
    periodEnd: isoDateSchema,
    status: z.enum(["DRAFT", "ACTIVE", "CLOSED"]).default("ACTIVE"),
    targets: deliverableTargetsMapSchema,
    notes: z.string().trim().max(1000).optional(),
  })
  .refine((v) => v.periodEnd >= v.periodStart, {
    message: "periodEnd must be on or after periodStart.",
    path: ["periodEnd"],
  });

export const updateDeliverablePlanSchema = z
  .object({
    status: z.enum(["DRAFT", "ACTIVE", "CLOSED"]).optional(),
    targets: deliverableTargetsMapSchema.optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one deliverable plan field must be provided.",
  });

export const updateShootSchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    shootType: z.enum(SHOOT_TYPES).optional(),
    startsAt: isoTimestampSchema.optional(),
    endsAt: isoTimestampSchema.optional(),
    timezone: z.string().trim().min(1).optional(),
    location: z.string().trim().min(2).max(300).optional(),
    status: z.enum(SHOOT_STATUSES).optional(),
    shotList: z.array(z.string().trim().min(1).max(300)).max(100).optional(),
    props: z.array(z.string().trim().min(1).max(200)).max(50).optional(),
    crew: z
      .array(
        z.object({
          uid: z.string().trim().min(1),
          name: z.string().trim().min(1).max(120),
          responsibility: z.string().trim().min(1).max(120),
        }),
      )
      .max(25)
      .optional(),
    contentIds: z.array(z.string().trim().min(1)).max(50).optional(),
    rawFootage: z
      .object({
        driveUrl: z.string().url().optional().or(z.literal("")),
        notes: z.string().trim().max(1000).optional(),
      })
      .optional(),
    notes: z.string().trim().max(4000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one shoot field must be provided.",
  });

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().max(4000).optional(),
    taskType: z.string().trim().min(2).max(60).optional(),
    assigneeId: z.string().trim().min(1).nullable().optional(),
    status: z.enum(TASK_STATUSES).optional(),
    blockerReason: z.string().trim().max(500).nullable().optional(),
    priority: z.enum(PRIORITIES).optional(),
    startDate: isoDateSchema.nullable().optional(),
    dueAt: isoTimestampSchema.nullable().optional(),
    estimatedMinutes: z.number().int().positive().max(10000).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one task field must be provided.",
  })
  .refine((val) => val.status !== "BLOCKED" || Boolean(val.blockerReason?.trim()), {
    message: "Blocked tasks require a blockerReason.",
    path: ["blockerReason"],
  });

export const createApprovalFeedbackSchema = z.object({
  body: z.string().trim().min(1).max(4000),
});

export const updatePublicationSchema = z
  .object({
    platform: z.enum(PLATFORMS).optional(),
    scheduledAt: isoTimestampSchema.nullable().optional(),
    status: z
      .enum(PUBLICATION_STATUSES)
      .refine((s) => s !== "PUBLISHED", {
        message: "Use /mark-published endpoint to mark a publication PUBLISHED.",
      })
      .optional(),
    postUrl: z.string().url().nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one publication field must be provided.",
  });

const nonNegIntMetric = z.number().int().min(0).max(1_000_000_000);

export const createPublicationMetricSchema = z
  .object({
    capturedAt: isoTimestampSchema,
    reach: nonNegIntMetric.optional(),
    views: nonNegIntMetric.optional(),
    likes: nonNegIntMetric.optional(),
    comments: nonNegIntMetric.optional(),
    shares: nonNegIntMetric.optional(),
    saves: nonNegIntMetric.optional(),
    storyFrames: nonNegIntMetric.optional(),
    source: z.enum(METRIC_SOURCES).default("MANUAL"),
    notes: z.string().trim().max(1000).optional(),
  })
  .refine(
    (val) =>
      val.reach !== undefined ||
      val.views !== undefined ||
      val.likes !== undefined ||
      val.comments !== undefined ||
      val.shares !== undefined ||
      val.saves !== undefined ||
      val.storyFrames !== undefined,
    {
      message: "Provide at least one performance metric value.",
    },
  );

export const updateCommunicationSchema = z
  .object({
    contactId: z.string().trim().min(1).nullable().optional(),
    occurredAt: isoTimestampSchema.optional(),
    channel: z.enum(COMMUNICATION_CHANNELS).optional(),
    summary: z.string().trim().min(2).max(4000).optional(),
    pendingFrom: z.enum(PENDING_PARTIES).optional(),
    followUpAt: isoTimestampSchema.nullable().optional(),
    status: z.enum(COMMUNICATION_STATUSES).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one communication field must be provided.",
  });

export const resolveCommunicationSchema = z.object({
  resolutionNotes: z.string().trim().max(1000).optional(),
});

export const updateInvoiceSchema = z
  .object({
    invoiceNumber: z.string().trim().min(2).max(50).optional(),
    clientContactName: z.string().trim().max(120).nullable().optional(),
    billingPeriodStart: isoDateSchema.optional(),
    billingPeriodEnd: isoDateSchema.optional(),
    dueAt: isoTimestampSchema.nullable().optional(),
    paymentTerms: z.string().trim().max(80).nullable().optional(),
    taxLabel: z.string().trim().max(80).nullable().optional(),
    lineItems: z
      .array(
        z.object({
          description: z.string().trim().min(1).max(300),
          details: z.string().trim().max(400).optional(),
          sacCode: z.string().trim().max(20).optional(),
          quantity: z.number().int().positive().max(10000),
          unitAmountPaise: paiseSchema,
        }),
      )
      .min(1)
      .max(50)
      .optional(),
    taxPaise: paiseSchema.optional(),
    invoiceFileId: z.string().trim().min(1).nullable().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
    status: z.enum(["DRAFT", "CANCELLED"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one invoice field must be provided.",
  });

export const issueInvoiceSchema = z.object({
  issuedAt: isoTimestampSchema.optional(),
  dueAt: isoTimestampSchema,
  invoiceFileId: z.string().trim().min(1).optional(),
});

export const refundPaymentSchema = z.object({
  paymentId: z.string().trim().min(1),
  amountPaise: positivePaiseSchema,
  refundedAt: isoTimestampSchema,
  method: z.string().trim().min(2).max(60).default("BANK_TRANSFER"),
  transactionReference: z.string().trim().min(1).max(120),
  reason: z.string().trim().min(3).max(1000),
  idempotencyKey: z.string().trim().min(8).max(128),
});

export const updateExpenseSchema = z
  .object({
    category: z.string().trim().min(2).max(80).optional(),
    vendorOrPayee: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().min(2).max(500).optional(),
    incurredAt: isoTimestampSchema.optional(),
    amountPaise: positivePaiseSchema.optional(),
    paymentMethod: z.string().trim().min(2).max(60).optional(),
    status: z.enum(EXPENSE_STATUSES).optional(),
    paidById: z.string().trim().min(1).nullable().optional(),
    paidAt: isoTimestampSchema.nullable().optional(),
    receiptFileId: z.string().trim().min(1).nullable().optional(),
    brandId: z.string().trim().min(1).nullable().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one expense field must be provided.",
  });

export const markNotificationReadSchema = z.object({
  read: z.boolean().default(true),
});

export const markAllNotificationsReadSchema = z.object({
  action: z.literal("mark_all_read").default("mark_all_read"),
});

export const dailyDigestJobSchema = z.object({
  dateKey: isoDateSchema.optional(),
  force: z.boolean().optional().default(false),
});

export const updateMyProfileSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, "Display name must be at least 2 characters.")
      .max(120)
      .optional(),
    specialty: z.string().trim().max(100).nullable().optional(),
    photoUrl: z
      .string()
      .trim()
      .max(200_000, "Profile picture is too large after compression.")
      .refine(
        (val) =>
          val.startsWith("https://") ||
          /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(val),
        "Profile picture must be a PNG, JPEG, or WebP image.",
      )
      .nullable()
      .optional(),
  })
  .refine(
    (data) =>
      data.displayName !== undefined ||
      data.specialty !== undefined ||
      data.photoUrl !== undefined,
    {
      message: "Provide displayName, specialty, or photoUrl to update.",
    },
  );

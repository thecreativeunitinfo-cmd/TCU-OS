export const DEFAULT_ORG_ID = "tcu";
export const DEFAULT_TIMEZONE = "Asia/Kolkata";
export const DEFAULT_CURRENCY = "INR";
export const CURRENT_SCHEMA_VERSION = 1;

export const PRIMARY_TCU_ROLES = [
  "FOUNDER_DIRECTOR",
  "HR_MANAGER_PR",
  "EVENT_FULLSTACK_DEV",
  "UI_UX_GRAPHIC_DESIGNER",
  "EXECUTIVE_MANAGER",
] as const;

export type PrimaryTcuRole = (typeof PRIMARY_TCU_ROLES)[number];

export const ROLES = [
  ...PRIMARY_TCU_ROLES,
  "SUPERADMIN",
  "OWNER",
  "ADMIN",
  "OPS_MANAGER",
  "ACCOUNT_MANAGER",
  "CONTENT_STRATEGIST",
  "PRODUCTION",
  "EDITOR",
  "PUBLISHER",
  "FINANCE",
  "FREELANCER",
  "VIEWER",
] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  FOUNDER_DIRECTOR: "Founder & Director (Admin)",
  HR_MANAGER_PR: "HR Manager & PR (Admin)",
  EVENT_FULLSTACK_DEV: "Event Management & Full Stack Developer",
  UI_UX_GRAPHIC_DESIGNER: "UI/UX & Graphic Designer",
  EXECUTIVE_MANAGER: "Executive Manager",
  SUPERADMIN: "Founder & Owner (Superadmin)",
  OWNER: "Founder / Owner (Admin)",
  ADMIN: "Admin",
  OPS_MANAGER: "Ops Manager",
  ACCOUNT_MANAGER: "Account Manager",
  CONTENT_STRATEGIST: "Content Strategist",
  PRODUCTION: "Production",
  EDITOR: "Editor",
  PUBLISHER: "Publisher",
  FINANCE: "Finance",
  FREELANCER: "Freelancer",
  VIEWER: "Viewer",
};

export const ROLE_ACCESS_SUMMARIES: Record<PrimaryTcuRole, string> = {
  FOUNDER_DIRECTOR: "Full Admin access across team roles, brands, production, finance, and settings.",
  HR_MANAGER_PR: "Full Admin access across team & RBAC, HR/PR communications, brands, production, and finance.",
  EVENT_FULLSTACK_DEV: "Events, shoots, content, tasks, approvals, publishing, and communications (no Finance or User Admin).",
  UI_UX_GRAPHIC_DESIGNER: "Creative assets, content pipeline, design approvals, tasks, and brand specs (no Finance or User Admin).",
  EXECUTIVE_MANAGER: "Full brand, content, shoot, approval, and publishing operations + read-only Finance & Team visibility.",
};

export function formatRoleLabel(role?: string | null): string {
  if (!role) return "TCU Member";
  return ROLE_LABELS[role as Role] ?? role.replaceAll("_", " ");
}

export function isSuperAdminRole(role?: string | null): boolean {
  return role === "SUPERADMIN";
}

export function isAdminRole(role?: string | null): boolean {
  return (
    role === "SUPERADMIN" ||
    role === "FOUNDER_DIRECTOR" ||
    role === "HR_MANAGER_PR" ||
    role === "OWNER" ||
    role === "ADMIN"
  );
}

export const EMPLOYMENT_TYPES = ["IN_HOUSE", "FREELANCE", "INTERN"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const ENGAGEMENT_TYPES = ["RETAINER", "FREELANCE", "PROJECT"] as const;
export type EngagementType = (typeof ENGAGEMENT_TYPES)[number];

export const BRAND_STATUSES = ["ONBOARDING", "ACTIVE", "PAUSED", "ARCHIVED"] as const;
export type BrandStatus = (typeof BRAND_STATUSES)[number];

export const CONTENT_TYPES = ["REEL", "CAROUSEL", "STORY", "STATIC_POST", "OTHER"] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

export const PLATFORMS = ["INSTAGRAM", "FACEBOOK", "YOUTUBE", "LINKEDIN", "OTHER"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const CONTENT_WORKFLOW_STATUSES = [
  "BACKLOG",
  "PLANNED",
  "IN_PRODUCTION",
  "IN_REVIEW",
  "APPROVED",
  "READY_TO_PUBLISH",
  "PUBLISHED",
  "CANCELLED",
] as const;
export type ContentWorkflowStatus = (typeof CONTENT_WORKFLOW_STATUSES)[number];

export const SHOOT_TYPES = ["PRODUCT", "LIFESTYLE", "FOUNDER", "EVENT", "OTHER"] as const;
export type ShootType = (typeof SHOOT_TYPES)[number];

export const SHOOT_STATUSES = [
  "PLANNED",
  "SCHEDULED",
  "COMPLETED",
  "RESCHEDULED",
  "CANCELLED",
] as const;
export type ShootStatus = (typeof SHOOT_STATUSES)[number];

export const TASK_STATUSES = [
  "NOT_STARTED",
  "IN_PROGRESS",
  "REVIEW",
  "BLOCKED",
  "REVISION",
  "COMPLETED",
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const APPROVAL_REVIEW_TYPES = ["INTERNAL", "CLIENT"] as const;
export type ApprovalReviewType = (typeof APPROVAL_REVIEW_TYPES)[number];

export const APPROVAL_STATUSES = [
  "PENDING",
  "APPROVED",
  "REVISION_REQUIRED",
  "REJECTED",
] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const PUBLICATION_STATUSES = [
  "DRAFT",
  "SCHEDULED",
  "PUBLISHED",
  "MISSED",
  "CANCELLED",
] as const;
export type PublicationStatus = (typeof PUBLICATION_STATUSES)[number];

export const DELIVERABLE_COUNTING_RULES = ["CREATIVE", "PER_PLATFORM"] as const;
export type DeliverableCountingRule = (typeof DELIVERABLE_COUNTING_RULES)[number];

export const INVOICE_STATUSES = [
  "DRAFT",
  "ISSUED",
  "PARTIALLY_PAID",
  "PAID",
  "OVERDUE",
  "CANCELLED",
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const PAYMENT_STATUSES = ["SUCCESS", "PENDING", "FAILED", "REFUNDED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const EXPENSE_STATUSES = ["PLANNED", "PENDING", "PAID", "CANCELLED"] as const;
export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number];

export const COMMUNICATION_CHANNELS = [
  "WHATSAPP",
  "EMAIL",
  "CALL",
  "MEETING",
  "OTHER",
] as const;
export type CommunicationChannel = (typeof COMMUNICATION_CHANNELS)[number];

export const PENDING_PARTIES = ["TCU", "CLIENT", "VENDOR", "NONE"] as const;
export type PendingParty = (typeof PENDING_PARTIES)[number];

export const COMMUNICATION_STATUSES = ["OPEN", "FOLLOW_UP", "RESOLVED"] as const;
export type CommunicationStatus = (typeof COMMUNICATION_STATUSES)[number];

export const NOTIFICATION_TYPES = [
  "TASK_ASSIGNED",
  "APPROVAL_REQUESTED",
  "APPROVAL_DECISION",
  "SHOOT_ASSIGNED",
  "FOLLOWUP_DUE",
  "INVOICE_OVERDUE",
  "DAILY_DIGEST",
  "SYSTEM",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const JOB_RUN_STATUSES = ["STARTED", "COMPLETED", "FAILED"] as const;
export type JobRunStatus = (typeof JOB_RUN_STATUSES)[number];

export const FILE_CATEGORIES = [
  "logos",
  "briefs",
  "drafts",
  "finals",
  "invoices",
  "receipts",
] as const;
export type FileCategory = (typeof FILE_CATEGORIES)[number];

export interface FileAssetDoc {
  id: string;
  organizationId: string;
  brandId?: string;
  storageKey: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  category: FileCategory;
  relatedEntityType: string;
  relatedEntityId: string;
  uploadedById: string;
  status: "PENDING" | "READY" | "ARCHIVED";
  schemaVersion: number;
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BrandContactDoc {
  id: string;
  organizationId: string;
  brandId: string;
  brandName: string;
  name: string;
  designation?: string;
  email?: string;
  phone?: string;
  isPrimary: boolean;
  notes?: string;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface DeliverableTargetRule {
  targetCount: number;
  countingRule: DeliverableCountingRule;
}

export interface BrandPackageDoc {
  id: string;
  organizationId: string;
  brandId: string;
  brandName: string;
  packageName: string;
  effectiveFrom: string;
  effectiveTo?: string;
  feePaise: number;
  currency: string;
  deliverableRules: Partial<Record<ContentType, DeliverableTargetRule>>;
  notes?: string;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface ManualDeliveryException {
  delivered: boolean;
  reason: string;
  markedById: string;
  markedAt: string;
}

export interface ContentItemDoc {
  id: string;
  organizationId: string;
  brandId: string;
  brandName: string;
  contentCode: string;
  title: string;
  contentType: ContentType;
  platforms: Platform[];
  brief: string;
  referenceUrls: string[];
  caption?: string;
  cta?: string;
  hashtags?: string[];
  priority: Priority;
  workflowStatus: ContentWorkflowStatus;
  cancellationReason?: string;
  plannedDate?: string;
  targetPublishDate?: string;
  ownerId?: string;
  ownerName?: string;
  campaignName?: string;
  shootIds?: string[];
  latestApprovalStatus?: ApprovalStatus;
  manualDeliveryException?: ManualDeliveryException;
  schemaVersion: number;
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeliverablePlanDoc {
  id: string;
  organizationId: string;
  brandId: string;
  brandName: string;
  periodStart: string;
  periodEnd: string;
  status: "DRAFT" | "ACTIVE" | "CLOSED";
  targets: Partial<Record<ContentType, DeliverableTargetRule>>;
  notes?: string;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export const METRIC_SOURCES = ["MANUAL", "IMPORT", "API"] as const;
export type MetricSource = (typeof METRIC_SOURCES)[number];

export interface PublicationMetricSnapshot {
  capturedAt: string;
  reach?: number;
  views?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  saves?: number;
  storyFrames?: number;
  engagementRate?: number | null;
}

export interface PublicationDoc {
  id: string;
  organizationId: string;
  brandId: string;
  brandName: string;
  contentId: string;
  contentTitle: string;
  platform: Platform;
  scheduledAt?: string;
  publishedAt?: string;
  publishedById?: string;
  status: PublicationStatus;
  postUrl?: string;
  latestMetrics?: PublicationMetricSnapshot;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublicationMetricDoc {
  id: string;
  organizationId: string;
  publicationId: string;
  brandId: string;
  brandName: string;
  platform: Platform;
  capturedAt: string;
  reach?: number;
  views?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  saves?: number;
  storyFrames?: number;
  source: MetricSource;
  notes?: string;
  recordedById: string;
  schemaVersion: number;
  createdAt: string;
}

export interface CommunicationDoc {
  id: string;
  organizationId: string;
  brandId: string;
  brandName: string;
  contactId?: string;
  contactName?: string;
  occurredAt: string;
  channel: CommunicationChannel;
  summary: string;
  pendingFrom: PendingParty;
  followUpAt?: string;
  status: CommunicationStatus;
  resolutionNotes?: string;
  resolvedAt?: string;
  resolvedById?: string;
  createdById: string;
  createdByName?: string;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardSummaryDoc {
  id: string;
  organizationId: string;
  periodKey: string;
  activeBrands: number;
  totalBrands: number;
  inProductionCount: number;
  pendingApprovalsCount: number;
  scheduledPublicationsCount: number;
  publishedThisPeriodCount: number;
  upcomingShootsCount: number;
  overdueTasksCount: number;
  overdueFollowUpsCount: number;
  generatedAt: string;
  schemaVersion: number;
}

export interface MonthlyBrandStatDoc {
  id: string;
  organizationId: string;
  brandId: string;
  brandName: string;
  periodKey: string;
  publishedCount: number;
  scheduledCount: number;
  totalReach: number;
  totalViews: number;
  openTasksCount: number;
  pendingApprovalsCount: number;
  openFollowUpsCount: number;
  generatedAt: string;
  schemaVersion: number;
}

export interface ShootCrewMember {
  uid: string;
  name: string;
  responsibility: string;
}

export interface ShootDoc {
  id: string;
  organizationId: string;
  brandId: string;
  brandName: string;
  title: string;
  shootType: ShootType;
  startsAt: string;
  endsAt: string;
  timezone: string;
  location: string;
  status: ShootStatus;
  shotList: string[];
  props: string[];
  crew: ShootCrewMember[];
  contentIds: string[];
  rawFootage?: {
    driveUrl?: string;
    notes?: string;
    handoffAt?: string;
    handoffById?: string;
  };
  notes?: string;
  createdById: string;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProductionTaskDoc {
  id: string;
  organizationId: string;
  brandId?: string;
  brandName?: string;
  contentId?: string;
  contentTitle?: string;
  shootId?: string;
  title: string;
  description: string;
  taskType: string;
  assigneeId?: string;
  assigneeName?: string;
  createdById: string;
  status: TaskStatus;
  blockerReason?: string;
  priority: Priority;
  startDate?: string;
  dueAt?: string;
  completedAt?: string;
  completedById?: string;
  estimatedMinutes?: number;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalDoc {
  id: string;
  organizationId: string;
  brandId: string;
  brandName: string;
  contentId: string;
  contentTitle: string;
  reviewType: ApprovalReviewType;
  reviewerId?: string;
  reviewerName?: string;
  status: ApprovalStatus;
  submittedById: string;
  submittedByName?: string;
  submittedAt: string;
  decidedById?: string;
  decidedAt?: string;
  revisionNumber: number;
  draftFileId?: string;
  finalFileId?: string;
  draftUrl?: string;
  finalUrl?: string;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalFeedbackDoc {
  id: string;
  organizationId: string;
  approvalId: string;
  contentId: string;
  authorId: string;
  authorName: string;
  decision?: ApprovalStatus;
  body: string;
  createdAt: string;
}

export interface OrganizationDoc {
  id: string;
  name: string;
  timezone: string;
  defaultCurrency: string;
  deliverableCountingRule: DeliverableCountingRule;
  tagline?: string;
  registeredAddress?: string;
  billingEmail?: string;
  billingPhone?: string;
  website?: string;
  gstin?: string;
  pan?: string;
  bankAccountName?: string;
  bankAccountType?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  bankNameBranch?: string;
  upiId?: string;
  defaultPaymentTerms?: string;
  defaultInvoiceNotes?: string;
  signatoryLabel?: string;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface MemberDoc {
  uid: string;
  organizationId: string;
  displayName: string;
  email: string;
  role: Role;
  designation?: string;
  phone?: string;
  photoUrl?: string;
  employmentType?: EmploymentType;
  specialty?: string;
  reportsToUid?: string;
  assignedBrandIds: string[];
  permissions: string[];
  isActive: boolean;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface InvitationDoc {
  id: string;
  organizationId: string;
  email: string;
  displayName: string;
  role: Role;
  designation?: string;
  phone?: string;
  photoUrl?: string;
  employmentType?: EmploymentType;
  specialty?: string;
  reportsToUid?: string;
  assignedBrandIds: string[];
  permissions: string[];
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  invitedById: string;
  expiresAt: string;
  acceptedAt?: string;
  acceptedByUid?: string;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface AccessRequestDoc {
  id: string;
  organizationId: string;
  uid?: string;
  email: string;
  displayName: string;
  phone?: string;
  designation?: string;
  requestedRole: Role;
  employmentType: EmploymentType;
  note?: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reviewedByUid?: string;
  reviewedAt?: string;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface CustomRolePermissions {
  brandsManage: boolean;
  contentManage: boolean;
  financeRead: boolean;
  financeWrite: boolean;
  teamManage: boolean;
  allBrands: boolean;
}

export interface CustomRoleDoc {
  id: string;
  organizationId: string;
  key: string;
  label: string;
  description?: string;
  permissions: CustomRolePermissions;
  createdByUid: string;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface BrandDoc {
  id: string;
  organizationId: string;
  brandCode: string;
  name: string;
  legalName?: string;
  logoFileId?: string;
  sector?: string;
  instagramHandle?: string;
  caseStudyUrl?: string;
  services?: string[];
  engagementType?: EngagementType;
  status: BrandStatus;
  packageName?: string;
  monthlyFeePaise: number;
  advanceReceived?: boolean;
  advanceAmountPaise?: number;
  reelCount?: number;
  postCarouselCount?: number;
  storyCount?: number;
  currency: string;
  billingDay?: number;
  startDate?: string;
  renewalDate?: string;
  accountManagerId?: string;
  billingAddress?: string;
  gstin?: string;
  placeOfSupply?: string;
  notes?: string;
  schemaVersion: number;
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceLineItem {
  description: string;
  details?: string;
  sacCode?: string;
  quantity: number;
  unitAmountPaise: number;
  lineTotalPaise: number;
}

export interface InvoiceDoc {
  id: string;
  organizationId: string;
  brandId: string;
  brandName: string;
  clientContactName?: string;
  invoiceNumber: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
  issuedAt?: string;
  dueAt?: string;
  paymentTerms?: string;
  taxLabel?: string;
  currency: string;
  lineItems: InvoiceLineItem[];
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
  paidPaise: number;
  outstandingPaise: number;
  status: InvoiceStatus;
  invoiceFileId?: string;
  notes?: string;
  createdById: string;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentDoc {
  id: string;
  organizationId: string;
  invoiceId: string;
  invoiceNumber: string;
  brandId: string;
  brandName: string;
  amountPaise: number;
  currency: string;
  paidAt: string;
  method: string;
  transactionReference: string;
  proofFileId?: string;
  status: PaymentStatus;
  recordedById: string;
  notes?: string;
  idempotencyKey: string;
  refundOfPaymentId?: string;
  createdAt: string;
}

export interface PaymentIdempotencyDoc {
  id: string; // deterministic key
  organizationId: string;
  paymentId: string;
  invoiceId: string;
  amountPaise: number;
  type: "PAYMENT" | "REFUND";
  createdAt: string;
}

export interface ExpenseDoc {
  id: string;
  organizationId: string;
  expenseCode: string;
  category: string;
  vendorOrPayee: string;
  description: string;
  incurredAt: string;
  amountPaise: number;
  currency: string;
  paymentMethod: string;
  status: ExpenseStatus;
  paidById?: string;
  paidByName?: string;
  paidAt?: string;
  receiptFileId?: string;
  brandId?: string;
  brandName?: string;
  notes?: string;
  createdById: string;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface AuditEventDoc {
  id: string;
  organizationId: string;
  actorUserId: string;
  entityType: string;
  entityId: string;
  action: string;
  correlationId: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  createdAt: string;
}

export interface NotificationDoc {
  id: string;
  organizationId: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  entityType?: string;
  entityId?: string;
  brandId?: string;
  brandName?: string;
  linkHref?: string;
  dedupeKey?: string;
  readAt?: string | null;
  createdAt: string;
}

export interface JobRunDoc {
  id: string; // deterministic: e.g. daily-digest_YYYY-MM-DD
  organizationId: string;
  jobName: "daily-digest";
  dateKey: string;
  status: JobRunStatus;
  triggeredBy: string;
  summary: {
    overdueTasksCount: number;
    dueFollowupsCount: number;
    upcomingShootsCount: number;
    overdueInvoicesDetected: number;
    invoicesTransitionedOverdue: number;
    notificationsCreated: number;
  };
  errorMessage?: string;
  startedAt: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

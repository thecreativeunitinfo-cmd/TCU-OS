export const DEFAULT_ORG_ID = "tcu";
export const DEFAULT_TIMEZONE = "Asia/Kolkata";
export const DEFAULT_CURRENCY = "INR";
export const CURRENT_SCHEMA_VERSION = 1;

export const ROLES = [
  "OWNER",
  "ADMIN",
  "OPS_MANAGER",
  "ACCOUNT_MANAGER",
  "CONTENT_STRATEGIST",
  "PRODUCTION",
  "EDITOR",
  "PUBLISHER",
  "FINANCE",
  "VIEWER",
] as const;

export type Role = (typeof ROLES)[number];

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

export interface OrganizationDoc {
  id: string;
  name: string;
  timezone: string;
  defaultCurrency: string;
  deliverableCountingRule: DeliverableCountingRule;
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

export interface BrandDoc {
  id: string;
  organizationId: string;
  brandCode: string;
  name: string;
  legalName?: string;
  logoFileId?: string;
  status: BrandStatus;
  packageName?: string;
  monthlyFeePaise: number;
  currency: string;
  billingDay?: number;
  startDate?: string;
  renewalDate?: string;
  accountManagerId?: string;
  notes?: string;
  schemaVersion: number;
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unitAmountPaise: number;
  lineTotalPaise: number;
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

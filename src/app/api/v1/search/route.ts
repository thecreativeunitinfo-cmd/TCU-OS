import { NextRequest } from "next/server";
import { handleApiError, okList } from "@/lib/api/response";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { canAccessRecord } from "@/server/permissions/rbac";
import type {
  BrandDoc,
  CommunicationDoc,
  ContentItemDoc,
  InvoiceDoc,
  ProductionTaskDoc,
  PublicationDoc,
  ShootDoc,
} from "@/types/domain";

export interface GlobalSearchHit {
  id: string;
  category: "BRAND" | "CONTENT" | "SHOOT" | "TASK" | "PUBLICATION" | "COMMUNICATION" | "INVOICE";
  title: string;
  subtitle: string;
  href: string;
}

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const q = (req.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase();
    if (q.length < 2) {
      return okList<GlobalSearchHit>([]);
    }

    const [brandSnap, contentSnap, shootSnap, taskSnap, pubSnap, commSnap, invSnap] =
      await Promise.all([
        canAccessRecord(ctx.member, "brands", "read")
          ? orgCollection("brands", ctx.orgId).get()
          : Promise.resolve(null),
        canAccessRecord(ctx.member, "content", "read")
          ? orgCollection("contentItems", ctx.orgId).get()
          : Promise.resolve(null),
        canAccessRecord(ctx.member, "shoots", "read")
          ? orgCollection("shoots", ctx.orgId).get()
          : Promise.resolve(null),
        canAccessRecord(ctx.member, "tasks", "read")
          ? orgCollection("productionTasks", ctx.orgId).get()
          : Promise.resolve(null),
        canAccessRecord(ctx.member, "publishing", "read")
          ? orgCollection("publications", ctx.orgId).get()
          : Promise.resolve(null),
        canAccessRecord(ctx.member, "communications", "read")
          ? orgCollection("communications", ctx.orgId).get()
          : Promise.resolve(null),
        canAccessRecord(ctx.member, "invoices", "read")
          ? orgCollection("invoices", ctx.orgId).get()
          : Promise.resolve(null),
      ]);

    const hits: GlobalSearchHit[] = [];

    if (brandSnap) {
      for (const d of brandSnap.docs) {
        const b = d.data() as BrandDoc;
        if (!canAccessRecord(ctx.member, "brands", "read", b.id)) continue;
        if (
          b.name.toLowerCase().includes(q) ||
          b.brandCode.toLowerCase().includes(q) ||
          (b.sector ?? "").toLowerCase().includes(q)
        ) {
          hits.push({
            id: b.id,
            category: "BRAND",
            title: b.name,
            subtitle: b.packageName ?? b.status,
            href: `/brands/${b.id}`,
          });
        }
      }
    }

    if (contentSnap) {
      for (const d of contentSnap.docs) {
        const c = d.data() as ContentItemDoc;
        if (c.archivedAt || !canAccessRecord(ctx.member, "content", "read", c.brandId)) continue;
        if (
          c.title.toLowerCase().includes(q) ||
          c.contentCode.toLowerCase().includes(q) ||
          c.brandName.toLowerCase().includes(q)
        ) {
          hits.push({
            id: c.id,
            category: "CONTENT",
            title: `${c.contentCode} · ${c.title}`,
            subtitle: `${c.brandName} · ${c.workflowStatus}`,
            href: `/content/${c.id}`,
          });
        }
      }
    }

    if (shootSnap) {
      for (const d of shootSnap.docs) {
        const s = d.data() as ShootDoc;
        if (!canAccessRecord(ctx.member, "shoots", "read", s.brandId)) continue;
        if (
          s.title.toLowerCase().includes(q) ||
          s.location.toLowerCase().includes(q) ||
          s.brandName.toLowerCase().includes(q)
        ) {
          hits.push({
            id: s.id,
            category: "SHOOT",
            title: s.title,
            subtitle: `${s.brandName} · ${s.location}`,
            href: `/production/shoots/${s.id}`,
          });
        }
      }
    }

    if (taskSnap) {
      for (const d of taskSnap.docs) {
        const t = d.data() as ProductionTaskDoc;
        const allowed =
          t.assigneeId === ctx.uid || canAccessRecord(ctx.member, "tasks", "read", t.brandId);
        if (!allowed) continue;
        if (
          t.title.toLowerCase().includes(q) ||
          (t.brandName ?? "").toLowerCase().includes(q) ||
          (t.assigneeName ?? "").toLowerCase().includes(q)
        ) {
          hits.push({
            id: t.id,
            category: "TASK",
            title: t.title,
            subtitle: `${t.brandName ?? "Internal"} · ${t.status}`,
            href: "/tasks",
          });
        }
      }
    }

    if (pubSnap) {
      for (const d of pubSnap.docs) {
        const p = d.data() as PublicationDoc;
        if (!canAccessRecord(ctx.member, "publishing", "read", p.brandId)) continue;
        if (
          p.contentTitle.toLowerCase().includes(q) ||
          p.brandName.toLowerCase().includes(q) ||
          p.platform.toLowerCase().includes(q)
        ) {
          hits.push({
            id: p.id,
            category: "PUBLICATION",
            title: `${p.platform} · ${p.contentTitle}`,
            subtitle: `${p.brandName} · ${p.status}`,
            href: `/production/publishing/${p.id}`,
          });
        }
      }
    }

    if (commSnap) {
      for (const d of commSnap.docs) {
        const c = d.data() as CommunicationDoc;
        if (!canAccessRecord(ctx.member, "communications", "read", c.brandId)) continue;
        if (
          c.summary.toLowerCase().includes(q) ||
          c.brandName.toLowerCase().includes(q) ||
          (c.contactName ?? "").toLowerCase().includes(q)
        ) {
          hits.push({
            id: c.id,
            category: "COMMUNICATION",
            title: `${c.brandName} (${c.channel})`,
            subtitle: c.summary.slice(0, 72),
            href: "/brands/communications",
          });
        }
      }
    }

    if (invSnap) {
      for (const d of invSnap.docs) {
        const inv = d.data() as InvoiceDoc;
        if (!canAccessRecord(ctx.member, "invoices", "read", inv.brandId)) continue;
        if (
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.brandName.toLowerCase().includes(q)
        ) {
          hits.push({
            id: inv.id,
            category: "INVOICE",
            title: `${inv.invoiceNumber} · ${inv.brandName}`,
            subtitle: `Status: ${inv.status}`,
            href: `/finance/invoices/${inv.id}`,
          });
        }
      }
    }

    return okList(hits.slice(0, 20));
  } catch (err) {
    return handleApiError(err);
  }
}

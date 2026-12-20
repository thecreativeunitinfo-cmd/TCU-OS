import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { RealtimeSync } from "@/components/realtime/RealtimeSync";
import { isAuthEnabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { canAccessRecord } from "@/server/permissions/rbac";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  let ctx;
  try {
    ctx = await requireSession();
  } catch {
    redirect("/login");
  }

  return (
    <AppShell
      userEmail={ctx.email}
      userDisplayName={ctx.member.displayName}
      userRole={ctx.member.role}
      userPhotoUrl={ctx.member.photoUrl}
      authEnabled={isAuthEnabled()}
      canAccessFinance={canAccessRecord(ctx.member, "invoices", "read")}
      canAccessTeam={ctx.member.isActive}
    >
      <RealtimeSync orgId={ctx.orgId} uid={ctx.uid} />
      {children}
    </AppShell>
  );
}

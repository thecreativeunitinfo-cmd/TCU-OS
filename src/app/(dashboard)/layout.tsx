import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { isAuthEnabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";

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
      userRole={ctx.member.role}
      authEnabled={isAuthEnabled()}
    >
      {children}
    </AppShell>
  );
}

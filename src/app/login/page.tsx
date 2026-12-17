import { redirect } from "next/navigation";
import { LoginClient } from "@/components/auth/LoginClient";
import { isAuthEnabled } from "@/server/auth/auth-flag";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  if (!isAuthEnabled()) {
    redirect("/overview");
  }
  return <LoginClient />;
}

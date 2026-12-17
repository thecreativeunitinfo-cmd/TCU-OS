import { redirect } from "next/navigation";
import { SignupClient } from "@/components/auth/SignupClient";
import { isAuthEnabled } from "@/server/auth/auth-flag";

export const dynamic = "force-dynamic";

export default function SignupPage() {
  if (!isAuthEnabled()) {
    redirect("/overview");
  }
  return <SignupClient />;
}

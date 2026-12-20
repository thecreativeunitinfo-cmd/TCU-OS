import { redirect } from "next/navigation";
import { SignupClient } from "@/components/auth/SignupClient";
import { isAuthEnabled } from "@/server/auth/auth-flag";

export const dynamic = "force-dynamic";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!isAuthEnabled()) {
    redirect("/overview");
  }
  const sp = await searchParams;
  const initialEmail = typeof sp.email === "string" ? sp.email : "";
  const approvalRequired = sp.reason === "approval_required";

  return (
    <SignupClient
      initialEmail={initialEmail}
      approvalRequired={approvalRequired}
    />
  );
}

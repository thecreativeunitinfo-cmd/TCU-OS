import { ModulePlaceholder } from "@/components/domain/ModulePlaceholder";

export default function FinancePage() {
  return (
    <ModulePlaceholder
      title="Finance"
      phase="Phase 5"
      description="Client invoices, idempotent partial payments, and separate internal expense tracking."
      capabilities={[
        "Server-computed integer paise invoices (INR)",
        "Idempotent transactional partial payments",
        "Separate internal expenses & R2 receipts",
        "Role-isolated Finance & Owner access only",
      ]}
      collections={["invoices", "payments", "expenses", "fileAssets"]}
    />
  );
}

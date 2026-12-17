import { ModulePlaceholder } from "@/components/domain/ModulePlaceholder";

export default function ReportsPage() {
  return (
    <ModulePlaceholder
      title="Reports & Analytics"
      phase="Phase 4"
      description="Deliverable reconciliation, content performance, team workload, and CSV exports."
      capabilities={[
        "Monthly deliverable target vs delivered",
        "Content performance & engagement rate",
        "Receivables & expense summaries (gated)",
        "Permission-aware UTF-8 CSV exports",
      ]}
      collections={["dashboardSummaries", "monthlyBrandStats"]}
    />
  );
}

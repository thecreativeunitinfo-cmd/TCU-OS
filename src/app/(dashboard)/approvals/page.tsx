import { ModulePlaceholder } from "@/components/domain/ModulePlaceholder";

export default function ApprovalsPage() {
  return (
    <ModulePlaceholder
      title="Approvals"
      phase="Phase 3"
      description="Separate Internal Review and Client Approval queues with auditable feedback history."
      capabilities={[
        "Distinct Internal vs Client review queues",
        "Transactional approve / revision / reject",
        "Append-only approvalFeedback history",
        "Automatic auditEvents logging",
      ]}
      collections={["approvals", "approvalFeedback", "auditEvents"]}
    />
  );
}

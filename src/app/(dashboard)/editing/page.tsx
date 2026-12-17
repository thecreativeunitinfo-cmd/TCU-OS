import { ModulePlaceholder } from "@/components/domain/ModulePlaceholder";

export default function EditingPage() {
  return (
    <ModulePlaceholder
      title="Editing Queue"
      phase="Phase 3"
      description="Editor assignment queues, draft asset uploads via R2, and revision tracking."
      capabilities={[
        "My Queue & cross-brand overdue filters",
        "Draft uploads to Cloudflare R2 (presigned URLs)",
        "Revision counter & status transitions",
        "Direct submission to Internal Review",
      ]}
      collections={["productionTasks", "contentItems", "fileAssets"]}
    />
  );
}

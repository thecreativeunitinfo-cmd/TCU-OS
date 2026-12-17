import { EmptyState } from "@/components/domain/EmptyState";
import { PageHeader } from "@/components/layout/PageHeader";

export function ModulePlaceholder({
  title,
  phase,
  description,
}: {
  title: string;
  phase: string;
  description: string;
}) {
  return (
    <div>
      <PageHeader title={title} description={description} />
      <EmptyState
        title={`${title} is scheduled for ${phase}`}
        description="Phase 1 establishes the Firebase Auth, RBAC, Firestore schema, and AppShell foundation before building feature workflows."
      />
    </div>
  );
}

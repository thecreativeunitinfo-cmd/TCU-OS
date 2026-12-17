import { ModulePlaceholder } from "@/components/domain/ModulePlaceholder";

export default function ShootsPage() {
  return (
    <ModulePlaceholder
      title="Shoot Calendar & Management"
      phase="Phase 3"
      description="Shoot schedules, crew assignments, conflict warnings, shot lists, and raw footage handoffs."
      capabilities={[
        "Month, week & agenda shoot views",
        "Overlapping crew conflict detection",
        "Shot list, props & equipment checklists",
        "Raw footage external drive link handoff",
      ]}
      collections={["shoots", "contentItems", "productionTasks"]}
    />
  );
}

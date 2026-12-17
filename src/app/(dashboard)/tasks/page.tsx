import { ModulePlaceholder } from "@/components/domain/ModulePlaceholder";

export default function TasksPage() {
  return (
    <ModulePlaceholder
      title="Tasks & Workload"
      phase="Phase 3"
      description="My Tasks, Team Workload, overdue queues, and blocker tracking."
      capabilities={[
        "My Tasks, Overdue & Unassigned views",
        "Team workload distribution snapshot",
        "Mandatory blocker note enforcement",
        "Auditable completion timestamps",
      ]}
      collections={["productionTasks", "members"]}
    />
  );
}

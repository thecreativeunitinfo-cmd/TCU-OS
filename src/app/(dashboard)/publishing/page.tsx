import { ModulePlaceholder } from "@/components/domain/ModulePlaceholder";

export default function PublishingPage() {
  return (
    <ModulePlaceholder
      title="Publishing Calendar"
      phase="Phase 4"
      description="Scheduled vs. published platform placements, post URLs, and performance metrics."
      capabilities={[
        "Strict Scheduled vs Published separation",
        "Per-platform publication records",
        "Explicit Mark-Published workflow & URL",
        "Dated metric snapshots (reach, views, saves)",
      ]}
      collections={["publications", "publicationMetrics", "deliverablePlans"]}
    />
  );
}

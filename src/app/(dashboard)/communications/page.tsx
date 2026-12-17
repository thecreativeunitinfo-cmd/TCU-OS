import { ModulePlaceholder } from "@/components/domain/ModulePlaceholder";

export default function CommunicationsPage() {
  return (
    <ModulePlaceholder
      title="Client Communications"
      phase="Phase 4"
      description="Client interaction logs, pending parties, and follow-up attention tracking."
      capabilities={[
        "WhatsApp, Email, Call & Meeting logs",
        "Pending From tracking (TCU / Client / Vendor)",
        "Due today & overdue follow-up highlights",
        "Brand-scoped timeline history",
      ]}
      collections={["communications", "brandContacts"]}
    />
  );
}

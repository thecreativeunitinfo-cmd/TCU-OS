import { TcuLoader } from "@/components/ui/TcuLoader";

export default function RootLoading() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)]">
      <TcuLoader variant="full" />
    </div>
  );
}

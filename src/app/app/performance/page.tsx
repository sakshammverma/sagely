import type { Metadata } from "next";
import { PerformanceView } from "@/components/performance/performance-view";

export const metadata: Metadata = { title: "Performance Intelligence" };

export default function PerformancePage() {
  return <PerformanceView />;
}

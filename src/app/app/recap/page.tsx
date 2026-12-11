import type { Metadata } from "next";
import { RecapStudio } from "@/components/recap/recap-studio";

export const metadata: Metadata = { title: "Weekly recap" };

export default function RecapPage() {
  return <RecapStudio />;
}

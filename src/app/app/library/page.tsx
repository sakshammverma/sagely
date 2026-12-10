import type { Metadata } from "next";
import { LibraryView } from "@/components/dashboard/library-view";

export const metadata: Metadata = { title: "Content Library" };

export default function LibraryPage() {
  return <LibraryView />;
}

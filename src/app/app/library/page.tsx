import type { Metadata } from "next";
import { LibraryView } from "@/components/dashboard/library-view";

export const metadata: Metadata = { title: "Post Library" };

export default function LibraryPage() {
  return <LibraryView />;
}

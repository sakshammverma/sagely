import type { Metadata } from "next";
import { Inbox } from "@/components/messages/inbox";

export const metadata: Metadata = { title: "Messages", robots: { index: false } };

export default function MessagesPage() {
  return <Inbox />;
}

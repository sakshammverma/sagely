import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/primitives";
import { Chat } from "@/components/messages/chat";

export const metadata: Metadata = { title: "Conversation", robots: { index: false } };

export default function ConversationPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[70dvh] rounded-3xl" />}>
      <Chat />
    </Suspense>
  );
}

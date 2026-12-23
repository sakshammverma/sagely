import type { Metadata } from "next";
import { RoomGate } from "@/components/room/room-shell";

export const metadata: Metadata = { title: "The Room", robots: { index: false } };

export default function RoomLayout({ children }: LayoutProps<"/app/room">) {
  return <RoomGate>{children}</RoomGate>;
}

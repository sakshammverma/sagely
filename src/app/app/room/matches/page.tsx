"use client";

import { Matches } from "@/components/room/matches";
import { RoomReady } from "@/components/room/room-shell";

export default function RoomMatchesPage() {
  return <RoomReady>{() => <Matches />}</RoomReady>;
}

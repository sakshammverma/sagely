"use client";

import { Deck } from "@/components/room/deck";
import { RoomReady } from "@/components/room/room-shell";

export default function RoomPage() {
  return <RoomReady>{(state) => (state.profile?.active ? <Deck /> : null)}</RoomReady>;
}

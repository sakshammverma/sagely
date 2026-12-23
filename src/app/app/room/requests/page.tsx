"use client";

import { Requests } from "@/components/room/requests";
import { RoomReady } from "@/components/room/room-shell";

export default function RoomRequestsPage() {
  return <RoomReady>{() => <Requests />}</RoomReady>;
}

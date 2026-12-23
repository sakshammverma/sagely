"use client";

import { ProfileSettings } from "@/components/room/profile-settings";
import { RoomReady } from "@/components/room/room-shell";

export default function RoomProfilePage() {
  return <RoomReady>{(state, reload) => <ProfileSettings state={state} reload={reload} />}</RoomReady>;
}

"use client";

import { MoreHorizontal } from "lucide-react";
import { Menu, type MenuAction } from "@/components/ui/menu";

export type MenuItem = MenuAction;

/** Small overflow menu for cards. */
export function OverflowMenu({ items, label = "More actions", className }: { items: MenuItem[]; label?: string; className?: string }) {
  return (
    <Menu
      label={label}
      items={items}
      className={className}
      trigger={<MoreHorizontal className="size-4" />}
      triggerClassName="grid size-8 place-items-center rounded-full bg-surface/90 text-ink-soft shadow-soft backdrop-blur transition hover:bg-surface hover:text-ink"
    />
  );
}

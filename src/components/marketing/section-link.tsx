"use client";

import type { ComponentProps, MouseEvent } from "react";

/**
 * Link to a section of the landing page. A plain <a href="#…"> adds a history entry the router
 * can't restore: going to another page and pressing Back would then change the address only.
 * history.pushState is integrated with the router, so entries added this way are restorable.
 */
export function SectionLink({ section, onClick, ...props }: { section: string } & Omit<ComponentProps<"a">, "href">) {
  function go(e: MouseEvent<HTMLAnchorElement>) {
    onClick?.(e);
    const target = document.getElementById(section);
    if (!target || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (window.location.hash !== `#${section}`) window.history.pushState(null, "", `#${section}`);
    target.focus({ preventScroll: true });
    target.scrollIntoView();
  }
  return <a {...props} href={`/#${section}`} onClick={go} />;
}

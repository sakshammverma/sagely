"use client";

import { useCallback, useEffect, useState } from "react";
import { LoadError } from "@/components/ui/load-error";
import { Card, CardHeader } from "@/components/ui/primitives";
import { getJson } from "@/lib/api";
import { BlockButton } from "@/components/safety/block-button";

type Block = { userId: string; username: string | null; displayName: string | null; blockedAt: string };

export function BlockedUsers() {
  const [blocks, setBlocks] = useState<Block[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const res = await getJson<{ blocks: Block[] }>("/api/safety/blocks");
    setError(res.ok ? null : res.error.message);
    if (res.ok) setBlocks(res.blocks);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
  }, [load]);

  return (
    <Card>
      <CardHeader as="h2" title="Blocked accounts" description="Blocked people can’t see your profile, collections, recaps or Room card — and you won’t see theirs." />
      <div className="px-5 pb-5 pt-3 sm:px-6">
        {blocks === null && error ? (
          <LoadError title="Couldn’t load blocked accounts" message={error} onRetry={load} />
        ) : blocks === null ? (
          <div className="skeleton h-12 rounded-xl" aria-hidden />
        ) : blocks.length === 0 ? (
          <p className="text-[13px] text-muted">You haven’t blocked anyone.</p>
        ) : (
          <ul className="divide-y divide-line">
            {blocks.map((b) => (
              <li key={b.userId} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] font-medium text-ink">{b.displayName ?? "Private account"}</span>
                  <span className="block text-[12px] text-muted">
                    {b.username ? `@${b.username} · ` : ""}blocked {new Date(b.blockedAt).toLocaleDateString()}
                  </span>
                </span>
                <BlockButton userId={b.userId} name={b.username ? `@${b.username}` : (b.displayName ?? undefined)} blocked size="sm" onChange={(blocked) => !blocked && setBlocks((x) => x?.filter((y) => y.userId !== b.userId) ?? null)} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

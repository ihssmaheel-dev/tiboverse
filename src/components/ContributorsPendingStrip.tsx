"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { PendingTibo } from "@/types/tibo";
import { TIBOS, isValidGitHubHandle } from "@/lib/tibos";
import { useLocalPendingTibos, useWithdrawnSlugs } from "@/lib/storage";
import { ContributorAvatar } from "./ContributorAvatar";

export function ContributorsPendingStrip() {
  const [serverPending, setServerPending] = useState<PendingTibo[]>([]);
  const localPending = useLocalPendingTibos();
  const withdrawnSlugs = useWithdrawnSlugs();

  useEffect(() => {
    let active = true;
    fetch("/api/pending")
      .then((r) => r.json())
      .then((data: { pending?: PendingTibo[] }) => {
        if (active && Array.isArray(data.pending)) {
          setServerPending(data.pending);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const pending = useMemo(() => {
    const liveSlugs = new Set(TIBOS.map((t) => t.slug));
    const withdrawnSet = new Set(withdrawnSlugs);
    const seen = new Set<string>();
    const list: PendingTibo[] = [];
    for (const item of [...serverPending, ...localPending]) {
      if (
        !liveSlugs.has(item.slug) &&
        !withdrawnSet.has(item.slug) &&
        !seen.has(item.slug) &&
        item.prUrl.startsWith("https://github.com/")
      ) {
        seen.add(item.slug);
        list.push(item);
      }
    }
    return list;
  }, [localPending, serverPending, withdrawnSlugs]);

  if (pending.length === 0) return null;

  return (
    <section className="mt-7">
      <div className="flex items-baseline gap-2.5 border-b border-[#171614]/10 pb-2.5">
        <h2 className="font-display text-sm font-semibold tracking-[-0.01em] text-[#171614]">
          Awaiting approval
        </h2>
        <span className="font-mono text-[11px] text-[#737069] tabular-nums">
          {pending.length}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {pending.map((item) => {
          const handle = isValidGitHubHandle(item.contributor)
            ? item.contributor
            : "community";
          const label = item.status === "queued" ? "Queued" : "Waiting";
          return (
            <a
              key={item.id}
              href={item.prUrl}
              target="_blank"
              rel="noreferrer"
              className="group flex items-center justify-between gap-3 rounded-[2px] border border-[#171614]/12 bg-[#FFFEFB] px-3.5 py-2.5 text-xs hover:border-[#171614]/35 transition-colors"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <ContributorAvatar handle={handle} size={32} />
                <div className="min-w-0">
                  <p className="truncate font-medium text-[#171614]">{item.name}</p>
                  <p className="truncate font-mono text-[11px] text-[#737069]">
                    @{handle} · {label}
                  </p>
                </div>
              </div>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#737069] group-hover:text-[#171614] transition-colors" />
            </a>
          );
        })}
      </div>
    </section>
  );
}

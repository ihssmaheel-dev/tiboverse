"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { PendingTibo } from "@/types/tibo";
import { isValidGitHubHandle } from "@/lib/tibos";
import { ContributorAvatar } from "./ContributorAvatar";

export function ContributorsPendingStrip() {
  const [pending, setPending] = useState<PendingTibo[]>([]);

  useEffect(() => {
    let active = true;
    fetch("/api/pending")
      .then((r) => r.json())
      .then((data: { pending?: PendingTibo[] }) => {
        if (active && Array.isArray(data.pending)) {
          setPending(
            data.pending.filter((item) => item.prUrl.startsWith("https://github.com/"))
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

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

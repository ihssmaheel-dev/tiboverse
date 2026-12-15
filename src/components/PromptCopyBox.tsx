"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Copy, Download, Sparkles } from "lucide-react";
import { buildTiboGenerationPrompt } from "@/lib/tibos";
import { downloadPrimeReferencePng } from "@/lib/cardExport";

interface PromptCopyBoxProps {
  collapsible?: boolean;
  defaultOpen?: boolean;
  showSaveRefButton?: boolean;
}

export function PromptCopyBox({
  collapsible = true,
  defaultOpen = false,
  showSaveRefButton = true,
}: PromptCopyBoxProps) {
  const [open, setOpen] = useState(!collapsible || defaultOpen);
  const [idea, setIdea] = useState("");
  const [copied, setCopied] = useState(false);
  const [savingRef, setSavingRef] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const promptText = buildTiboGenerationPrompt(idea);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(promptText);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = promptText;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }
    setCopied(true);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
  };

  const handleSaveReference = async () => {
    if (savingRef) return;
    setSavingRef(true);
    try {
      await downloadPrimeReferencePng();
    } finally {
      setSavingRef(false);
    }
  };

  return (
    <div className="rounded-[2px] border border-[#171614]/12 bg-[#F4F1EA]">
      {collapsible ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-medium text-[#171614] hover:bg-[#EFECE4] transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[#737069]" />
            <span>Need an AI image? Copy locked prompt</span>
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 text-[#737069] transition-transform duration-150 ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
      ) : (
        <div className="flex items-center justify-between gap-2 border-b border-[#171614]/10 px-3.5 py-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#171614]">
            <Sparkles className="h-3.5 w-3.5 text-[#737069]" />
            <span>Locked AI Image Prompt</span>
          </span>
          <span className="font-mono text-[10.5px] text-[#737069]">
            Attach ref + paste
          </span>
        </div>
      )}

      {open && (
        <div
          className={`space-y-2.5 px-3 py-2.5 ${
            collapsible ? "border-t border-[#171614]/10" : ""
          }`}
        >
          <p className="text-[11px] leading-relaxed text-[#6B675F]">
            Save the Tibo reference photo, attach it to your AI image tool
            (ChatGPT, Gemini, Grok), and paste this prompt.
          </p>

          <label className="block">
            <span className="text-[11px] font-medium text-[#737069]">
              Describe how you want it{" "}
              <span className="font-normal text-[#8A867D]">(optional)</span>
            </span>
            <input
              type="text"
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              maxLength={140}
              placeholder="e.g. Completely bald head, tiny round glasses..."
              className="mt-1 w-full rounded-[2px] border border-[#171614]/15 bg-[#FCFBF8] px-2.5 py-1.5 text-xs text-[#171614] placeholder:text-[#918D84] focus:border-[#171614] focus:outline-none"
            />
          </label>

          <pre className="max-h-36 overflow-y-auto whitespace-pre-wrap rounded-[2px] border border-[#171614]/10 bg-[#FCFBF8] p-2.5 font-mono text-[10.5px] leading-[1.45] text-[#171614]/85 select-all">
            {promptText}
          </pre>

          <div className="flex flex-wrap items-center gap-2">
            {showSaveRefButton && (
              <button
                type="button"
                onClick={handleSaveReference}
                disabled={savingRef}
                className="inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-[#171614]/15 bg-[#FCFBF8] px-2.5 text-[11px] font-medium text-[#171614] hover:border-[#171614]/40 hover:bg-[#EFECE4] transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Download className="h-3 w-3" />
                <span>{savingRef ? "Saving..." : "1. Save ref PNG"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[2px] bg-[#171614] px-3 text-[11px] font-medium text-[#FAF8F4] hover:bg-[#2B2926] transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3" />
                  <span>Prompt copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>
                    {showSaveRefButton ? "2. Copy prompt" : "Copy prompt"}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

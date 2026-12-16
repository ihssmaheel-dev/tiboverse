"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  LogOut,
  Trash2,
  X,
} from "lucide-react";
import { GitHubIcon } from "./GitHubIcon";
import { PromptCopyBox } from "./PromptCopyBox";
import { SlideToSubmit } from "./SlideToSubmit";
import type { PendingTibo } from "@/types/tibo";
import { downloadPrimeReferencePng } from "@/lib/cardExport";
import {
  TIBOS,
  formatTiboNumber,
  getPublicSiteOrigin,
  normalizeTiboNameKey,
  slugifyTiboName,
  validateTiboDescription,
  validateTiboName,
} from "@/lib/tibos";
import {
  markSlugWithdrawn,
  removeLocalPendingTibo,
  saveLocalPendingTibo,
} from "@/lib/storage";
import { useModalBehavior } from "@/lib/useModalBehavior";

interface AuthUser {
  login: string;
  avatarUrl: string;
}

interface AddTiboModalProps {
  open: boolean;
  onClose: () => void;
  onSubmitted: (item: PendingTibo) => void;
  onWithdrawn?: (slug: string) => void;
  pendingTibos?: PendingTibo[];
  authError?: string | null;
}

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          action?: string;
          theme?: "light" | "dark" | "auto";
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: (errorCode?: string) => void;
        }
      ) => string;
      reset: (widgetId: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

let turnstileScriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Turnstile requires browser context."));
  }
  if (window.turnstile) {
    return Promise.resolve();
  }
  if (turnstileScriptPromise) {
    return turnstileScriptPromise;
  }

  turnstileScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]'
    );
    if (existing) {
      if (window.turnstile) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => {
          turnstileScriptPromise = null;
          reject(new Error("Could not load Cloudflare Turnstile."));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.src =
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      turnstileScriptPromise = null;
      reject(new Error("Could not load Cloudflare Turnstile."));
    };
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  not_configured: "GitHub OAuth is not configured yet in environment variables.",
  cancelled: "GitHub sign-in was cancelled.",
  oauth_denied: "GitHub sign-in was denied.",
  oauth_state: "GitHub sign-in session expired or did not match. Please try again.",
  token_exchange: "Could not complete GitHub sign-in token exchange. Please try again.",
  user_fetch: "Could not read your GitHub profile. Please try again.",
  session_secret: "Server session secret is not configured properly.",
  rate_limited: "Too many sign-in attempts. Please wait a minute and try again.",
  account_blocked: "This GitHub account is not permitted to submit.",
  account_too_new: "Your GitHub account is too new to submit right now.",
};

async function convertFileToSquareWebp(file: File): Promise<{ blob: Blob; previewUrl: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read image file."));
      el.src = objectUrl;
    });

    if (img.naturalWidth < 128 || img.naturalHeight < 128) {
      throw new Error("Image must be at least 128×128 pixels.");
    }

    const size = 640;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable.");

    // Flatten transparent backgrounds onto the gallery surface color
    ctx.fillStyle = "#EFECE5";
    ctx.fillRect(0, 0, size, size);

    const minSide = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - minSide) / 2;
    const sy = (img.naturalHeight - minSide) / 2;
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

    let blob: Blob | null = null;
    for (const quality of [0.88, 0.78, 0.68]) {
      const candidate = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("WebP conversion failed."))),
          "image/webp",
          quality
        );
      });
      blob = candidate;
      if (candidate.size <= 480 * 1024) break;
    }
    if (!blob || blob.size > 500 * 1024) {
      throw new Error("Compressed image exceeds 500 KB limit. Try a simpler image.");
    }

    const previewUrl = URL.createObjectURL(blob);
    return { blob, previewUrl };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function AddTiboModal({
  open,
  onClose,
  onSubmitted,
  onWithdrawn,
  pendingTibos = [],
  authError,
}: AddTiboModalProps) {
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [oauthConfigured, setOauthConfigured] = useState(true);
  const [turnstileSiteKey, setTurnstileSiteKey] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileStatus, setTurnstileStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [turnstileError, setTurnstileError] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [imageBlob, setImageBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showAlignGuide, setShowAlignGuide] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [withdrawingSlug, setWithdrawingSlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submittedPr, setSubmittedPr] = useState<PendingTibo | null>(null);

  const modalRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const turnstileContainerRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);

  const handleSafeClose = useCallback(() => {
    if (!submitting && !withdrawingSlug) onClose();
  }, [submitting, withdrawingSlug, onClose]);

  const myWaitingTibos = useMemo(() => {
    if (!user) return [];
    const loginLower = user.login.toLowerCase();
    return pendingTibos.filter(
      (item) =>
        item.status !== "queued" &&
        typeof item.prNumber === "number" &&
        item.contributor.toLowerCase() === loginLower
    );
  }, [pendingTibos, user]);

  const handleWithdrawPending = async (item: PendingTibo) => {
    if (!item.prNumber || withdrawingSlug) return;
    setError(null);
    setWithdrawingSlug(item.slug);
    try {
      const res = await fetch("/api/withdraw-tibo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prNumber: item.prNumber }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        ok?: boolean;
      };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Could not withdraw submission.");
        return;
      }
      removeLocalPendingTibo(item.slug);
      markSlugWithdrawn(item.slug);
      onWithdrawn?.(item.slug);
      if (submittedPr?.slug === item.slug) {
        setSubmittedPr(null);
      }
    } catch {
      setError("Network error while withdrawing submission.");
    } finally {
      setWithdrawingSlug(null);
    }
  };

  useModalBehavior(open, modalRef, handleSafeClose);

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then(
        (data: {
          configured?: boolean;
          turnstileSiteKey?: string | null;
          user?: AuthUser | null;
        }) => {
          if (!active) return;
          setOauthConfigured(Boolean(data.configured));
          setTurnstileSiteKey(data.turnstileSiteKey ?? null);
          setUser(data.user ?? null);
        }
      )
      .catch(() => {
        if (!active) return;
        setUser(null);
      })
      .finally(() => {
        if (active) setLoadingAuth(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  // Render Cloudflare Turnstile widget explicitly when configured and user is signed in
  useEffect(() => {
    if (!open || !user || submittedPr || !turnstileSiteKey) return;
    let cancelled = false;

    const resetErrorState = () => {
      setTurnstileStatus("loading");
      setTurnstileError(null);
      setTurnstileToken(null);
    };

    const mountWidget = () => {
      if (cancelled || !turnstileContainerRef.current || !window.turnstile) return;
      if (turnstileWidgetIdRef.current) {
        window.turnstile.remove(turnstileWidgetIdRef.current);
        turnstileWidgetIdRef.current = null;
      }
      turnstileContainerRef.current.innerHTML = "";
      turnstileWidgetIdRef.current = window.turnstile.render(
        turnstileContainerRef.current,
        {
          sitekey: turnstileSiteKey,
          action: "submit_tibo",
          theme: "light",
          callback: (token) => {
            if (cancelled) return;
            setTurnstileToken(token);
            setTurnstileStatus("ready");
            setTurnstileError(null);
          },
          "expired-callback": () => {
            if (cancelled) return;
            setTurnstileToken(null);
          },
          "error-callback": (code) => {
            if (cancelled) return;
            setTurnstileToken(null);
            setTurnstileStatus("error");
            setTurnstileError(
              code
                ? `Verification failed (${code}). Ensure this domain is allowed in Turnstile.`
                : "Verification failed to initialize for this domain."
            );
          },
        }
      );
      setTurnstileStatus("ready");
    };

    Promise.resolve()
      .then(() => {
        if (!cancelled) resetErrorState();
        return loadTurnstileScript();
      })
      .then(() => {
        if (!cancelled) mountWidget();
      })
      .catch((err) => {
        if (cancelled) return;
        setTurnstileStatus("error");
        setTurnstileError(
          err instanceof Error ? err.message : "Could not load Turnstile widget."
        );
      });

    return () => {
      cancelled = true;
      if (turnstileWidgetIdRef.current && window.turnstile) {
        window.turnstile.remove(turnstileWidgetIdRef.current);
        turnstileWidgetIdRef.current = null;
      }
      setTurnstileToken(null);
    };
  }, [open, user, submittedPr, turnstileSiteKey]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const { blob, previewUrl: nextPreview } = await convertFileToSquareWebp(file);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setImageBlob(blob);
      setPreviewUrl(nextPreview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process image.");
    }
  };

  const handleLogout = async () => {
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (res.ok) {
        setUser(null);
        setError(null);
      }
    } catch {
      // ignore network error on sign out
    }
  };

  const resetForm = () => {
    setName("");
    setDescription("");
    setImageBlob(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setSubmittedPr(null);
    setError(null);
    setTurnstileToken(null);
  };

  const nameValidationError = useMemo(() => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const ruleError = validateTiboName(trimmed);
    if (ruleError) return ruleError;

    const candidateSlug = slugifyTiboName(trimmed);
    const candidateKey = normalizeTiboNameKey(trimmed);
    const existingLive = TIBOS.find(
      (t) => t.slug === candidateSlug || normalizeTiboNameKey(t.name) === candidateKey
    );
    if (existingLive) {
      return `${existingLive.name} (${formatTiboNumber(existingLive.id)}) already exists.`;
    }
    const existingPending = pendingTibos.find(
      (p) => p.slug === candidateSlug || normalizeTiboNameKey(p.name) === candidateKey
    );
    if (existingPending) {
      return `"${existingPending.name}" is already submitted and waiting for approval.`;
    }
    return null;
  }, [name, pendingTibos]);

  const descriptionValidationError = useMemo(() => {
    const trimmed = description.trim();
    if (!trimmed) return null;
    return validateTiboDescription(trimmed);
  }, [description]);

  const isFormReady =
    Boolean(imageBlob) &&
    name.trim().length >= 2 &&
    !nameValidationError &&
    description.trim().length >= 4 &&
    !descriptionValidationError &&
    (!turnstileSiteKey || Boolean(turnstileToken));

  const validateBeforeSubmit = (): boolean => {
    if (formRef.current && !formRef.current.reportValidity()) {
      return false;
    }
    if (nameValidationError) {
      setError(nameValidationError);
      return false;
    }
    if (descriptionValidationError) {
      setError(descriptionValidationError);
      return false;
    }
    if (!imageBlob) {
      setError("Please upload your 1:1 Tibo image.");
      return false;
    }
    if (turnstileSiteKey && !turnstileToken) {
      setError("Please complete the verification check.");
      return false;
    }
    return true;
  };

  const submitForm = async () => {
    if (!validateBeforeSubmit() || !imageBlob) return;
    setError(null);
    setSubmitting(true);

    try {
      const fd = new FormData();
      fd.set("name", name.trim());
      fd.set("description", description.trim());
      fd.set("image", imageBlob, "tibo.webp");
      if (turnstileToken) {
        fd.set("cf-turnstile-response", turnstileToken);
      }

      const res = await fetch("/api/submit-tibo", {
        method: "POST",
        body: fd,
      });
      const text = await res.text();
      let json: {
        error?: string;
        slug?: string;
        name?: string;
        contributor?: string;
        prUrl?: string;
        prNumber?: number;
      } = {};
      try {
        json = text ? (JSON.parse(text) as typeof json) : {};
      } catch {
        // non-JSON response
      }

      if (!res.ok || !json.prUrl || !json.slug) {
        setError(json.error ?? "Submission failed. Please try again.");
        if (turnstileWidgetIdRef.current && window.turnstile) {
          window.turnstile.reset(turnstileWidgetIdRef.current);
          setTurnstileToken(null);
        }
        return;
      }

      const pending: PendingTibo = {
        id: `pr-${json.prNumber ?? Date.now()}`,
        name: json.name ?? name.trim(),
        slug: json.slug,
        contributor: json.contributor ?? user?.login ?? "you",
        prUrl: json.prUrl,
        prNumber: json.prNumber,
        createdAt: new Date().toISOString(),
      };
      saveLocalPendingTibo(pending);
      setSubmittedPr(pending);
      onSubmitted(pending);
    } catch {
      setError("Network error while submitting.");
      if (turnstileWidgetIdRef.current && window.turnstile) {
        window.turnstile.reset(turnstileWidgetIdRef.current);
        setTurnstileToken(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="add-tibo-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={handleSafeClose}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#171614]/55 p-2.5 backdrop-blur-[4px] sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add Tibo"
        >
          <motion.div
            ref={modalRef}
            tabIndex={-1}
            key="add-tibo-card"
            initial={{ scale: 0.97, y: 6 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.98, y: 4 }}
            transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="my-auto w-full max-w-[540px] rounded-[2px] border border-[#171614]/15 bg-[#FAF8F4] text-[#171614] shadow-[0_28px_72px_-18px_rgba(23,22,20,0.34)] outline-none"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#171614]/10 px-4 py-3 sm:px-5 sm:py-3.5">
              <div>
                <h2 className="font-display text-[15px] font-semibold tracking-tight">Add a Tibo</h2>
                <p className="text-[11.5px] text-[#737069]">
                  Opens a GitHub PR for review. Max 2 waiting · 3/day.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSafeClose}
                disabled={submitting}
                aria-label="Close Add Tibo"
                className="inline-flex h-7 w-7 items-center justify-center rounded-[2px] text-[#6B675F] hover:bg-[#EFECE4] hover:text-[#171614] disabled:opacity-40 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-6">
              {authError && (
                <div className="mb-4 rounded-[2px] border border-[#171614]/20 bg-[#EFECE4] px-3 py-2 text-xs text-[#171614]">
                  {AUTH_ERROR_MESSAGES[authError] ??
                    "GitHub sign-in did not complete. Please try again."}
                </div>
              )}

              {loadingAuth ? (
                <div className="py-10 text-center text-xs text-[#737069]">
                  Checking GitHub session...
                </div>
              ) : !user ? (
                <div className="space-y-4 py-4 text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[2px] border border-[#171614]/12 bg-[#EFECE4]">
                    <GitHubIcon className="h-6 w-6 text-[#171614]" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[#171614]">
                      Sign in with GitHub to contribute
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#737069]">
                      Keep the beige wall, head tilt, smile, and clean silhouette.
                      Keep variations recognizable.
                    </p>
                  </div>
                  <div className="pt-1">
                    {oauthConfigured ? (
                      <a
                        href="/api/auth/github"
                        className="inline-flex h-9 items-center gap-2 rounded-[2px] bg-[#171614] px-5 text-xs font-medium text-[#FAF8F4] hover:opacity-90 transition-opacity"
                      >
                        <GitHubIcon className="h-3.5 w-3.5" />
                        Continue with GitHub
                      </a>
                    ) : (
                      <p className="rounded-[2px] border border-[#171614]/12 bg-[#EFECE4] p-3 text-left font-mono text-[11px] text-[#5B5852]">
                        Set <code>GITHUB_CLIENT_ID</code>, <code>GITHUB_CLIENT_SECRET</code>,{" "}
                        <code>SESSION_SECRET</code>, <code>GITHUB_REPO</code>, and{" "}
                        <code>GITHUB_REPO_TOKEN</code> in <code>.env.local</code> to enable live PR submissions.
                      </p>
                    )}
                  </div>
                  <div className="pt-1 text-left">
                    <PromptCopyBox collapsible defaultOpen={false} />
                  </div>
                </div>
              ) : submittedPr ? (
                <div className="space-y-4 py-4 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[2px] bg-[#171614] text-[#FAF8F4]">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold">
                      Waiting for approval
                    </h3>
                    <p className="mt-1 text-xs text-[#737069]">
                      <span className="font-medium text-[#171614]">{submittedPr.name}</span>{" "}
                      was submitted as a Pull Request by @{submittedPr.contributor}.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    {submittedPr.prUrl.startsWith("https://github.com/") && (
                      <a
                        href={submittedPr.prUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-9 items-center gap-1.5 rounded-[2px] border border-[#171614]/20 bg-[#FCFBF8] px-4 text-xs font-medium hover:border-[#171614] hover:bg-[#EFECE5] transition-colors"
                      >
                        View PR
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <a
                      href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                        `Just submitted "${submittedPr.name}" to the tiboverse.`
                      )}&url=${encodeURIComponent(getPublicSiteOrigin())}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-[2px] border border-[#171614]/20 bg-[#FCFBF8] px-4 text-xs font-medium hover:border-[#171614] hover:bg-[#EFECE5] transition-colors"
                    >
                      Share on X
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                    {submittedPr.prNumber && (
                      <button
                        type="button"
                        onClick={() => void handleWithdrawPending(submittedPr)}
                        disabled={withdrawingSlug === submittedPr.slug}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[2px] border border-red-900/25 bg-[#FCFBF8] px-3.5 text-xs font-medium text-red-900 hover:bg-red-50 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {withdrawingSlug === submittedPr.slug ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                        <span>Withdraw</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        resetForm();
                        onClose();
                      }}
                      className="inline-flex h-9 items-center rounded-[2px] bg-[#171614] px-4 text-xs font-medium text-[#FAF8F4] hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                  {error && (
                    <p className="rounded-[2px] border border-red-900/20 bg-red-50 px-3 py-2 text-xs text-red-900">
                      {error}
                    </p>
                  )}
                </div>
              ) : (
                <form
                  ref={formRef}
                  onSubmit={(e) => {
                    e.preventDefault();
                  }}
                  className="space-y-4"
                >
                  {/* Signed-in user bar */}
                  <div className="flex items-center justify-between rounded-[2px] border border-[#171614]/10 bg-[#F4F1EA] px-3 py-2 text-xs">
                    <div className="flex items-center gap-2">
                      {user.avatarUrl && (
                        <img
                          src={user.avatarUrl}
                          alt={user.login}
                          className="h-5 w-5 rounded-[2px] object-cover"
                        />
                      )}
                      <span>
                        Signed in as{" "}
                        <strong className="font-medium">@{user.login}</strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="inline-flex items-center gap-1 rounded-[2px] px-1 py-0.5 text-[#737069] hover:text-[#171614] cursor-pointer"
                    >
                      <LogOut className="h-3 w-3" />
                      Sign out
                    </button>
                  </div>

                  {/* Signed-in user's own Waiting submissions (withdrawable) */}
                  {myWaitingTibos.length > 0 && (
                    <div className="rounded-[2px] border border-[#171614]/10 bg-[#F4F1EA] px-3 py-2">
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#737069]">
                        Your waiting submissions ({myWaitingTibos.length})
                      </p>
                      <div className="mt-1.5 space-y-1.5">
                        {myWaitingTibos.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 rounded-[2px] border border-[#171614]/10 bg-[#FCFBF8] px-2.5 py-1.5 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="truncate font-medium text-[#171614]">
                                {item.name}
                              </span>
                              {item.prNumber && (
                                <span className="shrink-0 font-mono text-[10.5px] text-[#8A867D]">
                                  #{item.prNumber}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleWithdrawPending(item)}
                              disabled={withdrawingSlug !== null}
                              className="inline-flex shrink-0 items-center gap-1 rounded-[2px] border border-[#171614]/15 px-2 py-0.5 text-[11px] font-medium text-[#6B675F] hover:border-red-900/40 hover:bg-red-50 hover:text-red-900 disabled:opacity-50 transition-colors cursor-pointer"
                            >
                              {withdrawingSlug === item.slug ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Trash2 className="h-3 w-3" />
                              )}
                              <span>Withdraw</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Side-by-side Reference & Upload */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-1">
                        <p className="text-[11px] font-medium text-[#737069]">
                          Reference (pose &amp; wall)
                        </p>
                        <button
                          type="button"
                          onClick={() => void downloadPrimeReferencePng()}
                          title="Download reference portrait as PNG"
                          className="inline-flex items-center gap-1 rounded-[2px] px-1 py-0.5 text-[10.5px] font-medium text-[#6B675F] hover:bg-[#EFECE4] hover:text-[#171614] transition-colors cursor-pointer"
                        >
                          <Download className="h-3 w-3" />
                          <span>Save ref</span>
                        </button>
                      </div>
                      <div className="aspect-square w-full overflow-hidden rounded-[2px] border border-[#171614]/12 bg-[#EFECE4]">
                        <img
                          src="/tibos/prime.webp"
                          alt="Tibo Prime reference"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-1">
                        <p className="text-[11px] font-medium text-[#737069]">
                          Your Tibo (1:1)
                          <span className="text-[#B91C1C]" aria-hidden="true"> *</span>
                        </p>
                        {previewUrl && (
                          <button
                            type="button"
                            onClick={() => setShowAlignGuide((g) => !g)}
                            title="Toggle pose alignment overlay"
                            className={`inline-flex items-center gap-1 rounded-[2px] px-1.5 py-0.5 text-[10.5px] font-medium transition-colors cursor-pointer ${
                              showAlignGuide
                                ? "bg-[#171614] text-[#FAF8F4]"
                                : "text-[#6B675F] hover:bg-[#EFECE4] hover:text-[#171614]"
                            }`}
                          >
                            {showAlignGuide ? (
                              <Eye className="h-3 w-3" />
                            ) : (
                              <EyeOff className="h-3 w-3" />
                            )}
                            <span>Guide</span>
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="group relative flex aspect-square w-full flex-col items-center justify-center overflow-hidden rounded-[2px] border border-dashed border-[#171614]/25 bg-[#EFECE4]/70 text-center hover:border-[#171614] transition-colors cursor-pointer"
                      >
                        {previewUrl ? (
                          <>
                            <img
                              src={previewUrl}
                              alt="Uploaded Tibo preview"
                              className="h-full w-full object-cover"
                            />
                            {showAlignGuide && (
                              <img
                                src="/tibos/prime.webp"
                                alt=""
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 mix-blend-multiply"
                              />
                            )}
                          </>
                        ) : (
                          <div className="p-3">
                            <ImagePlus className="mx-auto h-5 w-5 text-[#6B675F] group-hover:text-[#171614]" />
                            <span className="mt-2 block text-xs font-medium text-[#171614]">
                              Choose image
                            </span>
                            <span className="mt-0.5 block text-[11px] text-[#737069]">
                              PNG, JPG, or WebP
                            </span>
                          </div>
                        )}
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => {
                          const selected = e.target.files?.[0];
                          e.currentTarget.value = "";
                          void handleFileChange(selected);
                        }}
                        className="hidden"
                      />
                    </div>
                  </div>

                  {/* AI Prompt Helper */}
                  <PromptCopyBox
                    collapsible
                    defaultOpen={false}
                    showSaveRefButton={false}
                  />

                  {/* Fields */}
                  <div className="space-y-3">
                    <label className="block">
                      <span className="flex items-baseline justify-between gap-2 text-[11px] font-medium text-[#737069]">
                        <span>
                          Tibo Name
                          <span className="text-[#B91C1C]" aria-hidden="true"> *</span>
                        </span>
                        <span
                          className={`font-mono text-[10.5px] tabular-nums ${
                            name.length >= 24 ? "text-[#B91C1C]" : "text-[#8A867D]"
                          }`}
                        >
                          {name.length}/28
                        </span>
                      </span>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={28}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Baldibo"
                        className={`mt-1 w-full rounded-[2px] border bg-[#FCFBF8] px-3 py-2 text-xs text-[#171614] placeholder:text-[#918D84] focus:outline-none ${
                          nameValidationError
                            ? "border-[#B91C1C] focus:border-[#B91C1C]"
                            : "border-[#171614]/15 focus:border-[#171614]"
                        }`}
                      />
                      {nameValidationError ? (
                        <span className="mt-1 block text-[11px] text-[#B91C1C]">
                          {nameValidationError}
                        </span>
                      ) : (
                        <span className="mt-1 block text-[10.5px] text-[#8A867D]">
                          2–28 chars, max 4 words · no links, emails, or @mentions
                        </span>
                      )}
                    </label>

                    <label className="block">
                      <span className="flex items-baseline justify-between gap-2 text-[11px] font-medium text-[#737069]">
                        <span>
                          Short Description
                          <span className="text-[#B91C1C]" aria-hidden="true"> *</span>
                        </span>
                        <span
                          className={`font-mono text-[10.5px] tabular-nums ${
                            description.length >= 72 ? "text-[#B91C1C]" : "text-[#8A867D]"
                          }`}
                        >
                          {description.length}/80
                        </span>
                      </span>
                      <input
                        type="text"
                        required
                        minLength={4}
                        maxLength={80}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="e.g. Less hair. More compute."
                        className={`mt-1 w-full rounded-[2px] border bg-[#FCFBF8] px-3 py-2 text-xs text-[#171614] placeholder:text-[#918D84] focus:outline-none ${
                          descriptionValidationError
                            ? "border-[#B91C1C] focus:border-[#B91C1C]"
                            : "border-[#171614]/15 focus:border-[#171614]"
                        }`}
                      />
                      {descriptionValidationError ? (
                        <span className="mt-1 block text-[11px] text-[#B91C1C]">
                          {descriptionValidationError}
                        </span>
                      ) : (
                        <span className="mt-1 block text-[10.5px] text-[#8A867D]">
                          Witty one-liner (4–80 chars) · no links or hashtags
                        </span>
                      )}
                    </label>
                  </div>

                  {turnstileSiteKey && (
                    <div className="overflow-x-auto rounded-[2px] border border-[#171614]/10 bg-[#F4F1EA] p-1.5 sm:p-2">
                      <div
                        ref={turnstileContainerRef}
                        className="flex min-h-[65px] items-center justify-center"
                      />
                      {turnstileStatus === "loading" && !turnstileError && (
                        <p className="mt-1 text-center text-[11px] text-[#737069]">
                          Loading verification...
                        </p>
                      )}
                      {turnstileError && (
                        <p className="mt-1 text-center text-[11px] text-red-900">
                          {turnstileError}
                        </p>
                      )}
                    </div>
                  )}

                  {error && (
                    <p className="rounded-[2px] border border-red-900/20 bg-red-50 px-3 py-2 text-xs text-red-900">
                      {error}
                    </p>
                  )}

                  <div className="flex items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleSafeClose}
                      disabled={submitting}
                      className="h-10 shrink-0 rounded-[2px] border border-[#171614]/15 px-4 text-xs font-medium text-[#6B675F] hover:text-[#171614] disabled:opacity-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <SlideToSubmit
                      ready={isFormReady}
                      submitting={submitting}
                      onBlockedClick={() => {
                        void validateBeforeSubmit();
                      }}
                      onConfirm={submitForm}
                    />
                  </div>
                </form>
              )}

              {!loadingAuth && !submittedPr && (
                <p className="mt-3.5 border-t border-[#171614]/8 pt-3 text-center text-[11px] text-[#8A867D]">
                  Want a brand or featured Tibo?{" "}
                  <Link
                    href="/about#sponsor"
                    onClick={handleSafeClose}
                    className="font-medium text-[#171614] hover:underline underline-offset-2"
                  >
                    Get in touch
                  </Link>
                </p>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

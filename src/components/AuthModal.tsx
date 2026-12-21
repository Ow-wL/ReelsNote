"use client";

import React, { useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getBrowserSupabase } from "@/lib/supabase-browser";
import { IconCheck, IconSparkles, IconX } from "./Icons";

interface AuthModalProps {
  open: boolean;
  user: User | null;
  onClose: () => void;
  onSignedOut: () => void;
}

export function AuthModal({
  open,
  user,
  onClose,
  onSignedOut,
}: AuthModalProps) {
  const [email, setEmail] = useState("");
  const [loadingProvider, setLoadingProvider] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!open) return null;

  const supabase = getBrowserSupabase();

  const handleOAuth = async (provider: "google" | "github") => {
    if (!supabase) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setLoadingProvider(provider);
    try {
      const redirectTo =
        typeof window !== "undefined" ? `${window.location.origin}/` : undefined;
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo },
      });
      if (error) {
        setErrorMessage(`소셜 로그인에 실패했습니다: ${error.message}`);
        setLoadingProvider(null);
      }
    } catch {
      setErrorMessage("로그인 요청 중 오류가 발생했습니다.");
      setLoadingProvider(null);
    }
  };

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setErrorMessage("올바른 이메일 주소를 입력해 주세요.");
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);
    setLoadingProvider("email");
    try {
      const emailRedirectTo =
        typeof window !== "undefined" ? `${window.location.origin}/` : undefined;
      const { error } = await supabase.auth.signInWithOtp({
        email: trimmed,
        options: { emailRedirectTo },
      });
      if (error) {
        setErrorMessage(`매직 링크 발송 실패: ${error.message}`);
      } else {
        setStatusMessage(
          `${trimmed} 주소로 로그인 링크를 보냈습니다. 메일함에서 링크를 눌러 로그인을 완료해 주세요.`
        );
        setEmail("");
      }
    } catch {
      setErrorMessage("이메일 로그인 요청 중 오류가 발생했습니다.");
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    setLoadingProvider("signout");
    try {
      await supabase.auth.signOut();
      onSignedOut();
      onClose();
    } finally {
      setLoadingProvider(null);
    }
  };

  const displayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    user?.email?.split("@")[0] ||
    "ReelsNote 사용자";

  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/35 p-4 backdrop-blur-[2px] sm:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-[#FAF8F4] p-6 shadow-2xl sm:p-7">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-editorial text-xl font-bold text-[#181614]">
              {user ? "계정 및 기기 동기화" : "ReelsNote 로그인"}
            </h2>
            <p className="mt-1 text-[13px] text-[#524D46]">
              {user
                ? "모바일 PWA와 PC 웹의 필기 노트가 같은 계정으로 안전하게 동기화됩니다."
                : "로그인하면 폰에서 공유한 릴스가 PC 서재에 실시간으로 동기화됩니다."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-stone-400 hover:bg-stone-200/70 hover:text-stone-700"
          >
            <IconX className="h-5 w-5" />
          </button>
        </div>

        {!supabase ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-4 text-[13px] leading-relaxed text-[#524D46]">
            <div className="font-bold text-[#181614]">로컬 세션 모드로 실행 중</div>
            <p className="mt-1.5">
              Supabase Auth 환경변수(
              <code className="font-mono-ui rounded bg-stone-100 px-1 py-0.5 text-[11px]">
                NEXT_PUBLIC_SUPABASE_URL
              </code>
              ,{" "}
              <code className="font-mono-ui rounded bg-stone-100 px-1 py-0.5 text-[11px]">
                NEXT_PUBLIC_SUPABASE_ANON_KEY
              </code>
              )를 설정하고{" "}
              <code className="font-mono-ui rounded bg-stone-100 px-1 py-0.5 text-[11px]">
                0003_v2_auth_rls.sql
              </code>
              을 적용하면 멀티 디바이스 계정 동기화가 활성화됩니다.
            </p>
          </div>
        ) : user ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3.5 rounded-2xl border border-stone-200 bg-white p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1F4A3F] text-sm font-bold text-white">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold text-[#181614]">
                  {displayName}
                </div>
                <div className="truncate text-xs text-[#524D46]">{user.email}</div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F0EC] px-2.5 py-1 text-[11px] font-bold text-[#1F4A3F]">
                <IconCheck className="h-3 w-3" />
                동기화 중
              </span>
            </div>

            <div className="rounded-2xl bg-[#F2EEE6] px-4 py-3 text-xs leading-relaxed text-[#524D46]">
              모든 API 요청에 계정 Bearer JWT가 자동 첨부되며, Supabase RLS 정책(
              <code className="font-mono-ui text-[11px]">auth.uid() = user_id</code>
              )으로 내 서재 데이터만 격리 보호됩니다.
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full px-4 py-2 text-xs font-medium text-stone-500 hover:bg-stone-200/60"
              >
                닫기
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={loadingProvider === "signout"}
                className="rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-[#181614] transition hover:bg-stone-100 disabled:opacity-60"
              >
                {loadingProvider === "signout" ? "로그아웃 중..." : "로그아웃"}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-2.5">
              <button
                type="button"
                onClick={() => handleOAuth("google")}
                disabled={Boolean(loadingProvider)}
                className="flex w-full items-center justify-center gap-2.5 rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm font-semibold text-[#181614] shadow-2xs transition hover:border-stone-400 hover:bg-stone-50 disabled:opacity-60"
              >
                <span>
                  {loadingProvider === "google"
                    ? "Google로 이동 중..."
                    : "Google 계정으로 계속하기"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleOAuth("github")}
                disabled={Boolean(loadingProvider)}
                className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#181614] px-4 py-3 text-sm font-semibold text-white shadow-2xs transition hover:bg-[#2A2724] disabled:opacity-60"
              >
                <span>
                  {loadingProvider === "github"
                    ? "GitHub로 이동 중..."
                    : "GitHub 계정으로 계속하기"}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-3 text-[11px] font-medium text-stone-400">
              <span className="h-px flex-1 bg-stone-200" />
              <span>또는 이메일 매직 링크</span>
              <span className="h-px flex-1 bg-stone-200" />
            </div>

            <form onSubmit={handleMagicLink} className="space-y-2.5">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm text-[#181614] placeholder-stone-400 outline-none focus:border-[#1F4A3F]"
              />
              <button
                type="submit"
                disabled={Boolean(loadingProvider)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1F4A3F] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#173A31] disabled:opacity-60"
              >
                <IconSparkles className="h-4 w-4" />
                <span>
                  {loadingProvider === "email"
                    ? "링크 발송 중..."
                    : "이메일로 로그인 링크 받기"}
                </span>
              </button>
            </form>

            {statusMessage && (
              <div className="rounded-2xl border border-[#1F4A3F]/20 bg-[#E6F0EC] px-4 py-3 text-xs font-medium leading-relaxed text-[#1F4A3F]">
                {statusMessage}
              </div>
            )}

            {errorMessage && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {errorMessage}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

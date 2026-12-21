"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { IconCheck, IconSparkles } from "@/components/Icons";
import { getAuthHeaders } from "@/lib/supabase-browser";

function ShareReceiverInner() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<"loading" | "ready" | "needs_input" | "error">(
    "loading"
  );
  const [message, setMessage] = useState("공유된 릴스를 ReelsNote 서재에 담고 있습니다...");

  useEffect(() => {
    const sharedUrl = searchParams.get("url") || "";
    const sharedText = searchParams.get("text") || searchParams.get("title") || "";

    if (!sharedUrl && !sharedText) {
      setStatus("error");
      setMessage("공유된 링크나 텍스트가 비어 있습니다.");
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const authHeaders = await getAuthHeaders();
        const res = await fetch("/api/share", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders },
          body: JSON.stringify({ url: sharedUrl, rawText: sharedText }),
        });
        const data = await res.json();
        if (cancelled) return;

        if (res.status === 202 && data.status === "needs_input") {
          setStatus("needs_input");
          setMessage(
            "수집 인박스에 안전하게 담겼습니다. 인스타 차단 항목은 나중에 스크린샷 1장으로 바로 완성할 수 있어요."
          );
          return;
        }
        if (!res.ok) {
          setStatus("error");
          setMessage(data.error || "공유 처리에 실패했습니다.");
          return;
        }
        setStatus("ready");
        setMessage("AI 필기 노트로 정리 완료되었습니다!");
      } catch {
        if (!cancelled) {
          setStatus("error");
          setMessage("네트워크 오류로 공유를 저장하지 못했습니다.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F9F7F3] px-5">
      <div className="paper-surface w-full max-w-md rounded-3xl p-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E6F0EC] text-[#1F4A3F]">
          {status === "loading" ? (
            <IconSparkles className="h-6 w-6 animate-pulse" />
          ) : (
            <IconCheck className="h-6 w-6" />
          )}
        </div>
        <h1 className="font-editorial text-2xl font-bold text-[#181614]">
          {status === "loading"
            ? "수집함에 담는 중..."
            : status === "ready"
            ? "필기 노트에 저장됨"
            : status === "needs_input"
            ? "인박스에 안전 적재됨"
            : "공유 확인 필요"}
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[#524D46]">{message}</p>
        <div className="mt-6">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-full bg-[#1F4A3F] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#173A31]"
          >
            내 서재로 이동
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function SharePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F9F7F3] text-sm text-stone-500">
          공유 정보를 불러오는 중...
        </div>
      }
    >
      <ShareReceiverInner />
    </Suspense>
  );
}

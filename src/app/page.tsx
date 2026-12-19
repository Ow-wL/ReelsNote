"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CATEGORY_LABELS,
  NOTE_CATEGORIES,
  type NoteCategory,
  type NoteRecord,
  type SourcePlatform,
} from "@/core/types";
import { MarkdownView } from "@/components/MarkdownView";

const MAX_FILE_BYTES = 12 * 1024 * 1024; // 12MB

const CATEGORY_STYLES: Record<
  NoteCategory,
  { badge: string; dot: string; active: string }
> = {
  dev_tip: {
    badge: "border-sky-400/30 bg-sky-500/15 text-sky-300",
    dot: "bg-sky-400",
    active: "border-sky-400/50 bg-sky-500/20 text-sky-200 shadow-sky-500/20",
  },
  app_idea: {
    badge: "border-amber-400/30 bg-amber-500/15 text-amber-300",
    dot: "bg-amber-400",
    active: "border-amber-400/50 bg-amber-500/20 text-amber-200 shadow-amber-500/20",
  },
  ui_ux: {
    badge: "border-fuchsia-400/30 bg-fuchsia-500/15 text-fuchsia-300",
    dot: "bg-fuchsia-400",
    active:
      "border-fuchsia-400/50 bg-fuchsia-500/20 text-fuchsia-200 shadow-fuchsia-500/20",
  },
  study: {
    badge: "border-emerald-400/30 bg-emerald-500/15 text-emerald-300",
    dot: "bg-emerald-400",
    active:
      "border-emerald-400/50 bg-emerald-500/20 text-emerald-200 shadow-emerald-500/20",
  },
  productivity: {
    badge: "border-violet-400/30 bg-violet-500/15 text-violet-300",
    dot: "bg-violet-400",
    active:
      "border-violet-400/50 bg-violet-500/20 text-violet-200 shadow-violet-500/20",
  },
  other: {
    badge: "border-slate-500/40 bg-slate-500/15 text-slate-300",
    dot: "bg-slate-400",
    active: "border-slate-400/50 bg-slate-500/25 text-slate-100",
  },
};

const QUICK_SAMPLES = [
  {
    label: "⚡ Next.js 성능 팁",
    text: "Next.js App Router에서 React.cache와 revalidateTag를 조합하면 DB 중복 호출을 80% 줄이고, 사용자 액션 직후 필요한 영역만 즉시 갱신할 수 있다.",
  },
  {
    label: "✨ 감성 습관 앱 UI",
    text: "인스타 릴스에서 본 마이크로 인터랙션 팁: 체크박스를 누를 때 작은 컨페티와 햅틱 피드백을 주고, 7일 연속 달성 시 카드 테두리에 은은한 오로라 그라데이션이 켜지면 리텐션이 크게 오른다.",
  },
  {
    label: "🤖 AI 에이전트 아이디어",
    text: "유튜브 쇼츠에서 본 사이드 프로젝트 아이디어: 회의 녹음이나 짧은 영상을 던지면 자동으로 실행 체크리스트를 뽑아서 MCP로 개발 에디터에 바로 넘겨주는 개인 지식 비서.",
  },
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("파일 읽기에 실패했습니다."));
    reader.readAsDataURL(file);
  });
}

function detectPlatformPreview(inputUrl: string): SourcePlatform | null {
  const v = inputUrl.trim().toLowerCase();
  if (!v) return null;
  if (v.includes("youtube.com/shorts") || v.includes("youtu.be/")) {
    return "youtube_shorts";
  }
  if (v.includes("instagram.com/reel") || v.includes("instagram.com/p/")) {
    return "instagram_reels";
  }
  if (v.startsWith("http://") || v.startsWith("https://")) {
    return "other";
  }
  return null;
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "방금 전";
  if (mins < 60) return `${mins}분 전`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}시간 전`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}일 전`;
  return new Date(iso).toLocaleDateString("ko-KR", {
    month: "short",
    day: "numeric",
  });
}

function PlatformPill({ platform }: { platform: SourcePlatform }) {
  if (platform === "youtube_shorts") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-300">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
        Shorts
      </span>
    );
  }
  if (platform === "instagram_reels") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-pink-500/30 bg-gradient-to-r from-pink-500/20 to-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-pink-200">
        <span className="h-1.5 w-1.5 rounded-full bg-pink-400" />
        Reels
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
      Memo
    </span>
  );
}

export default function HomePage() {
  const [url, setUrl] = useState("");
  const [rawText, setRawText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [storage, setStorage] = useState<"supabase" | "memory" | null>(null);
  const [lastMode, setLastMode] = useState<"gemini" | "mock" | null>(null);
  const [viewMode, setViewMode] = useState<"all" | "ideas">("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeNote, setActiveNote] = useState<NoteRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const detectedPlatform = useMemo(() => detectPlatformPreview(url), [url]);

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedCategory !== "all") params.set("category", selectedCategory);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());

      const res = await fetch(`/api/notes?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "노트 불러오기 실패");
      setNotes(data.notes ?? []);
      setStorage(data.storage ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, searchQuery]);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  useEffect(() => {
    if (!selectedFile || !selectedFile.type.startsWith("image/")) {
      setFilePreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(selectedFile);
    setFilePreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  const visibleNotes = useMemo(() => {
    if (viewMode === "ideas") {
      return notes.filter((n) => n.appIdeaHook.trim().length > 0);
    }
    return notes;
  }, [notes, viewMode]);

  const ideaCount = useMemo(
    () => notes.filter((n) => n.appIdeaHook.trim().length > 0).length,
    [notes]
  );

  function applyFile(file: File | null) {
    setError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError("첨부 파일은 12MB 이하의 이미지 또는 짧은 영상만 지원합니다.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      let mediaBase64: string | undefined;
      let mediaMimeType: string | undefined;
      if (selectedFile) {
        mediaBase64 = await fileToBase64(selectedFile);
        mediaMimeType = selectedFile.type || "application/octet-stream";
      }

      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, rawText, mediaBase64, mediaMimeType }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "노트 생성 실패");

      setLastMode(data.mode ?? null);
      setUrl("");
      setRawText("");
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      await fetchNotes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/notes/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "삭제 실패");
      setNotes((prev) => prev.filter((item) => item.id !== id));
      if (activeNote?.id === id) setActiveNote(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "삭제 중 오류가 발생했습니다.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleCopyMarkdown(note: NoteRecord) {
    const md = [
      `# ${note.title}`,
      `> ${note.summary}`,
      note.appIdeaHook ? `\n**앱 개발 아이디어 훅**: ${note.appIdeaHook}` : "",
      `\n${note.markdownContent}`,
      note.sourceUrl ? `\n원본: ${note.sourceUrl}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    await navigator.clipboard.writeText(md);
    setCopiedId(note.id);
    setTimeout(() => setCopiedId((prev) => (prev === note.id ? null : prev)), 1800);
  }

  return (
    <div className="bg-grid-pattern min-h-screen">
      {/* 상단 글래스 네비게이션 바 */}
      <nav className="sticky top-0 z-30 border-b border-white/10 bg-[#070913]/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-fuchsia-500 via-violet-500 to-sky-400 shadow-lg shadow-violet-500/30">
              <svg
                className="h-5 w-5 text-white"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-extrabold tracking-tight text-white">
                  ReelsNote
                </span>
                <span className="rounded-md border border-fuchsia-400/30 bg-fuchsia-500/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-fuchsia-300 uppercase">
                  AI Studio
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <div className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-slate-300 sm:flex">
              <span>노트</span>
              <span className="font-bold text-white">{notes.length}</span>
              <span className="mx-1 text-slate-600">·</span>
              <span>아이디어</span>
              <span className="font-bold text-amber-300">{ideaCount}</span>
            </div>

            {storage && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 font-medium text-emerald-300">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                {storage === "supabase" ? "Supabase Live" : "Local Memory"}
              </span>
            )}
            {lastMode && (
              <span className="hidden items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/15 px-3 py-1.5 font-medium text-violet-200 md:inline-flex">
                ✨ {lastMode === "gemini" ? "Gemini 3.5" : "Mock"}
              </span>
            )}
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-6xl px-4 pt-10 pb-20 sm:px-6">
        {/* 히어로 헤더 */}
        <section className="mx-auto mb-8 max-w-3xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1 text-xs font-medium text-slate-300 backdrop-blur">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-gradient-to-r from-fuchsia-400 to-sky-400" />
            Shorts 멀티모달 영상 분석 · MCP 에이전트 지식 연동
          </div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.15]">
            흘려보낸 릴스·쇼츠를{" "}
            <span className="bg-gradient-to-r from-fuchsia-400 via-violet-300 to-sky-400 bg-clip-text text-transparent">
              나만의 개발 무기
            </span>
            로
          </h1>
          <p className="mt-3 text-sm text-slate-400 sm:text-base">
            링크나 캡션을 던져두면 AI가 장르별 필기 노트와 다음 앱 개발 아이디어로 정리해 드립니다.
          </p>
        </section>

        {/* 커맨드 스타일 글래스 입력 카드 */}
        <section className="relative mx-auto mb-12 max-w-3xl">
          <div className="pointer-events-none absolute -inset-0.5 rounded-3xl bg-gradient-to-r from-fuchsia-500/40 via-violet-500/40 to-sky-500/40 opacity-60 blur-lg" />
          <div className="relative rounded-3xl border border-white/15 bg-[#0d1120]/90 p-5 shadow-2xl backdrop-blur-xl sm:p-7">
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* URL 입력 바 */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold tracking-wide text-slate-300 uppercase">
                    Shorts / Reels URL
                  </label>
                  {detectedPlatform === "youtube_shorts" && (
                    <span className="rounded-full border border-rose-400/30 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-300">
                      ▶ YouTube Shorts 감지됨 · 영상 직접 분석 지원
                    </span>
                  )}
                  {detectedPlatform === "instagram_reels" && (
                    <span className="rounded-full border border-pink-400/30 bg-pink-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-pink-200">
                      ◎ Instagram Reels 감지됨 · 캡션/파일 함께 첨부 권장
                    </span>
                  )}
                </div>
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="유튜브 쇼츠 또는 인스타 릴스 링크를 붙여넣으세요..."
                  className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white placeholder-slate-500 transition outline-none focus:border-violet-400/60 focus:bg-white/[0.07] focus:ring-2 focus:ring-violet-500/20"
                />
              </div>

              {/* 메모/캡션 입력 */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold tracking-wide text-slate-300 uppercase">
                    캡션 · 자막 · 핵심 메모
                  </label>
                  <span className="text-[11px] text-slate-500">
                    유튜브 쇼츠는 비워두셔도 영상을 직접 읽어요
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="릴스 캡션을 붙여넣거나, 기억해 두고 싶은 인사이트를 적어보세요."
                  className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white placeholder-slate-500 transition outline-none focus:border-violet-400/60 focus:bg-white/[0.07] focus:ring-2 focus:ring-violet-500/20"
                />
              </div>

              {/* 드래그앤드롭 멀티모달 첨부 */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const dropped = e.dataTransfer.files?.[0] ?? null;
                  applyFile(dropped);
                }}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed px-4 py-3 transition ${
                  isDragging
                    ? "border-fuchsia-400 bg-fuchsia-500/15"
                    : "border-white/15 bg-white/[0.02] hover:border-white/25"
                }`}
              >
                <div className="flex items-center gap-3">
                  {filePreviewUrl ? (
                    <img
                      src={filePreviewUrl}
                      alt="미리보기"
                      className="h-10 w-10 rounded-lg border border-white/15 object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-slate-400">
                      <svg
                        className="h-5 w-5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={1.8}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                        />
                      </svg>
                    </div>
                  )}
                  <div>
                    <p className="text-xs font-medium text-slate-200">
                      {selectedFile
                        ? selectedFile.name
                        : "릴스 스크린샷이나 짧은 영상(최대 12MB)을 끌어다 놓으세요"}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {selectedFile
                        ? `${(selectedFile.size / 1024 / 1024).toFixed(2)} MB 첨부됨`
                        : "이미지 속 텍스트(OCR)와 영상 장면을 Gemini가 함께 분석합니다"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,video/mp4,video/webm,video/quicktime"
                    onChange={(e) => applyFile(e.target.files?.[0] ?? null)}
                    className="hidden"
                  />
                  {selectedFile ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                      className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                    >
                      제거
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10"
                    >
                      파일 선택
                    </button>
                  )}
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-200">
                  {error}
                </div>
              )}

              {/* 하단 액션 & 퀵 샘플 */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-500">빠른 테스트:</span>
                  {QUICK_SAMPLES.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => setRawText(sample.text)}
                      className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-violet-400/40 hover:bg-violet-500/15 hover:text-white"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-500 via-violet-500 to-indigo-500 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-500/30 transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                      AI가 분석·필기 중...
                    </>
                  ) : (
                    <>
                      <span>✨ 필기 노트 만들기</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* 뷰 스위처 + 필터 + 검색 바 */}
        <section className="space-y-6">
          <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* 뷰 모드 탭 */}
              <div className="inline-flex rounded-xl border border-white/10 bg-[#070913]/80 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("all")}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    viewMode === "all"
                      ? "bg-white text-slate-950 shadow"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  📚 전체 필기장 ({notes.length})
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("ideas")}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    viewMode === "ideas"
                      ? "bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 shadow"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  💡 앱 아이디어 뱅크 ({ideaCount})
                </button>
              </div>

              {/* 검색 */}
              <div className="relative w-full sm:w-72">
                <svg
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="제목, 태그, 아이디어 검색..."
                  className="w-full rounded-xl border border-white/10 bg-[#070913]/70 py-2 pr-3 pl-9 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-400/60"
                />
              </div>
            </div>

            {/* 카테고리 필터 */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`rounded-full border px-3.5 py-1 text-xs font-semibold transition ${
                  selectedCategory === "all"
                    ? "border-white/40 bg-white/15 text-white"
                    : "border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-slate-200"
                }`}
              >
                전체
              </button>
              {NOTE_CATEGORIES.map((cat: NoteCategory) => {
                const style = CATEGORY_STYLES[cat];
                const isActive = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold transition ${
                      isActive
                        ? `${style.active} shadow-md`
                        : "border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-slate-200"
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                    {CATEGORY_LABELS[cat]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 노트 그리드 */}
          {loading ? (
            <div className="grid gap-5 md:grid-cols-2">
              {[1, 2].map((skeleton) => (
                <div
                  key={skeleton}
                  className="h-64 animate-pulse rounded-3xl border border-white/10 bg-white/[0.03] p-6"
                />
              ))}
            </div>
          ) : visibleNotes.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.02] p-14 text-center">
              <p className="text-base font-semibold text-slate-200">
                아직 보관된 필기 노트가 없어요
              </p>
              <p className="mt-1.5 text-sm text-slate-500">
                위 입력창에 유튜브 쇼츠 링크를 넣거나 &lsquo;빠른 테스트&rsquo; 버튼으로 첫 노트를 만들어 보세요!
              </p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {visibleNotes.map((note) => {
                const catStyle = CATEGORY_STYLES[note.category];
                return (
                  <article
                    key={note.id}
                    className="group relative flex flex-col rounded-3xl border border-white/10 bg-[#0d1120]/80 p-5 shadow-xl transition duration-200 hover:-translate-y-0.5 hover:border-violet-400/35 hover:shadow-violet-500/10"
                  >
                    {/* 상단 메타 바 */}
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${catStyle.badge}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${catStyle.dot}`} />
                        {CATEGORY_LABELS[note.category]}
                      </span>
                      <PlatformPill platform={note.sourcePlatform} />
                      <span className="ml-auto text-[11px] text-slate-500">
                        {formatRelativeTime(note.createdAt)}
                      </span>
                    </div>

                    {/* 제목 & 요약 */}
                    <h2
                      onClick={() => setActiveNote(note)}
                      className="cursor-pointer font-display text-lg font-bold tracking-tight text-white transition group-hover:text-fuchsia-200"
                    >
                      {note.title}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                      {note.summary}
                    </p>

                    {/* 앱 개발 아이디어 훅 강조 박스 */}
                    {note.appIdeaHook && (
                      <div className="mt-4 rounded-2xl border border-amber-400/25 bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-transparent p-3.5">
                        <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-amber-300 uppercase">
                          <span>💡</span>
                          <span>App Idea Hook</span>
                        </div>
                        <p className="text-xs leading-relaxed text-amber-100/90">
                          {note.appIdeaHook}
                        </p>
                      </div>
                    )}

                    {/* 마크다운 본문 미리보기 (전체 필기장 모드) */}
                    {viewMode === "all" && (
                      <div className="relative mt-4 max-h-48 overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
                        <MarkdownView content={note.markdownContent} compact />
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#0d1120] to-transparent" />
                      </div>
                    )}

                    {/* 태그 */}
                    {note.tags.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {note.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-lg border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[11px] text-slate-400"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* 하단 액션 바 */}
                    <div className="mt-auto flex items-center justify-between border-t border-white/10 pt-3.5 mt-4 text-xs">
                      <button
                        type="button"
                        onClick={() => setActiveNote(note)}
                        className="font-semibold text-violet-300 transition hover:text-fuchsia-300"
                      >
                        전문 보기 →
                      </button>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleCopyMarkdown(note)}
                          className="text-slate-400 transition hover:text-white"
                        >
                          {copiedId === note.id ? "✓ 복사됨" : "MD 복사"}
                        </button>
                        {note.sourceUrl && (
                          <a
                            href={note.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-slate-400 transition hover:text-sky-300"
                          >
                            원본 ↗
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={deletingId === note.id}
                          onClick={() => handleDelete(note.id)}
                          className="text-slate-500 transition hover:text-rose-400 disabled:opacity-50"
                        >
                          {deletingId === note.id ? "삭제 중" : "삭제"}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* 노트 전문 리더 모달 */}
      {activeNote && (
        <div
          onClick={() => setActiveNote(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/15 bg-[#0e1324] p-6 shadow-2xl sm:p-8"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${CATEGORY_STYLES[activeNote.category].badge}`}
                >
                  {CATEGORY_LABELS[activeNote.category]}
                </span>
                <PlatformPill platform={activeNote.sourcePlatform} />
                <span className="text-xs text-slate-500">
                  {formatRelativeTime(activeNote.createdAt)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveNote(null)}
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/10"
              >
                닫기 ✕
              </button>
            </div>

            <h2 className="font-display text-2xl font-extrabold text-white">
              {activeNote.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              {activeNote.summary}
            </p>

            {activeNote.appIdeaHook && (
              <div className="mt-5 rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-500/15 to-orange-500/5 p-4">
                <div className="mb-1 text-xs font-bold tracking-wide text-amber-300 uppercase">
                  💡 App Idea Hook
                </div>
                <p className="text-sm leading-relaxed text-amber-100">
                  {activeNote.appIdeaHook}
                </p>
              </div>
            )}

            <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <MarkdownView content={activeNote.markdownContent} />
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs">
              <div className="flex flex-wrap gap-1.5">
                {activeNote.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-slate-300"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleCopyMarkdown(activeNote)}
                  className="rounded-lg border border-violet-400/30 bg-violet-500/15 px-3 py-1.5 font-semibold text-violet-200 hover:bg-violet-500/25"
                >
                  {copiedId === activeNote.id ? "✓ 복사 완료" : "마크다운 복사"}
                </button>
                {activeNote.sourceUrl && (
                  <a
                    href={activeNote.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-semibold text-slate-200 hover:bg-white/10"
                  >
                    원본 영상 열기 ↗
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

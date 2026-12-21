"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getAuthHeaders, getBrowserSupabase } from "@/lib/supabase-browser";
import {
  CATEGORY_LABELS,
  NOTE_CATEGORIES,
  PLATFORM_LABELS,
  type FolderRecord,
  type IdeaSynthesisRecord,
  type IngestionJobRecord,
  type NoteCategory,
  type NoteRecord,
  type SourcePlatform,
} from "@/core/types";
import { extractPreviewBullets, findRelatedNotes } from "@/core/relations";
import {
  IconAlertCircle,
  IconArrowUpRight,
  IconBookOpen,
  IconCheck,
  IconCopy,
  IconGitMerge,
  IconImagePlus,
  IconInbox,
  IconLayoutGrid,
  IconLightbulb,
  IconList,
  IconPencil,
  IconPlay,
  IconPlus,
  IconSearch,
  IconTerminal,
  IconTrash,
} from "@/components/Icons";
import { LiveWeaveBoard } from "@/components/LiveWeaveBoard";
import { NoteReaderDrawer, type NoteEditPayload } from "@/components/NoteReaderDrawer";
import { ShareModal } from "@/components/ShareModal";
import { CommandPalette } from "@/components/CommandPalette";
import { AuthModal } from "@/components/AuthModal";

type NavView = "all" | "weave" | "inbox" | `folder:${string}`;

function formatRelativeDate(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}분 전`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}시간 전`;
  const days = Math.floor(hours / 24);
  return `${days}일 전`;
}

export default function HomePage() {
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [folders, setFolders] = useState<FolderRecord[]>([]);
  const [jobs, setJobs] = useState<IngestionJobRecord[]>([]);
  const [storageMode, setStorageMode] = useState<string>("loading");
  const [loading, setLoading] = useState(true);

  const [nav, setNav] = useState<NavView>("all");
  const [categoryFilter, setCategoryFilter] = useState<NoteCategory | "all">("all");
  const [platformFilter, setPlatformFilter] = useState<SourcePlatform | "all">("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [aiSynthesis, setAiSynthesis] = useState<IdeaSynthesisRecord | null>(null);
  const [syntheses, setSyntheses] = useState<IdeaSynthesisRecord[]>([]);
  const [synthesizing, setSynthesizing] = useState(false);

  const [activeNote, setActiveNote] = useState<NoteRecord | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [addingFolder, setAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState("");

  const [resolvingJobId, setResolvingJobId] = useState<string | null>(null);
  const [resolveMemo, setResolveMemo] = useState("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const authHeaders = await getAuthHeaders();
      const [notesRes, foldersRes, jobsRes, ideasRes] = await Promise.all([
        fetch("/api/notes", { headers: authHeaders }),
        fetch("/api/folders", { headers: authHeaders }),
        fetch("/api/share", { headers: authHeaders }),
        fetch("/api/ideas", { headers: authHeaders }),
      ]);
      const notesData = await notesRes.json();
      const foldersData = await foldersRes.json();
      const jobsData = await jobsRes.json();
      const ideasData = await ideasRes.json();

      if (Array.isArray(notesData.notes)) {
        setNotes(notesData.notes);
        setStorageMode(notesData.storage ?? "memory");
        if (notesData.notes.length >= 2) {
          setSelectedIds((prev) =>
            prev.size === 0
              ? new Set([notesData.notes[0].id, notesData.notes[1].id])
              : prev
          );
        }
      }
      if (Array.isArray(foldersData.folders)) {
        setFolders(foldersData.folders);
      }
      if (Array.isArray(jobsData.jobs)) {
        setJobs(jobsData.jobs);
      }
      if (Array.isArray(ideasData.syntheses)) {
        setSyntheses(ideasData.syntheses);
      }
    } catch {
      showToast("데이터를 불러오는 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase) {
      fetchAll();
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setAuthUser(data.session?.user ?? null);
      fetchAll();
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setAuthUser(session?.user ?? null);
      fetchAll();
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [fetchAll]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
        setActiveNote(null);
        setShareOpen(false);
        setAuthOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (nav.startsWith("folder:")) {
        if (n.folderId !== nav.slice(7)) return false;
      }
      if (categoryFilter !== "all" && n.category !== categoryFilter) return false;
      if (platformFilter !== "all" && n.sourcePlatform !== platformFilter) return false;
      if (q) {
        const hay =
          `${n.title} ${n.summary} ${n.appIdeaHook} ${n.markdownContent} ${n.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notes, nav, categoryFilter, platformFilter, search]);

  const selectedNotes = useMemo(
    () => notes.filter((n) => selectedIds.has(n.id)),
    [notes, selectedIds]
  );

  const toggleSelect = (noteId: string) => {
    setAiSynthesis(null);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(noteId)) next.delete(noteId);
      else if (next.size >= 5) {
        showToast("한 번에 최대 5개까지 엮을 수 있습니다.");
        return prev;
      } else {
        next.add(noteId);
      }
      return next;
    });
  };

  const handleWeavePair = (idA: string, idB: string) => {
    setAiSynthesis(null);
    setSelectedIds(new Set([idA, idB]));
    setActiveNote(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
    showToast("연결된 2개의 릴스를 상단 보드에서 바로 엮었습니다.");
  };

  const handleRunAiWeave = async () => {
    if (selectedNotes.length < 2) {
      showToast("2개 이상의 노트를 선택해 주세요.");
      return;
    }
    setSynthesizing(true);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/ideas/synthesize", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          noteIds: selectedNotes.map((n) => n.id),
          notes: selectedNotes.map((n) => ({
            id: n.id,
            title: n.title,
            category: n.category,
            summary: n.summary,
            appIdeaHook: n.appIdeaHook,
            tags: n.tags,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "AI 기획서 생성에 실패했습니다.");
        return;
      }
      setAiSynthesis(data.synthesis);
      if (data.synthesis) {
        setSyntheses((prev) => [data.synthesis, ...prev]);
      }
      showToast(
        data.mode === "gemini"
          ? "Gemini AI가 심층 통합 기획서를 생성했습니다."
          : "통합 기획서 초안이 생성되었습니다."
      );
    } catch {
      showToast("AI 조합 요청 중 오류가 발생했습니다.");
    } finally {
      setSynthesizing(false);
    }
  };

  const handleDeleteSynthesis = async (id: string) => {
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/ideas?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      if (!res.ok) {
        showToast("기획서 삭제에 실패했습니다.");
        return;
      }
      setSyntheses((prev) => prev.filter((item) => item.id !== id));
      if (aiSynthesis?.id === id) setAiSynthesis(null);
      showToast("저장된 기획서가 삭제되었습니다.");
    } catch {
      showToast("기획서 삭제 중 오류가 발생했습니다.");
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    const palette = ["#1F4A3F", "#356684", "#B35A1B", "#6E4E82", "#4B6B43"];
    const color = palette[folders.length % palette.length];
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ name: trimmed, color }),
      });
      const data = await res.json();
      if (res.ok && data.folder) {
        setFolders((prev) => [...prev, data.folder]);
        setNewFolderName("");
        setAddingFolder(false);
        showToast(`'${data.folder.name}' 폴더가 생성되었습니다.`);
      }
    } catch {
      showToast("폴더 생성에 실패했습니다.");
    }
  };

  const handleRenameFolder = async (folderId: string) => {
    const trimmed = editingFolderName.trim();
    if (!trimmed) {
      setEditingFolderId(null);
      return;
    }
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/folders/${folderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();
      if (res.ok && data.folder) {
        setFolders((prev) =>
          prev.map((f) => (f.id === folderId ? { ...f, name: data.folder.name } : f))
        );
        showToast(`폴더 이름이 '${data.folder.name}'으로 변경되었습니다.`);
      } else {
        showToast(data.error || "폴더 이름 변경에 실패했습니다.");
      }
    } catch {
      showToast("폴더 이름 변경 중 오류가 발생했습니다.");
    } finally {
      setEditingFolderId(null);
      setEditingFolderName("");
    }
  };

  const handleDeleteFolder = async (folderId: string, folderName: string) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`'${folderName}' 폴더를 삭제할까요? 안의 노트는 미분류로 안전하게 유지됩니다.`)
    ) {
      return;
    }
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/folders/${folderId}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        showToast(data.error || "폴더 삭제에 실패했습니다.");
        return;
      }
      setFolders((prev) => prev.filter((f) => f.id !== folderId));
      setNotes((prev) =>
        prev.map((n) => (n.folderId === folderId ? { ...n, folderId: null } : n))
      );
      if (nav === `folder:${folderId}`) {
        setNav("all");
      }
      showToast(`'${folderName}' 폴더가 삭제되었습니다. 노트는 보존됩니다.`);
    } catch {
      showToast("폴더 삭제 중 오류가 발생했습니다.");
    }
  };

  const handleMoveFolder = async (noteId: string, folderId: string | null) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === noteId ? { ...n, folderId } : n))
    );
    setActiveNote((prev) =>
      prev && prev.id === noteId ? { ...prev, folderId } : prev
    );
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/notes/${noteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ folderId }),
      });
      const data = await res.json();
      const folderName =
        folders.find((f) => f.id === folderId)?.name ?? "미분류";
      showToast(
        data.warning
          ? `'${folderName}'로 이동 (DB 영구 저장은 0002 SQL 적용 필요)`
          : `'${folderName}' 폴더로 이동했습니다.`
      );
    } catch {
      showToast("폴더 이동에 실패했습니다.");
    }
  };

  const handleSaveMemo = async (noteId: string, userMemo: string) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === noteId ? { ...n, userMemo } : n))
    );
    setActiveNote((prev) =>
      prev && prev.id === noteId ? { ...prev, userMemo } : prev
    );
    try {
      const authHeaders = await getAuthHeaders();
      await fetch(`/api/notes/${noteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ userMemo }),
      });
      showToast("여백 메모가 저장되었습니다.");
    } catch {
      showToast("메모 저장 중 오류가 발생했습니다.");
    }
  };

  const handleUpdateNote = async (
    noteId: string,
    payload: NoteEditPayload
  ): Promise<boolean> => {
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/notes/${noteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "노트 수정에 실패했습니다.");
        return false;
      }
      const updatedFields = data.note ?? payload;
      setNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, ...updatedFields } : n))
      );
      setActiveNote((prev) =>
        prev && prev.id === noteId ? { ...prev, ...updatedFields } : prev
      );
      showToast("노트 내용이 저장되었습니다.");
      return true;
    } catch {
      showToast("노트 수정 중 오류가 발생했습니다.");
      return false;
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      const authHeaders = await getAuthHeaders();
      await fetch(`/api/notes/${noteId}`, { method: "DELETE", headers: authHeaders });
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(noteId);
        return next;
      });
      setActiveNote(null);
      showToast("필기 노트가 삭제되었습니다.");
    } catch {
      showToast("노트 삭제에 실패했습니다.");
    }
  };

  const handleResolveJob = async (jobId: string) => {
    if (resolveMemo.trim().length < 5) {
      showToast("캡션이나 핵심 메모를 5자 이상 입력해 주세요.");
      return;
    }
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/share", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ jobId, rawText: resolveMemo.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "보완 분석에 실패했습니다.");
        return;
      }
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      if (data.note) {
        setNotes((prev) => [data.note, ...prev]);
      }
      setResolvingJobId(null);
      setResolveMemo("");
      setNav("all");
      showToast("보완 완료 · 전체 필기장에 노트가 추가되었습니다.");
    } catch {
      showToast("보완 처리 중 오류가 발생했습니다.");
    }
  };

  const handleCopy = (text: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    showToast("클립보드에 복사되었습니다.");
  };

  const activeFolder = nav.startsWith("folder:")
    ? folders.find((f) => f.id === nav.slice(7))
    : null;

  const userDisplayName =
    (authUser?.user_metadata?.full_name as string | undefined) ||
    (authUser?.user_metadata?.name as string | undefined) ||
    authUser?.email?.split("@")[0] ||
    "ReelsNote 서재";

  const userInitials = authUser
    ? userDisplayName.slice(0, 2).toUpperCase()
    : "OW";

  const headingTitle =
    nav === "inbox"
      ? "수집 인박스"
      : nav === "weave"
      ? "내용 엮기 스튜디오"
      : activeFolder
      ? activeFolder.name
      : "전체 필기장";

  const headingDesc =
    nav === "inbox"
      ? "모바일에서 공유된 항목 중 차단·제한으로 보완이 필요한 릴스 대기열입니다."
      : nav === "weave"
      ? "흩어진 릴스 요약들을 서로 연결해 하나의 깊은 인사이트와 앱 기획서로 엮어냅니다."
      : "각 릴스의 핵심 요약과 서로 연결되는 맥락까지 한눈에 읽고 바로 엮어보는 개인 지식 서재.";

  return (
    <div className="min-h-screen bg-[#F9F7F3] pb-24 lg:pb-0">
      {/* 상단 글로벌 헤더 */}
      <header className="glass-header sticky top-0 z-40 border-b border-stone-200/80">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setNav("all")}
              className="flex items-center gap-2.5"
            >
              <img
                src="/logo.svg"
                alt="ReelsNote"
                className="h-8 w-8 rounded-xl shadow-xs"
              />
              <span className="text-[17px] font-bold tracking-tight text-[#181614]">
                ReelsNote
              </span>
            </button>
            <span className="hidden h-4 w-px bg-stone-300 sm:inline-block" />
            <span className="hidden text-[13px] font-medium text-[#524D46] sm:inline-block">
              릴스·쇼츠 AI 지식 서재
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden items-center gap-2 rounded-full border border-stone-300/90 bg-white/90 px-3.5 py-2 text-[13px] text-[#524D46] transition hover:bg-white md:inline-flex"
            >
              <IconSearch className="h-4 w-4" />
              <span>빠른 검색</span>
              <span className="font-mono-ui rounded-md border border-stone-200 bg-stone-100 px-1.5 py-0.5 text-[10px] text-stone-500">
                ⌘K
              </span>
            </button>

            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-stone-300/90 bg-white/90 px-3 py-1.5 text-[12.5px] font-semibold text-[#181614] transition hover:bg-white"
              title="계정 및 멀티 디바이스 동기화"
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                  authUser ? "bg-[#1F4A3F] text-white" : "bg-[#181614] text-stone-50"
                }`}
              >
                {userInitials}
              </span>
              <span className="hidden sm:inline">
                {authUser ? userDisplayName : "로그인"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="inline-flex items-center gap-2 rounded-full bg-[#1F4A3F] px-4 py-2 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#173A31]"
            >
              <IconPlus className="h-4 w-4" />
              <span>새 릴스 담기</span>
            </button>
          </div>
        </div>
      </header>

      {/* 메인 레이아웃 (좌측 리넨 사이드바 + 우측 에디토리얼 캔버스) */}
      <div className="mx-auto grid min-h-[calc(100vh-64px)] max-w-[1440px] grid-cols-1 lg:grid-cols-12">
        {/* 좌측 리넨 사이드바 */}
        <aside className="hidden flex-col border-r border-stone-200/80 bg-[#F2EEE6] px-5 py-7 lg:col-span-3 lg:flex xl:col-span-2">
          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className="mb-7 flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition hover:bg-black/5"
          >
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                authUser ? "bg-[#1F4A3F] text-white" : "bg-[#181614] text-stone-50"
              }`}
            >
              {userInitials}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-[#181614]">
                {userDisplayName}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-[#524D46]">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    authUser
                      ? "bg-emerald-600"
                      : storageMode === "supabase"
                      ? "bg-amber-500"
                      : "bg-stone-400"
                  }`}
                />
                <span className="truncate">
                  {authUser
                    ? "계정 실시간 동기화"
                    : storageMode === "supabase"
                    ? "로그인 · 기기 동기화"
                    : "로컬 세션 모드"}
                </span>
              </div>
            </div>
          </button>

          <nav className="space-y-1.5">
            <button
              type="button"
              onClick={() => setNav("all")}
              className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-[14.5px] transition ${
                nav === "all"
                  ? "bg-white font-bold text-[#181614] shadow-sm"
                  : "font-medium text-[#524D46] hover:bg-black/5"
              }`}
            >
              <span className="flex items-center gap-3">
                <IconBookOpen className="h-4 w-4 text-stone-500" />
                <span>전체 필기장</span>
              </span>
              <span className="font-mono-ui text-xs text-stone-400">
                {notes.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setNav("weave")}
              className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-[14.5px] transition ${
                nav === "weave"
                  ? "bg-white font-bold text-[#181614] shadow-sm"
                  : "font-medium text-[#524D46] hover:bg-black/5"
              }`}
            >
              <span className="flex items-center gap-3">
                <IconGitMerge className="h-4 w-4 text-[#1F4A3F]" />
                <span>내용 엮기</span>
              </span>
              <span className="font-mono-ui rounded-full bg-[#E6F0EC] px-2 py-0.5 text-[11px] font-bold text-[#1F4A3F]">
                {selectedIds.size}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setNav("inbox")}
              className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-[14.5px] transition ${
                nav === "inbox"
                  ? "bg-white font-bold text-[#181614] shadow-sm"
                  : "font-medium text-[#524D46] hover:bg-black/5"
              }`}
            >
              <span className="flex items-center gap-3">
                <IconInbox className="h-4 w-4 text-stone-500" />
                <span>수집 인박스</span>
              </span>
              {jobs.length > 0 ? (
                <span className="font-mono-ui flex h-5 min-w-5 items-center justify-center rounded-full bg-[#A85316] px-1.5 text-[11px] font-bold text-white">
                  {jobs.length}
                </span>
              ) : (
                <span className="font-mono-ui text-xs text-stone-400">0</span>
              )}
            </button>
          </nav>

          {/* 내 폴더 */}
          <div className="mt-8">
            <div className="mb-2.5 flex items-center justify-between px-3 text-[11px] font-bold tracking-wider text-[#8A8277] uppercase">
              <span>내 폴더</span>
              <button
                type="button"
                onClick={() => setAddingFolder((p) => !p)}
                title="새 폴더 추가"
                className="rounded p-1 hover:bg-black/5"
              >
                <IconPlus className="h-4 w-4 text-stone-500" />
              </button>
            </div>

            {addingFolder && (
              <form onSubmit={handleCreateFolder} className="mb-2.5 px-1">
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="폴더 이름 + Enter"
                  autoFocus
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs text-[#181614] outline-none focus:border-[#1F4A3F]"
                />
              </form>
            )}

            <div className="space-y-1">
              {folders.map((folder) => {
                const count = notes.filter((n) => n.folderId === folder.id).length;
                const active = nav === `folder:${folder.id}`;
                const isEditing = editingFolderId === folder.id;
                if (isEditing) {
                  return (
                    <form
                      key={folder.id}
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleRenameFolder(folder.id);
                      }}
                      className="px-1"
                    >
                      <input
                        type="text"
                        value={editingFolderName}
                        onChange={(e) => setEditingFolderName(e.target.value)}
                        onBlur={() => handleRenameFolder(folder.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") setEditingFolderId(null);
                        }}
                        autoFocus
                        className="w-full rounded-xl border border-[#1F4A3F] bg-white px-3 py-2 text-xs text-[#181614] outline-none"
                      />
                    </form>
                  );
                }
                return (
                  <div
                    key={folder.id}
                    className={`group flex w-full items-center justify-between rounded-2xl px-3.5 py-2 text-[14px] transition ${
                      active
                        ? "bg-white font-bold text-[#181614] shadow-sm"
                        : "font-medium text-[#524D46] hover:bg-black/5"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setNav(`folder:${folder.id}`)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: folder.color }}
                      />
                      <span className="truncate">{folder.name}</span>
                    </button>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        title="폴더 이름 변경"
                        onClick={() => {
                          setEditingFolderId(folder.id);
                          setEditingFolderName(folder.name);
                        }}
                        className="hidden rounded p-1 text-stone-400 hover:bg-stone-200/70 hover:text-[#181614] group-hover:inline-flex"
                      >
                        <IconPencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="폴더 삭제"
                        onClick={() => handleDeleteFolder(folder.id, folder.name)}
                        className="hidden rounded p-1 text-stone-400 hover:bg-red-50 hover:text-red-600 group-hover:inline-flex"
                      >
                        <IconTrash className="h-3.5 w-3.5" />
                      </button>
                      <span className="font-mono-ui pl-1 text-xs text-stone-400">
                        {count}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 하단 MCP 안내 */}
          <div className="mt-auto pt-8">
            <div className="rounded-2xl border border-stone-200/80 bg-white/85 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-bold text-[#181614]">
                  <IconTerminal className="h-4 w-4 text-[#1F4A3F]" />
                  <span>MCP 서버 준비됨</span>
                </span>
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#524D46]">
                저장된 {notes.length}개 필기를 IDE·AI 에이전트에서 바로 검색할 수 있습니다.
              </p>
            </div>
          </div>
        </aside>

        {/* 우측 메인 캔버스 */}
        <main className="canvas-grain px-5 py-8 sm:px-9 lg:col-span-9 xl:col-span-10">
          <header className="mb-7">
            <h1 className="font-editorial text-3xl font-bold text-[#181614] sm:text-[36px]">
              {headingTitle}
            </h1>
            <p className="mt-1.5 text-[15px] text-[#524D46]">{headingDesc}</p>
          </header>

          {nav === "inbox" ? (
            jobs.length === 0 ? (
              <div className="paper-surface rounded-3xl p-14 text-center">
                <p className="text-base font-medium text-[#524D46]">
                  보완 대기 중인 항목이 없습니다. 모든 공유 릴스가 깔끔하게 정리되었습니다.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {jobs.map((job) => (
                  <div key={job.id} className="paper-surface rounded-3xl p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex items-start gap-4">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FCF3E8] text-[#A85316]">
                          <IconAlertCircle className="h-6 w-6" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-ui text-sm font-bold text-[#181614]">
                              {job.sourceUrl || "공유된 릴스 항목"}
                            </span>
                            <span className="text-xs text-stone-400">
                              · {formatRelativeDate(job.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[14px] leading-relaxed text-[#524D46]">
                            {job.errorReason}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setResolvingJobId(resolvingJobId === job.id ? null : job.id)
                        }
                        className="inline-flex items-center gap-2 rounded-2xl bg-[#1F4A3F] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#173A31]"
                      >
                        <IconImagePlus className="h-4 w-4" />
                        <span>캡션·메모 보완하기</span>
                      </button>
                    </div>

                    {resolvingJobId === job.id && (
                      <div className="mt-4 border-t border-stone-200 pt-4">
                        <textarea
                          rows={3}
                          value={resolveMemo}
                          onChange={(e) => setResolveMemo(e.target.value)}
                          placeholder="릴스 캡션이나 영상 속 핵심 내용을 붙여넣으면 환각 없이 필기 노트로 변환됩니다..."
                          className="w-full rounded-2xl border border-stone-300 bg-[#FAF8F4] p-3.5 text-sm text-[#181614] outline-none focus:border-[#1F4A3F]"
                        />
                        <div className="mt-2.5 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setResolvingJobId(null)}
                            className="rounded-full px-4 py-2 text-xs font-medium text-stone-500 hover:bg-stone-100"
                          >
                            취소
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResolveJob(job.id)}
                            className="rounded-full bg-[#1F4A3F] px-5 py-2 text-xs font-semibold text-white hover:bg-[#173A31]"
                          >
                            필기 노트로 완성
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )
          ) : (
            <>
              {/* 실시간 내용 엮기 보드 */}
              <LiveWeaveBoard
                selectedNotes={selectedNotes}
                aiSynthesis={aiSynthesis}
                synthesizing={synthesizing}
                onRunAiWeave={handleRunAiWeave}
                onClearSelection={() => {
                  setSelectedIds(new Set());
                  setAiSynthesis(null);
                }}
                onAutoPickTwo={() => {
                  if (notes.length < 2) {
                    showToast("먼저 릴스 노트를 2개 이상 담아주세요.");
                    setShareOpen(true);
                    return;
                  }
                  setAiSynthesis(null);
                  setSelectedIds(new Set([notes[0].id, notes[1].id]));
                }}
                onOpenNote={(n) => setActiveNote(n)}
                onCopyText={handleCopy}
              />

              {/* 저장된 기획서 히스토리 (내용 엮기 스튜디오) */}
              {nav === "weave" && (
                <section className="mb-8">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="font-editorial text-xl font-bold text-[#181614]">
                      저장된 기획서 히스토리
                    </h2>
                    <span className="font-mono-ui text-xs text-stone-400">
                      총 {syntheses.length}건
                    </span>
                  </div>
                  {syntheses.length === 0 ? (
                    <div className="paper-surface rounded-3xl p-8 text-center text-sm text-[#524D46]">
                      아직 저장된 AI 기획서가 없습니다. 위 보드에서 노트 2개 이상을 선택해 &apos;AI 심층 기획서 생성&apos;을 실행해 보세요.
                    </div>
                  ) : (
                    <div className="grid gap-4 xl:grid-cols-2">
                      {syntheses.map((item) => (
                        <article
                          key={item.id}
                          className="paper-surface flex flex-col justify-between rounded-3xl p-6"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-3">
                              <h3 className="font-editorial text-lg font-bold text-[#181614]">
                                {item.title}
                              </h3>
                              <span className="shrink-0 text-xs text-stone-400">
                                {formatRelativeDate(item.createdAt)}
                              </span>
                            </div>
                            <p className="mt-2 text-[13.5px] leading-relaxed text-[#524D46]">
                              {item.bridgeSummary}
                            </p>
                            {item.synthesizedBullets.length > 0 && (
                              <ul className="mt-3.5 space-y-1.5 text-[13px] text-[#36322D]">
                                {item.synthesizedBullets.slice(0, 3).map((b, i) => (
                                  <li key={i} className="flex items-start gap-2">
                                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1F4A3F]" />
                                    <span>{b}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200/80 pt-3.5">
                            <button
                              type="button"
                              onClick={() => {
                                setAiSynthesis(item);
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                              className="rounded-full bg-[#E6F0EC] px-3.5 py-1.5 text-xs font-bold text-[#1F4A3F] transition hover:bg-[#D5E6DF]"
                            >
                              보드에서 열기
                            </button>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(item.prdMarkdown || `# ${item.title}\n\n${item.bridgeSummary}`)
                                }
                                className="inline-flex items-center gap-1 rounded-full border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                              >
                                <IconCopy className="h-3.5 w-3.5" />
                                <span>PRD 복사</span>
                              </button>
                              <button
                                type="button"
                                title="기획서 삭제"
                                onClick={() => handleDeleteSynthesis(item.id)}
                                className="rounded-full p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                              >
                                <IconTrash className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* 필터 & 뷰 밀도 전환 툴바 */}
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter("all")}
                    className={`rounded-full px-4 py-2 text-[13px] font-semibold transition ${
                      categoryFilter === "all"
                        ? "bg-[#181614] text-white"
                        : "bg-[#F2EEE6] text-[#524D46] hover:bg-[#E8E1D4]"
                    }`}
                  >
                    전체
                  </button>
                  {NOTE_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`rounded-full px-4 py-2 text-[13px] font-semibold transition ${
                        categoryFilter === cat
                          ? "bg-[#181614] text-white"
                          : "bg-[#F2EEE6] text-[#524D46] hover:bg-[#E8E1D4]"
                      }`}
                    >
                      {CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex items-center rounded-full bg-[#F2EEE6] p-1 text-xs">
                    {(
                      [
                        ["all", "전체"],
                        ["instagram_reels", "Reels"],
                        ["youtube_shorts", "Shorts"],
                      ] as const
                    ).map(([val, lbl]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setPlatformFilter(val)}
                        className={`rounded-full px-3 py-1 font-semibold transition ${
                          platformFilter === val
                            ? "bg-white text-[#181614] shadow-sm"
                            : "text-[#524D46] hover:text-[#181614]"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center rounded-full bg-[#F2EEE6] p-1">
                    <button
                      type="button"
                      onClick={() => setViewMode("grid")}
                      title="대형 카드 뷰"
                      className={`rounded-full p-1.5 transition ${
                        viewMode === "grid"
                          ? "bg-white text-[#181614] shadow-sm"
                          : "text-stone-500"
                      }`}
                    >
                      <IconLayoutGrid className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("list")}
                      title="리스트 뷰"
                      className={`rounded-full p-1.5 transition ${
                        viewMode === "list"
                          ? "bg-white text-[#181614] shadow-sm"
                          : "text-stone-500"
                      }`}
                    >
                      <IconList className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="relative w-52 sm:w-64">
                    <IconSearch className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="키워드·의미 검색..."
                      className="w-full rounded-full border border-stone-300/90 bg-white py-2 pr-4 pl-10 text-[13px] text-[#181614] placeholder-stone-400 outline-none focus:border-[#1F4A3F]"
                    />
                  </div>
                </div>
              </div>

              {/* 노트 카드 / 리스트 */}
              {loading ? (
                <div className="grid gap-6 xl:grid-cols-2">
                  {[1, 2].map((i) => (
                    <div
                      key={i}
                      className="paper-surface h-72 animate-pulse rounded-[26px] p-7"
                    />
                  ))}
                </div>
              ) : filteredNotes.length === 0 ? (
                <div className="paper-surface rounded-3xl p-14 text-center">
                  <p className="font-editorial text-xl font-bold text-[#181614]">
                    아직 담긴 릴스 필기 노트가 없습니다
                  </p>
                  <p className="mt-2 text-sm text-[#524D46]">
                    우측 상단의 &apos;새 릴스 담기&apos;를 눌러 첫 유튜브 쇼츠나 인스타 릴스를 정리해 보세요.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShareOpen(true)}
                    className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#1F4A3F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#173A31]"
                  >
                    <IconPlus className="h-4 w-4" />
                    <span>첫 릴스 노트 만들기</span>
                  </button>
                </div>
              ) : viewMode === "list" ? (
                <div className="overflow-hidden rounded-3xl border border-stone-200/90 bg-white">
                  {filteredNotes.map((note, idx) => {
                    const folder = folders.find((f) => f.id === note.folderId);
                    const checked = selectedIds.has(note.id);
                    return (
                      <div
                        key={note.id}
                        onClick={() => setActiveNote(note)}
                        className={`group flex cursor-pointer items-center justify-between gap-5 px-6 py-5 transition hover:bg-[#FAF8F4] ${
                          idx > 0 ? "border-t border-stone-200/80" : ""
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-4">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSelect(note.id);
                            }}
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition ${
                              checked
                                ? "border-[#1F4A3F] bg-[#1F4A3F] text-white"
                                : "border-stone-300 bg-white text-transparent group-hover:border-stone-500"
                            }`}
                          >
                            <IconCheck className="h-3.5 w-3.5" />
                          </button>
                          <div
                            className={`reel-cover-${note.category} flex h-14 w-10 shrink-0 items-center justify-center rounded-xl text-white`}
                          >
                            <IconPlay className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-editorial truncate text-[17px] font-bold text-[#181614]">
                              {note.title}
                            </div>
                            <div className="mt-1 truncate text-[13.5px] text-[#524D46]">
                              {note.summary}
                            </div>
                          </div>
                        </div>

                        <div className="hidden shrink-0 items-center gap-4 text-[13px] text-stone-400 md:flex">
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#524D46]">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: folder?.color ?? "#A8A29E" }}
                            />
                            <span>{folder?.name ?? "미분류"}</span>
                          </span>
                          <span>{formatRelativeDate(note.createdAt)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid gap-6 xl:grid-cols-2">
                  {filteredNotes.map((note) => {
                    const folder = folders.find((f) => f.id === note.folderId);
                    const checked = selectedIds.has(note.id);
                    const previewBullets = extractPreviewBullets(note.markdownContent, 2);
                    const related = findRelatedNotes(note, notes, 1);
                    const firstRel = related[0];

                    return (
                      <article
                        key={note.id}
                        onClick={() => setActiveNote(note)}
                        className={`paper-surface ${
                          checked ? "paper-surface-selected" : ""
                        } group relative flex cursor-pointer flex-col rounded-[26px] p-6 sm:p-7`}
                      >
                        <div className="flex gap-5">
                          {/* 대형 9:16 릴스 커버 프레임 */}
                          <div
                            className={`reel-cover-${note.category} relative flex h-[152px] w-[104px] shrink-0 flex-col justify-between overflow-hidden rounded-2xl p-2.5 text-white shadow-md`}
                          >
                            <span className="self-start rounded-md bg-black/40 px-2 py-0.5 text-[10.5px] font-semibold backdrop-blur-sm">
                              {note.sourcePlatform === "youtube_shorts"
                                ? "Shorts"
                                : note.sourcePlatform === "instagram_reels"
                                ? "Reels"
                                : "Note"}
                            </span>
                            <div className="space-y-1.5">
                              <div className="line-clamp-3 text-[10.5px] font-medium leading-snug text-white/90">
                                {note.title}
                              </div>
                              <div className="flex items-center justify-between pt-0.5">
                                <IconPlay className="h-3.5 w-3.5" />
                                <span className="font-mono-ui text-[10px] opacity-90">
                                  {CATEGORY_LABELS[note.category]}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* 볼드 타이틀 + 핵심 요약 */}
                          <div className="min-w-0 flex-1">
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#524D46]">
                                <span className="rounded-full bg-[#E6F0EC] px-2.5 py-0.5 font-bold text-[#1F4A3F]">
                                  {CATEGORY_LABELS[note.category]}
                                </span>
                                <span>{PLATFORM_LABELS[note.sourcePlatform]}</span>
                                <span>·</span>
                                <span>{formatRelativeDate(note.createdAt)}</span>
                              </div>

                              <button
                                type="button"
                                title="내용 엮기 선택"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleSelect(note.id);
                                }}
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition ${
                                  checked
                                    ? "border-[#1F4A3F] bg-[#1F4A3F] text-white"
                                    : "border-stone-300 bg-white text-transparent hover:border-stone-600"
                                }`}
                              >
                                <IconCheck className="h-4 w-4" />
                              </button>
                            </div>

                            <h3 className="font-editorial text-[20px] font-bold leading-snug text-[#181614] transition group-hover:text-[#1F4A3F]">
                              {note.title}
                            </h3>
                            <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#524D46]">
                              {note.summary}
                            </p>
                          </div>
                        </div>

                        {/* 핵심 필기 요약 미리보기 */}
                        {previewBullets.length > 0 && (
                          <div className="mt-5 rounded-2xl border border-stone-200/80 bg-[#FAF8F4] px-4 py-3.5">
                            <div className="mb-2 text-[11px] font-bold tracking-wider text-[#8A8277] uppercase">
                              핵심 필기 요약
                            </div>
                            <ul className="space-y-1.5 text-[13.5px] leading-relaxed text-[#36322D]">
                              {previewBullets.map((pt, idx) => (
                                <li key={idx} className="flex items-start gap-2.5">
                                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1F4A3F]" />
                                  <span>{pt}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* App Idea Hook */}
                        {note.appIdeaHook && (
                          <div className="mt-3.5 flex items-start gap-2.5 rounded-2xl border-l-[3px] border-[#A85316] bg-[#FCF3E8] px-4 py-3 text-[13.5px] leading-relaxed text-[#583114]">
                            <IconLightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#A85316]" />
                            <span>{note.appIdeaHook}</span>
                          </div>
                        )}

                        {/* 연결된 릴스 바 ("함께 엮어보기") */}
                        {firstRel && (
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#1F4A3F]/15 bg-[#E6F0EC]/45 px-4 py-3 text-[13px]">
                            <div className="flex min-w-0 items-center gap-2 text-[#36322D]">
                              <IconGitMerge className="h-4 w-4 shrink-0 text-[#1F4A3F]" />
                              <span className="truncate">
                                <strong className="text-[#181614]">
                                  {firstRel.note.title.slice(0, 22)}
                                </strong>
                                와 연결 · {firstRel.bridge}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleWeavePair(note.id, firstRel.note.id);
                              }}
                              className="shrink-0 rounded-full bg-[#1F4A3F] px-3 py-1 text-xs font-bold text-white transition hover:bg-[#173A31]"
                            >
                              함께 엮어보기
                            </button>
                          </div>
                        )}

                        {/* 하단 메타 */}
                        <div className="mt-4 flex items-center justify-between border-t border-stone-200/80 pt-3.5 text-[13px] text-[#524D46]">
                          <span className="inline-flex items-center gap-2 font-semibold">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: folder?.color ?? "#A8A29E" }}
                            />
                            <span>{folder?.name ?? "미분류"}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#1F4A3F]">
                            <span>전체 필기 열기</span>
                            <IconArrowUpRight className="h-4 w-4" />
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* 모바일 하단 플로팅 글래스 독 */}
      <nav className="glass-dock fixed right-4 bottom-4 left-4 z-40 grid grid-cols-4 rounded-2xl px-2 py-2 text-[11px] font-semibold lg:hidden">
        <button
          type="button"
          onClick={() => setNav("all")}
          className={`flex flex-col items-center gap-1 rounded-xl py-1 ${
            nav === "all" ? "font-bold text-[#1F4A3F]" : "text-stone-400"
          }`}
        >
          <IconBookOpen className="h-4 w-4" />
          <span>필기장</span>
        </button>
        <button
          type="button"
          onClick={() => setNav("weave")}
          className={`flex flex-col items-center gap-1 rounded-xl py-1 ${
            nav === "weave" ? "font-bold text-[#1F4A3F]" : "text-stone-400"
          }`}
        >
          <IconGitMerge className="h-4 w-4" />
          <span>엮기 ({selectedIds.size})</span>
        </button>
        <button
          type="button"
          onClick={() => setNav("inbox")}
          className={`relative flex flex-col items-center gap-1 rounded-xl py-1 ${
            nav === "inbox" ? "font-bold text-[#1F4A3F]" : "text-stone-400"
          }`}
        >
          <IconInbox className="h-4 w-4" />
          <span>인박스</span>
          {jobs.length > 0 && (
            <span className="absolute top-0.5 right-6 h-2 w-2 rounded-full bg-[#A85316]" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setShareOpen(true)}
          className="flex flex-col items-center gap-1 rounded-xl py-1 text-[#1F4A3F]"
        >
          <IconPlus className="h-4 w-4" />
          <span>담기</span>
        </button>
      </nav>

      {/* 2단 마지널리아 리더 */}
      <NoteReaderDrawer
        note={activeNote}
        folders={folders}
        related={activeNote ? findRelatedNotes(activeNote, notes, 2) : []}
        isSelected={activeNote ? selectedIds.has(activeNote.id) : false}
        onClose={() => setActiveNote(null)}
        onToggleSelect={toggleSelect}
        onMoveFolder={handleMoveFolder}
        onSaveMemo={handleSaveMemo}
        onUpdateNote={handleUpdateNote}
        onJumpNote={(n) => setActiveNote(n)}
        onWeavePair={handleWeavePair}
        onDelete={handleDeleteNote}
        onCopy={handleCopy}
      />

      {/* 새 릴스 담기 모달 */}
      <ShareModal
        open={shareOpen}
        folders={folders}
        onClose={() => setShareOpen(false)}
        onNoteCreated={(created) => {
          setNotes((prev) => [created, ...prev]);
          setNav("all");
          showToast("AI 필기 노트가 서재에 저장되었습니다.");
        }}
        onJobQueued={(job) => {
          setJobs((prev) => [job, ...prev]);
          setNav("inbox");
          showToast("인스타 제한 감지 · 환각 없이 인박스에 안전 적재되었습니다.");
        }}
      />

      {/* ⌘K 커맨드 팔레트 */}
      <CommandPalette
        open={cmdOpen}
        notes={notes}
        folders={folders}
        onClose={() => setCmdOpen(false)}
        onSelectNote={(n) => setActiveNote(n)}
        onSelectFolder={(fid) => setNav(`folder:${fid}`)}
      />

      {/* 계정 및 기기 동기화 모달 */}
      <AuthModal
        open={authOpen}
        user={authUser}
        onClose={() => setAuthOpen(false)}
        onSignedOut={() => {
          setAuthUser(null);
          showToast("로그아웃되었습니다.");
        }}
      />

      {/* 토스트 */}
      {toastMsg && (
        <div className="fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#181614] px-5 py-2.5 text-[13px] font-medium text-stone-50 shadow-xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
}

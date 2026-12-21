"use client";

import React, { useEffect, useRef, useState } from "react";
import { CATEGORY_LABELS, type FolderRecord, type NoteRecord } from "@/core/types";
import { getAuthHeaders } from "@/lib/supabase-browser";
import { IconSearch, IconSparkles } from "./Icons";

interface CommandPaletteProps {
  open: boolean;
  notes: NoteRecord[];
  folders: FolderRecord[];
  onClose: () => void;
  onSelectNote: (note: NoteRecord) => void;
  onSelectFolder: (folderId: string) => void;
}

interface SearchItem {
  note: NoteRecord;
  matchType?: "semantic" | "keyword";
  similarity?: number;
}

export function CommandPalette({
  open,
  notes,
  folders,
  onClose,
  onSelectNote,
  onSelectFolder,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [remoteResults, setRemoteResults] = useState<SearchItem[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [semanticUsed, setSemanticUsed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setRemoteResults(null);
      setSemanticUsed(false);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (!open || q.length < 2) {
      setRemoteResults(null);
      setSemanticUsed(false);
      setSearching(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const authHeaders = await getAuthHeaders();
        const res = await fetch(`/api/notes/search?q=${encodeURIComponent(q)}&limit=8`, {
          headers: authHeaders,
        });
        const data = await res.json();
        if (Array.isArray(data.notes)) {
          setRemoteResults(
            data.notes.map((n: NoteRecord & { matchType?: "semantic" | "keyword"; similarity?: number }) => ({
              note: n,
              matchType: n.matchType,
              similarity: n.similarity,
            }))
          );
          setSemanticUsed(Boolean(data.semanticEnabled));
        }
      } catch {
        setRemoteResults(null);
      } finally {
        setSearching(false);
      }
    }, 260);

    return () => clearTimeout(timer);
  }, [open, query]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const localMatched: SearchItem[] = notes
    .filter(
      (n) =>
        !q ||
        `${n.title} ${n.summary} ${n.appIdeaHook} ${n.tags.join(" ")}`
          .toLowerCase()
          .includes(q)
    )
    .slice(0, 8)
    .map((note) => ({ note, matchType: "keyword" }));

  const displayedNotes =
    remoteResults && remoteResults.length > 0 ? remoteResults : localMatched;

  const matchedFolders = folders.filter(
    (f) => !q || f.name.toLowerCase().includes(q)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-stone-950/30 px-4 pt-[12vh] backdrop-blur-[3px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-stone-300 bg-white shadow-2xl">
        <div className="flex items-center gap-3 border-b border-stone-200 px-5 py-4">
          <IconSearch className="h-5 w-5 text-stone-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="자연어나 키워드로 검색 (예: 로그인 애니메이션 릴스)..."
            className="w-full bg-transparent text-[15px] text-[#181614] placeholder-stone-400 outline-none"
          />
          {searching ? (
            <span className="text-[11px] font-medium text-[#1F4A3F]">검색 중</span>
          ) : (
            <span className="font-mono-ui rounded-md border border-stone-200 bg-stone-100 px-2 py-0.5 text-[11px] text-stone-500">
              ESC
            </span>
          )}
        </div>

        <div className="max-h-96 overflow-y-auto p-2.5">
          <div className="flex items-center justify-between px-3 py-1.5 text-[11px] font-bold tracking-wider text-stone-400 uppercase">
            <span>저장된 릴스 필기</span>
            {semanticUsed && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F0EC] px-2 py-0.5 text-[10px] font-bold text-[#1F4A3F] normal-case">
                <IconSparkles className="h-3 w-3" />
                pgvector 시맨틱 검색
              </span>
            )}
          </div>

          {displayedNotes.length === 0 ? (
            <div className="px-3 py-4 text-xs text-stone-400">
              일치하는 필기 노트가 없습니다.
            </div>
          ) : (
            displayedNotes.map(({ note: n, matchType }) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectNote(n);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] transition hover:bg-[#F9F7F3]"
              >
                <span className="min-w-0 truncate font-semibold text-[#181614]">
                  {n.title}
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  {matchType === "semantic" && (
                    <span className="rounded-full bg-[#E6F0EC] px-2 py-0.5 text-[10px] font-bold text-[#1F4A3F]">
                      시맨틱
                    </span>
                  )}
                  <span className="text-xs text-[#8A8277]">
                    {CATEGORY_LABELS[n.category]}
                  </span>
                </span>
              </button>
            ))
          )}

          {matchedFolders.length > 0 && (
            <>
              <div className="mt-2 px-3 py-1.5 text-[11px] font-bold tracking-wider text-stone-400 uppercase">
                폴더로 이동
              </div>
              {matchedFolders.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectFolder(f.id);
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-[13.5px] transition hover:bg-[#F9F7F3]"
                >
                  <span className="flex items-center gap-2.5 font-medium text-[#181614]">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: f.color }}
                    />
                    <span>{f.name}</span>
                  </span>
                  <span className="text-xs text-stone-400">폴더</span>
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

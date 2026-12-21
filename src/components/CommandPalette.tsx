"use client";

import React, { useEffect, useRef, useState } from "react";
import { CATEGORY_LABELS, type FolderRecord, type NoteRecord } from "@/core/types";
import { IconSearch } from "./Icons";

interface CommandPaletteProps {
  open: boolean;
  notes: NoteRecord[];
  folders: FolderRecord[];
  onClose: () => void;
  onSelectNote: (note: NoteRecord) => void;
  onSelectFolder: (folderId: string) => void;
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
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const matchedNotes = notes
    .filter(
      (n) =>
        !q ||
        `${n.title} ${n.summary} ${n.appIdeaHook} ${n.tags.join(" ")}`
          .toLowerCase()
          .includes(q)
    )
    .slice(0, 8);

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
            placeholder="릴스 노트, 요약 키워드, 폴더 검색..."
            className="w-full bg-transparent text-[15px] text-[#181614] placeholder-stone-400 outline-none"
          />
          <span className="font-mono-ui rounded-md border border-stone-200 bg-stone-100 px-2 py-0.5 text-[11px] text-stone-500">
            ESC
          </span>
        </div>

        <div className="max-h-96 overflow-y-auto p-2.5">
          <div className="px-3 py-1.5 text-[11px] font-bold tracking-wider text-stone-400 uppercase">
            저장된 릴스 필기
          </div>
          {matchedNotes.length === 0 ? (
            <div className="px-3 py-4 text-xs text-stone-400">
              일치하는 필기 노트가 없습니다.
            </div>
          ) : (
            matchedNotes.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectNote(n);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] transition hover:bg-[#F9F7F3]"
              >
                <span className="truncate font-semibold text-[#181614]">
                  {n.title}
                </span>
                <span className="shrink-0 text-xs text-[#8A8277]">
                  {CATEGORY_LABELS[n.category]}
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

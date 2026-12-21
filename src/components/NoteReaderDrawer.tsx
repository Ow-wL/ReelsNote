"use client";

import React, { useEffect, useState } from "react";
import {
  CATEGORY_LABELS,
  NOTE_CATEGORIES,
  PLATFORM_LABELS,
  type FolderRecord,
  type NoteCategory,
  type NoteRecord,
} from "@/core/types";
import type { RelatedNoteLink } from "@/core/relations";
import {
  IconCheck,
  IconCopy,
  IconGitMerge,
  IconLightbulb,
  IconPencil,
  IconPlay,
  IconTerminal,
  IconTrash,
  IconX,
} from "./Icons";
import { MarkdownView } from "./MarkdownView";

export interface NoteEditPayload {
  title: string;
  category: NoteCategory;
  summary: string;
  appIdeaHook: string;
  markdownContent: string;
  tags: string[];
}

interface NoteReaderDrawerProps {
  note: NoteRecord | null;
  folders: FolderRecord[];
  related: RelatedNoteLink[];
  isSelected: boolean;
  onClose: () => void;
  onToggleSelect: (noteId: string) => void;
  onMoveFolder: (noteId: string, folderId: string | null) => void;
  onSaveMemo: (noteId: string, memo: string) => void;
  onUpdateNote: (noteId: string, payload: NoteEditPayload) => Promise<boolean>;
  onJumpNote: (note: NoteRecord) => void;
  onWeavePair: (idA: string, idB: string) => void;
  onDelete: (noteId: string) => void;
  onCopy: (text: string) => void;
}

export function NoteReaderDrawer({
  note,
  folders,
  related,
  isSelected,
  onClose,
  onToggleSelect,
  onMoveFolder,
  onSaveMemo,
  onUpdateNote,
  onJumpNote,
  onWeavePair,
  onDelete,
  onCopy,
}: NoteReaderDrawerProps) {
  const [memo, setMemo] = useState(note?.userMemo ?? "");
  const [highlighted, setHighlighted] = useState<Set<string>>(new Set());
  const [checked, setChecked] = useState<Set<string>>(new Set());

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftCategory, setDraftCategory] = useState<NoteCategory>("other");
  const [draftSummary, setDraftSummary] = useState("");
  const [draftIdeaHook, setDraftIdeaHook] = useState("");
  const [draftMarkdown, setDraftMarkdown] = useState("");
  const [draftTags, setDraftTags] = useState("");

  useEffect(() => {
    setMemo(note?.userMemo ?? "");
    setHighlighted(new Set());
    setChecked(new Set());
    setEditing(false);
    if (note) {
      setDraftTitle(note.title);
      setDraftCategory(note.category);
      setDraftSummary(note.summary);
      setDraftIdeaHook(note.appIdeaHook ?? "");
      setDraftMarkdown(note.markdownContent);
      setDraftTags(note.tags.join(", "));
    }
  }, [note]);

  if (!note) return null;

  const toggleHighlight = (key: string) => {
    setHighlighted((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleCheck = (key: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleCancelEdit = () => {
    setDraftTitle(note.title);
    setDraftCategory(note.category);
    setDraftSummary(note.summary);
    setDraftIdeaHook(note.appIdeaHook ?? "");
    setDraftMarkdown(note.markdownContent);
    setDraftTags(note.tags.join(", "));
    setEditing(false);
  };

  const handleSubmitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const tags = draftTags
      .split(",")
      .map((t) => t.trim().replace(/^#/, ""))
      .filter(Boolean)
      .slice(0, 5);

    setSaving(true);
    try {
      const ok = await onUpdateNote(note.id, {
        title: draftTitle.trim(),
        category: draftCategory,
        summary: draftSummary.trim(),
        appIdeaHook: draftIdeaHook.trim(),
        markdownContent: draftMarkdown.trim(),
        tags,
      });
      if (ok) {
        setEditing(false);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-stone-950/30 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-[840px] flex-col overflow-hidden border-l border-stone-200 bg-[#FCFBF8] shadow-2xl">
        {/* 상단 리더 툴바 */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/80 bg-white px-6 py-4">
          <div className="flex items-center gap-2.5 text-[13px] text-[#524D46]">
            <span className="rounded-full bg-[#E6F0EC] px-3 py-1 font-bold text-[#1F4A3F]">
              {CATEGORY_LABELS[note.category]}
            </span>
            <span>·</span>
            <span>{PLATFORM_LABELS[note.sourcePlatform]}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (editing ? handleCancelEdit() : setEditing(true))}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[13px] font-semibold transition ${
                editing
                  ? "border-[#181614] bg-[#181614] text-white"
                  : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
              }`}
            >
              <IconPencil className="h-3.5 w-3.5" />
              <span>{editing ? "편집 취소" : "편집"}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSelect(note.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-[13px] font-semibold transition ${
                isSelected
                  ? "border-[#1F4A3F] bg-[#1F4A3F] text-white"
                  : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
              }`}
            >
              {isSelected ? (
                <IconCheck className="h-4 w-4" />
              ) : (
                <IconGitMerge className="h-4 w-4" />
              )}
              <span>{isSelected ? "엮기 보드에 담김" : "엮기 보드에 담기"}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onCopy(`# ${note.title}\n\n${note.summary}\n\n${note.markdownContent}`)
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-[13px] font-medium text-stone-600 transition hover:bg-stone-50"
            >
              <IconCopy className="h-4 w-4" />
              <span>MD 복사</span>
            </button>

            <button
              type="button"
              onClick={() => onDelete(note.id)}
              title="노트 삭제"
              className="rounded-xl p-2 text-stone-400 transition hover:bg-red-50 hover:text-red-600"
            >
              <IconTrash className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
            >
              <IconX className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 2단 리더 바디 */}
        <div className="grid flex-1 grid-cols-1 overflow-y-auto md:grid-cols-12">
          {/* 좌측 종이 본문 */}
          <div className="p-7 sm:p-9 md:col-span-8 md:border-r md:border-stone-200/80">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white p-4">
              <div className="flex min-w-0 items-center gap-3.5">
                <div
                  className={`reel-cover-${note.category} flex h-14 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm`}
                >
                  <IconPlay className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#181614]">
                    {PLATFORM_LABELS[note.sourcePlatform]}
                  </div>
                  {note.sourceUrl ? (
                    <a
                      href={note.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-0.5 block max-w-[260px] truncate text-xs text-[#1F4A3F] underline"
                    >
                      원본 영상 열기
                    </a>
                  ) : (
                    <span className="mt-0.5 block text-xs text-stone-400">
                      직접 입력된 학습 노트
                    </span>
                  )}
                </div>
              </div>

              <select
                value={note.folderId ?? ""}
                onChange={(e) =>
                  onMoveFolder(note.id, e.target.value ? e.target.value : null)
                }
                className="rounded-xl border border-stone-300 bg-[#FAF8F4] px-3 py-2 text-[13px] font-semibold text-[#181614] outline-none"
              >
                <option value="">미분류 폴더</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            {editing ? (
              <form onSubmit={handleSubmitEdit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#524D46]">
                    제목
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-2.5 text-[16px] font-bold text-[#181614] outline-none focus:border-[#1F4A3F]"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#524D46]">
                      카테고리
                    </label>
                    <select
                      value={draftCategory}
                      onChange={(e) => setDraftCategory(e.target.value as NoteCategory)}
                      className="w-full rounded-2xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-medium text-[#181614] outline-none focus:border-[#1F4A3F]"
                    >
                      {NOTE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#524D46]">
                      태그 (쉼표로 구분, 최대 5개)
                    </label>
                    <input
                      type="text"
                      value={draftTags}
                      onChange={(e) => setDraftTags(e.target.value)}
                      placeholder="nextjs, ui, capstone"
                      className="w-full rounded-2xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-[#181614] outline-none focus:border-[#1F4A3F]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#524D46]">
                    핵심 요약
                  </label>
                  <textarea
                    rows={3}
                    required
                    minLength={5}
                    maxLength={500}
                    value={draftSummary}
                    onChange={(e) => setDraftSummary(e.target.value)}
                    className="w-full resize-none rounded-2xl border border-stone-300 bg-white p-3.5 text-sm leading-relaxed text-[#181614] outline-none focus:border-[#1F4A3F]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#A85316]">
                    App Idea Hook
                  </label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={draftIdeaHook}
                    onChange={(e) => setDraftIdeaHook(e.target.value)}
                    placeholder="이 노트를 내 앱이나 프로젝트에 적용할 아이디어..."
                    className="w-full resize-none rounded-2xl border border-stone-300 bg-[#FCF3E8]/70 p-3.5 text-sm leading-relaxed text-[#4A270F] outline-none focus:border-[#A85316]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#524D46]">
                    구조화 필기 본문 (Markdown)
                  </label>
                  <textarea
                    rows={12}
                    required
                    minLength={10}
                    value={draftMarkdown}
                    onChange={(e) => setDraftMarkdown(e.target.value)}
                    className="font-mono-ui w-full rounded-2xl border border-stone-300 bg-white p-4 text-[13px] leading-relaxed text-[#181614] outline-none focus:border-[#1F4A3F]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="rounded-full px-4 py-2 text-sm font-medium text-stone-500 hover:bg-stone-200/70"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#1F4A3F] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#173A31] disabled:opacity-60"
                  >
                    <IconCheck className="h-4 w-4" />
                    <span>{saving ? "저장 중..." : "변경사항 저장"}</span>
                  </button>
                </div>
              </form>
            ) : (
              <>
                <h2 className="font-editorial text-[26px] font-bold leading-snug text-[#181614]">
                  {note.title}
                </h2>
                <p className="mt-4 text-[16px] leading-8 text-[#524D46]">
                  {note.summary}
                </p>

                {note.appIdeaHook && (
                  <div className="mt-6 rounded-2xl border-l-4 border-[#A85316] bg-[#FCF3E8] p-5">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#A85316] uppercase">
                      <IconLightbulb className="h-4 w-4" />
                      <span>App Idea Hook</span>
                    </div>
                    <p className="text-[15px] leading-7 text-[#4A270F]">
                      {note.appIdeaHook}
                    </p>
                  </div>
                )}

                <div className="mt-8">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold tracking-wider text-[#8A8277] uppercase">
                      구조화 필기 본문
                    </span>
                    <span className="text-xs text-[#8A8277]">
                      문장을 클릭해 형광펜 표시
                    </span>
                  </div>
                  <MarkdownView
                    content={note.markdownContent}
                    highlightedKeys={highlighted}
                    onToggleHighlight={toggleHighlight}
                    checkedKeys={checked}
                    onToggleCheck={toggleCheck}
                  />
                </div>
              </>
            )}
          </div>

          {/* 우측 마지널리아 & 연결된 릴스 */}
          <aside className="flex flex-col gap-6 bg-[#F9F7F3] p-6 md:col-span-4">
            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-bold tracking-wider text-[#8A8277] uppercase">
                <span>내 여백 메모</span>
                <button
                  type="button"
                  onClick={() => onSaveMemo(note.id, memo)}
                  className="text-[11px] font-bold text-[#1F4A3F] hover:underline"
                >
                  저장
                </button>
              </div>
              <textarea
                rows={4}
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                onBlur={() => onSaveMemo(note.id, memo)}
                placeholder="이 릴스를 내 프로젝트에 어떻게 적용할지 짧게 남겨두세요..."
                className="w-full resize-none rounded-2xl border border-stone-300/90 bg-white p-3.5 text-[13.5px] leading-relaxed text-[#181614] placeholder-stone-400 outline-none focus:border-[#1F4A3F]"
              />
            </div>

            <div>
              <div className="mb-3 flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#1F4A3F] uppercase">
                <IconGitMerge className="h-4 w-4" />
                <span>이 노트와 엮이는 릴스</span>
              </div>
              {related.length === 0 ? (
                <p className="rounded-2xl border border-stone-200 bg-white p-4 text-xs text-stone-500">
                  노트가 2개 이상 쌓이면 관련 릴스가 자동으로 연결됩니다.
                </p>
              ) : (
                <div className="space-y-3">
                  {related.map((rel) => (
                    <div
                      key={rel.note.id}
                      className="rounded-2xl border border-stone-200/90 bg-white p-4"
                    >
                      <div className="text-[11px] font-bold text-[#1F4A3F]">
                        {CATEGORY_LABELS[rel.note.category]}
                      </div>
                      <button
                        type="button"
                        onClick={() => onJumpNote(rel.note)}
                        className="mt-1 text-left text-[13.5px] font-bold leading-snug text-[#181614] hover:underline"
                      >
                        {rel.note.title}
                      </button>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#524D46]">
                        ↳ {rel.bridge}
                      </p>
                      <button
                        type="button"
                        onClick={() => onWeavePair(note.id, rel.note.id)}
                        className="mt-3 inline-flex items-center gap-1 rounded-full bg-[#E6F0EC] px-3 py-1 text-xs font-bold text-[#1F4A3F] transition hover:bg-[#D5E6DF]"
                      >
                        이 둘 바로 엮어보기
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-auto border-t border-stone-200/80 pt-4">
              {note.tags.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {note.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-[#F2EEE6] px-2.5 py-1 text-xs font-medium text-[#524D46]"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1F4A3F]">
                <IconTerminal className="h-3.5 w-3.5" />
                <span>MCP 검색 연동 준비됨</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

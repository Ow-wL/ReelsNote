"use client";

import React from "react";
import {
  CATEGORY_LABELS,
  type IdeaSynthesisRecord,
  type NoteRecord,
} from "@/core/types";
import { IconCopy, IconGitMerge, IconSparkles } from "./Icons";

interface LiveWeaveBoardProps {
  selectedNotes: NoteRecord[];
  aiSynthesis: IdeaSynthesisRecord | null;
  synthesizing: boolean;
  onRunAiWeave: () => void;
  onClearSelection: () => void;
  onAutoPickTwo: () => void;
  onOpenNote: (note: NoteRecord) => void;
  onCopyText: (text: string) => void;
}

export function LiveWeaveBoard({
  selectedNotes,
  aiSynthesis,
  synthesizing,
  onRunAiWeave,
  onClearSelection,
  onAutoPickTwo,
  onOpenNote,
  onCopyText,
}: LiveWeaveBoardProps) {
  if (selectedNotes.length < 2) {
    return (
      <section className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-dashed border-stone-300/90 bg-white/75 px-6 py-5">
        <div className="flex items-center gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F2EEE6] text-[#1F4A3F]">
            <IconGitMerge className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[15.5px] font-bold text-[#181614]">
              릴스 노트 2개 이상을 선택하면 요약과 내용이 실시간으로 엮입니다
            </h2>
            <p className="mt-0.5 text-[13.5px] text-[#524D46]">
              각 카드의 체크 버튼이나 하단 &apos;함께 엮어보기&apos;를 눌러 여러 릴스를 하나의 기획 인사이트로 조합해 보세요.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onAutoPickTwo}
          className="rounded-full bg-[#1F4A3F] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#173A31]"
        >
          최근 2건 바로 엮어보기
        </button>
      </section>
    );
  }

  const categories = Array.from(
    new Set(selectedNotes.map((n) => CATEGORY_LABELS[n.category]))
  ).join(" + ");

  const title = aiSynthesis?.title ?? `${categories} 기반 실시간 통합 요약`;
  const bridgeSummary =
    aiSynthesis?.bridgeSummary ??
    `선택하신 ${selectedNotes.length}개의 릴스(${selectedNotes
      .map((n) => `'${n.title.slice(0, 20)}'`)
      .join(", ")})를 하나의 실행 맥락으로 엮었습니다. 아래 핵심 포인트를 조합해 다음 프로젝트에 바로 적용하거나 AI 심층 기획서로 확장할 수 있습니다.`;

  const bullets =
    aiSynthesis?.synthesizedBullets ??
    selectedNotes.map(
      (n) => `[${CATEGORY_LABELS[n.category]}] ${n.appIdeaHook || n.summary}`
    );

  const mvpPitch =
    aiSynthesis?.mvpPitch ??
    `선택된 ${selectedNotes.length}개 출처 릴스의 근거를 유지한 채 AI 심층 기획서(PRD 초안)로 발전시킬 수 있습니다.`;

  const copyPayload = [
    `# ${title}`,
    "",
    bridgeSummary,
    "",
    "## 엮어진 핵심 실행 포인트",
    ...bullets.map((b) => `- ${b}`),
    "",
    `> ${mvpPitch}`,
  ].join("\n");

  return (
    <section className="weave-surface mb-8 rounded-[28px] p-6 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1F4A3F] px-3.5 py-1 text-xs font-bold text-white">
              <IconGitMerge className="h-3.5 w-3.5" />
              <span>
                {aiSynthesis ? "AI 심층 엮기 완료" : "실시간 내용 엮기"} ·{" "}
                {selectedNotes.length}개 릴스 연결됨
              </span>
            </span>
            <span className="text-xs font-medium text-[#524D46]">
              카드를 체크하거나 해제하면 즉시 재조합됩니다
            </span>
          </div>
          <h2 className="font-editorial mt-3 text-xl font-bold text-[#181614] sm:text-[24px]">
            {title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={synthesizing}
            onClick={onRunAiWeave}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#1F4A3F] px-4 py-2 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#173A31] disabled:opacity-60"
          >
            <IconSparkles className="h-4 w-4" />
            <span>{synthesizing ? "AI가 엮는 중..." : "AI 심층 기획서 생성"}</span>
          </button>
          <button
            type="button"
            onClick={() => onCopyText(copyPayload)}
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-2 text-[13px] font-semibold text-stone-800 transition hover:bg-stone-50"
          >
            <IconCopy className="h-4 w-4" />
            <span>통합 요약 복사</span>
          </button>
          <button
            type="button"
            onClick={onClearSelection}
            className="rounded-full px-3 py-2 text-[13px] font-medium text-stone-500 transition hover:bg-black/5 hover:text-stone-800"
          >
            선택 해제
          </button>
        </div>
      </div>

      {/* 시각적 연결 체인 */}
      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        {selectedNotes.map((note, idx) => (
          <React.Fragment key={note.id}>
            <button
              type="button"
              onClick={() => onOpenNote(note)}
              className="inline-flex items-center gap-2 rounded-xl border border-stone-200/90 bg-white px-3.5 py-2 text-[13px] font-semibold text-[#181614] shadow-xs transition hover:border-stone-400"
            >
              <span
                className={`reel-cover-${note.category} h-5 w-4 shrink-0 rounded-sm`}
              />
              <span className="max-w-[180px] truncate">{note.title}</span>
              <span className="font-mono-ui text-[11px] text-[#8A8277]">
                {CATEGORY_LABELS[note.category]}
              </span>
            </button>
            {idx < selectedNotes.length - 1 && (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E6F0EC] text-xs font-bold text-[#1F4A3F]">
                +
              </span>
            )}
          </React.Fragment>
        ))}
        <span className="px-1 text-sm font-bold text-stone-400">→</span>
        <span className="rounded-xl bg-[#FCF3E8] px-3.5 py-2 text-[13px] font-bold text-[#A85316]">
          하나의 실행 인사이트
        </span>
      </div>

      {/* 통합 요약 & 실행 포인트 2단 */}
      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-stone-200/80 bg-white/95 p-5 lg:col-span-5">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#1F4A3F] uppercase">
            <IconSparkles className="h-3.5 w-3.5" />
            <span>내용이 이렇게 엮입니다</span>
          </div>
          <p className="text-[14.5px] leading-7 text-[#36322D]">{bridgeSummary}</p>
          <div className="mt-4 rounded-xl bg-[#FCF3E8] px-4 py-3 text-[13px] font-medium leading-relaxed text-[#5C3214]">
            {mvpPitch}
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200/80 bg-white/95 p-5 lg:col-span-7">
          <div className="mb-3 text-xs font-bold tracking-wider text-[#8A8277] uppercase">
            엮어진 핵심 실행 포인트
          </div>
          <ul className="space-y-3 text-[14.5px] leading-relaxed text-[#181614]">
            {bullets.map((b, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#1F4A3F]" />
                <span>{b}</span>
              </li>
            ))}
          </ul>
          {aiSynthesis?.recommendedStack && aiSynthesis.recommendedStack.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5 border-t border-stone-200/70 pt-3">
              {aiSynthesis.recommendedStack.map((tech) => (
                <span
                  key={tech}
                  className="font-mono-ui rounded-full bg-[#F2EEE6] px-2.5 py-1 text-[11px] font-medium text-[#524D46]"
                >
                  {tech}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

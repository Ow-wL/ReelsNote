"use client";

import React from "react";

interface MarkdownViewProps {
  content: string;
  highlightedKeys?: Set<string>;
  onToggleHighlight?: (key: string) => void;
  checkedKeys?: Set<string>;
  onToggleCheck?: (key: string) => void;
}

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-[#181614]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={idx}
          className="font-mono-ui rounded-md border border-stone-200 bg-[#F2EEE6] px-1.5 py-0.5 text-[0.86em] text-[#1F4A3F]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function MarkdownView({
  content,
  highlightedKeys,
  onToggleHighlight,
  checkedKeys,
  onToggleCheck,
}: MarkdownViewProps) {
  const lines = content.split(/\r?\n/);

  return (
    <div className="space-y-3 text-[15.5px] leading-8 text-[#36322D]">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-1" />;

        if (line.startsWith("### ")) {
          return (
            <h4
              key={idx}
              className="pt-3 text-[14px] font-bold tracking-wide text-[#524D46] uppercase"
            >
              {line.slice(4)}
            </h4>
          );
        }

        if (line.startsWith("## ") || line.startsWith("# ")) {
          const title = line.replace(/^#+\s+/, "");
          return (
            <h3
              key={idx}
              className="pt-4 text-xs font-bold tracking-wider text-[#8A8277] uppercase"
            >
              {title}
            </h3>
          );
        }

        const checkMatch = line.match(/^[-*]\s+\[([ xX])\]\s+(.+)$/);
        if (checkMatch) {
          const itemKey = `chk-${idx}`;
          const isChecked = checkedKeys
            ? checkedKeys.has(itemKey)
            : checkMatch[1].toLowerCase() === "x";
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onToggleCheck?.(itemKey)}
              className="flex w-full items-start gap-3 rounded-2xl border border-stone-200/80 bg-white px-4 py-3 text-left text-[14.5px] transition hover:bg-stone-50"
            >
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-xs transition ${
                  isChecked
                    ? "border-[#1F4A3F] bg-[#1F4A3F] text-white"
                    : "border-stone-300 bg-white text-transparent"
                }`}
              >
                ✓
              </span>
              <span className={isChecked ? "text-stone-400 line-through" : "text-[#181614]"}>
                {renderInline(checkMatch[2])}
              </span>
            </button>
          );
        }

        const bulletMatch = line.match(/^(?:[-*]|\d+\.)\s+(.+)$/);
        if (bulletMatch) {
          const hlKey = `hl-${idx}`;
          const isHighlighted = highlightedKeys?.has(hlKey) ?? false;
          return (
            <div key={idx} className="flex items-start gap-3">
              <span className="mt-3 h-2 w-2 shrink-0 rounded-full bg-[#1F4A3F]" />
              <button
                type="button"
                onClick={() => onToggleHighlight?.(hlKey)}
                className="text-left transition hover:text-[#181614]"
                title="클릭하여 형광펜 하이라이트"
              >
                <span
                  className={
                    isHighlighted
                      ? "rounded-md bg-[#FBF0C4] px-1.5 py-0.5 font-medium text-[#181614]"
                      : ""
                  }
                >
                  {renderInline(bulletMatch[1])}
                </span>
              </button>
            </div>
          );
        }

        return (
          <p key={idx} className="leading-8 text-[#36322D]">
            {renderInline(line)}
          </p>
        );
      })}
    </div>
  );
}

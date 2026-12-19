"use client";

import React from "react";

interface MarkdownViewProps {
  content: string;
  compact?: boolean;
}

function renderInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith("`") && token.endsWith("`") && token.length >= 2) {
      return (
        <code
          key={idx}
          className="rounded-md border border-indigo-400/20 bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[0.82em] text-indigo-200"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith("**") && token.endsWith("**") && token.length >= 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

export function MarkdownView({ content, compact = false }: MarkdownViewProps) {
  const lines = content.split(/\r?\n/);

  return (
    <div className={compact ? "space-y-1.5 text-[13px] leading-relaxed text-slate-300" : "space-y-2.5 text-sm leading-relaxed text-slate-200"}>
      {lines.map((rawLine, index) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={index} className={compact ? "h-1" : "h-2"} />;
        }

        if (line.startsWith("### ")) {
          return (
            <h4
              key={index}
              className="pt-1.5 text-xs font-bold tracking-wide text-fuchsia-300 uppercase"
            >
              {renderInline(line.slice(4))}
            </h4>
          );
        }

        if (line.startsWith("## ") || line.startsWith("# ")) {
          const text = line.replace(/^#{1,2}\s+/, "");
          return (
            <h3
              key={index}
              className="flex items-center gap-2 pt-2 text-sm font-bold text-white"
            >
              <span className="h-3.5 w-1 rounded-full bg-gradient-to-b from-fuchsia-400 to-indigo-400" />
              {renderInline(text)}
            </h3>
          );
        }

        const checkMatch = line.match(/^[-*]\s+\[([ xX])\]\s+(.*)$/);
        if (checkMatch) {
          const checked = checkMatch[1].toLowerCase() === "x";
          return (
            <div key={index} className="flex items-start gap-2 pl-1">
              <span
                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] ${
                  checked
                    ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-300"
                    : "border-slate-600 bg-slate-800/80 text-transparent"
                }`}
              >
                ✓
              </span>
              <span className={checked ? "text-slate-400 line-through" : "text-slate-200"}>
                {renderInline(checkMatch[2])}
              </span>
            </div>
          );
        }

        if (line.startsWith("- ") || line.startsWith("* ")) {
          return (
            <div key={index} className="flex items-start gap-2 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400/80" />
              <span>{renderInline(line.slice(2))}</span>
            </div>
          );
        }

        const numMatch = line.match(/^(\d+)\.\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={index} className="flex items-start gap-2 pl-1">
              <span className="font-mono text-xs font-semibold text-fuchsia-300">
                {numMatch[1]}.
              </span>
              <span>{renderInline(numMatch[2])}</span>
            </div>
          );
        }

        return (
          <p key={index} className="text-slate-300">
            {renderInline(line)}
          </p>
        );
      })}
    </div>
  );
}

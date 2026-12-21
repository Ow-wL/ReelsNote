"use client";

import React, { useState } from "react";
import type { FolderRecord, IngestionJobRecord, NoteRecord } from "@/core/types";
import { getAuthHeaders } from "@/lib/supabase-browser";
import { IconImagePlus, IconSparkles, IconX } from "./Icons";

interface ShareModalProps {
  open: boolean;
  folders: FolderRecord[];
  onClose: () => void;
  onNoteCreated: (note: NoteRecord) => void;
  onJobQueued: (job: IngestionJobRecord) => void;
}

export function ShareModal({
  open,
  folders,
  onClose,
  onNoteCreated,
  onJobQueued,
}: ShareModalProps) {
  const [url, setUrl] = useState("");
  const [rawText, setRawText] = useState("");
  const [folderId, setFolderId] = useState("");
  const [mediaFileName, setMediaFileName] = useState("");
  const [mediaBase64, setMediaBase64] = useState<string | undefined>();
  const [mediaMimeType, setMediaMimeType] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setError("첨부 파일은 15MB 이하로 올려주세요.");
      return;
    }
    setError("");
    setMediaFileName(file.name);
    setMediaMimeType(file.type || "image/png");
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      setMediaBase64(base64);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          url: url.trim(),
          rawText: rawText.trim(),
          folderId: folderId || null,
          mediaBase64,
          mediaMimeType,
        }),
      });
      const data = await res.json();

      if (res.status === 202 && data.status === "needs_input" && data.job) {
        onJobQueued(data.job);
        resetAndClose();
        return;
      }

      if (!res.ok) {
        setError(data.error || "릴스 정리에 실패했습니다.");
        return;
      }

      if (data.note) {
        onNoteCreated(data.note);
        resetAndClose();
      }
    } catch {
      setError("네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  };

  const resetAndClose = () => {
    setUrl("");
    setRawText("");
    setFolderId("");
    setMediaFileName("");
    setMediaBase64(undefined);
    setMediaMimeType(undefined);
    setError("");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/35 p-4 backdrop-blur-[2px] sm:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) resetAndClose();
      }}
    >
      <div className="w-full max-w-lg rounded-3xl border border-stone-200 bg-[#FAF8F4] p-6 shadow-2xl sm:p-7">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-editorial text-xl font-bold text-[#181614]">
              릴스·쇼츠 새 필기 담기
            </h2>
            <p className="mt-1 text-[13px] text-[#524D46]">
              유튜브 쇼츠 URL은 바로 분석되며, 인스타 차단 시 환각 없이 인박스로 안전하게 분기됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="rounded-full p-2 text-stone-400 hover:bg-stone-200/70 hover:text-stone-700"
          >
            <IconX className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#524D46]">
              릴스 / 쇼츠 링크 (선택)
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://youtube.com/shorts/... 또는 https://instagram.com/reel/..."
              className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm text-[#181614] placeholder-stone-400 outline-none focus:border-[#1F4A3F]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#524D46]">
              영상 메모 / 캡션 (선택)
            </label>
            <textarea
              rows={3}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="인스타 릴스 캡션이나 기억해 두고 싶은 핵심 문장을 붙여넣으세요..."
              className="w-full resize-none rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm text-[#181614] placeholder-stone-400 outline-none focus:border-[#1F4A3F]"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#524D46]">
                저장할 폴더
              </label>
              <select
                value={folderId}
                onChange={(e) => setFolderId(e.target.value)}
                className="w-full rounded-2xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-[#181614] outline-none focus:border-[#1F4A3F]"
              >
                <option value="">AI 자동 분류</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#524D46]">
                스크린샷 / 짧은 영상 첨부
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-stone-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#524D46] transition hover:border-[#1F4A3F] hover:text-[#1F4A3F]">
                <IconImagePlus className="h-4 w-4" />
                <span className="truncate">
                  {mediaFileName || "이미지·영상 선택"}
                </span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={resetAndClose}
              className="rounded-full px-4 py-2.5 text-sm font-medium text-stone-500 hover:bg-stone-200/60"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-full bg-[#1F4A3F] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#173A31] disabled:opacity-60"
            >
              <IconSparkles className="h-4 w-4" />
              <span>{loading ? "AI가 필기 정리 중..." : "필기 노트 만들기"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

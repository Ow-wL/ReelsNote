import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CreateFolderInputSchema,
  CreateNoteInputSchema,
  SynthesizeIdeasInputSchema,
} from "@/core/types";

const buildUrl = (host: string, path: string) => `https://${host}${path}`;
const LOCAL_BASE = "http://localhost:3000";

vi.mock("@/core/extractor", () => ({
  extractUrlContent: vi.fn(async (url: string | null, platform: string) => {
    if (platform === "instagram_reels" && url?.includes("blocked")) {
      return { blocked: true, title: undefined, description: undefined };
    }
    if (platform === "youtube_shorts") {
      return {
        blocked: false,
        title: "Next.js 15 App Router 실전 캐싱 정리",
        description: "revalidateTag와 unstable_cache를 활용해 서버 부하를 줄이는 방법",
      };
    }
    return { blocked: false };
  }),
}));

import { GET as getNotes, POST as postNote } from "../notes/route";
import { PATCH as patchNote, DELETE as deleteNote } from "../notes/[id]/route";
import { GET as searchNotes } from "../notes/search/route";
import { GET as getFolders, POST as postFolder } from "../folders/route";
import {
  GET as getShareJobs,
  POST as postShare,
  PATCH as patchShareJob,
} from "../share/route";
import { POST as postSynthesize } from "../ideas/synthesize/route";
import { getRequestSupabase } from "@/lib/supabase";

const originalEnv = { ...process.env };

beforeEach(() => {
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.GEMINI_API_KEY;
});

afterEach(() => {
  process.env = { ...originalEnv };
});

describe("L1. Zod Input Schemas", () => {
  it("rejects empty CreateNoteInput and accepts valid rawText", () => {
    expect(CreateNoteInputSchema.safeParse({ url: "", rawText: "" }).success).toBe(false);
    expect(
      CreateNoteInputSchema.safeParse({
        url: "",
        rawText: "타입스크립트 제네릭과 satisfies 연산자 핵심 정리",
      }).success
    ).toBe(true);
  });

  it("validates CreateFolderInput name and hex color", () => {
    expect(CreateFolderInputSchema.safeParse({ name: "", color: "#1F4A3F" }).success).toBe(
      false
    );
    expect(
      CreateFolderInputSchema.safeParse({ name: "캡스톤", color: "invalid" }).success
    ).toBe(false);
    expect(
      CreateFolderInputSchema.safeParse({ name: "캡스톤", color: "#1F4A3F" }).success
    ).toBe(true);
  });

  it("enforces 2..5 noteIds for SynthesizeIdeasInputSchema", () => {
    expect(SynthesizeIdeasInputSchema.safeParse({ noteIds: ["a"] }).success).toBe(false);
    expect(
      SynthesizeIdeasInputSchema.safeParse({ noteIds: ["a", "b", "c", "d", "e", "f"] })
        .success
    ).toBe(false);
    expect(SynthesizeIdeasInputSchema.safeParse({ noteIds: ["a", "b"] }).success).toBe(
      true
    );
  });
});

describe("L2. API Route Integration & Auth Fallback", () => {
  it("handles getRequestSupabase gracefully with Bearer header when env is unset", async () => {
    const req = new Request(`${LOCAL_BASE}/api/notes`, {
      headers: { Authorization: "Bearer dummy-jwt-token" },
    });
    const ctx = await getRequestSupabase(req);
    expect(ctx.supabase).toBeNull();
    expect(ctx.userId).toBeNull();
  });

  it("lists, creates, patches, and deletes a note through /api/notes and /api/notes/[id]", async () => {
    const listRes = await getNotes(new Request(`${LOCAL_BASE}/api/notes`));
    expect(listRes.status).toBe(200);
    const listData = await listRes.json();
    expect(Array.isArray(listData.notes)).toBe(true);
    expect(listData.storage).toBe("memory");

    const createRes = await postNote(
      new Request(`${LOCAL_BASE}/api/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: buildUrl("youtube.com", "/shorts/abc12345678"),
          rawText: "Next.js 15 서버 액션과 캐시 무효화 패턴 요약",
          folderId: "nextjs",
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const createData = await createRes.json();
    const noteId: string = createData.note.id;
    expect(noteId).toBeTruthy();

    const patchRes = await patchNote(
      new Request(`${LOCAL_BASE}/api/notes/${noteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folderId: "capstone",
          userMemo: "캡스톤 백엔드 캐싱 설계에 참고하기",
        }),
      }),
      { params: Promise.resolve({ id: noteId }) }
    );
    expect(patchRes.status).toBe(200);
    const patchData = await patchRes.json();
    expect(patchData.note.folderId).toBe("capstone");
    expect(patchData.note.userMemo).toBe("캡스톤 백엔드 캐싱 설계에 참고하기");

    const delRes = await deleteNote(
      new Request(`${LOCAL_BASE}/api/notes/${noteId}`, { method: "DELETE" }),
      { params: Promise.resolve({ id: noteId }) }
    );
    expect(delRes.status).toBe(200);
    const delData = await delRes.json();
    expect(delData.deleted).toBe(true);
  });

  it("searches notes via /api/notes/search and handles empty queries", async () => {
    const emptyRes = await searchNotes(
      new Request(`${LOCAL_BASE}/api/notes/search?q=`)
    );
    const emptyData = await emptyRes.json();
    expect(emptyData.mode).toBe("empty");
    expect(emptyData.notes).toEqual([]);

    const res = await searchNotes(
      new Request(`${LOCAL_BASE}/api/notes/search?q=Next`)
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(Array.isArray(data.notes)).toBe(true);
  });

  it("lists default folders and creates a new custom folder via /api/folders", async () => {
    const getRes = await getFolders(new Request(`${LOCAL_BASE}/api/folders`));
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.folders.length).toBeGreaterThanOrEqual(4);

    const badRes = await postFolder(
      new Request(`${LOCAL_BASE}/api/folders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "", color: "#1F4A3F" }),
      })
    );
    expect(badRes.status).toBe(400);

    const createRes = await postFolder(
      new Request(`${LOCAL_BASE}/api/folders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "알고리즘", color: "#356684" }),
      })
    );
    expect(createRes.status).toBe(201);
    const createData = await createRes.json();
    expect(createData.folder.name).toBe("알고리즘");
  });

  it("weaves 2 notes into a synthesized PRD via /api/ideas/synthesize", async () => {
    const res = await postSynthesize(
      new Request(`${LOCAL_BASE}/api/ideas/synthesize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          noteIds: ["n1", "n2"],
          notes: [
            {
              id: "n1",
              title: "PWA Share Target 구현",
              category: "dev_tip",
              summary: "안드로이드 공유 시트에서 웹앱으로 바로 URL을 받는 방법",
              appIdeaHook: "1탭 공유 수집 앱",
              tags: ["pwa", "mobile"],
            },
            {
              id: "n2",
              title: "pgvector 시맨틱 검색",
              category: "app_idea",
              summary: "768차원 임베딩으로 자연어 지식 검색 구축",
              appIdeaHook: "개인 AI 지식 서재",
              tags: ["pgvector", "ai"],
            },
          ],
        }),
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.synthesis.title).toBeTruthy();
    expect(data.synthesis.prdMarkdown).toContain("##");
    expect(data.synthesis.sourceNoteIds).toEqual(["n1", "n2"]);
  });
});

describe("L4. Zero-Hallucination Guard & Inbox Resolution (/api/share)", () => {
  it("routes blocked Instagram Reels with empty text to 202 needs_input without fabricating a note", async () => {
    const shareRes = await postShare(
      new Request(`${LOCAL_BASE}/api/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: buildUrl("www.instagram.com", "/reel/blocked12345/"),
          rawText: "",
        }),
      })
    );

    expect(shareRes.status).toBe(202);
    const shareData = await shareRes.json();
    expect(shareData.status).toBe("needs_input");
    expect(shareData.job.id).toBeTruthy();
    expect(shareData.note).toBeUndefined();

    const inboxRes = await getShareJobs(new Request(`${LOCAL_BASE}/api/share`));
    const inboxData = await inboxRes.json();
    expect(inboxData.jobs.some((j: { id: string }) => j.id === shareData.job.id)).toBe(
      true
    );

    const resolveRes = await patchShareJob(
      new Request(`${LOCAL_BASE}/api/share`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: shareData.job.id,
          rawText: "클린 크림 UI 디자인에서 여백과 타이포그래피 위계를 잡는 3가지 법칙",
        }),
      })
    );
    expect(resolveRes.status).toBe(200);
    const resolveData = await resolveRes.json();
    expect(resolveData.status).toBe("ready");
    expect(resolveData.note.title).toBeTruthy();

    const afterInboxRes = await getShareJobs(new Request(`${LOCAL_BASE}/api/share`));
    const afterInboxData = await afterInboxRes.json();
    expect(
      afterInboxData.jobs.some((j: { id: string }) => j.id === shareData.job.id)
    ).toBe(false);
  });

  it("processes valid YouTube Shorts URL directly into a ready note", async () => {
    const res = await postShare(
      new Request(`${LOCAL_BASE}/api/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: buildUrl("youtube.com", "/shorts/xyz98765432"),
          rawText: "",
        }),
      })
    );
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.status).toBe("ready");
    expect(data.note.sourcePlatform).toBe("youtube_shorts");
  });
});

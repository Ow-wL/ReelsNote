import type { SourcePlatform } from "./types";

export interface ParsedSourceUrl {
  normalizedUrl: string | null;
  platform: SourcePlatform;
  mediaId: string | null;
}

export function parseSourceUrl(rawUrl?: string | null): ParsedSourceUrl {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return { normalizedUrl: null, platform: "other", mediaId: null };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { normalizedUrl: null, platform: "other", mediaId: null };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

  if (host === "instagram.com" || host === "m.instagram.com") {
    const match = parsed.pathname.match(/^\/(?:reel|reels|p)\/([A-Za-z0-9_-]+)/);
    if (match) {
      const mediaId = match[1];
      return {
        normalizedUrl: `https://www.instagram.com/reel/${mediaId}/`,
        platform: "instagram_reels",
        mediaId,
      };
    }
  }

  if (host === "youtube.com" || host === "m.youtube.com") {
    const shortsMatch = parsed.pathname.match(/^\/shorts\/([A-Za-z0-9_-]{6,})/);
    if (shortsMatch) {
      const mediaId = shortsMatch[1];
      return {
        normalizedUrl: `https://www.youtube.com/shorts/${mediaId}`,
        platform: "youtube_shorts",
        mediaId,
      };
    }
  }

  if (host === "youtu.be") {
    const id = parsed.pathname.replace(/^\//, "").split("/")[0];
    if (id && id.length >= 6) {
      return {
        normalizedUrl: `https://www.youtube.com/shorts/${id}`,
        platform: "youtube_shorts",
        mediaId: id,
      };
    }
  }

  return {
    normalizedUrl: parsed.toString(),
    platform: "other",
    mediaId: null,
  };
}

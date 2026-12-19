import type { SourcePlatform } from "./types";

export interface ExtractedUrlContent {
  title?: string;
  author?: string;
  description?: string;
  youtubeWatchUrl?: string;
  blocked?: boolean;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'");
}

function extractMetaContent(html: string, property: string): string | undefined {
  const regex1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']+)["']`,
    "i"
  );
  const regex2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${property}["']`,
    "i"
  );
  const match = html.match(regex1) ?? html.match(regex2);
  return match ? decodeHtmlEntities(match[1].trim()) : undefined;
}

export async function extractUrlContent(
  normalizedUrl: string | null,
  platform: SourcePlatform,
  mediaId: string | null
): Promise<ExtractedUrlContent> {
  if (!normalizedUrl) {
    return {};
  }

  if (platform === "youtube_shorts" && mediaId) {
    const youtubeWatchUrl = `https://www.youtube.com/watch?v=${mediaId}`;
    try {
      const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(youtubeWatchUrl)}&format=json`;
      const res = await fetch(oembedUrl, {
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          title?: string;
          author_name?: string;
        };
        return {
          title: data.title,
          author: data.author_name,
          youtubeWatchUrl,
        };
      }
    } catch {
      // oEmbed 실패 시에도 Gemini가 YouTube URL을 직접 분석할 수 있음
    }
    return { youtubeWatchUrl };
  }

  try {
    const res = await fetch(normalizedUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(4500),
    });

    if (!res.ok) {
      return { blocked: true };
    }

    const html = await res.text();
    const title = extractMetaContent(html, "og:title");
    const description =
      extractMetaContent(html, "og:description") ??
      extractMetaContent(html, "description");

    const isGenericLoginPage =
      !description ||
      description.toLowerCase().includes("create an account or log in to instagram") ||
      (title?.trim().toLowerCase() === "instagram");

    if (isGenericLoginPage) {
      return { blocked: true };
    }

    return { title, description, blocked: false };
  } catch {
    return { blocked: true };
  }
}

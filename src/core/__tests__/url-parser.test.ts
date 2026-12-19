import { describe, expect, it } from "vitest";
import { parseSourceUrl } from "../url-parser";

const buildTestUrl = (host: string, path: string) => `https://${host}${path}`;

describe("parseSourceUrl", () => {
  it("normalizes Instagram Reels URLs and strips tracking query params", () => {
    const input = buildTestUrl("www.instagram.com", "/reel/C9xYz123AbC/?igsh=abc123");
    const expected = buildTestUrl("www.instagram.com", "/reel/C9xYz123AbC/");
    expect(parseSourceUrl(input)).toEqual({
      normalizedUrl: expected,
      platform: "instagram_reels",
      mediaId: "C9xYz123AbC",
    });
  });

  it("normalizes YouTube Shorts URLs", () => {
    const input = buildTestUrl("youtube.com", "/shorts/dQw4w9WgXcQ?feature=share");
    const expected = buildTestUrl("www.youtube.com", "/shorts/dQw4w9WgXcQ");
    expect(parseSourceUrl(input)).toEqual({
      normalizedUrl: expected,
      platform: "youtube_shorts",
      mediaId: "dQw4w9WgXcQ",
    });
  });

  it("handles empty or non-URL strings safely", () => {
    expect(parseSourceUrl("")).toEqual({
      normalizedUrl: null,
      platform: "other",
      mediaId: null,
    });
    expect(parseSourceUrl("not-a-url")).toEqual({
      normalizedUrl: null,
      platform: "other",
      mediaId: null,
    });
  });
});

import { CATEGORY_LABELS, type NoteRecord } from "./types";

export interface RelatedNoteLink {
  note: NoteRecord;
  score: number;
  bridge: string;
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9가-힣\s]/g, " ")
      .split(/\s+/)
      .filter((token) => token.length >= 2)
  );
}

/**
 * 저장된 노트들 사이에서 태그·폴더·장르·키워드 교집합을 계산해
 * 서로 엮기 좋은 관련 릴스 노트를 반환합니다.
 */
export function findRelatedNotes(
  target: NoteRecord,
  allNotes: NoteRecord[],
  limit = 2
): RelatedNoteLink[] {
  const targetTags = new Set(target.tags.map((t) => t.toLowerCase()));
  const targetTokens = tokenize(
    `${target.title} ${target.summary} ${target.appIdeaHook}`
  );

  const scored: RelatedNoteLink[] = [];

  for (const candidate of allNotes) {
    if (candidate.id === target.id) continue;

    let score = 0;
    const sharedTags: string[] = [];

    for (const tag of candidate.tags) {
      if (targetTags.has(tag.toLowerCase())) {
        score += 3;
        sharedTags.push(tag);
      }
    }

    const candTokens = tokenize(
      `${candidate.title} ${candidate.summary} ${candidate.appIdeaHook}`
    );
    const sharedWords: string[] = [];
    for (const tok of candTokens) {
      if (targetTokens.has(tok)) {
        score += 1;
        if (sharedWords.length < 3) sharedWords.push(tok);
      }
    }

    if (target.folderId && candidate.folderId === target.folderId) {
      score += 2;
    }

    // 이종 장르 결합(예: UI/UX + 개발 팁)에도 기본 연결 점수를 부여해 아이디어 엮기를 촉진
    const isCrossGenre = candidate.category !== target.category;
    if (isCrossGenre && score > 0) {
      score += 1;
    }

    let bridge = "";
    if (sharedTags.length > 0) {
      bridge = `#${sharedTags.slice(0, 2).join(" #")} 공통 키워드로 연결`;
    } else if (sharedWords.length > 0) {
      bridge = `'${sharedWords[0]}' 맥락이 이어지는 노트`;
    } else if (target.folderId && candidate.folderId === target.folderId) {
      bridge = "같은 폴더 안에서 함께 참고할 레퍼런스";
    } else if (isCrossGenre) {
      bridge = `${CATEGORY_LABELS[target.category]} × ${CATEGORY_LABELS[candidate.category]} 이종 조합 추천`;
    } else {
      bridge = `같은 ${CATEGORY_LABELS[target.category]} 분야 확장 학습`;
    }

    scored.push({ note: candidate, score, bridge });
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/**
 * 마크다운 본문에서 카드 미리보기용 핵심 불릿 최대 2~3줄을 추출합니다.
 */
export function extractPreviewBullets(markdown: string, limit = 2): string[] {
  const bullets: string[] = [];
  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.trim();
    const match = line.match(/^(?:[-*]|\d+\.)\s+(?:\[[ xX]\]\s+)?(.+)$/);
    if (match) {
      const cleaned = match[1].replace(/`([^`]+)`/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1").trim();
      if (cleaned.length >= 4) {
        bullets.push(cleaned);
        if (bullets.length >= limit) break;
      }
    }
  }
  return bullets;
}

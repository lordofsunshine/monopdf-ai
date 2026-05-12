import type { GenerateRequest } from "@/lib/document-schema";

const words: Record<string, number> = {
  one: 1,
  single: 1,
  одну: 1,
  одной: 1,
  один: 1,
  две: 2,
  двух: 2,
  три: 3,
  трех: 3,
  трёх: 3,
  four: 4,
  четыре: 4,
  five: 5,
  пять: 5,
};

export function requestedPageLimit(request: Pick<GenerateRequest, "prompt">) {
  const text = request.prompt.toLowerCase();
  const pageWord = String.raw`(?:страниц(?:а|у|ы|е)?|стр\.?|page|pages)`;
  const numberMatch = text.match(
    new RegExp(
      String.raw`(?:на|в|до|maximum|max|under|within|fit(?:s)?(?:\s+on)?|не\s+больше)\s+(\d{1,2})\s*${pageWord}\b`,
      "u",
    ),
  );

  if (numberMatch) {
    return Math.min(16, Math.max(1, Number(numberMatch[1])));
  }

  for (const [word, value] of Object.entries(words)) {
    const expression = new RegExp(
      String.raw`(?:на|в|до|maximum|max|under|within|fit(?:s)?(?:\s+on)?|не\s+больше)\s+${word}\s*${pageWord}\b`,
      "u",
    );

    if (expression.test(text)) {
      return value;
    }
  }

  if (
    /\b(one[-\s]?page|single[-\s]?page)\b/u.test(text) ||
    /\b(одностраничн\w*|1[-\s]?страничн\w*)\b/u.test(text)
  ) {
    return 1;
  }

  return null;
}

import { z as _z } from "zod";

const FENCED_JSON_REGEX = /```(?:json)?\s*([\s\S]*?)\s*```/gi;

const findBalancedJsonSegment = (
  text: string,
  startIndex: number,
): string | null => {
  const opener = text[startIndex];
  const closer = opener === "{" ? "}" : opener === "[" ? "]" : null;
  if (!closer) {
    return null;
  }

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = startIndex; i < text.length; i += 1) {
    const ch = text[i];

    if (inString) {
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === "\\") {
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }

    if (ch === opener) {
      depth += 1;
      continue;
    }

    if (ch === closer) {
      depth -= 1;
      if (depth === 0) {
        return text.slice(startIndex, i + 1);
      }
    }
  }

  return null;
};

const collectJsonCandidates = (text: string): string[] => {
  const candidates: string[] = [];
  const trimmed = text.trim();

  if (trimmed) {
    candidates.push(trimmed);
  }

  for (const match of text.matchAll(FENCED_JSON_REGEX)) {
    const fenced = match[1]?.trim();
    if (fenced) {
      candidates.push(fenced);
    }
  }

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch !== "{" && ch !== "[") {
      continue;
    }
    const segment = findBalancedJsonSegment(text, i);
    if (segment) {
      candidates.push(segment);
    }
  }

  return [...new Set(candidates)];
};

export const extractJsonValue = (text: string, sourceLabel: string): unknown => {
  if (!text.trim()) {
    throw new Error(
      `${sourceLabel}: empty response while expecting structured JSON output.`,
    );
  }

  const candidates = collectJsonCandidates(text);
  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate);
    } catch {
      // Continue trying the next candidate.
    }
  }

  throw new Error(
    `${sourceLabel}: could not extract valid JSON from model response for structured output.`,
  );
};

export const parseStructuredFromText = <T>(
  text: string,
  schema: _z.ZodType<T>,
  sourceLabel: string,
): T => {
  const jsonValue = extractJsonValue(text, sourceLabel);
  return schema.parse(jsonValue);
};

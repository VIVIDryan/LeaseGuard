export type TextChunk = {
  chunkId: string;
  text: string;
};

const HEADING_REGEX = /(^\s*(第[一二三四五六七八九十0-9]+条|\d+[.)、]|[一二三四五六七八九十]+[、.]|[A-Z][A-Z\s]{2,})[^\n]*$)/gim;

function splitByHeadings(text: string): string[] {
  const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const sections: string[] = [];
  let current: string[] = [];

  for (const line of lines) {
    const isHeading = HEADING_REGEX.test(line);
    HEADING_REGEX.lastIndex = 0;

    if (isHeading && current.length > 0) {
      sections.push(current.join("\n"));
      current = [line];
    } else {
      current.push(line);
    }
  }

  if (current.length > 0) {
    sections.push(current.join("\n"));
  }

  return sections;
}

function hardWrap(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const parts: string[] = [];
  let start = 0;
  while (start < text.length) {
    const end = Math.min(start + maxChars, text.length);
    parts.push(text.slice(start, end));
    start = end;
  }
  return parts;
}

export function chunkLeaseText(input: string, maxChars = 1800, overlap = 120): TextChunk[] {
  const normalized = input.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const sections = splitByHeadings(normalized);
  const merged: string[] = [];
  let buffer = "";

  for (const section of sections) {
    if ((buffer + "\n" + section).trim().length <= maxChars) {
      buffer = buffer ? `${buffer}\n${section}` : section;
      continue;
    }

    if (buffer) merged.push(buffer);
    if (section.length > maxChars) {
      merged.push(...hardWrap(section, maxChars));
      buffer = "";
    } else {
      buffer = section;
    }
  }

  if (buffer) merged.push(buffer);

  const chunks: TextChunk[] = [];
  merged.forEach((block, index) => {
    if (index === 0) {
      chunks.push({ chunkId: `chunk_${index + 1}`, text: block });
      return;
    }

    const prev = merged[index - 1];
    const prefix = prev.slice(-Math.min(overlap, prev.length));
    chunks.push({ chunkId: `chunk_${index + 1}`, text: `${prefix}\n${block}` });
  });

  return chunks;
}

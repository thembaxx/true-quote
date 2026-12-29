import { z } from "zod";
export const alias = z.string().regex(/^id-[a-f0-9]{16}$/);

// JSON.parse discards duplicate members and rounds numbers. Check the lexical
// tokens first. JSON.parse still owns all grammar and escape validation.
export function readEvidenceJson(text: string): unknown {
  if (Buffer.byteLength(text) > 262144) throw Error("size");
  const stack: Set<string>[] = [];
  const token =
    /"(?:[^"\\]|\\.)*"\s*:?|[{}[\]]|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[\s,:]+/gy;
  let pos = 0;
  while (pos < text.length) {
    const match = token.exec(text);
    if (!match) throw Error("token");
    pos = token.lastIndex;
    const part = match[0];
    if (part === "{" || part === "[") {
      if (stack.length >= 20) throw Error("depth");
      stack.push(new Set());
    } else if (part === "}" || part === "]") stack.pop();
    else if (part.startsWith('"') && part.endsWith(":")) {
      const name = JSON.parse(part.slice(0, -1));
      const keys = stack.at(-1);
      if (!keys || keys.has(name)) throw Error("duplicate");
      keys.add(name);
    } else if (/^[0-9-]/.test(part) && !/^\d{1,12}(?:\.\d{1,2})?$/.test(part))
      throw Error("precision");
  }
  return JSON.parse(text);
}

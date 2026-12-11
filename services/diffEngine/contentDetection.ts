import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { parse as parseToml } from 'smol-toml';
import { parseDocument } from 'yaml';

export type DetectedContentType =
  | 'text'
  | 'json'
  | 'yaml'
  | 'xml'
  | 'csv'
  | 'toml'
  | 'javascript'
  | 'typescript'
  | 'python'
  | 'java'
  | 'csharp'
  | 'go'
  | 'rust'
  | 'php'
  | 'cpp'
  | 'sql'
  | 'image'
  | 'binary'
  | 'unknown';

export interface ContentDetection {
  type: DetectedContentType;
  confidence: number;
  source: 'extension' | 'mime' | 'content' | 'fallback';
  valid: boolean;
  error?: string;
}

const EXTENSION_TYPES: Record<string, DetectedContentType> = {
  json: 'json',
  jsonc: 'json',
  yaml: 'yaml',
  yml: 'yaml',
  xml: 'xml',
  csv: 'csv',
  tsv: 'csv',
  toml: 'toml',
  js: 'javascript',
  jsx: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  py: 'python',
  java: 'java',
  cs: 'csharp',
  go: 'go',
  rs: 'rust',
  php: 'php',
  c: 'cpp',
  cc: 'cpp',
  cpp: 'cpp',
  h: 'cpp',
  hpp: 'cpp',
  sql: 'sql',
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  webp: 'image',
  gif: 'image',
  svg: 'image',
};

const IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
]);

const xmlParser = new XMLParser({ ignoreAttributes: false, trimValues: true });

function extensionOf(name?: string): string {
  return name?.split('.').pop()?.toLowerCase() ?? '';
}

function validate(type: DetectedContentType, content: string): string | undefined {
  try {
    if (type === 'json') JSON.parse(content);
    if (type === 'yaml') {
      const document = parseDocument(content);
      if (document.errors.length) return document.errors[0].message;
    }
    if (type === 'xml') {
      const result = XMLValidator.validate(content);
      if (result !== true) return result.err.msg;
      xmlParser.parse(content);
    }
    if (type === 'toml') parseToml(content);
    return undefined;
  } catch (error) {
    return error instanceof Error ? error.message : 'Content could not be parsed';
  }
}

function looksLikeCode(content: string): 'javascript' | 'typescript' | undefined {
  if (/\binterface\s+[A-Za-z_$][\w$]*|\btype\s+[A-Za-z_$][\w$]*\s*=|\benum\s+[A-Za-z_$][\w$]*/.test(content)) {
    return 'typescript';
  }
  if (/\b(import|export)\s+[\w{*]|\bfunction\s+[A-Za-z_$][\w$]*\s*\(|\bclass\s+[A-Za-z_$]/.test(content)
    || /(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=/.test(content)) {
    return 'javascript';
  }
  return undefined;
}

function looksLikeOtherLanguage(content: string): DetectedContentType | undefined {
  if (/^\s*<\?php\b|\bfunction\s+\w+\s*\([^)]*\)\s*\{/.test(content) && /<\?php/.test(content)) return 'php';
  if (/^\s*package\s+[\w.]+\s*;|\bpublic\s+static\s+void\s+main\s*\(/.test(content)) return 'java';
  if (/^\s*package\s+\w+\s*$|\bfunc\s+\w+\s*\(/m.test(content)) return 'go';
  if (/^\s*use\s+[\w:]+;|\bfn\s+\w+\s*\(/m.test(content)) return 'rust';
  if (/^\s*(?:using\s+System|namespace\s+[\w.]+)|\bpublic\s+class\s+\w+/.test(content)) return 'csharp';
  if (/^\s*#include\s*[<"]|\bint\s+main\s*\(/.test(content)) return 'cpp';
  if (/^\s*(?:SELECT|WITH|CREATE|ALTER|INSERT|UPDATE|DELETE)\b/im.test(content)) return 'sql';
  if (/^\s*(?:def\s+\w+\s*\(|from\s+\w+\s+import\s+|import\s+\w+)|__name__\s*==\s*['"]__main__['"]/.test(content)) return 'python';
  return undefined;
}

export function detectContentType(
  content: string,
  name?: string,
  mimeType?: string,
): ContentDetection {
  const extension = extensionOf(name);
  const extensionType = EXTENSION_TYPES[extension];
  if (mimeType && IMAGE_MIME_TYPES.has(mimeType.toLowerCase())) {
    return { type: 'image', confidence: 0.99, source: 'mime', valid: true };
  }
  if (extensionType === 'image') {
    return { type: 'image', confidence: 0.98, source: 'extension', valid: true };
  }

  const trimmed = content.trim();
  if (!trimmed) {
    if (extensionType) {
      const error = validate(extensionType, content);
      return {
        type: extensionType,
        confidence: 0.58,
        source: 'extension',
        valid: !error,
        ...(error ? { error } : {}),
      };
    }
    return { type: 'text', confidence: 0.5, source: 'fallback', valid: true };
  }

  const controlCharacters = trimmed.match(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g)?.length ?? 0;
  if (controlCharacters / trimmed.length > 0.1) {
    return { type: 'binary', confidence: 0.99, source: 'content', valid: true };
  }

  if (/^(?:\{|\[)/.test(trimmed)) {
    const error = validate('json', content);
    if (!error) return { type: 'json', confidence: 0.96, source: 'content', valid: true };
  }

  if (/^<\?xml\b|^<[A-Za-z_:][\w:.-]*(?:\s|>|\/)/.test(trimmed)) {
    const error = validate('xml', content);
    if (!error) return { type: 'xml', confidence: 0.94, source: 'content', valid: true };
  }

  const nonJavaScriptExtensionType = extensionType && [
    'python', 'java', 'csharp', 'go', 'rust', 'php', 'cpp', 'sql',
  ].includes(extensionType) ? extensionType : undefined;
  if (nonJavaScriptExtensionType) {
    return { type: nonJavaScriptExtensionType, confidence: 0.99, source: 'extension', valid: true };
  }

  if (/^\[[\w.-]+\]\s*$/m.test(content) || /^\s*[\w.-]+\s*=\s*.+$/m.test(content)) {
    const error = validate('toml', content);
    if (!error) return { type: 'toml', confidence: 0.9, source: 'content', valid: true };
  }

  if (/^[\w.-]+\s*:\s*.+$/m.test(content)) {
    const error = validate('yaml', content);
    if (!error) return { type: 'yaml', confidence: 0.78, source: 'content', valid: true };
  }

  const lines = trimmed.split(/\r?\n/).slice(0, 20);
  if (lines.length > 1) {
    const delimiter = lines[0].includes('\t') ? '\t' : ',';
    const columnCounts = lines.map(line => line.split(delimiter).length);
    if (columnCounts[0] > 1 && columnCounts.every(count => count === columnCounts[0])) {
      return { type: 'csv', confidence: 0.72, source: 'content', valid: true };
    }
  }

  const otherLanguage = looksLikeOtherLanguage(content);
  if (otherLanguage) return { type: otherLanguage, confidence: 0.65, source: 'content', valid: true };

  const codeType = looksLikeCode(content);
  if (codeType) {
    const detectedType = extensionType === 'javascript' || extensionType === 'typescript'
      ? extensionType
      : codeType;
    return {
      type: detectedType,
      confidence: extensionType === detectedType ? 0.99 : 0.68,
      source: extensionType === detectedType ? 'extension' : 'content',
      valid: true,
    };
  }

  const mimeTypeHint: Partial<Record<string, DetectedContentType>> = {
    'application/json': 'json',
    'application/yaml': 'yaml',
    'text/yaml': 'yaml',
    'application/xml': 'xml',
    'text/xml': 'xml',
    'text/csv': 'csv',
    'application/toml': 'toml',
    'text/javascript': 'javascript',
    'application/javascript': 'javascript',
  };
  const hintedType = extensionType ?? (mimeType ? mimeTypeHint[mimeType.toLowerCase()] : undefined);
  if (hintedType) {
    const error = validate(hintedType, content);
    return {
      type: hintedType,
      confidence: error ? 0.58 : extensionType ? 0.99 : 0.88,
      source: extensionType ? 'extension' : 'mime',
      valid: !error,
      ...(error ? { error } : {}),
    };
  }
  return { type: 'text', confidence: 0.7, source: 'fallback', valid: true };
}

export function detectContentPair(
  left: string,
  right: string,
  options: { leftName?: string; rightName?: string; leftMime?: string; rightMime?: string } = {},
): [ContentDetection, ContentDetection] {
  return [
    detectContentType(left, options.leftName, options.leftMime),
    detectContentType(right, options.rightName, options.rightMime),
  ];
}

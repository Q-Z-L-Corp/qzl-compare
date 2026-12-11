export type DetectedFileKind = 'text' | 'json' | 'image' | 'binary' | 'unknown';

const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'js', 'jsx', 'ts', 'tsx', 'css', 'scss', 'html',
  'htm', 'xml', 'yaml', 'yml', 'json', 'csv', 'toml', 'ini', 'conf', 'log',
  'py', 'rb', 'go', 'rs', 'java', 'c', 'cc', 'cpp', 'h', 'hpp', 'cs',
  'php', 'sh', 'bash', 'zsh', 'sql', 'graphql', 'vue', 'svelte',
]);

export function detectFileKind(file: Pick<File, 'name' | 'type' | 'size'>): DetectedFileKind {
  if (file.type.startsWith('image/')) return 'image';
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(extension)) return 'image';
  if (file.size === 0) return 'text';
  if (file.type.startsWith('text/') || file.type === 'application/json') {
    return file.name.toLowerCase().endsWith('.json') ? 'json' : 'text';
  }
  if (file.type.includes('zip') || file.type.startsWith('audio/') || file.type.startsWith('video/')) {
    return 'binary';
  }
  if (TEXT_EXTENSIONS.has(extension)) return extension === 'json' ? 'json' : 'text';
  return 'unknown';
}

export async function detectBinaryContent(file: File): Promise<boolean> {
  const sampleSize = Math.min(file.size, 8000);
  if (sampleSize === 0) return false;
  const bytes = new Uint8Array(await file.slice(0, sampleSize).arrayBuffer());
  if ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff)) return false;
  let nonPrintable = 0;
  for (const byte of bytes) {
    if (byte === 0) return true;
    if (byte < 9 || (byte > 13 && byte < 32) || byte === 127) nonPrintable++;
  }
  return nonPrintable / bytes.length > 0.1;
}

export async function detectFileSignature(file: File): Promise<'image' | 'binary' | undefined> {
  const bytes = new Uint8Array(await file.slice(0, Math.min(file.size, 512)).arrayBuffer());
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
  ) return 'image';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image';
  if (String.fromCharCode(...bytes.slice(0, 6)).startsWith('GIF8')) return 'image';
  if (String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'image';
  if (String.fromCharCode(...bytes.slice(0, 4)) === '%PDF' || (bytes[0] === 0x50 && bytes[1] === 0x4b)) return 'binary';

  const prefix = new TextDecoder().decode(bytes).replace(/^\uFEFF/, '').trimStart();
  if (/^(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg(?:\s|>)/i.test(prefix)) return 'image';
  return undefined;
}

export async function decodeTextFile(file: Pick<Blob, 'arrayBuffer'>): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let encoding = 'utf-8';
  let offset = 0;
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    encoding = 'utf-16le';
    offset = 2;
  } else if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    encoding = 'utf-16be';
    offset = 2;
  } else if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    offset = 3;
  }
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(bytes.subarray(offset));
  } catch {
    throw new Error(`Invalid or unsupported ${encoding.toUpperCase()} text encoding`);
  }
}

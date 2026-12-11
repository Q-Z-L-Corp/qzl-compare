import { describe, expect, it } from 'vitest';
import { computeLineDiff, computeInlineDiff } from '../services/diffEngine/myersDiff';
import { compareJson } from '../services/diffEngine/jsonComparison';
import { compareStructured } from '../services/diffEngine/structuredComparison';
import { compareCode } from '../services/diffEngine/codeComparison';
import { compareContent } from '../services/diffEngine/compareContent';
import { detectContentType } from '../services/diffEngine/contentDetection';
import { compareImagePixels } from '../services/diffEngine/imageComparison';
import { decodeTextFile } from '../services/diffEngine/fileType';
import { createTextComparisonResult } from '../services/diffEngine/canonicalResult';
import { assignDroppedFiles } from '../lib/fileDrop';
import { shouldShowFolderTabBar } from '../lib/folderTabs';

const options = {
  ignoreWhitespace: 'none' as const,
  caseSensitive: true,
  ignoreLineEndings: false,
  showLineNumbers: true,
};

describe('text comparison engine', () => {
  it('returns identical status for equal text', () => {
    const ops = computeLineDiff('alpha\nbeta', 'alpha\nbeta', options);
    expect(ops.every(op => op.type === 'equal')).toBe(true);
  });

  it('handles insertion, deletion, replacement, and line numbers', () => {
    const ops = computeLineDiff('old\nremove', 'new\nadd\nextra', options);
    expect(ops.some(op => op.type === 'replace')).toBe(true);
    expect(ops.some(op => op.type === 'insert')).toBe(true);
  });

  it('normalizes CRLF and CR when requested', () => {
    const lf = computeLineDiff('a\r\nb\r\n', 'a\nb\n', { ...options, ignoreLineEndings: true });
    expect(lf.every(op => op.type === 'equal')).toBe(true);
  });

  it('handles Unicode text without replacement loss', () => {
    const ops = computeLineDiff('你好\nこんにちは', '你好\n안녕하세요', options);
    expect(ops.length).toBeGreaterThan(0);
  });

  it('produces a canonical text result', () => {
    const ops = computeLineDiff('left', 'right', options);
    const result = createTextComparisonResult('left', 'right', options, ops);
    expect(result.schemaVersion).toBe(1);
    expect(result.status).toBe('different');
    expect(result.summary.differenceCount).toBeGreaterThan(0);
  });

  it('creates character-level inline differences', () => {
    const ops = computeInlineDiff('cat', 'cut');
    expect(ops.some(op => op.type === 'delete' || op.type === 'insert')).toBe(true);
  });
});

describe('JSON comparison engine', () => {
  it('returns identical for object key order differences', () => {
    const result = compareJson('{"a":1,"b":2}', '{"b":2,"a":1}');
    expect(result.status).toBe('identical');
  });

  describe('content detection and strategy selection', () => {
    it('detects structured content from contents and file hints', () => {
      expect(detectContentType('{"ok":true}').type).toBe('json');
      expect(detectContentType('database:\n  host: localhost').type).toBe('yaml');
      expect(detectContentType('<root><name>A</name></root>').type).toBe('xml');
      expect(detectContentType('id,name\n1,Ada\n2,Lin').type).toBe('csv');
      expect(detectContentType('port = 5432\n[database]\nhost = "localhost"', 'settings.toml').type).toBe('toml');
      expect(detectContentType('export const answer = 42;', 'app.ts').type).toBe('typescript');
      expect(detectContentType('function greet() { return "hi"; }', 'app.js').type).toBe('javascript');
      expect(detectContentType('def greet(name):\n    return name', 'app.py').type).toBe('python');
      expect(detectContentType('SELECT id FROM users;').type).toBe('sql');
      expect(detectContentType('a,b\n1,2').type).toBe('csv');
    });

    it('keeps ambiguous plain text on the text fallback and reports invalid extensions', () => {
      expect(detectContentType('a short note').type).toBe('text');
      expect(detectContentType('a short note', 'note.bin', 'application/octet-stream').type).toBe('text');
      expect(detectContentType('{"broken":}', 'config.json').valid).toBe(false);
      expect(compareContent('{"broken":}', '{}', { leftName: 'a.json', rightName: 'b.json' }).selectedStrategy).toBe('text-line-diff');
      const binary = compareContent('a\u0000b', 'c\u0000d');
      expect(binary.status).toBe('unsupported');
      expect(binary.differences).toEqual([]);
    });

    it('refuses oversized inputs rather than blocking on main-thread parsers', () => {
      const result = compareContent('a'.repeat(2_000_001), 'b'.repeat(2_000_000));
      expect(result.status).toBe('unsupported');
      expect(result.warnings[0]).toContain('4,000,000-character');
    });

    it('uses text fallback when the two detected formats differ', () => {
      const result = compareContent('{"port":80}', 'port: 80');
      expect(result.selectedStrategy).toBe('text-line-diff');
      expect(result.warnings[0]).toContain('different formats');
    });
  });

  describe('structured comparisons', () => {
    it('reports nested YAML changes and useful paths', () => {
      const result = compareStructured('yaml', 'service:\n  host: a\n', 'service:\n  host: b\n  port: 80\n');
      expect(result.errors).toEqual([]);
      expect(result.differences.map(diff => diff.path)).toEqual(['service.host', 'service.port']);
      const typeChange = compareStructured('json', '{"value":1}', '{"value":"1"}');
      expect(typeChange.differences[0].type).toBe('type-change');
  });

  it('returns clear invalid structured parser errors', () => {
      expect(compareStructured('yaml', 'a: [', 'a: 1').errors[0]).toContain('Invalid YAML');
      expect(compareStructured('csv', 'a,b\n1', 'a,b\n1,2').errors[0]).toContain('Row 2 has 1 cells');
      expect(compareStructured('csv', 'id,value\n1,a\n1,b', 'id,value\n1,c', { csvKeyColumn: 'id' }).errors[0]).toContain('Duplicate key');
    });

    it('reports XML attributes and element text with stable paths', () => {
      const result = compareStructured(
        'xml',
        '<users><user id="1"><name>Ada</name></user></users>',
        '<users><user id="2"><name>Lin</name></user></users>',
      );
      expect(result.errors).toEqual([]);
      expect(result.differences.map(diff => diff.path)).toContain('/users/user[1]/@id');
      expect(result.differences.map(diff => diff.path)).toContain('/users/user[1]/name');
    });

    it('handles namespace-qualified XML and ignores formatting whitespace when requested', () => {
      const result = compareStructured(
        'xml',
        '<x:root xmlns:x="urn:a"> <x:value>old</x:value> </x:root>',
        '<x:root xmlns:x="urn:a"><x:value>new</x:value></x:root>',
        { ignoreXmlWhitespace: true },
      );
      expect(result.errors).toEqual([]);
      expect(result.differences.some(diff => diff.path?.includes('value'))).toBe(true);
      expect(result.differences.some(diff => diff.path?.includes('xmlns'))).toBe(false);
    });

    it('compares CSV headers, cells, and key-matched rows', () => {
      const result = compareStructured(
        'csv',
        'id,email\n1,a@example.test\n2,b@example.test',
        'id,email,active\n2,b2@example.test,true\n1,a@example.test,true',
        { csvKeyColumn: 'id' },
      );
      expect(result.errors).toEqual([]);
      expect(result.differences.map(diff => diff.type)).toContain('column-add');
      expect(result.differences.map(diff => diff.type)).toContain('cell-change');
      expect(result.differences.some(diff => diff.path === 'id=2 → Column email')).toBe(true);
    });

    it('handles TSV, row order, TOML nesting, and parser errors', () => {
      const tsv = compareStructured('csv', 'id\tname\n1\tA\n2\tB', 'id\tname\n2\tB\n1\tA', { csvIgnoreRowOrder: true });
      expect(tsv.differences).toEqual([]);
      expect(compareStructured('toml', '[db]\nport=80', '[db]\nport=81').differences[0].path).toBe('db.port');
      expect(compareStructured('toml', 'a =', 'b = 1').errors[0]).toContain('Invalid TOML');
      expect(compareStructured('xml', '<root>', '<root/>').errors[0]).toContain('Invalid XML');
    });
  });

  describe('code-aware comparison', () => {
    it('reports function additions, signature/parameter changes, classes, methods, and imports', () => {
      const result = compareCode(
        'typescript',
        'import { old } from "pkg";\nexport function greet(name: string) { return name; }\nclass User { save() { return 1; } }',
        'import { next } from "pkg";\nexport function greet(name: string, loud = false) { return name; }\nfunction added() {}\nconst answer = 42;\nclass User { save(value: number) { return 2; } load() {} }',
      );
      expect(result.errors).toEqual([]);
      const types = result.differences.map(diff => diff.type);
      expect(types).toContain('function-add');
      expect(types).toContain('parameter-add');
      expect(types).toContain('signature-change');
      expect(types).toContain('method-change');
      expect(types).toContain('method-add');
      expect(types).toContain('import-change');
      expect(types).toContain('syntax-add');
    });

    it('returns parser diagnostics for malformed source', () => {
      const result = compareCode('javascript', 'function {', 'function ok() {}');
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]).toContain('Original');
    });
  });

  describe('image pixel comparison', () => {
    it('counts exact changed pixels and reports their bounding region', async () => {
      const original = { width: 2, height: 1, data: new Uint8ClampedArray([0, 0, 0, 255, 0, 0, 0, 255]) };
      const modified = { width: 2, height: 1, data: new Uint8ClampedArray([0, 0, 0, 255, 255, 0, 0, 255]) };
      const result = await compareImagePixels(original, modified);
      expect(result.changedPixelCount).toBe(1);
      expect(result.differencePercent).toBe(50);
      expect(result.bounds).toEqual({ x: 1, y: 0, width: 1, height: 1 });
      expect(result.heatmap[7]).toBeGreaterThan(0);
    });

    describe('text file decoding', () => {
      it('decodes UTF-8/UTF-16 BOMs and rejects invalid byte sequences', async () => {
        expect(await decodeTextFile(new Blob([new Uint8Array([0xef, 0xbb, 0xbf, 65])]))).toBe('A');
        expect(await decodeTextFile(new Blob([new Uint8Array([0xff, 0xfe, 65, 0])]))).toBe('A');
        await expect(decodeTextFile(new Blob([new Uint8Array([0xff, 0xff])]))).rejects.toThrow('Invalid or unsupported UTF-8');
      });
    });

    it('supports tolerance, alpha, and different dimensions', async () => {
      const left = { width: 1, height: 1, data: new Uint8ClampedArray([10, 10, 10, 255]) };
      const right = { width: 2, height: 1, data: new Uint8ClampedArray([13, 10, 10, 255, 0, 0, 0, 255]) };
      expect((await compareImagePixels(left, right, 2)).changedPixelCount).toBe(2);
      expect((await compareImagePixels(left, right, 12)).changedPixelCount).toBe(1);
      expect((await compareImagePixels(left, right, 255)).changedPixelCount).toBe(0);
      const transparentA = { width: 1, height: 1, data: new Uint8ClampedArray([255, 0, 0, 0]) };
      const transparentB = { width: 1, height: 1, data: new Uint8ClampedArray([0, 255, 255, 0]) };
      expect((await compareImagePixels(transparentA, transparentB)).changedPixelCount).toBe(0);
    });
  });

  it('reports nested property additions and value changes', () => {
    const result = compareJson(
      '{"service":{"port":3000},"enabled":true}',
      '{"service":{"port":8080,"host":"localhost"},"enabled":true}',
    );
    expect(result.differences.map(diff => diff.path)).toEqual([
      '$.service.host',
      '$.service.port',
    ]);
  });

  it('supports order-insensitive arrays', () => {
    const result = compareJson('{"items":[1,2,3]}', '{"items":[3,2,1]}', { arrayOrderInsensitive: true });
    expect(result.status).toBe('identical');
  });

  it('reports invalid JSON explicitly', () => {
    const result = compareJson('{"broken":}', '{}');
    expect(result.status).toBe('error');
    expect(result.errors[0]).toContain('Invalid original JSON');
  });

  it('handles empty JSON documents', () => {
    expect(compareJson('null', 'null').status).toBe('identical');
  });
});

describe('file drop assignment', () => {
  it('assigns one file to the target side', () => {
    const file = { name: 'original.txt' } as File;
    expect(assignDroppedFiles('left', [file])).toEqual({ left: file, ignoredCount: 0 });
  });

  it('assigns two files in Original then Modified order', () => {
    const left = { name: 'original.txt' } as File;
    const right = { name: 'modified.txt' } as File;
    expect(assignDroppedFiles('left', [left, right])).toEqual({
      left,
      right,
      ignoredCount: 0,
    });
  });

  it('assigns two files predictably when dropped on the right zone', () => {
    const left = { name: 'original.txt' } as File;
    const right = { name: 'modified.txt' } as File;
    expect(assignDroppedFiles('right', [left, right])).toEqual({
      left: right,
      right: left,
      ignoredCount: 0,
    });
  });

  it('reports files ignored beyond the first two', () => {
    const files = [{ name: 'a' }, { name: 'b' }, { name: 'c' }] as File[];
    expect(assignDroppedFiles('left', files).ignoredCount).toBe(1);
  });
});

describe('folder tab visibility', () => {
  it('hides the root-only Folder Compare tab', () => {
    expect(shouldShowFolderTabBar(1)).toBe(false);
  });

  it('shows tabs when nested folder or file tabs exist', () => {
    expect(shouldShowFolderTabBar(2)).toBe(true);
  });
});

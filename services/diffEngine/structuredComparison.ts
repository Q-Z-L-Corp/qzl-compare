import { XMLParser, XMLValidator } from 'fast-xml-parser';
import Papa from 'papaparse';
import { parse as parseToml } from 'smol-toml';
import { parseDocument } from 'yaml';
import type { CanonicalDifference, CanonicalDifferenceType, ComparisonType } from '@/types';

export type StructuredFormat = 'json' | 'yaml' | 'xml' | 'csv' | 'toml';

export interface StructuredCompareOptions {
  csvIgnoreRowOrder?: boolean;
  csvKeyColumn?: string;
  arrayOrderInsensitive?: boolean;
  ignoreXmlWhitespace?: boolean;
}

export interface ParsedComparison {
  differences: CanonicalDifference[];
  errors: string[];
  warnings: string[];
  metadata: Record<string, unknown>;
}

function stableSerialize(value: unknown): string {
  if (value instanceof Date) return `Date(${value.toISOString()})`;
  if (typeof value === 'bigint') return `BigInt(${value.toString()})`;
  if (Array.isArray(value)) return `[${value.map(stableSerialize).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record).sort().map(key => `${JSON.stringify(key)}:${stableSerialize(record[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function valuesEqual(left: unknown, right: unknown): boolean {
  return stableSerialize(left) === stableSerialize(right);
}

function valueType(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function displayPath(format: StructuredFormat, parent: string, key: string): string {
  if (format === 'json') {
    const safeKey = /^[A-Za-z_$][\w$]*$/.test(key) ? `.${key}` : `[${JSON.stringify(key)}]`;
    return parent ? `${parent}${safeKey}` : `$${safeKey}`;
  }
  if (format === 'xml') {
    if (key.startsWith('@_')) return `${parent}/@${key.slice(2)}`;
    if (parent === '') return `/${key}`;
    const element = key.startsWith('xmlns:') ? `@${key}` : key;
    return `${parent}/${element}`;
  }
  return parent ? `${parent}.${key}` : key;
}

function compareValues(
  format: StructuredFormat,
  left: unknown,
  right: unknown,
  path: string,
  differences: CanonicalDifference[],
  options: StructuredCompareOptions,
): void {
  if (valuesEqual(left, right)) return;

  const add = (type: CanonicalDifferenceType, at: string, originalValue?: unknown, modifiedValue?: unknown) => {
    differences.push({
      id: `diff-${differences.length + 1}`,
      type,
      path: at || '$',
      originalValue,
      modifiedValue,
    });
  };

  if (isRecord(left) && isRecord(right)) {
    const keys = [...new Set([...Object.keys(left), ...Object.keys(right)])].sort();
    for (const key of keys) {
      let childPath = displayPath(format, path, key);
      if (
        format === 'xml' &&
        path !== '' &&
        !key.startsWith('@_') &&
        (isRecord(left[key]) || isRecord(right[key])) &&
        !Array.isArray(left[key]) &&
        !Array.isArray(right[key])
      ) {
        childPath += '[1]';
      }
      if (!Object.hasOwn(left, key)) add('property-add', childPath, undefined, right[key]);
      else if (!Object.hasOwn(right, key)) add('property-remove', childPath, left[key], undefined);
      else compareValues(format, left[key], right[key], childPath, differences, options);
    }
    return;
  }

  if (Array.isArray(left) && Array.isArray(right)) {
    if (options.arrayOrderInsensitive) {
      const unmatchedRight = [...right];
      const unmatchedLeft: unknown[] = [];
      for (const item of left) {
        const index = unmatchedRight.findIndex(candidate => valuesEqual(item, candidate));
        if (index >= 0) unmatchedRight.splice(index, 1);
        else unmatchedLeft.push(item);
      }
      if (unmatchedLeft.length || unmatchedRight.length) {
        add('array-change', path, unmatchedLeft, unmatchedRight);
      }
      return;
    }
    for (let index = 0; index < Math.max(left.length, right.length); index++) {
      const element = left[index] ?? right[index];
      const xmlIndex = isRecord(element) || (Array.isArray(element) && element.some(isRecord)) || Math.max(left.length, right.length) > 1;
      const childPath = format === 'xml'
        ? `${path}${xmlIndex ? `[${index + 1}]` : ''}`
        : `${path}[${index}]`;
      if (index >= left.length) add('property-add', childPath, undefined, right[index]);
      else if (index >= right.length) add('property-remove', childPath, left[index], undefined);
      else compareValues(format, left[index], right[index], childPath, differences, options);
    }
    return;
  }

  add(valueType(left) === valueType(right) ? 'value-change' : 'type-change', path || '$', left, right);
}

function parseStructured(format: Exclude<StructuredFormat, 'csv'>, content: string): unknown {
  if (format === 'json') return JSON.parse(content) as unknown;
  if (format === 'yaml') {
    const document = parseDocument(content);
    if (document.errors.length) throw new Error(document.errors[0].message);
    return document.toJS({ mapAsMap: false }) as unknown;
  }
  if (format === 'toml') return parseToml(content) as unknown;
  const validation = XMLValidator.validate(content);
  if (validation !== true) throw new Error(validation.err.msg);
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    trimValues: true,
  });
  return parser.parse(content) as unknown;
}

interface TableData {
  headers: string[];
  rows: string[][];
  delimiter: string;
}

function parseTable(content: string): TableData {
  const firstLine = content.split(/\r?\n/).find(line => line.trim().length > 0) ?? '';
  const tabs = (firstLine.match(/\t/g) ?? []).length;
  const commas = (firstLine.match(/,/g) ?? []).length;
  const delimiter = tabs > commas ? '\t' : ',';
  const parsed = Papa.parse<string[]>(content, {
    delimiter,
    skipEmptyLines: 'greedy',
    quoteChar: '"',
    escapeChar: '"',
  });
  if (parsed.errors.length) {
    throw new Error(parsed.errors.map(error => `Row ${error.row === undefined ? '?' : error.row + 1}: ${error.message}`).join('; '));
  }
  const data = parsed.data;
  if (!data.length) return { headers: [], rows: [], delimiter };
  const rows = data.slice(1).map(row => row.map(value => value ?? ''));
  const expectedColumnCount = data[0].length;
  const inconsistentRow = rows.findIndex(row => row.length !== expectedColumnCount);
  if (inconsistentRow >= 0) {
    throw new Error(`Row ${inconsistentRow + 2} has ${rows[inconsistentRow].length} cells; expected ${expectedColumnCount}`);
  }
  const headers = Array.from({ length: expectedColumnCount }, (_, index) =>
    data[0][index]?.trim() || `Column ${index + 1}`,
  );
  if (new Set(headers).size !== headers.length) throw new Error('Duplicate column names are ambiguous; use unique headers.');
  return { headers, rows, delimiter };
}

function compareTables(
  left: TableData,
  right: TableData,
  options: StructuredCompareOptions,
): CanonicalDifference[] {
  const differences: CanonicalDifference[] = [];
  const leftColumns = new Set(left.headers);
  const rightColumns = new Set(right.headers);
  for (const name of left.headers) {
    if (!rightColumns.has(name)) {
      differences.push({ id: `diff-${differences.length + 1}`, type: 'column-remove', path: `Column ${name}`, originalValue: name });
    }
  }
  for (const name of right.headers) {
    if (!leftColumns.has(name)) {
      differences.push({ id: `diff-${differences.length + 1}`, type: 'column-add', path: `Column ${name}`, modifiedValue: name });
    }
    for (let index = 0; index < Math.min(left.headers.length, right.headers.length); index++) {
      const name = left.headers[index];
      const modifiedIndex = right.headers.indexOf(name);
      if (modifiedIndex >= 0 && modifiedIndex !== index) {
        differences.push({
          id: `diff-${differences.length + 1}`,
          type: 'column-move',
          path: `Column ${name}`,
          originalValue: index + 1,
          modifiedValue: modifiedIndex + 1,
        });
      }
    }
  }

  const leftRecords = left.rows.map((row, index) => ({
    row,
    index,
    keyIndex: options.csvKeyColumn ? left.headers.indexOf(options.csvKeyColumn) : -1,
  }));
  const rightRecords = right.rows.map((row, index) => ({
    row,
    index,
    keyIndex: options.csvKeyColumn ? right.headers.indexOf(options.csvKeyColumn) : -1,
  }));
  const matchedRight = new Set<number>();
  const pairs: Array<{ left?: typeof leftRecords[number]; right?: typeof rightRecords[number] }> = [];

  if (options.csvKeyColumn) {
    if (left.headers.indexOf(options.csvKeyColumn) === -1 || right.headers.indexOf(options.csvKeyColumn) === -1) {
      throw new Error(`Key column "${options.csvKeyColumn}" must exist in both files`);
    }
    const rightByKey = new Map<string, number>();
    for (const record of rightRecords) {
      const key = record.row[record.keyIndex];
      if (rightByKey.has(key)) throw new Error(`Duplicate key "${key}" in Modified file`);
      rightByKey.set(key, record.index);
    }
    const leftKeys = new Set<string>();
    for (const record of leftRecords) {
      const key = record.row[record.keyIndex];
      if (leftKeys.has(key)) throw new Error(`Duplicate key "${key}" in Original file`);
      leftKeys.add(key);
      const rightIndex = rightByKey.get(key);
      if (rightIndex === undefined) pairs.push({ left: record });
      else {
        matchedRight.add(rightIndex);
        pairs.push({ left: record, right: rightRecords[rightIndex] });
      }
    }
    for (const record of rightRecords) {
      if (!matchedRight.has(record.index)) pairs.push({ right: record });
    }
  } else if (options.csvIgnoreRowOrder) {
    const rightUnused = new Set(rightRecords.map(record => record.index));
    for (const record of leftRecords) {
      const match = rightRecords.find(candidate =>
        rightUnused.has(candidate.index) && valuesEqual(record.row, candidate.row),
      );
      if (match) {
        rightUnused.delete(match.index);
        pairs.push({ left: record, right: match });
      } else {
        pairs.push({ left: record });
      }
    }
    for (const record of rightRecords) {
      if (rightUnused.has(record.index)) pairs.push({ right: record });
    }
  } else {
    for (let index = 0; index < Math.max(leftRecords.length, rightRecords.length); index++) {
      pairs.push({ left: leftRecords[index], right: rightRecords[index] });
    }
  }

  const columnNames = [...new Set([...left.headers, ...right.headers])];
  for (const pair of pairs) {
    if (!pair.left) {
      const rowNumber = pair.right!.index + 2;
      differences.push({
        id: `diff-${differences.length + 1}`,
        type: 'row-add',
        path: `Row ${rowNumber}`,
        modifiedValue: pair.right!.row,
      });
      continue;
    }
    if (!pair.right) {
      const rowNumber = pair.left.index + 2;
      differences.push({
        id: `diff-${differences.length + 1}`,
        type: 'row-remove',
        path: `Row ${rowNumber}`,
        originalValue: pair.left.row,
      });
      continue;
    }
    const rowLabel = options.csvKeyColumn
      ? `${options.csvKeyColumn}=${pair.left.row[pair.left.keyIndex]}`
      : `Row ${Math.max(pair.left.index, pair.right.index) + 2}`;
    for (const name of columnNames) {
      const leftIndex = left.headers.indexOf(name);
      const rightIndex = right.headers.indexOf(name);
      if (leftIndex < 0 || rightIndex < 0) continue;
      const originalValue = pair.left.row[leftIndex] ?? '';
      const modifiedValue = pair.right.row[rightIndex] ?? '';
      if (originalValue !== modifiedValue) {
        differences.push({
          id: `diff-${differences.length + 1}`,
          type: 'cell-change',
          path: `${rowLabel} → Column ${name}`,
          originalValue,
          modifiedValue,
        });
      }
    }
  }
  return differences;
}

export function compareStructured(
  format: StructuredFormat,
  leftText: string,
  rightText: string,
  options: StructuredCompareOptions = {},
): ParsedComparison {
  try {
    if (format === 'csv') {
      const left = parseTable(leftText);
      const right = parseTable(rightText);
      const differences = compareTables(left, right, options);
      return {
        differences,
        errors: [],
        warnings: [],
        metadata: { leftRows: left.rows.length, rightRows: right.rows.length, columns: right.headers.length },
      };
    }

    if (format === 'xml') {
      if (options.ignoreXmlWhitespace) {
        leftText = leftText.replace(/>\s+</g, '><');
        rightText = rightText.replace(/>\s+</g, '><');
      }
    }

    const left = parseStructured(format, leftText);
    const right = parseStructured(format, rightText);
    const differences: CanonicalDifference[] = [];
    compareValues(format, left, right, format === 'json' ? '$' : '', differences, options);
    return {
      differences,
      errors: [],
      warnings: [],
      metadata: {},
    };
  } catch (error) {
    return {
      differences: [],
      errors: [`Invalid ${format.toUpperCase()} input: ${error instanceof Error ? error.message : 'parse error'}`],
      warnings: [],
      metadata: {},
    };
  }
}

export function comparisonTypeForFormat(format: StructuredFormat): ComparisonType {
  return format;
}

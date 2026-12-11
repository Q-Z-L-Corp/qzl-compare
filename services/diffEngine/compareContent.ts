import type {
  CanonicalComparisonResult,
  CanonicalDifference,
  ComparisonOptions,
  ComparisonStatus,
  ComparisonType,
} from '@/types';
import { detectContentPair } from './contentDetection';
import type { DetectedContentType } from './contentDetection';
import type { StructuredCompareOptions } from './structuredComparison';
import {
  findStrategyForFormats,
  getComparisonStrategies,
  strategyForOverride,
} from './strategyRegistry';

const MAX_COMPARISON_CHARACTERS = 4_000_000;

export type ComparisonStrategyOverride = 'auto' | string;

export interface CompareContentOptions {
  strategy?: ComparisonStrategyOverride;
  leftName?: string;
  rightName?: string;
  leftMime?: string;
  rightMime?: string;
  lineOptions?: ComparisonOptions;
  structuredOptions?: StructuredCompareOptions;
}

function stableId(left: string, right: string): string {
  let hash = 2166136261;
  const input = `${left}\u0000${right}`;
  for (let index = 0; index < input.length; index++) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `comparison-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

function comparisonTypeForStrategy(id: string): ComparisonType {
  if (id.startsWith('json-')) return 'json';
  if (id.startsWith('yaml-')) return 'yaml';
  if (id.startsWith('xml-')) return 'xml';
  if (id.startsWith('csv-')) return 'csv';
  if (id.startsWith('toml-')) return 'toml';
  if (id === 'javascript-ast') return 'javascript';
  if (id === 'typescript-ast') return 'typescript';
  if (id === 'image-pixel-diff') return 'image';
  return 'text';
}

function inputType(detected: DetectedContentType, mime?: string): string {
  if (mime) return mime;
  const known: Partial<Record<DetectedContentType, string>> = {
    json: 'application/json',
    yaml: 'application/yaml',
    xml: 'application/xml',
    csv: 'text/csv',
    toml: 'application/toml',
    javascript: 'text/javascript',
    typescript: 'text/typescript',
    python: 'text/x-python',
    java: 'text/x-java',
    csharp: 'text/x-csharp',
    go: 'text/x-go',
    rust: 'text/x-rust',
    php: 'text/x-php',
    cpp: 'text/x-c++',
    sql: 'text/x-sql',
    image: 'image/*',
    binary: 'application/octet-stream',
    text: 'text/plain',
  };
  return known[detected] ?? 'application/octet-stream';
}

function makeResult(
  left: string,
  right: string,
  leftType: DetectedContentType,
  rightType: DetectedContentType,
  leftConfidence: number,
  rightConfidence: number,
  strategyId: string,
  options: CompareContentOptions,
  differences: CanonicalDifference[],
  errors: string[],
  warnings: string[],
  metadata: Record<string, unknown>,
  unsupported = false,
): CanonicalComparisonResult {
  const insertCount = differences.filter(difference =>
    ['insert', 'property-add', 'row-add', 'column-add', 'function-add', 'parameter-add', 'class-add', 'method-add', 'syntax-add'].includes(difference.type),
  ).length;
  const deleteCount = differences.filter(difference =>
    ['delete', 'property-remove', 'row-remove', 'column-remove', 'function-remove', 'parameter-remove', 'class-remove', 'method-remove', 'syntax-remove'].includes(difference.type),
  ).length;
  const replaceCount = differences.filter(difference =>
    ['replace', 'value-change', 'type-change', 'cell-change', 'column-move', 'function-change', 'signature-change', 'class-change', 'method-change', 'import-change', 'syntax-change'].includes(difference.type),
  ).length;
  const otherCount = differences.length - insertCount - deleteCount - replaceCount;
  const status: ComparisonStatus = errors.length
    ? 'error'
    : unsupported
      ? 'unsupported'
      : differences.length
        ? 'different'
        : 'identical';
  const strategy = getComparisonStrategies().find(candidate => candidate.id === strategyId);
  return {
    schemaVersion: 1,
    comparisonId: stableId(left, right),
    comparisonType: comparisonTypeForStrategy(strategyId),
    inputTypes: [inputType(leftType, options.leftMime), inputType(rightType, options.rightMime)],
    detectedTypes: [leftType, rightType],
    detectionConfidence: [leftConfidence, rightConfidence],
    selectedStrategy: strategyId,
    capabilities: strategy?.capabilities ?? [],
    limitations: strategy?.limitations ?? [],
    algorithm: strategyId,
    options: {
      strategy: options.strategy ?? 'auto',
      ...(options.lineOptions ?? {}),
      ...(options.structuredOptions ?? {}),
    },
    status,
    summary: {
      identical: status === 'identical',
      differenceCount: differences.length,
      insertCount,
      deleteCount,
      replaceCount,
      otherCount,
    },
    differences,
    warnings,
    errors,
    metadata: {
      leftCharacters: left.length,
      rightCharacters: right.length,
      ...metadata,
    },
  };
}

export function compareContent(
  left: string,
  right: string,
  options: CompareContentOptions = {},
): CanonicalComparisonResult {
  const [leftDetection, rightDetection] = detectContentPair(left, right, options);
  if (left.length + right.length > MAX_COMPARISON_CHARACTERS) {
    const textStrategy = strategyForOverride('text-line-diff');
    return makeResult(
      left,
      right,
      leftDetection.type,
      rightDetection.type,
      leftDetection.confidence,
      rightDetection.confidence,
      textStrategy?.id ?? 'text-line-diff',
      options,
      [],
      [],
      [`Input exceeds the ${MAX_COMPARISON_CHARACTERS.toLocaleString()}-character comparison limit. Split or reduce the input before comparing; large comparisons are not yet offloaded to a Web Worker.`],
      { comparisonLimit: MAX_COMPARISON_CHARACTERS },
      true,
    );
  }
  const override = options.strategy ?? 'auto';
  const unsupportedTypes = [leftDetection.type, rightDetection.type].some(type => type === 'binary' || type === 'unknown');
  const warnings: string[] = [];

  if (override === 'auto' && leftDetection.type === 'image' && rightDetection.type === 'image') {
    return makeResult(
      left,
      right,
      leftDetection.type,
      rightDetection.type,
      leftDetection.confidence,
      rightDetection.confidence,
      'image-pixel-diff',
      options,
      [],
      [],
      ['Open the Images workspace to compare decoded image pixels.'],
      {},
      true,
    );
  }
  if (override === 'image-pixel-diff') {
    return makeResult(
      left,
      right,
      leftDetection.type,
      rightDetection.type,
      leftDetection.confidence,
      rightDetection.confidence,
      'image-pixel-diff',
      options,
      [],
      [],
      ['Open the Images workspace to compare decoded image pixels.'],
      {},
      true,
    );
  }

  let strategy;
  let unsupported = false;
  if (override !== 'auto') {
    strategy = strategyForOverride(override);
    if (!strategy) {
      return makeResult(
        left, right, leftDetection.type, rightDetection.type,
        leftDetection.confidence, rightDetection.confidence,
        'text-line-diff', options, [], [`Unknown comparison strategy: ${override}`], warnings, {},
      );
    }
  } else if (unsupportedTypes) {
    strategy = strategyForOverride('text-line-diff');
    unsupported = true;
    warnings.push('At least one input is binary or unsupported and cannot be meaningfully compared as text.');
  } else if (leftDetection.type === rightDetection.type && leftDetection.valid && rightDetection.valid) {
    strategy = findStrategyForFormats(leftDetection.type, rightDetection.type);
  } else {
    strategy = strategyForOverride('text-line-diff');
    if (leftDetection.type !== rightDetection.type) {
      warnings.push(`Detected different formats (${leftDetection.type} and ${rightDetection.type}); using plain text comparison.`);
    }
    if (!leftDetection.valid || !rightDetection.valid) {
      const invalid = [
        !leftDetection.valid && `Original ${leftDetection.type}: ${leftDetection.error ?? 'invalid content'}`,
        !rightDetection.valid && `Modified ${rightDetection.type}: ${rightDetection.error ?? 'invalid content'}`,
      ].filter(Boolean);
      warnings.push(`Structured parsing failed; using plain text comparison. ${invalid.join('; ')}`);
    }
  }

  if (!strategy) {
    return makeResult(
      left, right, leftDetection.type, rightDetection.type,
      leftDetection.confidence, rightDetection.confidence,
      'text-line-diff', options, [], ['No available comparison strategy could be selected.'], warnings, {},
      true,
    );
  }

  if (unsupportedTypes && override === 'auto') {
    return makeResult(
      left,
      right,
      leftDetection.type,
      rightDetection.type,
      leftDetection.confidence,
      rightDetection.confidence,
      strategy.id,
      options,
      [],
      [],
      warnings,
      {},
      true,
    );
  }

  const result = strategy.compare(left, right, {
    lineOptions: options.lineOptions,
    structuredOptions: options.structuredOptions,
  });
  return makeResult(
    left,
    right,
    leftDetection.type,
    rightDetection.type,
    leftDetection.confidence,
    rightDetection.confidence,
    strategy.id,
    options,
    result.differences,
    result.errors,
    [...warnings, ...result.warnings],
    result.metadata,
    unsupported,
  );
}

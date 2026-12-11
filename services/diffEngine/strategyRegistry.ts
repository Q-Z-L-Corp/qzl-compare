import { computeLineDiff } from './myersDiff';
import { compareCode } from './codeComparison';
import { compareStructured } from './structuredComparison';
import type { ComparisonOptions } from '@/types';
import type { StructuredCompareOptions, StructuredFormat } from './structuredComparison';

export type ComparisonStrategyId =
  | 'text-line-diff'
  | 'json-structural'
  | 'yaml-structural'
  | 'xml-structural'
  | 'csv-structural'
  | 'toml-structural'
  | 'javascript-ast'
  | 'typescript-ast'
  | 'image-pixel-diff';

export interface StrategyPayload {
  differences: ReturnType<typeof compareStructured>['differences'];
  errors: string[];
  warnings: string[];
  metadata: Record<string, unknown>;
}

export interface StrategyContext {
  lineOptions?: ComparisonOptions;
  structuredOptions?: StructuredCompareOptions;
}

export interface ComparisonStrategy {
  id: ComparisonStrategyId;
  label: string;
  formats: string[];
  detectionRules: string[];
  resultType: 'canonical-comparison-result-v1';
  capabilities: string[];
  limitations: string[];
  validate(left: string, right: string): string[];
  compare(left: string, right: string, context: StrategyContext): StrategyPayload;
}

const textStrategy: ComparisonStrategy = {
  id: 'text-line-diff',
  label: 'Text line diff',
  formats: ['text', 'plain text', 'different formats'],
  detectionRules: ['Selected as the general fallback or by explicit user override.'],
  resultType: 'canonical-comparison-result-v1',
  capabilities: ['line-diff', 'line numbers', 'difference navigation'],
  limitations: ['Does not interpret document structure.'],
  validate: () => [],
  compare(left, right, context) {
    const ops = computeLineDiff(left, right, context.lineOptions);
    return {
      differences: ops.filter(op => op.type !== 'equal').map((op, index) => ({
        id: `diff-${index + 1}`,
        type: op.type === 'insert' ? 'insert' : op.type === 'delete' ? 'delete' : 'replace',
        leftLine: op.leftNum,
        rightLine: op.rightNum,
        originalValue: op.leftLine,
        modifiedValue: op.rightLine,
      })),
      errors: [],
      warnings: [],
      metadata: { leftLines: left.split(/\r?\n/).length, rightLines: right.split(/\r?\n/).length },
    };
  },
};

function structuredStrategy(
  format: StructuredFormat,
  id: ComparisonStrategyId,
  label: string,
  limitations: string[],
): ComparisonStrategy {
  return {
    id,
    label,
    formats: [format],
    detectionRules: [`Content inspection and/or extension or MIME hint identifies ${format.toUpperCase()}.`],
    resultType: 'canonical-comparison-result-v1',
    capabilities: ['structural-diff', 'path-based-differences', 'difference-navigation'],
    limitations,
    validate(left, right) {
      return [
        ...compareStructured(format, left, left).errors,
        ...compareStructured(format, right, right).errors,
      ];
    },
    compare(left, right, context) {
      return compareStructured(format, left, right, context.structuredOptions);
    },
  };
}

const strategies: ComparisonStrategy[] = [
  textStrategy,
  structuredStrategy('json', 'json-structural', 'JSON structural diff', [
    'Arrays are compared by position unless order-insensitive mode is enabled.',
  ]),
  structuredStrategy('yaml', 'yaml-structural', 'YAML structural diff', ['Sequences are compared by position.']),
  structuredStrategy('xml', 'xml-structural', 'XML structural diff', [
    'Namespaces are retained as qualified names.',
    'XML is parsed as a tree; comments and processing instructions are not compared.',
  ]),
  structuredStrategy('csv', 'csv-structural', 'CSV / TSV table diff', [
    'Rows are matched by position unless key-based or order-insensitive matching is selected.',
  ]),
  structuredStrategy('toml', 'toml-structural', 'TOML structural diff', ['Arrays are compared by position.']),
  {
    id: 'javascript-ast',
    label: 'JavaScript syntax structure',
    formats: ['javascript'],
    detectionRules: ['JavaScript extension or JavaScript-like syntax with no stronger structured-format match.'],
    resultType: 'canonical-comparison-result-v1',
    capabilities: ['syntax-tree-diff', 'function-and-class-changes', 'source-locations', 'difference-navigation'],
    limitations: ['Syntax structure only; not semantic or runtime analysis.'],
    validate(left, right) {
      return [...compareCode('javascript', left, left).errors, ...compareCode('javascript', right, right).errors];
    },
    compare(left, right) {
      return compareCode('javascript', left, right);
    },
  },
  {
    id: 'typescript-ast',
    label: 'TypeScript syntax structure',
    formats: ['typescript'],
    detectionRules: ['TypeScript extension or TypeScript-only syntax.'],
    resultType: 'canonical-comparison-result-v1',
    capabilities: ['syntax-tree-diff', 'function-and-class-changes', 'source-locations', 'difference-navigation'],
    limitations: ['Syntax structure only; does not type-check or analyze runtime behavior.'],
    validate(left, right) {
      return [...compareCode('typescript', left, left).errors, ...compareCode('typescript', right, right).errors];
    },
    compare(left, right) {
      return compareCode('typescript', left, right);
    },
  },
  {
    id: 'image-pixel-diff',
    label: 'Image pixel comparison',
    formats: ['image'],
    detectionRules: ['Supported image MIME type, file extension, or image signature; binary bytes decoded by Image Compare.'],
    resultType: 'canonical-comparison-result-v1',
    capabilities: ['side-by-side', 'overlay', 'heatmap', 'wipe', 'metadata'],
    limitations: ['Use the dedicated Image Compare workspace to decode image bytes safely in the browser.'],
    validate: () => ['Image validation requires browser image decoding.'],
    compare() {
      return { differences: [], errors: ['Image comparison requires decoded image pixel data.'], warnings: [], metadata: {} };
    },
  },
];

export function getComparisonStrategies(): readonly ComparisonStrategy[] {
  return strategies;
}

export function getComparisonStrategy(id: string): ComparisonStrategy | undefined {
  return strategies.find(strategy => strategy.id === id);
}

export function findStrategyForFormats(left: string, right: string): ComparisonStrategy {
  if (left === right) {
    const match = strategies.find(strategy => strategy.formats.includes(left));
    if (match) return match;
  }
  return textStrategy;
}

export function strategyForOverride(value: string): ComparisonStrategy | undefined {
  return getComparisonStrategy(value);
}

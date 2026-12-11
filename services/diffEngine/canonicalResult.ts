import type {
  CanonicalComparisonResult,
  CanonicalComparisonSummary,
  CanonicalDifference,
  ComparisonOptions,
  ComparisonType,
  DiffOp,
} from '@/types';

function stableTextId(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `text-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function createTextComparisonResult(
  leftText: string,
  rightText: string,
  options: ComparisonOptions,
  differences: DiffOp[],
  comparisonType: ComparisonType = 'text',
): CanonicalComparisonResult {
  const canonicalDifferences: CanonicalDifference[] = differences
    .filter(op => op.type !== 'equal')
    .map((op, index) => ({
      id: `diff-${index + 1}`,
      type: op.type,
      leftLine: op.leftNum,
      rightLine: op.rightNum,
      originalValue: op.leftLine,
      modifiedValue: op.rightLine,
    }));

  const counts = canonicalDifferences.reduce(
    (acc, diff) => {
      if (diff.type === 'insert') acc.insertCount++;
      else if (diff.type === 'delete') acc.deleteCount++;
      else if (diff.type === 'replace') acc.replaceCount++;
      else acc.otherCount++;
      return acc;
    },
    { insertCount: 0, deleteCount: 0, replaceCount: 0, otherCount: 0 },
  );

  const summary: CanonicalComparisonSummary = {
    identical: canonicalDifferences.length === 0,
    differenceCount: canonicalDifferences.length,
    ...counts,
  };

  return {
    schemaVersion: 1,
    comparisonId: stableTextId(`${leftText}\u0000${rightText}`),
    comparisonType,
    inputTypes: ['text/plain', 'text/plain'],
    detectedTypes: [comparisonType, comparisonType],
    detectionConfidence: [1, 1],
    selectedStrategy: 'text-line-diff',
    capabilities: ['line-diff', 'difference-navigation'],
    limitations: [],
    algorithm: 'myers-diff-arrays',
    options: { ...options },
    status: canonicalDifferences.length === 0 ? 'identical' : 'different',
    summary,
    differences: canonicalDifferences,
    warnings: [],
    errors: [],
    metadata: {
      leftCharacters: leftText.length,
      rightCharacters: rightText.length,
    },
  };
}

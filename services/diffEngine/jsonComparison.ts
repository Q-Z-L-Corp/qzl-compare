import type { CanonicalComparisonResult } from '@/types';
import { compareContent } from './compareContent';

export interface JsonComparisonOptions {
  arrayOrderInsensitive?: boolean;
  normalizeFormatting?: boolean;
}

export function compareJson(
  leftText: string,
  rightText: string,
  options: JsonComparisonOptions = {},
): CanonicalComparisonResult {
  const result = compareContent(leftText, rightText, {
    strategy: 'json-structural',
    structuredOptions: { arrayOrderInsensitive: options.arrayOrderInsensitive },
  });
  if (result.status !== 'error') return result;

  const errors: string[] = [];
  try {
    JSON.parse(leftText);
  } catch (error) {
    errors.push(`Invalid original JSON: ${error instanceof Error ? error.message : 'parse error'}`);
  }
  try {
    JSON.parse(rightText);
  } catch (error) {
    errors.push(`Invalid modified JSON: ${error instanceof Error ? error.message : 'parse error'}`);
  }
  return errors.length ? { ...result, errors } : result;
}

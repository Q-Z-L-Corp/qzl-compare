/**
 * Backward-compatible diff API.
 * The implementation now lives under services/diffEngine.
 */

export {
  computeLineDiff,
  computeInlineDiff,
  createTextComparisonResult,
  compareJson,
  detectFileKind,
  detectBinaryContent,
  detectFileSignature,
  decodeTextFile,
  detectContentType,
  detectContentPair,
  compareStructured,
  compareCode,
  compareContent,
  compareImagePixels,
  detectImageFormat,
  getComparisonStrategies,
  getComparisonStrategy,
} from '@/services/diffEngine';


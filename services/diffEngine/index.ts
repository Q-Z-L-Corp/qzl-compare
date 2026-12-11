export { computeLineDiff, computeInlineDiff } from './myersDiff';
export { createTextComparisonResult } from './canonicalResult';
export { compareJson } from './jsonComparison';
export { detectFileKind, detectBinaryContent, detectFileSignature, decodeTextFile } from './fileType';
export { detectContentType, detectContentPair } from './contentDetection';
export type { ContentDetection, DetectedContentType } from './contentDetection';
export { compareStructured } from './structuredComparison';
export type { StructuredCompareOptions, StructuredFormat } from './structuredComparison';
export { compareCode } from './codeComparison';
export { compareContent } from './compareContent';
export { compareImagePixels, createImageComparisonResult, detectImageFormat } from './imageComparison';
export type {
  ImageComparisonMetadata,
  ImageDifferenceBounds,
  ImagePixelComparison,
  RgbaImageData,
} from './imageComparison';
export type { CompareContentOptions, ComparisonStrategyOverride } from './compareContent';
export {
  getComparisonStrategies,
  getComparisonStrategy,
} from './strategyRegistry';
export type { ComparisonStrategy, ComparisonStrategyId } from './strategyRegistry';

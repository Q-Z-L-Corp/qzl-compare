// ── Diff types ─────────────────────────────────────────────────────────────

export type DiffOpType = 'equal' | 'delete' | 'insert' | 'replace';

export interface DiffOp {
  type: DiffOpType;
  leftLine?: string;
  rightLine?: string;
  leftNum?: number;
  rightNum?: number;
}

export type InlineDiffType = 'equal' | 'delete' | 'insert';

export interface InlineDiffOp {
  type: InlineDiffType;
  text: string;
}

// ── File / Folder types ────────────────────────────────────────────────────

export interface FileInfo {
  handle?: FileSystemFileHandle;
  content: string;
  name: string;
  size: number;
  mimeType?: string;
  lastModified?: number;
}

export interface DirInfo {
  handle: FileSystemDirectoryHandle;
  name: string;
}

export type FolderItemStatus = 'same' | 'different' | 'left-only' | 'right-only';

export interface FolderItem {
  path: string;
  status: FolderItemStatus;
  leftHandle?: FileSystemFileHandle;
  rightHandle?: FileSystemFileHandle;
  leftSize?: number;
  rightSize?: number;
  leftDate?: Date;
  rightDate?: Date;
}

export type AppMode = 'file' | 'folder' | 'text';
export type DiffViewMode = 'side-by-side' | 'unified';

export type FolderFilter = 'all' | FolderItemStatus;

export interface ToastMessage {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

// ── Comparison options ─────────────────────────────────────────────────────

export interface ComparisonOptions {
  ignoreWhitespace: 'none' | 'all' | 'trailing' | 'changes';
  caseSensitive: boolean;
  ignoreLineEndings: boolean;
  showLineNumbers: boolean;
}

export type ComparisonType =
  | 'text'
  | 'file'
  | 'folder'
  | 'json'
  | 'yaml'
  | 'xml'
  | 'csv'
  | 'toml'
  | 'javascript'
  | 'typescript'
  | 'image';
export type ComparisonStatus = 'identical' | 'different' | 'unsupported' | 'error';

export type CanonicalDifferenceType =
  | 'equal'
  | 'insert'
  | 'delete'
  | 'replace'
  | 'property-add'
  | 'property-remove'
  | 'value-change'
  | 'type-change'
  | 'array-change'
  | 'row-add'
  | 'row-remove'
  | 'column-add'
  | 'column-remove'
  | 'column-move'
  | 'cell-change'
  | 'function-add'
  | 'function-remove'
  | 'function-change'
  | 'parameter-add'
  | 'parameter-remove'
  | 'signature-change'
  | 'class-add'
  | 'class-remove'
  | 'class-change'
  | 'method-add'
  | 'method-remove'
  | 'method-change'
  | 'syntax-add'
  | 'syntax-remove'
  | 'syntax-change'
  | 'import-change'
  | 'syntax-error'
  | 'image-change';

export interface CanonicalDifference {
  id: string;
  type: CanonicalDifferenceType;
  path?: string;
  leftLine?: number;
  rightLine?: number;
  originalValue?: unknown;
  modifiedValue?: unknown;
  context?: string;
}

export interface CanonicalComparisonSummary {
  identical: boolean;
  differenceCount: number;
  insertCount: number;
  deleteCount: number;
  replaceCount: number;
  otherCount: number;
}

export interface CanonicalComparisonResult {
  schemaVersion: 1;
  comparisonId: string;
  comparisonType: ComparisonType;
  inputTypes: [string, string];
  detectedTypes: [string, string];
  detectionConfidence: [number, number];
  selectedStrategy: string;
  capabilities: string[];
  limitations: string[];
  algorithm: string;
  options: Record<string, unknown>;
  status: ComparisonStatus;
  summary: CanonicalComparisonSummary;
  differences: CanonicalDifference[];
  warnings: string[];
  errors: string[];
  metadata: Record<string, unknown>;
}

// ── Folder tree types ─────────────────────────────────────────────────────

export interface FolderTreeNode {
  name: string;
  path: string;
  isDirectory: boolean;
  status: FolderItemStatus;
  leftHandle?: FileSystemFileHandle | FileSystemDirectoryHandle;
  rightHandle?: FileSystemFileHandle | FileSystemDirectoryHandle;
  leftSize?: number;
  rightSize?: number;
  leftDate?: Date;
  rightDate?: Date;
  children: FolderTreeNode[];
  expanded: boolean;
  loaded: boolean;
  depth: number;
}

export interface FileFilterConfig {
  includePatterns: string;
  excludePatterns: string;
}

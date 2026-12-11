'use client';

import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { Button } from '@qzlcorp/react';
import type { FileInfo, DiffOp, ToastMessage, ComparisonOptions, CanonicalComparisonResult } from '@/types';
import { compareContent, computeLineDiff, decodeTextFile, detectContentType, detectFileKind, detectBinaryContent, detectFileSignature } from '@/lib/diff';
import type { StructuredCompareOptions } from '@/services/diffEngine';
import { countLines, formatSize } from '@/lib/formatters';
import { isMinorDiff } from '@/lib/utils';
import FileDiffView, { FileDiffViewHandle } from '@/components/FileDiffView';
import TextCompareView from '@/components/TextCompareView';
import type { InlineDiffToolState } from '@/components/InlineDiffEditor';
import LoadingView from '@/components/LoadingView';
import ToolBtn from '@/components/ToolBtn';
import Toast from '@/components/Toast';
import KeyboardShortcutsModal from '@/components/KeyboardShortcutsModal';
import ErrorBoundary from '@/components/ErrorBoundary';
import WorkspaceHeader from '@/components/WorkspaceHeader';
import FileDropZone, { type FileLoadState } from '@/components/FileDropZone';
import { trackAnalyticsEvent } from '@/lib/analytics';
import { assignDroppedFiles } from '@/lib/fileDrop';
import StructuredComparisonView from '@/components/StructuredComparisonView';
import StrategySelector from '@/components/StrategySelector';

type ViewState = 'empty' | 'loading' | 'diff';
type DiffFilter = 'all' | 'diffs' | 'same' | 'context';

let toastId = 0;

export default function FileComparePage() {
  const [view, setView] = useState<ViewState>('empty');

  useEffect(() => {
    trackAnalyticsEvent('tool_open', { tool_type: 'file' });
  }, []);

  const [leftFile, setLeftFile] = useState<FileInfo | null>(null);
  const [rightFile, setRightFile] = useState<FileInfo | null>(null);

  const [diffOps, setDiffOps] = useState<DiffOp[]>([]);
  const [diffCount, setDiffCount] = useState(0);
  const [currentDiff, setCurrentDiff] = useState(-1);
  const [diffFilter, setDiffFilter] = useState<DiffFilter>('all');
  const [comparisonStrategy, setComparisonStrategy] = useState('auto');
  const [comparisonResult, setComparisonResult] = useState<CanonicalComparisonResult | null>(null);
  const [structuredOptions, setStructuredOptions] = useState<StructuredCompareOptions>({});
  const [showMinor, setShowMinor] = useState(true);
  const [useTextCompareView] = useState(true);
  const [comparisonOptions, setComparisonOptions] = useState<ComparisonOptions>({
    ignoreWhitespace: 'none',
    caseSensitive: true,
    ignoreLineEndings: false,
    showLineNumbers: true,
  });

  const [statusMsg, setStatusMsg] = useState('Ready — select two files to compare');
  const [statusRight, setStatusRight] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [showOptions, setShowOptions] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [inlineTools, setInlineTools] = useState<InlineDiffToolState | null>(null);
  const [fileIssues, setFileIssues] = useState<{ left?: string; right?: string }>({});
  const [fileLoadStates, setFileLoadStates] = useState<{ left: FileLoadState; right: FileLoadState }>({
    left: 'empty',
    right: 'empty',
  });
  const leftFileRef = useRef<FileInfo | null>(null);
  const rightFileRef = useRef<FileInfo | null>(null);
  const leftLoadGeneration = useRef(0);
  const rightLoadGeneration = useRef(0);
  const comparisonGeneration = useRef(0);

  const [fsApiSupported, setFsApiSupported] = useState(false);
  useEffect(() => { setFsApiSupported('showOpenFilePicker' in window); }, []);
  useEffect(() => {
    leftFileRef.current = leftFile;
  }, [leftFile]);
  useEffect(() => {
    rightFileRef.current = rightFile;
  }, [rightFile]);
  useEffect(() => {
    if (view !== 'diff' || !useTextCompareView) setInlineTools(null);
  }, [view, useTextCompareView]);

  const fileDiffRef = useRef<FileDiffViewHandle>(null);

  // ── Filtered ops for diff view ──────────────────────────────────────────
  const filteredOps = useMemo(() => {
    let ops = diffOps;
    // Hide minor diffs when toggle is off
    if (!showMinor) {
      ops = ops.map(op => isMinorDiff(op) ? { ...op, type: 'equal' as const, leftLine: op.leftLine || op.rightLine, rightLine: op.rightLine || op.leftLine } : op);
    }
    if (diffFilter === 'all') return ops;
    if (diffFilter === 'diffs') return ops.filter(op => op.type !== 'equal');
    if (diffFilter === 'same') return ops.filter(op => op.type === 'equal');
    // 'context': show diffs + 3 lines of context around them
    const contextLines = 3;
    const keep = new Set<number>();
    ops.forEach((op, i) => {
      if (op.type !== 'equal') {
        for (let j = Math.max(0, i - contextLines); j <= Math.min(ops.length - 1, i + contextLines); j++) {
          keep.add(j);
        }
      }
    });
    return ops.filter((_, i) => keep.has(i));
  }, [diffOps, diffFilter, showMinor]);

  // ── Toast helpers ─────────────────────────────────────────────────────────
  const addToast = useCallback((message: string, type: ToastMessage['type'] = 'info') => {
    setToasts(prev => [...prev, { id: ++toastId, message, type }]);
  }, []);
  const removeToast = useCallback((id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // ── Diff navigation ───────────────────────────────────────────────────────
  const navigateDiff = useCallback((direction: 1 | -1) => {
    if (diffCount === 0) return;
    setCurrentDiff(prev => {
      const next = direction === 1
        ? (prev >= diffCount - 1 ? 0 : prev + 1)
        : (prev <= 0 ? diffCount - 1 : prev - 1);
      fileDiffRef.current?.scrollToDiff(next);
      return next;
    });
  }, [diffCount]);

  const goFirstDiff = useCallback(() => { if (diffCount === 0) return; setCurrentDiff(0); fileDiffRef.current?.scrollToDiff(0); }, [diffCount]);
  const goLastDiff = useCallback(() => { if (diffCount === 0) return; const l = diffCount - 1; setCurrentDiff(l); fileDiffRef.current?.scrollToDiff(l); }, [diffCount]);

  // ── Section navigation (groups of consecutive non-equal ops) ─────────────
  const diffSections = useMemo(() => {
    const sections: number[] = []; // index of first non-equal diff in each section
    let diffIdx = 0;
    let inSection = false;
    for (const op of filteredOps) {
      if (op.type !== 'equal') {
        if (!inSection) { sections.push(diffIdx); inSection = true; }
        diffIdx++;
      } else {
        inSection = false;
      }
    }
    return sections;
  }, [filteredOps]);

  const navigateSection = useCallback((direction: 1 | -1) => {
    if (diffSections.length === 0) return;
    // Find current section
    let sectionIdx = 0;
    for (let i = 0; i < diffSections.length; i++) {
      if (diffSections[i] <= currentDiff) sectionIdx = i;
    }
    const nextIdx = direction === 1
      ? Math.min(sectionIdx + 1, diffSections.length - 1)
      : Math.max(sectionIdx - 1, 0);
    const target = diffSections[nextIdx];
    setCurrentDiff(target);
    fileDiffRef.current?.scrollToDiff(target);
  }, [diffSections, currentDiff]);

  // ── Keyboard shortcuts ────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isTyping = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
      if (isTyping) return;
      if (e.key === 'F7') { e.preventDefault(); navigateDiff(-1); }
      if (e.key === 'F8') { e.preventDefault(); navigateDiff(+1); }
      if (e.key === 'Home' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); goFirstDiff(); }
      if (e.key === 'End' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); goLastDiff(); }
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        setShowShortcuts(v => !v);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [navigateDiff, goFirstDiff, goLastDiff]);

  // ── Open / load file ─────────────────────────────────────────────────────
  async function openFile(side: 'left' | 'right') {
    if (!fsApiSupported) return;
    try {
      const [handle] = await window.showOpenFilePicker({ multiple: false });
      const file = await handle.getFile();
      await loadNativeFile(side, file, handle);
    } catch (err: unknown) {
      if (err instanceof Error && err.name !== 'AbortError')
        addToast(err.message || 'Could not open file', 'error');
    }
  }

  async function loadNativeFile(
    side: 'left' | 'right',
    file: File,
    handle?: FileSystemFileHandle,
  ) {
    comparisonGeneration.current++;
    const generationRef = side === 'left' ? leftLoadGeneration : rightLoadGeneration;
    const generation = ++generationRef.current;
    setFileLoadStates(prev => ({ ...prev, [side]: 'loading' }));
    setFileIssues(prev => ({ ...prev, [side]: undefined }));
    setStatusMsg(`Loading ${file.name}…`);
    setStatusRight(side === 'left' ? 'Original file' : 'Modified file');

    const infoBase: FileInfo = {
      handle,
      content: '',
      name: file.name,
      size: file.size,
      mimeType: file.type || undefined,
      lastModified: file.lastModified,
    };
    const previousFile = side === 'left' ? leftFileRef.current : rightFileRef.current;
    const reportLoadError = (message: string) => {
      const errorMessage = `${file.name}: ${message}${previousFile ? ` Existing file "${previousFile.name}" was kept.` : ''}`;
      if (!previousFile) {
        if (side === 'left') {
          setLeftFile(infoBase);
          leftFileRef.current = infoBase;
        } else {
          setRightFile(infoBase);
          rightFileRef.current = infoBase;
        }
        setView('empty');
      }
      setFileLoadStates(prev => ({ ...prev, [side]: 'error' }));
      setFileIssues(prev => ({ ...prev, [side]: errorMessage }));
      setStatusMsg(errorMessage);
      addToast(errorMessage, 'error');
    };
    const MB = 1024 * 1024;
    let issue: string | undefined;
    if (file.size > 20 * MB) {
      issue = `File is ${(file.size / MB).toFixed(1)} MB — limit is 20 MB`;
    } else {
      try {
        const [signature, binary] = await Promise.all([
          detectFileSignature(file),
          detectBinaryContent(file),
        ]);
        const fileKind = detectFileKind(file);
        if (signature === 'image' || fileKind === 'image') {
          issue = 'Image detected — use the Images workspace for visual comparison.';
        } else if (signature === 'binary' || fileKind === 'binary' || binary) {
          issue = 'Binary file — content is not displayed or compared as text';
        }
      } catch (error) {
        issue = `Could not inspect file: ${error instanceof Error ? error.message : String(error)}`;
      }
    }

    if (generationRef.current !== generation) return;
    if (issue) {
      reportLoadError(issue);
      return;
    }

    let content: string;
    try {
      content = await decodeTextFile(file);
    } catch (error) {
      issue = error instanceof Error ? error.message : 'Read failure — the file could not be decoded as text';
      if (generationRef.current !== generation) return;
      reportLoadError(issue);
      return;
    }

    if (generationRef.current !== generation) return;
    const info: FileInfo = { ...infoBase, content };
    if (side === 'left') {
      setLeftFile(info);
      leftFileRef.current = info;
    } else {
      setRightFile(info);
      rightFileRef.current = info;
    }
    setFileLoadStates(prev => ({ ...prev, [side]: 'loaded' }));
    setStatusMsg(`Loaded ${file.name}`);
    setStatusRight(`${formatSize(file.size)} · ${side === 'left' ? 'Original' : 'Modified'}`);
    addToast(`${side === 'left' ? 'Original' : 'Modified'} file loaded`, 'success');
    trackAnalyticsEvent('file_selected', { tool_type: 'file', side });

    if (leftFileRef.current && rightFileRef.current) {
      await runFileDiff(leftFileRef.current, rightFileRef.current);
    } else {
      const loaded = side === 'left' ? leftFileRef.current : rightFileRef.current;
      if (loaded) setStatusRight(`Detected as ${detectContentType(loaded.content, loaded.name, loaded.mimeType).type}`);
    }
  }

  function handleDroppedFiles(side: 'left' | 'right', files: File[]) {
    const assignment = assignDroppedFiles(side, files);
    if (assignment.ignoredCount > 0) {
      addToast(`Only the first two files were used; ${assignment.ignoredCount} additional file${assignment.ignoredCount === 1 ? '' : 's'} ignored`, 'info');
    }
    if (assignment.left) void loadNativeFile('left', assignment.left);
    if (assignment.right) void loadNativeFile('right', assignment.right);
  }

  function handleWorkspaceDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const files = Array.from(event.dataTransfer.files);
    handleDroppedFiles('left', files);
  }

  // ── Compute file diff ─────────────────────────────────────────────────────
  const calculateFileDiff = useCallback((left: FileInfo, right: FileInfo) => {
    comparisonGeneration.current++;
    const result = compareContent(left.content, right.content, {
      strategy: comparisonStrategy,
      leftName: left.name,
      rightName: right.name,
      leftMime: left.mimeType,
      rightMime: right.mimeType,
      lineOptions: comparisonOptions,
      structuredOptions,
    });
    setComparisonResult(result);
    const needsSpecializedView =
      result.selectedStrategy !== 'text-line-diff' || result.errors.length > 0 || result.status === 'unsupported';
    const ops = needsSpecializedView
      ? []
      : computeLineDiff(left.content, right.content, comparisonOptions);
    const diffs = result.summary.differenceCount;
    setDiffOps(ops);
    setCurrentDiff(diffs > 0 && needsSpecializedView ? 0 : -1);
    setDiffCount(diffs);
    setStatusMsg(result.errors[0] ?? result.warnings[0] ?? (
      result.status === 'identical'
        ? 'Files are identical'
        : `${diffs} ${needsSpecializedView ? 'structural ' : ''}difference${diffs !== 1 ? 's' : ''} found`
    ));
    setStatusRight(needsSpecializedView
      ? result.selectedStrategy
      : `${result.detectedTypes.join(' / ')} · ${countLines(left.content)} / ${countLines(right.content)} lines`);
    setView('diff');
    trackAnalyticsEvent('comparison_completed', {
      tool_type: 'file',
      success: true,
      difference_count: diffs,
    });
    if (diffs > 0 && !needsSpecializedView) {
      setTimeout(() => { setCurrentDiff(0); fileDiffRef.current?.scrollToDiff(0); }, 50);
    }
  }, [comparisonOptions, comparisonStrategy, structuredOptions]);

  const runFileDiff = useCallback(async (left: FileInfo, right: FileInfo) => {
    const generation = ++comparisonGeneration.current;
    setView('loading');
    await tick();
    if (generation !== comparisonGeneration.current) return;
    calculateFileDiff(left, right);
  }, [calculateFileDiff]);

  // ── Re-run diff when comparison options change ────────────────────────────
  const optionsRef = useRef({ comparisonOptions, comparisonStrategy, structuredOptions });
  useEffect(() => {
    const previous = optionsRef.current;
    if (
      (previous.comparisonOptions !== comparisonOptions ||
        previous.comparisonStrategy !== comparisonStrategy ||
        previous.structuredOptions !== structuredOptions) &&
      leftFile && rightFile
    ) {
      optionsRef.current = { comparisonOptions, comparisonStrategy, structuredOptions };
      runFileDiff(leftFile, rightFile);
    }
  }, [comparisonOptions, comparisonStrategy, structuredOptions, leftFile, rightFile, runFileDiff]);

  // ── Copy / sync file ──────────────────────────────────────────────────────
  async function copyFile(fromSide: 'left' | 'right', toSide: 'left' | 'right') {
    const from = fromSide === 'left' ? leftFile : rightFile;
    const to = toSide === 'left' ? leftFile : rightFile;
    if (!from || !to) { addToast('Both files must be open', 'error'); return; }
    if (!to.handle) { addToast('Disk overwrite is unavailable for drag-and-drop or browser-selected files', 'info'); return; }

    try {
      const perm = await to.handle.requestPermission({ mode: 'readwrite' });
      if (perm !== 'granted') { addToast('Write permission denied', 'error'); return; }

      const writable = await to.handle.createWritable();
      await writable.write(from.content);
      await writable.close();

      const refreshed = await to.handle.getFile();
      const content = await decodeTextFile(refreshed);
      const updated = { ...to, content, size: refreshed.size, lastModified: refreshed.lastModified };

      if (toSide === 'left') setLeftFile(updated);
      else setRightFile(updated);

      const newLeft = toSide === 'left' ? updated : (leftFile as FileInfo);
      const newRight = toSide === 'right' ? updated : (rightFile as FileInfo);
      addToast('File copied', 'success');
      await runFileDiff(newLeft, newRight);
    } catch (err: unknown) {
      addToast('Copy failed: ' + (err instanceof Error ? err.message : String(err)), 'error');
    }
  }

  // ── Save file back to disk ─────────────────────────────────────────────────
  async function saveFile(side: 'left' | 'right') {
    const file = side === 'left' ? leftFile : rightFile;
    if (!file) { addToast('No file to save', 'error'); return; }
    if (!file.handle) { addToast('Use browser download from this preview to save changes', 'info'); return; }
    try {
      const perm = await file.handle.requestPermission({ mode: 'readwrite' });
      if (perm !== 'granted') { addToast('Write permission denied', 'error'); return; }
      const writable = await file.handle.createWritable();
      await writable.write(file.content);
      await writable.close();
      // Refresh metadata
      const refreshed = await file.handle.getFile();
      const updated = { ...file, size: refreshed.size, lastModified: refreshed.lastModified };
      if (side === 'left') setLeftFile(updated);
      else setRightFile(updated);
      addToast(`${file.name} saved`, 'success');
    } catch (err: unknown) {
      addToast('Save failed: ' + (err instanceof Error ? err.message : String(err)), 'error');
    }
  }

  // ── Handle text changes in TextCompareView ────────────────────────────────
  const handleLeftTextChange = useCallback(async (newText: string) => {
    if (!leftFile) return;
    const updated = { ...leftFile, content: newText, size: newText.length };
    setLeftFile(updated);
    if (rightFile) {
      calculateFileDiff(updated, rightFile);
    }
  }, [leftFile, rightFile, calculateFileDiff]);

  const handleRightTextChange = useCallback(async (newText: string) => {
    if (!rightFile) return;
    const updated = { ...rightFile, content: newText, size: newText.length };
    setRightFile(updated);
    if (leftFile) {
      calculateFileDiff(leftFile, updated);
    }
  }, [leftFile, rightFile, calculateFileDiff]);

  // ── Swap sides ────────────────────────────────────────────────────────────
  async function handleSwap() {
    const tmpLeft = leftFile;
    const tmpRight = rightFile;
    setLeftFile(tmpRight);
    setRightFile(tmpLeft);
    if (tmpLeft && tmpRight) {
      await runFileDiff(tmpRight, tmpLeft);
    }
    addToast('Sides swapped', 'info');
  }

  // ── Reload files ──────────────────────────────────────────────────────────
  async function handleReload() {
    if (!leftFile || !rightFile) { addToast('Open both files first', 'info'); return; }
    if (!leftFile.handle || !rightFile.handle) {
      await runFileDiff(leftFile, rightFile);
      addToast('Native file selections are already up to date', 'info');
      return;
    }
    try {
      const [lFile, rFile] = await Promise.all([leftFile.handle.getFile(), rightFile.handle.getFile()]);
      const [lContent, rContent] = await Promise.all([decodeTextFile(lFile), decodeTextFile(rFile)]);
      const newLeft = { ...leftFile, content: lContent, size: lFile.size, lastModified: lFile.lastModified };
      const newRight = { ...rightFile, content: rContent, size: rFile.size, lastModified: rFile.lastModified };
      setLeftFile(newLeft);
      setRightFile(newRight);
      addToast('Files reloaded', 'success');
      await runFileDiff(newLeft, newRight);
    } catch (err: unknown) {
      addToast('Reload failed: ' + (err instanceof Error ? err.message : String(err)), 'error');
    }
  }

  const hasDiffs = diffCount > 0;
  const isStructuredComparison = !!comparisonResult && (
    comparisonResult.selectedStrategy !== 'text-line-diff' ||
    comparisonResult.errors.length > 0 ||
    comparisonResult.status === 'unsupported'
  );
  const showSync = !!leftFile && !!rightFile;
  const showInlineTools = !!inlineTools && (inlineTools.canUndo || inlineTools.canRedo);

  const updateOption = <K extends keyof ComparisonOptions>(key: K, value: ComparisonOptions[K]) => {
    setComparisonOptions(prev => ({ ...prev, [key]: value }));
  };

  // ── Menu definitions ──────────────────────────────────────────────────────
  return (
    <ErrorBoundary fallback={(error, reset) => (
      <div className="flex h-screen bg-[var(--qzl-background-strong)]">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center max-w-md">
            <div className="text-5xl mb-4">⚠️</div>
            <h2 className="text-xl font-bold text-[var(--qzl-text)] mb-2">Comparison Error</h2>
            <p className="text-[var(--qzl-text-muted)] text-sm mb-6 break-words">{error.message}</p>
            <div className="flex gap-2 justify-center">
              <Button
                onClick={reset}
                variant="primary"
                size="sm"
              >
                Try Again
              </Button>
              <Button
                onClick={() => { setLeftFile(null); setRightFile(null); setDiffOps([]); setView('empty'); }}
                variant="secondary"
                size="sm"
              >
                Reset
              </Button>
            </div>
          </div>
        </div>
      </div>
    )}>
    <div className="flex flex-col h-screen overflow-hidden">
      {/* Title bar */}
      <WorkspaceHeader
        activeHref="/files"
        title={leftFile && rightFile
          ? `${leftFile.name} ↔ ${rightFile.name} - File Compare`
          : 'File Compare'}
      />

      {/* Toolbar — Beyond Compare style */}
      <div className="workspace-toolbar flex min-h-14 items-center gap-1 px-3 border-b shrink-0 overflow-x-auto">
        {/* View filter group */}
        {!isStructuredComparison && (
          <>
            <ToolBtn icon="✱" label="All" active={diffFilter === 'all'} onClick={() => setDiffFilter('all')} title="Show all lines" />
            <ToolBtn icon="≠" label="Diffs" active={diffFilter === 'diffs'} onClick={() => setDiffFilter('diffs')} title="Show differences only" />
            <ToolBtn icon="=" label="Same" active={diffFilter === 'same'} onClick={() => setDiffFilter('same')} title="Show same lines only" />
            <ToolBtn icon="⊞" label="Context" active={diffFilter === 'context'} onClick={() => setDiffFilter('context')} title="Show differences with context" />
            <ToolBtn icon="~" label="Minor" active={showMinor} onClick={() => setShowMinor(v => !v)} title="Toggle minor (whitespace-only) differences" />
          </>
        )}
        <StrategySelector
          result={comparisonResult}
          value={comparisonStrategy}
          onChange={setComparisonStrategy}
        />

        <div className="w-px h-6 bg-[var(--qzl-border)]/40 mx-0.5" />

        {/* Rules & Format */}
        <ToolBtn icon="📋" label="Rules" active={showOptions} onClick={() => setShowOptions(v => !v)} title="Comparison rules & options" />
        <ToolBtn icon={comparisonOptions.showLineNumbers ? '✓' : ' '} label="Format" active={comparisonOptions.showLineNumbers} onClick={() => updateOption('showLineNumbers', !comparisonOptions.showLineNumbers)} title="Toggle line numbers" />

        <div className="w-px h-6 bg-[var(--qzl-border)]/40 mx-0.5" />

        {/* Copy */}
        <ToolBtn icon="→" label="Copy" onClick={() => copyFile('left', 'right')} disabled={!showSync} title="Copy left → right (Ctrl+L)" accent />
        <ToolBtn icon="←" label="Copy" onClick={() => copyFile('right', 'left')} disabled={!showSync} title="Copy right → left (Ctrl+R)" accent />

        <div className="w-px h-6 bg-[var(--qzl-border)]/40 mx-0.5" />
        <ToolBtn
          icon="×"
          label="Reset"
          onClick={() => {
            leftLoadGeneration.current++;
            rightLoadGeneration.current++;
            setLeftFile(null);
            setRightFile(null);
            leftFileRef.current = null;
            rightFileRef.current = null;
            setFileLoadStates({ left: 'empty', right: 'empty' });
            setFileIssues({});
            setDiffOps([]);
            setComparisonResult(null);
            comparisonGeneration.current++;
            setView('empty');
            setStatusMsg('Ready — select two files to compare');
          }}
          disabled={!leftFile && !rightFile}
          title="Clear both files and start a new comparison"
        />

        {showInlineTools && inlineTools && (
          <>
            <div className="w-px h-6 bg-[var(--qzl-border)]/40 mx-0.5" />
            {(inlineTools.canUndo || inlineTools.canRedo) && (
              <>
                <ToolBtn icon="↶" label="Undo" onClick={inlineTools.undo} disabled={!inlineTools.canUndo} title="Undo (Ctrl/Cmd+Z)" />
                <ToolBtn icon="↷" label="Redo" onClick={inlineTools.redo} disabled={!inlineTools.canRedo} title="Redo (Ctrl/Cmd+Y / Ctrl/Cmd+Shift+Z)" />
              </>
            )}
          </>
        )}

        <div className="w-px h-6 bg-[var(--qzl-border)]/40 mx-0.5" />

        {/* Section navigation */}
        {!isStructuredComparison && (
          <>
            <ToolBtn icon="↓" label="Next Section" onClick={() => navigateSection(1)} disabled={!hasDiffs} title="Next diff section (F8)" />
            <ToolBtn icon="↑" label="Prev Section" onClick={() => navigateSection(-1)} disabled={!hasDiffs} title="Previous diff section (F7)" />
          </>
        )}

        <div className="w-px h-6 bg-[var(--qzl-border)]/40 mx-0.5" />

        {/* Swap & Reload */}
        <ToolBtn icon="⇄" label="Swap" onClick={handleSwap} disabled={!leftFile && !rightFile} title="Swap left and right sides" />
        <ToolBtn icon="↻" label="Reload" onClick={handleReload} disabled={!leftFile || !rightFile} title="Reload files from disk (F5)" />

        {hasDiffs && (
          <>
            <div className="w-px h-6 bg-[var(--qzl-border)]/40 mx-0.5" />
            <span className="text-[11px] text-[var(--qzl-text-soft)] px-1 tabular-nums select-none whitespace-nowrap">
              {currentDiff + 1}/{diffCount} diffs • {diffSections.length} section{diffSections.length !== 1 ? 's' : ''}
            </span>
          </>
        )}

        <div className="flex-1" />

        {/* Help button */}
        <button
          onClick={() => setShowShortcuts(true)}
          title="Keyboard shortcuts (?)"
          className="w-6 h-6 flex items-center justify-center rounded bg-[var(--qzl-surface)] border border-[var(--qzl-border)]/50
                     text-[var(--qzl-text-soft)] hover:text-[var(--qzl-text)] hover:bg-[var(--qzl-surface-muted)] transition-colors text-xs font-bold ml-1"
          aria-label="Show keyboard shortcuts"
        >
          ?
        </button>
      </div>

      {/* Rules panel (flyout) */}
      {showOptions && (
        <div className="flex items-center gap-4 px-3 py-2 bg-[var(--qzl-surface)] border-b border-[var(--qzl-border)] shrink-0 text-xs">
          <div className="flex items-center gap-1.5">
            <label className="text-[var(--qzl-text-muted)] whitespace-nowrap">Whitespace:</label>
            <select
              value={comparisonOptions.ignoreWhitespace}
              onChange={(e) => updateOption('ignoreWhitespace', e.target.value as ComparisonOptions['ignoreWhitespace'])}
              className="px-1.5 py-0.5 bg-[var(--qzl-surface-muted)] text-[var(--qzl-text)] border border-[var(--qzl-border)] rounded text-xs"
            >
              <option value="none">None</option>
              <option value="trailing">Trailing</option>
              <option value="all">All</option>
              <option value="changes">Changes</option>
            </select>
          </div>
          <label className="flex items-center gap-1 text-[var(--qzl-text-muted)] cursor-pointer whitespace-nowrap">
            <input type="checkbox" checked={comparisonOptions.caseSensitive} onChange={(e) => updateOption('caseSensitive', e.target.checked)} className="accent-[var(--qzl-primary)]" />
            Case sensitive
          </label>
          <label className="flex items-center gap-1 text-[var(--qzl-text-muted)] cursor-pointer whitespace-nowrap">
            <input type="checkbox" checked={comparisonOptions.ignoreLineEndings} onChange={(e) => updateOption('ignoreLineEndings', e.target.checked)} className="accent-[var(--qzl-primary)]" />
            Ignore line endings
          </label>
          <label className="flex items-center gap-1 text-[var(--qzl-text-muted)] cursor-pointer whitespace-nowrap">
            <input type="checkbox" checked={comparisonOptions.showLineNumbers} onChange={(e) => updateOption('showLineNumbers', e.target.checked)} className="accent-[var(--qzl-primary)]" />
            Line numbers
          </label>
        </div>
      )}

      {view !== 'empty' && (
        <div className="grid shrink-0 grid-cols-1 gap-2 border-b border-[var(--qzl-border)] bg-[var(--qzl-background)] p-2 md:grid-cols-2">
          <FileDropZone
            side="left"
            label="Original file"
            compact
            file={leftFile}
            state={fileLoadStates.left}
            issue={fileIssues.left}
            onFiles={files => handleDroppedFiles('left', files)}
            onRemove={() => {
              leftLoadGeneration.current++;
              comparisonGeneration.current++;
              setLeftFile(null);
              leftFileRef.current = null;
              setFileLoadStates(prev => ({ ...prev, left: 'empty' }));
              setFileIssues(prev => ({ ...prev, left: undefined }));
              setComparisonResult(null);
              setView('empty');
            }}
          />
          <FileDropZone
            side="right"
            label="Modified file"
            compact
            file={rightFile}
            state={fileLoadStates.right}
            issue={fileIssues.right}
            onFiles={files => handleDroppedFiles('right', files)}
            onRemove={() => {
              rightLoadGeneration.current++;
              comparisonGeneration.current++;
              setRightFile(null);
              rightFileRef.current = null;
              setFileLoadStates(prev => ({ ...prev, right: 'empty' }));
              setFileIssues(prev => ({ ...prev, right: undefined }));
              setComparisonResult(null);
              setView('empty');
            }}
          />
        </div>
      )}

      {/* Main content */}
      <main
        className="flex-1 overflow-hidden flex flex-col bg-[var(--qzl-background)]"
        onDragOver={event => event.preventDefault()}
        onDrop={handleWorkspaceDrop}
      >
        {view === 'empty' && (
          <div className="h-full overflow-auto p-4 sm:p-6">
            <div className="mx-auto max-w-5xl">
              <header className="mb-5">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--qzl-primary)]">File comparison</p>
                <h1 className="mt-1 text-2xl font-bold text-[var(--qzl-text)]">Choose two files</h1>
                <p className="mt-2 text-sm text-[var(--qzl-text-muted)]">
                  Drop files anywhere, or use a drop zone below. The first file is Original and the second is Modified.
                </p>
              </header>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <FileDropZone
                  side="left"
                  label="Original File"
                  file={leftFile}
                  state={fileLoadStates.left}
                  issue={fileIssues.left}
                  onFiles={files => handleDroppedFiles('left', files)}
                  onRemove={() => {
                    leftLoadGeneration.current++;
                    comparisonGeneration.current++;
                    setLeftFile(null);
                    leftFileRef.current = null;
                    setFileLoadStates(prev => ({ ...prev, left: 'empty' }));
                    setComparisonResult(null);
                    setFileIssues(prev => ({ ...prev, left: undefined }));
                  }}
                />
                <FileDropZone
                  side="right"
                  label="Modified File"
                  file={rightFile}
                  state={fileLoadStates.right}
                  issue={fileIssues.right}
                  onFiles={files => handleDroppedFiles('right', files)}
                  onRemove={() => {
                    rightLoadGeneration.current++;
                    comparisonGeneration.current++;
                    setRightFile(null);
                    rightFileRef.current = null;
                    setFileLoadStates(prev => ({ ...prev, right: 'empty' }));
                    setComparisonResult(null);
                    setFileIssues(prev => ({ ...prev, right: undefined }));
                  }}
                />
              </div>
              {(fileLoadStates.left === 'loaded' || fileLoadStates.right === 'loaded') && (
                <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {leftFile && fileLoadStates.left === 'loaded' && (
                    <section className="min-h-[220px] overflow-hidden rounded-xl border border-[var(--qzl-border)] bg-[var(--qzl-surface)]">
                      <h2 className="border-b border-[var(--qzl-border)] px-3 py-2 text-xs font-bold text-[var(--qzl-text)]">
                        Original preview · {detectContentType(leftFile.content, leftFile.name, leftFile.mimeType).type}
                      </h2>
                      <pre className="max-h-[360px] overflow-auto p-3 font-mono text-xs leading-5 text-[var(--qzl-text-soft)]">{leftFile.content || 'This file is empty.'}</pre>
                    </section>
                  )}
                  {rightFile && fileLoadStates.right === 'loaded' && (
                    <section className="min-h-[220px] overflow-hidden rounded-xl border border-[var(--qzl-border)] bg-[var(--qzl-surface)]">
                      <h2 className="border-b border-[var(--qzl-border)] px-3 py-2 text-xs font-bold text-[var(--qzl-text)]">
                        Modified preview · {detectContentType(rightFile.content, rightFile.name, rightFile.mimeType).type}
                      </h2>
                      <pre className="max-h-[360px] overflow-auto p-3 font-mono text-xs leading-5 text-[var(--qzl-text-soft)]">{rightFile.content || 'This file is empty.'}</pre>
                    </section>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
        {view === 'loading' && <LoadingView />}
        {view === 'diff' && isStructuredComparison && comparisonResult && leftFile && rightFile && (
          <StructuredComparisonView
            leftText={leftFile.content}
            rightText={rightFile.content}
            leftTitle={leftFile.name}
            rightTitle={rightFile.name}
            result={comparisonResult}
            structuredOptions={structuredOptions}
            lineOps={diffOps}
            onLeftChange={handleLeftTextChange}
            onRightChange={handleRightTextChange}
            onStructuredOptionsChange={setStructuredOptions}
            onTextDiff={() => setComparisonStrategy('text-line-diff')}
          />
        )}
        {view === 'diff' && useTextCompareView && leftFile && rightFile && !isStructuredComparison && (
          <TextCompareView
            ops={filteredOps}
            leftText={leftFile.content}
            rightText={rightFile.content}
            leftPath={leftFile.name}
            rightPath={rightFile.name}
            onLeftChange={handleLeftTextChange}
            onRightChange={handleRightTextChange}
            onSaveLeft={() => saveFile('left')}
            onSaveRight={() => saveFile('right')}
            onLoadLeft={() => openFile('left')}
            onLoadRight={() => openFile('right')}
            fsApiSupported={fsApiSupported}
            onToolStateChange={setInlineTools}
          />
        )}
        {view === 'diff' && !useTextCompareView && (
          <FileDiffView
            ref={fileDiffRef}
            ops={filteredOps}
            onDiffElementsChange={setDiffCount}
          />
        )}
      </main>

      {/* Status bar */}
      <footer className="workspace-status flex justify-between items-center h-9 px-4 border-t text-xs shrink-0 font-medium">
        <span className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[var(--qzl-primary)] text-white text-[9px] font-bold">i</span>
          <span>{statusMsg}</span>
        </span>
        <div className="flex items-center gap-4">
          {statusRight && <span className="text-[var(--qzl-text-soft)] text-[11px]">{statusRight}</span>}
          {diffFilter !== 'all' && <span className="text-[var(--qzl-primary)] text-[11px]">Filter: {diffFilter}</span>}
        </div>
      </footer>

      <Toast toasts={toasts} onRemove={removeToast} />

      {/* Keyboard shortcuts modal */}
      {showShortcuts && <KeyboardShortcutsModal mode="file" onClose={() => setShowShortcuts(false)} />}

      {/* About dialog */}
      {showAbout && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60" onClick={() => setShowAbout(false)}>
          <div className="bg-[var(--qzl-surface)] border border-[var(--qzl-border)] rounded-xl shadow-2xl p-6 max-w-sm text-center" onClick={e => e.stopPropagation()}>
            <div className="text-5xl mb-3">⚖️</div>
            <h2 className="text-xl font-bold text-[var(--qzl-text)] mb-1">QZL Compare</h2>
            <p className="text-sm text-[var(--qzl-text-muted)] mb-2">Version 0.1.0</p>
            <p className="text-xs text-[var(--qzl-text-soft)] mb-4">Free browser-based file &amp; folder comparison tool.<br/>All processing happens locally — files are never uploaded.</p>
            <Button onClick={() => setShowAbout(false)} variant="primary" size="sm">Close</Button>
          </div>
        </div>
      )}
    </div>
    </ErrorBoundary>
  );
}

function tick() {
  return new Promise<void>(resolve => setTimeout(resolve, 0));
}

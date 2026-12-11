'use client';

import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { Button } from '@qzlcorp/react';
import type { DiffOp, ToastMessage, ComparisonOptions, CanonicalComparisonResult } from '@/types';
import { compareContent, computeLineDiff, decodeTextFile } from '@/lib/diff';
import type { StructuredCompareOptions } from '@/services/diffEngine';
import { countLines } from '@/lib/formatters';
import { isMinorDiff } from '@/lib/utils';
import TextCompareView from '@/components/TextCompareView';
import type { InlineDiffToolState } from '@/components/InlineDiffEditor';
import ToolBtn from '@/components/ToolBtn';
import Toast from '@/components/Toast';
import KeyboardShortcutsModal from '@/components/KeyboardShortcutsModal';
import ErrorBoundary from '@/components/ErrorBoundary';
import WorkspaceHeader from '@/components/WorkspaceHeader';
import StructuredComparisonView from '@/components/StructuredComparisonView';
import StrategySelector from '@/components/StrategySelector';
import { trackAnalyticsEvent } from '@/lib/analytics';

type DiffFilter = 'all' | 'diffs' | 'same' | 'context';

let toastId = 0;

const DEFAULT_LEFT_TITLE = 'Untitled 1';
const DEFAULT_RIGHT_TITLE = 'Untitled 2';

export default function TextComparePage() {
  useEffect(() => {
    trackAnalyticsEvent('tool_open', { tool_type: 'text' });
  }, []);

  const [leftText, setLeftText]   = useState('');
  const [rightText, setRightText] = useState('');
  const [leftTitle, setLeftTitle]   = useState(DEFAULT_LEFT_TITLE);
  const [rightTitle, setRightTitle] = useState(DEFAULT_RIGHT_TITLE);
  const textRef = useRef({ left: '', right: '' });
  const diffTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [diffOps, setDiffOps]         = useState<DiffOp[]>([]);
  const [diffCount, setDiffCount]     = useState(0);
  const [currentDiff, setCurrentDiff] = useState(-1);
  const [diffFilter, setDiffFilter]   = useState<DiffFilter>('all');
  const [comparisonStrategy, setComparisonStrategy] = useState('auto');
  const [comparisonResult, setComparisonResult] = useState<CanonicalComparisonResult | null>(null);
  const [structuredOptions, setStructuredOptions] = useState<StructuredCompareOptions>({});
  const [showMinor, setShowMinor]     = useState(true);
  const [comparisonOptions, setComparisonOptions] = useState<ComparisonOptions>({
    ignoreWhitespace: 'none',
    caseSensitive: true,
    ignoreLineEndings: false,
    showLineNumbers: true,
  });

  const [statusMsg, setStatusMsg]     = useState('Ready — paste or type text to compare');
  const [statusRight, setStatusRight] = useState('');
  const [toasts, setToasts]           = useState<ToastMessage[]>([]);
  const [showOptions, setShowOptions] = useState(false);
  const [showAbout, setShowAbout]     = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [inlineTools, setInlineTools] = useState<InlineDiffToolState | null>(null);

  const [fsApiSupported, setFsApiSupported] = useState(false);
  useEffect(() => { setFsApiSupported('showOpenFilePicker' in window); }, []);

  // ── Filtered ops ──────────────────────────────────────────────────────────
  const filteredOps = useMemo(() => {
    let ops = diffOps;
    if (!showMinor) {
      ops = ops.map(op =>
        isMinorDiff(op)
          ? { ...op, type: 'equal' as const, leftLine: op.leftLine || op.rightLine, rightLine: op.rightLine || op.leftLine }
          : op
      );
    }
    if (diffFilter === 'all') return ops;
    if (diffFilter === 'diffs') return ops.filter(op => op.type !== 'equal');
    if (diffFilter === 'same')  return ops.filter(op => op.type === 'equal');
    // context: diffs + 3 surrounding lines
    const contextLines = 3;
    const keep = new Set<number>();
    ops.forEach((op, i) => {
      if (op.type !== 'equal') {
        for (let j = Math.max(0, i - contextLines); j <= Math.min(ops.length - 1, i + contextLines); j++)
          keep.add(j);
      }
    });
    return ops.filter((_, i) => keep.has(i));
  }, [diffOps, diffFilter, showMinor]);

  // ── Diff sections (groups of consecutive non-equal ops) ───────────────────
  const diffSections = useMemo(() => {
    const sections: number[] = [];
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
      return next;
    });
  }, [diffCount]);

  const navigateSection = useCallback((direction: 1 | -1) => {
    if (diffSections.length === 0) return;
    let sectionIdx = 0;
    for (let i = 0; i < diffSections.length; i++) {
      if (diffSections[i] <= currentDiff) sectionIdx = i;
    }
    const nextIdx = direction === 1
      ? Math.min(sectionIdx + 1, diffSections.length - 1)
      : Math.max(sectionIdx - 1, 0);
    setCurrentDiff(diffSections[nextIdx]);
  }, [diffSections, currentDiff]);

  // ── Keyboard shortcuts ────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'F7') { e.preventDefault(); navigateDiff(-1); }
      if (e.key === 'F8') { e.preventDefault(); navigateDiff(+1); }
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = (e.target as HTMLElement).tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') setShowShortcuts(v => !v);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [navigateDiff]);

  // ── Compute diff (debounced) ──────────────────────────────────────────────
  const runTextDiff = useCallback((left: string, right: string, opts = comparisonOptions) => {
    if (!left && !right) {
      setDiffOps([]);
      setDiffCount(0);
      setComparisonResult(null);
      setStatusMsg('Ready — paste or type text to compare');
      setStatusRight('');
      return;
    }
    const result = compareContent(left, right, {
      strategy: comparisonStrategy,
      leftName: leftTitle,
      rightName: rightTitle,
      lineOptions: opts,
      structuredOptions,
    });
    setComparisonResult(result);
    const needsSpecializedView =
      result.selectedStrategy !== 'text-line-diff' || result.errors.length > 0 || result.status === 'unsupported';
    if (needsSpecializedView) {
      setDiffOps([]);
      setDiffCount(result.summary.differenceCount);
      setStatusMsg(result.errors[0] ?? (result.status === 'identical'
        ? 'Structures are identical'
        : result.status === 'unsupported'
          ? 'Comparison is unavailable for this input'
          : `${result.summary.differenceCount} structural difference${result.summary.differenceCount === 1 ? '' : 's'} found`));
      setStatusRight(result.selectedStrategy);
      return;
    }
    const ops = computeLineDiff(left, right, opts);
    const diffs = result.summary.differenceCount;
    setDiffOps(ops);
    setDiffCount(diffs);
    setStatusMsg(result.warnings[0] ?? `${diffs} difference${diffs !== 1 ? 's' : ''} found`);
    setStatusRight(`${result.detectedTypes.join(' / ')} · ${countLines(left)} / ${countLines(right)} lines`);
    trackAnalyticsEvent('comparison_completed', {
      tool_type: 'text',
      success: true,
      difference_count: diffs,
    });
  }, [comparisonOptions, comparisonStrategy, leftTitle, rightTitle, structuredOptions]);

  const scheduleTextDiff = useCallback((left: string, right: string) => {
    if (diffTimer.current) clearTimeout(diffTimer.current);
    diffTimer.current = setTimeout(() => runTextDiff(left, right), 300);
  }, [runTextDiff]);

  // ── Text change handlers ──────────────────────────────────────────────────
  const handleLeftChange = useCallback((text: string) => {
    setLeftText(text);
    textRef.current.left = text;
    scheduleTextDiff(text, textRef.current.right);
  }, [scheduleTextDiff]);

  const handleRightChange = useCallback((text: string) => {
    setRightText(text);
    textRef.current.right = text;
    scheduleTextDiff(textRef.current.left, text);
  }, [scheduleTextDiff]);

  // ── Re-run when comparison strategy or options change ──────────────────────
  const optionsRef = useRef({ comparisonOptions, comparisonStrategy, structuredOptions });
  useEffect(() => {
    const previous = optionsRef.current;
    if (
      previous.comparisonOptions !== comparisonOptions ||
      previous.comparisonStrategy !== comparisonStrategy ||
      previous.structuredOptions !== structuredOptions
    ) {
      optionsRef.current = { comparisonOptions, comparisonStrategy, structuredOptions };
      runTextDiff(textRef.current.left, textRef.current.right, comparisonOptions);
    }
  }, [comparisonOptions, comparisonStrategy, structuredOptions, runTextDiff]);

  const updateOption = <K extends keyof ComparisonOptions>(key: K, value: ComparisonOptions[K]) => {
    setComparisonOptions(prev => ({ ...prev, [key]: value }));
  };

  // ── File I/O ──────────────────────────────────────────────────────────────
  async function loadFromFile(side: 'left' | 'right') {
    if (!fsApiSupported) return;
    try {
      const [handle] = await window.showOpenFilePicker({ multiple: false });
      const file = await handle.getFile();
      const content = await decodeTextFile(file);
      if (side === 'left') {
        handleLeftChange(content);
        setLeftTitle(file.name);
      } else {
        handleRightChange(content);
        setRightTitle(file.name);
      }
      addToast(`Loaded ${file.name}`, 'success');
    } catch (err: unknown) {
      if (err instanceof Error && err.name !== 'AbortError')
        addToast('Could not load file: ' + err.message, 'error');
    }
  }

  async function saveToFile(side: 'left' | 'right') {
    if (!fsApiSupported) return;
    const content = side === 'left' ? leftText : rightText;
    const suggested = side === 'left' ? leftTitle : rightTitle;
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: suggested.endsWith('.txt') ? suggested : suggested + '.txt',
        types: [{ description: 'Text files', accept: { 'text/plain': ['.txt', '.md', '.log', '.csv'] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(content);
      await writable.close();
      const name = (await handle.getFile()).name;
      if (side === 'left') setLeftTitle(name);
      else setRightTitle(name);
      addToast(`Saved as ${name}`, 'success');
    } catch (err: unknown) {
      if (err instanceof Error && err.name !== 'AbortError')
        addToast('Save failed: ' + err.message, 'error');
    }
  }

  // ── Swap sides ────────────────────────────────────────────────────────────
  function handleSwap() {
    const tmpLeft  = textRef.current.left;
    const tmpRight = textRef.current.right;
    const tmpTitleL = leftTitle;
    const tmpTitleR = rightTitle;
    setLeftText(tmpRight);
    setRightText(tmpLeft);
    setLeftTitle(tmpTitleR);
    setRightTitle(tmpTitleL);
    textRef.current.left  = tmpRight;
    textRef.current.right = tmpLeft;
    runTextDiff(tmpRight, tmpLeft);
    addToast('Sides swapped', 'info');
  }

  // ── Clear ─────────────────────────────────────────────────────────────────
  function handleClear() {
    setLeftText('');
    setRightText('');
    setLeftTitle(DEFAULT_LEFT_TITLE);
    setRightTitle(DEFAULT_RIGHT_TITLE);
    textRef.current.left  = '';
    textRef.current.right = '';
    setDiffOps([]);
    setDiffCount(0);
    setComparisonResult(null);
    setStatusMsg('Ready — paste or type text to compare');
    setStatusRight('');
    addToast('Cleared', 'info');
  }

  const hasDiffs = diffCount > 0;
  const showStructuredResult = !!comparisonResult && (
    comparisonResult.selectedStrategy !== 'text-line-diff' ||
    comparisonResult.errors.length > 0 ||
    comparisonResult.status === 'unsupported'
  );
  const showInlineTools = !!inlineTools && (inlineTools.canUndo || inlineTools.canRedo);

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
                onClick={() => { setLeftText(''); setRightText(''); setDiffOps([]); }}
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
        activeHref="/text"
        title={leftText || rightText
          ? `${leftTitle} ↔ ${rightTitle} - Text Compare`
          : 'Text Compare'}
      />

      {/* Toolbar */}
      <div className="workspace-toolbar flex min-h-14 items-center gap-1 px-3 border-b shrink-0 overflow-x-auto">
        <StrategySelector
          result={comparisonResult}
          value={comparisonStrategy}
          onChange={setComparisonStrategy}
        />
        <div className="w-px h-6 bg-[var(--qzl-border)]/40 mx-0.5" />
        {/* View filter */}
        <ToolBtn icon="✱" label="All"     active={diffFilter === 'all'}     onClick={() => setDiffFilter('all')}     title="Show all lines" />
        <ToolBtn icon="≠" label="Diffs"   active={diffFilter === 'diffs'}   onClick={() => setDiffFilter('diffs')}   title="Show differences only" />
        <ToolBtn icon="=" label="Same"    active={diffFilter === 'same'}    onClick={() => setDiffFilter('same')}    title="Show same lines only" />
        <ToolBtn icon="⊞" label="Context" active={diffFilter === 'context'} onClick={() => setDiffFilter('context')} title="Show differences with context" />
        <ToolBtn icon="~" label="Minor"   active={showMinor} onClick={() => setShowMinor(v => !v)} title="Toggle minor (whitespace-only) differences" />

        <div className="w-px h-6 bg-[var(--qzl-border)]/40 mx-0.5" />

        {/* Rules & Format */}
        <ToolBtn icon="📋" label="Rules"  active={showOptions} onClick={() => setShowOptions(v => !v)} title="Comparison rules & options" />
        <ToolBtn icon={comparisonOptions.showLineNumbers ? '✓' : ' '} label="Format" active={comparisonOptions.showLineNumbers} onClick={() => updateOption('showLineNumbers', !comparisonOptions.showLineNumbers)} title="Toggle line numbers" />

        <div className="w-px h-6 bg-[var(--qzl-border)]/40 mx-0.5" />

        {/* Copy */}
        <ToolBtn icon="→" label="Copy" onClick={() => { handleRightChange(textRef.current.left);  addToast('Copied left → right', 'success'); }} disabled={!leftText}  title="Copy left → right (Ctrl+L)" accent />
        <ToolBtn icon="←" label="Copy" onClick={() => { handleLeftChange(textRef.current.right);  addToast('Copied right → left', 'success'); }} disabled={!rightText} title="Copy right → left (Ctrl+R)" accent />

        <div className="w-px h-6 bg-[var(--qzl-border)]/40 mx-0.5" />
        <ToolBtn icon="×" label="Reset" onClick={handleClear} disabled={!leftText && !rightText} title="Clear both sides and start a new comparison" />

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
        <ToolBtn icon="↓" label="Next Section" onClick={() => navigateSection(1)}  disabled={!hasDiffs} title="Next diff section (F8)" />
        <ToolBtn icon="↑" label="Prev Section" onClick={() => navigateSection(-1)} disabled={!hasDiffs} title="Previous diff section (F7)" />

        <div className="w-px h-6 bg-[var(--qzl-border)]/40 mx-0.5" />

        {/* Swap & Clear */}
        <ToolBtn icon="⇄" label="Swap"  onClick={handleSwap}  disabled={!leftText && !rightText} title="Swap left and right sides" />
        <ToolBtn icon="🗑" label="Clear" onClick={handleClear} title="Clear both sides" />

        {hasDiffs && (
          <>
            <div className="w-px h-6 bg-[var(--qzl-border)]/40 mx-0.5" />
            <span className="text-[11px] text-[var(--qzl-text-soft)] px-1 tabular-nums select-none whitespace-nowrap">
              {diffCount} diff{diffCount !== 1 ? 's' : ''} • {diffSections.length} section{diffSections.length !== 1 ? 's' : ''}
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
              onChange={e => updateOption('ignoreWhitespace', e.target.value as ComparisonOptions['ignoreWhitespace'])}
              className="px-1.5 py-0.5 bg-[var(--qzl-surface-muted)] text-[var(--qzl-text)] border border-[var(--qzl-border)] rounded text-xs"
            >
              <option value="none">None</option>
              <option value="trailing">Trailing</option>
              <option value="all">All</option>
              <option value="changes">Changes</option>
            </select>
          </div>
          <label className="flex items-center gap-1 text-[var(--qzl-text-muted)] cursor-pointer whitespace-nowrap">
            <input type="checkbox" checked={comparisonOptions.caseSensitive}    onChange={e => updateOption('caseSensitive',    e.target.checked)} className="accent-[var(--qzl-primary)]" />
            Case sensitive
          </label>
          <label className="flex items-center gap-1 text-[var(--qzl-text-muted)] cursor-pointer whitespace-nowrap">
            <input type="checkbox" checked={comparisonOptions.ignoreLineEndings} onChange={e => updateOption('ignoreLineEndings', e.target.checked)} className="accent-[var(--qzl-primary)]" />
            Ignore line endings
          </label>
          <label className="flex items-center gap-1 text-[var(--qzl-text-muted)] cursor-pointer whitespace-nowrap">
            <input type="checkbox" checked={comparisonOptions.showLineNumbers}  onChange={e => updateOption('showLineNumbers',  e.target.checked)} className="accent-[var(--qzl-primary)]" />
            Line numbers
          </label>
        </div>
      )}

      {/* Main content: always show editor + diff view */}
      <main className="flex-1 overflow-hidden flex flex-col bg-[var(--qzl-background)]">
        {showStructuredResult && comparisonResult ? (
          <StructuredComparisonView
            leftText={leftText}
            rightText={rightText}
            leftTitle={leftTitle}
            rightTitle={rightTitle}
            result={comparisonResult}
            structuredOptions={structuredOptions}
            lineOps={diffOps}
            onLeftChange={handleLeftChange}
            onRightChange={handleRightChange}
            onStructuredOptionsChange={setStructuredOptions}
            onTextDiff={() => setComparisonStrategy('text-line-diff')}
          />
        ) : (
          <TextCompareView
            ops={filteredOps}
            leftText={leftText}
            rightText={rightText}
            leftPath={leftTitle}
            rightPath={rightTitle}
            onLeftChange={handleLeftChange}
            onRightChange={handleRightChange}
            onSaveLeft={() => saveToFile('left')}
            onSaveRight={() => saveToFile('right')}
            onLoadLeft={() => loadFromFile('left')}
            onLoadRight={() => loadFromFile('right')}
            fsApiSupported={fsApiSupported}
            onToolStateChange={setInlineTools}
            defaultShowEditors={true}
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
      {showShortcuts && <KeyboardShortcutsModal mode="text" onClose={() => setShowShortcuts(false)} />}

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

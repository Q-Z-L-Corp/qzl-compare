'use client';

import { useEffect, useRef, useState } from 'react';
import type { CanonicalComparisonResult, DiffOp } from '@/types';
import type { StructuredCompareOptions } from '@/services/diffEngine';

interface StructuredComparisonViewProps {
  leftText: string;
  rightText: string;
  leftTitle: string;
  rightTitle: string;
  result: CanonicalComparisonResult;
  structuredOptions: StructuredCompareOptions;
  lineOps: DiffOp[];
  onLeftChange: (text: string) => void;
  onRightChange: (text: string) => void;
  onStructuredOptionsChange: (options: StructuredCompareOptions) => void;
  onTextDiff: () => void;
}

function formatValue(value: unknown): string {
  if (value === undefined) return '—';
  if (typeof value === 'string') return value;
  return JSON.stringify(value, null, 2) ?? String(value);
}

function labelForType(type: string): string {
  return type.replaceAll('-', ' ');
}

function lineExcerpt(value: unknown): string {
  if (typeof value !== 'string') return formatValue(value);
  const lines = value.split(/\r?\n/);
  return lines.length > 8 ? `${lines.slice(0, 8).join('\n')}\n…` : value;
}

export default function StructuredComparisonView({
  leftText,
  rightText,
  leftTitle,
  rightTitle,
  result,
  structuredOptions,
  lineOps,
  onLeftChange,
  onRightChange,
  onStructuredOptionsChange,
  onTextDiff,
}: StructuredComparisonViewProps) {
  const [navigation, setNavigation] = useState({ comparisonId: result.comparisonId, index: 0 });
  const activeDifference = navigation.comparisonId === result.comparisonId ? navigation.index : 0;
  const differenceRefs = useRef<Array<HTMLElement | null>>([]);
  const isCsv = result.selectedStrategy === 'csv-structural';
  const isJson = result.selectedStrategy === 'json-structural';
  const isXml = result.selectedStrategy === 'xml-structural';
  const isCode = result.selectedStrategy === 'javascript-ast' || result.selectedStrategy === 'typescript-ast';

  useEffect(() => {
    differenceRefs.current[activeDifference]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [activeDifference, result.comparisonId]);

  return (
    <div className="grid h-full min-h-0 grid-cols-1 overflow-auto xl:grid-cols-[minmax(0,1.3fr)_minmax(320px,0.7fr)]">
      <div className="grid min-h-[480px] grid-cols-1 border-b border-[var(--qzl-border)] lg:grid-cols-2 xl:border-b-0 xl:border-r">
        <label className="flex min-h-[240px] flex-col border-b border-[var(--qzl-border)] lg:border-b-0 lg:border-r">
          <span className="border-b border-[var(--qzl-border)] px-4 py-2 text-xs font-bold text-[var(--qzl-text-muted)]">
            Original · {leftTitle}
          </span>
          <textarea
            value={leftText}
            onChange={event => onLeftChange(event.target.value)}
            spellCheck={false}
            aria-label="Original content"
            className="min-h-[240px] flex-1 resize-none bg-[var(--qzl-background)] p-4 font-mono text-xs leading-5 text-[var(--qzl-text)] outline-none"
          />
        </label>
        <label className="flex min-h-[240px] flex-col">
          <span className="border-b border-[var(--qzl-border)] px-4 py-2 text-xs font-bold text-[var(--qzl-text-muted)]">
            Modified · {rightTitle}
          </span>
          <textarea
            value={rightText}
            onChange={event => onRightChange(event.target.value)}
            spellCheck={false}
            aria-label="Modified content"
            className="min-h-[240px] flex-1 resize-none bg-[var(--qzl-background)] p-4 font-mono text-xs leading-5 text-[var(--qzl-text)] outline-none"
          />
        </label>
      </div>

      <aside className="min-h-[360px] overflow-auto bg-[var(--qzl-background-strong)]" aria-label="Comparison results">
        <div className="sticky top-0 z-10 border-b border-[var(--qzl-border)] bg-[var(--qzl-background-strong)] px-4 py-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[var(--qzl-text)]">
                {isCode ? 'Code structure changes' : 'Structured differences'}
              </h2>
              <p className="mt-1 text-xs text-[var(--qzl-text-muted)]">
                {result.status === 'error'
                  ? 'Input could not be parsed'
                  : result.status === 'unsupported'
                    ? 'This input needs a different comparison workflow'
                    : `${result.summary.differenceCount} difference${result.summary.differenceCount === 1 ? '' : 's'}`}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {result.differences.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setNavigation({ comparisonId: result.comparisonId, index: Math.max(0, activeDifference - 1) })}
                    disabled={activeDifference === 0}
                    className="rounded border border-[var(--qzl-border)] px-1.5 py-1 text-[10px] text-[var(--qzl-text-muted)] disabled:opacity-40"
                    aria-label="Previous structured difference"
                  >
                    Previous
                  </button>
                  <span className="px-1 text-[10px] tabular-nums text-[var(--qzl-text-muted)]" aria-live="polite">
                    {activeDifference + 1}/{result.differences.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setNavigation({ comparisonId: result.comparisonId, index: Math.min(result.differences.length - 1, activeDifference + 1) })}
                    disabled={activeDifference >= result.differences.length - 1}
                    className="rounded border border-[var(--qzl-border)] px-1.5 py-1 text-[10px] text-[var(--qzl-text-muted)] disabled:opacity-40"
                    aria-label="Next structured difference"
                  >
                    Next
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onTextDiff}
                className="rounded-md border border-[var(--qzl-border)] px-2 py-1 text-[10px] font-semibold text-[var(--qzl-text-muted)] hover:text-[var(--qzl-text)]"
              >
                {isCode ? 'View line diff' : 'Raw text diff'}
              </button>
            </div>
          </div>

          {(isCsv || isJson || isXml) && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-[var(--qzl-text-muted)]">
              {isCsv && (
                <>
                  <label className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={!!structuredOptions.csvIgnoreRowOrder}
                      disabled={!!structuredOptions.csvKeyColumn}
                      onChange={event => onStructuredOptionsChange({
                        ...structuredOptions,
                        csvIgnoreRowOrder: event.target.checked,
                      })}
                    />
                    Ignore row order
                  </label>
                  <label className="flex items-center gap-1">
                    Match key
                    <input
                      value={structuredOptions.csvKeyColumn ?? ''}
                      onChange={event => onStructuredOptionsChange({
                        ...structuredOptions,
                        csvKeyColumn: event.target.value || undefined,
                        csvIgnoreRowOrder: false,
                      })}
                      placeholder="Column name"
                      className="w-24 rounded border border-[var(--qzl-border)] bg-[var(--qzl-background)] px-1.5 py-0.5"
                    />
                  </label>
                </>
              )}
              {isJson && (
                <label className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={!!structuredOptions.arrayOrderInsensitive}
                    onChange={event => onStructuredOptionsChange({
                      ...structuredOptions,
                      arrayOrderInsensitive: event.target.checked,
                    })}
                  />
                  Ignore array order
                </label>
              )}
              {isXml && (
                <label className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={!!structuredOptions.ignoreXmlWhitespace}
                    onChange={event => onStructuredOptionsChange({
                      ...structuredOptions,
                      ignoreXmlWhitespace: event.target.checked,
                    })}
                  />
                  Ignore formatting whitespace
                </label>
              )}
            </div>
          )}
        </div>

        {result.errors.map((error, index) => (
          <p key={`${index}-${error}`} className="mx-4 mt-3 rounded-lg border border-[var(--qzl-danger-border)] bg-[var(--qzl-danger-subtle)] px-3 py-2 text-xs text-[var(--qzl-danger)]">
            {error}
          </p>
        ))}
        {result.warnings.map((warning, index) => (
          <p key={`${index}-${warning}`} className="mx-4 mt-3 rounded-lg border border-[var(--qzl-border)] bg-[var(--qzl-surface)] px-3 py-2 text-xs text-[var(--qzl-text-muted)]">
            {warning}
          </p>
        ))}
        {result.status === 'identical' && (
          <p className="px-4 py-5 text-sm text-[var(--qzl-success)]">The detected structures are identical.</p>
        )}
        {result.status === 'unsupported' && (
          <p className="px-4 py-5 text-sm text-[var(--qzl-text-muted)]">{result.limitations.join(' ')}</p>
        )}
        {result.differences.map((difference, index) => (
          <article
            key={difference.id}
            ref={element => { differenceRefs.current[index] = element; }}
            aria-current={activeDifference === index ? 'true' : undefined}
            className={`border-b border-[var(--qzl-border)] px-4 py-3 ${activeDifference === index ? 'bg-[var(--qzl-primary-subtle)]/40' : ''}`}
          >
            <div className="flex items-start justify-between gap-3">
              <code className="break-all text-xs font-bold text-[var(--qzl-primary)]">
                {difference.path ?? '—'}
                {(difference.leftLine || difference.rightLine) && (
                  <span className="ml-2 font-normal text-[var(--qzl-text-muted)]">
                    {difference.leftLine ? `Original line ${difference.leftLine}` : ''}
                    {difference.leftLine && difference.rightLine ? ' · ' : ''}
                    {difference.rightLine ? `Modified line ${difference.rightLine}` : ''}
                  </span>
                )}
              </code>
              <span className="shrink-0 rounded-full border border-[var(--qzl-border)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--qzl-text-muted)]">
                {labelForType(difference.type)}
              </span>
            </div>
            {(difference.originalValue !== undefined || difference.modifiedValue !== undefined) && (
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px]">
                <dt className="text-[var(--qzl-text-muted)]">Original</dt>
                <dd className="max-h-28 overflow-auto whitespace-pre-wrap break-all font-mono text-[var(--qzl-danger)]">
                  {lineExcerpt(difference.originalValue) || '—'}
                </dd>
                <dt className="text-[var(--qzl-text-muted)]">Modified</dt>
                <dd className="max-h-28 overflow-auto whitespace-pre-wrap break-all font-mono text-[var(--qzl-success)]">
                  {lineExcerpt(difference.modifiedValue) || '—'}
                </dd>
              </dl>
            )}
          </article>
        ))}
        <p className="px-4 py-3 text-[10px] text-[var(--qzl-text-soft)]">
          Capabilities: {result.capabilities.join(', ')}.
          {result.limitations.length > 0 ? ` Limitations: ${result.limitations.join(' ')}` : ''}
        </p>
        {isCode && lineOps.length > 0 && (
          <p className="px-4 pb-4 text-[10px] text-[var(--qzl-text-soft)]">
            The line diff is also available by switching to the Text line diff strategy.
          </p>
        )}
      </aside>
    </div>
  );
}

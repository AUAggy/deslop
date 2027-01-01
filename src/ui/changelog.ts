import * as vscode from 'vscode';
import type { ChangeEntry, DocumentType } from '../types';
import type { AppliedSelectionSummary } from '../review/patch';

let channel: vscode.OutputChannel | undefined;
interface ExplanationSnapshot {
  changes: ChangeEntry[];
  label?: string;
  summary?: AppliedSelectionSummary;
}
let last: ExplanationSnapshot | undefined;

export function getChannel(): vscode.OutputChannel {
  if (!channel) { channel = vscode.window.createOutputChannel('DeSlop: Changes'); }
  return channel;
}

/** Remember the last applied result without forcing a panel open by default. */
export function logChanges(
  changes: ChangeEntry[],
  docType?: DocumentType,
  options: { show?: boolean; summary?: AppliedSelectionSummary } = {},
): void {
  last = { changes: changes.map(change => ({ ...change })), label: docType, summary: options.summary };
  if (options.show) { showChangelog(); }
}

function render(snapshot: ExplanationSnapshot, heading: string): void {
  const ch = getChannel();
  ch.clear();
  ch.appendLine(heading);
  if (snapshot.label) { ch.appendLine(snapshot.label); }
  ch.appendLine('The model wrote these notes about the full rewrite. They may be incomplete.');
  if (snapshot.summary) {
    const summary = snapshot.summary;
    ch.appendLine(`Applied ${summary.selectedGroups} of ${summary.totalGroups} changes.`);
    if (!summary.fullRewrite) {
      ch.appendLine('Some notes may describe changes you left out.');
    }
  }
  if (snapshot.changes.length === 0) {
    ch.appendLine('The model gave no notes.');
  } else {
    for (const change of snapshot.changes) { ch.appendLine(`• ${change.pattern}: ${change.action}`); }
  }
  ch.show(true);
}

/** Explicit pre-acceptance action, without overwriting the last applied result. */
export function showReviewChanges(changes: ChangeEntry[], metadataLabel?: string): void {
  render({ changes, label: metadataLabel }, 'Changes in this review');
}

export function showChangelog(): void {
  if (last) { render(last, 'Last applied rewrite'); }
  else {
    const ch = getChannel();
    ch.clear();
    ch.appendLine('No rewrite has been applied in this session.');
    ch.show(true);
  }
}

export function disposeChannel(): void {
  channel?.dispose();
  channel = undefined;
  last = undefined;
}

export function initChannel(context: vscode.ExtensionContext): void {
  context.subscriptions.push({ dispose: disposeChannel });
}

import * as vscode from 'vscode';
import * as crypto from 'crypto';
import type { ChangeEntry } from '../types';
import {
  AppliedSelectionSummary, Composition, ReviewPatch, composeReviewPatch, createReviewPatch, validateComposedText,
} from '../review/patch';
import { showReviewChanges } from './changelog';

export interface ReviewMetadata {
  documentType?: string;
  provider?: string;
  model?: string;
  preferences?: { preservePunctuationStyle?: boolean; preserveParagraphListStructure?: boolean };
}
export interface ReviewRequest {
  original: string;
  rewritten: string;
  changes?: ChangeEntry[];
  metadata?: ReviewMetadata;
  operationId?: string;
}
export type ReviewResult = { kind: 'apply'; text: string; summary: AppliedSelectionSummary } | { kind: 'discard' };

type ReviewAction = 'applySelected' | 'acceptAll' | 'discard' | 'return' | 'selectGroups' |
  'selectAll' | 'selectNone' | 'showChanges' | 'showFullProposal' | 'copyResult';
const actions: ReviewAction[] = ['applySelected', 'acceptAll', 'discard', 'return', 'selectGroups',
  'selectAll', 'selectNone', 'showChanges', 'showFullProposal', 'copyResult'];
const scheme = 'deslop-review';
const contents = new Map<string, string>();
let changed: vscode.EventEmitter<vscode.Uri> | undefined;
let active: ReviewSession | undefined;
let registered = false;

/** Register once at activation, never transiently per review. */
export function registerReviewCommands(context: vscode.ExtensionContext): void {
  if (registered) { return; }
  registered = true;
  changed = new vscode.EventEmitter<vscode.Uri>();
  context.subscriptions.push(changed, vscode.workspace.registerTextDocumentContentProvider(scheme, {
    onDidChange: changed.event,
    provideTextDocumentContent: uri => contents.get(uri.toString()) ?? '',
  }));
  for (const action of actions) {
    context.subscriptions.push(vscode.commands.registerCommand(`deslop.review.${action}`, async (target?: unknown) => {
      const session = active;
      if (!session || !session.matchesTarget(target)) { return; }
      // Palette actions outside this review first return to it; no unrelated
      // editor can become an implicit apply target.
      if (['applySelected', 'acceptAll', 'discard'].includes(action) && !session.isActiveTab()) {
        await session.open();
        return;
      }
      try { await session.command(action); }
      catch { void vscode.window.showWarningMessage('That did not work. Your text is unchanged. Try again, or copy the rewrite.'); }
    }));
  }
  context.subscriptions.push({ dispose: () => {
    disposeReview();
    contents.clear();
    changed = undefined;
    registered = false;
  } });
}

export async function showReview(request: ReviewRequest): Promise<ReviewResult> {
  if (!registered) { throw new Error('Register review commands before opening a review'); }
  if (active) { throw new Error('A DeSlop review is already active'); }
  if (validateComposedText(request.original, request.rewritten).length) {
    throw new Error('The full proposal failed protected-content or output-integrity validation');
  }
  const session = new ReviewSession(request);
  active = session;
  try {
    session.start();
    await session.open();
  } catch (error) {
    session.finish({ kind: 'discard' });
    throw error;
  }
  return session.result;
}

export async function returnToReview(): Promise<void> {
  try { await active?.open(); }
  catch { void vscode.window.showWarningMessage('The review could not be reopened. You can still copy or discard the rewrite.'); }
}
export function cancelReview(): void { active?.finish({ kind: 'discard' }); }
export function disposeReview(): void { cancelReview(); }

class ReviewSession {
  readonly id = crypto.randomBytes(16).toString('hex');
  readonly originalUri = vscode.Uri.parse(`${scheme}:/${this.id}/original-read-only.txt`);
  readonly composedUri = vscode.Uri.parse(`${scheme}:/${this.id}/selected-read-only.txt`);
  readonly fullUri = vscode.Uri.parse(`${scheme}:/${this.id}/full-proposal-read-only.txt`);
  readonly patch: ReviewPatch;
  readonly result: Promise<ReviewResult>;
  private resolve!: (result: ReviewResult) => void;
  private composition: Composition;
  private selected: Set<string>;
  private disposed = false;
  private opened = false;
  private readonly subscriptions: vscode.Disposable[] = [];
  private picker: vscode.QuickPick<vscode.QuickPickItem & { id: string }> | undefined;
  private status: vscode.StatusBarItem | undefined;
  private restoring = new Map<string, string>();

  private readonly request: ReviewRequest;

  constructor(request: ReviewRequest) {
    this.request = {
      ...request,
      changes: request.changes?.map(change => ({ ...change })),
      metadata: request.metadata ? {
        ...request.metadata, preferences: request.metadata.preferences ? { ...request.metadata.preferences } : undefined,
      } : undefined,
    };
    this.patch = createReviewPatch(request.original, request.rewritten);
    this.selected = new Set(this.patch.groups.map(g => g.id));
    this.composition = composeReviewPatch(this.patch, this.selected);
    this.result = new Promise(resolve => { this.resolve = resolve; });
  }

  start(): void {
    contents.set(this.originalUri.toString(), this.request.original);
    contents.set(this.composedUri.toString(), this.composition.text);
    contents.set(this.fullUri.toString(), this.request.rewritten);
    this.status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 10);
    this.status.command = { command: 'deslop.review.selectGroups', title: 'Choose changes', arguments: [this.id] };
    this.status.tooltip = 'DeSlop: choose which changes to apply';
    this.subscriptions.push(this.status);
    // Virtual documents are read-only in the editor UI, but other extensions can
    // still submit WorkspaceEdits. Restore our authoritative composed preview.
    this.subscriptions.push(vscode.workspace.onDidChangeTextDocument(event => {
      const expected = contents.get(event.document.uri.toString());
      if (!this.disposed && expected !== undefined) {
        if (event.document.getText() === expected) { this.restoring.delete(event.document.uri.toString()); }
        else { this.refreshPreview(event.document); }
      }
    }));
    this.subscriptions.push(vscode.window.tabGroups.onDidChangeTabs(event => {
      // Ownership policy: closing any composed review view discards the session,
      // including duplicate views in other groups. No source is changed.
      if (event.closed.some(tab => this.isComposedTab(tab))) {
        this.finish({ kind: 'discard' });
      } else { this.updateContext(); }
    }), vscode.window.tabGroups.onDidChangeTabGroups(() => {
      if (this.opened && !vscode.window.tabGroups.all.some(group => group.tabs.some(tab => this.isComposedTab(tab)))) {
        this.finish({ kind: 'discard' });
      } else { this.updateContext(); }
    }),
    vscode.window.onDidChangeActiveTextEditor(() => this.updateContext()));
    this.updateSelectionLabel();
    this.updateContext();
  }

  private updateSelectionLabel(): void {
    if (this.status) { this.status.text = `$(list-selection) ${this.selected.size} of ${this.patch.groups.length} changes selected`; }
  }

  private isComposedTab(tab: vscode.Tab): boolean {
    return tab.input instanceof vscode.TabInputTextDiff &&
      tab.input.original.toString() === this.originalUri.toString() &&
      tab.input.modified.toString() === this.composedUri.toString();
  }

  isActiveTab(): boolean {
    const tab = vscode.window.tabGroups.activeTabGroup.activeTab;
    return !!tab && this.isComposedTab(tab) && !this.disposed;
  }

  matchesTarget(target: unknown): boolean {
    if (target === undefined) { return true; }
    if (typeof target === 'string') { return target === this.id; }
    if (target instanceof vscode.Uri) {
      return [this.originalUri, this.composedUri, this.fullUri].some(uri => uri.toString() === target.toString());
    }
    return false;
  }

  private updateContext(): void {
    const visible = this.isActiveTab();
    void vscode.commands.executeCommand('setContext', 'deslop.reviewAvailable', !this.disposed);
    void vscode.commands.executeCommand('setContext', 'deslop.reviewActive', visible);
    if (visible) { this.status?.show(); } else { this.status?.hide(); }
  }

  async open(full = false): Promise<void> {
    if (this.disposed) { return; }
    await vscode.commands.executeCommand('vscode.diff', this.originalUri, full ? this.fullUri : this.composedUri,
      `DeSlop: ${full ? 'Full rewrite' : 'Review changes'}`,
      { preview: false });
    if (this.disposed) { await this.closeTabs(); } else { this.opened = true; this.updateContext(); }
  }

  private setSelection(ids: Iterable<string>): boolean {
    if (this.disposed) { return false; }
    const selected = new Set(ids);
    const next = composeReviewPatch(this.patch, selected);
    if (next.issues.length) {
      void vscode.window.showWarningMessage(`Those changes cannot be combined. ${next.issues.join('; ')}`);
      return false;
    }
    this.selected = selected;
    this.composition = next;
    this.updateSelectionLabel();
    contents.set(this.composedUri.toString(), next.text);
    changed?.fire(this.composedUri);
    return true;
  }

  private refreshPreview(document: vscode.TextDocument): void {
    const uri = document.uri.toString();
    const expected = contents.get(uri);
    // A native model can normalise mixed EOLs. Refresh once per expected text,
    // then fail closed rather than creating an endless refresh/change loop.
    if (expected !== undefined && this.restoring.get(uri) !== expected) {
      this.restoring.set(uri, expected);
      changed?.fire(document.uri);
    }
  }

  private exactPreview(text: string): boolean {
    const document = vscode.workspace.textDocuments.find(doc => doc.uri.toString() === this.composedUri.toString());
    if (document?.getText() === text) { return true; }
    if (document) { this.refreshPreview(document); }
    void vscode.window.showWarningMessage('The preview is still updating, so nothing was applied. Check it and try again. If this keeps happening, copy the rewrite instead.');
    return false;
  }

  async command(action: ReviewAction): Promise<void> {
    if (this.disposed) { return; }
    if (action !== 'discard') {
      const altered = vscode.workspace.textDocuments.filter(document => {
        const expected = contents.get(document.uri.toString());
        return expected !== undefined && document.getText() !== expected;
      });
      if (altered.length) {
        for (const document of altered) { this.refreshPreview(document); }
        void vscode.window.showWarningMessage('Something else changed the preview. It has been restored; check it before continuing.');
        return;
      }
    }
    switch (action) {
      case 'applySelected':
      case 'acceptAll': {
        if (action === 'acceptAll' && !this.setSelection(this.patch.groups.map(g => g.id))) { return; }
        // Re-run validation immediately before handing exact text to workflow.
        const final = composeReviewPatch(this.patch, this.selected);
        if (final.issues.length) {
          void vscode.window.showWarningMessage(`Those changes cannot be applied. ${final.issues.join('; ')}`);
          return;
        }
        if (!this.exactPreview(final.text)) { return; }
        this.finish({ kind: 'apply', text: final.text, summary: final.summary });
        return;
      }
      case 'discard': this.finish({ kind: 'discard' }); return;
      case 'return': await this.open(); return;
      case 'selectAll': this.setSelection(this.patch.groups.map(g => g.id)); this.syncPicker(); return;
      case 'selectNone': this.setSelection([]); this.syncPicker(); return;
      case 'selectGroups': this.showGroups(); return;
      case 'showChanges': showReviewChanges(this.request.changes ?? [], metadataLabel(this.request.metadata)); return;
      case 'showFullProposal': await this.open(true); return;
      case 'copyResult': await vscode.env.clipboard.writeText(this.composition.text); return;
    }
  }

  private syncPicker(): void {
    if (this.picker) { this.picker.selectedItems = this.picker.items.filter(item => this.selected.has(item.id)); }
  }

  private showGroups(): void {
    if (this.picker) { this.picker.show(); return; }
    const picker = vscode.window.createQuickPick<vscode.QuickPickItem & { id: string }>();
    this.picker = picker;
    picker.canSelectMany = true;
    picker.title = 'Choose changes to apply';
    picker.placeholder = 'Clear a change to keep your original text';
    picker.matchOnDetail = true;
    const all = { iconPath: new vscode.ThemeIcon('check-all'), tooltip: 'Select all' };
    const none = { iconPath: new vscode.ThemeIcon('clear-all'), tooltip: 'Clear all' };
    picker.buttons = [all, none];
    picker.items = this.patch.groups.map((group, i) => ({
      id: group.id,
      // The new text comes first: long rows are cut off at the end.
      label: `${i + 1}. ${group.after.trim() ? snippet(group.after, group.before) : 'Remove this text'}`,
      description: `line ${this.request.original.slice(0, group.start).split('\n').length}${group.reason ? ` · ${group.reason}` : ''}`,
      detail: `Was: ${group.before.trim() ? snippet(group.before, group.after) : '(nothing)'}`,
      buttons: [{ iconPath: new vscode.ThemeIcon('go-to-file'), tooltip: 'Show in the preview' }],
    }));
    this.syncPicker();
    const listeners = [
      picker.onDidChangeSelection(items => {
        if (!this.setSelection(items.map(item => item.id))) { this.syncPicker(); }
      }),
      picker.onDidTriggerButton(button => {
        this.setSelection(button === all ? this.patch.groups.map(g => g.id) : []);
        this.syncPicker();
      }),
      picker.onDidTriggerItemButton(event => {
        const id = event.item.id;
        picker.hide();
        void this.revealGroup(id).catch(() => {
          void vscode.window.showWarningMessage('That change could not be shown. Look for it in the review.');
        });
      }),
      picker.onDidAccept(() => { picker.hide(); void this.open().catch(() => {
        void vscode.window.showWarningMessage('The review could not be reopened. Run DeSlop: Return to Review, or copy the rewrite.');
      }); }),
      picker.onDidHide(() => {
        for (const listener of listeners) { listener.dispose(); }
        picker.dispose();
        if (this.picker === picker) { this.picker = undefined; }
      }),
    ];
    this.subscriptions.push(...listeners);
    picker.show();
  }

  private async revealGroup(id: string): Promise<void> {
    const group = this.patch.groups.find(candidate => candidate.id === id);
    if (!group || this.disposed) { return; }
    await this.open();
    if (this.disposed || !this.exactPreview(this.composition.text)) { return; }
    const editor = vscode.window.visibleTextEditors.find(candidate => candidate.document.uri.toString() === this.composedUri.toString());
    if (!editor) {
      void vscode.window.showInformationMessage('The review is open. Look for the change there.');
      return;
    }
    let offset = group.start;
    for (const previous of this.patch.groups) {
      if (previous.id === id) { break; }
      if (this.selected.has(previous.id)) { offset += previous.after.length - previous.before.length; }
    }
    const length = this.selected.has(id) ? group.after.length : group.before.length;
    editor.revealRange(new vscode.Range(editor.document.positionAt(offset), editor.document.positionAt(offset + length)), vscode.TextEditorRevealType.InCenter);
  }

  finish(result: ReviewResult): void {
    if (this.disposed) { return; }
    this.disposed = true;
    if (active === this) { active = undefined; }
    this.picker?.hide();
    this.picker?.dispose();
    this.picker = undefined;
    for (const subscription of this.subscriptions) { subscription.dispose(); }
    this.status = undefined;
    for (const uri of [this.originalUri, this.composedUri, this.fullUri]) { contents.delete(uri.toString()); }
    this.updateContext();
    this.resolve(result);
    void this.closeTabs();
  }

  private async closeTabs(): Promise<void> {
    const tabs = vscode.window.tabGroups.all.flatMap(group => group.tabs).filter(tab =>
      tab.input instanceof vscode.TabInputTextDiff && tab.input.original.toString() === this.originalUri.toString());
    if (tabs.length) {
      try {
        if (await vscode.window.tabGroups.close(tabs)) { return; }
      } catch { /* The session is settled even when the host cannot close its tabs. */ }
      void vscode.window.showWarningMessage('The review has ended, but some of its tabs could not be closed. Close them yourself.');
    }
  }
}

function snippet(text: string, other: string): string {
  const points = Array.from(text);
  const comparison = Array.from(other);
  let prefix = 0;
  while (prefix < Math.min(points.length, comparison.length) && points[prefix] === comparison[prefix]) { prefix++; }
  const start = Math.max(0, prefix - 60);
  const excerpt = points.slice(start, start + 220).join('').replace(/\r/g, '\\r').replace(/\n/g, ' ↵ ');
  return (start ? '… ' : '') + excerpt + (start + 220 < points.length ? '…' : '');
}

function metadataLabel(metadata?: ReviewMetadata): string {
  const preferences = metadata?.preferences;
  return [metadata?.documentType, metadata?.model,
    preferences?.preservePunctuationStyle && 'keeping punctuation style',
    preferences?.preserveParagraphListStructure && 'keeping paragraphs and lists',
  ].filter(Boolean).join(' · ');
}

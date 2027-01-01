<p align="center">
  <img src="https://raw.githubusercontent.com/AUAggy/deslop/main/images/icon.png" width="96" alt="DeSlop">
</p>

<h1 align="center">DeSlop: AI Slop Remover for VS Code</h1>

<p align="center">
  <a href="https://marketplace.visualstudio.com/items?itemName=AUAggy.deslop">VS Code Marketplace</a> ·
  <a href="https://open-vsx.org/extension/AUAggy/deslop">Open VSX / VSCodium</a> ·
  <a href="https://github.com/AUAggy/deslop/releases">Download VSIX</a>
</p>

Remove AI filler from Markdown, READMEs, comments, commit messages and articles without leaving your editor. DeSlop rewrites your selection, shows a native diff, and applies only the changes you choose.

![DeSlop review in VS Code: original text on the left, rewrite on the right, with two of three changes selected](images/deslop-review.png)

*The review screen with a sample README. The middle change is left out, so that paragraph keeps its original text.*

Use your own **OpenRouter or Venice API key** and choose your model. There is no DeSlop account; your provider bills you for usage.

<p align="center">
  <a href="#getting-started">Get started</a> ·
  <a href="#review-and-choose-your-edits">Review controls</a> ·
  <a href="#settings">Settings</a> ·
  <a href="#privacy-and-costs">Privacy</a>
</p>

## Cut the filler, keep the point

DeSlop targets padded lead-ins, repeated claims, hype and canned phrasing. It asks the model to keep technical terms such as “robust estimator”, useful qualifications and deliberate voice. Code blocks, inline code and frontmatter are checked after every rewrite.

## Getting started

Install **DeSlop** from the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=AUAggy.deslop) or [Open VSX for VSCodium](https://open-vsx.org/extension/AUAggy/deslop). For manual installation, download a release VSIX and run **Extensions: Install from VSIX…**.

1. **Select prose**, then press **Shift+Alt+D** or run **DeSlop: Rewrite Selection**.
2. Paste your API key when asked. **Get Key** opens [OpenRouter](https://openrouter.ai/keys) or [Venice](https://venice.ai/settings/api) so you can create one. Your selection is kept.
3. Choose a document type if asked: **README**, **Docstring/Comment**, **Commit Message** or **Blog/Article**. DeSlop recognises README files, code comments and commit messages by itself.
4. Review the diff, then apply it. One **Undo** restores your original text.

## Review and choose your edits

The buttons at the top of the review apply the selected changes, choose changes, show the model's explanations, or discard the rewrite. The status bar shows how many changes are selected.

Clear a change to keep your original text; the preview updates without another request. Edits that depend on each other, such as both halves of a link, stay together.

| Action | Windows / Linux | macOS |
|---|---|---|
| Rewrite selection | `Shift+Alt+D` | `Shift+Alt+D` |
| Choose changes | `Ctrl+Alt+G` | `Cmd+Alt+G` |
| Apply selected changes | `Ctrl+Alt+Enter` | `Cmd+Alt+Enter` |

Closing the review discards the rewrite.

## Your key, model and writing preferences

**DeSlop: Manage Connection** lets you add, replace, test or remove a key. Each provider keeps its own. If a new key fails its check, the old one stays. Removing a key here does not revoke it at the provider.

**DeSlop: Writing Preferences** can ask the model to keep your punctuation style, or your paragraphs and lists. Both are off by default.

If your text changes while a rewrite is in progress, DeSlop will not overwrite it. You can still copy the rewrite, until you reload the editor.

## Settings

Open Settings and search for `deslop`.

| Setting | Default | Purpose |
|---|---|---|
| `deslop.provider` | `openrouter` | OpenRouter or Venice. |
| `deslop.model` | Provider-specific | Unset: `openai/gpt-6.1-terra` on OpenRouter; `openai-gpt-61-terra` on Venice. Explicit overrides win. |
| `deslop.defaultDocumentType` | `null` | Set a type; otherwise infer from context or ask. |
| `deslop.rememberDocumentType` | `false` | Reuse the last picked type when no default or recognised context applies. |
| `deslop.preservePunctuationStyle` | `false` | Ask the model to retain punctuation style. |
| `deslop.preserveParagraphListStructure` | `false` | Ask it to retain paragraph and list organisation. |
| `deslop.showChangeLog` | `false` | Open explanations after application. Explicit existing user choices are respected. |
| `deslop.autoAccept` | `false` | Skip review and apply the full rewrite. Keep off for partial acceptance. |

Review bypass, automatic explanations, editorial preferences and remembered type use user-level choices; workspace overrides cannot enable them. Without automatic reuse, the last document-type choice only reorders the picker.

## Privacy and costs

Selected text, editing instructions and enabled preferences go over HTTPS directly to your selected provider. There is no DeSlop server. Your provider's policies apply, and so do those of the model service behind it; do not send text you would not share with them. Requests to OpenRouter also include DeSlop's name and repository address.

API keys use your editor's **SecretStorage**, not `settings.json`. DeSlop adds no telemetry and keeps pending reviews in memory rather than maintaining a writing history. Editor storage and clipboard behaviour are separate.

You pay your provider for inference. Testing a key is free; testing a model sends a short message, after a warning. You may be charged for a request you cancel.

## Limits

- Prose selections only, up to **16,000 characters** (roughly 3,000 words). One active operation per extension host.
- Protected-content checks cover backtick and tilde code fences, inline code and YAML/TOML frontmatter. A changed or removed link triggers a warning. Checks do not verify facts or prove that meaning is preserved. Read numbers, identifiers, conditions and negation before applying, especially when you leave some changes out.
- Results depend on your model and text. DeSlop cannot supply missing evidence, the model's explanations may be incomplete, and writing preferences are requests, not guarantees.
- DeSlop edits for readers. It makes no AI-detector-evasion or “undetectable text” promise.

For detailed grouping limits, editor compatibility and development checks, see [Testing](TESTING.md). The [editorial evaluation guide](evaluation/README.md) explains the corpus and review criteria; it is not a published quality benchmark.

## License

[MIT](LICENSE). [Report a bug or request a feature](https://github.com/AUAggy/deslop/issues).

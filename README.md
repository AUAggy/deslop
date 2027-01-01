<p align="center">
  <img src="https://raw.githubusercontent.com/AUAggy/deslop/main/images/icon.png" width="96" alt="DeSlop">
</p>

<h1 align="center">DeSlop: AI Slop Remover for VS Code</h1>

<p align="center">
  <a href="https://marketplace.visualstudio.com/items?itemName=AUAggy.deslop">VS Code Marketplace</a> ·
  <a href="https://open-vsx.org/extension/AUAggy/deslop">Open VSX / VSCodium</a> ·
  <a href="https://github.com/AUAggy/deslop/releases">Download VSIX</a>
</p>

AI drafts arrive padded: wordy openers, repeated claims, stock phrases. Cutting them by hand is slow. DeSlop rewrites the text you select, shows you the diff, and applies only the edits you keep.

It works on Markdown, READMEs, comments, docstrings, commit messages and articles, without leaving your editor.

![DeSlop review in VS Code: original text on the left, rewrite on the right, with two of three changes selected](images/deslop-review.png)

*A sample README under review. The middle change is left out, so that paragraph keeps its original text.*

Bring your own **OpenRouter or Venice API key** and choose your model. Your text goes straight to your provider, which bills you for usage. You need no DeSlop account.

<p align="center">
  <a href="#getting-started">Get started</a> ·
  <a href="#review-and-choose-your-edits">Review controls</a> ·
  <a href="#settings">Settings</a> ·
  <a href="#privacy-and-costs">Privacy</a>
</p>

## Cut the filler, keep the point

An illustration of the edit it aims for:

> **Before:** It is worth noting that Parcelnote provides users with the ability to search release notes in a local folder.
>
> **After:** Parcelnote searches release notes in a local folder.

DeSlop asks the model to keep technical terms such as “robust estimator”, useful qualifications and deliberate voice. After every rewrite, it checks that code blocks, inline code and frontmatter are intact.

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

If you edit the text while a rewrite is in progress, DeSlop keeps your version. You can copy the rewrite until you reload the editor.

## Settings

Open Settings and search for `deslop`.

| Setting | Default | Purpose |
|---|---|---|
| `deslop.provider` | `openrouter` | OpenRouter or Venice. |
| `deslop.model` | Provider-specific | The model to use. Defaults to `openai/gpt-6.1-terra` on OpenRouter and `openai-gpt-61-terra` on Venice. |
| `deslop.defaultDocumentType` | `null` | Always use this type. When unset, DeSlop recognises the document or asks. |
| `deslop.rememberDocumentType` | `false` | Reuse your last choice when DeSlop does not recognise the document. |
| `deslop.preservePunctuationStyle` | `false` | Ask the model to keep your punctuation style. |
| `deslop.preserveParagraphListStructure` | `false` | Ask the model to keep your paragraphs and lists. |
| `deslop.showChangeLog` | `false` | Open the model's explanations after applying a rewrite. |
| `deslop.autoAccept` | `false` | Apply the full rewrite without review. |

The last five settings are read from your user settings only, so a project you open cannot turn them on.

## Privacy and costs

DeSlop sends your selected text and its editing instructions over HTTPS directly to your provider. There is no DeSlop server. The policies of your provider and the model service behind it apply, so do not send text you would not share with them. Requests to OpenRouter also include DeSlop's name and repository address.

API keys use your editor's **SecretStorage**, not `settings.json`. DeSlop collects no telemetry and keeps no history; a pending review lives in memory.

You pay your provider for each rewrite, and may be charged for one you cancel. Testing a model sends a short message, after a warning; testing a key runs no model.

## Limits

- Prose selections only, up to **16,000 characters** (roughly 3,000 words). One rewrite at a time.
- Protected-content checks cover backtick and tilde code fences, inline code and YAML/TOML frontmatter. A changed or removed link triggers a warning. Checks do not verify facts or prove that meaning is preserved. Read numbers, identifiers, conditions and negation before applying, especially when you leave some changes out.
- Results depend on your model and text. DeSlop cannot supply missing evidence, the model's explanations may be incomplete, and writing preferences are requests, not guarantees.
- DeSlop edits for readers. It makes no promise about AI detectors.

## Try it

[Install DeSlop](https://marketplace.visualstudio.com/items?itemName=AUAggy.deslop), select the most padded paragraph in your README, and press **Shift+Alt+D**.

Developers: see [Testing](TESTING.md) and the [editorial evaluation guide](evaluation/README.md).

## License

[MIT](LICENSE). [Report a bug or request a feature](https://github.com/AUAggy/deslop/issues).

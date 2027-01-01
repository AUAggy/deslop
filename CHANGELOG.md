# Changelog

## v0.3.0 -- unreleased

- **The default model is now GPT-6.1 Terra, which costs more.** At January 2027 list prices it is about ten times the price of GPT-6 Luna: roughly one US cent for a typical rewrite instead of a tenth of a cent. If you set `deslop.model`, nothing changes. To keep the old model, set it to `openai/gpt-6-luna` on OpenRouter or `openai-gpt-6-luna` on Venice.
- **The review is easier to read.** The main actions are now icons at the top of the review instead of text buttons repeated in the status bar, which shows how many changes are selected. The list of changes puts the new text first.
- **Messages and command names are shorter.** The main command is now "Rewrite Selection", "Configure Editorial Preferences" is "Writing Preferences", and "Disconnect Provider" is "Remove API Key". Keyboard shortcuts and command IDs are unchanged.
- **Requests share less about your computer.** The bundled OpenAI library sent your operating system, processor type and Node version to your provider. DeSlop no longer uses it, and its own code is less than half the size.
- **The README shows the real review screen** and says that requests to OpenRouter identify DeSlop.

## v0.2.1 -- unreleased

- **Commit messages can be rewritten.** Text in Git commit editors was rejected as code. The same fix covers `README.rst`, `README.mdown`, `README.mkd`, and any `.rst`, `.adoc` or `.mdx` file.
- **Windows line endings no longer block rewrites.** A reply with different line endings could look like a changed code fence, or fill the review with line-ending edits. Replies now use your document's line endings, and keep the line break at the end of your selection.
- **More code fences are protected.** Tilde fences and indented fences, such as those inside lists, are now checked. If a rewrite changes or removes a link, DeSlop warns you.
- **Blocked rewrites say why.** The message names the protected content that changed, and you can copy the result. It still cannot be applied.
- **Cleanup leaves legitimate characters alone.** Joined emoji, joiners in scripts such as Persian and Hindi, minus signs, primes and ideographic spaces are no longer altered.
- **A missing model offers Change Model.** Previously the error did not point to the model. Change Model also opens the setting when no rewrite is in progress.
- **Escape no longer discards a review.** Use the Discard button or close the review.
- **The Command Palette hides commands that cannot run.** Review and recovery commands appear only when they apply.

## v0.2.0 -- 2026-11-07

- **Choose which edits to keep.** Include or exclude change groups in a read-only diff, inspect the combined result, and apply it with one undoable edit. Related changes may stay grouped to protect markup and code.
- **Read explanations before accepting.** Show Current Changes is available during review, alongside keyboard controls for group selection, application and discard. Explanations no longer open automatically for new users; existing explicit settings are respected.
- **Keep more of your writing style.** Optional preferences ask the model to preserve punctuation or paragraph/list structure. Both default off; neither guarantees exact preservation.
- **Manage keys without deleting a working connection first.** Manage Connection provides safe replacement, separate authentication and model tests, and confirmed disconnect. OpenRouter and Venice continue to use your own API keys.
- **Recover without starting over.** Setup resumes the selected rewrite after key entry. Cancel inference, retry with the same choices, or copy a completed result if the source changes or closes. Closing review discards it; unchanged output skips review with “No changes needed”.
- **Skip unnecessary document-type prompts.** Recognised README, comment and commit-message contexts can select a type automatically. An explicit default wins; reusing the last choice requires opt-in.

## v0.1.9 -- 2026-10-30

**The default model is now GPT-6 Luna:** `openai/gpt-6-luna` on OpenRouter and `openai-gpt-6-luna` on Venice. If you set `deslop.model`, your value still applies. When it is unset, DeSlop uses the model ID of the provider you selected, for both rewrites and API-key validation. Before this, an unset model fell back to one global default, so a Venice key could be tested against an OpenRouter model ID.

**The editing prompt names the patterns it removes.** It opens by describing the templates that make text read as machine-written: the antithesis flip, the rule of three, the fake open-ended closer, and the hype opener. The pattern catalog gained rhetorical-question openers, self-answered questions, and wrap-up phrases such as "in conclusion" and "to summarize". Inclusive sweeps ("Whether you're a beginner or an expert...") are flagged only when they carry no information, so a genuine audience fork survives. `state-of-the-art` is banned only as a collocation ("state-of-the-art solution"), which leaves accurate benchmark language alone. Bookkeeping the model never reported was removed, and the verification gates dropped from ten to five.

## v0.1.7 -- 2026-08-13

**Rewrites can no longer carry invisible characters into your document.** After the model responds, DeSlop deletes zero-width characters, bidi controls, tag characters, and soft hyphens. It replaces exotic spaces with normal spaces and converts look-alike punctuation, such as the U+02BC apostrophe, to plain ASCII. Code fences, inline code, and frontmatter stay byte-exact. Curly quotes and em/en dashes are legitimate typography and are left alone. The check removes marks that were already in your selection as well as any the model introduced. Everything stripped is listed in the changes panel; nothing is removed silently.

**The default model is now `deepseek/deepseek-v4-flash-0731`** on OpenRouter and `deepseek-v4-flash-0731-fast` on Venice. If you set `deslop.model` yourself, your setting still applies.

**The README now states the data flow.** What leaves your machine: the selected text and the system prompt, sent over HTTPS to your chosen provider. What does not: no telemetry, no analytics, no update pings. API keys stay in VS Code SecretStorage.

**Test harness updated (dev only).** `@vscode/test-cli` and `@vscode/test-electron` now match current VS Code builds. Runtime dependencies are unchanged.

---

## v0.1.6 -- 2026-06-08

**Rewrites are stricter about preserving meaning.** The editor prompt now gives the model clearer instructions: improve the prose, keep the writer's useful voice, preserve facts, and avoid inventing evidence just to make text sound stronger.

**Protected regions are verified after the model responds.** DeSlop now checks that triple-backtick code fences, inline backtick spans, and YAML/TOML frontmatter from the original selection still appear unchanged in the rewrite. If the model edits protected content, the rewrite fails instead of corrupting examples, commands, or metadata.

---

## v0.1.5 -- 2026-05-18

This one started as a security review and turned into a release-hardening pass.

**Workspace settings can no longer bypass review.** `autoAccept` and
`showChangeLog` now honor user-scope settings only, so a cloned repo
cannot silently skip the diff or hide the changelog through
`.vscode/settings.json`.

**Diff previews no longer write selected text to `/tmp`.** Review
buffers now use in-memory `untitled:` documents instead of predictable
temp files.

**Malformed model change logs are ignored safely.** Bad `changes`
entries from an LLM response are filtered before logging, so a rewrite
cannot succeed and then crash on changelog rendering.

**Comment selection handling is stricter and less surprising.**
Interior docstring selections are accepted, selections ending at column
0 no longer inspect the next unselected code line, and directive-style
`#` lines such as `#include` and `#if` are no longer treated as comments.

**Provider handling is less brittle.**
The default models now use DeepSeek V4 Flash on both providers:
`deepseek/deepseek-v4-flash` on OpenRouter and `deepseek-v4-flash` on
Venice. API-key validation now uses the configured model, and
provider-specific connection errors name the selected provider. Rewrite
requests now wait longer before timing out, which avoids failing slower
provider responses that still complete successfully.

*The release process found one more edge case than the scanner did. That is why the test count went up again.*

---

## v0.1.4 -- 2026-04-04

Docstrings and code comments now work properly. Three things changed.

**Python docstrings no longer get rejected.** If you selected the interior lines of a `"""` block -- the actual prose, not the delimiters -- DeSlop told you it only rewrites prose, not code. Technically true. Also wrong. Those lines are documentation. They pass now.

**The document type prompt disappears when it has an obvious answer.** Select a comment or docstring in a source file and DeSlop applies the Docstring/Comment rules directly -- no prompt. Works for `.py`, `.ts`, `.js`, `.ps1`, and any other source file. Prose in a `.md` file still shows the prompt. If you have `defaultDocumentType` set in settings, that wins.

**Code regions inside prose are protected.** Triple-backtick fences, inline `code` spans, and YAML frontmatter are reproduced verbatim. The LLM was usually leaving them alone anyway. Now it is told to.

The Docstring/Comment rules are tighter too. The old modifier said "be precise." The new one specifies what to cut (preambles, type restatements, passive constructions, AI documentation tells), what to keep (constraints, the why behind non-obvious behaviour, `@throws` conditions), and what voice to use. Structural markers -- JSDoc tags, Python section headers, PowerShell help keywords -- are preserved exactly. `@example` code blocks inside JSDoc are untouched.

*PowerShell `<# ... #>` block comments also work now. Nobody asked for this specifically. It seemed wrong to fix Python and not PowerShell.*

---

## v0.1.3 -- 2026-02-28

Fixed the before/after screenshot not displaying on the VS Code Marketplace and Open VSX. Relative image paths do not resolve on either marketplace. Switched to an absolute GitHub raw URL. The image was always there. Nobody could see it.

---

## v0.1.2 -- 2026-02-28

Two things broke. One visibly, one silently. Both fixed.

**Accepting a rewrite no longer fails silently.** If you were using DeSlop in a single-column layout, or VS Code decided to open the diff in a preview tab, accepting the diff did nothing. No error. No change. Just your original slop, untouched, while the extension quietly moved on with its life. The fix routes the edit through a document-level API that does not require the original editor tab to be open. It should have done this from the start.

**Error messages now tell you what the error is.** Previously, any API failure that was not a timeout or an invalid key produced "API returned an error. Try again in a moment." This is technically true and completely useless. It was masking 404s, 429s, model-not-found errors, and whatever else the provider felt like returning. The message now includes the actual error. A user discovered this immediately when switching from OpenRouter to Venice and forgetting to update the model ID. The provider helpfully suggested three alternatives in the error. DeSlop was previously hiding that suggestion behind a shrug.

**The README now has a before/after.** It is a block of maximally sloppy AI prose followed by what DeSlop does to it. The before text was written specifically for this purpose and is not representative of any real project. The after text was produced by DeSlop. The HN upvote count is accurate.

*If you find a bug, open an issue. If the rewrite is bad, that is the model's fault and also partially mine for picking it.*

---

## v0.1.1 -- 2026-02-28

I used this thing for 4 hours. Here is what I fixed because I got tired of my own complaints.

**It now remembers what you were doing.** Every time VS Code restarted, DeSlop forgot your document type and made you pick again. README. You always pick README. It knows now. It will remember across sessions like a tool that respects your time.

**You can update your API key without a support ticket to yourself.** Previously, if your key expired or you switched providers, there was no obvious way to swap it out. The answer was buried somewhere between "delete the keychain entry manually" and "just reinstall the extension." Now there is a command: *DeSlop: Reset API Key*. It is in the palette. You are welcome.

**There is a keyboard shortcut.** Shift+Alt+D. I cannot believe I shipped a tool meant to save you time and made you go through the command palette every single time. That is on me. You can rebind it if Shift+Alt+D conflicts with something. It probably does not.

**Discard now offers a second chance.** Before, clicking Discard just... ended things. No exit interview, no retry, just silence. Now it asks if you want to try again. You probably do. The model occasionally produces something slightly off and you just want another roll, not a full re-select-and-rerun ceremony.

**Error messages now contain information.** "Selection too long" now tells you how many words you selected and what the limit is. Groundbreaking concept. I am also slightly embarrassed it took a point release.

**The status bar and changelog got smarter.** The spinner now shows which document type and provider are running, so you know what you clicked and what is being charged to your API key. The changelog shows a timestamped header per run so when you have done four rewrites in a session you can actually tell which changes belong to which block.

*If you find a bug, open an issue. If the rewrite is bad, that is the model's fault and also partially mine for picking it.*

---

## v0.1.0 -- 2026-02-27

Initial release.

import * as assert from 'assert';
import type * as vscode from 'vscode';
import { resolveDocumentType } from '../../editorial/documentType';
import { isProseSelection, isCodeCommentSelection } from '../../util/isProseSelection';
import { collectProtectedRegions, matchLineEndings, missingUrls, stripInvisible, verifyProtectedRegions } from '../../util/postCheck';
import { analyzeReviewStructure } from '../../review/structure';
import { createReviewPatch } from '../../review/patch';

const selectAll = (fileName: string, languageId: string, text: string): [vscode.TextDocument, vscode.Selection] => {
  const lines = text.split('\n');
  return [
    { fileName, languageId, isUntitled: false, lineAt: (n: number) => ({ text: lines[n] }) } as unknown as vscode.TextDocument,
    { start: { line: 0, character: 0 }, end: { line: lines.length - 1, character: lines.at(-1)!.length } } as unknown as vscode.Selection,
  ];
};

suite('Recognised prose files pass the prose gate', () => {
  const prose = 'Fix the parser\n\nIt is worth noting that this stops the crash.';
  for (const [fileName, languageId, type] of [
    ['/repo/.git/COMMIT_EDITMSG', 'git-commit', 'Commit Message'],
    ['/repo/.git/MERGE_MSG', 'plaintext', 'Commit Message'],
    ['/repo/.git/TAG_EDITMSG', 'plaintext', 'Commit Message'],
    ['/repo/.git/SQUASH_MSG', 'plaintext', 'Commit Message'],
    ['C:\\repo\\.git\\COMMIT_EDITMSG', 'git-commit', 'Commit Message'],
    ['/repo/README', 'plaintext', 'README'],
    ['/repo/README.md', 'markdown', 'README'],
    ['/repo/README.rst', 'restructuredtext', 'README'],
    ['/repo/README.mdown', 'markdown', 'README'],
    ['/repo/README.mkd', 'markdown', 'README'],
    ['/repo/guide.mdx', 'mdx', undefined],
    ['/repo/guide.rst', 'restructuredtext', undefined],
    ['/repo/guide.adoc', 'asciidoc', undefined],
  ] as const) {
    test(fileName, async () => {
      const [document, selection] = selectAll(fileName, languageId, prose);
      assert.strictEqual(await isProseSelection(document, selection), true);
      const isCodeComment = await isCodeCommentSelection(document, selection);
      assert.strictEqual(isCodeComment, false);
      assert.strictEqual(resolveDocumentType({ fileName, languageId, isCodeComment }).type, type);
    });
  }
  test('source code is still rejected', async () => {
    assert.strictEqual(await isProseSelection(...selectAll('/repo/readme.ts', 'typescript', 'const a = 1;')), false);
    assert.strictEqual(await isProseSelection(...selectAll('/repo/commit.py', 'python', 'a = 1')), false);
  });
});

suite('Line endings follow the source', () => {
  test('an LF reply to a CRLF source keeps its fence and creates no line-ending groups', () => {
    const source = 'It is worth noting that it works.\r\n\r\n```sh\r\nnpm i\r\n```\r\n\r\nUnchanged.\r\n';
    const reply = matchLineEndings(source, 'It works.\n\n```sh\nnpm i\n```\n\nUnchanged.\n');
    assert.strictEqual(reply, 'It works.\r\n\r\n```sh\r\nnpm i\r\n```\r\n\r\nUnchanged.\r\n');
    assert.deepStrictEqual(verifyProtectedRegions(source, reply), []);
    assert.strictEqual(createReviewPatch(source, reply).groups.length, 1);
  });
  test('a CRLF reply to an LF source becomes LF', () => {
    assert.strictEqual(matchLineEndings('a\nb', 'A\r\nB'), 'A\nB');
  });
  test('line breaks at the end of the selection follow the source', () => {
    const fence = '```sh\nnpm i\n```';
    assert.strictEqual(matchLineEndings(`Please run:\n${fence}\n`, `Run:\n${fence}`), `Run:\n${fence}\n`);
    assert.deepStrictEqual(verifyProtectedRegions(`${fence}\n`, matchLineEndings(`${fence}\n`, fence)), []);
    assert.strictEqual(matchLineEndings('a\r\n\r\n', 'A'), 'A\r\n\r\n');
    assert.strictEqual(matchLineEndings('a', 'A\n'), 'A');
    assert.strictEqual(matchLineEndings('a\n', ''), '');
  });
  test('mixed or absent source line endings leave the reply alone', () => {
    assert.strictEqual(matchLineEndings('a\r\nb\nc', 'A\nB\r\nC'), 'A\nB\r\nC');
    assert.strictEqual(matchLineEndings('a', 'A\nB'), 'A\nB');
  });
});

suite('Cleanup keeps legitimate Unicode', () => {
  for (const [name, text] of [
    ['joined emoji', 'Family \u{1F468}\u200D\u{1F469}\u200D\u{1F467}.'],
    ['emoji with variation selector', '\u2764\uFE0F\u200D\u{1F525}'],
    ['emoji with skin tone', '\u{1F469}\u{1F3FD}\u200D\u{1F4BB}'],
    ['Persian non-joiner', '\u0645\u06CC\u200C\u062E\u0648\u0627\u0647\u0645'],
    ['Devanagari joiner', '\u0915\u094D\u200D\u0937'],
    ['minus sign', 'x \u2212 y'],
    ['primes', '5\u2032 3\u2033'],
    ['ideographic space', '\u65E5\u672C\u8A9E\u3000\u6587'],
  ]) {
    test(name, () => assert.deepStrictEqual(stripInvisible(text), { text, invisibleCount: 0, confusableCount: 0 }));
  }
  test('joiners hidden in Latin text or dangling are still removed, in one pass', () => {
    for (const [input, expected] of [
      ['He\u200Dllo\u200C there', 'Hello there'],
      ['\u{1F468}\u200D done', '\u{1F468} done'],
      ['\u0645\u200C\u200C\u062E', '\u0645\u200C\u062E'],
      ['\u{1F468}\u200D\u200B\u{1F469}', '\u{1F468}\u{1F469}'],
    ]) {
      const once = stripInvisible(input).text;
      assert.strictEqual(once, expected);
      assert.strictEqual(stripInvisible(once).text, once);
    }
  });
});

suite('Fence protection', () => {
  for (const [name, text] of [
    ['tilde fence', '~~~sh\nnpm i\n~~~\n'],
    ['indented fence in a list', '- Install:\n  ```sh\n  npm i\n  ```\n- Next\n'],
    ['long fence containing a short one', '````md\n```\nnpm i\n```\n````\n'],
  ]) {
    test(name, () => {
      assert.deepStrictEqual(verifyProtectedRegions(text, text), []);
      const issues = verifyProtectedRegions(text, text.replace('npm i', 'npm x'));
      assert.strictEqual(issues.length, 1);
      assert.match(issues[0], /^code fence changed or missing: /);
      const at = text.indexOf('npm i');
      assert.ok(analyzeReviewStructure(text).protected.some(span => span.start <= at && at < span.end));
    });
  }
  test('prose after a closed fence is not protected', () => {
    const fences = collectProtectedRegions('~~~\na\n~~~\nProse.\n\n  ```\n  b\n  ```\nMore.');
    assert.deepStrictEqual(fences.map(region => region.text), ['~~~\na\n~~~\n', '```\n  b\n  ```\n']);
  });
  test('issues name the affected content briefly, on one line', () => {
    assert.deepStrictEqual(verifyProtectedRegions('`foo` and `foo`.', '`foo`.'), ['inline code changed or missing: `foo`']);
    const [issue] = verifyProtectedRegions(`\`\`\`\n${'x\n'.repeat(200)}\`\`\``, '');
    assert.ok(issue.length < 120);
    assert.doesNotMatch(issue, /\n/);
  });
});

suite('Missing links', () => {
  test('reports changed, shortened and removed URLs once', () => {
    assert.deepStrictEqual(missingUrls('See https://a.com/x and https://a.com/x.', 'See https://a.com/x/y.'), ['https://a.com/x']);
  });
  test('ignores surrounding Markdown and punctuation', () => {
    assert.deepStrictEqual(missingUrls('Read [it](https://a.com/x), **https://b.com**, <https://c.com>.', 'https://a.com/x https://b.com https://c.com'), []);
    assert.deepStrictEqual(missingUrls('(https://en.wikipedia.org/wiki/Set_(maths))', 'https://en.wikipedia.org/wiki/Set_(maths)'), []);
  });
  test('ignores URLs the rewrite adds', () => {
    assert.deepStrictEqual(missingUrls('None.', 'https://a.com'), []);
  });
});

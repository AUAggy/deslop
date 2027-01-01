import { defineConfig } from '@vscode/test-cli';

export default defineConfig({
  files: 'out/test/suite/**/*.test.js',
  // A cold editor start can exceed mocha's 2 s default.
  mocha: { timeout: 20000 },
});

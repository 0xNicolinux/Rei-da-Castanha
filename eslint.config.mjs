import globals from 'globals';
// Lint do jogo e do site (scripts de navegador sem bundler; tudo pendura em window.RC).
export default [{ ignores: ['.claude/**', 'tools/**', 'jogo/js/sprites-*.js', 'node_modules/**'] }, { files: ['jogo/js/**/*.js', 'js/**/*.js'], languageOptions: { ecmaVersion: 2023, sourceType: 'script', globals: { ...globals.browser, RC: 'writable' } },
  rules: { 'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }], 'no-undef': 'error', 'no-unreachable': 'warn', 'no-dupe-keys': 'error', 'no-redeclare': 'error', 'no-unused-expressions': 'off' } }];

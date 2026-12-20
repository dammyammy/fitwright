import js from '@eslint/js';
import globals from 'globals';
import noComments from 'eslint-plugin-no-comments';
import css from '@eslint/css';
import { CSSLanguage } from '@eslint/css';
import htmlParser from '@html-eslint/parser';
import * as espree from 'espree';

const cssLanguage = new CSSLanguage();

const cssNoComments = {
  meta: { type: 'problem', fixable: 'code', schema: [] },
  create(context) {
    return {
      StyleSheet() {
        for (const comment of context.sourceCode.comments || []) {
          context.report({
            loc: comment.loc,
            message: 'Comments are forbidden',
            fix(fixer) {
              return fixer.removeRange([comment.loc.start.offset, comment.loc.end.offset]);
            },
          });
        }
      },
    };
  },
};

const htmlNoComments = {
  meta: { type: 'problem', fixable: 'code', schema: [] },
  create(context) {
    const reportRange = (range, message) => {
      context.report({
        loc: {
          start: context.sourceCode.getLocFromIndex(range[0]),
          end: context.sourceCode.getLocFromIndex(range[1]),
        },
        message,
        fix(fixer) {
          return fixer.removeRange(range);
        },
      });
    };
    const reportCss = (content, offset) => {
      const parsed = cssLanguage.parse({ body: content, path: 'inline.css' }, {});
      for (const comment of parsed.comments || []) {
        reportRange(
          [offset + comment.loc.start.offset, offset + comment.loc.end.offset],
          'Comments are forbidden',
        );
      }
    };
    const reportJs = (content, offset) => {
      let parsed;
      try {
        parsed = espree.parse(content, {
          ecmaVersion: 'latest',
          sourceType: 'module',
          comment: true,
          range: true,
          loc: true,
        });
      } catch {
        return;
      }
      for (const comment of parsed.comments || []) {
        reportRange([offset + comment.range[0], offset + comment.range[1]], 'Comments are forbidden');
      }
    };
    return {
      Comment(node) {
        reportRange(node.range, 'Comments are forbidden');
      },
      StyleTag(node) {
        if (node.value && typeof node.value.value === 'string') {
          reportCss(node.value.value, node.value.range[0]);
        }
      },
      ScriptTag(node) {
        if (!node.value || typeof node.value.value !== 'string') return;
        const type = (node.attributes || []).find((a) => a.key && a.key.value === 'type');
        const kind = type && type.value ? type.value.value : '';
        if (kind === 'importmap' || kind === 'application/json' || kind === 'application/ld+json') return;
        reportJs(node.value.value, node.value.range[0]);
      },
    };
  },
};

export default [
  {
    ignores: ['node_modules/**', 'media/screenshots/**', 'media/videos/**'],
  },
  {
    files: ['**/*.js', '**/*.mjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node, ...globals.browser },
    },
    plugins: {
      'no-comments': noComments,
    },
    rules: {
      ...js.configs.recommended.rules,
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-comments/disallowComments': ['error', { allow: ['(?!)'] }],
    },
  },
  {
    files: ['src/**/*.js', 'src/**/*.mjs', 'tests/**/*.mjs', 'eslint.config.js'],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ['public/**/*.js'],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    files: ['**/*.css'],
    language: 'css/css',
    plugins: {
      css,
      local: { rules: { 'no-comments': cssNoComments } },
    },
    rules: {
      ...css.configs.recommended.rules,
      'css/no-invalid-properties': ['error', { allowUnknownVariables: true }],
      'css/no-important': 'error',
      'css/use-baseline': [
        'error',
        {
          available: 'newly',
          allowProperties: ['accent-color', 'overscroll-behavior', 'resize', 'clip'],
          allowPropertyValues: { 'background-clip': ['text'] },
        },
      ],
      'local/no-comments': 'error',
    },
  },
  {
    files: ['**/*.html'],
    languageOptions: {
      parser: htmlParser,
    },
    plugins: {
      local: { rules: { 'no-comments': htmlNoComments } },
    },
    rules: {
      'local/no-comments': 'error',
    },
  },
];

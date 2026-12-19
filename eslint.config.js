import eslint from '@eslint/js'
import tsParser from '@typescript-eslint/parser'
import tsPlugin from '@typescript-eslint/eslint-plugin'
import vue from 'eslint-plugin-vue'

export default [
  { ignores: ['.quasar/**', 'dist/**', 'node_modules/**'] },
  eslint.configs.recommended,
  ...vue.configs['flat/recommended'],
  {
    files: ['**/*.ts'],
    languageOptions: { parser: tsParser, parserOptions: { sourceType: 'module' } }
  },
  {
    files: ['**/*.ts', '**/*.vue'],
    languageOptions: {
      parserOptions: { parser: tsParser, sourceType: 'module' },
      globals: {
        URL: 'readonly', URLSearchParams: 'readonly', window: 'readonly', navigator: 'readonly', document: 'readonly',
        HTMLElement: 'readonly', Event: 'readonly', Blob: 'readonly', File: 'readonly', setInterval: 'readonly',
        clearInterval: 'readonly', clearTimeout: 'readonly', setTimeout: 'readonly', structuredClone: 'readonly'
      }
    },
    plugins: { '@typescript-eslint': tsPlugin },
    rules: {
      ...tsPlugin.configs.recommended.rules,
      'vue/multi-word-component-names': 'off',
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off'
    }
  }
]

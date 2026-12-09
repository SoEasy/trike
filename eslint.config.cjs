/**
 * Конфигурация ESLint для Trike.
 * Применяет правила стиля кода из .claude/CODESTYLE.md.
 */

const { defineConfig, globalIgnores } = require('eslint/config');
const tsParser = require('@typescript-eslint/parser');
const typescriptEslint = require('@typescript-eslint/eslint-plugin');
const globals = require('globals');
const js = require('@eslint/js');
const { FlatCompat } = require('@eslint/eslintrc');

const compat = new FlatCompat({
  baseDirectory: __dirname,
  recommendedConfig: js.configs.recommended,
  allConfig: js.configs.all,
});

module.exports = defineConfig([
  {
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        project: ['./packages/*/tsconfig.json', './apps/*/tsconfig.json'],
        tsconfigRootDir: __dirname,
      },
      globals: {
        ...globals.node,
        ...globals.es2021,
      },
    },

    plugins: {
      '@typescript-eslint': typescriptEslint,
    },

    extends: compat.extends(
      'eslint:recommended',
      'plugin:@typescript-eslint/recommended',
      'plugin:@typescript-eslint/recommended-requiring-type-checking',
      'prettier'
    ),

    rules: {
      // ============================================
      // ПРАВИЛА ИМЕНОВАНИЯ (из CODESTYLE.md)
      // ============================================

      // Требовать camelCase для переменных и функций
      camelcase: [
        'error',
        {
          properties: 'never',
          ignoreDestructuring: false,
          ignoreImports: false,
          ignoreGlobals: false,
          // Разрешать начальное подчёркивание для приватных членов
          allow: ['^_[a-z][a-zA-Z0-9]*$'],
        },
      ],

      // Требовать PascalCase для классов
      '@typescript-eslint/naming-convention': [
        'error',
        // Классы: PascalCase
        {
          selector: 'class',
          format: ['PascalCase'],
        },
        // Интерфейсы: IPascalCase с префиксом I
        {
          selector: 'interface',
          format: ['PascalCase'],
          custom: {
            regex: '^I[A-Z]',
            match: true,
          },
        },
        // Типы: TPascalCase с префиксом T
        {
          selector: 'typeAlias',
          format: ['PascalCase'],
          custom: {
            regex: '^T[A-Z]',
            match: true,
          },
        },
        // Перечисления: PascalCase, единственное число
        {
          selector: 'enum',
          format: ['PascalCase'],
        },
        // Члены перечислений: UPPER_SNAKE_CASE
        {
          selector: 'enumMember',
          format: ['UPPER_CASE'],
        },
        // Переменные: camelCase, PascalCase для компонентов React, UPPER_SNAKE_CASE для констант
        {
          selector: 'variable',
          format: ['camelCase', 'PascalCase', 'UPPER_CASE'],
          // Разрешать начальное подчёркивание для приватных переменных и $ для наблюдаемых значений
          leadingUnderscore: 'allow',
          trailingUnderscore: 'forbid',
        },
        // Функции: camelCase или PascalCase для компонентов React
        {
          selector: 'function',
          format: ['camelCase', 'PascalCase'],
        },
        // Параметры: camelCase
        {
          selector: 'parameter',
          format: ['camelCase'],
          leadingUnderscore: 'allow',
        },
        // Методы: camelCase
        {
          selector: 'method',
          format: ['camelCase'],
          leadingUnderscore: 'allow',
        },
        // Приватные методы и свойства: _camelCase; подчёркивание необязательно
        {
          selector: 'memberLike',
          modifiers: ['private'],
          format: ['camelCase'],
          leadingUnderscore: 'allow', // Подчёркивание разрешено, но не обязательно
        },
        // Логические переменные должны начинаться с is/has/have/are
        {
          selector: 'variable',
          types: ['boolean'],
          format: ['PascalCase'],
          prefix: ['is', 'has', 'have', 'are', 'should', 'will', 'can'],
        },
      ],

      // ============================================
      // БЕЗОПАСНОСТЬ ТИПОВ (из CODESTYLE.md)
      // ============================================

      // Запретить any, предпочитать unknown
      '@typescript-eslint/no-explicit-any': 'error',

      // Требовать явные типы возвращаемых значений функций
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        {
          allowExpressions: false,
          allowTypedFunctionExpressions: true,
          allowHigherOrderFunctions: true,
          allowDirectConstAssertionInArrowFunctions: true,
        },
      ],

      // Требовать явные модификаторы доступа членов класса
      // Отключено: для публичных членов модификатор необязателен
      '@typescript-eslint/explicit-member-accessibility': 'off',

      // Предпочитать цепочки с оператором ?.
      '@typescript-eslint/prefer-optional-chain': 'error',

      // Запретить утверждения об отсутствии null через оператор !
      '@typescript-eslint/no-non-null-assertion': 'warn',

      // Контролировать использование выражений, возвращающих void
      '@typescript-eslint/no-confusing-void-expression': [
        'error',
        {
          ignoreArrowShorthand: false,
          ignoreVoidOperator: false,
        },
      ],

      // ============================================
      // ЛОГИЧЕСКИЕ ОПЕРАТОРЫ (из CODESTYLE.md)
      // ============================================

      // Требовать фигурные скобки во всех управляющих конструкциях
      curly: ['error', 'all'],

      // Запретить лишние точки с запятой
      'no-extra-semi': 'error',

      // Требовать единый стиль фигурных скобок
      'brace-style': ['error', '1tbs', { allowSingleLine: false }],

      // ============================================
      // ФУНКЦИИ И АРГУМЕНТЫ (из CODESTYLE.md)
      // ============================================

      // Предупреждать, если параметров больше трёх; предлагать объект параметров
      'max-params': ['warn', 3],

      // ============================================
      // ИМПОРТЫ (из CODESTYLE.md)
      // ============================================

      // Запретить повторные импорты
      'no-duplicate-imports': 'error',

      // Сортировать импорты
      'sort-imports': [
        'warn',
        {
          ignoreCase: false,
          ignoreDeclarationSort: true,
          ignoreMemberSort: false,
          memberSyntaxSortOrder: ['none', 'all', 'multiple', 'single'],
        },
      ],

      // ============================================
      // КАЧЕСТВО КОДА (из CODESTYLE.md)
      // ============================================

      // Запретить магические числа, кроме общеупотребительных
      '@typescript-eslint/no-magic-numbers': [
        'warn',
        {
          ignore: [-1, 0, 1, 2],
          ignoreArrayIndexes: true,
          ignoreDefaultValues: true,
          ignoreEnums: true,
          ignoreNumericLiteralTypes: true,
          ignoreReadonlyClassProperties: true,
          ignoreTypeIndexes: true,
        },
      ],

      // Поддерживать принцип единственной ответственности через ограничения сложности
      complexity: ['warn', 10],
      'max-lines-per-function': [
        'warn',
        {
          max: 50,
          skipBlankLines: true,
          skipComments: true,
        },
      ],

      // Запретить неиспользуемые переменные
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],

      // Предпочитать const вместо let
      'prefer-const': 'error',

      // Запретить var
      'no-var': 'error',

      // ============================================
      // КОММЕНТАРИИ (из CODESTYLE.md)
      // ============================================

      // Требовать JSDoc для публичных членов класса
      'jsdoc/require-jsdoc': 'off', // Для включения нужен плагин jsdoc

      // ============================================
      // РЕКОМЕНДАЦИИ
      // ============================================

      // Запретить console.log в рабочей версии
      'no-console': ['warn', { allow: ['warn', 'error'] }],

      // Предпочитать === вместо ==
      eqeqeq: ['error', 'always'],

      // Запретить eval
      'no-eval': 'error',

      // Запретить неявный eval
      'no-implied-eval': 'error',

      // Запретить return await; возвращать результат напрямую
      '@typescript-eslint/return-await': ['error', 'never'],

      // Требовать согласованные возвращаемые значения
      'consistent-return': 'off', // Это проверяет TypeScript

      // Запретить пустые функции
      '@typescript-eslint/no-empty-function': [
        'error',
        {
          allow: ['constructors'],
        },
      ],

      // Предпочитать шаблонные строки
      'prefer-template': 'error',

      // Запретить лишнюю конкатенацию
      'no-useless-concat': 'error',

      // Стиль стрелочных функций
      'arrow-body-style': ['error', 'always'],

      // Сокращённая запись свойств объекта
      'object-shorthand': ['error', 'always'],

      // ============================================
      // ПРАВИЛА TYPESCRIPT
      // ============================================

      // Требовать единый стиль импорта типов
      '@typescript-eslint/consistent-type-imports': [
        'error',
        {
          prefer: 'type-imports',
          disallowTypeAnnotations: true,
        },
      ],

      // Требовать единый стиль экспорта типов
      '@typescript-eslint/consistent-type-exports': 'error',

      // Запретить избыточные составляющие типов
      // Отключено из-за ложных срабатываний на сложных условных типах
      '@typescript-eslint/no-redundant-type-constituents': 'off',

      // Требовать явные начальные значения членов enum в соответствии с CODESTYLE.md
      '@typescript-eslint/prefer-enum-initializers': 'error',

      // Стиль типов массивов: Array<T> вместо T[]
      '@typescript-eslint/array-type': ['error', { default: 'generic' }],

      // Требовать единый стиль конструкторов обобщённых типов
      '@typescript-eslint/consistent-generic-constructors': ['error', 'constructor'],

      // Стиль сигнатур методов
      '@typescript-eslint/method-signature-style': ['error', 'method'],
    },
  },

  // Общие исключения
  globalIgnores([
    '**/dist',
    '**/build',
    '**/coverage',
    '**/.turbo',
    '**/node_modules',
    '**/*.config.js',
    '**/*.config.cjs',
    '**/*.config.mjs',
  ]),
]);

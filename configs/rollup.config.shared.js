import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import json from '@rollup/plugin-json';
import typescript from '@rollup/plugin-typescript';

/**
 * Создаёт общую конфигурацию Rollup для пакетов.
 * @param {string} packageDir - Путь к каталогу пакета, например 'packages/core'.
 * @param {Object} options - Дополнительные настройки.
 * @param {string[]} options.external - Внешние зависимости, предоставляемые потребителем пакета.
 * @returns {import('rollup').RollupOptions}
 */
export function createRollupConfig(packageDir, options = {}) {
  const { external = [] } = options;

  return {
    input: `${packageDir}/src/index.ts`,
    output: {
      file: `${packageDir}/dist/index.js`,
      format: 'esm',
      sourcemap: true,
    },
    plugins: [
      resolve({
        preferBuiltins: false,
      }),
      commonjs(),
      json(),
      typescript({
        tsconfig: `${packageDir}/tsconfig.json`,
        declaration: false,
        declarationMap: false,
        importHelpers: false,
      }),
    ],
    external: [
      // Зависимости, предоставляемые потребителем пакета, не включаются в сборку
      /@trike\/.*/,
      ...external,
    ],
  };
}

import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const temp = realpathSync(mkdtempSync(join(tmpdir(), 'trike-history-package-')));
const run = (command, args, cwd) => execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });

try {
  run('pnpm', ['build'], packageDir);
  run('pnpm', ['pack', '--pack-destination', temp], packageDir);
  const archives = readdirSync(temp).filter((entry) => entry.endsWith('.tgz'));
  assert.equal(archives.length, 1, 'Expected exactly one packed tarball');
  const tarball = join(temp, archives[0]);
  const packedManifest = JSON.parse(run('tar', ['-xOzf', tarball, 'package/package.json'], temp));
  assert.equal(packedManifest.dependencies.history, '5.3.0');
  assert.equal(packedManifest.devDependencies?.history, undefined);

  for (const ownV4 of [false, true]) {
    const consumer = join(temp, ownV4 ? 'with-v4' : 'without-history');
    mkdirSync(consumer);
    const dependencies = { '@trike/history': `file:${tarball}`, typescript: '5.5.4' };
    if (ownV4) dependencies.history = '4.7.2';
    writeFileSync(join(consumer, 'package.json'), JSON.stringify({ private: true, type: 'module', dependencies }, null, 2));
    writeFileSync(join(consumer, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, skipLibCheck: false, noEmit: true, module: 'NodeNext', moduleResolution: 'NodeNext', target: 'ES2020' }, files: ['index.ts'] }));
    writeFileSync(join(consumer, 'index.ts'), "import { createTrikeHistory } from '@trike/history';\nimport type { ITrikeHistoryV4, ITrikeHistoryV5, TNavigationEvent } from '@trike/history';\nvoid createTrikeHistory;\nexport type PublicTypes = [ITrikeHistoryV4, ITrikeHistoryV5, TNavigationEvent];\n");
    run('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund'], consumer);
    const trace = run(join(consumer, 'node_modules', '.bin', 'tsc'), ['--traceResolution'], consumer);
    const packagePath = join(consumer, 'node_modules', '@trike', 'history');
    const packageHistory = join(packagePath, 'node_modules', 'history');
    const rootHistory = join(consumer, 'node_modules', 'history');
    const resolvedHistory = ownV4 ? packageHistory : rootHistory;
    assert.equal(JSON.parse(readFileSync(join(resolvedHistory, 'package.json'), 'utf8')).version, '5.3.0');
    assert.match(trace, new RegExp(`Module name 'history' was successfully resolved to '${resolvedHistory.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/index\\.d\\.ts'`));
    if (ownV4) assert.equal(JSON.parse(readFileSync(join(rootHistory, 'package.json'), 'utf8')).version, '4.7.2');
    run('node', ['--input-type=module', '-e', "import { createTrikeHistory } from '@trike/history'; if (typeof createTrikeHistory !== 'function') process.exit(1)"], consumer);
    console.log(`${ownV4 ? 'Consumer with history 4' : 'Consumer without history'}: types and ESM OK; package history 5.3.0`);
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}

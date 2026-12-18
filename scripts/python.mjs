import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const portable = '.tools/python/cpython-3.13-windows-x86_64-none/python.exe';
const candidates = process.platform === 'win32'
  ? [...(existsSync(portable) ? [[portable]] : []), ['py', '-3'], ['python']]
  : [['python3']];

for (const [command, ...args] of candidates) {
  const check = spawnSync(command, [...args, '-c', 'import sys; sys.exit(sys.version_info < (3, 11))']);
  if (check.status !== 0) continue;
  const result = spawnSync(command, [...args, ...process.argv.slice(2)], { stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}
console.error('Python 3.11+ is required. Install it or reopen this folder in the dev container.');
process.exit(1);

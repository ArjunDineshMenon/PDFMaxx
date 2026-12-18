import { execFileSync } from 'node:child_process';

const isWindows = process.platform === 'win32';
const env = {
  ...process.env,
  CAPACITOR_APP: 'true',
};

execFileSync(isWindows ? 'node.exe' : 'node', ['scripts/sync-workers.mjs'], {
  stdio: 'inherit',
  env,
});

execFileSync(isWindows ? 'npx.cmd' : 'npx', ['next', 'build'], {
  stdio: 'inherit',
  env,
  shell: isWindows,
});

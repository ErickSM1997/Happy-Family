import { execSync } from 'node:child_process';
import { join } from 'node:path';

/** Sobe a réplica local e gera o build web do app antes dos testes. */
export default function globalSetup() {
  const root = join(__dirname, '..', '..');
  execSync('npm run -s stack:start', { cwd: root, stdio: 'inherit' });
  execSync('npm run -s web:assets', { cwd: root, stdio: 'inherit' });
  if (!process.env.E2E_SKIP_BUILD) {
    execSync('npx expo export -p web --output-dir dist', {
      cwd: root,
      stdio: 'inherit',
      env: { ...process.env, CI: '1', EXPO_OFFLINE: '1' },
    });
  }
}

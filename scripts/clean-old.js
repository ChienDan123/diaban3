// YÊU CẦU (KPI): chuyển file khung cũ không còn dùng sang _file_cu KPI-MARK:73
import { readdirSync, readFileSync, statSync, existsSync, mkdirSync, renameSync } from 'node:fs';
import { join, resolve, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const OLD_FILES = [
  'src/App.jsx', 'src/components/ProtectedRoute.jsx', 'src/contexts/AuthContext.jsx', 'src/lib/demoMode.js',
  'src/pages/Login.jsx', 'src/pages/PendingApproval.jsx', 'src/pages/Me.jsx', 'src/pages/Today.jsx',
  'src/pages/Tasks.jsx', 'src/pages/Catalog.jsx', 'src/pages/Scores.jsx', 'src/pages/Team.jsx',
  'tests/frame.test.js'
];

export function findBlockers(root) {
  const old = new Set(OLD_FILES.map((f) => resolve(root, f)));
  const blockers = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.jsx?$/.test(name) && !old.has(path)) {
        const code = readFileSync(path, 'utf8');
        for (const match of code.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"](\.[^'"]+)['"]/g)) {
          if (old.has(resolve(dirname(path), match[1]))) blockers.push(`${relative(root, path)} -> ${match[1]}`);
        }
      }
    }
  };
  walk(resolve(root, 'src'));
  walk(resolve(root, 'tests'));
  return blockers;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const blockers = findBlockers(root);
  if (blockers.length) {
    console.error('Còn nơi đang dùng, chưa chuyển file nào:\n' + blockers.join('\n'));
    process.exit(1);
  }
  for (const file of OLD_FILES) {
    const from = resolve(root, file);
    if (!existsSync(from)) continue;
    const to = resolve(root, '_file_cu', file);
    mkdirSync(dirname(to), { recursive: true });
    renameSync(from, to);
    console.log('Đã chuyển ' + file);
  }
}

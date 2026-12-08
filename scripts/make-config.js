// YÊU CẦU (KPI): tạo file cấu hình và biểu tượng PNG còn thiếu KPI-MARK:8
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateSync } from 'node:zlib';

const GITIGNORE = ['node_modules/', 'dist/', 'dev-dist/', '.env', '.env.local', '.env.*.local', '*.log', '.DS_Store', '.vite/', 'coverage/', ''].join('\n');
const ENV_EXAMPLE = ['VITE_SUPABASE_URL=https://your-project-ref.supabase.co', 'VITE_SUPABASE_ANON_KEY=your-public-anon-key', ''].join('\n');

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const check = Buffer.alloc(4);
  check.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, check]);
}

export function makeIcon(size) {
  const blue = [35, 66, 128];
  const ivory = [250, 248, 243];
  const rects = [[136, 116, 240, 280, ivory]];
  for (const y of [168, 248, 328]) rects.push([176, y, 40, 40, blue], [236, y + 12, 100, 16, blue]);
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = (x * 512) / size;
      const py = (y * 512) / size;
      let color = blue;
      for (const [rx, ry, w, h, c] of rects) {
        if (px >= rx && px < rx + w && py >= ry && py < ry + h) color = c;
      }
      raw.set(color, y * (size * 3 + 1) + 1 + x * 3);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

export function ensureProjectFiles(root) {
  const files = {
    '.gitignore': () => GITIGNORE,
    '.env.example': () => ENV_EXAMPLE,
    'public/icon-192.png': () => makeIcon(192),
    'public/icon-512.png': () => makeIcon(512)
  };
  const created = [];
  for (const [name, content] of Object.entries(files)) {
    const path = resolve(root, name);
    if (existsSync(path)) continue;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content());
    created.push(name);
  }
  return created;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(ensureProjectFiles(resolve(dirname(fileURLToPath(import.meta.url)), '..')));
}

#!/usr/bin/env node
// scripts/doctor.mjs
// Pemeriksaan kesiapan lingkungan sebelum pelatihan.
// Jalankan: npm run doctor

import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const OK = '\u2713';
const NO = '\u2717';
const WARN = '!';

let gagal = 0;
let peringatan = 0;

function lapor(status, judul, pesan) {
  const warna =
    status === OK ? '\x1b[32m' : status === NO ? '\x1b[31m' : '\x1b[33m';
  console.log(`${warna}${status}\x1b[0m  ${judul}`);
  if (pesan) console.log(`   ${pesan}`);
  if (status === NO) gagal++;
  if (status === WARN) peringatan++;
}

function jalankan(cmd) {
  try {
    return execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return null;
  }
}

console.log('\n  Pemeriksaan kesiapan tasklane\n' + '  '.padEnd(40, '-') + '\n');

// 1. Node.js
const nodeVersi = process.versions.node;
const [mayor, minor] = nodeVersi.split('.').map(Number);
if (mayor > 20 || (mayor === 20 && minor >= 19)) {
  lapor(OK, `Node.js ${nodeVersi}`);
} else {
  lapor(
    NO,
    `Node.js ${nodeVersi} terlalu lama`,
    'Butuh 20.19.0 atau lebih baru. Pasang dari nodejs.org, atau: nvm install 20'
  );
}

// 2. ANTHROPIC_API_KEY tidak boleh ada
if (process.env.ANTHROPIC_API_KEY) {
  lapor(
    NO,
    'Variabel ANTHROPIC_API_KEY ditemukan',
    'Claude Code akan memakai API key ini dan menimbulkan tagihan, bukan memakai langganan Anda. Hapus dari shell profile, lalu buka ulang terminal.'
  );
} else {
  lapor(OK, 'Tidak ada ANTHROPIC_API_KEY');
}

// 3. OpenSpec CLI
const openspec = jalankan('openspec --version');
if (openspec) {
  lapor(OK, `OpenSpec ${openspec}`);
} else {
  lapor(
    NO,
    'OpenSpec belum terpasang',
    'Pasang dengan versi yang dikunci trainer: npm install -g @fission-ai/openspec@<VERSI>'
  );
}

// 4. Folder openspec/
if (existsSync(join(process.cwd(), 'openspec'))) {
  lapor(OK, 'Folder openspec/ sudah ada');
} else {
  lapor(
    WARN,
    'Folder openspec/ belum ada',
    'Normal kalau Anda belum sampai Sesi 1. Nanti dibuat dengan: openspec init'
  );
}

// 5. Git
const git = jalankan('git --version');
git ? lapor(OK, git) : lapor(NO, 'Git belum terpasang');

// 6. node_modules
if (existsSync(join(process.cwd(), 'node_modules'))) {
  lapor(OK, 'Dependency sudah terpasang');
} else {
  lapor(NO, 'node_modules belum ada', 'Jalankan: npm install');
}

// 7. Build shared
if (existsSync(join(process.cwd(), 'packages/shared/dist'))) {
  lapor(OK, 'packages/shared sudah di-build');
} else {
  lapor(WARN, 'packages/shared belum di-build', 'Jalankan: npm run build');
}

// 8. Berkas rahasia yang tidak sengaja ke-commit
const terlacak = jalankan('git ls-files') ?? '';
const bahaya = terlacak
  .split('\n')
  .filter((f) => f === '.env' || f.endsWith('.pem') || f.endsWith('.key'));
if (bahaya.length) {
  lapor(
    NO,
    'Ada berkas rahasia yang ter-track git',
    bahaya.join(', ') + ' — cabut dengan: git rm --cached <berkas>'
  );
} else {
  lapor(OK, 'Tidak ada berkas rahasia yang ter-track');
}

console.log('\n' + '  '.padEnd(40, '-'));
if (gagal === 0 && peringatan === 0) {
  console.log('  Semua siap. Sampai jumpa di kelas.\n');
} else if (gagal === 0) {
  console.log(`  Siap, dengan ${peringatan} peringatan yang boleh diabaikan.\n`);
} else {
  console.log(
    `  Ada ${gagal} hal yang harus dibereskan sebelum kelas.\n  Kalau bingung, tanya di kanal chat kelas.\n`
  );
  process.exit(1);
}

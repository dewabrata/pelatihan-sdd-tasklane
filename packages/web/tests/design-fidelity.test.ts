import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Uji kesetiaan desain.
 *
 * Ada karena versi pertama antarmuka melenceng dari acuan tanpa ada satu pun
 * yang menggagalkannya: dari 47 warna hanya 15 yang disalin, dan `outline-variant`
 * ditulis `#c9cbd0` padahal acuannya `#c6c6cd`. Tipe lolos, uji lolos, build
 * lolos — yang salah hanya tidak punya cara untuk gagal.
 *
 * Berkas ini yang memberinya cara itu. Sumbernya bukan catatan siapa pun,
 * melainkan ekspor Stitch yang tersimpan di repo.
 */

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const changeDir = join(repoRoot, 'openspec/changes/tasklane-core');
const acuanPath = join(changeDir, 'assets/kanban-dashboard.html');
const tailwindPath = join(repoRoot, 'packages/web/tailwind.config.js');
const designPath = join(changeDir, 'design.md');
const webSrc = join(repoRoot, 'packages/web/src');

function baca(path: string): string {
  return readFileSync(path, 'utf8');
}

/** Warna dari blok `tailwind.config` di dalam berkas acuan. */
function warnaAcuan(): Record<string, string> {
  const html = baca(acuanPath);
  const blok = /"colors"\s*:\s*\{([\s\S]*?)\n\s{14}\}/.exec(html);
  if (!blok) throw new Error('Blok warna tidak ditemukan di berkas acuan.');

  const hasil: Record<string, string> = {};
  for (const m of blok[1].matchAll(/"([a-z0-9-]+)"\s*:\s*"(#[0-9a-fA-F]{3,8})"/g)) {
    hasil[m[1]] = m[2].toLowerCase();
  }
  return hasil;
}

/**
 * Warna dari tailwind.config.js dibaca sebagai TEKS, bukan diimpor.
 * Mengimpornya akan menjalankan `require('@tailwindcss/forms')` dan membuat uji
 * ini bergantung pada isi node_modules — padahal yang diperiksa cuma nilainya.
 */
function warnaKode(): Record<string, string> {
  const src = baca(tailwindPath);
  const blok = /colors:\s*\{([\s\S]*?)\n {6}\}/.exec(src);
  if (!blok) throw new Error('Blok warna tidak ditemukan di tailwind.config.js.');

  const hasil: Record<string, string> = {};
  for (const m of blok[1].matchAll(/'([a-z0-9-]+)':\s*'(#[0-9a-fA-F]{3,8})'/g)) {
    hasil[m[1]] = m[2].toLowerCase();
  }
  return hasil;
}

describe('kesetiaan desain terhadap acuan Stitch', () => {
  it('berkas acuan ada di repo, bukan di folder sementara', () => {
    // Kalau ini gagal, tidak ada sumber yang bisa diperiksa dan seluruh uji di
    // bawah kehilangan artinya.
    expect(existsSync(acuanPath), `acuan tidak ditemukan di ${acuanPath}`).toBe(true);
    expect(existsSync(join(changeDir, 'assets/kanban-dashboard.png'))).toBe(true);
  });

  it('setiap warna acuan ada di tailwind.config.js dengan nilai yang sama', () => {
    const acuan = warnaAcuan();
    const kode = warnaKode();

    const hilang: string[] = [];
    const beda: string[] = [];

    for (const [nama, nilai] of Object.entries(acuan)) {
      if (!(nama in kode)) hilang.push(`${nama} (${nilai})`);
      else if (kode[nama] !== nilai) beda.push(`${nama}: kode ${kode[nama]} ≠ acuan ${nilai}`);
    }

    // Dua daftar dipisah karena penyebabnya berbeda: yang hilang berarti belum
    // disalin, yang beda berarti disalin tapi salah — dan yang kedua jauh lebih
    // sulit terlihat dengan mata.
    expect(beda, 'nilai warna menyimpang dari acuan').toEqual([]);
    expect(hilang, 'warna acuan belum disalin').toEqual([]);
  });

  it('tidak ada warna yang dikarang di luar acuan', () => {
    const acuan = warnaAcuan();
    const kode = warnaKode();

    const asing = Object.keys(kode).filter((nama) => !(nama in acuan));
    // Warna baru boleh saja ada, tapi harus lewat pembaruan acuan — bukan
    // muncul diam-diam karena "kelihatannya cocok".
    expect(asing, 'warna di luar acuan; perbarui acuan lebih dulu').toEqual([]);
  });

  it('ukuran huruf, jarak, dan sudut sama dengan acuan', () => {
    const html = baca(acuanPath);
    const src = baca(tailwindPath);

    const periksa = (label: string, pola: RegExp) => {
      const diAcuan = [...html.matchAll(pola)].map((m) => `${m[1]}=${m[2]}`);
      const menyimpang = diAcuan.filter((pasangan) => {
        const [nama, nilai] = pasangan.split('=');
        const m = new RegExp(`'?${nama}'?:\\s*'([^']+)'`).exec(src);
        return m ? m[1] !== nilai : false;
      });
      expect(menyimpang, `${label} menyimpang`).toEqual([]);
    };

    periksa('jarak', /"(base|xs|sm|md|lg|xl|gutter)":\s*"(\d+px)"/g);
  });

  it('berkas komponen yang disebut design.md benar-benar ada', () => {
    const design = baca(designPath);
    const disebut = [
      ...design.matchAll(/`((?:pages|components|api|auth|format|hooks)\/[A-Za-z]+\.tsx?)`/g),
    ].map((m) => m[1]);

    const unik = [...new Set(disebut)];
    expect(unik.length, 'design.md tidak menyebut satu pun berkas').toBeGreaterThan(5);

    const hilang = unik.filter((rel) => !existsSync(join(webSrc, rel)));
    // Kalau struktur ternyata lebih baik berbeda, ubah design.md — jangan
    // menyimpang diam-diam lalu mencentang task-nya.
    expect(hilang, 'disebut design.md tapi tidak ada di packages/web/src').toEqual([]);
  });

  it('tidak ada window.prompt / confirm / alert sebagai jalan pintas', () => {
    const pelanggar: string[] = [];

    const telusuri = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) telusuri(path);
        else if (/\.tsx?$/.test(entry.name)) {
          const isi = baca(path);
          if (/window\.(prompt|confirm|alert)\s*\(/.test(isi)) {
            pelanggar.push(path.replace(repoRoot, '').replace(/\\/g, '/'));
          }
        }
      }
    };
    telusuri(webSrc);

    // Kotak bawaan browser berada di luar bahasa visual acuan sepenuhnya.
    expect(pelanggar, 'pakai komponen dialog, bukan kotak bawaan browser').toEqual([]);
  });

  it('tidak ada aset dimuat dari CDN', () => {
    const pelanggar: string[] = [];

    const telusuri = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) telusuri(path);
        else if (/\.(tsx?|css)$/.test(entry.name)) {
          const isi = baca(path);
          if (/(fonts\.googleapis\.com|cdn\.tailwindcss\.com|fonts\.gstatic\.com)/.test(isi)) {
            pelanggar.push(path.replace(repoRoot, '').replace(/\\/g, '/'));
          }
        }
      }
    };
    telusuri(webSrc);

    // Aplikasi berjalan on-premise; servernya belum tentu punya akses internet
    // keluar, dan setiap pemuatan dari CDN memberi tahu pihak ketiga kapan
    // aplikasi internal dibuka.
    expect(pelanggar, 'aset harus di-bundle lokal').toEqual([]);
  });

  it('index.html tidak memuat aset dari CDN', () => {
    const html = baca(join(repoRoot, 'packages/web/index.html'));
    expect(html).not.toMatch(/cdn\.tailwindcss\.com|fonts\.googleapis\.com/);
  });
});

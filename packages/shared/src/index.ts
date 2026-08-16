// packages/shared/src/index.ts
//
// Kontrak tipe bersama antara API dan Web.
//
// Aturan yang berlaku sejak Sesi 1: tipe domain HANYA didefinisikan di paket
// ini. packages/api dan packages/web mengimpor dari sini — tidak pernah
// menyalin, mendefinisikan ulang, atau membuat versi "mirip" sendiri.
//
// Isinya diturunkan dari openspec/changes/tasklane-core/ (proposal, specs,
// design). Kalau tipe di sini dan spesifikasi berbeda, spesifikasi yang menang.

export * from './domain.js';
export * from './errors.js';
export * from './api.js';

export const SHARED_PACKAGE_READY = true;

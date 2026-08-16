-- 001_initial_schema.sql
--
-- Skema awal TaskLane. Diturunkan dari design.md bagian "Model data".
--
-- Nilai yang tersimpan ditulis sama persis dengan union type di
-- packages/shared — 'pribadi'/'tim', 'belum_dikerjakan'/'sedang_dikerjakan'/
-- 'selesai'. Tidak ada penerjemahan diam-diam di lapisan repositori.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- users
--
-- Akun dinonaktifkan, tidak pernah dihapus: menghapus akun memutus jejak siapa
-- yang dulu mengerjakan apa, dan membuat nama pada tugas lama menjadi kosong.
-- ---------------------------------------------------------------------------
CREATE TABLE users (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email           text NOT NULL,
  name            text NOT NULL,
  password_hash   text NOT NULL,
  role            text NOT NULL,
  deactivated_at  timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT users_role_check CHECK (role IN ('admin', 'anggota'))
);

-- E-mail unik tanpa memandang besar-kecil huruf. Disimpan huruf kecil, tapi
-- indeksnya tetap dibuat atas lower() supaya data lama pun tidak bisa ganda.
CREATE UNIQUE INDEX users_email_unique ON users (lower(email));

-- ---------------------------------------------------------------------------
-- folders
--
-- Satu tabel untuk folder pribadi dan folder tim. Dua tabel berarti setiap
-- kueri tugas menjadi UNION dan setiap pemeriksaan izin ditulis dua kali —
-- persis tempat lubang keamanan muncul.
--
-- Tidak ada parent_id (folder rata) dan tidak ada deleted_at (folder tidak
-- dapat dihapus).
-- ---------------------------------------------------------------------------
CREATE TABLE folders (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  kind        text NOT NULL,
  owner_id    uuid NOT NULL REFERENCES users (id),
  created_at  timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT folders_kind_check CHECK (kind IN ('pribadi', 'tim')),
  CONSTRAINT folders_name_not_blank CHECK (btrim(name) <> '')
);

CREATE INDEX folders_owner_id_idx ON folders (owner_id);

-- ---------------------------------------------------------------------------
-- folder_members
--
-- Folder pribadi juga punya tepat satu baris di sini, yaitu pemiliknya sendiri.
-- Dengan begitu satu kueri keanggotaan melayani kedua jenis folder.
-- ---------------------------------------------------------------------------
CREATE TABLE folder_members (
  folder_id  uuid NOT NULL REFERENCES folders (id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users (id),
  added_at   timestamptz NOT NULL DEFAULT now(),

  PRIMARY KEY (folder_id, user_id)
);

CREATE INDEX folder_members_user_id_idx ON folder_members (user_id);

-- ---------------------------------------------------------------------------
-- tasks
--
-- folder_id tidak pernah berubah setelah tugas dibuat — tugas tidak dapat
-- dipindah antar folder. Aturan itu ditegakkan di rute (UpdateTaskRequest tidak
-- punya field folderId), dan trigger di bawah menjaganya kalau ada jalan lain.
-- ---------------------------------------------------------------------------
CREATE TABLE tasks (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  folder_id         uuid NOT NULL REFERENCES folders (id),
  title             text NOT NULL,
  description       text,
  pic_id            uuid REFERENCES users (id),
  status            text NOT NULL DEFAULT 'belum_dikerjakan',
  start_at          timestamptz,
  due_at            timestamptz,
  archived_at       timestamptz,
  needs_delegation  boolean NOT NULL DEFAULT false,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT tasks_status_check
    CHECK (status IN ('belum_dikerjakan', 'sedang_dikerjakan', 'selesai')),
  CONSTRAINT tasks_title_not_blank CHECK (btrim(title) <> ''),
  -- Tanggal mulai tidak boleh melewati tenggat. Ditegakkan di sini juga, bukan
  -- hanya di validasi rute, supaya tidak ada jalan masuk lain yang melanggarnya.
  CONSTRAINT tasks_start_before_due
    CHECK (start_at IS NULL OR due_at IS NULL OR start_at <= due_at),
  -- Hanya tugas selesai yang boleh diarsipkan.
  CONSTRAINT tasks_archive_requires_done
    CHECK (archived_at IS NULL OR status = 'selesai')
);

-- Tiga kolom yang dipakai papan, "Tugas Saya", dan arsip.
CREATE INDEX tasks_folder_id_idx ON tasks (folder_id);
CREATE INDEX tasks_pic_id_idx ON tasks (pic_id);
CREATE INDEX tasks_archived_at_idx ON tasks (archived_at);

-- Folder induk ditetapkan saat tugas dibuat dan tidak pernah berubah.
CREATE OR REPLACE FUNCTION tasks_folder_is_immutable() RETURNS trigger AS $$
BEGIN
  IF NEW.folder_id <> OLD.folder_id THEN
    RAISE EXCEPTION 'tugas tidak dapat dipindahkan antar folder';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tasks_folder_immutable
  BEFORE UPDATE ON tasks
  FOR EACH ROW
  EXECUTE FUNCTION tasks_folder_is_immutable();

-- ---------------------------------------------------------------------------
-- attachments
--
-- Satu tabel untuk lampiran tugas dan lampiran folder, dengan CHECK bahwa tepat
-- satu induk terisi. Dua tabel berarti rute unduhan — kode yang paling tidak
-- boleh ditulis dua kali — ikut terduplikasi.
--
-- stored_name adalah nama acak di disk. Ia tidak pernah keluar lewat API;
-- yang ditampilkan hanya file_name asli sebagai metadata.
-- ---------------------------------------------------------------------------
CREATE TABLE attachments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id      uuid REFERENCES tasks (id) ON DELETE CASCADE,
  folder_id    uuid REFERENCES folders (id),
  file_name    text NOT NULL,
  stored_name  text NOT NULL UNIQUE,
  byte_size    bigint NOT NULL,
  mime_type    text NOT NULL,
  uploaded_by  uuid NOT NULL REFERENCES users (id),
  uploaded_at  timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT attachments_exactly_one_parent
    CHECK ((task_id IS NULL) <> (folder_id IS NULL)),
  CONSTRAINT attachments_size_positive CHECK (byte_size > 0),
  -- 10 MB. Ditegakkan sebelum berkas ditulis ke disk; ini jaring pengaman
  -- terakhir, bukan pemeriksaan utama.
  CONSTRAINT attachments_size_limit CHECK (byte_size <= 10 * 1024 * 1024)
);

CREATE INDEX attachments_task_id_idx ON attachments (task_id);
CREATE INDEX attachments_folder_id_idx ON attachments (folder_id);

import { useEffect, useState } from 'react';
import type { Folder, Task, TaskStatus, User } from '@tasklane/shared';
import { api } from './api.js';
import { Board } from './Board.js';

export function App() {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [folderAktif, setFolderAktif] = useState<string>('');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [judul, setJudul] = useState('');
  const [assignee, setAssignee] = useState('');
  const [deadline, setDeadline] = useState('');
  const [pesan, setPesan] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.folders(), api.users()])
      .then(([f, u]) => {
        setFolders(f);
        setUsers(u);
        if (f[0]) setFolderAktif(f[0].id);
      })
      .catch(() => setPesan('API tidak terhubung. Jalankan npm run dev:api.'));
  }, []);

  useEffect(() => {
    if (!folderAktif) return;
    api.tasks(folderAktif).then(setTasks).catch(() => setTasks([]));
  }, [folderAktif]);

  async function tambah() {
    try {
      const task = await api.buatTask({
        folderId: folderAktif,
        title: judul,
        assigneeId: assignee === '' ? null : assignee,
        deadline: deadline === '' ? null : deadline,
      });
      setTasks((t) => [...t, task]);
      setJudul('');
      setAssignee('');
      setDeadline('');
      setPesan(null);
    } catch (e) {
      setPesan((e as Error).message);
    }
  }

  async function ubahStatus(id: string, status: TaskStatus) {
    try {
      const task = await api.ubahTask(id, { status });
      setTasks((t) => t.map((x) => (x.id === id ? task : x)));
    } catch (e) {
      setPesan((e as Error).message);
    }
  }

  async function hapus(id: string) {
    await api.hapusTask(id);
    setTasks((t) => t.filter((x) => x.id !== id));
  }

  return (
    <main>
      <header>
        <h1>tasklane</h1>
        <select
          value={folderAktif}
          onChange={(e) => setFolderAktif(e.target.value)}
        >
          {folders.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </header>

      <div className="form">
        <input
          placeholder="Judul task"
          value={judul}
          onChange={(e) => setJudul(e.target.value)}
        />
        <select value={assignee} onChange={(e) => setAssignee(e.target.value)}>
          <option value="">Belum ditugaskan</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
        />
        <button onClick={tambah}>Tambah</button>
      </div>

      {pesan && <p className="pesan">{pesan}</p>}

      <Board
        tasks={tasks}
        users={users}
        onUbahStatus={ubahStatus}
        onHapus={hapus}
      />
    </main>
  );
}

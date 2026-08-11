import type { Task, TaskStatus, User } from '@tasklane/shared';
import { LABEL, TaskCard, URUTAN } from './TaskCard.js';

interface Props {
  tasks: Task[];
  users: User[];
  onUbahStatus: (id: string, status: TaskStatus) => void;
  onHapus: (id: string) => void;
}

export function Board({ tasks, users, onUbahStatus, onHapus }: Props) {
  return (
    <div className="papan">
      {URUTAN.map((status) => {
        const isi = tasks.filter((t) => t.status === status);
        return (
          <section key={status} className="kolom">
            <h2>
              {LABEL[status]} <span className="jumlah">{isi.length}</span>
            </h2>
            {isi.length === 0 ? (
              <p className="kosong">Belum ada task</p>
            ) : (
              isi.map((t) => (
                <TaskCard
                  key={t.id}
                  task={t}
                  users={users}
                  onUbahStatus={onUbahStatus}
                  onHapus={onHapus}
                />
              ))
            )}
          </section>
        );
      })}
    </div>
  );
}

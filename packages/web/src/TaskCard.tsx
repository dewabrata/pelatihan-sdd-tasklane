import type { Task, TaskStatus, User } from '@tasklane/shared';

const LABEL: Record<TaskStatus, string> = {
  todo: 'Belum dikerjakan',
  doing: 'Sedang dikerjakan',
  done: 'Selesai',
};

const URUTAN: TaskStatus[] = ['todo', 'doing', 'done'];

interface Props {
  task: Task;
  users: User[];
  onUbahStatus: (id: string, status: TaskStatus) => void;
  onHapus: (id: string) => void;
}

export function TaskCard({ task, users, onUbahStatus, onHapus }: Props) {
  const assignee = users.find((u) => u.id === task.assigneeId);
  const terlambat =
    task.deadline !== null &&
    task.status !== 'done' &&
    new Date(task.deadline) < new Date(new Date().toISOString().slice(0, 10));

  return (
    <article className={`kartu${terlambat ? ' terlambat' : ''}`}>
      <h3>{task.title}</h3>
      <p className="meta">
        {assignee ? assignee.name : 'Belum ditugaskan'}
        {task.deadline ? ` \u00b7 ${task.deadline.slice(0, 10)}` : ''}
        {terlambat ? ' \u00b7 terlambat' : ''}
      </p>
      <div className="aksi">
        <select
          value={task.status}
          onChange={(e) => onUbahStatus(task.id, e.target.value as TaskStatus)}
        >
          {URUTAN.map((s) => (
            <option key={s} value={s}>
              {LABEL[s]}
            </option>
          ))}
        </select>
        <button onClick={() => onHapus(task.id)}>Hapus</button>
      </div>
    </article>
  );
}

export { LABEL, URUTAN };

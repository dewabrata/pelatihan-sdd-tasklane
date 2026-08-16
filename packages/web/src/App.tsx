import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { RequireAuth } from './components/RequireAuth';
import { LoginPage } from './pages/LoginPage';
import { FolderListPage } from './pages/FolderListPage';
import { BoardPage } from './pages/BoardPage';
import { ArchivePage } from './pages/ArchivePage';
import { MyTasksPage } from './pages/MyTasksPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/masuk" element={<LoginPage />} />
        <Route
          path="/tugas-saya"
          element={
            <RequireAuth>
              <MyTasksPage />
            </RequireAuth>
          }
        />
        <Route
          path="/folder"
          element={
            <RequireAuth>
              <FolderListPage />
            </RequireAuth>
          }
        />
        <Route
          path="/folder/:folderId"
          element={
            <RequireAuth>
              <BoardPage />
            </RequireAuth>
          }
        />
        <Route
          path="/folder/:folderId/arsip"
          element={
            <RequireAuth>
              <ArchivePage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/tugas-saya" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

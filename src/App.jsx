import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import AuthGuard from './components/AuthGuard.jsx';
import Layout from './components/Layout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import StudentsPage from './pages/StudentsPage.jsx';
import StudentDetailPage from './pages/StudentDetailPage.jsx';
import AchievementsPage from './pages/AchievementsPage.jsx';
import LettersPage from './pages/LettersPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import SyncLogsPage from './pages/SyncLogsPage.jsx';
import OperatorsPage from './pages/OperatorsPage.jsx';
import VerifyLetterPage from './pages/VerifyLetterPage.jsx';

export default function App() {
  return (
    <Routes>
      {/* Route Publik */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/verify/:token" element={<VerifyLetterPage />} />

      {/* Route Terproteksi (Wajib login & aktif di public.allowed_users) */}
      <Route
        element={
          <AuthGuard>
            <Layout />
          </AuthGuard>
        }
      >
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/students" element={<StudentsPage />} />
        <Route path="/students/:id" element={<StudentDetailPage />} />
        <Route path="/achievements" element={<AchievementsPage />} />
        <Route path="/letters" element={<LettersPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/sync-logs" element={<SyncLogsPage />} />
        <Route
          path="/operators"
          element={
            <AuthGuard allowedRoles={['super_admin']}>
              <OperatorsPage />
            </AuthGuard>
          }
        />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

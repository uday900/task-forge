import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useTasks } from './context/TaskContext';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Settings from './pages/Settings';
import Team from './pages/Team';
import UserSetupModal from './components/UserSetupModal';
import TaskModal from './components/TaskModal';
import { NotificationProvider } from './notifications/NotificationProvider';

export default function App() {
  const { state } = useTasks();
  const user = state.user;
  console.log('Current user:', user);
  const isLightTheme = state.theme === 'light';
  return (
    <BrowserRouter>
      <NotificationProvider>
        <div className={`app-theme ${isLightTheme ? 'app-theme-light' : 'app-theme-dark'}`}>
          {(!user?.name || !user?.email || !user?.role) && <UserSetupModal />}

          <div className="flex h-full overflow-hidden bg-slate-950 text-white">
            <Sidebar />
            <div className="flex-1 overflow-hidden">
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/team" element={<Team />} />
                <Route path="*" element={<Dashboard />} />
              </Routes>
            </div>
          </div>

          <TaskModal />
        </div>
      </NotificationProvider>
    </BrowserRouter>
  );
}
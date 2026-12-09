import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { ZynoraProvider, useZynora } from './context/ZynoraContext';
import { AppShell } from './components/layout/AppShell';
import { ToastContainer } from './components/ui/ToastContainer';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import { AvatarStudioPage } from './pages/AvatarStudioPage';
import { CreatePage } from './pages/CreatePage';
import { ExplorePage } from './pages/ExplorePage';
import { HomePage } from './pages/HomePage';
import { InventoryPage } from './pages/InventoryPage';
import { LandingPage } from './pages/LandingPage';
import { MarketPage } from './pages/MarketPage';
import { MyPetPage } from './pages/MyPetPage';
import { PetStudioPage } from './pages/PetStudioPage';
import { PlayPage } from './pages/PlayPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { ShortsPage } from './pages/ShortsPage';
import { VehicleGaragePage } from './pages/VehicleGaragePage';
import { WorldPage } from './pages/WorldPage';

function RouterBridge() {
  const navigate = useNavigate();
  const { registerNavigator } = useZynora();

  useEffect(() => {
    registerNavigator((route: string) => {
      navigate(route);
    });
  }, [navigate, registerNavigator]);

  return null;
}

function WorkspaceRoutes() {
  return (
    <AppShell>
      <Routes>
        <Route path="/home" element={<HomePage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/avatar" element={<AvatarStudioPage />} />
        <Route path="/pet-studio" element={<PetStudioPage />} />
        <Route path="/pet" element={<MyPetPage />} />
        <Route path="/garage" element={<VehicleGaragePage />} />
        <Route path="/inventory" element={<InventoryPage />} />
        <Route path="/create" element={<CreatePage />} />
        <Route path="/shorts" element={<ShortsPage />} />
        <Route path="/play" element={<PlayPage />} />
        <Route path="/market" element={<MarketPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  return (
    <ZynoraProvider>
      <HashRouter>
        <RouterBridge />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/world" element={<WorldPage />} />
          <Route path="/*" element={<WorkspaceRoutes />} />
        </Routes>
        <ToastContainer />
      </HashRouter>
    </ZynoraProvider>
  );
}

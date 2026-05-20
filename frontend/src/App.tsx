import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { useAuthStore } from './store/authStore';
import { SocketProvider } from './context/SocketContext';
import AuthGuard, { GuestGuard } from './components/AuthGuard';

import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import NewProject from './pages/NewProject';
import ProjectBoard from './pages/ProjectBoard';
import Notifications from './pages/Notifications';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1
    }
  }
});

function App() {
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const isLoading = useAuthStore((state) => state.isLoading);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-bg flex flex-col items-center justify-center font-mono text-accent">
        <div className="w-12 h-12 border-2 border-accent border-t-transparent animate-spin mb-4"></div>
        <p className="tracking-widest">LOADING SESSION CLIENT...</p>
      </div>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <SocketProvider>
          <Routes>
            {/* Guest routes */}
            <Route path="/login" element={<GuestGuard><Login /></GuestGuard>} />
            <Route path="/register" element={<GuestGuard><Register /></GuestGuard>} />

            {/* Authenticated routes */}
            <Route path="/dashboard" element={<AuthGuard><Dashboard /></AuthGuard>} />
            <Route path="/projects" element={<AuthGuard><Projects /></AuthGuard>} />
            <Route path="/projects/new" element={<AuthGuard><NewProject /></AuthGuard>} />
            <Route path="/projects/:id" element={<AuthGuard><ProjectBoard /></AuthGuard>} />
            <Route path="/notifications" element={<AuthGuard><Notifications /></AuthGuard>} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </SocketProvider>
      </BrowserRouter>
      <Toaster 
        position="bottom-right"
        toastOptions={{
          style: {
            background: '#161618',
            color: '#F0F0F0',
            border: '1px solid #2A2A2E',
            borderRadius: '0px',
            fontFamily: 'DM Mono, monospace',
            fontSize: '11px'
          }
        }}
      />
    </QueryClientProvider>
  );
}

export default App;

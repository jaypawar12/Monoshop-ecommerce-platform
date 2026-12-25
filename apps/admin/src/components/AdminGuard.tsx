import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';

export default function AdminGuard({ children }: { children: ReactNode }) {
  const { email } = useAuth();
  if (!email) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
import { useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Clock, LogOut, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from '../components/ui';

export default function Pending() {
  const { session, profile, loading, signOut, refreshProfile } = useAuth();
  const nav = useNavigate();
  useEffect(() => {
    const t = setInterval(refreshProfile, 8000); // auto-check if admin approved us
    return () => clearInterval(t);
  }, [refreshProfile]);

  if (loading) return <PageLoader />;
  if (!session) return <Navigate to="/login" replace />;
  if (profile?.approved) return <Navigate to={`/${profile.role}`} replace />;

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="card max-w-md p-8 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-600"><Clock className="h-8 w-8" /></div>
        <h1 className="text-2xl font-bold">Waiting for approval</h1>
        <p className="mt-2 text-slate-500">Hi {profile?.full_name}! Your <b className="capitalize">{profile?.role}</b> account has been created. The school admin must approve it before you can sign in to your dashboard.</p>
        <div className="mt-6 flex justify-center gap-2">
          <button className="btn-secondary" onClick={refreshProfile}><RefreshCw className="h-4 w-4" />Check again</button>
          <button className="btn-secondary" onClick={async () => { await signOut(); nav('/login'); }}><LogOut className="h-4 w-4" />Sign out</button>
        </div>
      </div>
    </div>
  );
}

import { Navigate } from 'react-router-dom';
import { LogOut, ShieldCheck } from 'lucide-react';
import ChangePasswordForm from '@/components/shared/ChangePasswordForm';
import { useAuthStore } from '@/stores/authStore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

/** Full-page "Set your password" screen for employees who signed in with a temporary password. */
export default function ChangePasswordPage({ forced = false }) {
  const logout = useAuthStore((s) => s.logout);
  if (!forced) return <Navigate to="/profile" replace />;

  return (
    <div className="premium-bg flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-elevated">
        <CardHeader className="space-y-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] text-zinc-700 dark:text-zinc-200">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <CardTitle className="text-xl">Set your password</CardTitle>
          <CardDescription>
            You signed in with a temporary password. Choose a new permanent password before accessing your workspace.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ChangePasswordForm forced />
          <Button type="button" variant="ghost" onClick={logout} className="w-full text-slate-500">
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

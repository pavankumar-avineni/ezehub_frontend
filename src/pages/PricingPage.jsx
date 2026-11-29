import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import PricingSection from '@/components/shared/PricingSection';
import { Button } from '@/components/ui/button';

export default function PricingPage() {
  const navigate = useNavigate();
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem('ezehub-theme') === 'dark'; } catch { return false; }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('ezehub-theme', dark ? 'dark' : 'light'); } catch { /* ignore */ }
  }, [dark]);

  return (
    <div className="min-h-screen premium-bg">
      <nav className="sticky top-0 z-30 liquid-glass border-t-0 border-x-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link to="/login" className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 dark:bg-zinc-100 text-xs font-semibold text-white dark:text-zinc-950">
              E
            </div>
            <span className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">EzeHub</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={dark ? 'Light theme' : 'Dark theme'}
              onClick={() => setDark((d) => !d)}
            >
              {dark ? <Sun className="h-4 w-4 text-zinc-300" /> : <Moon className="h-4 w-4 text-zinc-600" />}
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/login">Sign In</Link>
            </Button>
            <Button size="sm" onClick={() => navigate('/login')}>
              Get Started
            </Button>
          </div>
        </div>
      </nav>
      <section className="py-12 sm:py-16 px-4 sm:px-6">
        <PricingSection onGetStarted={() => navigate('/login')} />
      </section>
    </div>
  );
}

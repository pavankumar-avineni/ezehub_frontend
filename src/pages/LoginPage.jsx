import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Loader2, Building2, Users, IndianRupee, Shield, Bed, BarChart3, Utensils,
  Megaphone, MessageSquare, Bell, Check, Smartphone, Globe, ArrowRight,
  Menu, X, Moon, Sun, CheckCircle2, Layers,
} from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import api, { LOGIN_MESSAGE_KEY } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PasswordInput } from '@/components/shared/PasswordInput';
import { PhoneInput } from '@/components/shared/PhoneInput';
import { FormAlert } from '@/components/shared/FormAlert';
import { ShinyText, SpotlightCard, FloatingVariation, Magnet } from '@/components/ui/react-bits';
import { CursorText, DistortMedia } from '@/components/ui/interactive-effects';
import { errorMessage } from '@/lib/errors';
import PricingSection, { usePublicPricing } from '@/components/shared/PricingSection';
import { toast } from '@/hooks/useToast';

const CAPABILITIES = [
  { icon: Building2, title: 'Guided PG Onboarding', desc: 'Configure your PG profile, floors, rooms, and bed slots cleanly from first login.' },
  { icon: Bed, title: 'Capacity-Guarded Bed Map', desc: 'Visual room-by-room bed layout with automatic capacity enforcement and transfers.' },
  { icon: Users, title: 'Resident KYC & Deposits', desc: 'Collect ID proofs, toggle parking only when needed, and auto-post Advance Deposits to Finance.' },
  { icon: IndianRupee, title: 'Rent, UPI & Cash Alerts', desc: 'Generate monthly rent cycles, verify proofs, and dispatch cash receipt alerts automatically.' },
  { icon: Shield, title: 'Read-Only IAM Accounts', desc: 'Issue Read-Only or custom scoped sub-admin logins directly under Roles & Access.' },
  { icon: MessageSquare, title: 'Resident Tickets Desk', desc: 'Receive resident complaints from the app, assign staff, and track resolution threads.' },
  { icon: Utensils, title: '7×4 Food Menu Sync', desc: 'Publish Breakfast, Lunch, Snack, and Dinner schedules across all 7 days with instant sync.' },
  { icon: BarChart3, title: 'Property Finance Ledger', desc: 'Track income, deposits, expenses, net cashflow, and overdue resident dues.' },
  { icon: Bell, title: 'Unified Operations Feed', desc: 'Instant in-app notifications for cash payments, proofs, visitor entries, and tickets.' },
];

const COMMERCIAL_BENEFITS = [
  'Instant app-based visitor verification with zero external SMS charges',
  'Synchronized web console alongside native Android & iOS companion apps',
  'Cloud document archive for resident ID proofs and stay agreements',
  'Strict per-organization data isolation with Read-Only IAM sub-admin access',
  'Transparent per-bed billing — activate optional modules only when required',
  'Structured first-login setup wizard to take your PG live in minutes',
];

export default function LoginPage() {
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signupForm, setSignupForm] = useState({
    businessName: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
  });
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem('ezehub-theme') === 'dark'; } catch { return false; }
  });

  const [sessionMsg] = useState(() => sessionStorage.getItem(LOGIN_MESSAGE_KEY) || '');
  useEffect(() => { sessionStorage.removeItem(LOGIN_MESSAGE_KEY); }, []);
  const [error, setError] = useState(sessionMsg);
  const [showAuthModal, setShowAuthModal] = useState(!!sessionMsg);

  const setAuth = useAuthStore((s) => s.setAuth);
  const { data: pricing } = usePublicPricing();
  const trialLabel = pricing?.trialDays > 0 ? `${pricing.trialDays}-day free trial` : 'Flexible billing';
  const navigate = useNavigate();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('ezehub-theme', dark ? 'dark' : 'light'); } catch { /* ignore */ }
  }, [dark]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/auth/login', { email: email.trim(), password });
      setAuth(data.data);
      toast.success('Signed in successfully');
      navigate('/');
    } catch (err) {
      setError(errorMessage(err) || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!signupForm.businessName.trim() || signupForm.businessName.trim().length < 2) {
      setError('Business name must be at least 2 characters');
      return;
    }
    if (!/^\d{10}$/.test(signupForm.phone)) {
      setError('Phone number must be exactly 10 digits');
      return;
    }
    if (signupForm.password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    if (signupForm.password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post('/auth/signup', {
        ...signupForm,
        businessName: signupForm.businessName.trim(),
        firstName: signupForm.firstName.trim(),
        lastName: signupForm.lastName.trim(),
        email: signupForm.email.trim(),
      });
      setAuth(data.data);
      toast.success('Workspace created', 'Welcome to EzeHub!');
      navigate('/');
    } catch (err) {
      setError(errorMessage(err) || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const openSignIn = () => {
    setMode('signin');
    setError('');
    setMobileMenu(false);
    setShowAuthModal(true);
  };

  const openSignUp = () => {
    setMode('signup');
    setError('');
    setMobileMenu(false);
    setShowAuthModal(true);
  };

  return (
    <div className="min-h-screen premium-bg text-zinc-900 dark:text-zinc-100">
      {/* Frosted Header */}
      <header className="sticky top-0 z-40 liquid-glass border-t-0 border-x-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <a href="#" className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-[#C89B3C] to-[#E5C158] text-xs font-bold text-zinc-950">
              E
            </div>
            <span className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">EzeHub</span>
            <span className="hidden sm:inline-block rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-amber-800 dark:text-amber-300">
              PG OS
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-zinc-600 dark:text-zinc-400">
            <a href="#features" className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">Capabilities</a>
            <a href="#pricing" className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">Pricing</a>
            <a href="#platform" className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">Ecosystem</a>
          </nav>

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
            <div className="hidden sm:flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={openSignIn}>
                Sign In
              </Button>
              <Button size="sm" onClick={openSignUp}>
                Start Free Trial
              </Button>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label="Toggle menu"
              onClick={() => setMobileMenu((v) => !v)}
            >
              {mobileMenu ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {/* Mobile menu dropdown */}
        {mobileMenu && (
          <div className="md:hidden border-t border-zinc-200 dark:border-white/[0.08] glass-chrome border-x-0 border-b-0 px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-2 text-[13px] font-medium text-zinc-700 dark:text-zinc-200">
              <a href="#features" onClick={() => setMobileMenu(false)} className="py-1.5">Capabilities</a>
              <a href="#pricing" onClick={() => setMobileMenu(false)} className="py-1.5">Pricing</a>
              <a href="#platform" onClick={() => setMobileMenu(false)} className="py-1.5">Ecosystem</a>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-200/70 dark:border-white/[0.08]">
              <Button variant="outline" onClick={openSignIn}>Sign In</Button>
              <Button onClick={openSignUp}>Start Free Trial</Button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="py-16 sm:py-24 px-4 sm:px-6 border-b border-zinc-200/80 dark:border-white/[0.06]">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Operations OS for Paying Guests &amp; Hostels
            </span>

            <h1 className="text-4xl sm:text-5xl font-semibold tracking-[-0.03em] text-zinc-950 dark:text-white leading-[1.08]">
              <CursorText>Property &amp; resident control</CursorText>{' '}
              <ShinyText>built for precision.</ShinyText>
            </h1>

            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 max-w-xl mx-auto lg:mx-0 leading-relaxed">
              Manage rooms, single-bed capacities, resident check-ins, advance deposits, cash/UPI rent collections, 7-day menus, and Read-Only IAM access in one workspace.
            </p>

            <div className="flex flex-col sm:flex-row gap-2.5 justify-center lg:justify-start">
              <Magnet>
                <Button size="lg" onClick={openSignUp}>
                  Start Free Trial <ArrowRight className="h-4 w-4" />
                </Button>
              </Magnet>
              <Magnet strength={0.14}>
                <Button variant="outline" size="lg" onClick={openSignIn}>
                  Sign In to Workspace
                </Button>
              </Magnet>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-6 gap-y-2 pt-2 text-xs text-zinc-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-500" /> {trialLabel}</span>
              <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-500" /> No credit card needed</span>
              <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-500" /> Web + Resident &amp; Manager Apps</span>
            </div>
          </div>

          {/* Floating Raycast + Gold Preview */}
          <div className="lg:col-span-6">
            <FloatingVariation variant="a">
              <DistortMedia className="rounded-xl">
                <SpotlightCard className="rounded-xl glass-chrome shadow-elevated overflow-hidden">
              <div className="flex items-center justify-between border-b border-zinc-200/75 dark:border-white/[0.07] px-4 py-2.5 bg-zinc-50/70 dark:bg-white/[0.02]">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                  <span className="ml-2 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">workspace / rooms-and-beds</span>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Live
                </span>
              </div>

              <div className="p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-lg border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0D0E12] p-3">
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Occupancy</p>
                    <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-50 mt-0.5 tabular-nums">94.2%</p>
                    <p className="text-[11px] text-zinc-400 tabular-nums">48 / 51 beds</p>
                  </div>
                  <div className="rounded-lg border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0D0E12] p-3">
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Collected</p>
                    <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-50 mt-0.5 tabular-nums">₹4.80L</p>
                    <p className="text-[11px] text-zinc-400">UPI &amp; Cash</p>
                  </div>
                  <div className="rounded-lg border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0D0E12] p-3">
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">IAM Access</p>
                    <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-50 mt-0.5">Read-Only</p>
                    <p className="text-[11px] text-zinc-400">Sub-admins</p>
                  </div>
                </div>

                <div className="rounded-lg border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0D0E12] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-medium text-zinc-700 dark:text-zinc-200">
                    <span>Floor 2 · Live Bed Capacity</span>
                    <span className="font-mono text-[11px] text-zinc-400 tabular-nums">12 / 14</span>
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {Array.from({ length: 14 }).map((_, idx) => {
                      const available = idx === 4 || idx === 11;
                      return (
                        <div
                          key={idx}
                          className={`rounded-md py-1.5 text-center font-mono text-[11px] font-medium border ${
                            available
                              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : 'border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          B{idx + 1}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
              </SpotlightCard>
              </DistortMedia>
            </FloatingVariation>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="features" className="py-16 sm:py-20 px-4 sm:px-6 border-b border-zinc-200/80 dark:border-white/[0.06]">
        <div className="max-w-6xl mx-auto">
          <div className="max-w-xl mb-10">
            <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Capabilities</p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950 dark:text-white mt-1.5">
              Built for daily PG &amp; hostel operations
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-zinc-200/80 dark:border-amber-500/15 rounded-xl overflow-hidden bg-white dark:bg-[#101014]">
            {CAPABILITIES.map((f, i) => (
              <SpotlightCard
                key={i}
                className="p-6 border-r border-b border-zinc-200/80 dark:border-amber-500/15 space-y-2 hover:bg-amber-500/[0.03] transition-colors"
              >
                <f.icon className="h-4 w-4 text-amber-700 dark:text-amber-300" strokeWidth={1.75} />
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">{f.title}</h3>
                <p className="text-[13px] text-zinc-500 dark:text-zinc-400 leading-relaxed">{f.desc}</p>
              </SpotlightCard>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-16 sm:py-20 px-4 sm:px-6 border-b border-zinc-200/80 dark:border-white/[0.06]">
        <PricingSection onGetStarted={openSignUp} />
      </section>

      {/* Platform Ecosystem Section */}
      <section id="platform" className="py-16 sm:py-20 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Ecosystem</p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950 dark:text-white">
              Connected across owners, staff, and residents
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Synchronize room availability, advance deposits, cash collection receipts, and complaints seamlessly across web and mobile.
            </p>
            <div className="space-y-2.5 pt-2">
              {COMMERCIAL_BENEFITS.map((item, i) => (
                <div key={i} className="flex items-start gap-2.5 text-[13px] text-zinc-700 dark:text-zinc-300">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3.5">
            <div className="glass-card p-5 space-y-1.5">
              <Globe className="h-4 w-4 text-zinc-700 dark:text-zinc-300 mb-2" />
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Operations Web Portal</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Desktop command center with ⌘K quick jump, guided onboarding, and live room availability.
              </p>
            </div>
            <div className="glass-card p-5 space-y-1.5">
              <Smartphone className="h-4 w-4 text-zinc-700 dark:text-zinc-300 mb-2" />
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Manager Mobile App</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Verify visitor OTPs, inspect rooms, confirm rent proofs, and resolve issues on site.
              </p>
            </div>
            <div className="glass-card p-5 space-y-1.5">
              <Megaphone className="h-4 w-4 text-zinc-700 dark:text-zinc-300 mb-2" />
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Resident Mobile App</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Upload rent proofs, view 7-day menus, check notices, and raise complaints directly.
              </p>
            </div>
            <div className="glass-card p-5 space-y-1.5">
              <Layers className="h-4 w-4 text-zinc-700 dark:text-zinc-300 mb-2" />
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">IAM Governance</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Create Read-Only sub-admin accounts and custom module roles in seconds.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Inverted Clean CTA */}
      <section className="py-10 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto rounded-2xl bg-zinc-950 dark:bg-zinc-100 text-zinc-50 dark:text-zinc-950 p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">Ready to configure your workspace?</h2>
            <p className="text-xs sm:text-sm opacity-75">
              Start a free workspace or sign in using your organization admin or sub-admin account.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Button
              size="lg"
              variant="secondary"
              onClick={openSignUp}
              className="bg-white text-zinc-950 hover:bg-zinc-200 dark:bg-zinc-950 dark:text-zinc-50 dark:hover:bg-zinc-800"
            >
              Start Free Trial <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={openSignIn}
              className="border-zinc-700 bg-transparent text-white hover:bg-zinc-800 dark:border-zinc-300 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              Sign In
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-200/80 dark:border-white/[0.07] py-6 px-4 sm:px-6 mt-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded bg-zinc-900 dark:bg-zinc-100 text-[11px] font-semibold text-white dark:text-zinc-950">E</span>
            <span className="font-medium text-zinc-800 dark:text-zinc-200">EzeHub</span>
            <span>· PG Operations OS</span>
          </div>
          <p>© {new Date().getFullYear()} EzeHub. All rights reserved.</p>
        </div>
      </footer>

      {/* Sign In / Sign Up Dialog */}
      <Dialog open={showAuthModal} onOpenChange={(o) => { setShowAuthModal(o); if (!o) setError(''); }}>
        <DialogContent className="max-w-md sm:max-w-lg">
          <DialogHeader className="text-center items-center pr-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-900 dark:bg-zinc-100 text-base font-semibold text-white dark:text-zinc-950 mb-2">
              E
            </div>
            <DialogTitle className="text-lg">
              {mode === 'signin' ? 'Sign in to EzeHub' : 'Create your PG workspace'}
            </DialogTitle>
            <DialogDescription>
              {mode === 'signin'
                ? 'Access your tenant operations, sub-admin view, or platform console'
                : pricing?.trialDays > 0
                  ? `Start your ${pricing.trialDays}-day free trial with guided PG setup`
                  : 'Set up your property management account in under 2 minutes'}
            </DialogDescription>
          </DialogHeader>

          <Tabs value={mode} onValueChange={(v) => { setMode(v); setError(''); }} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="signin">Sign In</TabsTrigger>
              <TabsTrigger value="signup">Create Account</TabsTrigger>
            </TabsList>
          </Tabs>

          {error && <FormAlert message={error} className="mt-3" />}

          {mode === 'signin' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4 mt-2">
              <div className="space-y-1.5">
                <Label htmlFor="signin-email">Email</Label>
                <Input
                  id="signin-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="you@example.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="signin-password">Password</Label>
                <PasswordInput
                  id="signin-password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
              <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
                New to EzeHub?{' '}
                <button
                  type="button"
                  onClick={() => { setMode('signup'); setError(''); }}
                  className="font-medium text-zinc-900 dark:text-zinc-100 underline underline-offset-4"
                >
                  Create an account
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleSignupSubmit} className="space-y-3.5 mt-2">
              <div className="space-y-1.5">
                <Label htmlFor="signup-business">PG / Business Name *</Label>
                <Input
                  id="signup-business"
                  value={signupForm.businessName}
                  onChange={(e) => setSignupForm({ ...signupForm, businessName: e.target.value })}
                  required
                  placeholder="e.g. Royal Living PG"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="signup-first">First Name *</Label>
                  <Input
                    id="signup-first"
                    value={signupForm.firstName}
                    onChange={(e) => setSignupForm({ ...signupForm, firstName: e.target.value })}
                    required
                    placeholder="John"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="signup-last">Last Name *</Label>
                  <Input
                    id="signup-last"
                    value={signupForm.lastName}
                    onChange={(e) => setSignupForm({ ...signupForm, lastName: e.target.value })}
                    required
                    placeholder="Doe"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="signup-email">Email *</Label>
                  <Input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    value={signupForm.email}
                    onChange={(e) => setSignupForm({ ...signupForm, email: e.target.value })}
                    required
                    placeholder="owner@example.com"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="signup-phone">Phone (10 digits) *</Label>
                    <span className="font-mono text-[11px] text-zinc-400 tabular-nums">{signupForm.phone.length}/10</span>
                  </div>
                  <PhoneInput
                    id="signup-phone"
                    required
                    value={signupForm.phone}
                    onValueChange={(phone) => setSignupForm({ ...signupForm, phone })}
                    className="font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="signup-pass">Password (min 8) *</Label>
                  <PasswordInput
                    id="signup-pass"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={signupForm.password}
                    onChange={(e) => setSignupForm({ ...signupForm, password: e.target.value })}
                    placeholder="••••••••"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="signup-confirm">Confirm Password *</Label>
                  <PasswordInput
                    id="signup-confirm"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                </div>
              </div>
              <Button type="submit" className="w-full mt-1" disabled={loading}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {loading ? 'Creating workspace...' : 'Start Free Trial'}
              </Button>
              <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => { setMode('signin'); setError(''); }}
                  className="font-medium text-zinc-900 dark:text-zinc-100 underline underline-offset-4"
                >
                  Sign in
                </button>
              </p>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

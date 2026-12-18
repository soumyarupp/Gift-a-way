import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, KeyRound, Lock, Mail, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import {
  ChristmasTreeIllustration,
  SantaSortLogo,
  SnowfallOverlay,
  WrappedGiftIllustration,
} from '@/components/christmas/ChristmasIllustrations';
import { ENV } from '@/config/env';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { UserRole } from '@/types';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { loginDemo, loginWithEmail } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: 'clara@northstar.io', password: 'demo-password' },
  });

  const redirectForRole = (role: UserRole) => {
    if (role === 'organizer') navigate('/organizer');
    else if (role === 'participant') navigate('/participant');
    else navigate('/admin');
  };

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitting(true);
    try {
      const user = await loginWithEmail(values.email, values.password);
      showToast({
        title: `Welcome back, ${user.name}!`,
        description: `Signed in as ${user.role}.`,
        variant: 'success',
      });
      redirectForRole(user.role);
    } catch (err) {
      showToast({
        title: 'Sign-in failed',
        description: err instanceof Error ? err.message : 'Unable to sign in.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDemo = async (role: UserRole) => {
    setSubmitting(true);
    try {
      const user = await loginDemo(role);
      showToast({
        title: `Signed in as ${user.name}`,
        description: `Demo ${role} session started.`,
        variant: 'success',
      });
      redirectForRole(role);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-festive-gradient flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 overflow-hidden">
      <SnowfallOverlay count={16} />

      <div className="relative z-10 mx-auto grid w-full max-w-5xl gap-8 lg:grid-cols-12 items-center">
        {/* Left festive brand panel */}
        <div className="lg:col-span-5 text-christmas-snow space-y-6">
          <Link to="/" className="inline-block">
            <SantaSortLogo inverted />
          </Link>
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-christmas-gold/40 bg-white/10 px-3 py-1 text-xs font-semibold text-christmas-gold">
              <Sparkles className="h-3.5 w-3.5" />
              Amazon Cognito Ready
            </span>
            <h1 className="mt-4 font-display text-3xl sm:text-4xl font-bold leading-tight">
              Step Inside Your Holiday Gift Exchange
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-christmas-snow/80">
              Sign in to manage events, configure bipartite restrictions, reveal your private Secret Santa recipient, or monitor AWS infrastructure.
            </p>
          </div>

          <div className="hidden lg:flex items-end justify-center gap-4 pt-2">
            <ChristmasTreeIllustration className="h-44 w-36" />
            <WrappedGiftIllustration className="h-40 w-40 animate-float-gentle" />
          </div>

          <div className="rounded-2xl border border-christmas-gold/25 bg-black/20 p-4 text-xs text-christmas-snow/75 space-y-1">
            <p className="font-semibold text-christmas-gold flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4" />
              Zero-Leak Assignment Architecture
            </p>
            <p>
              User Pool: <code className="font-mono text-white">{ENV.AWS.COGNITO_USER_POOL_ID}</code>
            </p>
            <p>Assignments are authorized per authenticated Cognito subject (`sub`).</p>
          </div>
        </div>

        {/* Right sign-in card */}
        <div className="lg:col-span-7">
          <div className="rounded-3xl border border-christmas-gold/30 bg-christmas-snow p-6 sm:p-8 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-bold text-christmas-navy">Sign In</h2>
                <p className="text-xs text-christmas-navy/65 mt-0.5">
                  Use your email or launch a 1-click demo role below
                </p>
              </div>
              <Link
                to="/register"
                className="text-xs font-semibold text-christmas-emerald hover:underline"
              >
                Need an account? Register
              </Link>
            </div>

            {/* 1-Click Demo Role Access */}
            <div className="mt-5 rounded-2xl border border-christmas-gold/35 bg-christmas-cream/60 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-christmas-navy/70">
                Instant Demo Accounts (Hackathon Preview)
              </p>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleQuickDemo('organizer')}
                  className="flex flex-col items-start rounded-xl border border-christmas-emerald/30 bg-white p-3 text-left transition-all hover:border-christmas-emerald hover:shadow-sm"
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-christmas-emerald">
                    <UserCheck className="h-3.5 w-3.5" />
                    Organizer
                  </span>
                  <span className="mt-1 text-[11px] font-medium text-christmas-navy">Clara Vance</span>
                  <span className="text-[10px] text-christmas-navy/55">clara@northstar.io</span>
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleQuickDemo('participant')}
                  className="flex flex-col items-start rounded-xl border border-christmas-red/30 bg-white p-3 text-left transition-all hover:border-christmas-red hover:shadow-sm"
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-christmas-red">
                    <Sparkles className="h-3.5 w-3.5" />
                    Participant
                  </span>
                  <span className="mt-1 text-[11px] font-medium text-christmas-navy">Liam Chen</span>
                  <span className="text-[10px] text-christmas-navy/55">liam@northstar.io</span>
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleQuickDemo('admin')}
                  className="flex flex-col items-start rounded-xl border border-christmas-navy/25 bg-white p-3 text-left transition-all hover:border-christmas-navy hover:shadow-sm"
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-christmas-navy">
                    <KeyRound className="h-3.5 w-3.5" />
                    System Admin
                  </span>
                  <span className="mt-1 text-[11px] font-medium text-christmas-navy">Marcus Sterling</span>
                  <span className="text-[10px] text-christmas-navy/55">marcus.admin@santasort.aws</span>
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
              <div>
                <label htmlFor="email" className="block text-xs font-semibold text-christmas-navy mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-christmas-navy/40" />
                  <input
                    id="email"
                    type="email"
                    {...register('email')}
                    className="input-festive pl-10"
                    placeholder="you@company.com"
                  />
                </div>
                {errors.email && (
                  <p className="mt-1 text-xs text-christmas-red">{errors.email.message}</p>
                )}
                <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] text-christmas-navy/60">
                  <span>Fill email:</span>
                  <button
                    type="button"
                    onClick={() => setValue('email', 'clara@northstar.io')}
                    className="underline hover:text-christmas-emerald"
                  >
                    Organizer
                  </button>
                  <button
                    type="button"
                    onClick={() => setValue('email', 'liam@northstar.io')}
                    className="underline hover:text-christmas-red"
                  >
                    Participant
                  </button>
                  <button
                    type="button"
                    onClick={() => setValue('email', 'marcus.admin@santasort.aws')}
                    className="underline hover:text-christmas-navy"
                  >
                    Admin
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-xs font-semibold text-christmas-navy mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-christmas-navy/40" />
                  <input
                    id="password"
                    type="password"
                    {...register('password')}
                    className="input-festive pl-10"
                    placeholder="••••••••"
                  />
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-christmas-red">{errors.password.message}</p>
                )}
              </div>

              <button type="submit" disabled={submitting} className="btn-emerald w-full py-3">
                {submitting ? 'Signing in...' : 'Sign In to SantaSort'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

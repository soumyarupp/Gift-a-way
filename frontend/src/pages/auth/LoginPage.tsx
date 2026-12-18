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
import { ApiError } from '@/services/api';
import { authService } from '@/services/auth';
import { Modal } from '@/components/ui/Modal';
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

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<'request' | 'reset'>('request');
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const [verifyOpen, setVerifyOpen] = useState(false);
  const [verifyEmailAddr, setVerifyEmailAddr] = useState('');
  const [verifyPassword, setVerifyPassword] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyBusy, setVerifyBusy] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: ENV.ENABLE_DEMO_MODE
      ? { email: 'clara@northstar.io', password: 'demo-password' }
      : { email: '', password: '' },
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
      if (err instanceof ApiError && err.code === 'USER_NOT_CONFIRMED') {
        setVerifyEmailAddr(values.email);
        setVerifyPassword(values.password);
        setVerifyCode('');
        setVerifyOpen(true);
        showToast({
          title: 'Email verification required',
          description: 'Enter the 6-digit verification code sent to your email.',
          variant: 'info',
        });
        return;
      }
      showToast({
        title: 'Sign-in failed',
        description: err instanceof Error ? err.message : 'Unable to sign in.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    setResetBusy(true);
    try {
      await authService.forgotPassword(resetEmail.trim());
      setForgotStep('reset');
      showToast({
        title: 'Reset code sent',
        description: 'Check your email for the password reset verification code.',
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Request failed',
        description: err instanceof Error ? err.message : 'Unable to send reset code.',
        variant: 'error',
      });
    } finally {
      setResetBusy(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetBusy(true);
    try {
      await authService.resetPassword(resetEmail.trim(), resetCode.trim(), newPassword);
      showToast({
        title: 'Password updated',
        description: 'You can now sign in with your new password.',
        variant: 'success',
      });
      setValue('email', resetEmail.trim());
      setValue('password', '');
      setForgotOpen(false);
      setForgotStep('request');
      setResetCode('');
      setNewPassword('');
    } catch (err) {
      showToast({
        title: 'Reset failed',
        description: err instanceof Error ? err.message : 'Invalid code or password policy error.',
        variant: 'error',
      });
    } finally {
      setResetBusy(false);
    }
  };

  const handleConfirmEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyBusy(true);
    try {
      await authService.verifyEmail(verifyEmailAddr, verifyCode.trim());
      const user = await loginWithEmail(verifyEmailAddr, verifyPassword);
      setVerifyOpen(false);
      showToast({
        title: `Email verified! Welcome, ${user.name}!`,
        description: `Signed in as ${user.role}.`,
        variant: 'success',
      });
      redirectForRole(user.role);
    } catch (err) {
      showToast({
        title: 'Verification failed',
        description: err instanceof Error ? err.message : 'Invalid verification code.',
        variant: 'error',
      });
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!verifyEmailAddr) return;
    setVerifyBusy(true);
    try {
      await authService.resendVerification(verifyEmailAddr);
      showToast({
        title: 'Verification code resent',
        description: `A new code was sent to ${verifyEmailAddr}.`,
        variant: 'info',
      });
    } catch (err) {
      showToast({
        title: 'Could not resend code',
        description: err instanceof Error ? err.message : 'Please try again shortly.',
        variant: 'error',
      });
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleQuickDemo = async (role: UserRole) => {
    setSubmitting(true);
    try {
      const user = await loginDemo(role);
      showToast({
        title: `Signed in as ${user.name}`,
        description: `Signed in with ${role} account.`,
        variant: 'success',
      });
      redirectForRole(role);
    } catch (err) {
      showToast({
        title: 'Sign-in failed',
        description: err instanceof Error ? err.message : 'Unable to connect to server.',
        variant: 'error',
      });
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
              Season&apos;s Greetings · Gift-A-Way
            </span>
            <h1 className="mt-4 font-display text-3xl sm:text-4xl font-bold leading-tight">
              Step Inside Your Holiday Gift Exchange
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-christmas-snow/80">
              Sign in to host holiday gift exchanges, set pairing rules, or unwrap your secret recipient.
            </p>
          </div>

          <div className="hidden lg:flex items-end justify-center gap-4 pt-2">
            <ChristmasTreeIllustration className="h-44 w-36" />
            <WrappedGiftIllustration className="h-40 w-40 animate-float-gentle" />
          </div>

          <div className="rounded-2xl border border-christmas-gold/25 bg-black/20 p-4 text-xs text-christmas-snow/75 space-y-1">
            <p className="font-semibold text-christmas-gold flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4" />
              Secret Santa Privacy Promise
            </p>
            <p>
              Only you can see who you are gifting to—keeping every Secret Santa surprise merry and confidential.
            </p>
          </div>
        </div>

        {/* Right sign-in card */}
        <div className="lg:col-span-7">
          <div className="rounded-3xl border border-christmas-gold/30 bg-christmas-snow p-6 sm:p-8 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-bold text-christmas-navy">Sign In</h2>
                <p className="text-xs text-christmas-navy/65 mt-0.5">
                  {ENV.ENABLE_DEMO_MODE
                    ? 'Use your email or launch a 1-click demo role below'
                    : 'Sign in with your verified Gift-A-Way account'}
                </p>
              </div>
              <Link
                to="/register"
                className="text-xs font-semibold text-christmas-emerald hover:underline"
              >
                Need an account? Register
              </Link>
            </div>

            {/* 1-Click Demo Role Access (Local Dev / Demo Mode only) */}
            {ENV.ENABLE_DEMO_MODE && (
              <div className="mt-5 rounded-2xl border border-christmas-gold/35 bg-christmas-cream/60 p-4">
                <div className="grid gap-2.5 sm:grid-cols-3">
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
                    <span className="text-[10px] text-christmas-navy/55">marcus.admin@giftaway.org</span>
                  </button>
                </div>
              </div>
            )}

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
                {ENV.ENABLE_DEMO_MODE && (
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
                      onClick={() => setValue('email', 'marcus.admin@giftaway.org')}
                      className="underline hover:text-christmas-navy"
                    >
                      Admin
                    </button>
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="password" className="block text-xs font-semibold text-christmas-navy">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotStep('request');
                      setForgotOpen(true);
                    }}
                    className="text-xs font-semibold text-christmas-emerald hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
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
                {submitting ? 'Signing in...' : 'Sign In to Gift-A-Way'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Forgot / Reset Password Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title={forgotStep === 'request' ? 'Reset Your Password' : 'Enter Reset Code'}
        subtitle={
          forgotStep === 'request'
            ? 'We will send a verification code to your email address.'
            : `Enter the code sent to ${resetEmail} and choose a new password.`
        }
        maxWidth="max-w-md"
      >
        {forgotStep === 'request' ? (
          <form onSubmit={handleRequestReset} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">
                Account Email
              </label>
              <input
                type="email"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="you@company.com"
                className="input-festive"
                required
              />
            </div>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setForgotOpen(false)} className="btn-outline">
                Cancel
              </button>
              <button type="submit" disabled={resetBusy} className="btn-emerald">
                {resetBusy ? 'Sending...' : 'Send Reset Code'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleConfirmReset} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">
                Verification Code
              </label>
              <input
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                placeholder="6-digit code"
                className="input-festive font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">
                New Password (min 8 chars, upper, lower, number)
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="input-festive"
                minLength={8}
                required
              />
            </div>
            <div className="flex justify-between gap-3">
              <button
                type="button"
                onClick={() => setForgotStep('request')}
                className="btn-outline"
              >
                Back
              </button>
              <button type="submit" disabled={resetBusy} className="btn-gold">
                {resetBusy ? 'Resetting...' : 'Reset Password'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Email Verification Modal */}
      <Modal
        open={verifyOpen}
        onClose={() => setVerifyOpen(false)}
        title="Verify Your Email"
        subtitle={`Enter the 6-digit verification code sent to ${verifyEmailAddr}.`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleConfirmEmail} className="space-y-4">
          <input
            value={verifyCode}
            onChange={(e) => setVerifyCode(e.target.value)}
            placeholder="6-digit code"
            className="input-festive font-mono"
            required
          />
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={verifyBusy}
              className="text-xs font-semibold text-christmas-emerald hover:underline"
            >
              Resend verification code
            </button>
            <div className="flex gap-2">
              <button type="button" onClick={() => setVerifyOpen(false)} className="btn-outline">
                Cancel
              </button>
              <button type="submit" disabled={verifyBusy} className="btn-gold">
                {verifyBusy ? 'Verifying...' : 'Verify & Sign In'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}

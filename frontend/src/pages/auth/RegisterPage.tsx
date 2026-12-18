import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Building2, Lock, Mail, Ticket, User } from 'lucide-react';
import {
  SantaSortLogo,
  SnowfallOverlay,
  WrappedGiftIllustration,
} from '@/components/christmas/ChristmasIllustrations';
import { ENV } from '@/config/env';
import { Modal } from '@/components/ui/Modal';
import { authService } from '@/services/auth';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { cn } from '@/utils/cn';

const registerSchema = z.object({
  name: z.string().min(2, 'Full name is required'),
  email: z.string().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Include at least one uppercase letter')
    .regex(/[a-z]/, 'Include at least one lowercase letter')
    .regex(/[0-9]/, 'Include at least one number'),
  role: z.enum(['organizer', 'participant']),
  department: z.string().optional(),
  inviteCode: z.string().optional(),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { register: registerUser, loginWithEmail } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [submitting, setSubmitting] = useState(false);

  const [verifyOpen, setVerifyOpen] = useState(false);
  const [pendingCreds, setPendingCreds] = useState<{
    email: string;
    password: string;
    role: 'organizer' | 'participant';
  } | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifying, setVerifying] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: 'participant',
      inviteCode: searchParams.get('code') || (ENV.ENABLE_DEMO_MODE ? 'SNOW-ENG-2026' : ''),
    },
  });

  const selectedRole = watch('role');

  const onSubmit = async (values: RegisterFormValues) => {
    setSubmitting(true);
    try {
      const res = await registerUser(values);
      if (res.requiresVerification) {
        setPendingCreds({
          email: values.email,
          password: values.password,
          role: values.role,
        });
        setVerifyCode('');
        setVerifyOpen(true);
        showToast({
          title: 'Verification code sent!',
          description: `Check ${values.email} for your 6-digit confirmation code.`,
          variant: 'info',
        });
        return;
      }

      showToast({
        title: `Welcome to Gift-A-Way, ${res.user.name}!`,
        description:
          res.user.role === 'organizer'
            ? 'Your organizer workspace is ready.'
            : 'Your participant portal is ready.',
        variant: 'success',
      });
      navigate(res.user.role === 'organizer' ? '/organizer' : '/participant');
    } catch (err) {
      showToast({
        title: 'Registration failed',
        description: err instanceof Error ? err.message : 'Unable to register.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingCreds || !verifyCode.trim()) return;
    setVerifying(true);
    try {
      await authService.verifyEmail(pendingCreds.email, verifyCode.trim());
      const user = await loginWithEmail(pendingCreds.email, pendingCreds.password);
      setVerifyOpen(false);
      showToast({
        title: `Welcome to Gift-A-Way, ${user.name}!`,
        description: 'Your email is verified and your account is ready.',
        variant: 'success',
      });
      navigate(user.role === 'organizer' ? '/organizer' : '/participant');
    } catch (err) {
      showToast({
        title: 'Verification failed',
        description: err instanceof Error ? err.message : 'Invalid verification code.',
        variant: 'error',
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleResendCode = async () => {
    if (!pendingCreds) return;
    setVerifying(true);
    try {
      await authService.resendVerification(pendingCreds.email);
      showToast({
        title: 'Code resent',
        description: `A new verification code was sent to ${pendingCreds.email}.`,
        variant: 'info',
      });
    } catch (err) {
      showToast({
        title: 'Could not resend code',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-festive-gradient flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 overflow-hidden">
      <SnowfallOverlay count={14} />

      <div className="relative z-10 mx-auto grid w-full max-w-5xl gap-8 lg:grid-cols-12 items-center">
        <div className="lg:col-span-5 text-christmas-snow space-y-5">
          <Link to="/" className="inline-block">
            <SantaSortLogo inverted />
          </Link>
          <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight">
            Create Your Festive Account
          </h1>
          <p className="text-sm leading-relaxed text-christmas-snow/80">
            Host an entire company Secret Santa exchange as an Organizer, or join an invitation with your team’s event code.
          </p>
          <div className="hidden lg:flex justify-center pt-4">
            <WrappedGiftIllustration className="h-44 w-44 animate-float-gentle" accentColor="#176B45" />
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-3xl border border-christmas-gold/30 bg-christmas-snow p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-christmas-navy">Get Started</h2>
              <Link to="/login" className="text-xs font-semibold text-christmas-emerald hover:underline">
                Already have an account? Sign in
              </Link>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
              {/* Role Picker */}
              <div>
                <span className="block text-xs font-semibold text-christmas-navy mb-2">
                  Select Your Role
                </span>
                <div className="grid grid-cols-2 gap-3">
                  {(['participant', 'organizer'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setValue('role', r)}
                      className={cn(
                        'rounded-xl border p-3 text-left transition-all',
                        selectedRole === r
                          ? 'border-christmas-emerald bg-christmas-emerald-light/70 ring-1 ring-christmas-emerald'
                          : 'border-christmas-navy/15 bg-white hover:border-christmas-gold'
                      )}
                    >
                      <p className="text-sm font-bold capitalize text-christmas-navy">{r}</p>
                      <p className="text-[11px] text-christmas-navy/65 mt-0.5">
                        {r === 'organizer'
                          ? 'Create events & run smart matching'
                          : 'Join events, build wishlist & reveal match'}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-semibold text-christmas-navy mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-christmas-navy/40" />
                    <input
                      id="reg-name"
                      {...register('name')}
                      className="input-festive pl-10"
                      placeholder="Alex Rivera"
                    />
                  </div>
                  {errors.name && <p className="mt-1 text-xs text-christmas-red">{errors.name.message}</p>}
                </div>

                <div>
                  <label htmlFor="reg-dept" className="block text-xs font-semibold text-christmas-navy mb-1.5">
                    Team / Household
                  </label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-christmas-navy/40" />
                    <input
                      id="reg-dept"
                      {...register('department')}
                      className="input-festive pl-10"
                      placeholder="Product Engineering"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold text-christmas-navy mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-christmas-navy/40" />
                  <input
                    id="reg-email"
                    type="email"
                    {...register('email')}
                    className="input-festive pl-10"
                    placeholder="alex@company.com"
                  />
                </div>
                {errors.email && <p className="mt-1 text-xs text-christmas-red">{errors.email.message}</p>}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-pass" className="block text-xs font-semibold text-christmas-navy mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-christmas-navy/40" />
                    <input
                      id="reg-pass"
                      type="password"
                      {...register('password')}
                      className="input-festive pl-10"
                      placeholder="Min. 8 chars (A-Z, a-z, 0-9)"
                    />
                  </div>
                  {errors.password && (
                    <p className="mt-1 text-xs text-christmas-red">{errors.password.message}</p>
                  )}
                </div>

                {selectedRole === 'participant' && (
                  <div>
                    <label htmlFor="reg-code" className="block text-xs font-semibold text-christmas-navy mb-1.5">
                      Event Invite Code (Optional)
                    </label>
                    <div className="relative">
                      <Ticket className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-christmas-navy/40" />
                      <input
                        id="reg-code"
                        {...register('inviteCode')}
                        className="input-festive pl-10 font-mono uppercase"
                        placeholder="SNOW-ENG-2026"
                      />
                    </div>
                  </div>
                )}
              </div>

              <button type="submit" disabled={submitting} className="btn-gold w-full py-3">
                {submitting ? 'Creating Account...' : 'Create Gift-A-Way Account'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>

      <Modal
        open={verifyOpen}
        onClose={() => setVerifyOpen(false)}
        title="Verify Your Email Address"
        subtitle={`Enter the 6-digit verification code sent to ${pendingCreds?.email || 'your email'}.`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleConfirmCode} className="space-y-4">
          <input
            value={verifyCode}
            onChange={(e) => setVerifyCode(e.target.value)}
            placeholder="6-digit verification code"
            className="input-festive font-mono"
            required
          />
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleResendCode}
              disabled={verifying}
              className="text-xs font-semibold text-christmas-emerald hover:underline"
            >
              Resend code
            </button>
            <div className="flex gap-2">
              <button type="button" onClick={() => setVerifyOpen(false)} className="btn-outline">
                Close
              </button>
              <button type="submit" disabled={verifying} className="btn-gold">
                {verifying ? 'Verifying...' : 'Verify & Continue'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}

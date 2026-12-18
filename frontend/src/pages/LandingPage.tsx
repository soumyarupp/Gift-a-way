import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Gift,
  Snowflake,
  Sparkles,
} from 'lucide-react';
import {
  ChristmasTreeIllustration,
  SantaSortLogo,
  SnowfallOverlay,
  SnowflakeBackdrop,
  TwinklingLightsGarland,
  WinterLandscapeSvg,
  WrappedGiftIllustration,
} from '@/components/christmas/ChristmasIllustrations';
import { useAuth } from '@/context/AuthContext';

const STEPS = [
  {
    step: '01',
    title: 'Create Your Holiday Event',
    description: 'Set exchange dates, budget range, participant caps, and share an instant invite code.',
  },
  {
    step: '02',
    title: 'Set Pairing Restrictions',
    description: 'Block spouses, roommates, or direct managers so everyone gets a fun, fair match.',
  },
  {
    step: '03',
    title: 'Run the Smart Draw',
    description: 'Generate a verified Secret Santa matching in milliseconds—encrypted and delivered privately.',
  },
  {
    step: '04',
    title: 'Unwrap & Exchange Gifts',
    description: 'Participants open their animated gift box reveal, browse wishlists, and track delivery.',
  },
];

export function LandingPage() {
  const { user, isAuthenticated } = useAuth();
  const [searchParams] = useSearchParams();
  const inviteCode = searchParams.get('code');

  if (inviteCode) {
    return <Navigate to={`/register?code=${encodeURIComponent(inviteCode)}`} replace />;
  }

  const dashboardPath =
    user?.role === 'organizer'
      ? '/organizer'
      : user?.role === 'participant'
        ? '/participant'
        : '/admin';

  return (
    <div className="min-h-screen bg-christmas-snow text-christmas-navy">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-christmas-gold/20 bg-christmas-snow/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <SantaSortLogo />
          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-christmas-navy/80">
            <a href="#how-it-works" className="hover:text-christmas-arctic transition-colors">
              How It Works
            </a>
          </nav>
          <div className="flex items-center gap-3">
            {isAuthenticated && user ? (
              <Link to={dashboardPath} className="btn-arctic">
                Go to Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-outline px-4 py-2 text-xs sm:text-sm">
                  Login
                </Link>
                <Link to="/register" className="btn-gold px-4 py-2 text-xs sm:text-sm">
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-festive-gradient text-christmas-snow">
        <SnowflakeBackdrop variant="dark" />
        <SnowfallOverlay count={26} />
        <div className="mx-auto max-w-7xl px-4 pt-14 pb-28 sm:px-6 lg:px-8 lg:pt-20 lg:pb-32 relative z-10">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-200/35 bg-white/10 px-4 py-1.5 text-xs font-semibold tracking-wide text-sky-100 backdrop-blur-sm">
                <Snowflake className="h-3.5 w-3.5 text-christmas-gold" />
                Season&apos;s Greetings · Smart. Secure. Secret.
              </div>

              <h1 className="font-hero text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.1] tracking-tight text-white">
                Make Christmas Magical with{' '}
                <span className="text-christmas-gold">Gift-A-Way.</span>
              </h1>

              <p className="max-w-2xl text-base sm:text-lg leading-relaxed text-sky-50/90">
                Celebrate the magic of Secret Santa with friends, communities, and families. Create cozy holiday exchanges, share thoughtful wishlists, and keep every gift surprise cheerful and secret.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link to="/register" className="btn-gold px-6 py-3.5 text-base">
                  Get Started Free
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-christmas-gold/45 bg-white/10 px-6 py-3.5 text-base font-semibold text-white backdrop-blur-sm transition-all hover:bg-white/20"
                >
                  Login / Try Demo
                </Link>
              </div>
            </motion.div>

            {/* Hero Festive Illustrations */}
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="lg:col-span-5 relative flex flex-col items-center"
            >
              <div className="relative flex items-end justify-center gap-2 rounded-3xl border border-sky-200/30 bg-white/10 p-6 sm:p-8 backdrop-blur-md shadow-2xl">
                <ChristmasTreeIllustration className="h-52 w-40 sm:h-60 sm:w-48" />
                <div className="-ml-6 flex flex-col items-center">
                  <WrappedGiftIllustration className="h-44 w-44 sm:h-52 sm:w-52 animate-float-gentle" />
                </div>
              </div>

              {/* Warm Christmas greeting pill */}
              <div className="mt-4 flex items-center gap-3 rounded-2xl border border-sky-200/60 bg-christmas-snow px-4 py-3 text-christmas-navy shadow-festive">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-christmas-red-light text-christmas-red">
                  <Gift className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-bold">Warm Holiday Wishes &amp; Joyful Surprises</p>
                  <p className="text-[11px] text-christmas-navy/65">
                    Share wishlists, unwrap secrets &amp; spread Christmas cheer
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
        <WinterLandscapeSvg className="absolute bottom-0 left-0 right-0 h-20 w-full" />
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="relative overflow-hidden border-y border-christmas-arctic/20 bg-christmas-cream/70 py-20">
        <SnowflakeBackdrop variant="light" />
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-christmas-arctic">
                <Sparkles className="h-3.5 w-3.5" />
                How Gift-A-Way Works
              </span>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-christmas-navy">
                Four Simple Steps to a Joyful Exchange
              </h2>
            </div>
            <Link to="/login" className="btn-arctic self-start">
              Explore Live Demo
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((item) => (
              <div
                key={item.step}
                className="relative rounded-2xl border border-christmas-gold/30 bg-white p-6 shadow-card"
              >
                <span className="font-mono text-xs font-bold text-christmas-red bg-christmas-red-light px-2.5 py-1 rounded-full">
                  STEP {item.step}
                </span>
                <h3 className="mt-4 font-display text-lg font-bold text-christmas-navy">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-christmas-navy/70 leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Festive Footer */}
      <footer className="border-t border-christmas-gold/25 bg-christmas-navy text-christmas-snow">
        <div className="mx-auto max-w-7xl px-4 pt-3 pb-10 sm:px-6 lg:px-8">
          <TwinklingLightsGarland className="mb-6 opacity-75" />
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div>
              <SantaSortLogo inverted />
              <p className="mt-2 pl-[50px] text-xs text-christmas-snow/70">
                Thoughtful matches, private surprises, and joyful holiday giving.
              </p>
            </div>
            <div className="flex flex-wrap gap-5 text-xs font-medium text-christmas-snow/75">
              <Link to="/login" className="hover:text-christmas-gold">
                Sign In
              </Link>
              <Link to="/register" className="hover:text-christmas-gold">
                Register
              </Link>
              <a href="#how-it-works" className="hover:text-christmas-gold">
                How It Works
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

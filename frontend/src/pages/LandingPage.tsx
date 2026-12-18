import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bell,
  Cloud,
  Gift,
  HeartHandshake,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
  UserX,
} from 'lucide-react';
import {
  ChristmasTreeIllustration,
  SantaSortLogo,
  SnowfallOverlay,
  TwinklingLightsGarland,
  WinterLandscapeSvg,
  WrappedGiftIllustration,
} from '@/components/christmas/ChristmasIllustrations';
import { useAuth } from '@/context/AuthContext';

const FEATURES = [
  {
    title: 'Smart Bipartite Matching',
    description:
      'Powered by Hopcroft–Karp on AWS Lambda to guarantee valid, cycle-safe matches across complex household and team restrictions.',
    icon: Sparkles,
    accent: 'bg-christmas-emerald-light text-christmas-emerald',
  },
  {
    title: 'Zero-Leak Assignment Privacy',
    description:
      'Complete pairings stay encrypted in DynamoDB. Organizers manage rules while participants only ever see their own recipient.',
    icon: Lock,
    accent: 'bg-christmas-red-light text-christmas-red',
  },
  {
    title: 'Intelligent Dropout Reassignment',
    description:
      'When someone withdraws last-minute, SantaSort repairs the matching graph while preserving unaffected gift pairs.',
    icon: UserX,
    accent: 'bg-christmas-gold-light text-christmas-gold-dark',
  },
  {
    title: 'Curated Wishlists & Tracking',
    description:
      'Participants share budget-friendly gift ideas and update purchase-to-delivery milestones in one festive portal.',
    icon: Gift,
    accent: 'bg-christmas-emerald-light text-christmas-emerald',
  },
  {
    title: 'Automated Amazon SES Alerts',
    description:
      'Send crisp holiday invitations, wishlist nudges, assignment reveals, and reassignment updates automatically.',
    icon: Bell,
    accent: 'bg-christmas-red-light text-christmas-red',
  },
  {
    title: 'CloudWatch Operational Insights',
    description:
      'System administrators monitor API latency, Lambda health, and SES deliverability without ever exposing private pairings.',
    icon: Cloud,
    accent: 'bg-christmas-navy/10 text-christmas-navy',
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Create Your Holiday Event',
    description: 'Set exchange dates, budget range, participant caps, and share an instant invite code.',
  },
  {
    step: '02',
    title: 'Set Pairing Restrictions',
    description: 'Block spouses, roommates, or direct managers and verify bipartite feasibility in real time.',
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
            <a href="#features" className="hover:text-christmas-emerald transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-christmas-emerald transition-colors">
              How It Works
            </a>
            <a href="#aws-architecture" className="hover:text-christmas-emerald transition-colors">
              AWS Architecture
            </a>
          </nav>
          <div className="flex items-center gap-3">
            {isAuthenticated && user ? (
              <Link to={dashboardPath} className="btn-emerald">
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
        <SnowfallOverlay count={22} />
        <div className="mx-auto max-w-7xl px-4 pt-14 pb-28 sm:px-6 lg:px-8 lg:pt-20 lg:pb-32 relative z-10">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-christmas-gold/45 bg-white/10 px-4 py-1.5 text-xs font-semibold tracking-wide text-christmas-gold backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5" />
                Smart. Secure. Secret.
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.1] tracking-tight text-white">
                Make Christmas Magical with{' '}
                <span className="text-christmas-gold">SantaSort.</span>
              </h1>

              <p className="max-w-2xl text-base sm:text-lg leading-relaxed text-christmas-snow/85">
                The AWS-powered Secret Santa management platform built for teams, communities, and families. Configure pairing rules, run verified graph matching, and keep every gift assignment strictly confidential.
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

              <div className="grid grid-cols-3 gap-4 pt-4 max-w-lg border-t border-white/15">
                <div>
                  <p className="font-display text-2xl font-bold text-christmas-gold">100%</p>
                  <p className="text-xs text-christmas-snow/70">Assignment Privacy</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-christmas-gold">O(E√V)</p>
                  <p className="text-xs text-christmas-snow/70">Hopcroft–Karp Lambda</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-christmas-gold">0 Leaks</p>
                  <p className="text-xs text-christmas-snow/70">Encrypted DynamoDB</p>
                </div>
              </div>
            </motion.div>

            {/* Hero Festive Illustrations */}
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="lg:col-span-5 relative flex flex-col items-center"
            >
              <div className="relative flex items-end justify-center gap-2 rounded-3xl border border-christmas-gold/30 bg-white/10 p-6 sm:p-8 backdrop-blur-md shadow-2xl">
                <ChristmasTreeIllustration className="h-52 w-40 sm:h-60 sm:w-48" />
                <div className="-ml-6 flex flex-col items-center">
                  <WrappedGiftIllustration className="h-44 w-44 sm:h-52 sm:w-52 animate-float-gentle" />
                </div>
              </div>

              {/* Floating festive status pill */}
              <div className="mt-4 flex items-center gap-3 rounded-2xl border border-christmas-gold/40 bg-christmas-snow px-4 py-3 text-christmas-navy shadow-festive">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-christmas-emerald-light text-christmas-emerald">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-bold">NorthStar Studio Draw Verified</p>
                  <p className="text-[11px] text-christmas-navy/65">
                    8/8 matched · 3 household restrictions enforced
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
        <WinterLandscapeSvg className="absolute bottom-0 left-0 right-0 h-20 w-full" />
      </section>

      {/* Feature Showcase */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-christmas-red-light px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-christmas-red">
            <HeartHandshake className="h-3.5 w-3.5" />
            Built for Modern Gift Exchanges
          </span>
          <h2 className="mt-3 font-display text-3xl sm:text-4xl font-bold text-christmas-navy">
            Enterprise Craft Meets Holiday Warmth
          </h2>
          <p className="mt-3 text-sm sm:text-base text-christmas-navy/70">
            Every workflow is designed for clarity, fairness, and unforgettable gift reveals—from first invitation to final delivery.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div key={feat.title} className="card-festive-hover p-6 flex flex-col">
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${feat.accent}`}>
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-5 font-display text-xl font-bold text-christmas-navy">
                  {feat.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-christmas-navy/70">
                  {feat.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-christmas-gold/25 bg-christmas-cream/55 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-christmas-emerald">
                How SantaSort Works
              </span>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-christmas-navy">
                Four Simple Steps to a Joyful Exchange
              </h2>
            </div>
            <Link to="/login" className="btn-emerald self-start">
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

      {/* AWS Architecture Callout */}
      <section id="aws-architecture" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl border border-christmas-gold/35 bg-festive-gradient p-8 sm:p-12 text-christmas-snow shadow-festive">
          <div className="grid gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-christmas-gold/40 bg-white/10 px-3 py-1 text-xs font-semibold text-christmas-gold">
                <Cloud className="h-3.5 w-3.5" />
                AWS Cloud-Native Blueprint
              </span>
              <h2 className="font-display text-3xl font-bold text-white">
                Architected for AWS Amplify, Cognito, Lambda & DynamoDB
              </h2>
              <p className="text-sm leading-relaxed text-christmas-snow/80">
                SantaSort decouples frontend orchestration from sensitive matching logic. Python Lambda functions execute Hopcroft–Karp matching, Amazon SES delivers holiday notifications, and CloudWatch monitors system reliability—while keeping every pairing private.
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                {[
                  'AWS Amplify',
                  'Amazon Cognito',
                  'API Gateway',
                  'AWS Lambda (Python)',
                  'Amazon DynamoDB',
                  'Amazon SES',
                  'CloudWatch',
                ].map((svc) => (
                  <span
                    key={svc}
                    className="rounded-xl border border-christmas-gold/30 bg-white/10 px-3 py-1.5 text-xs font-semibold text-christmas-snow"
                  >
                    {svc}
                  </span>
                ))}
              </div>
            </div>
            <div className="lg:col-span-5 flex flex-col gap-3 rounded-2xl border border-christmas-gold/25 bg-black/20 p-5">
              <div className="flex items-center justify-between text-xs border-b border-white/10 pb-2.5">
                <span className="font-semibold text-christmas-gold">Role Portals Included</span>
                <Users className="h-4 w-4 text-christmas-gold" />
              </div>
              <Link
                to="/login"
                className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold hover:bg-white/20 transition-colors"
              >
                <span>Organizer Dashboard</span>
                <ArrowRight className="h-4 w-4 text-christmas-gold" />
              </Link>
              <Link
                to="/login"
                className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold hover:bg-white/20 transition-colors"
              >
                <span>Participant Gift Reveal Portal</span>
                <ArrowRight className="h-4 w-4 text-christmas-gold" />
              </Link>
              <Link
                to="/login"
                className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold hover:bg-white/20 transition-colors"
              >
                <span>System Admin CloudWatch View</span>
                <ArrowRight className="h-4 w-4 text-christmas-gold" />
              </Link>
            </div>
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
              <p className="mt-2 text-xs text-christmas-snow/65">
                Smart. Secure. Secret. Built for the AWS Holiday Hackathon.
              </p>
            </div>
            <div className="flex flex-wrap gap-5 text-xs font-medium text-christmas-snow/75">
              <Link to="/login" className="hover:text-christmas-gold">
                Sign In
              </Link>
              <Link to="/register" className="hover:text-christmas-gold">
                Register
              </Link>
              <a href="#features" className="hover:text-christmas-gold">
                Features
              </a>
              <a href="#aws-architecture" className="hover:text-christmas-gold">
                AWS Stack
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

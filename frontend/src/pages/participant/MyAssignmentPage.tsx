import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Gift,
  HeartHandshake,
  Lock,
  PackageCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import {
  FestiveConfetti,
  WrappedGiftIllustration,
} from '@/components/christmas/ChristmasIllustrations';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { matchingService } from '@/services/matching';
import { participantsService } from '@/services/participants';
import type { GiftStatus, MyAssignmentResponse, SecretSantaEvent } from '@/types';
import { cn, formatCurrency, formatDate } from '@/utils/cn';

const GIFT_STEPS: Array<{
  status: GiftStatus;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { status: 'Not Purchased', label: 'Not Purchased', icon: Gift },
  { status: 'Purchased', label: 'Purchased', icon: PackageCheck },
  { status: 'Dispatched', label: 'Dispatched', icon: Truck },
  { status: 'Delivered', label: 'Delivered', icon: CheckCircle2 },
];

export function MyAssignmentPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [events, setEvents] = useState<SecretSantaEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [assignment, setAssignment] = useState<MyAssignmentResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOpened, setIsOpened] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    if (!user) return;
    participantsService
      .getMyEvents(user.email)
      .then((myEvts) => {
        setEvents(myEvts);
        if (myEvts[0]) setSelectedEventId(myEvts[0].id);
        else setLoading(false);
      })
      .catch((err) => {
        showToast({
          title: 'Failed to load events',
          description: err instanceof Error ? err.message : 'Unable to load events.',
          variant: 'error',
        });
        setLoading(false);
      });
  }, [user]);

  useEffect(() => {
    if (!user || !selectedEventId) return;
    setLoading(true);
    matchingService
      .getMyAssignment(user.email, selectedEventId)
      .then((res) => {
        setAssignment(res);
        setIsOpened(res.isRevealed);
      })
      .catch((err) => {
        showToast({
          title: 'Failed to load assignment',
          description: err instanceof Error ? err.message : 'Unable to load assignment.',
          variant: 'error',
        });
      })
      .finally(() => setLoading(false));
  }, [user, selectedEventId]);

  const handleReveal = async () => {
    if (!user || !selectedEventId) return;
    setIsOpened(true);
    setShowConfetti(true);
    try {
      await matchingService.markRevealed(user.email, selectedEventId);
    } catch (err) {
      showToast({
        title: 'Could not save reveal state',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    }
    window.setTimeout(() => setShowConfetti(false), 3000);
  };

  const handleGiftStatusChange = async (next: GiftStatus) => {
    if (!user || !selectedEventId || !assignment) return;
    setUpdatingStatus(true);
    try {
      await matchingService.updateMyGiftStatus(user.email, selectedEventId, next);
      setAssignment({ ...assignment, giftStatus: next });
      showToast({
        title: `Gift status updated to "${next}"`,
        description: 'Only you see your shopping progress.',
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Failed to update gift status',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-christmas-navy">
            My Secret Santa Assignment
          </h1>
          <p className="text-sm text-christmas-navy/65 mt-1">
            Strictly confidential — only you can view your assigned gift recipient.
          </p>
        </div>

        <select
          value={selectedEventId}
          onChange={(e) => setSelectedEventId(e.target.value)}
          className="input-festive sm:w-72"
          aria-label="Select holiday event"
        >
          {events.map((evt) => (
            <option key={evt.id} value={evt.id}>
              {evt.name}
            </option>
          ))}
        </select>
      </div>

      {loading || !assignment ? (
        <LoadingSkeleton rows={4} />
      ) : !assignment.matchingReady ? (
        /* Before the Draw State */
        <div className="card-festive p-8 sm:p-12 text-center flex flex-col items-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-christmas-gold-light text-christmas-gold-dark ring-1 ring-christmas-gold/40">
            <Clock className="h-8 w-8" />
          </div>
          <h2 className="mt-5 font-display text-2xl font-bold text-christmas-navy">
            Your Secret Santa assignment is being prepared.
          </h2>
          <p className="mt-2 max-w-md text-sm text-christmas-navy/70">
            The organizer for <strong>{assignment.eventName}</strong> has not launched the Secret Santa draw yet. In the meantime, make sure your wishlist is ready!
          </p>
          <Link to="/participant/wishlist" className="btn-emerald mt-6">
            <HeartHandshake className="h-4 w-4" />
            Update My Wishlist
          </Link>
        </div>
      ) : (
        /* Interactive Gift Reveal Experience */
        <div className="space-y-6">
          <div className="relative overflow-hidden rounded-3xl border border-christmas-gold/40 bg-festive-gradient p-6 sm:p-10 text-christmas-snow shadow-festive">
            <FestiveConfetti active={showConfetti} />

            <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5 flex flex-col items-center justify-center">
                <WrappedGiftIllustration
                  className="h-52 w-52 sm:h-60 sm:w-60 cursor-pointer transition-transform hover:scale-105"
                  isOpen={isOpened}
                />
                {!isOpened && (
                  <button
                    type="button"
                    onClick={handleReveal}
                    className="btn-gold mt-3 px-6 py-3 text-base"
                  >
                    <Sparkles className="h-4 w-4" />
                    Reveal My Secret Santa
                  </button>
                )}
              </div>

              <div className="lg:col-span-7">
                {!isOpened ? (
                  <div className="space-y-3 text-center lg:text-left">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-christmas-gold/40 bg-white/10 px-3 py-1 text-xs font-semibold text-christmas-gold">
                      <Lock className="h-3.5 w-3.5" />
                      Sealed Gift Assignment
                    </span>
                    <h2 className="font-display text-3xl font-bold text-white">
                      Ready to Unwrap Your Match?
                    </h2>
                    <p className="text-sm leading-relaxed text-christmas-snow/80">
                      Your Secret Santa pairing for <strong>{assignment.eventName}</strong> has been verified and sealed. Click <strong>Reveal My Secret Santa</strong> to open your present!
                    </p>
                    <p className="text-xs text-christmas-gold">
                      Gift Budget: {formatCurrency(assignment.minBudget)} –{' '}
                      {formatCurrency(assignment.maxBudget)} · Exchange on{' '}
                      {formatDate(assignment.eventDate)}
                    </p>
                  </div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, y: 14, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.4 }}
                    className="rounded-2xl border border-christmas-gold/45 bg-christmas-snow p-6 text-christmas-navy shadow-2xl"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-widest text-christmas-red">
                        Your recipient is...
                      </span>
                      <StatusBadge status={assignment.recipient?.wishlistStatus || 'Completed'} />
                    </div>

                    <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-christmas-navy">
                      {assignment.recipient?.name}
                    </h2>
                    <p className="text-xs font-semibold text-christmas-emerald mt-1">
                      {assignment.recipient?.department} · Budget{' '}
                      {formatCurrency(assignment.minBudget)}–{formatCurrency(assignment.maxBudget)}
                    </p>

                    <div className="mt-4 rounded-xl bg-christmas-cream/65 p-4 space-y-2 text-xs">
                      <p className="font-bold text-christmas-navy uppercase tracking-wider text-[10px]">
                        About & Gift Preferences
                      </p>
                      <p className="text-sm text-christmas-navy/85 leading-relaxed">
                        {assignment.recipient?.giftPreferences}
                      </p>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-3">
                      <Link to="/participant/recipient-wishlist" className="btn-emerald">
                        <Gift className="h-4 w-4" />
                        View {assignment.recipient?.name.split(' ')[0]}’s Wishlist
                      </Link>
                    </div>
                  </motion.div>
                )}
              </div>
            </div>
          </div>

          {/* Gift Tracking Progress */}
          <div className="card-festive p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold text-christmas-navy">
                  Gift Preparation & Delivery Tracker
                </h2>
                <p className="text-xs text-christmas-navy/65">
                  Keep track of your Secret Santa gift progress so you’re ready before{' '}
                  {formatDate(assignment.eventDate)}.
                </p>
              </div>
              <StatusBadge status={assignment.giftStatus} />
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              {GIFT_STEPS.map((step, index) => {
                const Icon = step.icon;
                const currentIdx = GIFT_STEPS.findIndex(
                  (s) => s.status === assignment.giftStatus
                );
                const isDoneOrCurrent = index <= currentIdx;
                const isCurrent = step.status === assignment.giftStatus;

                return (
                  <button
                    key={step.status}
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => handleGiftStatusChange(step.status)}
                    className={cn(
                      'flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-all',
                      isCurrent
                        ? 'border-christmas-emerald bg-christmas-emerald-light ring-2 ring-christmas-emerald/30'
                        : isDoneOrCurrent
                          ? 'border-christmas-gold/45 bg-christmas-gold-light/50'
                          : 'border-christmas-navy/15 bg-white hover:border-christmas-gold'
                    )}
                  >
                    <div className="flex w-full items-center justify-between">
                      <Icon
                        className={cn(
                          'h-5 w-5',
                          isDoneOrCurrent ? 'text-christmas-emerald' : 'text-christmas-navy/40'
                        )}
                      />
                      <span className="font-mono text-[11px] font-bold text-christmas-navy/50">
                        0{index + 1}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-christmas-navy">{step.label}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Ticket } from 'lucide-react';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { participantsService } from '@/services/participants';

export function JoinPage() {
  const { code: paramCode } = useParams();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, isLoading, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const initialCode = (paramCode || searchParams.get('code') || '').trim().toUpperCase();
  const [inviteCode, setInviteCode] = useState(initialCode);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      const target = initialCode ? `/register?code=${encodeURIComponent(initialCode)}` : '/register';
      navigate(target, { replace: true });
      return;
    }
    if (initialCode && user) {
      setJoining(true);
      participantsService
        .joinByCode(initialCode, user)
        .then((evt) => {
          showToast({
            title: `Joined ${evt.name}!`,
            description: 'Add your wishlist items so your Secret Santa is ready.',
            variant: 'success',
          });
          navigate('/participant', { replace: true });
        })
        .catch((err) => {
          showToast({
            title: 'Could not join event',
            description: err instanceof Error ? err.message : 'Check your invitation code.',
            variant: 'error',
          });
          setJoining(false);
        });
    }
  }, [initialCode, isAuthenticated, isLoading, navigate, showToast, user]);

  if (isLoading || joining) {
    return (
      <div className="mx-auto max-w-md p-8">
        <LoadingSkeleton rows={3} />
      </div>
    );
  }

  const handleManualJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setJoining(true);
    try {
      const evt = await participantsService.joinByCode(inviteCode.trim(), user ?? undefined);
      showToast({
        title: `Joined ${evt.name}!`,
        description: 'Your Secret Santa participation is confirmed.',
        variant: 'success',
      });
      navigate('/participant', { replace: true });
    } catch (err) {
      showToast({
        title: 'Could not join event',
        description: err instanceof Error ? err.message : 'Invalid or expired invite code.',
        variant: 'error',
      });
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-screen bg-christmas-snow flex items-center justify-center p-6">
      <div className="card-festive w-full max-w-md p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2 text-christmas-emerald">
          <Ticket className="h-5 w-5" />
          <h1 className="font-display text-2xl font-bold text-christmas-navy">Join Secret Santa Event</h1>
        </div>
        <p className="text-sm text-christmas-navy/70">
          Enter the invitation code shared by your organizer.
        </p>
        <form onSubmit={handleManualJoin} className="space-y-4">
          <input
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            placeholder="e.g. SANTA-XXXX"
            className="input-festive font-mono uppercase"
            required
          />
          <div className="flex justify-between items-center gap-3">
            <Link to="/" className="text-xs font-semibold text-christmas-navy/60 hover:underline">
              Back Home
            </Link>
            <button type="submit" disabled={joining} className="btn-emerald">
              {joining ? 'Joining...' : 'Join Exchange'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

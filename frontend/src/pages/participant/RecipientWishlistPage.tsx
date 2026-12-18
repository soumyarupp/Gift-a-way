import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ExternalLink, Gift, Lock, Sparkles } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { participantsService } from '@/services/participants';
import { wishlistsService } from '@/services/wishlists';
import type { ParticipantWishlistSummary, SecretSantaEvent } from '@/types';
import { formatCurrency } from '@/utils/cn';

export function RecipientWishlistPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState<SecretSantaEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [wishlist, setWishlist] = useState<ParticipantWishlistSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    participantsService
      .getMyEvents(user.email)
      .then((evts) => {
        setEvents(evts);
        if (evts[0]) setSelectedEventId(evts[0].id);
        else setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    if (!user || !selectedEventId) return;
    setLoading(true);
    wishlistsService
      .getRecipientWishlist(user.email, selectedEventId)
      .then(setWishlist)
      .catch(() => setWishlist(null))
      .finally(() => setLoading(false));
  }, [user, selectedEventId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-christmas-emerald-light px-3 py-1 text-xs font-bold text-christmas-emerald">
            <Lock className="h-3.5 w-3.5" />
            Private Recipient Access Only
          </span>
          <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-christmas-navy">
            Recipient Wishlist
          </h1>
          <p className="text-sm text-christmas-navy/65 mt-1">
            Browse gift ideas strictly for your assigned Secret Santa recipient.
          </p>
        </div>

        <select
          value={selectedEventId}
          onChange={(e) => setSelectedEventId(e.target.value)}
          className="input-festive sm:w-72"
        >
          {events.map((evt) => (
            <option key={evt.id} value={evt.id}>
              {evt.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : !wishlist ? (
        <EmptyState
          title="Recipient wishlist unavailable yet"
          description="Once the organizer runs the Secret Santa draw for this event, your assigned recipient's wishlist will appear here."
          icon={Lock}
          actionLabel="Go to My Secret Santa"
          onAction={() => navigate('/participant/assignment')}
        />
      ) : (
        <div className="space-y-5">
          <div className="card-festive p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-christmas-cream/40">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-christmas-red">
                Shopping For
              </p>
              <h2 className="font-display text-2xl font-bold text-christmas-navy mt-0.5">
                {wishlist.participantName}
              </h2>
              <p className="text-xs text-christmas-navy/65 mt-1">
                {wishlist.department} · Notes: {wishlist.preferencesNote || 'None added'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <StatusBadge status={wishlist.status} />
              <Link to="/participant/assignment" className="btn-gold text-xs py-2">
                <Sparkles className="h-3.5 w-3.5" />
                Update Gift Status
              </Link>
            </div>
          </div>

          {wishlist.items.length === 0 ? (
            <EmptyState
              title="No items added by your recipient yet"
              description="Check back soon or use their general preferences note above for inspiration."
              icon={Gift}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {wishlist.items.map((item) => (
                <div key={item.id} className="card-festive-hover p-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-christmas-emerald-light px-2.5 py-0.5 text-[11px] font-bold text-christmas-emerald">
                      {item.category}
                    </span>
                    <span className="font-mono text-xs font-bold text-christmas-red">
                      ~{formatCurrency(item.estimatedPrice)}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-christmas-navy">
                    {item.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-christmas-navy/75">
                    {item.description}
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] font-semibold text-christmas-gold-dark">
                      Priority: {item.priority}
                    </span>
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-christmas-emerald hover:underline"
                      >
                        View Reference
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

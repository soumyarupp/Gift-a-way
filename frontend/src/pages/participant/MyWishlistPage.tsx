import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Edit3, ExternalLink, Gift, Plus, Save, Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { participantsService } from '@/services/participants';
import { wishlistsService } from '@/services/wishlists';
import type { SecretSantaEvent, WishlistItem } from '@/types';
import { formatCurrency } from '@/utils/cn';

const itemSchema = z.object({
  title: z.string().min(2, 'Gift title is required'),
  description: z.string().min(5, 'Add a short helpful description'),
  category: z.enum(['Books', 'Tech', 'Cozy & Home', 'Food & Drink', 'Experiences', 'Other']),
  estimatedPrice: z.coerce.number().min(1, 'Enter estimated price'),
  priority: z.enum(['Must Have', 'Would Love', 'Surprise Me']),
  url: z.string().optional(),
});

type ItemFormValues = z.infer<typeof itemSchema>;

export function MyWishlistPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [events, setEvents] = useState<SecretSantaEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [preferencesNote, setPreferencesNote] = useState('');
  const [wishlistStatus, setWishlistStatus] = useState('Not Started');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<WishlistItem | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ItemFormValues>({
    resolver: zodResolver(itemSchema),
    defaultValues: {
      title: '',
      description: '',
      category: 'Cozy & Home',
      estimatedPrice: 30,
      priority: 'Would Love',
      url: '',
    },
  });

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

  const loadWishlist = async (eventId: string) => {
    if (!user || !eventId) return;
    setLoading(true);
    try {
      const summary = await wishlistsService.getMine(user.email, eventId);
      setItems(summary.items);
      setPreferencesNote(summary.preferencesNote);
      setWishlistStatus(summary.status);
    } catch (err) {
      showToast({
        title: 'Could not load wishlist',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedEventId) loadWishlist(selectedEventId);
  }, [selectedEventId]);

  const currentEvent = events.find((e) => e.id === selectedEventId);

  const persistWishlist = async (nextItems: WishlistItem[], nextNote: string) => {
    if (!user || !selectedEventId) return;
    setSaving(true);
    try {
      const updated = await wishlistsService.updateMine(
        user.email,
        selectedEventId,
        nextItems,
        nextNote
      );
      setItems(updated.items);
      setWishlistStatus(updated.status);
      showToast({
        title: 'Wishlist updated',
        description: 'Your Secret Santa will see your latest gift suggestions.',
        variant: 'success',
      });
    } finally {
      setSaving(false);
    }
  };

  const openAdd = () => {
    setEditingItem(null);
    reset({
      title: '',
      description: '',
      category: 'Cozy & Home',
      estimatedPrice: currentEvent?.minBudget || 30,
      priority: 'Would Love',
      url: '',
    });
    setModalOpen(true);
  };

  const openEdit = (item: WishlistItem) => {
    setEditingItem(item);
    reset({
      title: item.title,
      description: item.description,
      category: item.category,
      estimatedPrice: item.estimatedPrice,
      priority: item.priority,
      url: item.url || '',
    });
    setModalOpen(true);
  };

  const onSubmitItem = async (values: ItemFormValues) => {
    const nextItems = editingItem
      ? items.map((it) => (it.id === editingItem.id ? { ...it, ...values } : it))
      : [...items, { id: `wl-${Date.now()}`, ...values }];
    setModalOpen(false);
    await persistWishlist(nextItems, preferencesNote);
  };

  const handleDeleteItem = async (id: string) => {
    const nextItems = items.filter((it) => it.id !== id);
    await persistWishlist(nextItems, preferencesNote);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-christmas-navy">
              My Holiday Wishlist
            </h1>
            <StatusBadge status={wishlistStatus} />
          </div>
          <p className="text-sm text-christmas-navy/65 mt-1">
            Add budget-friendly gift ideas ({currentEvent ? `${formatCurrency(currentEvent.minBudget)}–${formatCurrency(currentEvent.maxBudget)}` : 'within budget'}) for your Secret Santa.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="input-festive sm:w-64"
          >
            {events.map((evt) => (
              <option key={evt.id} value={evt.id}>
                {evt.name}
              </option>
            ))}
          </select>
          <button type="button" onClick={openAdd} className="btn-emerald">
            <Plus className="h-4 w-4" />
            Add Gift Idea
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-4">
            {items.length === 0 ? (
              <EmptyState
                title="Your wishlist is empty"
                description="Add at least 2 gift ideas so your Secret Santa can pick a thoughtful present."
                icon={Gift}
                actionLabel="Add First Gift Idea"
                onAction={openAdd}
              />
            ) : (
              items.map((item) => (
                <div key={item.id} className="card-festive-hover p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-christmas-emerald-light px-2.5 py-0.5 text-[11px] font-bold text-christmas-emerald">
                        {item.category}
                      </span>
                      <span className="rounded-full bg-christmas-gold-light px-2.5 py-0.5 text-[11px] font-bold text-christmas-navy">
                        {item.priority}
                      </span>
                      <span className="font-mono text-xs font-bold text-christmas-red">
                        ~{formatCurrency(item.estimatedPrice)}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-christmas-navy">
                      {item.title}
                    </h3>
                    <p className="text-xs text-christmas-navy/70">{item.description}</p>
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-christmas-emerald hover:underline pt-1"
                      >
                        Reference Link
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="btn-outline px-3 py-1.5 text-xs"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteItem(item.id)}
                      className="rounded-xl border border-christmas-red/25 p-2 text-christmas-red hover:bg-christmas-red-light"
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="lg:col-span-4">
            <div className="card-festive p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-christmas-navy">
                Personal Preferences & Sizing
              </h2>
              <p className="text-xs text-christmas-navy/65">
                Share allergies, favorite colors, shirt sizes, or general tastes visible only to your Secret Santa.
              </p>
              <textarea
                rows={5}
                value={preferencesNote}
                onChange={(e) => setPreferencesNote(e.target.value)}
                className="input-festive"
                placeholder="e.g. Dark chocolate, medium roast coffee, size M sweaters, no peanuts..."
              />
              <button
                type="button"
                disabled={saving}
                onClick={() => persistWishlist(items, preferencesNote)}
                className="btn-gold w-full"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save Preferences'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? 'Edit Wishlist Item' : 'Add Wishlist Item'}
        subtitle={currentEvent?.name}
      >
        <form onSubmit={handleSubmit(onSubmitItem)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-christmas-navy mb-1">
              Gift Title
            </label>
            <input
              {...register('title')}
              className="input-festive"
              placeholder="Ceramic Pour-Over Dripper"
            />
            {errors.title && <p className="mt-1 text-xs text-christmas-red">{errors.title.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-christmas-navy mb-1">
              Description & Details
            </label>
            <textarea
              rows={3}
              {...register('description')}
              className="input-festive"
              placeholder="Color, size, flavor, or why you'd love it..."
            />
            {errors.description && (
              <p className="mt-1 text-xs text-christmas-red">{errors.description.message}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">
                Category
              </label>
              <select {...register('category')} className="input-festive">
                <option value="Cozy & Home">Cozy & Home</option>
                <option value="Food & Drink">Food & Drink</option>
                <option value="Books">Books</option>
                <option value="Tech">Tech</option>
                <option value="Experiences">Experiences</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">
                Est. Price ($)
              </label>
              <input type="number" {...register('estimatedPrice')} className="input-festive" />
              {errors.estimatedPrice && (
                <p className="mt-1 text-xs text-christmas-red">{errors.estimatedPrice.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">
                Priority
              </label>
              <select {...register('priority')} className="input-festive">
                <option value="Must Have">Must Have</option>
                <option value="Would Love">Would Love</option>
                <option value="Surprise Me">Surprise Me</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-christmas-navy mb-1">
              Optional Link
            </label>
            <input
              {...register('url')}
              className="input-festive"
              placeholder="https://example.com/gift"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-outline">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-emerald">
              {saving ? 'Saving...' : editingItem ? 'Save Item' : 'Add to Wishlist'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

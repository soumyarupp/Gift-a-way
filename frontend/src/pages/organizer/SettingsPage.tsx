import { useEffect, useState } from 'react';
import { Bell, Lock, Save, Settings as SettingsIcon, ShieldCheck, User } from 'lucide-react';
import { ENV } from '@/config/env';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { analyticsService } from '@/services/analytics';
import type { OrganizerSettings } from '@/types';

export function SettingsPage() {
  const { user, updateCurrentUser } = useAuth();
  const { showToast } = useToast();
  const [settings, setSettings] = useState<OrganizerSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    analyticsService
      .getOrganizerSettings()
      .then(setSettings)
      .catch(() => setSettings(null))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      await analyticsService.updateOrganizerSettings(settings);
      await updateCurrentUser({ name: settings.displayName });
      showToast({
        title: 'Organizer settings saved',
        description: 'Your defaults and preferences are updated.',
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Failed to save settings',
        description: err instanceof Error ? err.message : 'Unable to save settings.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) {
    return <LoadingSkeleton rows={4} />;
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-christmas-navy">
          Organizer Settings
        </h1>
        <p className="text-sm text-christmas-navy/65 mt-1">
          Configure your organizer profile, event defaults, and holiday notification preferences.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Profile */}
        <div className="card-festive p-6 space-y-4">
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-christmas-emerald" />
            <h2 className="font-display text-lg font-bold text-christmas-navy">
              Organizer Profile
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">
                Display Name
              </label>
              <input
                value={settings.displayName}
                onChange={(e) => setSettings({ ...settings, displayName: e.target.value })}
                className="input-festive"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">
                Organization / Community
              </label>
              <input
                value={settings.organization}
                onChange={(e) => setSettings({ ...settings, organization: e.target.value })}
                className="input-festive"
              />
            </div>
          </div>
          <p className="text-xs text-christmas-navy/60">
            Account Email: <span className="font-semibold">{user?.email}</span>
          </p>
        </div>

        {/* Event Defaults */}
        <div className="card-festive p-6 space-y-4">
          <div className="flex items-center gap-2">
            <SettingsIcon className="h-5 w-5 text-christmas-gold-dark" />
            <h2 className="font-display text-lg font-bold text-christmas-navy">
              Default Event Parameters
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">
                Default Min Budget ($)
              </label>
              <input
                type="number"
                value={settings.defaultMinBudget}
                onChange={(e) =>
                  setSettings({ ...settings, defaultMinBudget: Number(e.target.value) })
                }
                className="input-festive"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">
                Default Max Budget ($)
              </label>
              <input
                type="number"
                value={settings.defaultMaxBudget}
                onChange={(e) =>
                  setSettings({ ...settings, defaultMaxBudget: Number(e.target.value) })
                }
                className="input-festive"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">
                Default Participant Cap
              </label>
              <input
                type="number"
                value={settings.defaultParticipantLimit}
                onChange={(e) =>
                  setSettings({ ...settings, defaultParticipantLimit: Number(e.target.value) })
                }
                className="input-festive"
              />
            </div>
          </div>
        </div>

        {/* Notification & Security Preferences */}
        <div className="card-festive p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-christmas-red" />
            <h2 className="font-display text-lg font-bold text-christmas-navy">
              Notifications & Security
            </h2>
          </div>

          <div className="space-y-3 text-sm">
            <label className="flex items-center justify-between gap-4 rounded-xl border border-christmas-cream p-3 cursor-pointer">
              <div>
                <p className="font-semibold text-christmas-navy">
                  Auto-send Holiday Wishlist Reminders
                </p>
                <p className="text-xs text-christmas-navy/60">
                  Nudge participants with incomplete wishlists 5 days before the draw.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.autoSendWishlistReminders}
                onChange={(e) =>
                  setSettings({ ...settings, autoSendWishlistReminders: e.target.checked })
                }
                className="h-4 w-4 rounded text-christmas-emerald"
              />
            </label>

            <label className="flex items-center justify-between gap-4 rounded-xl border border-christmas-cream p-3 cursor-pointer">
              <div>
                <p className="font-semibold text-christmas-navy">Require Email Verification</p>
                <p className="text-xs text-christmas-navy/60">
                  Ensure only verified participants can reveal Secret Santa assignments.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.requireEmailVerification}
                onChange={(e) =>
                  setSettings({ ...settings, requireEmailVerification: e.target.checked })
                }
                className="h-4 w-4 rounded text-christmas-emerald"
              />
            </label>
          </div>
        </div>

        {/* API Connection */}
        <div className="card-festive p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-christmas-navy" />
            <h2 className="font-display text-lg font-bold text-christmas-navy">
              Account &amp; Server Connection
            </h2>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-christmas-cream/60 p-4">
            <div className="flex items-center gap-2.5 text-xs">
              <ShieldCheck className="h-5 w-5 text-christmas-emerald" />
              <span>
                Connected to:{' '}
                <strong className="text-christmas-navy font-mono">{ENV.API_BASE_URL}</strong>
              </span>
            </div>
            <span className="rounded-full bg-christmas-emerald-light px-3 py-1 text-xs font-semibold text-christmas-emerald">
              Live Backend Active
            </span>
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-emerald px-6">
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}

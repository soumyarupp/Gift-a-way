import { useState } from 'react';
import { Save, User } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

export function ParticipantProfilePage() {
  const { user, updateCurrentUser } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState(user?.name || '');
  const [department, setDepartment] = useState(user?.department || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [giftPreferences, setGiftPreferences] = useState(user?.giftPreferences || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateCurrentUser({ name, department, bio, giftPreferences });
      showToast({
        title: 'Profile updated',
        description: 'Your holiday profile details are saved.',
        variant: 'success',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-christmas-navy">
          My Participant Profile
        </h1>
        <p className="text-sm text-christmas-navy/65 mt-1">
          Keep your gift preferences up to date so your Secret Santa knows what brings you cheer.
        </p>
      </div>

      <form onSubmit={handleSave} className="card-festive p-6 space-y-5">
        <div className="flex items-center gap-4 border-b border-christmas-cream pb-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-festive-gradient text-lg font-bold text-christmas-gold ring-2 ring-christmas-gold/40">
            {user?.avatarInitials}
          </div>
          <div>
            <p className="font-display text-xl font-bold text-christmas-navy">{user?.name}</p>
            <p className="text-xs text-christmas-navy/60">{user?.email}</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-christmas-navy mb-1">
              Full Name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-festive"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-christmas-navy mb-1">
              Team / Household
            </label>
            <input
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="input-festive"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-christmas-navy mb-1">Short Bio</label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="input-festive"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-christmas-navy mb-1">
            General Gift Preferences & Allergies
          </label>
          <textarea
            rows={3}
            value={giftPreferences}
            onChange={(e) => setGiftPreferences(e.target.value)}
            className="input-festive"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="inline-flex items-center gap-1.5 text-xs text-christmas-navy/55">
            <User className="h-3.5 w-3.5" />
            Cognito Subject: <code className="font-mono">{user?.cognitoSub}</code>
          </span>
          <button type="submit" disabled={saving} className="btn-emerald">
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}

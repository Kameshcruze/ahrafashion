import { useState, type FormEvent } from 'react';
import { KeyRound, Loader2, X } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../context/ToastContext';

interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
}

export function ChangePasswordModal({ open, onClose }: ChangePasswordModalProps) {
  const { changePassword } = useAdminAuth();
  const { showToast } = useToast();

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!oldPassword) {
      setError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSaving(true);
    try {
      await changePassword(oldPassword, newPassword);
      showToast({
        type: 'success',
        title: 'Password Updated',
        description: 'Your admin password was changed and other sessions were signed out.',
      });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={() => !saving && onClose()}
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
        aria-hidden="true"
      />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-md bg-card border border-border rounded-[6px] p-6 shadow-[var(--shadow-dropdown)] space-y-4"
      >
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-border">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-5 h-5 text-gold-dark" aria-hidden="true" />
            <h2 id="change-password-title" className="font-serif text-2xl font-medium text-espresso">
              Change Password
            </h2>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close change password dialog"
            className="p-1 text-muted hover:text-espresso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="admin-old-pw" className="block text-xs font-bold text-espresso mb-1">
              Current Password
            </label>
            <input
              id="admin-old-pw"
              type="password"
              autoComplete="current-password"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso focus:border-gold"
            />
          </div>

          <div>
            <label htmlFor="admin-new-pw" className="block text-xs font-bold text-espresso mb-1">
              New Password (min 8 characters)
            </label>
            <input
              id="admin-new-pw"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso focus:border-gold"
            />
          </div>

          <div>
            <label htmlFor="admin-confirm-pw" className="block text-xs font-bold text-espresso mb-1">
              Confirm New Password
            </label>
            <input
              id="admin-confirm-pw"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso focus:border-gold"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs font-bold text-error">
            {error}
          </p>
        )}

        <div className="pt-2 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="px-4 py-2 bg-cream border border-border rounded-[4px] text-xs font-bold text-espresso hover:border-gold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 bg-primary text-cream rounded-[4px] text-xs font-bold hover:bg-chocolate disabled:opacity-60 inline-flex items-center gap-1.5"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
            <span>Update Password</span>
          </button>
        </div>
      </form>
    </div>
  );
}

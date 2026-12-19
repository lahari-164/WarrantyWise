import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Lock, LogOut, Mail, ShieldCheck, User } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../hooks/useAuth';
import { changePassword, updateProfile } from '../../services/authService';
import { getDashboard } from '../../services/dashboardService';
import { getErrorMessage } from '../../services/api';
import { formatDateOnly, getInitials } from '../../utils/formatters';
import {
  validateConfirmPassword,
  validateEmail,
  validateName,
  validatePassword,
} from '../../utils/validators';
import { PageHeader } from '../../components/common/PageHeader';
import { Input } from '../../components/common/Input';
import { PasswordInput } from '../../components/common/PasswordInput';
import { Button } from '../../components/common/Button';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { StorageUsageCard } from '../../components/documents/StorageUsageCard';

export function ProfileSettingsPage() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();

  const [storageInfo, setStorageInfo] = useState(null);
  const [logoutOpen, setLogoutOpen] = useState(false);

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
  });
  const [profileErrors, setProfileErrors] = useState({});
  const [profileServerError, setProfileServerError] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Password form state
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordServerError, setPasswordServerError] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getDashboard()
      .then((res) => {
        if (!cancelled && res?.stats?.storage) {
          setStorageInfo(res.stats.storage);
        }
      })
      .catch(() => {
        // Non-blocking storage display
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleProfileChange = (event) => {
    const { name, value } = event.target;
    setProfileForm((prev) => ({ ...prev, [name]: value }));
    if (profileErrors[name]) setProfileErrors((prev) => ({ ...prev, [name]: '' }));
    if (profileServerError) setProfileServerError('');
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    const errors = {};
    const nameError = validateName(profileForm.name);
    const emailError = validateEmail(profileForm.email);
    if (nameError) errors.name = nameError;
    if (emailError) errors.email = emailError;

    if (Object.keys(errors).length > 0) {
      setProfileErrors(errors);
      return;
    }

    const nextName = profileForm.name.trim();
    const nextEmail = profileForm.email.trim().toLowerCase();
    if (nextName === user?.name && nextEmail === user?.email) {
      toast('No changes to save.');
      return;
    }

    setIsSavingProfile(true);
    setProfileServerError('');
    try {
      const result = await updateProfile({ name: nextName, email: nextEmail });
      setUser(result.user);
      setProfileForm({ name: result.user.name, email: result.user.email });
      toast.success('Profile updated successfully.');
    } catch (error) {
      setProfileServerError(getErrorMessage(error, 'Could not update your profile.'));
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePasswordChange = (event) => {
    const { name, value } = event.target;
    setPasswordForm((prev) => ({ ...prev, [name]: value }));
    if (passwordErrors[name]) setPasswordErrors((prev) => ({ ...prev, [name]: '' }));
    if (passwordServerError) setPasswordServerError('');
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    const errors = {};
    if (!passwordForm.currentPassword) {
      errors.currentPassword = 'Current password is required';
    }
    const newPasswordError = validatePassword(passwordForm.newPassword);
    if (newPasswordError) {
      errors.newPassword = newPasswordError;
    } else if (passwordForm.newPassword === passwordForm.currentPassword) {
      errors.newPassword = 'New password must be different from the current password';
    }
    const confirmError = validateConfirmPassword(
      passwordForm.newPassword,
      passwordForm.confirmPassword
    );
    if (confirmError) errors.confirmPassword = confirmError;

    if (Object.keys(errors).length > 0) {
      setPasswordErrors(errors);
      return;
    }

    setIsChangingPassword(true);
    setPasswordServerError('');
    try {
      // Confirm password stays client-side; backend expects { currentPassword, newPassword }
      await changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password changed successfully.');
    } catch (error) {
      setPasswordServerError(getErrorMessage(error, 'Could not change password.'));
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleConfirmLogout = () => {
    setLogoutOpen(false);
    logout('You have been signed out.');
    navigate('/login', { replace: true });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Profile & Settings"
        description="Manage your account details, password security, and document storage usage."
      />

      {/* Profile Summary Card */}
      <section className="bg-surface border border-border rounded-xl p-5 sm:p-6 shadow-[var(--shadow-card)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <span className="h-14 w-14 rounded-full bg-mint-soft text-primary-hover text-lg font-semibold inline-flex items-center justify-center shrink-0">
            {getInitials(user?.name)}
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-ink truncate">{user?.name}</h2>
            <p className="text-sm text-muted truncate">{user?.email}</p>
            {user?.createdAt && (
              <p className="text-xs text-muted mt-0.5">
                Member since {formatDateOnly(user.createdAt)}
              </p>
            )}
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          leftIcon={LogOut}
          onClick={() => setLogoutOpen(true)}
          className="text-error border-[#F8D0D0] hover:bg-[#FEF2F2] hover:text-error self-start sm:self-auto"
        >
          Logout
        </Button>
      </section>

      {/* Edit Profile */}
      <section className="bg-surface border border-border rounded-xl p-5 sm:p-6 shadow-[var(--shadow-card)]">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-ink">Personal Information</h2>
          <p className="text-xs text-muted mt-0.5">
            Update the name and email address associated with your WarrantyWise account.
          </p>
        </div>

        {profileServerError && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-lg bg-[#FEF2F2] border border-[#F8D0D0] px-3.5 py-2.5 text-xs text-error"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{profileServerError}</span>
          </div>
        )}

        <form onSubmit={handleProfileSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full name"
              name="name"
              icon={User}
              value={profileForm.name}
              onChange={handleProfileChange}
              error={profileErrors.name}
              disabled={isSavingProfile}
            />
            <Input
              label="Email address"
              name="email"
              type="email"
              icon={Mail}
              value={profileForm.email}
              onChange={handleProfileChange}
              error={profileErrors.email}
              disabled={isSavingProfile}
            />
          </div>

          <div className="flex justify-end pt-1">
            <Button type="submit" isLoading={isSavingProfile}>
              Save Profile
            </Button>
          </div>
        </form>
      </section>

      {/* Change Password */}
      <section className="bg-surface border border-border rounded-xl p-5 sm:p-6 shadow-[var(--shadow-card)]">
        <div className="flex items-start gap-3 mb-5">
          <span className="h-9 w-9 rounded-lg bg-mint-pale border border-mint-soft text-primary inline-flex items-center justify-center shrink-0">
            <ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-ink">Account Security</h2>
            <p className="text-xs text-muted mt-0.5">
              Change your password. Use at least 8 characters with one letter and one number.
            </p>
          </div>
        </div>

        {passwordServerError && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-lg bg-[#FEF2F2] border border-[#F8D0D0] px-3.5 py-2.5 text-xs text-error"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{passwordServerError}</span>
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} className="space-y-4" noValidate>
          <PasswordInput
            label="Current password"
            name="currentPassword"
            autoComplete="current-password"
            placeholder="Enter current password"
            icon={Lock}
            value={passwordForm.currentPassword}
            onChange={handlePasswordChange}
            error={passwordErrors.currentPassword}
            disabled={isChangingPassword}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PasswordInput
              label="New password"
              name="newPassword"
              autoComplete="new-password"
              placeholder="Enter new password"
              icon={Lock}
              value={passwordForm.newPassword}
              onChange={handlePasswordChange}
              error={passwordErrors.newPassword}
              disabled={isChangingPassword}
            />
            <PasswordInput
              label="Confirm new password"
              name="confirmPassword"
              autoComplete="new-password"
              placeholder="Re-enter new password"
              icon={Lock}
              value={passwordForm.confirmPassword}
              onChange={handlePasswordChange}
              error={passwordErrors.confirmPassword}
              disabled={isChangingPassword}
            />
          </div>

          <div className="flex justify-end pt-1">
            <Button type="submit" isLoading={isChangingPassword}>
              Update Password
            </Button>
          </div>
        </form>
      </section>

      {/* Storage Usage */}
      {storageInfo && <StorageUsageCard storage={storageInfo} />}

      <ConfirmDialog
        isOpen={logoutOpen}
        title="Sign out of WarrantyWise?"
        description="You will need to sign in again to access your products, warranties, and maintenance records."
        confirmLabel="Logout"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={handleConfirmLogout}
        onCancel={() => setLogoutOpen(false)}
      />
    </div>
  );
}

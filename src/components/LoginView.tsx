import React, { useState } from 'react';
import { ArrowRight, ArrowLeft, Lock, ShieldCheck, Loader2, Eye, EyeOff, WifiOff } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { SetupNotice } from './SetupNotice';
import { api, isApiConfigured } from '../lib/api';
import { parseStudentId } from '../lib/helpers';
import { Item } from '../types';

interface LoginViewProps {
  initialAdminMode?: boolean;
  isOffline: boolean;
  onStudentLogin: (studentId: string) => void;
  onAdminLogin: (adminKey: string, items: Item[]) => void;
  onCancelAdminRoute?: () => void;
  hasPendingDeepLink?: boolean;
}

export const LoginView: React.FC<LoginViewProps> = ({
  initialAdminMode = false,
  isOffline,
  onStudentLogin,
  onAdminLogin,
  onCancelAdminRoute,
  hasPendingDeepLink = false,
}) => {
  const [step, setStep] = useState<'student' | 'admin'>(initialAdminMode ? 'admin' : 'student');
  const [rawId, setRawId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);

  React.useEffect(() => {
    if (initialAdminMode) {
      setStep('admin');
      setError('');
    }
  }, [initialAdminMode]);

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isApiConfigured) {
      setError('Set VITE_API_URL before signing in.');
      return;
    }

    const parsed = parseStudentId(rawId);
    if (!parsed) {
      setError('Enter a valid BT ID such as 24BT0076 (24BT, 25BT, or 26BT followed by 3–4 digits).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.login(parsed);
      if (!res.ok) {
        setError(res.error || 'Could not sign in. Please try again.');
        return;
      }
      if (res.isAdmin) {
        setStep('admin');
        setPassword('');
        setError('');
        return;
      }
      onStudentLogin(parsed);
    } catch {
      setError('Could not connect. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminLink = async () => {
    setError('');
    if (!isApiConfigured) {
      setStep('admin');
      return;
    }
    setAdminLoading(true);
    try {
      const res = await api.login('ADMIN');
      if (res.ok && res.isAdmin) {
        setStep('admin');
        setPassword('');
      } else {
        setError(res.error || 'Admin sign-in is unavailable right now.');
      }
    } catch {
      setError('Could not connect. Please try again.');
    } finally {
      setAdminLoading(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isApiConfigured) {
      setError('Set VITE_API_URL before signing in.');
      return;
    }
    const key = password;
    if (!key.trim()) {
      setError('Enter the admin password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.adminList(key);
      if (!res.ok) {
        setError(res.error || 'Invalid password.');
        return;
      }
      onAdminLogin(key, res.items || []);
    } catch {
      setError('Could not connect. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const switchToStudent = () => {
    setStep('student');
    setError('');
    setPassword('');
    if (onCancelAdminRoute) onCancelAdminRoute();
  };

  return (
    <div className="min-h-[100dvh] bg-[#F6F5F1] flex flex-col lg:flex-row">
      {/* Left / Top rounded steel-blue brand panel */}
      <div className="relative bg-[#4A6F94] text-white rounded-b-[36px] lg:rounded-b-none lg:rounded-r-[40px] px-6 pt-10 pb-10 lg:px-14 lg:py-16 lg:w-[46%] lg:min-h-[100dvh] flex flex-col justify-between shadow-[0_18px_40px_-14px_rgba(74,111,148,0.28)]">
        <div className="max-w-md mx-auto lg:mx-0 w-full">
          <BrandMark tone="light" size="lg" />
          <h1 className="mt-7 lg:mt-12 text-[26px] sm:text-[32px] lg:text-[38px] font-bold leading-[1.15] tracking-[-0.02em] text-balance">
            Find what went missing on campus.
          </h1>
          <p className="mt-3 text-sm sm:text-[15px] text-white/85 leading-relaxed max-w-[38ch]">
            Browse lost and found posts, spot matching items, and reconnect belongings with their owners.
          </p>
        </div>

        <div className="hidden lg:flex items-center gap-6 mt-12 pt-8 border-t border-white/15 text-sm text-white/85 max-w-md">
          <div>
            <p className="font-semibold text-white">Student Access</p>
            <p className="text-xs text-white/75 mt-0.5">Sign in with your BT ID</p>
          </div>
          <span className="h-8 w-px bg-white/20" aria-hidden="true" />
          <div>
            <p className="font-semibold text-white">Private IDs</p>
            <p className="text-xs text-white/75 mt-0.5">Hidden from public posts</p>
          </div>
        </div>
      </div>

      {/* Right / Bottom form panel */}
      <div className="flex-1 flex flex-col items-center justify-center px-5 py-8 sm:px-8 lg:px-14">
        <div className="w-full max-w-md space-y-5">
          {isOffline && (
            <div
              role="status"
              className="rounded-2xl bg-[#FCEEE9] text-[#5B2216] px-4 py-3 text-sm flex items-center gap-2.5"
            >
              <WifiOff className="w-4 h-4 shrink-0 text-[#C35D43]" />
              <span>You are offline. Reconnect to sign in.</span>
            </div>
          )}

          {!isApiConfigured && <SetupNotice compact />}

          {hasPendingDeepLink && step === 'student' && (
            <div className="rounded-2xl bg-[#EAF0F6] text-[#2F4E6E] px-4 py-3 text-sm">
              Sign in with your BT ID to view the shared item.
            </div>
          )}

          <div className="bg-white rounded-[24px] p-6 sm:p-8 shadow-[0_12px_32px_-12px_rgba(30,42,56,0.1)]">
            {step === 'student' ? (
              <form onSubmit={handleStudentSubmit} noValidate>
                <h2 className="text-xl font-semibold text-[#1E2A38]">Welcome back</h2>
                <p className="text-sm text-[#5A6776] mt-1">
                  Enter your BT ID to browse or report items. No campus code is needed to sign in.
                </p>

                <div className="mt-6">
                  <label htmlFor="bt-id-input" className="block text-sm font-medium text-[#1E2A38] mb-2">
                    BT ID
                  </label>
                  <input
                    id="bt-id-input"
                    type="text"
                    value={rawId}
                    onChange={(e) => {
                      setRawId(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="24BT0076"
                    autoComplete="username"
                    autoCapitalize="characters"
                    spellCheck={false}
                    disabled={submitting || adminLoading}
                    className="w-full min-h-[48px] px-4 rounded-2xl bg-[#F6F5F1] text-[#1E2A38] placeholder:text-[#8692A0] text-[15px] font-medium tracking-wide border border-transparent focus:border-[#4A6F94] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#4A6F94]/15 transition-all"
                  />
                  <p className="text-xs text-[#5A6776] mt-2">
                    Accepts 24BT, 25BT, or 26BT followed by 3 or 4 digits.
                  </p>
                </div>

                {error && (
                  <p role="alert" className="mt-4 text-sm text-[#B34329] bg-[#FCEEE9] rounded-xl px-3.5 py-2.5">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || adminLoading || isOffline}
                  className="mt-6 w-full min-h-[48px] rounded-2xl bg-[#4A6F94] hover:bg-[#3B5B7B] disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium text-[15px] flex items-center justify-center gap-2 shadow-[0_10px_22px_-10px_rgba(74,111,148,0.55)] transition-all active:scale-[0.99] cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Continue</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <div className="mt-5 pt-4 border-t border-black/5 flex justify-center">
                  <button
                    type="button"
                    onClick={handleAdminLink}
                    disabled={submitting || adminLoading}
                    className="min-h-[44px] px-3 text-sm font-medium text-[#4A6F94] hover:text-[#3B5B7B] hover:underline underline-offset-4 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {adminLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-4 h-4" />
                    )}
                    <span>Signing in as admin?</span>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleAdminSubmit} noValidate>
                <button
                  type="button"
                  onClick={switchToStudent}
                  className="min-h-[44px] -ml-2 px-2 mb-2 text-sm font-medium text-[#5A6776] hover:text-[#1E2A38] inline-flex items-center gap-1.5 rounded-xl hover:bg-black/5 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to student sign in</span>
                </button>

                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#EAF0F6] text-[#4A6F94] flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-[#1E2A38]">Admin sign in</h2>
                    <p className="text-xs text-[#5A6776]">Password is kept in memory only.</p>
                  </div>
                </div>

                <div className="mt-6">
                  <label htmlFor="admin-password-input" className="block text-sm font-medium text-[#1E2A38] mb-2">
                    Admin password
                  </label>
                  <div className="relative">
                    <input
                      id="admin-password-input"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="Enter admin password"
                      autoComplete="current-password"
                      disabled={submitting}
                      autoFocus
                      className="w-full min-h-[48px] pl-4 pr-12 rounded-2xl bg-[#F6F5F1] text-[#1E2A38] placeholder:text-[#8692A0] text-[15px] border border-transparent focus:border-[#4A6F94] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#4A6F94]/15 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#5A6776] hover:text-[#1E2A38] rounded-xl cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <p role="alert" className="mt-4 text-sm text-[#B34329] bg-[#FCEEE9] rounded-xl px-3.5 py-2.5">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || isOffline}
                  className="mt-6 w-full min-h-[48px] rounded-2xl bg-[#4A6F94] hover:bg-[#3B5B7B] disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium text-[15px] flex items-center justify-center gap-2 shadow-[0_10px_22px_-10px_rgba(74,111,148,0.55)] transition-all active:scale-[0.99] cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <>
                      <span>Open Admin Panel</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

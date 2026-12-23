import { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { AuthStatusPayload } from '../types/menu';

interface AdminLoginViewProps {
  cafeDisplayName: string;
  onBackToMenu: () => void;
  onAuthenticated: (token: string, email: string) => void;
}

type AuthScreenMode = 'login' | 'setup' | 'forgot' | 'reset-code';

export function AdminLoginView({
  cafeDisplayName,
  onBackToMenu,
  onAuthenticated,
}: AdminLoginViewProps) {
  const [status, setStatus] = useState<AuthStatusPayload | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [mode, setMode] = useState<AuthScreenMode>('login');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/status')
      .then((res) => res.json())
      .then((data: AuthStatusPayload) => {
        if (!active) return;
        setStatus(data);
        setEmail(data.adminEmail || '');
        if (data.requiresFirstRunSetup) {
          setMode('setup');
        }
      })
      .catch(() => {
        if (!active) return;
        setError('Unable to reach authentication server. Please try again.');
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login failed. Please check your credentials.');
        return;
      }
      onAuthenticated(data.token, data.userEmail);
    } catch {
      setError('Connection error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (password.length < 8) {
      setError('Please choose a password of at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not complete admin setup.');
        return;
      }
      onAuthenticated(data.token, data.userEmail);
    } catch {
      setError('Connection error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not initiate password reset.');
        return;
      }
      setNotice(data.message);
      if (data.mode === 'local' && !data.passwordManagedByEnv) {
        setMode('reset-code');
      }
    } catch {
      setError('Connection error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (password.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/reset-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code: resetCode, newPassword: password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Reset failed.');
        return;
      }
      setNotice('Password updated successfully. Please sign in.');
      setPassword('');
      setResetCode('');
      setMode('login');
    } catch {
      setError('Connection error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4EBDD] text-[#282820] flex flex-col">
      <div className="w-full max-w-[1280px] mx-auto px-6 py-5 flex items-center justify-between border-b border-[#DDD0BC]">
        <button
          type="button"
          onClick={onBackToMenu}
          className="inline-flex items-center gap-2 text-[13px] font-medium text-[#174B36] hover:opacity-75 transition-opacity cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Menu</span>
        </button>
        <span className="font-serif text-[20px] text-[#174B36] font-semibold tracking-[0.04em]">
          {cafeDisplayName}
        </span>
      </div>

      <main className="flex-1 flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-[440px] bg-[#F9F4EB] border border-[#DDD0BC] rounded-[4px] p-7 sm:p-9 shadow-[0_24px_60px_-28px_rgba(40,40,32,0.2)]">
          <div className="flex items-center gap-2.5 text-[11px] tracking-[0.18em] uppercase text-[#79543C] font-medium">
            {mode === 'setup' ? (
              <ShieldCheck className="w-4 h-4 text-[#174B36]" />
            ) : (
              <Lock className="w-4 h-4 text-[#174B36]" />
            )}
            <span>Restricted Administrator Area</span>
          </div>

          <h1 className="mt-3 font-serif text-[34px] leading-tight text-[#174B36] font-medium">
            {mode === 'setup'
              ? 'First-Time Admin Setup'
              : mode === 'forgot'
                ? 'Forgot Password'
                : mode === 'reset-code'
                  ? 'Reset Password'
                  : 'Admin Login'}
          </h1>

          <p className="mt-2 text-[14px] leading-[1.6] text-[#58554A]">
            {mode === 'setup'
              ? 'No admin password is set yet. Create your secure password once to lock and protect the dashboard.'
              : mode === 'forgot'
                ? 'Enter your authorized administrator email to receive password recovery instructions.'
                : mode === 'reset-code'
                  ? 'Enter the 6-digit reset code from your server console and choose a new password.'
                  : 'Sign in with your authorized administrator email and password to manage your live café menu.'}
          </p>

          {loadingStatus ? (
            <div className="py-10 text-center text-[14px] text-[#58554A]">
              Checking security status...
            </div>
          ) : (
            <form
              onSubmit={
                mode === 'setup'
                  ? handleSetup
                  : mode === 'forgot'
                    ? handleForgotPassword
                    : mode === 'reset-code'
                      ? handleResetConfirm
                      : handleLogin
              }
              className="mt-6 space-y-4"
            >
              {error && (
                <div
                  role="alert"
                  className="px-4 py-3 text-[13px] text-[#6E2A20] bg-[#F6E6E2] border border-[#D9B4AA] rounded-[2px]"
                >
                  {error}
                </div>
              )}

              {notice && (
                <div
                  role="status"
                  className="px-4 py-3 text-[13px] text-[#174B36] bg-[#E8EFE6] border border-[#A5AD7B] rounded-[2px]"
                >
                  {notice}
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1.5"
                >
                  Admin Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-[46px] px-3.5 text-[14px] bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[#282820] focus:border-[#174B36]"
                  placeholder="admin@yourcafe.com"
                />
              </div>

              {mode === 'reset-code' && (
                <div>
                  <label
                    htmlFor="admin-reset-code"
                    className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1.5"
                  >
                    6-Digit Reset Code
                  </label>
                  <input
                    id="admin-reset-code"
                    type="text"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="123456"
                    className="w-full h-[46px] px-3.5 text-[14px] bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[#282820] tabular-nums"
                  />
                </div>
              )}

              {mode !== 'forgot' && (
                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1.5"
                  >
                    {mode === 'setup'
                      ? 'Choose Admin Password'
                      : mode === 'reset-code'
                        ? 'New Password'
                        : 'Password'}
                  </label>
                  <div className="relative">
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={mode === 'setup' || mode === 'reset-code' ? 8 : 1}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full h-[46px] pl-3.5 pr-11 text-[14px] bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[#282820] focus:border-[#174B36]"
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#58554A] hover:text-[#174B36] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {mode === 'setup' && (
                <div>
                  <label
                    htmlFor="admin-confirm-password"
                    className="block text-[11px] uppercase tracking-[0.14em] text-[#79543C] font-medium mb-1.5"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="admin-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full h-[46px] px-3.5 text-[14px] bg-[#F4EBDD] border border-[#DDD0BC] rounded-[2px] text-[#282820] focus:border-[#174B36]"
                    placeholder="Re-enter password"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] px-6 bg-[#174B36] text-[#F4EBDD] text-[13px] font-medium tracking-[0.12em] uppercase rounded-[2px] hover:bg-[#113A29] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submitting
                  ? 'Please wait...'
                  : mode === 'setup'
                    ? 'Set Password & Open Dashboard'
                    : mode === 'forgot'
                      ? 'Send Recovery Instructions'
                      : mode === 'reset-code'
                        ? 'Update Password'
                        : 'Sign In'}
              </button>

              <div className="pt-2 flex items-center justify-between text-[13px]">
                {mode === 'login' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setNotice(null);
                      setMode('forgot');
                    }}
                    className="text-[#79543C] hover:text-[#174B36] underline underline-offset-4 cursor-pointer"
                  >
                    Forgot password?
                  </button>
                ) : (
                  mode !== 'setup' && (
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setNotice(null);
                        setMode('login');
                      }}
                      className="text-[#79543C] hover:text-[#174B36] underline underline-offset-4 cursor-pointer"
                    >
                      Back to sign in
                    </button>
                  )
                )}

                <span className="text-[11px] text-[#58554A] ml-auto">
                  {status?.backendMode === 'supabase' ? 'Supabase Auth' : 'Server-Protected'}
                </span>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}

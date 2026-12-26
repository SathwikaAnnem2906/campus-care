import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  LogIn,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi } from '../services/api';
import { validateEmailAddress } from '../utils/studentValidation';

export default function LoginPage() {
  const { studentUser, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [touchedEmail, setTouchedEmail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [resending, setResending] = useState(false);

  const emailCheck = useMemo(() => validateEmailAddress(email), [email]);

  if (studentUser) {
    const home =
      studentUser.role === 'staff' ? '/staff/dashboard' : '/student/dashboard';
    return <Navigate to={home} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouchedEmail(true);
    setError('');
    setUnverifiedEmail('');

    if (!emailCheck.valid) {
      setError(emailCheck.error);
      return;
    }
    if (!password) {
      setError('Password is required.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedUser = await login(emailCheck.normalized, password, rememberMe);
      toast.success(`Welcome back, ${loggedUser.fullName}!`);
      if (loggedUser.role === 'staff') navigate('/staff/dashboard', { replace: true });
      else navigate('/student/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
      if (err.data?.code === 'EMAIL_NOT_VERIFIED') {
        setUnverifiedEmail(err.data.email || emailCheck.normalized);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    const targetEmail = unverifiedEmail || emailCheck.normalized;
    if (!targetEmail) return;
    setResending(true);
    try {
      const res = await authApi.resendVerification(targetEmail);
      toast.success(res.message || 'Verification email sent.');
    } catch (err) {
      toast.error(err.message || 'Unable to resend verification email.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-6">
          <div className="card p-7 sm:p-8">
            <div className="mb-6 text-center">
              <h1 className="text-2xl font-display font-bold text-navy-900">
                Sign in to CampusCare
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">
                Access your Student or Department Staff dashboard
              </p>
            </div>

            {error && (
              <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 space-y-2.5">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
                {unverifiedEmail && (
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={resending}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50 disabled:opacity-60"
                  >
                    {resending ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Sending verification link...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="h-3.5 w-3.5" />
                        Resend Verification Email
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off" noValidate>
              <div>
                <label className="label-text" htmlFor="login-email">
                  Email Address
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="off"
                  required
                  className="input-field"
                  placeholder="Enter your email address"
                  value={email}
                  onBlur={() => setTouchedEmail(true)}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError('');
                    setUnverifiedEmail('');
                  }}
                />
                {(touchedEmail || email) && (
                  emailCheck.valid ? (
                    <p className="mt-1 flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      Valid email format
                    </p>
                  ) : (
                    <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {emailCheck.error}
                    </p>
                  )
                )}
              </div>

              <div>
                <label className="label-text" htmlFor="login-password">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    name="password"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    className="input-field pr-10"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Toggle password visibility"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                Remember Me
              </label>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                <LogIn className="h-4 w-4" />
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-600">
              New student?{' '}
              <Link to="/register" className="font-semibold text-teal-700 hover:text-teal-800">
                Create an account
              </Link>
            </p>
            <div className="mt-3 pt-3 border-t border-slate-100 text-center">
              <Link
                to="/admin/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-800 hover:text-teal-700"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                College Administrator? Sign in at Admin Portal →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

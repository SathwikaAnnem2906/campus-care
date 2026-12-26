import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Droplets,
  CheckCircle2,
  AlertCircle,
  Loader2,
  MailCheck,
  RefreshCw,
  ArrowRight,
} from 'lucide-react';
import { authApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import { validateEmailAddress } from '../utils/studentValidation';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const toast = useToast();
  const triggeredRef = useRef(false);

  const [status, setStatus] = useState(token ? 'verifying' : 'missing');
  const [message, setMessage] = useState('');
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [resendEmail, setResendEmail] = useState('');
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token || triggeredRef.current) return;
    triggeredRef.current = true;

    (async () => {
      setStatus('verifying');
      try {
        const res = await authApi.verifyEmail(token);
        setStatus('verified');
        setMessage(res.message || 'Your email address has been verified successfully.');
        setVerifiedEmail(res.email || '');
      } catch (err) {
        setStatus('error');
        setMessage(err.message || 'Invalid or expired verification link.');
        if (err.data?.email) {
          setResendEmail(err.data.email);
        }
      }
    })();
  }, [token]);

  const handleResend = async (e) => {
    e.preventDefault();
    const emailCheck = validateEmailAddress(resendEmail);
    if (!emailCheck.valid) {
      toast.error(emailCheck.error);
      return;
    }
    setResending(true);
    try {
      const res = await authApi.resendVerification(emailCheck.normalized);
      toast.success(res.message || 'Verification email sent.');
    } catch (err) {
      toast.error(err.message || 'Unable to resend verification email.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link to="/" className="inline-flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-navy-900 flex items-center justify-center shadow-sm">
            <Droplets className="w-5 h-5 text-teal-400" />
          </div>
          <span className="text-2xl font-bold text-navy-900">
            Campus<span className="text-teal-600">Care</span>
          </span>
        </Link>
        <h1 className="mt-5 text-2xl font-bold text-navy-900">Email Verification</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Activating your CampusCare student account
        </p>
      </div>

      <div className="mt-7 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="card p-6 sm:p-8 shadow-card">
          {status === 'verifying' && (
            <div className="text-center py-6 space-y-3">
              <Loader2 className="w-10 h-10 text-teal-600 animate-spin mx-auto" />
              <h2 className="text-base font-semibold text-navy-900">
                Verifying your email address...
              </h2>
              <p className="text-sm text-slate-500">
                Please wait while we validate your verification link.
              </p>
            </div>
          )}

          {status === 'verified' && (
            <div className="text-center py-4 space-y-4">
              <div className="w-12 h-12 rounded-full bg-teal-50 border border-teal-200 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6 text-teal-600" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-navy-900">Email Verified</h2>
                <p className="mt-1.5 text-sm text-slate-600">{message}</p>
                {verifiedEmail && (
                  <p className="mt-2 text-xs font-medium text-teal-700 bg-teal-50 border border-teal-200 rounded-lg px-3 py-1.5 inline-block">
                    {verifiedEmail}
                  </p>
                )}
              </div>
              <Link to="/login" className="btn-primary w-full justify-center">
                Proceed to Student Login
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}

          {(status === 'error' || status === 'missing') && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-rose-800">
                    {status === 'missing' ? 'Missing verification token' : 'Verification failed'}
                  </h2>
                  <p className="text-xs text-rose-700 mt-1">
                    {status === 'missing'
                      ? 'Open the verification link from your email, or request a new verification link below.'
                      : message}
                  </p>
                </div>
              </div>

              <form onSubmit={handleResend} className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-2 text-sm font-medium text-navy-900">
                  <MailCheck className="w-4 h-4 text-teal-600" />
                  Resend Verification Email
                </div>
                <input
                  type="email"
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  placeholder="Enter your registered email"
                  className="input-field"
                />
                <button
                  type="submit"
                  disabled={resending}
                  className="btn-secondary w-full justify-center"
                >
                  {resending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Sending verification link...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4" />
                      Send New Verification Link
                    </>
                  )}
                </button>
              </form>

              <p className="text-center text-sm text-slate-600 pt-1">
                Already verified?{' '}
                <Link to="/login" className="font-semibold text-teal-600 hover:text-teal-700">
                  Go to Student Login
                </Link>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

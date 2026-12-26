import { useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  UserPlus,
  CheckCircle2,
  AlertCircle,
  MailCheck,
  RefreshCw,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi } from '../services/api';
import { ACADEMIC_DEPARTMENTS, YEAR_SEMESTERS } from '../utils/formatters';
import {
  validateUSN,
  validateStudentName,
  validateEmailAddress,
} from '../utils/studentValidation';

export default function RegisterPage() {
  const { studentUser, register } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState({
    fullName: '',
    studentId: '',
    email: '',
    department: ACADEMIC_DEPARTMENTS[0],
    yearSemester: YEAR_SEMESTERS[4],
    password: '',
    confirmPassword: '',
  });
  const [touched, setTouched] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [verificationState, setVerificationState] = useState(null);
  const [resending, setResending] = useState(false);

  const validation = useMemo(() => {
    const nameCheck = validateStudentName(form.fullName);
    const usnCheck = validateUSN(form.studentId);
    const emailCheck = validateEmailAddress(form.email);
    const passwordValid = form.password.length >= 6;
    const confirmValid = Boolean(form.confirmPassword) && form.password === form.confirmPassword;

    return {
      fullName: nameCheck,
      studentId: usnCheck,
      email: emailCheck,
      password: {
        valid: passwordValid,
        error: passwordValid ? '' : 'Password must be at least 6 characters long.',
      },
      confirmPassword: {
        valid: confirmValid,
        error: confirmValid ? '' : 'Passwords do not match.',
      },
    };
  }, [form]);

  const isFormValid =
    validation.fullName.valid &&
    validation.studentId.valid &&
    validation.email.valid &&
    Boolean(form.department) &&
    Boolean(form.yearSemester) &&
    validation.password.valid &&
    validation.confirmPassword.valid;

  if (studentUser) {
    const home =
      studentUser.role === 'staff' ? '/staff/dashboard' : '/student/dashboard';
    return <Navigate to={home} replace />;
  }

  const update = (field, value) => {
    setForm((prev) => ({
      ...prev,
      [field]: field === 'studentId' ? String(value).toUpperCase() : value,
    }));
    setTouched((prev) => ({ ...prev, [field]: true }));
    setError('');
  };

  const markTouched = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched({
      fullName: true,
      studentId: true,
      email: true,
      password: true,
      confirmPassword: true,
    });

    if (!isFormValid) {
      setError('Please fix the highlighted fields before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await register({
        ...form,
        fullName: validation.fullName.normalized,
        studentId: validation.studentId.normalized,
        email: validation.email.normalized,
      });

      if (result.requiresEmailVerification) {
        setVerificationState({
          email: result.email || validation.email.normalized,
          message: result.message,
          emailSent: result.emailSent,
          smtpConfigured: result.smtpConfigured,
          missingSmtpConfig: result.missingSmtpConfig || [],
        });
        if (result.emailSent) {
          toast.success('Registration complete! Please check your email to verify your account.');
        } else {
          toast.error('Account created, but email delivery requires SMTP configuration.');
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!verificationState?.email) return;
    setResending(true);
    try {
      const res = await authApi.resendVerification(verificationState.email);
      setVerificationState((prev) => ({
        ...prev,
        emailSent: true,
        smtpConfigured: true,
        message: res.message,
      }));
      toast.success(res.message || 'Verification email sent.');
    } catch (err) {
      toast.error(err.message || 'Could not resend verification email.');
      if (err.data && err.data.smtpConfigured === false) {
        setVerificationState((prev) => ({
          ...prev,
          emailSent: false,
          smtpConfigured: false,
          missingSmtpConfig: err.data.missingSmtpConfig || prev.missingSmtpConfig,
          message: err.message,
        }));
      }
    } finally {
      setResending(false);
    }
  };

  const renderFieldStatus = (field, validLabel) => {
    const show = touched[field] || Boolean(form[field]);
    if (!show) return null;
    const state = validation[field];
    if (state.valid) {
      return (
        <p className="mt-1 flex items-center gap-1 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          {validLabel}
        </p>
      );
    }
    return (
      <p className="mt-1 flex items-start gap-1 text-xs font-medium text-red-600">
        <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
        <span>{state.error}</span>
      </p>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-xl card p-7 sm:p-8">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-display font-bold text-navy-900">
              Student Registration
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Create your CampusCare account to submit and track complaints
            </p>
          </div>

          {verificationState ? (
            <div className="space-y-5">
              <div
                className={`rounded-xl border p-4 flex items-start gap-3 ${
                  verificationState.emailSent
                    ? 'border-teal-200 bg-teal-50 text-teal-900'
                    : 'border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                <MailCheck className="h-5 w-5 shrink-0 mt-0.5 text-teal-700" />
                <div className="text-sm space-y-1">
                  <p className="font-semibold">
                    {verificationState.emailSent
                      ? 'Please verify your email before logging in.'
                      : 'Email verification is required, but SMTP is not configured.'}
                  </p>
                  <p className="text-xs leading-relaxed opacity-90">
                    {verificationState.message}
                  </p>
                </div>
              </div>

              {verificationState.smtpConfigured === false && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-2">
                  <p className="font-semibold text-navy-900">
                    Required backend email configuration (server/.env):
                  </p>
                  <p className="font-mono text-[11px] bg-white border border-slate-200 rounded-lg p-2.5 text-slate-800">
                    {(verificationState.missingSmtpConfig || []).join(', ') ||
                      'SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM'}
                  </p>
                  <p>
                    Configure a real SMTP provider in <code className="font-mono">server/.env</code> and restart the backend, then click <strong>Resend Verification Email</strong> below.
                  </p>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={resending}
                  className="btn-secondary flex-1 py-2.5 justify-center"
                >
                  {resending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-4 w-4" />
                      Resend Verification Email
                    </>
                  )}
                </button>
                <Link to="/login" className="btn-primary flex-1 py-2.5 justify-center">
                  Go to Student Login
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ) : (
            <>
              {error && (
                <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label-text" htmlFor="reg-name">
                      Full Name *
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      className={`input-field ${
                        (touched.fullName || form.fullName) && !validation.fullName.valid
                          ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                          : validation.fullName.valid
                          ? 'border-emerald-400 focus:border-emerald-500'
                          : ''
                      }`}
                      placeholder="e.g., Priya Nair"
                      value={form.fullName}
                      onBlur={() => markTouched('fullName')}
                      onChange={(e) => update('fullName', e.target.value)}
                    />
                    {renderFieldStatus('fullName', 'Valid student name')}
                  </div>

                  <div>
                    <label className="label-text" htmlFor="reg-usn">
                      USN / Student ID *
                    </label>
                    <input
                      id="reg-usn"
                      type="text"
                      required
                      className={`input-field uppercase ${
                        (touched.studentId || form.studentId) && !validation.studentId.valid
                          ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                          : validation.studentId.valid
                          ? 'border-emerald-400 focus:border-emerald-500'
                          : ''
                      }`}
                      placeholder="e.g., 3BR24CD102"
                      value={form.studentId}
                      onBlur={() => markTouched('studentId')}
                      onChange={(e) => update('studentId', e.target.value)}
                    />
                    {renderFieldStatus(
                      'studentId',
                      `Valid USN (${validation.studentId.normalized})`
                    )}
                  </div>
                </div>

                <div>
                  <label className="label-text" htmlFor="reg-email">
                    Email Address *
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    className={`input-field ${
                      (touched.email || form.email) && !validation.email.valid
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                        : validation.email.valid
                        ? 'border-emerald-400 focus:border-emerald-500'
                        : ''
                    }`}
                    placeholder="e.g., priya.nair@gmail.com"
                    value={form.email}
                    onBlur={() => markTouched('email')}
                    onChange={(e) => update('email', e.target.value)}
                  />
                  {renderFieldStatus('email', 'Valid email format (verification required)')}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label-text" htmlFor="reg-dept">
                      Department *
                    </label>
                    <select
                      id="reg-dept"
                      className="input-field"
                      value={form.department}
                      onChange={(e) => update('department', e.target.value)}
                    >
                      {ACADEMIC_DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="label-text" htmlFor="reg-year">
                      Year / Semester *
                    </label>
                    <select
                      id="reg-year"
                      className="input-field"
                      value={form.yearSemester}
                      onChange={(e) => update('yearSemester', e.target.value)}
                    >
                      {YEAR_SEMESTERS.map((ys) => (
                        <option key={ys} value={ys}>
                          {ys}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label-text" htmlFor="reg-pass">
                      Password *
                    </label>
                    <input
                      id="reg-pass"
                      type="password"
                      required
                      minLength={6}
                      className="input-field"
                      placeholder="Minimum 6 characters"
                      value={form.password}
                      onBlur={() => markTouched('password')}
                      onChange={(e) => update('password', e.target.value)}
                    />
                    {renderFieldStatus('password', 'Password length is valid')}
                  </div>

                  <div>
                    <label className="label-text" htmlFor="reg-confirm">
                      Confirm Password *
                    </label>
                    <input
                      id="reg-confirm"
                      type="password"
                      required
                      className="input-field"
                      placeholder="Re-enter password"
                      value={form.confirmPassword}
                      onBlur={() => markTouched('confirmPassword')}
                      onChange={(e) => update('confirmPassword', e.target.value)}
                    />
                    {renderFieldStatus('confirmPassword', 'Passwords match')}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!isFormValid || submitting}
                  className="btn-primary w-full py-2.5 mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <UserPlus className="h-4 w-4" />
                  {submitting ? 'Creating Account...' : 'Register Student Account'}
                </button>
              </form>
            </>
          )}

          <p className="mt-6 text-center text-sm text-slate-600">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-teal-700 hover:text-teal-800">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

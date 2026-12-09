import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Info } from 'lucide-react';
import { ZYNORA_ASSETS } from '../data/assets';
import { useZynora } from '../context/ZynoraContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { MediaFrame } from '../components/ui/MediaFrame';
import { ZynoraLogo } from '../components/ui/ZynoraLogo';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,20}$/;

function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen zynora-ambient-bg grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Atmosphere Panel */}
      <aside className="hidden lg:flex lg:col-span-5 xl:col-span-6 relative p-10 xl:p-14 flex-col justify-between border-r border-white/[0.07] bg-[#080B16] overflow-hidden">
        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" aria-label="Return to Zynora landing page">
            <ZynoraLogo />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9DA8C6] hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to overview</span>
          </Link>
        </div>

        <div className="relative z-10 my-10">
          <MediaFrame
            src={ZYNORA_ASSETS.heroCompanion}
            alt="Zynora 3D AI companion in dark gallery"
            className="aspect-[16/10] rounded-2xl border border-white/[0.1] shadow-[0_24px_70px_rgba(0,0,0,0.65)]"
          />
          <h2 className="mt-8 font-display text-3xl font-semibold tracking-tight text-white">
            Create with your pet. Share your universe.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#9DA8C6] max-w-md">
            Your 3D companion remembers your creative direction across Image, Story, Video, Shorts,
            and Game Studio.
          </p>
        </div>

        <p className="relative z-10 text-xs text-[#6F7A99]">
          Frontend Foundation · Local preview authentication active until backend auth is connected.
        </p>
      </aside>

      {/* Right Form Column */}
      <main className="lg:col-span-7 xl:col-span-6 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16">
        <div className="w-full max-w-md mx-auto">
          <div className="lg:hidden mb-8 flex items-center justify-between">
            <Link to="/">
              <ZynoraLogo />
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#9DA8C6] hover:text-white"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Home</span>
            </Link>
          </div>

          <h1 className="font-display text-3xl font-semibold tracking-tight text-white">
            {title}
          </h1>
          <p className="mt-2 text-sm text-[#9AA5C4]">{subtitle}</p>

          <div className="mt-5 rounded-xl bg-white/[0.03] border border-white/[0.08] px-4 py-3 flex items-start gap-2.5 text-xs text-[#A9B4D0]">
            <Info className="w-4 h-4 text-[#22D3EE] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Preview authentication mode: form validation runs locally in your browser without an
              external account server.
            </span>
          </div>

          <div className="mt-7">{children}</div>
        </div>
      </main>
    </div>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const { signInPreview } = useZynora();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: { email?: string; password?: string } = {};

    if (!email.trim()) {
      nextErrors.email = 'Enter your email address.';
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address (for example, name@domain.com).';
    }

    if (!password) {
      nextErrors.password = 'Enter your password.';
    } else if (password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters long.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    signInPreview({ email });
    navigate('/home');
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to reconnect with your 3D companion and studios."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="elena@zynora.world"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
          }}
          error={errors.email}
        />

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="block text-sm font-medium text-[#D8DFF2]">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-[#22D3EE] hover:text-[#67E8F9] transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              aria-invalid={Boolean(errors.password)}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
              }}
              className={`w-full min-h-[44px] rounded-xl bg-[#0A0D1A] pl-3.5 pr-11 py-2.5 text-sm text-white placeholder:text-[#667191] border transition-colors focus:outline-none ${
                errors.password
                  ? 'border-rose-400/70 focus:border-rose-400'
                  : 'border-white/[0.1] hover:border-white/[0.18] focus:border-[#22D3EE]/80'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#8894B4] hover:text-white cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {errors.password && <p className="text-xs text-rose-300">{errors.password}</p>}
        </div>

        <Button type="submit" size="lg" fullWidth>
          Sign In
        </Button>

        <Button
          variant="secondary"
          size="md"
          fullWidth
          onClick={() => {
            signInPreview({
              email: 'elena@zynora.world',
              displayName: 'Elena Vance',
              username: 'elenavance',
            });
            navigate('/home');
          }}
        >
          Continue with Demo Profile
        </Button>
      </form>

      <p className="mt-7 text-sm text-[#95A0BF] text-center">
        New to Zynora?{' '}
        <Link to="/register" className="font-medium text-[#A78BFA] hover:text-white transition-colors">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { signInPreview } = useZynora();
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: Record<string, string | undefined> = {};

    if (displayName.trim().length < 2) {
      nextErrors.displayName = 'Enter your full name (at least 2 characters).';
    }
    if (!USERNAME_PATTERN.test(username.trim())) {
      nextErrors.username = 'Use 3–20 letters, numbers, or underscores.';
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      nextErrors.password = 'Use at least 8 characters including both a letter and a number.';
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    signInPreview({
      email,
      displayName,
      username,
    });
    navigate('/home');
  };

  return (
    <AuthLayout
      title="Create your universe"
      subtitle="Claim your handle and initialize your 3D AI companion."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Display name"
            placeholder="Elena Vance"
            value={displayName}
            onChange={(e) => {
              setDisplayName(e.target.value);
              if (errors.displayName) setErrors((p) => ({ ...p, displayName: undefined }));
            }}
            error={errors.displayName}
          />
          <Input
            label="Username"
            placeholder="elenavance"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              if (errors.username) setErrors((p) => ({ ...p, username: undefined }));
            }}
            error={errors.username}
          />
        </div>

        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="elena@zynora.world"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
          }}
          error={errors.email}
        />

        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="Minimum 8 characters with a number"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (errors.password) setErrors((p) => ({ ...p, password: undefined }));
          }}
          error={errors.password}
        />

        <Input
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (errors.confirmPassword) setErrors((p) => ({ ...p, confirmPassword: undefined }));
          }}
          error={errors.confirmPassword}
        />

        <div className="pt-1">
          <Button type="submit" size="lg" fullWidth>
            Create Account
          </Button>
        </div>
      </form>

      <p className="mt-7 text-sm text-[#95A0BF] text-center">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-[#A78BFA] hover:text-white transition-colors">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError('Enter the valid email address linked to your account.');
      return;
    }
    setError(undefined);
    setSubmitted(true);
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your email to prepare a recovery link once email delivery is connected."
    >
      {submitted ? (
        <div className="rounded-2xl zynora-surface p-6 space-y-4">
          <div className="w-10 h-10 rounded-xl bg-[#22D3EE]/12 border border-[#22D3EE]/30 flex items-center justify-center text-[#22D3EE]">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="font-display text-xl font-semibold text-white">
            Recovery flow verified
          </h2>
          <p className="text-sm leading-relaxed text-[#A3AECB]">
            We validated <span className="text-white font-medium">{email}</span>. Because this build
            is the frontend foundation without an active email backend, no live email was sent.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/login" className="inline-flex">
              <Button size="md">Return to Sign In</Button>
            </Link>
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setSubmitted(false);
                setEmail('');
              }}
            >
              Try another email
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <Input
            label="Account email"
            type="email"
            autoComplete="email"
            placeholder="elena@zynora.world"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError(undefined);
            }}
            error={error}
          />
          <Button type="submit" size="lg" fullWidth>
            Send Recovery Instructions
          </Button>
        </form>
      )}

      <p className="mt-7 text-sm text-[#95A0BF] text-center">
        Remembered your password?{' '}
        <Link to="/login" className="font-medium text-[#A78BFA] hover:text-white transition-colors">
          Back to sign in
        </Link>
      </p>
    </AuthLayout>
  );
}

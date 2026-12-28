'use client';

import { useEffect, useRef, useState } from 'react';

import { useRouter, useSearchParams } from 'next/navigation';

import { Alert } from '@/components/atoms/Alert/Alert';
import { HbMark } from '@/components/atoms';
import { requestWhatsAppCode, verifyWhatsAppCode } from '@/lib/data/customer';

type Step = 'phone' | 'code' | 'name';

const CMFlag = () => (
  <svg
    width="18"
    height="13"
    viewBox="0 0 18 13"
    className="rounded-[2px] overflow-hidden shrink-0"
    aria-hidden
  >
    <rect width="6" height="13" fill="#009e60" />
    <rect x="6" width="6" height="13" fill="#ce1126" />
    <rect x="12" width="6" height="13" fill="#fcd116" />
    <path
      d="M9 3.9l.8 2.3h2.4l-1.9 1.5.7 2.3L9 8.6l-1.9 1.4.7-2.3-1.9-1.5h2.4z"
      fill="#fcd116"
    />
  </svg>
)

const COUNTRIES = [
  { dial: '237', name: 'Cameroon', flag: '🇨🇲', code: 'cm' },
  { dial: '234', name: 'Nigeria', flag: '🇳🇬' },
  { dial: '233', name: 'Ghana', flag: '🇬🇭' },
  { dial: '225', name: "Côte d'Ivoire", flag: '🇨🇮' },
  { dial: '221', name: 'Senegal', flag: '🇸🇳' },
  { dial: '254', name: 'Kenya', flag: '🇰🇪' },
  { dial: '33', name: 'France', flag: '🇫🇷' },
  { dial: '49', name: 'Germany', flag: '🇩🇪' },
  { dial: '44', name: 'United Kingdom', flag: '🇬🇧' },
  { dial: '1', name: 'United States', flag: '🇺🇸' }
];

const Chevron = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="#005BFE"
    strokeWidth="3"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

const ShieldIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    <polyline points="9 12 11 14 15 10" />
  </svg>
);

export const LoginForm = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isSessionExpired = searchParams.get('sessionExpired') === 'true';
  const isSessionRequired = searchParams.get('sessionRequired') === 'true';

  const [step, setStep] = useState<Step>('phone');
  const [country, setCountry] = useState(COUNTRIES[0]);
  const [countryOpen, setCountryOpen] = useState(false);
  const [whatsapp, setWhatsapp] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);

  const digits = whatsapp.replace(/[^\d]/g, '');
  const phoneValid =
    country.dial === '237'
      ? digits.length === 9 && digits.startsWith('6')
      : digits.length >= 7 && digits.length <= 14;

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setInterval(() => setResendIn(s => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [resendIn > 0]);

  const requestCode = async () => {
    if (!phoneValid || busy) return;
    setBusy(true);
    setError(null);
    const res = await requestWhatsAppCode(`${country.dial}${digits}`);
    setBusy(false);
    if (!res.success || !res.challengeId) {
      setError(res.message ?? 'Could not send the code');
      return;
    }
    setChallengeId(res.challengeId);
    setResendIn(res.resendIn ?? 60);
    // dev fallback when WhatsApp config/template isn't set: prefill the code
    setCode(res.devOtp ?? '');
    setStep('code');
  };

  const done = () => {
    router.push('/user');
    router.refresh();
  };

  const verify = async (verifyCode: string) => {
    if (!challengeId || busyRef.current || verifyCode.length !== 6) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    const res = await verifyWhatsAppCode({
      challengeId,
      code: verifyCode
    });
    setBusy(false);
    busyRef.current = false;
    if (res.success && res.needsName) {
      setStep('name');
    } else if (res.success) {
      done();
    } else {
      setError(res.message ?? 'That code is not right — try again');
      setCode('');
    }
  };

  const finishSignup = async () => {
    const trimmed = name.trim();
    if (!challengeId || trimmed.length < 2 || busy) return;
    setBusy(true);
    setError(null);
    const res = await verifyWhatsAppCode({ challengeId, name: trimmed });
    setBusy(false);
    if (res.success) done();
    else setError(res.message ?? 'Could not finish sign-up');
  };

  const resend = () => {
    if (resendIn > 0 || busy) return;
    setCode('');
    requestCode();
  };

  const authMessage = isSessionExpired
    ? 'Your session has expired. Please log in to continue.'
    : isSessionRequired
      ? 'Please log in to continue.'
      : null;

  return (
    <main
      className="flex items-center justify-center px-4 py-10 min-h-[70vh]"
      data-testid="login-page"
    >
      <div className="w-full max-w-[520px] space-y-4">
        {authMessage && (
          <Alert
            title={authMessage}
            className="w-full"
            icon
            data-testid="login-auth-alert"
          />
        )}
        <div
          className="bg-[#1A191E] rounded-[24px] p-[36px] text-center w-full shadow-2xl"
          data-testid="login-form-container"
        >
          <div className="flex items-center justify-center gap-2.5">
            <HbMark h={34} />
            <span className="text-[42px] leading-none font-bold text-white">
              ID
            </span>
          </div>
          <h1 className="text-[24px] font-bold text-white mt-5">
            Sign in with HB ID
          </h1>
          <p className="text-[14px] text-[#8E8D94] mt-2 leading-relaxed">
            If you don&apos;t have an account, we&apos;ll create one once you
            sign in.
          </p>

          {step === 'phone' && (
            <form
              className="mt-7"
              onSubmit={e => {
                e.preventDefault();
                requestCode();
              }}
              data-testid="login-form"
            >
              <div
                className="relative flex items-center h-[52px] rounded-[14px] bg-[#2C2B33] border-[1.5px] border-transparent focus-within:border-[#005BFE] px-3.5 gap-2 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setCountryOpen(o => !o)}
                  className="flex items-center gap-1.5 shrink-0"
                  aria-label="Select country"
                >
                  {country.code === 'cm' ? (
                    <CMFlag />
                  ) : (
                    <span className="text-[18px] leading-none">
                      {country.flag}
                    </span>
                  )}
                  <Chevron />
                </button>
                <span className="text-[15px] font-medium text-white shrink-0">
                  +{country.dial}
                </span>
                <input
                  type="tel"
                  inputMode="tel"
                  autoFocus
                  value={whatsapp}
                  onChange={e => setWhatsapp(e.target.value)}
                  placeholder={
                    country.dial === '237' ? '6XX XX XX XX' : 'Phone number'
                  }
                  disabled={busy}
                  className="flex-1 min-w-0 bg-transparent outline-none text-[15px] text-white placeholder:text-[#8E8D94]"
                  data-testid="login-phone-input"
                />
                {countryOpen && (
                  <>
                    <button
                      type="button"
                      aria-label="Close country list"
                      className="fixed inset-0 z-10 cursor-default"
                      onClick={() => setCountryOpen(false)}
                    />
                    <div className="absolute left-0 top-[calc(100%+6px)] z-20 w-full max-h-[240px] overflow-y-auto rounded-[14px] bg-[#2C2B33] border border-[#3A3942] text-left shadow-xl">
                      {COUNTRIES.map(c => (
                        <button
                          type="button"
                          key={c.dial + c.name}
                          onClick={() => {
                            setCountry(c);
                            setCountryOpen(false);
                          }}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-[14px] text-white hover:bg-[#3A3942] transition-colors"
                        >
                          {c.code === 'cm' ? (
                            <CMFlag />
                          ) : (
                            <span className="text-[16px]">{c.flag}</span>
                          )}
                          <span className="flex-1 truncate">{c.name}</span>
                          <span className="text-[#8E8D94]">+{c.dial}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
              {error && (
                <p className="text-[13px] text-[#FF6B6B] mt-3 text-left">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={busy}
                onClick={() => {
                  if (!phoneValid)
                    setError('Enter a valid WhatsApp number');
                }}
                className="mt-4 w-full h-[52px] rounded-[14px] bg-[#005BFE] hover:bg-[#1A6BFF] text-white text-[15px] font-bold transition-colors disabled:opacity-60"
                data-testid="login-submit-button"
              >
                {busy ? 'Please wait…' : 'Send Code'}
              </button>
            </form>
          )}

          {step === 'code' && (
            <form
              className="mt-7"
              onSubmit={e => {
                e.preventDefault();
                verify(code);
              }}
              data-testid="login-code-form"
            >
              <p className="text-[14px] text-[#8E8D94] mb-4">
                We sent a 6-digit code to +{country.dial}
                {digits} on WhatsApp.
              </p>
              <input
                type="text"
                inputMode="numeric"
                autoFocus
                value={code}
                onChange={e => {
                  const next = e.target.value
                    .replace(/[^\d]/g, '')
                    .slice(0, 6);
                  setCode(next);
                  if (next.length === 6) verify(next);
                }}
                placeholder="••••••"
                disabled={busy}
                maxLength={6}
                className="w-full h-[52px] rounded-[14px] bg-[#2C2B33] border-[1.5px] border-transparent focus:border-[#005BFE] outline-none text-center text-[22px] font-bold tracking-[0.35em] text-white placeholder:text-[#8E8D94] transition-colors"
                data-testid="login-code-input"
              />
              <div className="flex items-center justify-between mt-3 text-[13px] font-semibold">
                <button
                  type="button"
                  onClick={resend}
                  disabled={resendIn > 0 || busy}
                  className={
                    resendIn > 0 || busy ? 'text-[#8E8D94]' : 'text-[#4D8DFF]'
                  }
                >
                  {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setStep('phone');
                    setCode('');
                    setError(null);
                  }}
                  className="text-[#4D8DFF]"
                >
                  Wrong number?
                </button>
              </div>
              {error && (
                <p className="text-[13px] text-[#FF6B6B] mt-3">{error}</p>
              )}
              {busy && (
                <p className="text-[13px] text-[#8E8D94] mt-3">
                  Verifying…
                </p>
              )}
            </form>
          )}

          {step === 'name' && (
            <form
              className="mt-7 text-left"
              onSubmit={e => {
                e.preventDefault();
                finishSignup();
              }}
              data-testid="login-name-form"
            >
              <h2 className="text-[18px] font-bold text-white text-center mb-4">
                What should we call you?
              </h2>
              <input
                type="text"
                autoFocus
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. Amina Njoya"
                disabled={busy}
                className="w-full h-[52px] rounded-[14px] bg-[#2C2B33] border-[1.5px] border-transparent focus:border-[#005BFE] outline-none px-4 text-[15px] text-white placeholder:text-[#8E8D94] transition-colors"
                data-testid="login-name-input"
              />
              {error && (
                <p className="text-[13px] text-[#FF6B6B] mt-3">{error}</p>
              )}
              <button
                type="submit"
                disabled={busy}
                onClick={() => {
                  if (name.trim().length < 2)
                    setError('Tell us your name');
                }}
                className="mt-4 w-full h-[52px] rounded-[14px] bg-[#005BFE] hover:bg-[#1A6BFF] text-white text-[15px] font-bold transition-colors disabled:opacity-60"
                data-testid="login-finish-button"
              >
                {busy ? 'Please wait…' : 'Finish'}
              </button>
            </form>
          )}

          <div className="flex items-center justify-center gap-1.5 mt-7 text-[#8E8D94]">
            <ShieldIcon />
            <p className="text-[12px]">
              No password needed — a code on WhatsApp proves it is you.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
};

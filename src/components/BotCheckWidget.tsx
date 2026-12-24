import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          theme?: 'dark' | 'light' | 'auto';
          callback: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        }
      ) => string;
      reset: (widgetId: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

export interface BotCheckPayload {
  captchaToken?: string;
  challengeToken?: string;
  challengeAnswer?: string;
}

interface BotCheckWidgetProps {
  resetKey: number;
  deviceId: string;
  onChange: (payload: BotCheckPayload | null) => void;
}

const TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined)?.trim() || '';

export function BotCheckWidget({ resetKey, deviceId, onChange }: BotCheckWidgetProps) {
  const turnstileRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  const [challengeToken, setChallengeToken] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const loadFallbackChallenge = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setAnswer('');
    onChange(null);
    try {
      const res = await fetch('/api/auth/challenge', {
        cache: 'no-store',
        headers: deviceId ? { 'X-Device-Id': deviceId } : undefined,
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        question?: string;
        error?: string;
      };
      if (!res.ok || !data.token || !data.question) {
        setLoadError(data.error || 'Could not load bot check.');
        return;
      }
      setChallengeToken(data.token);
      setQuestion(data.question);
    } catch {
      setLoadError('Unable to reach server for verification.');
    } finally {
      setLoading(false);
    }
  }, [deviceId, onChange]);

  // Cloudflare Turnstile mode when VITE_TURNSTILE_SITE_KEY is configured
  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    onChange(null);

    let cancelled = false;
    const scriptId = 'cf-turnstile-script';

    const renderWidget = () => {
      if (cancelled || !turnstileRef.current || !window.turnstile) return;
      if (widgetIdRef.current) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
      widgetIdRef.current = window.turnstile.render(turnstileRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: 'dark',
        callback: (token: string) => onChange({ captchaToken: token }),
        'expired-callback': () => onChange(null),
        'error-callback': () => onChange(null),
      });
    };

    const existing = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (window.turnstile) {
      renderWidget();
    } else if (existing) {
      existing.addEventListener('load', renderWidget, { once: true });
    } else {
      const script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.addEventListener('load', renderWidget, { once: true });
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [resetKey, onChange]);

  // Built-in server-verified human check when Turnstile keys are not yet configured
  useEffect(() => {
    if (TURNSTILE_SITE_KEY) return;
    void loadFallbackChallenge();
  }, [resetKey, loadFallbackChallenge]);

  if (TURNSTILE_SITE_KEY) {
    return (
      <div className="space-y-1">
        <div
          ref={turnstileRef}
          className="min-h-[65px] rounded-xl bg-[#07060B] border border-[#261C3B] flex items-center justify-center p-2 overflow-hidden"
        />
      </div>
    );
  }

  const hasAnswer = answer.trim().length > 0 && Boolean(challengeToken);

  return (
    <div className="rounded-xl bg-[#07060B] border border-[#261C3B] px-3 py-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#A49EBD]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#C084FC] shrink-0" aria-hidden="true" />
          <span>Human Verification</span>
        </span>
        <button
          type="button"
          onClick={() => void loadFallbackChallenge()}
          disabled={loading}
          aria-label="Refresh verification challenge"
          className="text-[11px] font-semibold text-[#C084FC] hover:text-white transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>New</span>
        </button>
      </div>

      {loadError ? (
        <p className="text-[11px] text-[#F0ABFC]">{loadError}</p>
      ) : (
        <div className="flex items-center gap-2.5">
          <div className="min-h-[38px] px-3 rounded-lg bg-[#0D0B14] border border-[#261C3B] font-[family-name:var(--font-mono)] text-xs sm:text-sm font-bold text-white tabular-nums flex items-center shrink-0 select-none">
            {loading || !question ? '...' : question}
          </div>
          <input
            type="text"
            inputMode="numeric"
            maxLength={3}
            value={answer}
            onChange={(e) => {
              const cleaned = e.target.value.replace(/\D/g, '').slice(0, 3);
              setAnswer(cleaned);
              if (cleaned && challengeToken) {
                onChange({ challengeToken, challengeAnswer: cleaned });
              } else {
                onChange(null);
              }
            }}
            placeholder="Answer"
            aria-label="Human verification answer"
            className="w-full min-h-[38px] rounded-lg bg-[#0D0B14] border border-[#261C3B] focus:border-[#A855F7] px-3 text-sm font-[family-name:var(--font-mono)] font-bold text-white placeholder-[#A49EBD]/45 tabular-nums transition-colors"
          />
          {hasAnswer && (
            <CheckCircle2 className="w-4 h-4 text-[#C084FC] shrink-0" aria-hidden="true" />
          )}
        </div>
      )}
    </div>
  );
}

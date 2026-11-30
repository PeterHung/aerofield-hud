import React, { useCallback, useEffect, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import {
  AuthPublicConfig,
  createBrowserSupabaseClient,
  getActiveSession,
  getDisplayName,
  signInWithGitHubOAuth,
  signOutSharedSession,
} from '../../lib/supabase/client';
import { ExternalLink, LogIn, LogOut, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';

export interface AuthContextValue {
  enabled: boolean;
  userLabel: string;
  userEmail: string;
  hubUrl: string;
  onSignOut: () => Promise<void>;
}

interface AuthGateProps {
  children: (auth: AuthContextValue) => React.ReactNode;
}

type GatePhase = 'loading' | 'authenticated' | 'unauthenticated' | 'forbidden' | 'error';

const DEFAULT_HUB_URL = 'https://hub.peterswork.dpdns.org/';

export const AuthGate: React.FC<AuthGateProps> = ({ children }) => {
  const [phase, setPhase] = useState<GatePhase>('loading');
  const [config, setConfig] = useState<AuthPublicConfig>({
    enabled: false,
    supabaseUrl: '',
    supabaseAnonKey: '',
    sharedCookieDomain: '',
    hubUrl: DEFAULT_HUB_URL,
  });
  const [session, setSession] = useState<Session | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const verifyWithServer = useCallback(async (activeSession: Session | null, cfg: AuthPublicConfig) => {
    if (!cfg.enabled) {
      setPhase('authenticated');
      return;
    }

    if (!activeSession?.access_token) {
      setSession(null);
      setErrorMessage('');
      setPhase('unauthenticated');
      return;
    }

    try {
      const res = await fetch('/api/auth/verify', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${activeSession.access_token}`,
        },
        cache: 'no-store',
      });

      if (res.ok) {
        setSession(activeSession);
        setErrorMessage('');
        setPhase('authenticated');
        return;
      }

      let serverMsg = `驗證失敗（HTTP ${res.status}）`;
      try {
        const body = await res.json();
        if (body?.error) serverMsg = body.error;
      } catch {
        // ignore parse failure
      }

      if (res.status === 403) {
        setSession(activeSession);
        setErrorMessage(serverMsg);
        setPhase('forbidden');
      } else {
        setSession(null);
        setErrorMessage(serverMsg);
        setPhase('unauthenticated');
      }
    } catch {
      setErrorMessage('無法連線至認證伺服器，請稍後再試。');
      setPhase('error');
    }
  }, []);

  const bootstrapAuth = useCallback(async () => {
    setPhase('loading');
    setErrorMessage('');

    const isLocalDev =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

    let fetchedCfg: AuthPublicConfig | null = null;
    try {
      const res = await fetch('/api/auth/config', { cache: 'no-store' });
      if (res.ok) {
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const data = await res.json();
          fetchedCfg = {
            enabled: Boolean(data?.supabase?.enabled),
            supabaseUrl: data?.supabase?.url || '',
            supabaseAnonKey: data?.supabase?.anonKey || '',
            sharedCookieDomain: data?.sharedCookieDomain || '',
            hubUrl: data?.hubUrl || DEFAULT_HUB_URL,
          };
        }
      }
    } catch {
      // handled below
    }

    if (!fetchedCfg) {
      if (isLocalDev) {
        // 本機 Vite 開發伺服器預覽不阻擋
        setConfig({
          enabled: false,
          supabaseUrl: '',
          supabaseAnonKey: '',
          sharedCookieDomain: '',
          hubUrl: DEFAULT_HUB_URL,
        });
        setPhase('authenticated');
        return;
      }
      setErrorMessage('無法讀取 Supabase 登入驗證設定，為確保安全已暫停存取。');
      setPhase('error');
      return;
    }

    setConfig(fetchedCfg);
    if (!fetchedCfg.enabled) {
      setPhase('authenticated');
      return;
    }

    const client = createBrowserSupabaseClient(fetchedCfg);
    if (!client) {
      setErrorMessage('Supabase 客戶端初始化失敗。');
      setPhase('error');
      return;
    }

    // Clean OAuth callback hash/query after detection
    const { data: sub } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (
        nextSession?.user &&
        (window.location.hash.includes('access_token') || window.location.search.includes('code='))
      ) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      void verifyWithServer(nextSession, fetchedCfg!);
    });

    const initialSession = await getActiveSession();
    await verifyWithServer(initialSession, fetchedCfg);

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [verifyWithServer]);

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    void bootstrapAuth().then((fn) => {
      if (typeof fn === 'function') cleanup = fn;
    });
    return () => {
      cleanup?.();
    };
  }, [bootstrapAuth]);

  const handleSignOut = useCallback(async () => {
    setBusy(true);
    try {
      await signOutSharedSession();
      setSession(null);
      setPhase('unauthenticated');
      setErrorMessage('');
    } finally {
      setBusy(false);
    }
  }, []);

  const handleGitHubLogin = async () => {
    setBusy(true);
    setErrorMessage('');
    try {
      await signInWithGitHubOAuth();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '無法啟動 GitHub OAuth 登入');
      setBusy(false);
    }
  };

  if (phase === 'authenticated') {
    return (
      <>
        {children({
          enabled: config.enabled,
          userLabel: getDisplayName(session),
          userEmail: session?.user?.email || '',
          hubUrl: config.hubUrl || DEFAULT_HUB_URL,
          onSignOut: handleSignOut,
        })}
      </>
    );
  }

  return (
    <main className="fixed inset-0 h-screen supports-[height:100dvh]:h-dvh bg-[#070b14] text-on-surface flex items-center justify-center p-4 hud-dot-grid">
      <div className="w-full max-w-md hud-glass-strong rounded-lg p-6 flex flex-col gap-5">
        {/* Aerospace Emblem Header */}
        <header className="flex items-center gap-3 pb-4 border-b border-white/10">
          <div className="w-11 h-11 rounded-md bg-hud-cyan/15 border border-hud-cyan/40 flex items-center justify-center shadow-hud-cyan shrink-0">
            {phase === 'forbidden' || phase === 'error' ? (
              <ShieldAlert className="w-6 h-6 text-hud-danger" aria-hidden="true" />
            ) : (
              <ShieldCheck className="w-6 h-6 text-hud-cyan" aria-hidden="true" />
            )}
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <h1 className="font-bold tracking-wider text-base text-hud-cyan-light">AEROFIELD HUD</h1>
              <span className="px-1.5 py-0.5 rounded bg-hud-cyan/15 border border-hud-cyan/30 text-[10px] font-mono text-hud-cyan" lang="en">
                SSO PROTECTED
              </span>
            </div>
            <p className="text-xs text-on-surface-muted mt-0.5">
              無人多旋翼機基本級術科模擬器 · 存取驗證
            </p>
          </div>
        </header>

        {/* Status Body */}
        {phase === 'loading' ? (
          <div className="py-6 flex flex-col items-center gap-3 text-center" role="status">
            <RefreshCw className="w-7 h-7 text-hud-cyan motion-safe:animate-spin" aria-hidden="true" />
            <p className="text-sm font-medium text-hud-cyan-light">正在驗證 Supabase 跨站登入憑證…</p>
            <p className="text-xs text-on-surface-muted font-mono" lang="en">
              SYNCING SESSION WITH {config.sharedCookieDomain || 'peterswork.dpdns.org'}
            </p>
          </div>
        ) : phase === 'forbidden' ? (
          <div className="flex flex-col gap-4">
            <div role="alert" className="p-3.5 rounded bg-hud-danger/12 border border-hud-danger/40 text-xs text-red-200 leading-relaxed">
              <p className="font-bold text-hud-danger mb-1">存取遭拒（403 Forbidden）</p>
              <p>{errorMessage || '目前登入的帳號不在允許使用名單內。'}</p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleSignOut}
                className="w-full py-2.5 rounded bg-hud-amber hover:bg-hud-amber-bright text-[#1f1200] font-bold text-xs flex items-center justify-center gap-2 transition-all"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                登出並切換其他帳號
              </button>
              <a
                href={config.hubUrl}
                className="w-full py-2.5 rounded bg-surface-high hover:bg-surface-bright border border-white/10 text-on-surface text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-hud-cyan" aria-hidden="true" />
                返回 Peter&apos;s Work Hub
              </a>
            </div>
          </div>
        ) : phase === 'error' ? (
          <div className="flex flex-col gap-4">
            <div role="alert" className="p-3.5 rounded bg-hud-danger/12 border border-hud-danger/40 text-xs text-red-200 leading-relaxed">
              {errorMessage}
            </div>
            <button
              type="button"
              onClick={() => void bootstrapAuth()}
              className="w-full py-2.5 rounded bg-hud-cyan text-[#041820] font-bold text-xs flex items-center justify-center gap-2 hover:brightness-110 transition-all"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              重新檢查驗證狀態
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <p className="text-xs text-on-surface/90 leading-relaxed">
              本系統受 <strong className="text-hud-cyan-light">Supabase 共用登入（SSO）</strong> 保護。
              請先透過 <span className="font-mono text-hud-cyan">hub.peterswork.dpdns.org</span> 登入您的授權帳號，登入後重新整理即可直接進入考場。
            </p>

            {errorMessage && (
              <div role="alert" className="p-2.5 rounded bg-hud-amber/12 border border-hud-amber/35 text-xs text-hud-amber-bright">
                {errorMessage}
              </div>
            )}

            <div className="flex flex-col gap-2.5">
              <a
                href={config.hubUrl}
                className="w-full py-2.5 rounded bg-hud-amber hover:bg-hud-amber-bright text-[#1f1200] font-bold text-xs tracking-wide flex items-center justify-center gap-2 shadow-hud-amber transition-all"
              >
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                前往 Hub 登入（hub.peterswork.dpdns.org）
              </a>

              <button
                type="button"
                disabled={busy}
                onClick={handleGitHubLogin}
                className="w-full py-2.5 rounded bg-surface-high hover:bg-surface-bright border border-hud-cyan/30 text-hud-cyan-light font-semibold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                使用 GitHub OAuth 直接登入
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => void bootstrapAuth()}
                className="w-full py-2 rounded bg-surface-low hover:bg-surface-high border border-white/10 text-on-surface-muted hover:text-on-surface text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                已完成登入？重新驗證
              </button>
            </div>
          </div>
        )}

        <footer className="pt-3 border-t border-white/10 flex items-center justify-between text-[10px] font-mono text-on-surface-muted" lang="en">
          <span>AC 107-005D AVIONICS SIM</span>
          <span>AUTH VIA SUPABASE SSO</span>
        </footer>
      </div>
    </main>
  );
};

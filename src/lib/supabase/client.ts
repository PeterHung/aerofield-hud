import { createClient, Session, SupabaseClient } from '@supabase/supabase-js';

export interface AuthPublicConfig {
  enabled: boolean;
  supabaseUrl: string;
  supabaseAnonKey: string;
  sharedCookieDomain: string;
  hubUrl: string;
}

const COOKIE_CHUNK_SIZE = 3000;
const COOKIE_MAX_AGE = 3600 * 24 * 365;

function matchesCookieDomain(cookieDomain: string, hostname: string): boolean {
  if (!cookieDomain) return false;
  const target = cookieDomain.replace(/^\./, '').toLowerCase();
  const host = (hostname || '').toLowerCase();
  return host === target || host.endsWith(`.${target}`);
}

/**
 * 與 hub.peterswork.dpdns.org 100% 位元相容的跨子網域 Chunked Cookie Storage Adapter
 * 確保於 hub 登入後，aerofield-hud 可直接讀取同一組 Supabase Session Cookie
 */
function createSharedCookieStorage(cookieDomain: string, isSecure: boolean) {
  const domain = cookieDomain.replace(/^\./, '');

  const parseCookies = (): Map<string, string> => {
    const map = new Map<string, string>();
    const raw = document.cookie || '';
    if (!raw) return map;
    for (const pair of raw.split('; ')) {
      const idx = pair.indexOf('=');
      if (idx !== -1) {
        map.set(pair.slice(0, idx), pair.slice(idx + 1));
      }
    }
    return map;
  };

  const setCookie = (name: string, value: string) => {
    document.cookie =
      `${name}=${value}; Domain=${domain}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax` +
      (isSecure ? '; Secure' : '');
  };

  const removeCookie = (name: string) => {
    document.cookie =
      `${name}=; Domain=${domain}; Path=/; Max-Age=0; SameSite=Lax` +
      (isSecure ? '; Secure' : '');
  };

  const removeChunks = (key: string) => {
    const map = parseCookies();
    for (let i = 0; map.has(`${key}.${i}`); i++) {
      removeCookie(`${key}.${i}`);
    }
  };

  return {
    getItem(key: string): string | null {
      const map = parseCookies();
      if (!map.has(`${key}.0`)) return null;
      let combined = '';
      for (let i = 0; map.has(`${key}.${i}`); i++) {
        combined += map.get(`${key}.${i}`) || '';
      }
      try {
        return decodeURIComponent(combined);
      } catch {
        return null;
      }
    },
    setItem(key: string, value: string): void {
      removeChunks(key);
      const encoded = encodeURIComponent(value);
      for (let i = 0, offset = 0; offset < encoded.length; i++, offset += COOKIE_CHUNK_SIZE) {
        setCookie(`${key}.${i}`, encoded.slice(offset, offset + COOKIE_CHUNK_SIZE));
      }
    },
    removeItem(key: string): void {
      removeChunks(key);
    },
  };
}

let supabaseInstance: SupabaseClient | null = null;

export function createBrowserSupabaseClient(config: AuthPublicConfig): SupabaseClient | null {
  if (!config.enabled || !config.supabaseUrl || !config.supabaseAnonKey) {
    supabaseInstance = null;
    return null;
  }

  const useSharedCookie = matchesCookieDomain(config.sharedCookieDomain, window.location.hostname);
  const storage = useSharedCookie
    ? createSharedCookieStorage(config.sharedCookieDomain, window.location.protocol === 'https:')
    : undefined;

  supabaseInstance = createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      ...(storage ? { storage } : {}),
    },
  });

  return supabaseInstance;
}

export function getBrowserSupabaseClient(): SupabaseClient | null {
  return supabaseInstance;
}

export async function getActiveSession(): Promise<Session | null> {
  if (!supabaseInstance) return null;
  const { data } = await supabaseInstance.auth.getSession();
  return data.session ?? null;
}

export async function signInWithGitHubOAuth(): Promise<void> {
  if (!supabaseInstance) throw new Error('尚未初始化 Supabase 客戶端');
  const { error } = await supabaseInstance.auth.signInWithOAuth({
    provider: 'github',
    options: {
      redirectTo: window.location.origin,
    },
  });
  if (error) throw error;
}

export async function signOutSharedSession(): Promise<void> {
  if (supabaseInstance) {
    await supabaseInstance.auth.signOut();
  }
}

export function getDisplayName(session: Session | null): string {
  const user = session?.user;
  if (!user) return '';
  const meta = user.user_metadata || {};
  return meta.user_name || meta.preferred_username || meta.full_name || user.email || '已登入';
}

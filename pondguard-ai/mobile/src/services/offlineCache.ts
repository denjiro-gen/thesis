/**
 * PondGuard AI - Offline Cache Service
 * Stores real data per-user in AsyncStorage so the app works without the backend.
 * Keys are scoped by user ID to prevent data leakage between farmers.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PondProfile, WaterReading, PondAlert } from '../types';
import { SEED_USERS } from './seedData';

const USER_KEY = 'pg:session:user';
const BASE_URL_KEY = 'pg:config:baseUrl';
const pondsKey = (uid: string) => `pg:ponds:${uid}`;
const readingsKey = (uid: string) => `pg:readings:${uid}`;
const alertsKey = (uid: string) => `pg:alerts:${uid}`;

// ---- USER SESSION ----
export async function saveSession(user: any, token: string): Promise<void> {
  await AsyncStorage.setItem(USER_KEY, JSON.stringify({ user, token }));
}

export async function loadSession(): Promise<{ user: any; token: string } | null> {
  try {
    const raw = await AsyncStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export async function clearSession(): Promise<void> {
  await AsyncStorage.removeItem(USER_KEY);
}

// ---- BASE URL ----
export async function saveBaseUrl(url: string): Promise<void> {
  await AsyncStorage.setItem(BASE_URL_KEY, url);
}

export async function loadBaseUrl(): Promise<string | null> {
  try { return await AsyncStorage.getItem(BASE_URL_KEY); } catch { return null; }
}

// ---- PONDS (per user) ----
export async function savePonds(userId: string, ponds: PondProfile[]): Promise<void> {
  try { await AsyncStorage.setItem(pondsKey(userId), JSON.stringify(ponds)); }
  catch (e) { console.warn('[Cache] savePonds failed', e); }
}

export async function loadCachedPonds(userId: string): Promise<PondProfile[]> {
  try {
    const raw = await AsyncStorage.getItem(pondsKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
    // Standalone fallback: seed matching pre-registered thesis accounts if cache is fresh
    const cleanId = (userId || '').toLowerCase();
    const seedUser = SEED_USERS.find(
      u => u.id === userId || u.username.toLowerCase() === cleanId || cleanId.endsWith(u.username.toLowerCase())
    );
    if (seedUser && seedUser.ponds.length > 0) {
      await savePonds(userId, seedUser.ponds);
      return seedUser.ponds;
    }
    return [];
  } catch { return []; }
}

export async function addOrUpdateCachedPond(userId: string, pond: PondProfile): Promise<void> {
  const existing = await loadCachedPonds(userId);
  const idx = existing.findIndex((p) => p.pondId === pond.pondId);
  if (idx >= 0) existing[idx] = pond;
  else existing.unshift(pond);
  await savePonds(userId, existing);
}

export async function removeCachedPond(userId: string, pondId: string): Promise<void> {
  const existing = await loadCachedPonds(userId);
  const filtered = existing.filter((p) => p.pondId !== pondId);
  await savePonds(userId, filtered);
}

// ---- READINGS ----
export async function saveReadings(userId: string, readings: WaterReading[]): Promise<void> {
  try { await AsyncStorage.setItem(readingsKey(userId), JSON.stringify(readings.slice(0, 200))); }
  catch (e) { console.warn('[Cache] saveReadings failed', e); }
}

export async function loadCachedReadings(pondOrUserId: string): Promise<WaterReading[]> {
  try {
    const raw = await AsyncStorage.getItem(readingsKey(pondOrUserId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
    // Search SEED_USERS for this pondId or userId
    for (const u of SEED_USERS) {
      if (u.readings[pondOrUserId]) {
        await saveReadings(pondOrUserId, u.readings[pondOrUserId]);
        return u.readings[pondOrUserId];
      }
      for (const [pid, rds] of Object.entries(u.readings)) {
        if (pid === pondOrUserId || u.id === pondOrUserId || u.username === pondOrUserId) {
          if (rds.length > 0) return rds;
        }
      }
    }
    return [];
  } catch { return []; }
}

// ---- ALERTS ----
export async function saveAlerts(userId: string, alerts: PondAlert[]): Promise<void> {
  try { await AsyncStorage.setItem(alertsKey(userId), JSON.stringify(alerts.slice(0, 100))); }
  catch (e) { console.warn('[Cache] saveAlerts failed', e); }
}

export async function loadCachedAlerts(userId: string): Promise<PondAlert[]> {
  try {
    const raw = await AsyncStorage.getItem(alertsKey(userId));
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

// ---- CLEAR on logout ----
export async function clearUserCache(userId: string): Promise<void> {
  await Promise.all([
    AsyncStorage.removeItem(pondsKey(userId)),
    AsyncStorage.removeItem(readingsKey(userId)),
    AsyncStorage.removeItem(alertsKey(userId)),
  ]);
}

// ---- LOCAL OFFLINE ACCOUNTS ----
const LOCAL_ACCOUNTS_KEY = 'pg:accounts:local';

export interface LocalAccount {
  id: string;
  username: string;
  fullName: string;
  password?: string;
  role: 'farmer' | 'technician' | 'researcher' | 'admin';
}

export async function saveLocalAccount(account: LocalAccount): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_ACCOUNTS_KEY);
    const accounts: LocalAccount[] = raw ? JSON.parse(raw) : [];
    const idx = accounts.findIndex(a => a.username.toLowerCase() === account.username.toLowerCase());
    if (idx >= 0) accounts[idx] = account;
    else accounts.push(account);
    await AsyncStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch (e) {
    console.warn('[Cache] saveLocalAccount failed', e);
  }
}

export async function getLocalAccounts(): Promise<LocalAccount[]> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_ACCOUNTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function findLocalAccount(username: string): Promise<LocalAccount | null> {
  const accounts = await getLocalAccounts();
  const clean = username.trim().toLowerCase();
  const existing = accounts.find(a => a.username.toLowerCase() === clean);
  if (existing) return existing;

  // Check seed accounts
  const seed = SEED_USERS.find(u => u.username.toLowerCase() === clean);
  if (seed) {
    const seedAcc: LocalAccount = {
      id: seed.id,
      username: seed.username,
      fullName: seed.fullName,
      role: seed.role,
    };
    await saveLocalAccount(seedAcc);
    return seedAcc;
  }
  return null;
}

// ---- STORED WI-FI CREDENTIALS (Auto-connect / remember) ----
const WIFI_CREDS_KEY = 'pg:wifi:credentials';

export async function saveStoredWifiCredentials(ssid: string, password: string): Promise<void> {
  try {
    await AsyncStorage.setItem(WIFI_CREDS_KEY, JSON.stringify({ ssid, password }));
  } catch (e) {
    console.warn('[Cache] saveStoredWifiCredentials failed', e);
  }
}

export async function loadStoredWifiCredentials(): Promise<{ ssid: string; password: string } | null> {
  try {
    const raw = await AsyncStorage.getItem(WIFI_CREDS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}



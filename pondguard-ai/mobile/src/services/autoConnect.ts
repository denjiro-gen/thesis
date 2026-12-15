/**
 * PondGuard AI — Auto-Connect Service
 * ─────────────────────────────────────────────────────────────────────────────
 * Attempts to locate and connect to the Raspberry Pi edge server automatically.
 *
 * Priority order:
 *   1. URL saved from most recent QR code scan
 *   2. URL persisted from previous successful session
 *   3. Standard AP IP (192.168.4.1:8000) — Pi hotspot default
 *   4. Known local IP candidates (parallel probe)
 *
 * Usage in App.tsx:
 *   import { autoConnect } from './src/services/autoConnect';
 *   const result = await autoConnect();
 *   if (result) apiService.setBasePiUrl(result.url);
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

// ── Storage Keys ──────────────────────────────────────────────────────────────
export const BASE_PI_URL_KEY = 'basePiUrl';
export const QR_PAYLOAD_KEY  = 'pondguard_qr_payload';

// ── Types ─────────────────────────────────────────────────────────────────────
export interface QRPayload {
  ssid:        string;
  password:    string;
  ip:          string;
  port:        number;
  device_id:   string;
  device_name: string;
  api_base:    string;
}

export interface ConnectResult {
  url:     string;
  source:  'qr_saved' | 'session_cache' | 'ap_default' | 'discovery';
  healthy: boolean;
}

// ── URL Candidates (fastest → slowest) ───────────────────────────────────────
const PRIORITY_CANDIDATES: string[] = [
  'http://192.168.4.1:8000',      // Pi in AP/hotspot mode (most common off-grid)
  'http://pondguard.local:8000',  // mDNS hostname
  'http://192.168.1.11:8000',     // Pi on home/farm router
  'http://raspberrypi.local:8000',
  'http://10.42.0.1:8000',        // Pi in NetworkManager AP mode
];

// ── Core Probe ────────────────────────────────────────────────────────────────
/**
 * Probe a single URL. Returns true if /api/health responds OK.
 */
export async function probeUrl(url: string, timeoutMs = 4000): Promise<boolean> {
  try {
    const res = await fetch(`${url.replace(/\/+$/, '')}/api/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(timeoutMs),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ── Main Auto-Connect ─────────────────────────────────────────────────────────
/**
 * Run the full auto-connect sequence.
 * Returns a ConnectResult if any candidate is reachable, or null for full offline.
 */
export async function autoConnect(): Promise<ConnectResult | null> {

  // 1️⃣  Try last QR-scanned device
  try {
    const raw = await AsyncStorage.getItem(QR_PAYLOAD_KEY);
    if (raw) {
      const payload: QRPayload = JSON.parse(raw);
      if (payload.api_base && await probeUrl(payload.api_base)) {
        await AsyncStorage.setItem(BASE_PI_URL_KEY, payload.api_base);
        return { url: payload.api_base, source: 'qr_saved', healthy: true };
      }
    }
  } catch {}

  // 2️⃣  Try URL from last successful session
  try {
    const saved = await AsyncStorage.getItem(BASE_PI_URL_KEY);
    if (saved && await probeUrl(saved)) {
      return { url: saved, source: 'session_cache', healthy: true };
    }
  } catch {}

  // 3️⃣  Probe all priority candidates in parallel (3s timeout each)
  const probes = await Promise.allSettled(
    PRIORITY_CANDIDATES.map(async (url) => ({ url, ok: await probeUrl(url, 3000) }))
  );

  for (const result of probes) {
    if (result.status === 'fulfilled' && result.value.ok) {
      const { url } = result.value;
      await AsyncStorage.setItem(BASE_PI_URL_KEY, url);
      const source: ConnectResult['source'] =
        url === PRIORITY_CANDIDATES[0] ? 'ap_default' : 'discovery';
      return { url, source, healthy: true };
    }
  }

  // All candidates unreachable — full offline mode
  return null;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Save a device URL (from QR scan or manual entry) to AsyncStorage. */
export async function saveDeviceUrl(url: string): Promise<void> {
  const clean = url.trim().replace(/\/+$/, '');
  await AsyncStorage.setItem(BASE_PI_URL_KEY, clean);
}

/** Save a full QR payload to AsyncStorage. */
export async function saveQRPayload(payload: QRPayload): Promise<void> {
  await AsyncStorage.setItem(QR_PAYLOAD_KEY, JSON.stringify(payload));
  await saveDeviceUrl(payload.api_base);
}

/** Load the last-saved QR payload. */
export async function loadQRPayload(): Promise<QRPayload | null> {
  try {
    const raw = await AsyncStorage.getItem(QR_PAYLOAD_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Load the last-known Pi base URL. */
export async function loadSavedUrl(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(BASE_PI_URL_KEY);
  } catch {
    return null;
  }
}

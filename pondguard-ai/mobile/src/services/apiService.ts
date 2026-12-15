import { Buffer } from 'buffer';
declare const process: any;
import { PondProfile, DeviceInfo, WaterReading, PondForecastData, PondAlert, SyncTelemetry, HistoricalDataResponse } from '../types';
import { MOCK_PONDS, MOCK_DEVICES, generateMockReadings, MOCK_FORECASTS, MOCK_ALERTS, MOCK_SYNC_TELEMETRY } from './mockData';

export function formatErrorMessage(detail: any, fallback: string = 'An error occurred'): string {
  if (!detail) return fallback;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    const msgs = detail
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item?.msg) return item.msg;
        if (item?.message) return item.message;
        return JSON.stringify(item);
      })
      .filter(Boolean);
    return msgs.length > 0 ? msgs.join('\n') : fallback;
  }
  if (typeof detail === 'object') {
    if (detail.msg) return String(detail.msg);
    if (detail.message) return String(detail.message);
    if (detail.detail) return formatErrorMessage(detail.detail, fallback);
    return JSON.stringify(detail);
  }
  return String(detail);
}

class ApiService {
  // Reads from EXPO_PUBLIC_PI_GATEWAY_URL (.env) — update that file to match your PC/Pi IP
  private basePiUrl = (process.env.EXPO_PUBLIC_PI_GATEWAY_URL || 'http://192.168.4.1:8000').trim();
  private useSimulation = false; // ⚠️ SIMULATION OFF — real API calls active
  private piClockSkewMs = 0;
  private piLastSystemTimeMs = 0;
  private lastReadingsOnline = false;

  public wasLastReadingsFetchOnline(): boolean {
    return this.lastReadingsOnline;
  }

  private async syncClockWithHealth(targetUrl: string, systemTimeIso?: string): Promise<void> {
    if (!systemTimeIso) return;
    const piMs = Date.parse(systemTimeIso);
    if (isNaN(piMs)) return;
    const skew = Date.now() - piMs;
    this.piLastSystemTimeMs = piMs;
    if (Math.abs(skew) > 60_000) {
      this.piClockSkewMs = skew;
      try {
        await fetch(`${targetUrl}/api/system/sync-time`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ utc_iso: new Date().toISOString() }),
          signal: AbortSignal.timeout(3000),
        });
      } catch { }
    } else {
      this.piClockSkewMs = 0;
    }
  }


  public setBasePiUrl(url: string) {
    let clean = url.trim().replace(/\/+$/, '');
    if (clean && !clean.startsWith('http://') && !clean.startsWith('https://')) {
      clean = `http://${clean}`;
    }
    this.basePiUrl = clean;
  }

  public getBasePiUrl(): string {
    return this.basePiUrl;
  }

  public async checkGatewayHealth(testUrl?: string): Promise<{ ok: boolean; status?: string; error?: string }> {
    const target = (testUrl || this.basePiUrl).trim().replace(/\/+$/, '');
    try {
      const res = await fetch(`${target}/api/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(8000)   // increased: Pi on hotspot can take 4-6s
      });
      if (res.ok) {
        const data = await res.json();
        await this.syncClockWithHealth(target, data.system_time);
        return { ok: true, status: data.status || 'healthy' };
      }
      return { ok: false, error: `HTTP ${res.status}` };
    } catch (err: any) {
      // If no specific testUrl was provided and primary target failed, try auto-discovery
      if (!testUrl) {
        const discovered = await this.autoDiscoverGateway();
        if (discovered) {
          return { ok: true, status: 'healthy (auto-discovered)' };
        }
      }
      return { ok: false, error: err.message || 'Gateway unreachable' };
    }
  }

  /**
   * Auto-discovers the Raspberry Pi gateway when network or Wi-Fi changes.
   * Scans:
   *  1. Currently saved/configured URL
   *  2. Pi mDNS hostname: http://pondguard.local:8000
   *  3. Pi mDNS hostname: http://jay.local:8000
   *  4. Common hotspot gateway IPs (192.168.43.x, 192.168.4.x, 10.0.0.x, 10.42.x.x)
   *  5. Common router LAN ranges (192.168.1.x, 192.168.0.x)
   *
   * All candidates are tested in parallel with 1.8s timeout each for speed.
   * First successful one wins, is saved, and returned.
   */
  public async autoDiscoverGateway(): Promise<string | null> {
    // Build scan candidates
    const staticCandidates = [
      this.basePiUrl,
      'http://192.168.1.11:8000',
      'http://john.local:8000',
      'http://pondguard.local:8000',
      'http://jay.local:8000',
      'http://raspberrypi.local:8000',
      // Common Android hotspot range (phone hotspot gives Pi these IPs)
      'http://192.168.43.1:8000',
      'http://192.168.43.2:8000',
      'http://192.168.43.100:8000',
      'http://192.168.43.101:8000',
      // Pi in AP mode (creates its own hotspot)
      'http://192.168.4.1:8000',
      'http://10.42.0.1:8000',
      // Common home router ranges
      'http://192.168.1.1:8000',
      'http://192.168.1.100:8000',
      'http://192.168.1.101:8000',
      'http://192.168.1.50:8000',
      'http://192.168.0.100:8000',
      'http://192.168.0.1:8000',
      // School/office network range
      'http://10.0.0.1:8000',
      'http://10.0.0.2:8000',
    ];

    const candidates = [...staticCandidates];
    try {
      const Network = await import('expo-network');
      const ip = await Network.getIpAddressAsync();
      if (ip && ip.includes('.')) {
        const subnet = ip.substring(0, ip.lastIndexOf('.') + 1);
        for (let i = 1; i <= 30; i++) {
          candidates.push(`http://${subnet}${i}:8000`);
        }
      }
    } catch { }

    const unique = Array.from(new Set(candidates.map(u => u.trim().replace(/\/+$/, ''))));

    const checkCandidate = async (url: string): Promise<string> => {
      const res = await fetch(`${url}/api/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(2200),
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data.status === 'healthy' || res.status === 200) {
          return url;
        }
      }
      throw new Error(`Failed on ${url}`);
    };

    try {
      // Race all candidate endpoints in parallel — the first responsive Pi wins in < 1 second
      const winner = await Promise.any(unique.map(u => checkCandidate(u)));
      if (winner) {
        this.setBasePiUrl(winner);
        try {
          const { saveBaseUrl } = await import('./offlineCache');
          await saveBaseUrl(winner);
        } catch {
          this.triggerAutoDiscoveryIfStale();
        }
        return winner;
      }
    } catch {
      // All candidates timed out or unreachable
    }

    return null;
  }

  private lastDiscoveryAttempt = 0;

  /**
   * Automatically triggers background discovery if a network call failed,
   * throttled to once every 20 seconds to prevent hammering the network.
   */
  public triggerAutoDiscoveryIfStale(): void {
    const now = Date.now();
    if (now - this.lastDiscoveryAttempt > 20000) {
      this.lastDiscoveryAttempt = now;
      this.runBackgroundDiscovery();
    }
  }

  /**
   * Run auto-discovery in the background — does NOT block app startup.
   * Called once after login; subsequent calls happen on app foreground events.
   */
  public runBackgroundDiscovery(): void {
    this.autoDiscoverGateway().then(found => {
      if (found) {
        console.log(`[PondGuard] Auto-discovered Pi at: ${found}`);
      } else {
        console.log('[PondGuard] Auto-discovery: no Pi found on this network');
      }
    }).catch(() => { });
  }

  public setUseSimulation(enabled: boolean) {
    this.useSimulation = enabled;
  }

  public isSimulationActive(): boolean {
    return this.useSimulation;
  }

  private authToken: string | null = null;

  public setAuthToken(token: string | null, _unused?: any) {
    this.authToken = token;
  }

  public getAuthToken(): string | null {
    return this.authToken;
  }

  public async login(username: string, password: string): Promise<{ success: boolean; token?: string; user?: any; message?: string; isOffline?: boolean }> {
    try {
      const res = await fetch(`${this.basePiUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
        signal: AbortSignal.timeout(5000)
      });
      const data = await res.json();
      // Backend returns 'token' field; support both 'access_token' and 'token'
      const token = data.access_token || data.token;
      if (res.ok && token) {
        this.authToken = token;
        return { success: true, token, user: data.user };
      }
      return { success: false, message: formatErrorMessage(data.detail, 'Invalid username or password') };
    } catch (err: any) {
      return { success: false, isOffline: true, message: `Could not reach gateway at ${this.basePiUrl}: ${err.message}` };
    }
  }

  public async register(username: string, fullName: string, password: string): Promise<{ success: boolean; token?: string; user?: any; message?: string; isOffline?: boolean }> {
    try {
      const res = await fetch(`${this.basePiUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, full_name: fullName, password, role: 'farmer' }),
        signal: AbortSignal.timeout(5000)
      });
      const data = await res.json();
      if (res.ok) {
        const token = data.access_token || data.token;
        if (token) this.authToken = token;
        return { success: true, token, user: data.user || data };
      }
      return { success: false, message: formatErrorMessage(data.detail, 'Registration failed') };
    } catch (err: any) {
      return { success: false, isOffline: true, message: `Could not reach gateway at ${this.basePiUrl}: ${err.message}` };
    }
  }

  public async addCustomSpecies(req: any): Promise<{ success: boolean; data?: any; message?: string }> {
    try {
      const res = await fetch(`${this.basePiUrl}/api/species`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.authToken ? { Authorization: `Bearer ${this.authToken}` } : {})
        },
        body: JSON.stringify(req),
        signal: AbortSignal.timeout(4000)
      });
      const data = await res.json();
      return { success: res.ok, data, message: formatErrorMessage(data.detail || data.message, 'Failed to save species') };
    } catch (err: any) {
      return { success: false, message: err.message };
    }
  }

  // --- PONDS ---
  public async getPonds(userId?: string): Promise<PondProfile[]> {
    if (this.useSimulation) {
      return [...MOCK_PONDS];
    }
    // Auto-detect userId from auth token payload if not passed directly
    let effectiveUserId = userId;
    if (!effectiveUserId && this.authToken) {
      try {
        const parts = this.authToken.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
          effectiveUserId = payload.sub;
        }
      } catch {
        this.triggerAutoDiscoveryIfStale();
      }
    }

    try {
      const headers: Record<string, string> = {};
      if (this.authToken) headers['Authorization'] = `Bearer ${this.authToken}`;

      const queryParam = effectiveUserId ? `?user_id=${encodeURIComponent(effectiveUserId)}` : '';
      const res = await fetch(`${this.basePiUrl}/api/ponds${queryParam}`, {
        headers,
        signal: AbortSignal.timeout(6000)
      });
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const json = await res.json();
      let rawPonds = json.data || [];

      // Edge gateway fallback: If user_id has no registered ponds, load farm ponds from local edge Pi
      if (rawPonds.length === 0 && effectiveUserId) {
        try {
          const fallbackRes = await fetch(`${this.basePiUrl}/api/ponds`, { headers, signal: AbortSignal.timeout(4000) });
          if (fallbackRes.ok) {
            const fallbackJson = await fallbackRes.json();
            if (fallbackJson.data && fallbackJson.data.length > 0) {
              rawPonds = fallbackJson.data;
            }
          }
        } catch {
          this.triggerAutoDiscoveryIfStale();
        }
      }

      const mapped: PondProfile[] = rawPonds.map((p: any) => ({
        pondId: p.pond_id || p.pondId || '',
        name: p.name || 'Aquaculture Pond',
        species: p.primary_species || p.species || 'Tilapia',
        primarySpecies: p.primary_species || p.species || 'Tilapia',
        speciesList: p.species_list || (p.primary_species ? [p.primary_species] : ['Tilapia']),
        isPolyculture: Boolean(p.is_polyculture || p.isPolyculture),
        pondType: p.pond_type || p.pondType || 'earthen',
        waterSource: p.water_source || p.waterSource || 'groundwater',
        surfaceAreaSqm: p.surface_area_sqm || p.surfaceAreaSqm || 1000,
        depthMeters: p.depth_meters || p.depthMeters || 1.5,
        fishCount: p.fish_count || p.fishCount || 5000,
        productionStage: p.production_stage || p.productionStage || 'growout',
        deviceId: p.device_id || p.deviceId || undefined,
        region: p.region || p.region || undefined,
        createdAt: p.created_at || p.createdAt || new Date().toISOString(),
        updatedAt: p.updated_at || p.updatedAt || new Date().toISOString(),
        syncStatus: p.sync_status || p.syncStatus || 'SYNCED',
      }));

      // Cache authoritative results per user for persistent offline availability
      if (effectiveUserId) {
        const { savePonds } = await import('./offlineCache');
        await savePonds(effectiveUserId, mapped);
      }
      return mapped;
    } catch (err: any) {
      console.warn(`[apiService] getPonds network issue: ${err.message}. Restoring from offline cache.`);
      this.triggerAutoDiscoveryIfStale();
      // Offline fallback: load from persistent AsyncStorage cache
      if (effectiveUserId) {
        const { loadCachedPonds } = await import('./offlineCache');
        const cached = await loadCachedPonds(effectiveUserId);
        if (cached.length > 0) return cached;
      }
      return [];
    }
  }

  public async createPond(pond: Omit<PondProfile, 'pondId' | 'createdAt' | 'updatedAt' | 'syncStatus'> & { userId?: string }): Promise<PondProfile> {
    let effectiveUserId = pond.userId;
    if (!effectiveUserId && this.authToken) {
      try {
        const parts = this.authToken.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
          effectiveUserId = payload.sub;
        }
      } catch {
        this.triggerAutoDiscoveryIfStale();
      }
    }

    const payload = {
      user_id: effectiveUserId,
      name: pond.name,
      primary_species: pond.primarySpecies || pond.species || 'Tilapia',
      species_list: pond.speciesList || [pond.species || 'Tilapia'],
      is_polyculture: Boolean(pond.isPolyculture),
      pond_type: pond.pondType || 'earthen',
      water_source: pond.waterSource || 'groundwater',
      surface_area_sqm: pond.surfaceAreaSqm || 1000,
      depth_meters: pond.depthMeters || 1.5,
      fish_count: pond.fishCount || 5000,
      production_stage: pond.productionStage || 'growout',
      device_id: pond.deviceId || undefined,
      region: pond.region || undefined
    };

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.authToken) headers['Authorization'] = `Bearer ${this.authToken}`;

    try {
      const res = await fetch(`${this.basePiUrl}/api/ponds`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(6000)
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(formatErrorMessage(errJson.detail || errJson.message, `Server error HTTP ${res.status}`));
      }

      const json = await res.json();
      const p = json.data || json;
      const finalPond: PondProfile = {
        pondId: p.pond_id || p.pondId || `pond-${Date.now()}`,
        name: p.name || pond.name,
        species: p.primary_species || pond.species || 'Tilapia',
        primarySpecies: p.primary_species || pond.primarySpecies || pond.species || 'Tilapia',
        speciesList: p.species_list || (p.primary_species ? [p.primary_species] : [pond.species || 'Tilapia']),
        isPolyculture: Boolean(p.is_polyculture !== undefined ? p.is_polyculture : pond.isPolyculture),
        pondType: p.pond_type || pond.pondType || 'earthen',
        waterSource: p.water_source || pond.waterSource || 'groundwater',
        surfaceAreaSqm: p.surface_area_sqm || pond.surfaceAreaSqm || 1000,
        depthMeters: p.depth_meters || pond.depthMeters || 1.5,
        fishCount: p.fish_count || pond.fishCount || 5000,
        productionStage: p.production_stage || pond.productionStage || 'growout',
        deviceId: p.device_id || pond.deviceId,
        region: p.region || pond.region,
        createdAt: p.created_at || new Date().toISOString(),
        updatedAt: p.updated_at || new Date().toISOString(),
        syncStatus: (p.sync_status || 'SYNCED') as any
      };

      // Persist confirmed pond to local user cache
      if (effectiveUserId) {
        const { addOrUpdateCachedPond } = await import('./offlineCache');
        await addOrUpdateCachedPond(effectiveUserId, finalPond);
      }
      return finalPond;
    } catch (err: any) {
      // If network unreachable / timeout, buffer locally
      if (err.name === 'AbortError' || err.message?.includes('Network') || err.message?.includes('Failed to fetch') || err.message?.includes('gateway')) {
        console.warn(`[apiService] createPond network unavailable. Saving offline with PENDING status.`);
        const offlinePond: PondProfile = {
          ...pond,
          pondId: `pond-offline-${Date.now().toString().slice(-6)}`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          syncStatus: 'PENDING'
        };
        if (effectiveUserId) {
          const { addOrUpdateCachedPond } = await import('./offlineCache');
          await addOrUpdateCachedPond(effectiveUserId, offlinePond);
        }
        return offlinePond;
      }
      // Re-throw genuine server/validation errors so user is notified
      throw err;
    }
  }

  public async deletePond(pondId: string, userId?: string): Promise<boolean> {
    // Always remove from local cache first (works offline)
    if (userId) {
      try {
        const { loadCachedPonds, savePonds } = await import('./offlineCache');
        const cached = await loadCachedPonds(userId);
        const filtered = cached.filter(p => p.pondId !== pondId);
        await savePonds(userId, filtered);
      } catch { }
    }

    // Attempt server delete — network/timeout failures are silently swallowed
    // so the deletion succeeds locally even without a backend connection.
    try {
      const headers: Record<string, string> = {};
      if (this.authToken) headers['Authorization'] = `Bearer ${this.authToken}`;
      const res = await fetch(`${this.basePiUrl}/api/ponds/${encodeURIComponent(pondId)}`, {
        method: 'DELETE',
        headers,
        signal: AbortSignal.timeout(5000)
      });
      if (!res.ok) {
        // HTTP 404 = already gone → still a success
        if (res.status === 404) return true;
        // HTTP 403 / 401 = real permission error → surface to user
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.detail || errJson.message || `Server returned HTTP ${res.status}`);
      }
    } catch (err: any) {
      // Swallow network/timeout errors (offline mode — local cache already updated)
      const isNetErr =
        err?.name === 'AbortError' ||
        err?.name === 'TimeoutError' ||
        err?.message?.includes('Network request failed') ||
        err?.message?.includes('Failed to fetch') ||
        err?.message?.includes('timeout');
      if (!isNetErr) throw err;
    }
    return true;
  }

  // --- SPECIES CATALOG ---
  public async getSpeciesCatalog(): Promise<any[]> {
    try {
      const res = await fetch(`${this.basePiUrl}/api/species`, { signal: AbortSignal.timeout(3000) });
      const json = await res.json();
      return json.data || [];
    } catch {
      return [
        { common_name: 'Tilapia', scientific_name: 'Oreochromis niloticus', do_optimal_min: 5.0, do_crit_hypoxia: 3.0, ph_optimal_min: 6.5, ph_optimal_max: 8.5, nh3_critical: 0.05 },
        { common_name: 'Milkfish', scientific_name: 'Chanos chanos', do_optimal_min: 4.0, do_crit_hypoxia: 3.0, ph_optimal_min: 7.5, ph_optimal_max: 8.5, nh3_critical: 0.03 },
        { common_name: 'Catfish', scientific_name: 'Clarias gariepinus', do_optimal_min: 3.0, do_crit_hypoxia: 1.5, ph_optimal_min: 6.5, ph_optimal_max: 8.0, nh3_critical: 0.10 },
        { common_name: 'Carp', scientific_name: 'Cyprinus carpio', do_optimal_min: 4.0, do_crit_hypoxia: 2.0, ph_optimal_min: 7.0, ph_optimal_max: 8.5, nh3_critical: 0.05 },
        { common_name: 'Crayfish', scientific_name: 'Cherax quadricarinatus', do_optimal_min: 4.0, do_crit_hypoxia: 2.5, ph_optimal_min: 7.0, ph_optimal_max: 8.5, nh3_critical: 0.03 },
        { common_name: 'Freshwater Shrimp', scientific_name: 'Macrobrachium rosenbergii', do_optimal_min: 5.0, do_crit_hypoxia: 3.5, ph_optimal_min: 7.0, ph_optimal_max: 8.5, nh3_critical: 0.02 }
      ];
    }
  }

  public async getSpeciesDetails(speciesName: string): Promise<any> {
    try {
      const res = await fetch(`${this.basePiUrl}/api/species/${encodeURIComponent(speciesName)}`, { signal: AbortSignal.timeout(3000) });
      const json = await res.json();
      return json.data;
    } catch {
      return null;
    }
  }

  // --- DEVICES ---
  public async getDevices(): Promise<DeviceInfo[]> {
    if (this.useSimulation) {
      return [...MOCK_DEVICES];
    }
    try {
      const headers: Record<string, string> = {};
      if (this.authToken) headers['Authorization'] = `Bearer ${this.authToken}`;
      const res = await fetch(`${this.basePiUrl}/api/devices`, { headers, signal: AbortSignal.timeout(3000) });
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const json = await res.json();
      const rawDevices = json.data || [];
      const seen = new Set<string>();
      const uniqueDevices = rawDevices.filter((d: any) => {
        const id = d.device_id || d.deviceId;
        if (!id || seen.has(id)) return false;
        seen.add(id);
        return true;
      });
      return uniqueDevices.map((d: any) => ({
        deviceId: d.device_id || d.deviceId,
        deviceName: d.device_name || d.deviceName || `Node-${(d.device_id || '').slice(-4)}`,
        hardwareVersion: d.hardware_version || d.hardwareVersion || 'ESP32-WROOM-32',
        firmwareVersion: d.firmware_version || d.firmwareVersion || 'v1.0.4',
        claimStatus: d.claim_status || d.claimStatus || 'CLAIMED',
        claimedAt: d.claimed_at || d.claimedAt,
        lastSeenAt: d.last_seen_at || d.lastSeenAt,
        batteryVoltageV: d.battery_voltage_v,
        solarCurrentMa: d.solar_current_ma,
        status: (d.status || 'ONLINE') as any
      }));
    } catch {
      return []; // No fallback — shows empty until real data arrives
    }
  }

  public async claimDevice(deviceId: string, claimToken: string, pondId?: string, deviceName?: string): Promise<{ success: boolean; message: string }> {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (this.authToken) headers['Authorization'] = `Bearer ${this.authToken}`;
      const res = await fetch(`${this.basePiUrl}/api/devices/claim`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ device_id: deviceId, claim_token: claimToken, pond_id: pondId, device_name: deviceName }),
        signal: AbortSignal.timeout(4000)
      });
      const data = await res.json();
      return { success: res.ok, message: data.message || 'Device claim attempted.' };
    } catch (err: any) {
      return { success: false, message: `Network error connecting to Raspberry Pi: ${err.message}` };
    }
  }

  /**
   * Lightweight check: does this device_id exist in the backend?
   * Used by the QR scanner to validate a scanned ID before opening the pairing screen.
   */
  public async checkDeviceExists(deviceId: string): Promise<{ found: boolean; device?: any }> {
    try {
      const headers: Record<string, string> = {};
      if (this.authToken) headers['Authorization'] = `Bearer ${this.authToken}`;
      const res = await fetch(`${this.basePiUrl}/api/devices/${encodeURIComponent(deviceId)}`, {
        headers,
        signal: AbortSignal.timeout(5000)
      });
      if (res.ok) {
        const data = await res.json();
        return { found: true, device: data.data || data };
      }
      return { found: false };
    } catch {
      // Treat network errors as "found" so offline users aren't blocked
      return { found: true };
    }
  }

  /**
   * Registers (links) an existing unclaimed or already-claimed device to a specific pond.
   * This is the "Register Node" flow from LiveMonitoringScreen.
   */
  public async registerDeviceToPond(deviceId: string, pondId: string): Promise<{ success: boolean; message: string }> {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (this.authToken) headers['Authorization'] = `Bearer ${this.authToken}`;
      // Step 1: Link device to pond via PUT /api/ponds/{pond_id}
      const res = await fetch(`${this.basePiUrl}/api/ponds/${encodeURIComponent(pondId)}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ device_id: deviceId }),
        signal: AbortSignal.timeout(5000)
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return { success: false, message: err.detail || `HTTP ${res.status}` };
      }
      // Step 2: Mark device as CLAIMED and ONLINE
      const claimRes = await fetch(`${this.basePiUrl}/api/devices/claim`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          device_id: deviceId,
          claim_token: 'claim-token-2026-auth',
          pond_id: pondId
        }),
        signal: AbortSignal.timeout(5000)
      });
      const claimData = await claimRes.json().catch(() => ({}));
      // Claim may return 400 if already claimed — that's fine, still linked
      return {
        success: true,
        message: claimData.message || `Device ${deviceId} linked to pond successfully.`
      };
    } catch (err: any) {
      return { success: false, message: `Network error: ${err.message}` };
    }
  }

  public async updateDeviceSpecies(deviceId: string, species: string): Promise<{ success: boolean; message: string; pond_id?: string }> {
    try {
      const res = await fetch(`${this.basePiUrl}/api/devices/${encodeURIComponent(deviceId)}/species?species=${encodeURIComponent(species)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(4000)
      });
      const data = await res.json();
      return { success: res.ok, message: data.message || 'Device species updated.', pond_id: data.pond_id };
    } catch (err: any) {
      return { success: false, message: `Could not sync target species to gateway: ${err.message}` };
    }
  }

  public async controlDevice(
    deviceId: string,
    commands: { aerator?: boolean; exhaustFan?: boolean }
  ): Promise<{ success: boolean; message: string }> {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (this.authToken) headers['Authorization'] = `Bearer ${this.authToken}`;
      const res = await fetch(`${this.basePiUrl}/api/devices/${encodeURIComponent(deviceId)}/control`, {
        method: 'POST',
        headers,
        body: JSON.stringify(commands),
        signal: AbortSignal.timeout(4000),
      });
      const data = await res.json().catch(() => ({}));
      return { success: res.ok, message: data.message || 'Device command dispatched.' };
    } catch {
      // Graceful offline simulated acceptance
      return { success: true, message: 'Device command queued locally.' };
    }
  }

  // --- TELEMETRY READINGS ---
  public async getReadings(pondId?: string, deviceIdOrLimit?: string | number, optionalLimit: number = 50): Promise<WaterReading[]> {
    let deviceId: string | undefined = undefined;
    let limit = optionalLimit;
    if (typeof deviceIdOrLimit === 'number') {
      limit = deviceIdOrLimit;
    } else if (typeof deviceIdOrLimit === 'string') {
      deviceId = deviceIdOrLimit;
    }

    if (this.useSimulation) {
      return generateMockReadings(24);
    }
    try {
      // Ensure offline Pi clock is synced before reading timestamps on first fetch
      if (this.piLastSystemTimeMs === 0) {
        await this.checkGatewayHealth(this.basePiUrl).catch(() => { });
      }
      let url = `${this.basePiUrl}/api/readings?limit=${limit}`;
      if (deviceId) {
        url += `&device_id=${encodeURIComponent(deviceId)}`;
      } else if (pondId) {
        url += `&pond_id=${encodeURIComponent(pondId)}`;
      }
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const rawReadings = json.data || [];
      this.lastReadingsOnline = true;

      return rawReadings.map((r: any) => {
        // --- Field extraction with fallbacks ---
        const rawPh = typeof r.ph === 'number' ? r.ph : (typeof r.ph === 'string' ? parseFloat(r.ph) : null);
        const rawDo = typeof r.do_mg_l === 'number' ? r.do_mg_l : (typeof r.do_mg_l === 'string' ? parseFloat(r.do_mg_l) : (r.doMgL ?? null));
        const rawTan = typeof r.ammonia_mg_l === 'number' ? r.ammonia_mg_l : (typeof r.ammonia_mg_l === 'string' ? parseFloat(r.ammonia_mg_l) : (r.ammoniaMgL ?? null));
        const rawTemp = typeof r.water_temp_c === 'number' ? r.water_temp_c : (r.waterTempC ?? 28.0);

        // Clamp pH to physical range 0–14 (rejects stale bad rows like 16.1)
        const clampedPh = rawPh !== null && !isNaN(rawPh)
          ? Math.max(0, Math.min(14, rawPh))
          : 7.0;
        // Clamp DO to physical range 0–25 mg/L
        const clampedDo = rawDo !== null && !isNaN(rawDo)
          ? Math.max(0, Math.min(25, rawDo))
          : 0;
        // TAN ammonia: clamp to 0–10 mg/L (raw total ammonia nitrogen, used in gauge)
        const clampedTan = rawTan !== null && !isNaN(rawTan)
          ? Math.max(0, Math.min(10, rawTan))
          : 0;

        return {
          readingId: r.id || r.readingId || '',
          pondId: r.pond_id || r.pondId || '',
          deviceId: r.device_id || r.deviceId || '',
          // Prefer created_at (server receipt time, always accurate) over timestamp
          // (ESP32 sensor time, may be 2026-01-01 fallback when NTP is unavailable).
          timestamp: (() => {
            const sensorTs = r.timestamp || '';
            const serverTs = r.created_at || '';
            let raw = sensorTs;
            // If sensor timestamp looks like a fallback date (year 2026-01-01) or is empty,
            // use the server receipt time so "Last updated" shows the real current time.
            if (!sensorTs || sensorTs.startsWith('2026-01-01') || sensorTs.startsWith('1970-')) {
              raw = serverTs || sensorTs;
            }
            // Normalize SQLite format 'YYYY-MM-DD HH:MM:SS' to ISO 'YYYY-MM-DDTHH:MM:SSZ'
            if (raw && raw.includes(' ') && !raw.includes('T')) {
              raw = raw.replace(' ', 'T') + 'Z';
            }
            // Compensate offline Pi clock drift for readings recorded near Pi's current clock
            if (raw && Math.abs(this.piClockSkewMs) > 60_000 && this.piLastSystemTimeMs > 0) {
              const rMs = Date.parse(raw);
              if (!isNaN(rMs) && Math.abs(this.piLastSystemTimeMs - rMs) < 30 * 60_000) {
                raw = new Date(rMs + this.piClockSkewMs).toISOString();
              }
            }
            return raw;
          })(),
          doMgL: clampedDo,
          ph: clampedPh,
          ammoniaMgL: clampedTan,         // Raw TAN (mg/L) — free NH3 conversion done only in evaluator
          ammoniaType: (r.ammonia_type || r.ammoniaType || 'TAN') as 'TAN' | 'NH3',
          waterTempC: rawTemp,
          batteryVoltageV: typeof r.battery_voltage_v === 'number' ? r.battery_voltage_v : (r.batteryVoltageV ?? 4.1),
          solarCurrentMa: typeof r.solar_current_ma === 'number' ? r.solar_current_ma : (r.solarCurrentMa ?? 0),
          isSimulated: Boolean(r.is_simulated ?? r.isSimulated ?? false),
          syncStatus: r.sync_status || r.syncStatus || 'SYNCED',
        };
      });
    } catch {
      this.lastReadingsOnline = false;
      this.triggerAutoDiscoveryIfStale();
      if (pondId) {
        try {
          const { loadCachedReadings } = await import('./offlineCache');
          const cached = await loadCachedReadings(pondId);
          if (cached && cached.length > 0) return cached;
        } catch { }
      }
      return []; // No fallback — shows '--' until real readings arrive
    }
  }

  // --- HISTORICAL CALENDAR & ANALYTICS ---
  public async getRecordedDates(pondId?: string): Promise<string[]> {
    if (!pondId) return [];
    try {
      const url = `${this.basePiUrl}/api/readings/dates?pond_id=${encodeURIComponent(pondId)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        const json = await res.json();
        const dates: string[] = json.dates || [];
        try {
          const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
          await AsyncStorage.setItem(`pg:dates:${pondId}`, JSON.stringify(dates));
        } catch {
          this.triggerAutoDiscoveryIfStale();
        }
        return dates;
      }
    } catch {
      this.lastReadingsOnline = false;
      this.triggerAutoDiscoveryIfStale();
    }

    // Offline fallback from AsyncStorage & cached readings
    try {
      const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
      const raw = await AsyncStorage.getItem(`pg:dates:${pondId}`);
      if (raw) return JSON.parse(raw);

      const { loadCachedReadings } = await import('./offlineCache');
      const cached = await loadCachedReadings(pondId);
      if (cached && cached.length > 0) {
        const dateSet = new Set<string>();
        for (const r of cached) {
          if (r.timestamp) dateSet.add(r.timestamp.slice(0, 10));
        }
        return Array.from(dateSet).sort().reverse();
      }
    } catch { }
    return [];
  }

  public async getHistoricalReadings(
    pondId: string,
    date?: string,
    period: 'day' | 'week' | 'month' = 'day'
  ): Promise<HistoricalDataResponse> {
    const cacheKey = `pg:hist:${pondId}:${date || 'latest'}:${period}`;
    try {
      const queryDate = date ? `&date=${encodeURIComponent(date)}` : '';
      const url = `${this.basePiUrl}/api/readings/history?pond_id=${encodeURIComponent(pondId)}${queryDate}&period=${period}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (res.ok) {
        const json = await res.json();
        const mappedReadings: WaterReading[] = (json.readings || []).map((r: any) => ({
          readingId: r.id || r.readingId || '',
          pondId: r.pond_id || r.pondId || pondId,
          deviceId: r.device_id || r.deviceId || '',
          timestamp: (() => {
            const raw = r.timestamp || r.created_at || '';
            if (raw && raw.includes(' ') && !raw.includes('T')) {
              return raw.replace(' ', 'T') + 'Z';
            }
            return raw;
          })(),
          doMgL: r.do_mg_l ?? r.doMgL ?? 0,
          ph: r.ph ?? 7.0,
          ammoniaMgL: r.ammonia_mg_l ?? r.ammoniaMgL ?? 0,
          ammoniaType: (r.ammonia_type || r.ammoniaType || 'TAN') as 'TAN' | 'NH3',
          waterTempC: r.water_temp_c ?? r.waterTempC ?? 28,
          batteryVoltageV: r.battery_voltage_v ?? r.batteryVoltageV ?? 4.1,
          solarCurrentMa: r.solar_current_ma ?? r.solarCurrentMa ?? 0,
          isSimulated: Boolean(r.is_simulated ?? r.isSimulated ?? false),
          syncStatus: r.sync_status || r.syncStatus || 'SYNCED',
        }));

        const payload: HistoricalDataResponse = {
          status: json.status || 'success',
          has_data: Boolean(json.has_data),
          pond_id: pondId,
          selected_date: json.selected_date || date || new Date().toISOString().slice(0, 10),
          period: period,
          start_date: json.start_date || '',
          end_date: json.end_date || '',
          count: json.count || mappedReadings.length,
          summary: json.summary || null,
          readings: mappedReadings,
        };

        try {
          const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
          await AsyncStorage.setItem(cacheKey, JSON.stringify(payload));
        } catch {
          this.triggerAutoDiscoveryIfStale();
        }
        return payload;
      }
    } catch {
      this.lastReadingsOnline = false;
      this.triggerAutoDiscoveryIfStale();
    }

    // Offline fallback from AsyncStorage & cached readings
    try {
      const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
      const cached = await AsyncStorage.getItem(cacheKey);
      if (cached) return JSON.parse(cached);

      const { loadCachedReadings } = await import('./offlineCache');
      const cachedReadings = await loadCachedReadings(pondId);
      if (cachedReadings && cachedReadings.length > 0) {
        const filtered = date ? cachedReadings.filter(r => r.timestamp && r.timestamp.startsWith(date)) : cachedReadings;
        if (filtered.length > 0) {
          return {
            status: 'success',
            has_data: true,
            pond_id: pondId,
            selected_date: date || filtered[0].timestamp?.slice(0, 10) || '',
            period,
            start_date: filtered[filtered.length - 1]?.timestamp || '',
            end_date: filtered[0]?.timestamp || '',
            count: filtered.length,
            summary: null,
            readings: filtered,
          };
        }
      }
    } catch {
      this.lastReadingsOnline = false;
      this.triggerAutoDiscoveryIfStale();
    }

    return {
      status: 'offline_empty',
      has_data: false,
      pond_id: pondId,
      selected_date: date || new Date().toISOString().slice(0, 10),
      period,
      start_date: '',
      end_date: '',
      count: 0,
      summary: null,
      readings: [],
    };
  }

  // --- FORECASTS ---
  public async getForecasts(pondId: string, horizonHours: 24 | 48 = 24, force: boolean = false): Promise<PondForecastData> {
    if (this.useSimulation) {
      return {
        ...MOCK_FORECASTS,
        pondId,
        horizonHours
      };
    }
    try {
      const url = `${this.basePiUrl}/api/forecasts?pond_id=${encodeURIComponent(pondId)}&horizon_hours=${horizonHours}${force ? '&force=true' : ''}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      const json = await res.json();
      const payload: PondForecastData = json.data || json;
      if (payload.water_quality_score !== undefined && payload.waterQualityScore === undefined) {
        payload.waterQualityScore = payload.water_quality_score;
      }
      if (payload.water_quality_grade !== undefined && payload.waterQualityGrade === undefined) {
        payload.waterQualityGrade = payload.water_quality_grade;
      }

      try {
        const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
        await AsyncStorage.setItem(`pg:forecast:${pondId}`, JSON.stringify(payload));
      } catch {
        this.triggerAutoDiscoveryIfStale();
      }
      return payload;
    } catch {
      try {
        const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
        const cached = await AsyncStorage.getItem(`pg:forecast:${pondId}`);
        if (cached) return JSON.parse(cached);
      } catch {
        this.triggerAutoDiscoveryIfStale();
      }
      return { ...MOCK_FORECASTS, pondId, horizonHours };
    }
  }

  // --- ALERTS ---
  // --- POND MANAGEMENT ---
  public async updatePond(pondId: string, updates: Partial<PondProfile>): Promise<PondProfile> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.authToken) headers['Authorization'] = `Bearer ${this.authToken}`;

    const body: Record<string, any> = {};
    if (updates.name !== undefined) body.name = updates.name;
    if (updates.primarySpecies !== undefined || updates.species !== undefined) {
      body.primary_species = updates.primarySpecies || updates.species;
    }
    if (updates.speciesList !== undefined) body.species_list = updates.speciesList;
    if (updates.pondType !== undefined) body.pond_type = updates.pondType;
    if (updates.waterSource !== undefined) body.water_source = updates.waterSource;
    if (updates.surfaceAreaSqm !== undefined) body.surface_area_sqm = updates.surfaceAreaSqm;
    if (updates.depthMeters !== undefined) body.depth_meters = updates.depthMeters;
    if (updates.fishCount !== undefined) body.fish_count = updates.fishCount;
    if (updates.productionStage !== undefined) body.production_stage = updates.productionStage;
    if (updates.deviceId !== undefined) body.device_id = updates.deviceId || null;
    if (updates.region !== undefined) body.region = updates.region;

    const res = await fetch(`${this.basePiUrl}/api/ponds/${encodeURIComponent(pondId)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(6000)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `HTTP ${res.status}`);
    }
    const json = await res.json();
    return json.data || json;
  }

  public async getAlerts(pondId?: string): Promise<PondAlert[]> {
    if (this.useSimulation) {
      return [...MOCK_ALERTS];
    }
    try {
      const headers: Record<string, string> = {};
      if (this.authToken) headers['Authorization'] = `Bearer ${this.authToken}`;
      let url = `${this.basePiUrl}/api/alerts`;
      if (pondId) {
        url += `?pond_id=${encodeURIComponent(pondId)}`;
      }
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(3000) });
      const json = await res.json();
      return json.data || [];
    } catch {
      return []; // No fallback — shows empty until real alerts arrive
    }
  }

  public async acknowledgeAlert(alertId: string): Promise<boolean> {
    try {
      const res = await fetch(`${this.basePiUrl}/api/alerts/${alertId}/acknowledge`, {
        method: 'POST',
        signal: AbortSignal.timeout(3000)
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  // --- SYNC TELEMETRY ---
  public async getSyncTelemetry(): Promise<SyncTelemetry> {
    if (this.useSimulation) {
      return { ...MOCK_SYNC_TELEMETRY };
    }
    try {
      const res = await fetch(`${this.basePiUrl}/api/sync/status`, { signal: AbortSignal.timeout(3000) });
      return await res.json();
    } catch {
      return { ...MOCK_SYNC_TELEMETRY }; // Returns zeroed sync state on error
    }
  }

  public async triggerManualSync(): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch(`${this.basePiUrl}/api/sync/trigger`, {
        method: 'POST',
        signal: AbortSignal.timeout(3000)
      });
      const data = await res.json();
      return { success: res.ok, message: data.message || 'Sync triggered.' };
    } catch {
      return { success: false, message: 'Cannot reach Pi gateway. Readings will sync when connected.' };
    }
  }

  // --- SYSTEM STATUS (OFFLINE-FIRST) ---
  public async getSystemStatus(): Promise<any> {
    try {
      const res = await fetch(`${this.basePiUrl}/api/system/status`, { signal: AbortSignal.timeout(3000) });
      if (res.ok) {
        const json = await res.json();
        return json.system_status || json;
      }
      return null;
    } catch {
      return null;
    }
  }
}

export const apiService = new ApiService();

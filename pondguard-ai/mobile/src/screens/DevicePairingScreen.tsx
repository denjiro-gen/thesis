import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Alert, ScrollView, ActivityIndicator } from 'react-native';
import { Waves, CheckCircle2, ArrowRight, Fish, Sparkles, Droplets, Wifi, AlertCircle } from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { apiService } from '../services/apiService';
import { PondProfile, SpeciesType } from '../types';

interface Props {
  deviceId: string;
  claimToken: string;
  existingPonds: PondProfile[];
  onPairingComplete: (deviceId: string, pondId?: string, createdPond?: PondProfile) => void;
  onLaunchPondWizard: (deviceId: string) => void;
  onCancel: () => void;
}

const AVAILABLE_SPECIES: { name: SpeciesType; label: string; tip: string; isPoly?: boolean }[] = [
  { name: 'Tilapia',            label: 'Tilapia (Nile)',              tip: 'Most common — very hardy, tolerates wide pH & oxygen range' },
  { name: 'Milkfish',           label: 'Milkfish (Bangus)',           tip: 'Active swimmer; watch ammonia levels closely' },
  { name: 'Catfish',            label: 'Catfish (Hito)',              tip: 'Can breathe air; survives lower oxygen better than most' },
  { name: 'Freshwater Shrimp',  label: 'Freshwater Shrimp (Sugpo)',   tip: 'Needs clean bottom water; very sensitive to ammonia' },
  { name: 'Carp',               label: 'Carp (Karpa/Grass Carp)',     tip: 'Grows fast in cooler water; monitors algae naturally' },
  { name: 'Crayfish',           label: 'Crayfish (Redclaw)',          tip: 'Bottom-dweller; needs stable water with moderate oxygen' },
  { name: 'Polyculture',        label: 'Mixed (Tilapia + Crayfish)',  tip: 'Both species share the water column efficiently', isPoly: true },
];

export const DevicePairingScreen: React.FC<Props> = ({
  deviceId,
  claimToken,
  existingPonds,
  onPairingComplete,
  onLaunchPondWizard,
  onCancel
}) => {
  const [selectedSpecies, setSelectedSpecies] = useState<SpeciesType>('Tilapia');
  const [pairingMode, setPairingMode] = useState<'NEW_POND' | 'EXISTING_POND'>(
    existingPonds.length > 0 ? 'EXISTING_POND' : 'NEW_POND'
  );
  const [selectedPondId, setSelectedPondId] = useState<string>(existingPonds[0]?.pondId || '');
  const [newPondName, setNewPondName] = useState(`My Pond ${deviceId.slice(-4)}`);
  const [deviceName, setDeviceName]   = useState(`Water Sensor ${deviceId.slice(-4)}`);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'species' | 'pond' | 'connecting'>('species');

  const handleClaimAndBind = async () => {
    setLoading(true);
    setStep('connecting');
    try {
      let targetPondId = selectedPondId;
      let targetPondObj: PondProfile | undefined;

      // 1. Create pond if needed
      if (pairingMode === 'NEW_POND') {
        const created = await apiService.createPond({
          name: newPondName.trim() || `${selectedSpecies} Pond`,
          species: selectedSpecies,
          primarySpecies: selectedSpecies,
          speciesList: selectedSpecies === 'Polyculture' ? ['Tilapia', 'Crayfish'] : [selectedSpecies],
          isPolyculture: selectedSpecies === 'Polyculture',
          pondType: 'earthen',
          waterSource: 'groundwater',
          surfaceAreaSqm: 1000,
          depthMeters: 1.5,
          fishCount: 5000,
          productionStage: 'growout',
          deviceId
        });
        targetPondId = created.pondId;
        targetPondObj = created;
      } else {
        targetPondObj = existingPonds.find(p => p.pondId === selectedPondId);
      }

      // 2. Claim device and link to pond
      const claimRes = await apiService.claimDevice(deviceId, claimToken, targetPondId, deviceName);

      // 3. Update species profile on device
      await apiService.updateDeviceSpecies(deviceId, selectedSpecies);

      if (claimRes.success || targetPondId) {
        Alert.alert(
          'Sensor Connected',
          `Your water sensor is now linked to "${targetPondObj?.name || 'your pond'}". Aqua AI will start watching water quality right away.`,
          [
            {
              text: 'See Live Water Data',
              onPress: () => onPairingComplete(deviceId, targetPondId, targetPondObj)
            }
          ]
        );
      } else {
        Alert.alert(
          'Connection Notice',
          claimRes.message || 'Could not reach the sensor. Make sure it is powered on and on the same network.',
          [{ text: 'OK', onPress: () => setStep('pond') }]
        );
      }
    } catch (err: any) {
      Alert.alert('Could Not Connect', err.message || 'Please check that your sensor is powered on.', [
        { text: 'Try Again', onPress: () => setStep('pond') }
      ]);
    } finally {
      setLoading(false);
    }
  };

  // ── STEP 1: Pick fish species ───────────────────────────────────────────
  const renderSpeciesStep = () => (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.stepIndicator}>
        <View style={[styles.stepDot, styles.stepDotActive]} /><View style={styles.stepDot} />
      </View>
      <Text style={styles.title}>What are you raising?</Text>
      <Text style={styles.subtitle}>
        Aqua AI adjusts water quality alerts and advice based on what species live in your pond.
      </Text>

      <View style={styles.speciesGrid}>
        {AVAILABLE_SPECIES.map(spec => {
          const isSelected = selectedSpecies === spec.name;
          return (
            <TouchableOpacity
              key={spec.name}
              style={[styles.speciesCard, isSelected && styles.speciesCardSelected]}
              onPress={() => setSelectedSpecies(spec.name)}
              activeOpacity={0.8}
            >
              <View style={styles.speciesRow}>
                <View style={[styles.speciesIconBadge, isSelected && styles.speciesIconBadgeSelected]}>
                  {spec.isPoly ? (
                    <Waves size={18} color={isSelected ? '#FFFFFF' : Colors.teal} />
                  ) : (
                    <Fish size={18} color={isSelected ? '#FFFFFF' : Colors.primary} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.speciesName, isSelected && styles.speciesNameSelected]}>
                    {spec.label}
                  </Text>
                  <Text style={styles.speciesTip}>{spec.tip}</Text>
                </View>
                {isSelected && <CheckCircle2 size={18} color={Colors.primary} />}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity
        style={styles.nextBtn}
        onPress={() => setStep('pond')}
        activeOpacity={0.85}
      >
        <Text style={styles.nextBtnText}>Next: Choose Pond</Text>
        <ArrowRight size={16} color="#FFFFFF" />
      </TouchableOpacity>

      <TouchableOpacity style={styles.cancelBtn} onPress={onCancel}>
        <Text style={styles.cancelText}>Cancel</Text>
      </TouchableOpacity>
    </ScrollView>
  );

  // ── STEP 2: Pick / create pond ──────────────────────────────────────────
  const renderPondStep = () => (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.stepIndicator}>
        <View style={[styles.stepDot, styles.stepDotDone]} />
        <View style={[styles.stepDot, styles.stepDotActive]} />
      </View>

      {/* Sensor identity pill */}
      <View style={styles.sensorPill}>
        <Wifi size={14} color="#38BDF8" />
        <Text style={styles.sensorPillId}>{deviceId}</Text>
        <View style={styles.sensorOnlineDot} />
        <Text style={styles.sensorOnlineText}>Ready</Text>
      </View>

      <Text style={styles.title}>Which pond should this sensor watch?</Text>
      <Text style={styles.subtitle}>
        The sensor will send live oxygen, pH, and ammonia readings for this pond every 10 seconds.
      </Text>

      {/* Tab toggle */}
      <View style={styles.tabRow}>
        {existingPonds.length > 0 && (
          <TouchableOpacity
            style={[styles.tabBtn, pairingMode === 'EXISTING_POND' && styles.tabBtnActive]}
            onPress={() => setPairingMode('EXISTING_POND')}
          >
            <Text style={[styles.tabBtnText, pairingMode === 'EXISTING_POND' && styles.tabBtnTextActive]}>
              My Existing Ponds
            </Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[styles.tabBtn, pairingMode === 'NEW_POND' && styles.tabBtnActive]}
          onPress={() => setPairingMode('NEW_POND')}
        >
          <Text style={[styles.tabBtnText, pairingMode === 'NEW_POND' && styles.tabBtnTextActive]}>
            Create New Pond
          </Text>
        </TouchableOpacity>
      </View>

      {pairingMode === 'NEW_POND' ? (
        <View style={styles.formCard}>
          <Text style={styles.fieldLabel}>Pond Name</Text>
          <TextInput
            style={styles.input}
            value={newPondName}
            onChangeText={setNewPondName}
            placeholder="e.g. North Tilapia Pond #1"
            placeholderTextColor={Colors.textMuted}
          />
          <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Sensor Label (optional)</Text>
          <TextInput
            style={styles.input}
            value={deviceName}
            onChangeText={setDeviceName}
            placeholder="e.g. Sensor 1"
            placeholderTextColor={Colors.textMuted}
          />
        </View>
      ) : (
        <View style={styles.formCard}>
          {existingPonds.map(p => (
            <TouchableOpacity
              key={p.pondId}
              style={[styles.pondOption, selectedPondId === p.pondId && styles.pondOptionSelected]}
              onPress={() => { setSelectedPondId(p.pondId); if (p.species) setSelectedSpecies(p.species); }}
              activeOpacity={0.8}
            >
              <View style={[styles.radioDot, selectedPondId === p.pondId && styles.radioDotSelected]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.pondOptionName}>{p.name}</Text>
                <Text style={styles.pondOptionSub}>
                  {p.species} · {p.fishCount?.toLocaleString() || '5,000'} fish
                </Text>
              </View>
              {selectedPondId === p.pondId && <CheckCircle2 size={16} color={Colors.primary} />}
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* What happens next info box */}
      <View style={styles.infoBox}>
        <Droplets size={16} color={Colors.teal} />
        <Text style={styles.infoBoxText}>
          After connecting, Aqua AI will begin monitoring water oxygen, pH, and ammonia and alert you if anything needs attention.
        </Text>
      </View>

      <TouchableOpacity
        style={[styles.claimBtn, loading && { opacity: 0.7 }]}
        onPress={handleClaimAndBind}
        disabled={loading}
        activeOpacity={0.85}
      >
        <Sparkles size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
        <Text style={styles.claimBtnText}>
          {loading ? 'Connecting Sensor…' : 'Connect Sensor & Start Monitoring'}
        </Text>
        {!loading && <ArrowRight size={16} color="#FFFFFF" style={{ marginLeft: 6 }} />}
      </TouchableOpacity>

      <TouchableOpacity style={styles.backBtn} onPress={() => setStep('species')}>
        <Text style={styles.backBtnText}>← Back</Text>
      </TouchableOpacity>
    </ScrollView>
  );

  // ── STEP 3: Connecting animation ────────────────────────────────────────
  const renderConnecting = () => (
    <View style={styles.connectingScreen}>
      <ActivityIndicator size="large" color={Colors.primary} />
      <Text style={styles.connectingTitle}>Connecting Sensor…</Text>
      <Text style={styles.connectingDesc}>
        Aqua AI is activating your water sensor and setting up real-time monitoring for your pond. This takes just a moment.
      </Text>
    </View>
  );

  if (step === 'connecting') return renderConnecting();
  if (step === 'pond') return renderPondStep();
  return renderSpeciesStep();
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: Colors.background,
    paddingBottom: 40
  },

  stepIndicator: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    marginBottom: 20
  },
  stepDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.border
  },
  stepDotActive: {
    backgroundColor: Colors.primary,
    width: 24
  },
  stepDotDone: {
    backgroundColor: Colors.good
  },

  title: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 8,
    textAlign: 'center'
  },
  subtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: 20,
    lineHeight: 19,
    textAlign: 'center'
  },

  // ── Sensor pill ───────────────────────────────────────────────
  sensorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0F172A',
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 18
  },
  sensorPillId: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'monospace'
  },
  sensorOnlineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#10B981',
    marginLeft: 2
  },
  sensorOnlineText: {
    color: '#10B981',
    fontSize: 11,
    fontWeight: '700'
  },

  // ── Species cards ─────────────────────────────────────────────
  speciesGrid: {
    gap: 8,
    marginBottom: 20
  },
  speciesCard: {
    backgroundColor: Colors.card,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: 14
  },
  speciesCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: '#EFF6FF'
  },
  speciesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  speciesIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center'
  },
  speciesIconBadgeSelected: {
    backgroundColor: Colors.primary
  },
  speciesName: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 2
  },
  speciesNameSelected: {
    color: Colors.primary
  },
  speciesTip: {
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 15
  },

  // ── Pond form ────────────────────────────────────────────────
  tabRow: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: 8,
    padding: 3,
    marginBottom: 12
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 6
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary
  },
  tabBtnTextActive: {
    color: Colors.primary,
    fontWeight: '800'
  },
  formCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 14
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 6
  },
  input: {
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    padding: 11,
    fontSize: 14,
    color: Colors.textPrimary
  },
  pondOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 8,
    backgroundColor: Colors.surfaceSubtle
  },
  pondOptionSelected: {
    borderColor: Colors.primary,
    backgroundColor: '#EFF6FF'
  },
  radioDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: Colors.borderActive,
    marginRight: 10
  },
  radioDotSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary
  },
  pondOptionName: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary
  },
  pondOptionSub: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1
  },

  // ── Info box ──────────────────────────────────────────────────
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#F0FDFA',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#CCFBF1',
    marginBottom: 16
  },
  infoBoxText: {
    flex: 1,
    fontSize: 12,
    color: '#0F766E',
    lineHeight: 17,
    fontWeight: '600'
  },

  // ── Buttons ───────────────────────────────────────────────────
  nextBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8
  },
  nextBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800'
  },
  claimBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8
  },
  claimBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800'
  },
  backBtn: {
    alignItems: 'center',
    paddingVertical: 10
  },
  backBtnText: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: '700'
  },
  cancelBtn: {
    alignItems: 'center',
    paddingVertical: 12
  },
  cancelText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: '600'
  },

  // ── Connecting screen ─────────────────────────────────────────
  connectingScreen: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 36
  },
  connectingTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginTop: 20,
    marginBottom: 12,
    textAlign: 'center'
  },
  connectingDesc: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21
  }
});

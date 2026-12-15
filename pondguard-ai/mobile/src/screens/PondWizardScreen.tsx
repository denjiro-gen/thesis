import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image
} from 'react-native';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Plus,
  Info,
  Lightbulb,
  Sparkles,
  MapPin,
  FileText,
  Layers,
  Cpu,
  Fish
} from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { PondProfile } from '../types';
import { apiService } from '../services/apiService';
import { AquaSpeechBubble } from '../components/AquaAvatar';

interface Props {
  userId?: string;
  deviceId?: string;
  onFinish: (newPond: PondProfile) => void;
  onCancel: () => void;
}

interface SpeciesOption {
  id: string;
  name: string;
  category: string;
  description: string;
}

const DEFAULT_SPECIES: SpeciesOption[] = [
  { id: 'Tilapia', name: 'Tilapia', category: 'Freshwater Fish', description: 'Optimal DO > 5.0 mg/L • pH 6.5 - 8.5' },
  { id: 'Crayfish', name: 'Crayfish', category: 'Freshwater Crustacean', description: 'Optimal DO > 4.0 mg/L • pH 7.0 - 8.5' },
  { id: 'Catfish', name: 'Catfish', category: 'Freshwater Fish', description: 'Optimal DO > 3.0 mg/L • pH 6.5 - 8.0' },
  { id: 'Carp', name: 'Carp', category: 'Freshwater Fish', description: 'Optimal DO > 4.0 mg/L • pH 7.0 - 8.5' }
];

export const PondWizardScreen: React.FC<Props> = ({ userId, deviceId, onFinish, onCancel }) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(false);

  // Form State
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [selectedSpecies, setSelectedSpecies] = useState('Tilapia');
  const [availableDevices, setAvailableDevices] = useState<any[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState(deviceId || '');

  useEffect(() => {
    apiService.getDevices().then(devs => {
      if (devs && devs.length > 0) setAvailableDevices(devs);
    }).catch(() => {});
  }, []);

  const handleNextStep1 = () => {
    if (!name.trim()) {
      Alert.alert('Required Field', 'Please enter a name for your pond.');
      return;
    }
    setStep(2);
  };

  const handleNextStep2 = () => {
    setStep(3);
  };

  const handleCreatePond = async () => {
    setLoading(true);
    try {
      const created = await apiService.createPond({
        userId,
        name: name.trim(),
        species: selectedSpecies,
        primarySpecies: selectedSpecies,
        speciesList: [selectedSpecies],
        isPolyculture: false,
        pondType: 'earthen',
        waterSource: 'groundwater',
        surfaceAreaSqm: 1000,
        depthMeters: 1.5,
        fishCount: 5000,
        productionStage: 'growout',
        deviceId: selectedDeviceId || undefined,
        region: location.trim() || undefined
      });

      // If a device was chosen, bind it to this pond
      if (selectedDeviceId && created.pondId) {
        await apiService.registerDeviceToPond(selectedDeviceId, created.pondId).catch(() => {});
        await apiService.updateDeviceSpecies(selectedDeviceId, selectedSpecies).catch(() => {});
      }

      onFinish(created);
    } catch (e: any) {
      Alert.alert('Save Notice', e.message || 'Unable to register pond with server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* ── Top Header ────────────────────────────────────────── */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={step === 1 ? onCancel : () => setStep((step - 1) as any)}>
          <ArrowLeft size={20} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Add New Pond</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* ── 3-Step Stepper (Design Sheet Screens 6 & 7) ────────── */}
      <View style={styles.stepperContainer}>
        {/* Step 1 */}
        <View style={styles.stepItem}>
          <View style={[styles.stepCircle, step >= 1 && styles.stepCircleActive]}>
            <Text style={[styles.stepCircleText, step >= 1 && styles.stepCircleTextActive]}>1</Text>
          </View>
          <Text style={[styles.stepLabel, step === 1 && styles.stepLabelActive]}>Pond Info</Text>
        </View>

        <View style={[styles.stepLine, step >= 2 && styles.stepLineActive]} />

        {/* Step 2 */}
        <View style={styles.stepItem}>
          <View style={[styles.stepCircle, step >= 2 && styles.stepCircleActive]}>
            <Text style={[styles.stepCircleText, step >= 2 && styles.stepCircleTextActive]}>2</Text>
          </View>
          <Text style={[styles.stepLabel, step === 2 && styles.stepLabelActive]}>Species</Text>
        </View>

        <View style={[styles.stepLine, step >= 3 && styles.stepLineActive]} />

        {/* Step 3 */}
        <View style={styles.stepItem}>
          <View style={[styles.stepCircle, step >= 3 && styles.stepCircleActive]}>
            <Text style={[styles.stepCircleText, step >= 3 && styles.stepCircleTextActive]}>3</Text>
          </View>
          <Text style={[styles.stepLabel, step === 3 && styles.stepLabelActive]}>Review</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* ── STEP 1: POND INFO ──────────────────────────────────── */}
        {step === 1 && (
          <View style={styles.stepCanvas}>
            <Text style={styles.sectionTitle}>Pond Information</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Pond Name *</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Blue Haven Pond"
                placeholderTextColor={Colors.textMuted}
                value={name}
                onChangeText={setName}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Description (optional)</Text>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                placeholder="Main pond near the backyard"
                placeholderTextColor={Colors.textMuted}
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={3}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Location (optional)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Barangay Magsaysay, Montalban"
                placeholderTextColor={Colors.textMuted}
                value={location}
                onChangeText={setLocation}
              />
            </View>

            {/* Aqua Speech Card */}
            <AquaSpeechBubble
              type="guidance"
              message="Great! Now, let's choose the species in your pond."
              style={{ marginTop: 12, marginBottom: 20 }}
            />

            <TouchableOpacity style={styles.primaryBtn} onPress={handleNextStep1} activeOpacity={0.85}>
              <Text style={styles.primaryBtnText}>Next</Text>
              <ArrowRight size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        )}

        {/* ── STEP 2: SPECIES SELECTION ──────────────────────────── */}
        {step === 2 && (
          <View style={styles.stepCanvas}>
            <Text style={styles.sectionTitle}>Select Species</Text>
            <Text style={styles.sectionSubtitle}>
              Choose the main species in your pond to adapt AI thresholds.
            </Text>

            {/* Species Selection Cards */}
            {DEFAULT_SPECIES.map((sp) => {
              const isSelected = selectedSpecies === sp.id;
              return (
                <TouchableOpacity
                  key={sp.id}
                  style={[styles.speciesCard, isSelected && styles.speciesCardSelected]}
                  onPress={() => setSelectedSpecies(sp.id)}
                  activeOpacity={0.85}
                >
                  <View style={[styles.speciesIconCircle, isSelected && styles.speciesIconCircleSelected]}>
                    <Fish size={20} color={isSelected ? '#FFFFFF' : Colors.primary} />
                  </View>
                  <View style={styles.speciesTextCol}>
                    <Text style={styles.speciesName}>{sp.name}</Text>
                    <Text style={styles.speciesCategory}>{sp.category}</Text>
                    <Text style={styles.speciesDesc}>{sp.description}</Text>
                  </View>
                  <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}>
                    {isSelected && <Check size={14} color="#FFFFFF" strokeWidth={3} />}
                  </View>
                </TouchableOpacity>
              );
            })}

            {/* Aqua Tip Card */}
            <AquaSpeechBubble
              type="tip"
              message="Tip: You can change species thresholds later in pond settings."
              style={{ marginTop: 12, marginBottom: 20 }}
            />

            <View style={styles.dualBtnRow}>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => setStep(1)}
                activeOpacity={0.8}
              >
                <Text style={styles.secondaryBtnText}>Back</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1 }]}
                onPress={handleNextStep2}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryBtnText}>Next</Text>
                <ArrowRight size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ── STEP 3: REVIEW & CONFIRM ───────────────────────────── */}
        {step === 3 && (
          <View style={styles.stepCanvas}>
            <Text style={styles.sectionTitle}>Review Pond Setup</Text>
            <Text style={styles.sectionSubtitle}>
              Confirm your aquaculture profile before launching AI monitoring.
            </Text>

            <View style={styles.reviewCard}>
              <View style={styles.reviewRow}>
                <Text style={styles.reviewLabel}>Pond Name</Text>
                <Text style={styles.reviewValue}>{name}</Text>
              </View>
              <View style={styles.reviewDivider} />
              <View style={styles.reviewRow}>
                <Text style={styles.reviewLabel}>Primary Species</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Fish size={15} color={Colors.primary} style={{ marginRight: 6 }} />
                  <Text style={styles.reviewValue}>{selectedSpecies}</Text>
                </View>
              </View>
              <View style={styles.reviewDivider} />
              <View style={styles.reviewRow}>
                <Text style={styles.reviewLabel}>Location</Text>
                <Text style={styles.reviewValue}>{location || 'Mountain Region'}</Text>
              </View>
              <View style={styles.reviewDivider} />
              <View style={styles.reviewRow}>
                <Text style={styles.reviewLabel}>Linked Node</Text>
                <Text style={styles.reviewValue}>
                  {selectedDeviceId ? `ESP32 (${selectedDeviceId})` : 'To be assigned'}
                </Text>
              </View>
            </View>

            {/* Aqua Celebration Speech Bubble */}
            <AquaSpeechBubble
              type="success"
              message={`Awesome! "${name}" will be protected by Aqua AI using species-specific water quality envelopes.`}
              style={{ marginVertical: 18 }}
            />

            <View style={styles.dualBtnRow}>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => setStep(2)}
                activeOpacity={0.8}
              >
                <Text style={styles.secondaryBtnText}>Back</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1 }]}
                onPress={handleCreatePond}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <CheckCircle2 size={18} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>Confirm & Create</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary
  },

  /* Stepper */
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border
  },
  stepItem: {
    alignItems: 'center',
    gap: 4
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center'
  },
  stepCircleActive: {
    backgroundColor: Colors.primary
  },
  stepCircleText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textMuted
  },
  stepCircleTextActive: {
    color: '#FFFFFF'
  },
  stepLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textMuted
  },
  stepLabelActive: {
    color: Colors.primary
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 8,
    marginBottom: 16
  },
  stepLineActive: {
    backgroundColor: Colors.primary
  },

  content: {
    padding: 20,
    paddingBottom: 120
  },
  stepCanvas: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 4
  },
  sectionSubtitle: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 16,
    marginBottom: 16
  },

  /* Form Elements */
  inputGroup: {
    marginBottom: 14
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 6
  },
  textInput: {
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 13,
    color: Colors.textPrimary
  },
  textArea: {
    height: 70,
    textAlignVertical: 'top'
  },

  /* Species Cards */
  speciesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginBottom: 10
  },
  speciesCardSelected: {
    backgroundColor: '#EBF5FF',
    borderColor: Colors.primary
  },
  speciesIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EBF5FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12
  },
  speciesIconCircleSelected: {
    backgroundColor: Colors.primary
  },
  speciesTextCol: {
    flex: 1
  },
  speciesName: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 2
  },
  speciesCategory: {
    fontSize: 11,
    color: Colors.primary,
    fontWeight: '700',
    marginBottom: 2
  },
  speciesDesc: {
    fontSize: 10,
    color: Colors.textMuted
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10
  },
  radioCircleSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary
  },

  /* Review Card */
  reviewCard: {
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginVertical: 10
  },
  reviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8
  },
  reviewLabel: {
    fontSize: 12,
    color: Colors.textMuted,
    fontWeight: '600'
  },
  reviewValue: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textPrimary
  },
  reviewDivider: {
    height: 1,
    backgroundColor: Colors.border
  },

  /* Buttons */
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderRadius: 14,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14
  },
  dualBtnRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center'
  },
  secondaryBtn: {
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center'
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary
  }
});

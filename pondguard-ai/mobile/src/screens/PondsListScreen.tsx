import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  Modal,
  Alert
} from 'react-native';
import {
  Plus,
  Search,
  ChevronRight,
  Cpu,
  Fish,
  RefreshCw,
  Edit2,
  Trash2,
  Activity,
  TrendingUp,
  Droplet,
  Wind,
  ShieldAlert,
  Layers,
  MapPin,
  Check,
  X
} from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { Fonts } from '../theme/typography';
import { PondProfile, DeviceInfo, WaterReading } from '../types';
import { apiService } from '../services/apiService';

interface Props {
  ponds: PondProfile[];
  userId?: string;
  onSelectPond: (pond: PondProfile) => void;
  onNavigateForecast?: (pond: PondProfile) => void;
  onNavigateHistory?: (pond: PondProfile) => void;
  onAddPond: () => void;
  onRefresh?: () => Promise<any> | void;
  refreshing?: boolean;
}

const SPECIES_OPTIONS = [
  'Tilapia',
  'Milkfish',
  'Catfish',
  'Crayfish',
  'Carp',
  'Freshwater Shrimp',
  'Polyculture'
];

export const PondsListScreen: React.FC<Props> = ({
  ponds,
  userId,
  onSelectPond,
  onNavigateForecast,
  onNavigateHistory,
  onAddPond,
  onRefresh,
  refreshing = false
}) => {
  const [localPonds, setLocalPonds] = useState<PondProfile[]>(ponds);
  useEffect(() => {
    setLocalPonds(ponds);
  }, [ponds]);

  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pondReadings, setPondReadings] = useState<Record<string, WaterReading | null>>({});

  // Edit Modal State
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingPond, setEditingPond] = useState<PondProfile | null>(null);
  const [editName, setEditName] = useState('');
  const [editSpecies, setEditSpecies] = useState('Tilapia');
  const [editArea, setEditArea] = useState('1000');
  const [editDepth, setEditDepth] = useState('1.5');
  const [editFishCount, setEditFishCount] = useState('5000');
  const [availableDevices, setAvailableDevices] = useState<DeviceInfo[]>([]);
  const [editDeviceId, setEditDeviceId] = useState<string>('');
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    loadPondMetrics();
    loadDevices();
  }, [ponds]);

  const loadDevices = async () => {
    try {
      const devs = await apiService.getDevices();
      setAvailableDevices(devs || []);
    } catch {}
  };

  const loadPondMetrics = async () => {
    const readingMap: Record<string, WaterReading | null> = {};
    for (const p of ponds) {
      if (p.pondId) {
        try {
          const reads = await apiService.getReadings(p.pondId, 1);
          readingMap[p.pondId] = reads && reads.length > 0 ? reads[0] : null;
        } catch {
          readingMap[p.pondId] = null;
        }
      }
    }
    setPondReadings(readingMap);
  };

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      if (onRefresh) await onRefresh();
      await loadPondMetrics();
      await loadDevices();
    } finally {
      setIsRefreshing(false);
    }
  };

  const openEditModal = (pond: PondProfile) => {
    setEditingPond(pond);
    setEditName(pond.name);
    setEditSpecies(pond.primarySpecies || pond.species || 'Tilapia');
    setEditArea(String(pond.surfaceAreaSqm || 1000));
    setEditDepth(String(pond.depthMeters || 1.5));
    setEditFishCount(String(pond.fishCount || 5000));
    setEditDeviceId(pond.deviceId || '');
    setEditModalVisible(true);
  };

  const handleSaveEdit = async () => {
    if (!editingPond) return;
    if (!editName.trim()) {
      Alert.alert('Required', 'Pond name cannot be empty.');
      return;
    }

    setSavingEdit(true);
    try {
      await apiService.updatePond(editingPond.pondId, {
        name: editName.trim(),
        primarySpecies: editSpecies,
        species: editSpecies,
        surfaceAreaSqm: parseFloat(editArea) || 1000,
        depthMeters: parseFloat(editDepth) || 1.5,
        fishCount: parseInt(editFishCount, 10) || 5000,
        deviceId: editDeviceId.trim() || undefined
      });

      setEditModalVisible(false);
      Alert.alert('Success', `Pond "${editName}" updated successfully.`);
      if (onRefresh) await onRefresh();
    } catch (err: any) {
      Alert.alert('Update Failed', err.message || 'Unable to update pond settings.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeletePond = (pond: PondProfile) => {
    Alert.alert(
      'Delete Pond',
      `Are you sure you want to delete "${pond.name}"? Historical readings associated with this pond will be archived and any connected device will be unlinked.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            // Optimistically remove from screen immediately
            setLocalPonds((prev) => prev.filter((p) => p.pondId !== pond.pondId));
            try {
              await apiService.deletePond(pond.pondId, userId);
              Alert.alert('Deleted', `Pond "${pond.name}" has been removed.`);
              if (onRefresh) await onRefresh();
            } catch (err: any) {
              setLocalPonds(ponds); // Rollback if error
              Alert.alert('Delete Failed', err.message || 'Could not delete pond.');
            }
          }
        }
      ]
    );
  };

  const filteredPonds = localPonds.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (p.primarySpecies || p.species || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <View style={styles.container}>
      {/* ── Top Header ────────────────────────────────────────── */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Fish Ponds</Text>
          <Text style={styles.headerSubtitle}>
            {ponds.length} {ponds.length === 1 ? 'registered pond' : 'registered ponds'}
          </Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={onAddPond} activeOpacity={0.85}>
          <Plus size={18} color="#FFFFFF" strokeWidth={2.5} />
          <Text style={styles.addBtnText}>Add Pond</Text>
        </TouchableOpacity>
      </View>

      {/* ── Search Bar ────────────────────────────────────────── */}
      <View style={styles.searchRow}>
        <View style={styles.searchWrap}>
          <Search size={18} color={Colors.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name or species..."
            placeholderTextColor={Colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
        <TouchableOpacity style={styles.refreshIconBtn} onPress={handleManualRefresh} activeOpacity={0.7}>
          {isRefreshing ? (
            <ActivityIndicator size="small" color={Colors.primary} />
          ) : (
            <RefreshCw size={17} color={Colors.primary} />
          )}
        </TouchableOpacity>
      </View>

      {/* ── Ponds List ────────────────────────────────────────── */}
      <ScrollView
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing || isRefreshing}
            onRefresh={handleManualRefresh}
            colors={[Colors.primary]}
          />
        }
      >
        {filteredPonds.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Fish size={32} color={Colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>No Ponds Found</Text>
            <Text style={styles.emptySubtitle}>
              {searchQuery ? 'No ponds match your search query.' : 'Register your first fish pond to begin real-time water monitoring.'}
            </Text>
            <TouchableOpacity style={styles.emptyActionBtn} onPress={onAddPond} activeOpacity={0.85}>
              <Plus size={16} color="#FFFFFF" strokeWidth={2.5} style={{ marginRight: 6 }} />
              <Text style={styles.emptyActionBtnText}>Create New Pond</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredPonds.map((pond) => {
            const speciesName = pond.primarySpecies || pond.species || 'Tilapia';
            const reading = pondReadings[pond.pondId];
            const hasReading = Boolean(reading);

            return (
              <View key={pond.pondId} style={styles.pondCard}>
                {/* Pond Card Top Row */}
                <View style={styles.cardHeader}>
                  <View style={styles.titleArea}>
                    <Text style={styles.pondName} numberOfLines={1}>{pond.name}</Text>
                    <View style={styles.speciesBadge}>
                      <Fish size={12} color={Colors.primaryDark} style={{ marginRight: 4 }} />
                      <Text style={styles.speciesBadgeText}>{speciesName}</Text>
                    </View>
                  </View>

                  <View style={styles.headerActions}>
                    <TouchableOpacity
                      style={styles.iconActionBtn}
                      onPress={() => openEditModal(pond)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Edit2 size={16} color={Colors.textMuted} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.iconActionBtn, { marginLeft: 8 }]}
                      onPress={() => handleDeletePond(pond)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Trash2 size={16} color={Colors.critical} />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Device Link Status */}
                <View style={styles.deviceStatusRow}>
                  <View style={styles.devicePill}>
                    <Cpu size={13} color={pond.deviceId ? Colors.primary : Colors.textMuted} style={{ marginRight: 5 }} />
                    <Text style={[styles.devicePillText, { color: pond.deviceId ? Colors.textPrimary : Colors.textMuted }]}>
                      {pond.deviceId ? `Node: ${pond.deviceId}` : 'No sensor paired'}
                    </Text>
                  </View>
                  <View style={styles.metaPill}>
                    <Layers size={12} color={Colors.textMuted} style={{ marginRight: 4 }} />
                    <Text style={styles.metaPillText}>
                      {pond.surfaceAreaSqm || 1000} m² • {pond.depthMeters || 1.5}m deep
                    </Text>
                  </View>
                </View>

                {/* Live Water Parameter Chips (or Honest Waiting State) */}
                <View style={styles.telemetrySection}>
                  {hasReading && reading ? (
                    <View style={styles.metricsRow}>
                      <View style={styles.metricItem}>
                        <Text style={styles.metricLabel}>pH</Text>
                        <Text style={styles.metricVal}>{reading.ph.toFixed(1)}</Text>
                      </View>
                      <View style={styles.metricDivider} />
                      <View style={styles.metricItem}>
                        <Text style={styles.metricLabel}>DO</Text>
                        <Text style={styles.metricVal}>{reading.doMgL.toFixed(1)} <Text style={styles.unitText}>mg/L</Text></Text>
                      </View>
                      <View style={styles.metricDivider} />
                      <View style={styles.metricItem}>
                        <Text style={styles.metricLabel}>Ammonia</Text>
                        <Text style={styles.metricVal}>{reading.ammoniaMgL.toFixed(2)} <Text style={styles.unitText}>mg/L</Text></Text>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.waitingMetricsWrap}>
                      <Activity size={14} color={Colors.textMuted} style={{ marginRight: 6 }} />
                      <Text style={styles.waitingMetricsText}>
                        {pond.deviceId ? 'Waiting for readings from sensor node...' : 'Assign an IoT node to stream water quality telemetry'}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Bottom Navigation Buttons */}
                <View style={styles.cardActionsRow}>
                  <TouchableOpacity
                    style={styles.primaryActionBtn}
                    onPress={() => onSelectPond(pond)}
                    activeOpacity={0.85}
                  >
                    <Activity size={15} color="#FFFFFF" style={{ marginRight: 5 }} />
                    <Text style={styles.primaryActionText}>Live Monitor</Text>
                  </TouchableOpacity>

                  {onNavigateForecast && (
                    <TouchableOpacity
                      style={styles.secondaryActionBtn}
                      onPress={() => onNavigateForecast(pond)}
                      activeOpacity={0.8}
                    >
                      <TrendingUp size={14} color={Colors.primary} style={{ marginRight: 4 }} />
                      <Text style={styles.secondaryActionText}>24h Forecast</Text>
                    </TouchableOpacity>
                  )}

                  {onNavigateHistory && (
                    <TouchableOpacity
                      style={styles.tertiaryActionBtn}
                      onPress={() => onNavigateHistory(pond)}
                      activeOpacity={0.8}
                    >
                      <ChevronRight size={18} color={Colors.textMuted} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* ── Edit Pond Modal ─────────────────────────────────────── */}
      <Modal
        visible={editModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Pond Settings</Text>
              <TouchableOpacity onPress={() => setEditModalVisible(false)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <X size={20} color={Colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 10 }}>
              <Text style={styles.inputLabel}>Pond Name</Text>
              <TextInput
                style={styles.modalInput}
                value={editName}
                onChangeText={setEditName}
                placeholder="e.g. Tilapia Grow-out Pond 1"
                placeholderTextColor={Colors.textMuted}
              />

              <Text style={styles.inputLabel}>Aquatic Species</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
                {SPECIES_OPTIONS.map((sp) => {
                  const isSel = editSpecies === sp;
                  return (
                    <TouchableOpacity
                      key={sp}
                      style={[styles.speciesChip, isSel && styles.speciesChipSelected]}
                      onPress={() => setEditSpecies(sp)}
                    >
                      <Text style={[styles.speciesChipText, isSel && styles.speciesChipTextSelected]}>
                        {sp}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <Text style={styles.inputLabel}>Assigned IoT Device (Node ID)</Text>
              <TextInput
                style={styles.modalInput}
                value={editDeviceId}
                onChangeText={setEditDeviceId}
                placeholder="e.g. PG-DEV-8F2A109B or leave blank"
                placeholderTextColor={Colors.textMuted}
                autoCapitalize="characters"
              />

              <View style={styles.dimensionRow}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.inputLabel}>Surface Area (m²)</Text>
                  <TextInput
                    style={styles.modalInput}
                    value={editArea}
                    onChangeText={setEditArea}
                    keyboardType="numeric"
                  />
                </View>
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={styles.inputLabel}>Depth (m)</Text>
                  <TextInput
                    style={styles.modalInput}
                    value={editDepth}
                    onChangeText={setEditDepth}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              <Text style={styles.inputLabel}>Estimated Fish Count</Text>
              <TextInput
                style={styles.modalInput}
                value={editFishCount}
                onChangeText={setEditFishCount}
                keyboardType="numeric"
              />
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setEditModalVisible(false)}
                disabled={savingEdit}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSaveEdit}
                disabled={savingEdit}
              >
                {savingEdit ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveBtnText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTitle: {
    fontFamily: Fonts.bold,
    fontSize: 22,
    color: Colors.textPrimary,
  },
  headerSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.textMuted,
    marginTop: 1,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  addBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
    marginLeft: 5,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
  },
  searchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: Colors.textPrimary,
    padding: 0,
  },
  refreshIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },
  pondCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  titleArea: {
    flex: 1,
    marginRight: 12,
  },
  pondName: {
    fontFamily: Fonts.bold,
    fontSize: 17,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  speciesBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  speciesBadgeText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.primaryDark,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconActionBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
  },
  deviceStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  devicePill: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  devicePillText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaPillText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textMuted,
  },
  telemetrySection: {
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  metricItem: {
    alignItems: 'center',
  },
  metricLabel: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: Colors.textMuted,
    textTransform: 'uppercase',
  },
  metricVal: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: Colors.textPrimary,
    marginTop: 2,
  },
  unitText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textMuted,
  },
  metricDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#E2E8F0',
  },
  waitingMetricsWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  waitingMetricsText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textMuted,
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
  },
  primaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    paddingVertical: 9,
    borderRadius: 10,
    marginRight: 8,
  },
  primaryActionText: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E0F2FE',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginRight: 8,
  },
  secondaryActionText: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.primary,
  },
  tertiaryActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 20,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E0F2FE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  emptyActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyActionBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxHeight: '85%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalTitle: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    color: Colors.textPrimary,
  },
  inputLabel: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: 6,
    marginTop: 10,
  },
  modalInput: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: Colors.textPrimary,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  speciesChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    marginRight: 8,
  },
  speciesChipSelected: {
    backgroundColor: Colors.primary,
  },
  speciesChipText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  speciesChipTextSelected: {
    color: '#FFFFFF',
  },
  dimensionRow: {
    flexDirection: 'row',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    marginTop: 10,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    marginRight: 10,
  },
  cancelBtnText: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: Colors.textMuted,
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  saveBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
  },
});

import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Wind, Fan, Power, Check } from 'lucide-react-native';
import { Fonts } from '../../theme/typography';
import { apiService } from '../../services/apiService';
import { PondProfile } from '../../types';

interface Props {
  pond?: PondProfile | null;
}

export const DeviceControlWidget: React.FC<Props> = ({ pond }) => {
  const [aeratorOn, setAeratorOn] = useState(true);
  const [fanOn, setFanOn] = useState(false);
  const [isTogglingAerator, setIsTogglingAerator] = useState(false);
  const [isTogglingFan, setIsTogglingFan] = useState(false);

  const toggleAerator = async () => {
    const newState = !aeratorOn;
    setAeratorOn(newState);
    if (pond?.deviceId) {
      try {
        setIsTogglingAerator(true);
        await apiService.controlDevice(pond.deviceId, { aerator: newState });
      } catch (e) {
        console.warn('Failed to send aerator command', e);
      } finally {
        setIsTogglingAerator(false);
      }
    }
  };

  const toggleFan = async () => {
    const newState = !fanOn;
    setFanOn(newState);
    if (pond?.deviceId) {
      try {
        setIsTogglingFan(true);
        await apiService.controlDevice(pond.deviceId, { exhaustFan: newState });
      } catch (e) {
        console.warn('Failed to send exhaust fan command', e);
      } finally {
        setIsTogglingFan(false);
      }
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Power size={15} color="#20B8D4" strokeWidth={2.4} />
          <Text style={styles.title}>Hardware & Aerator Controls</Text>
        </View>
        <Text style={styles.deviceStatusText}>
          {pond?.deviceId ? 'Device Linked' : 'Standby'}
        </Text>
      </View>

      <View style={styles.switchesRow}>
        {/* 1. Oxygen Pump / Aerator */}
        <TouchableOpacity
          style={[styles.switchCard, aeratorOn && styles.switchCardActive]}
          onPress={toggleAerator}
          activeOpacity={0.85}
        >
          <View style={styles.switchTopRow}>
            <View style={[styles.iconWrap, aeratorOn && styles.iconWrapActive]}>
              <Wind size={18} color={aeratorOn ? '#FFFFFF' : '#20B8D4'} strokeWidth={2.4} />
            </View>
            {isTogglingAerator ? (
              <ActivityIndicator size="small" color="#20B8D4" />
            ) : (
              <View style={[styles.togglePill, aeratorOn && styles.togglePillActive]}>
                <View style={[styles.toggleThumb, aeratorOn && styles.toggleThumbActive]} />
              </View>
            )}
          </View>
          <Text style={styles.switchTitle}>Oxygen Pump</Text>
          <Text style={[styles.switchStatus, { color: aeratorOn ? '#28B87A' : '#84929E' }]}>
            {aeratorOn ? 'Running · Auto' : 'Disabled'}
          </Text>
        </TouchableOpacity>

        {/* 2. Exhaust Fan */}
        <TouchableOpacity
          style={[styles.switchCard, fanOn && styles.switchCardActive]}
          onPress={toggleFan}
          activeOpacity={0.85}
        >
          <View style={styles.switchTopRow}>
            <View style={[styles.iconWrap, fanOn && styles.iconWrapActive]}>
              <Fan size={18} color={fanOn ? '#FFFFFF' : '#20B8D4'} strokeWidth={2.4} />
            </View>
            {isTogglingFan ? (
              <ActivityIndicator size="small" color="#20B8D4" />
            ) : (
              <View style={[styles.togglePill, fanOn && styles.togglePillActive]}>
                <View style={[styles.toggleThumb, fanOn && styles.toggleThumbActive]} />
              </View>
            )}
          </View>
          <Text style={styles.switchTitle}>Exhaust Fan</Text>
          <Text style={[styles.switchStatus, { color: fanOn ? '#28B87A' : '#84929E' }]}>
            {fanOn ? 'Active · Cooling' : 'Standby'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5EBEF',
    shadowColor: '#202B35',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontFamily: Fonts.semiBold,
    fontSize: 13.5,
    color: '#202B35',
  },
  deviceStatusText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: '#28B87A',
  },
  switchesRow: {
    flexDirection: 'row',
    gap: 12,
  },
  switchCard: {
    flex: 1,
    backgroundColor: '#F4F7F9',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5EBEF',
  },
  switchCardActive: {
    backgroundColor: '#E8F8FA',
    borderColor: '#20B8D4',
  },
  switchTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: '#20B8D4',
  },
  togglePill: {
    width: 36,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#E5EBEF',
    padding: 2,
    justifyContent: 'center',
  },
  togglePillActive: {
    backgroundColor: '#20B8D4',
  },
  toggleThumb: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
  },
  toggleThumbActive: {
    alignSelf: 'flex-end',
  },
  switchTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: '#202B35',
    marginBottom: 2,
  },
  switchStatus: {
    fontFamily: Fonts.regular,
    fontSize: 11,
  },
});

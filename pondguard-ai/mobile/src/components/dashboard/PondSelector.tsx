import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MapPin, ChevronDown } from 'lucide-react-native';
import { Fonts } from '../../theme/typography';
import { PondProfile } from '../../types';

interface Props {
  pond?: PondProfile | null;
  isHealthy: boolean;
  onPress: () => void;
}

export const PondSelector: React.FC<Props> = ({ pond, isHealthy, onPress }) => {
  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.dropdownPill}
        onPress={onPress}
        activeOpacity={0.8}
      >
        <View style={styles.iconCircle}>
          <MapPin size={15} color="#20B8D4" strokeWidth={2.4} />
        </View>

        <View style={styles.textWrap}>
          <Text style={styles.pondName} numberOfLines={1}>
            {pond?.name || 'Main Pond'}
          </Text>
          <Text style={styles.pondSpecies}>
            {pond?.primarySpecies || pond?.species || 'Tilapia'}
          </Text>
        </View>

        <ChevronDown size={15} color="#84929E" strokeWidth={2.5} />
      </TouchableOpacity>

      {/* System Status Pill */}
      <View style={[styles.statusPill, { backgroundColor: isHealthy ? '#E8F8F0' : '#FEF6E9' }]}>
        <View
          style={[
            styles.statusDot,
            { backgroundColor: isHealthy ? '#28B87A' : '#F5A623' },
          ]}
        />
        <Text
          style={[
            styles.statusLabel,
            { color: isHealthy ? '#28B87A' : '#F5A623' },
          ]}
        >
          {isHealthy ? 'Normal' : 'Attention'}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  dropdownPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#E5EBEF',
    shadowColor: '#202B35',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
    maxWidth: '65%',
    gap: 8,
  },
  iconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E8F8FA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flexShrink: 1,
  },
  pondName: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: '#202B35',
  },
  pondSpecies: {
    fontFamily: Fonts.regular,
    fontSize: 10,
    color: '#84929E',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
  },
});

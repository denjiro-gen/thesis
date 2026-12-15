import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../theme/colors';

interface Props {
  isSimulated?: boolean;
  compact?: boolean;
}

export const SimulationBadge: React.FC<Props> = ({ isSimulated = true, compact = false }) => {
  if (isSimulated) {
    return (
      <View style={[styles.badge, styles.simulatedBadge, compact && styles.compact]}>
        <View style={[styles.dot, { backgroundColor: Colors.warning }]} />
        <Text style={[styles.text, styles.simulatedText]}>
          {compact ? 'SIM' : 'SIMULATED DATA (RESEARCH MODE)'}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.badge, styles.liveBadge, compact && styles.compact]}>
      <View style={[styles.dot, { backgroundColor: Colors.success }]} />
      <Text style={[styles.text, styles.liveText]}>
        {compact ? 'LIVE' : 'LIVE HARDWARE SENSOR'}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    alignSelf: 'flex-start'
  },
  compact: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5
  },
  simulatedBadge: {
    backgroundColor: Colors.simulatedTagBg,
    borderColor: Colors.simulatedBorder
  },
  simulatedText: {
    color: Colors.simulatedTagText,
    fontSize: 10,
    fontWeight: '700'
  },
  liveBadge: {
    backgroundColor: Colors.hardwareTagBg,
    borderColor: Colors.hardwareBorder
  },
  liveText: {
    color: Colors.hardwareTagText,
    fontSize: 10,
    fontWeight: '700'
  },
  text: {
    letterSpacing: 0.5
  }
});

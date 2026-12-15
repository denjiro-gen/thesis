import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { AlertOctagon, AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { EmergencyProtocol } from '../services/conditionEvaluator';

interface Props {
  protocol: EmergencyProtocol;
  initiallyExpanded?: boolean;
}

export const EmergencyProtocolCard: React.FC<Props> = ({ protocol, initiallyExpanded = true }) => {
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const isCrit = protocol.highestSeverity === 'CRITICAL';
  const accentColor = isCrit ? Colors.critical : Colors.warning;

  return (
    <View style={styles.container}>
      {/* Header */}
      <TouchableOpacity
        style={styles.header}
        onPress={() => setExpanded(!expanded)}
        activeOpacity={0.8}
      >
        <View style={styles.headerLeft}>
          {isCrit ? (
            <AlertOctagon size={18} color={accentColor} />
          ) : (
            <AlertTriangle size={18} color={accentColor} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={[styles.severityLabel, { color: accentColor }]}>
              {isCrit ? 'CRITICAL EMERGENCY' : 'WARNING PROTOCOL'} · {protocol.dangerousSensor}
            </Text>
            <Text style={styles.title}>{protocol.title}</Text>
          </View>
        </View>
        {expanded ? (
          <ChevronUp size={18} color={Colors.textMuted} />
        ) : (
          <ChevronDown size={18} color={Colors.textMuted} />
        )}
      </TouchableOpacity>

      {/* Summary */}
      <Text style={styles.summary}>{protocol.dangerSummary}</Text>

      {expanded && (
        <View style={styles.body}>
          {/* Divider */}
          <View style={styles.divider} />

          {/* Why dangerous */}
          <Text style={styles.sectionLabel}>Why This Is Dangerous</Text>
          <Text style={styles.bodyText}>{protocol.hazardReason}</Text>

          {/* Immediate Steps */}
          <Text style={[styles.sectionLabel, { color: accentColor, marginTop: 14 }]}>
            Immediate Action Steps
          </Text>
          {protocol.immediateSteps.map((step, idx) => (
            <View key={idx} style={styles.stepRow}>
              <Text style={[styles.stepNum, { color: accentColor }]}>{idx + 1}.</Text>
              <Text style={styles.stepText}>{step.replace(/^\d+\.\s*/, '')}</Text>
            </View>
          ))}

          {/* What NOT to do */}
          {protocol.criticalWarnings.length > 0 && (
            <>
              <Text style={[styles.sectionLabel, { color: Colors.critical, marginTop: 14 }]}>
                Do NOT Do This
              </Text>
              {protocol.criticalWarnings.map((w, idx) => (
                <Text key={idx} style={styles.warnText}>✕  {w.replace(/^(HUWAG|DO NOT)\s*/i, '$1 ')}</Text>
              ))}
            </>
          )}

          {/* Check Afterward */}
          {protocol.postActionChecks.length > 0 && (
            <>
              <Text style={[styles.sectionLabel, { color: Colors.good, marginTop: 14 }]}>
                Check Afterwards
              </Text>
              {protocol.postActionChecks.map((chk, idx) => (
                <Text key={idx} style={styles.checkText}>✓  {chk}</Text>
              ))}
            </>
          )}

          {/* Expert contact */}
          <Text style={[styles.sectionLabel, { marginTop: 14 }]}>Need Help?</Text>
          <Text style={styles.bodyText}>{protocol.expertContactGuidance}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginVertical: 8,
    padding: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    flex: 1,
  },
  severityLabel: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 3,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 22,
  },
  summary: {
    fontSize: 13.5,
    color: '#334155',
    lineHeight: 19,
    marginTop: 8,
    fontWeight: '600',
  },
  body: {
    marginTop: 10,
  },
  divider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginBottom: 12,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  bodyText: {
    fontSize: 14.5,
    color: '#0F172A',
    lineHeight: 21,
  },
  stepRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 6,
  },
  stepNum: {
    fontSize: 14.5,
    fontWeight: '800',
    minWidth: 18,
  },
  stepText: {
    flex: 1,
    fontSize: 14,
    color: '#1E293B',
    lineHeight: 20,
    fontWeight: '500',
  },
  warnText: {
    fontSize: 14,
    color: Colors.critical,
    lineHeight: 20,
    marginBottom: 4,
    fontWeight: '600',
  },
  checkText: {
    fontSize: 14,
    color: Colors.good,
    lineHeight: 20,
    marginBottom: 4,
    fontWeight: '600',
  },
});

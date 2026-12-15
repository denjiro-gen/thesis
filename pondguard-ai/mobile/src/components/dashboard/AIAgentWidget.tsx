import React from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity } from 'react-native';
import { Sparkles, Clock, RefreshCw } from 'lucide-react-native';
import { Fonts } from '../../theme/typography';
import { AquaState } from '../../services/aiAgent/expressionManager';

interface Props {
  aquaState: AquaState;
  onRefresh?: () => void;
  onPress?: () => void;
  isRefreshing?: boolean;
}

export const AIAgentWidget: React.FC<Props> = ({
  aquaState,
  onRefresh,
  onPress,
  isRefreshing = false,
}) => {
  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.92}
      onPress={onPress}
    >
      {/* Top Banner Row: Identity & Status Pill */}
      <View style={styles.topRow}>
        <View style={styles.agentTag}>
          <Sparkles size={13} color="#20B8D4" strokeWidth={2.4} />
          <Text style={styles.agentTitle}>{aquaState.title}</Text>
        </View>

        <View style={[styles.badgeWrap, { backgroundColor: aquaState.badgeBg }]}>
          <View style={[styles.badgeDot, { backgroundColor: aquaState.badgeColor }]} />
          <Text style={[styles.badgeText, { color: aquaState.badgeColor }]}>
            {aquaState.badgeLabel}
          </Text>
        </View>
      </View>

      {/* Main Body: Mascot Avatar + Dynamic Guidance Speech */}
      <View style={styles.bodyRow}>
        <View style={[styles.avatarContainer, { borderColor: `${aquaState.accentColor}33` }]}>
          <Image
            source={aquaState.avatarSource}
            style={styles.avatarImage}
            resizeMode="contain"
          />
        </View>

        <View style={styles.speechContainer}>
          <View style={styles.speechBubble}>
            <Text style={styles.speechText}>
              "{aquaState.message}"
            </Text>
          </View>

          {/* Footer inside speech: Timestamp & Quick Refresh */}
          <View style={styles.footerRow}>
            <View style={styles.timeWrap}>
              <Clock size={11} color="#84929E" strokeWidth={2.2} />
              <Text style={styles.timeText}>{aquaState.lastUpdatedText}</Text>
            </View>

            {onRefresh && (
              <TouchableOpacity
                onPress={onRefresh}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={styles.refreshBtn}
                activeOpacity={0.7}
              >
                <RefreshCw
                  size={12}
                  color="#20B8D4"
                  strokeWidth={2.4}
                />
                <Text style={styles.refreshText}>Sync</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </TouchableOpacity>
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
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  agentTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  agentTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: '#202B35',
  },
  badgeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    gap: 6,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarContainer: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#F4F7F9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    overflow: 'hidden',
  },
  avatarImage: {
    width: 58,
    height: 58,
  },
  speechContainer: {
    flex: 1,
  },
  speechBubble: {
    backgroundColor: '#F4F7F9',
    borderRadius: 14,
    borderTopLeftRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#E5EBEF',
  },
  speechText: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    lineHeight: 18,
    color: '#202B35',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  timeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timeText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: '#84929E',
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  refreshText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: '#20B8D4',
  },
});

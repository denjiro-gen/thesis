import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path, Line, Text as SvgText, Rect, Circle } from 'react-native-svg';
import { Colors } from '../theme/colors';

interface DataPoint {
  x: number; // Index or timestamp
  y: number; // Value
  label?: string;
  isForecast?: boolean;
}

interface Props {
  title: string;
  unit: string;
  data: DataPoint[];
  forecastData?: DataPoint[];
  warningThreshold?: number;
  criticalThreshold?: number;
  height?: number;
  width?: number;
}

export const InteractiveChart: React.FC<Props> = ({
  title,
  unit,
  data,
  forecastData = [],
  warningThreshold,
  criticalThreshold,
  height = 180,
  width = 330
}) => {
  const padding = { top: 20, right: 20, bottom: 25, left: 35 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const allPoints = [...data, ...forecastData];
  const allY = allPoints.map(p => p.y);
  if (warningThreshold !== undefined) allY.push(warningThreshold);
  if (criticalThreshold !== undefined) allY.push(criticalThreshold);

  const minY = Math.max(0, Math.floor(Math.min(...allY, 0) * 0.9));
  const maxY = Math.ceil(Math.max(...allY, 10) * 1.1);

  const scaleX = (index: number, total: number) => {
    return padding.left + (index / Math.max(total - 1, 1)) * chartWidth;
  };

  const scaleY = (val: number) => {
    return padding.top + chartHeight - ((val - minY) / Math.max(maxY - minY, 1)) * chartHeight;
  };

  // Build path string for historical data
  const buildPath = (points: DataPoint[], startIndex = 0, total = points.length) => {
    if (points.length === 0) return '';
    return points.reduce((acc, point, i) => {
      const px = scaleX(startIndex + i, total);
      const py = scaleY(point.y);
      return i === 0 ? `M ${px} ${py}` : `${acc} L ${px} ${py}`;
    }, '');
  };

  const totalPoints = data.length + forecastData.length;
  const historyPath = buildPath(data, 0, totalPoints);
  const forecastPath = forecastData.length > 0 
    ? buildPath([data[data.length - 1], ...forecastData], data.length - 1, totalPoints)
    : '';

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.unitBadge}>{unit}</Text>
      </View>

      <Svg width={width} height={height}>
        {/* Background Grid */}
        <Rect x={padding.left} y={padding.top} width={chartWidth} height={chartHeight} fill="#f8fafc" />

        {/* Warning Threshold Line */}
        {warningThreshold !== undefined && (
          <Line
            x1={padding.left}
            y1={scaleY(warningThreshold)}
            x2={padding.left + chartWidth}
            y2={scaleY(warningThreshold)}
            stroke={Colors.warning}
            strokeWidth={1.5}
            strokeDasharray="4,4"
          />
        )}

        {/* Critical Threshold Line */}
        {criticalThreshold !== undefined && (
          <Line
            x1={padding.left}
            y1={scaleY(criticalThreshold)}
            x2={padding.left + chartWidth}
            y2={scaleY(criticalThreshold)}
            stroke={Colors.danger}
            strokeWidth={1.5}
            strokeDasharray="4,4"
          />
        )}

        {/* History Line */}
        {historyPath !== '' && (
          <Path d={historyPath} fill="none" stroke={Colors.primary} strokeWidth={2.5} />
        )}

        {/* Forecast Line */}
        {forecastPath !== '' && (
          <Path
            d={forecastPath}
            fill="none"
            stroke="#8b5cf6"
            strokeWidth={2.5}
            strokeDasharray="5,3"
          />
        )}

        {/* Latest Recorded Point Dot */}
        {data.length > 0 && (
          <Circle
            cx={scaleX(data.length - 1, totalPoints)}
            cy={scaleY(data[data.length - 1].y)}
            r={4}
            fill={Colors.primary}
          />
        )}

        {/* Y-Axis Labels */}
        <SvgText x={padding.left - 6} y={padding.top + 10} fontSize={10} fill={Colors.textMuted} textAnchor="end">
          {maxY.toFixed(1)}
        </SvgText>
        <SvgText x={padding.left - 6} y={padding.top + chartHeight} fontSize={10} fill={Colors.textMuted} textAnchor="end">
          {minY.toFixed(1)}
        </SvgText>
      </Svg>

      {/* Legend */}
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendIndicator, { backgroundColor: Colors.primary }]} />
          <Text style={styles.legendLabel}>Measured</Text>
        </View>
        {forecastData.length > 0 && (
          <View style={styles.legendItem}>
            <View style={[styles.legendIndicator, { backgroundColor: '#8b5cf6' }]} />
            <Text style={styles.legendLabel}>ML Forecast (24h)</Text>
          </View>
        )}
        {warningThreshold !== undefined && (
          <View style={styles.legendItem}>
            <View style={[styles.legendIndicator, { backgroundColor: Colors.warning }]} />
            <Text style={styles.legendLabel}>Warn Limit</Text>
          </View>
        )}
        {criticalThreshold !== undefined && (
          <View style={styles.legendItem}>
            <View style={[styles.legendIndicator, { backgroundColor: Colors.danger }]} />
            <Text style={styles.legendLabel}>Crit Limit</Text>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary
  },
  unitBadge: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    backgroundColor: Colors.surfaceSubtle,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: Colors.border
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  legendIndicator: {
    width: 10,
    height: 3,
    borderRadius: 1.5,
    marginRight: 4
  },
  legendLabel: {
    fontSize: 10,
    color: Colors.textSecondary
  }
});

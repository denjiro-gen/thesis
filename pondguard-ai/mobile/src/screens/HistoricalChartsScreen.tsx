import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Dimensions,
  Modal,
  Share,
  Alert,
} from 'react-native';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Filter,
  Check,
  Download,
} from 'lucide-react-native';
import Svg, { Path, Circle, Line, Text as SvgText, G } from 'react-native-svg';
import { Colors } from '../theme/colors';
import { Fonts } from '../theme/typography';
import { PondProfile, WaterReading, HistoricalDataResponse } from '../types';
import { apiService } from '../services/apiService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface Props {
  pond: PondProfile;
  allPonds?: PondProfile[];
  onSelectPond?: (p: PondProfile) => void;
  onBack: () => void;
}

type TimePeriod = 'day' | 'week' | 'month';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

/** Returns 'YYYY-MM-DD' for a Date object using local time components */
function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Format "YYYY-MM-DD" → "May 14, 2025" */
function formatFriendlyDate(dateKey: string): string {
  try {
    const [y, m, d] = dateKey.split('-').map(Number);
    if (!y || !m || !d) return dateKey;
    return `${MONTH_NAMES[m - 1]} ${d}, ${y}`;
  } catch {
    return dateKey;
  }
}

/** Returns true when dateKey is in the future (past today is allowed) */
function isFutureDate(dateKey: string): boolean {
  const today = toDateKey(new Date());
  return dateKey > today;
}

/** Smooth cubic Bézier path through points */
function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 5;
    const cp1y = p1.y + (p2.y - p0.y) / 5;
    const cp2x = p2.x - (p3.x - p1.x) / 5;
    const cp2y = p2.y - (p3.y - p1.y) / 5;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export const HistoricalChartsScreen: React.FC<Props> = ({
  pond,
  allPonds,
  onSelectPond,
  onBack,
}) => {
  const [activePond, setActivePond] = useState<PondProfile>(pond);
  const [showPondModal, setShowPondModal] = useState(false);

  // Calendar navigation state
  const [currentYear, setCurrentYear] = useState<number>(() => new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(() => toDateKey(new Date()));
  const [period, setPeriod] = useState<TimePeriod>('day');

  // Server data
  const [recordedDates, setRecordedDates] = useState<Set<string>>(new Set());
  const [historyData, setHistoryData] = useState<HistoricalDataResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Interactive chart tooltip state
  const [selectedPointIdx, setSelectedPointIdx] = useState<number | null>(null);

  // Keep active pond in sync when prop changes
  useEffect(() => {
    setActivePond(pond);
  }, [pond.pondId]);

  // ─── Data loaders ────────────────────────────────────────────────────────────

  const loadRecordedDates = async () => {
    try {
      const dates = await apiService.getRecordedDates(activePond.pondId);
      setRecordedDates(new Set(dates));
      // If today is not in the returned list, jump to the most recent recorded date
      if (dates.length > 0 && !dates.includes(selectedDate)) {
        const latest = dates[0];
        setSelectedDate(latest);
        const [y, m] = latest.split('-').map(Number);
        setCurrentYear(y);
        setCurrentMonth(m - 1);
      }
    } catch (e) {
      console.warn('Failed to load recorded dates', e);
    }
  };

  const loadHistoryForDate = async (targetDate: string, targetPeriod: TimePeriod) => {
    setLoading(true);
    setSelectedPointIdx(null);
    try {
      const resp = await apiService.getHistoricalReadings(activePond.pondId, targetDate, targetPeriod);
      setHistoryData(resp);
    } catch (e) {
      console.warn('Failed to load historical data', e);
      setHistoryData(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadRecordedDates();
  }, [activePond.pondId]);

  useEffect(() => {
    loadHistoryForDate(selectedDate, period);
  }, [activePond.pondId, selectedDate, period]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      loadRecordedDates(),
      loadHistoryForDate(selectedDate, period),
    ]);
  };

  /** Export displayed historical readings as an RFC-4180 CSV via the native share sheet */
  const handleExportCsv = async () => {
    if (!readings || readings.length === 0) {
      Alert.alert('No Data', 'No sensor records are available for the selected period.');
      return;
    }
    const csvCell = (val: string | number | null | undefined) => {
      const s = val === null || val === undefined ? '' : String(val);
      return `"${s.replace(/"/g, '""')}"`;
    };
    const header = 'Timestamp,Pond,Species,DO_mg_L,pH,Ammonia_mg_L,Water_Temp_C,Sync_Status';
    const sp = activePond.primarySpecies || activePond.species || 'Tilapia';
    const lines = readings.map((r) =>
      [
        csvCell(r.timestamp),
        csvCell(activePond.name),
        csvCell(sp),
        r.doMgL != null ? r.doMgL.toFixed(2) : '',
        r.ph != null ? r.ph.toFixed(2) : '',
        r.ammoniaMgL != null ? r.ammoniaMgL.toFixed(3) : '',
        r.waterTempC != null ? r.waterTempC.toFixed(1) : '',
        csvCell(r.syncStatus || 'SYNCED'),
      ].join(',')
    );
    const csvContent = [header, ...lines].join('\n');
    try {
      await Share.share({
        title: `PondGuard_${activePond.name.replace(/\s+/g, '_')}_${selectedDate}.csv`,
        message: csvContent,
      });
    } catch (e: any) {
      Alert.alert('Export Failed', e?.message || 'Unable to export CSV.');
    }
  };

  // ─── Calendar month navigation ───────────────────────────────────────────────

  const handlePrevMonth = () => {
    let nextM = currentMonth - 1;
    let nextY = currentYear;
    if (nextM < 0) {
      nextM = 11;
      nextY = currentYear - 1;
    }
    setCurrentMonth(nextM);
    setCurrentYear(nextY);

    // Keep selected date and chart synced with the newly viewed month
    const monthPrefix = `${nextY}-${String(nextM + 1).padStart(2, '0')}`;
    const datesInMonth = Array.from(recordedDates)
      .filter((k) => k.startsWith(monthPrefix))
      .sort()
      .reverse();

    if (datesInMonth.length > 0) {
      setSelectedDate(datesInMonth[0]);
    } else {
      setSelectedDate(`${monthPrefix}-01`);
    }
  };

  const handleNextMonth = () => {
    let nextM = currentMonth + 1;
    let nextY = currentYear;
    if (nextM > 11) {
      nextM = 0;
      nextY = currentYear + 1;
    }
    setCurrentMonth(nextM);
    setCurrentYear(nextY);

    // Keep selected date and chart synced with the newly viewed month
    const monthPrefix = `${nextY}-${String(nextM + 1).padStart(2, '0')}`;
    const datesInMonth = Array.from(recordedDates)
      .filter((k) => k.startsWith(monthPrefix))
      .sort()
      .reverse();

    if (datesInMonth.length > 0) {
      setSelectedDate(datesInMonth[0]);
    } else {
      setSelectedDate(`${monthPrefix}-01`);
    }
  };

  // ─── Calendar grid: accurate dynamic rows (typically 5 rows = 35 cells or 6 rows = 42 cells) ─
  const calendarGrid = useMemo(() => {
    const today = toDateKey(new Date());
    // Noon time (12:00:00) prevents any timezone/DST date shifting
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1, 12, 0, 0).getDay(); // 0=Sun
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0, 12, 0, 0).getDate();
    const daysInPrevMonth = new Date(currentYear, currentMonth, 0, 12, 0, 0).getDate();

    type CalCell = {
      day: number;
      dateKey: string;
      isCurrentMonth: boolean;
      hasData: boolean;
      isSelected: boolean;
      isToday: boolean;
      isFuture: boolean;
    };

    const cells: CalCell[] = [];

    // Leading days from the previous month (fills up to the first weekday column)
    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
      const day = daysInPrevMonth - i;
      const prevDate = new Date(currentYear, currentMonth - 1, day, 12, 0, 0);
      const key = toDateKey(prevDate);
      cells.push({
        day,
        dateKey: key,
        isCurrentMonth: false,
        hasData: recordedDates.has(key),
        isSelected: key === selectedDate,
        isToday: key === today,
        isFuture: !recordedDates.has(key) && isFutureDate(key),
      });
    }

    // Days in the current month
    for (let d = 1; d <= daysInMonth; d++) {
      const curDate = new Date(currentYear, currentMonth, d, 12, 0, 0);
      const key = toDateKey(curDate);
      cells.push({
        day: d,
        dateKey: key,
        isCurrentMonth: true,
        hasData: recordedDates.has(key),
        isSelected: key === selectedDate,
        isToday: key === today,
        isFuture: !recordedDates.has(key) && isFutureDate(key),
      });
    }

    // Trailing days from the next month — dynamically fill to complete the exact rows needed
    const totalRows = Math.ceil((firstDayOfMonth + daysInMonth) / 7);
    const totalCells = totalRows * 7;
    let nextDay = 1;
    while (cells.length < totalCells) {
      const nextDate = new Date(currentYear, currentMonth + 1, nextDay, 12, 0, 0);
      const key = toDateKey(nextDate);
      cells.push({
        day: nextDay,
        dateKey: key,
        isCurrentMonth: false,
        hasData: recordedDates.has(key),
        isSelected: key === selectedDate,
        isToday: key === today,
        isFuture: !recordedDates.has(key) && isFutureDate(key),
      });
      nextDay++;
    }

    return cells;
  }, [currentYear, currentMonth, recordedDates, selectedDate]);

  // Group cells into rows of 7 to guarantee Saturday never wraps or cuts off
  const calendarRows = useMemo(() => {
    const rows: (typeof calendarGrid)[] = [];
    for (let i = 0; i < calendarGrid.length; i += 7) {
      rows.push(calendarGrid.slice(i, i + 7));
    }
    return rows;
  }, [calendarGrid]);

  // ─── Chart data ───────────────────────────────────────────────────────────────

  const readings: WaterReading[] = historyData?.readings || [];
  const hasData = readings.length > 0;
  const summary = historyData?.summary;

  const chartW = Math.max(300, SCREEN_WIDTH - 56);
  const chartH = 190;
  const pLeft = 28;
  const pRight = 14;
  const pTop = 26;
  const pBottom = 26;
  const innerW = chartW - pLeft - pRight;
  const innerH = chartH - pTop - pBottom;

  const normPhY = (val: number) => {
    const clamped = Math.max(4.0, Math.min(10.0, val));
    return pTop + innerH - ((clamped - 4.0) / 6.0) * innerH;
  };

  const normDoY = (val: number) => {
    const clamped = Math.max(0.0, Math.min(10.0, val));
    return pTop + innerH - (clamped / 10.0) * innerH;
  };

  const maxNh3InDataset = Math.max(0.1, ...readings.map((r) => r.ammoniaMgL || 0));
  const normNh3Y = (val: number) => {
    const ceiling = Math.max(0.2, maxNh3InDataset * 1.25);
    const clamped = Math.max(0.0, Math.min(ceiling, val));
    return pTop + innerH - (clamped / ceiling) * innerH;
  };

  const chartPoints = useMemo(() => {
    if (readings.length === 0) return [];
    const count = readings.length;
    return readings.map((r, i) => {
      const x = pLeft + (i / Math.max(count - 1, 1)) * innerW;
      let timeLabel = '';
      try {
        timeLabel = new Date(r.timestamp).toLocaleTimeString([], {
          hour: 'numeric',
          minute: '2-digit',
        });
      } catch {
        timeLabel = '--:--';
      }
      return {
        x,
        phY: normPhY(r.ph),
        doY: normDoY(r.doMgL),
        nh3Y: normNh3Y(r.ammoniaMgL),
        reading: r,
        timeLabel,
      };
    });
  }, [readings, innerW]);

  const phPath = buildSmoothPath(chartPoints.map((p) => ({ x: p.x, y: p.phY })));
  const doPath = buildSmoothPath(chartPoints.map((p) => ({ x: p.x, y: p.doY })));
  const nh3Path = buildSmoothPath(chartPoints.map((p) => ({ x: p.x, y: p.nh3Y })));

  const activePoint = selectedPointIdx !== null ? chartPoints[selectedPointIdx] : null;

  // ─── Render ───────────────────────────────────────────────────────────────────

  return (
    <View style={styles.container}>
      {/* ── Top Bar ────────────────────────────────────────── */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack} activeOpacity={0.7}>
          <ArrowLeft size={22} color={Colors.textPrimary} />
        </TouchableOpacity>

        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>Historical Data</Text>
          <Text style={styles.headerSubTitle} numberOfLines={1}>
            {activePond.name} ({activePond.primarySpecies || activePond.species || 'Tilapia'})
          </Text>
        </View>

        <TouchableOpacity
          style={styles.filterBtn}
          onPress={() => setShowPondModal(true)}
          activeOpacity={0.7}
        >
          <Filter size={20} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={Colors.primary} />
        }
      >
        {/* ── 1. Calendar Card ────────────────────────────────── */}
        <View style={styles.calendarCard}>
          {/* Month Header */}
          <View style={styles.monthHeader}>
            <TouchableOpacity onPress={handlePrevMonth} style={styles.monthNavBtn} activeOpacity={0.7}>
              <ChevronLeft size={20} color={Colors.textPrimary} />
            </TouchableOpacity>

            <Text style={styles.monthTitle}>
              {MONTH_NAMES[currentMonth]} {currentYear}
            </Text>

            <TouchableOpacity onPress={handleNextMonth} style={styles.monthNavBtn} activeOpacity={0.7}>
              <ChevronRight size={20} color={Colors.textPrimary} />
            </TouchableOpacity>
          </View>

          {/* Weekday headers */}
          <View style={styles.weekdaysRow}>
            {WEEKDAYS.map((wd) => (
              <Text key={wd} style={styles.weekdayText}>
                {wd}
              </Text>
            ))}
          </View>

          {/* Calendar grid: rendered row-by-row (7 columns each) so Saturday never wraps */}
          <View style={styles.daysGrid}>
            {calendarRows.map((row, rIdx) => (
              <View key={`cal-row-${rIdx}`} style={styles.calendarRow}>
                {row.map((cell, idx) => {
                  const isDisabled = cell.isFuture;

                  return (
                    <TouchableOpacity
                      key={`${cell.dateKey}-${idx}`}
                      style={styles.dayCell}
                      activeOpacity={isDisabled ? 1 : 0.7}
                      disabled={isDisabled}
                      onPress={() => {
                        if (isDisabled) return;
                        setSelectedDate(cell.dateKey);
                        // Auto-navigate month when tapping a padding day
                        const [y, m] = cell.dateKey.split('-').map(Number);
                        setCurrentYear(y);
                        setCurrentMonth(m - 1);
                      }}
                    >
                      {/* Day circle */}
                      <View
                        style={[
                          styles.dayCircle,
                          cell.isSelected && styles.dayCircleSelected,
                          !cell.isSelected && cell.isToday && styles.dayCircleToday,
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayText,
                            !cell.isCurrentMonth && styles.dayTextOutside,
                            cell.isFuture && styles.dayTextFuture,
                            cell.isSelected && styles.dayTextSelected,
                            !cell.isSelected && cell.isToday && styles.dayTextToday,
                          ]}
                        >
                          {cell.day}
                        </Text>
                      </View>

                      {/* Data indicator dot: show when this date has data and is not selected */}
                      {cell.hasData && !cell.isSelected && (
                        <View style={styles.dataIndicatorDot} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>

          {/* Selected date pill */}
          <View style={styles.selectedDatePillWrap}>
            <View style={styles.selectedDatePill}>
              <CalendarIcon size={15} color={Colors.primary} strokeWidth={2.2} />
              <Text style={styles.selectedDatePillText}>
                {formatFriendlyDate(selectedDate)}
              </Text>
            </View>
          </View>
        </View>

        {/* ── 2. Daily Summary Section ─────────────────────────── */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Daily Summary</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {summary?.reading_count ? (
              <Text style={styles.sectionMeta}>{summary.reading_count} records</Text>
            ) : null}
            {hasData && readings.length > 0 && (
              <TouchableOpacity style={styles.csvExportBtn} onPress={handleExportCsv} activeOpacity={0.8}>
                <Download size={13} color={Colors.primary} />
                <Text style={styles.csvExportText}>Export CSV</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {loading ? (
          <View style={styles.loaderWrap}>
            <ActivityIndicator size="small" color={Colors.primary} />
            <Text style={styles.loaderText}>Retrieving recorded sensor readings...</Text>
          </View>
        ) : !hasData ? (
          /* Empty state */
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconWrap}>
              <CalendarIcon size={28} color={Colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>No sensor data for this date</Text>
            <Text style={styles.emptySub}>
              Select a date with a blue dot or turn on your ESP32 sensor probe to record water quality measurements.
            </Text>
          </View>
        ) : (
          <>
            {/* 3-column summary card */}
            <View style={styles.summaryCard}>
              {/* pH */}
              <View style={styles.summaryCol}>
                <Text style={styles.summaryLabel}>pH</Text>
                <Text style={styles.summaryVal}>
                  {summary?.ph?.avg != null ? summary.ph.avg.toFixed(2) : '--'}
                </Text>
                <View style={styles.statusRow}>
                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor:
                          summary?.ph?.status === 'Good'
                            ? Colors.good
                            : summary?.ph?.status === 'Warning'
                              ? Colors.warning
                              : Colors.critical,
                      },
                    ]}
                  />
                  <Text style={styles.statusText}>{summary?.ph?.status || 'Good'}</Text>
                </View>
                <Text style={styles.thresholdText}>6.5 – 8.5</Text>
              </View>

              <View style={styles.summaryDivider} />

              {/* DO */}
              <View style={styles.summaryCol}>
                <Text style={styles.summaryLabel}>DO (mg/L)</Text>
                <Text style={styles.summaryVal}>
                  {summary?.do?.avg != null ? summary.do.avg.toFixed(1) : '--'}
                </Text>
                <View style={styles.statusRow}>
                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor:
                          summary?.do?.status === 'Good'
                            ? Colors.good
                            : summary?.do?.status === 'Warning'
                              ? Colors.warning
                              : Colors.critical,
                      },
                    ]}
                  />
                  <Text style={styles.statusText}>{summary?.do?.status || 'Good'}</Text>
                </View>
                <Text style={styles.thresholdText}>{'>'} 5.0 mg/L</Text>
              </View>

              <View style={styles.summaryDivider} />

              {/* NH₃ */}
              <View style={styles.summaryCol}>
                <Text style={styles.summaryLabel}>NH₃ (mg/L)</Text>
                <Text style={styles.summaryVal}>
                  {summary?.ammonia?.avg != null ? summary.ammonia.avg.toFixed(3) : '--'}
                </Text>
                <View style={styles.statusRow}>
                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor:
                          summary?.ammonia?.status === 'Good'
                            ? Colors.good
                            : summary?.ammonia?.status === 'Warning'
                              ? Colors.warning
                              : Colors.critical,
                      },
                    ]}
                  />
                  <Text style={styles.statusText}>{summary?.ammonia?.status || 'Good'}</Text>
                </View>
                <Text style={styles.thresholdText}>{'<'} 0.05 mg/L</Text>
              </View>
            </View>

            {/* Min / Max range strip */}
            {summary && (
              <View style={styles.rangeStrip}>
                <Text style={styles.rangeStripText}>
                  Min/Max: pH {summary.ph?.min ?? '--'}–{summary.ph?.max ?? '--'} · DO {summary.do?.min ?? '--'}–{summary.do?.max ?? '--'} mg/L · NH₃ {summary.ammonia?.min ?? '--'}–{summary.ammonia?.max ?? '--'} mg/L
                </Text>
              </View>
            )}

            {/* ── 3. Period Filter Tabs ───────────────────────────── */}
            <View style={styles.timeFiltersWrap}>
              {(['day', 'week', 'month'] as TimePeriod[]).map((p) => (
                <TouchableOpacity
                  key={p}
                  style={[styles.timeFilterBtn, period === p && styles.timeFilterBtnActive]}
                  onPress={() => setPeriod(p)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.timeFilterText,
                      period === p && styles.timeFilterTextActive,
                    ]}
                  >
                    {p === 'day' ? 'Day' : p === 'week' ? 'Week' : 'Month'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* ── 4. SVG Chart Card ───────────────────────────────── */}
            <View style={styles.graphCard}>
              <Text style={styles.graphCardTitle}>
                Water Quality on {formatFriendlyDate(selectedDate)}
              </Text>

              {/* Legend */}
              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#1D4ED8' }]} />
                  <Text style={styles.legendLabel}>pH</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#0284C7' }]} />
                  <Text style={styles.legendLabel}>DO (mg/L)</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#10B981' }]} />
                  <Text style={styles.legendLabel}>NH₃ (mg/L)</Text>
                </View>
              </View>

              {/* SVG */}
              <View style={styles.svgWrap}>
                <Svg width={chartW} height={chartH}>
                  {/* Grid lines */}
                  {[0, 0.33, 0.66, 1].map((r, i) => {
                    const y = pTop + r * innerH;
                    return (
                      <Line
                        key={i}
                        x1={pLeft}
                        y1={y}
                        x2={chartW - pRight}
                        y2={y}
                        stroke="#F1F5F9"
                        strokeWidth={1}
                      />
                    );
                  })}

                  {/* Y-axis labels */}
                  <SvgText x={pLeft - 6} y={pTop + 4} fontSize={9} fill="#94A3B8" textAnchor="end" fontFamily={Fonts.medium}>
                    10
                  </SvgText>
                  <SvgText x={pLeft - 6} y={pTop + innerH * 0.5 + 4} fontSize={9} fill="#94A3B8" textAnchor="end" fontFamily={Fonts.medium}>
                    5
                  </SvgText>
                  <SvgText x={pLeft - 6} y={pTop + innerH + 4} fontSize={9} fill="#94A3B8" textAnchor="end" fontFamily={Fonts.medium}>
                    0
                  </SvgText>

                  {/* Line curves */}
                  {phPath ? <Path d={phPath} fill="none" stroke="#1D4ED8" strokeWidth={2.4} /> : null}
                  {doPath ? <Path d={doPath} fill="none" stroke="#0284C7" strokeWidth={2.4} /> : null}
                  {nh3Path ? <Path d={nh3Path} fill="none" stroke="#10B981" strokeWidth={2.4} /> : null}

                  {/* Data-point dots */}
                  {chartPoints.map((pt, i) => (
                    <G key={i}>
                      <Circle cx={pt.x} cy={pt.phY} r={3} fill="#1D4ED8" />
                      <Circle cx={pt.x} cy={pt.doY} r={3} fill="#0284C7" />
                      <Circle cx={pt.x} cy={pt.nh3Y} r={3} fill="#10B981" />
                    </G>
                  ))}

                  {/* Vertical cursor for selected point */}
                  {activePoint && (
                    <Line
                      x1={activePoint.x}
                      y1={pTop}
                      x2={activePoint.x}
                      y2={pTop + innerH}
                      stroke="#94A3B8"
                      strokeWidth={1.5}
                      strokeDasharray="3 3"
                    />
                  )}
                </Svg>

                {/* Touch overlay strips for tooltip interaction */}
                <View style={StyleSheet.absoluteFill}>
                  <View style={{ flexDirection: 'row', height: '100%', paddingLeft: pLeft, paddingRight: pRight }}>
                    {chartPoints.map((_, i) => (
                      <TouchableOpacity
                        key={i}
                        style={{ flex: 1, height: '100%' }}
                        onPress={() => setSelectedPointIdx(i)}
                        activeOpacity={0.9}
                      />
                    ))}
                  </View>
                </View>

                {/* Floating tooltip */}
                {activePoint && (
                  <View
                    style={[
                      styles.tooltipBubble,
                      {
                        left: Math.min(Math.max(10, activePoint.x - 70), chartW - 150),
                        top: Math.max(0, pTop - 10),
                      },
                    ]}
                  >
                    <Text style={styles.tooltipTime}>{activePoint.timeLabel}</Text>
                    <View style={styles.tooltipRow}>
                      <View style={[styles.tooltipDot, { backgroundColor: '#1D4ED8' }]} />
                      <Text style={styles.tooltipText}>pH: {activePoint.reading.ph?.toFixed(2)}</Text>
                    </View>
                    <View style={styles.tooltipRow}>
                      <View style={[styles.tooltipDot, { backgroundColor: '#0284C7' }]} />
                      <Text style={styles.tooltipText}>DO: {activePoint.reading.doMgL?.toFixed(1)} mg/L</Text>
                    </View>
                    <View style={styles.tooltipRow}>
                      <View style={[styles.tooltipDot, { backgroundColor: '#10B981' }]} />
                      <Text style={styles.tooltipText}>NH₃: {activePoint.reading.ammoniaMgL?.toFixed(3)} mg/L</Text>
                    </View>
                  </View>
                )}
              </View>

              {/* X-axis time ticks */}
              <View style={styles.xAxisRow}>
                <Text style={styles.xAxisText}>12AM</Text>
                <Text style={styles.xAxisText}>4AM</Text>
                <Text style={styles.xAxisText}>8AM</Text>
                <Text style={styles.xAxisText}>12PM</Text>
                <Text style={styles.xAxisText}>4PM</Text>
                <Text style={styles.xAxisText}>8PM</Text>
                <Text style={styles.xAxisText}>12AM</Text>
              </View>
            </View>

            {/* ── 4. Recorded Sensor Logs ──────────────────────── */}
            {readings.length > 0 && (
              <View style={styles.logsCard}>
                <View style={styles.logsHeaderRow}>
                  <Text style={styles.logsTitle}>Recorded Sensor Logs</Text>
                  <TouchableOpacity style={styles.csvExportBtn} onPress={handleExportCsv} activeOpacity={0.8}>
                    <Download size={13} color={Colors.primary} />
                    <Text style={styles.csvExportText}>CSV</Text>
                  </TouchableOpacity>
                </View>
                {readings.slice(0, 15).map((r, idx) => (
                  <View key={r.readingId || idx} style={styles.logRow}>
                    <Text style={styles.logTime}>
                      {r.timestamp ? new Date(r.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--'}
                    </Text>
                    <Text style={styles.logVals}>
                      DO {r.doMgL?.toFixed(1)} · pH {r.ph?.toFixed(2)} · NH₃ {r.ammoniaMgL?.toFixed(3)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* ── Pond Selector Modal ──────────────────────────────────── */}
      <Modal visible={showPondModal} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowPondModal(false)}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Select Monitored Pond</Text>
            {(allPonds || [activePond]).map((p) => {
              const isSelected = p.pondId === activePond.pondId;
              return (
                <TouchableOpacity
                  key={p.pondId}
                  style={[styles.pondOption, isSelected && styles.pondOptionSelected]}
                  onPress={() => {
                    setActivePond(p);
                    if (onSelectPond) onSelectPond(p);
                    setShowPondModal(false);
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.pondOptionName, isSelected && styles.pondOptionNameSelected]}>
                      {p.name}
                    </Text>
                    <Text style={styles.pondOptionSpecies}>
                      {p.primarySpecies || p.species || 'Tilapia'}
                    </Text>
                  </View>
                  {isSelected && <Check size={18} color={Colors.primary} strokeWidth={2.5} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },

  /* Header */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  backBtn: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  headerTitleWrap: {
    alignItems: 'center',
    flex: 1,
  },
  headerTitle: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  headerSubTitle: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: Colors.primary,
    marginTop: 1,
  },
  filterBtn: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
  },

  /* ── Calendar Card ─────────────────────────────────────────── */
  calendarCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 16,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    paddingHorizontal: 4,
  },
  monthNavBtn: {
    padding: 6,
    borderRadius: 8,
  },
  monthTitle: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  weekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  weekdayText: {
    flex: 1,
    minWidth: 0,
    textAlign: 'center',
    fontFamily: Fonts.medium,
    fontSize: 10,
    color: '#94A3B8',
  },
  daysGrid: {
    width: '100%',
    overflow: 'hidden',
  },
  calendarRow: {
    flexDirection: 'row',
    width: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dayCell: {
    flex: 1,
    minWidth: 0,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginVertical: 1,
  },

  /* Day circle states:
     - default:  no background
     - today:    blue outline border
     - selected: solid blue fill       */
  dayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0,
  },
  dayCircleToday: {
    borderWidth: 2,
    borderColor: '#1677E8',
  },
  dayCircleSelected: {
    backgroundColor: '#1677E8',
    borderWidth: 0,
  },

  /* Day number text states */
  dayText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  dayTextOutside: {
    color: '#CBD5E1',
  },
  dayTextFuture: {
    color: '#CBD5E1',
  },
  dayTextToday: {
    fontFamily: Fonts.bold,
    color: '#1677E8',
  },
  dayTextSelected: {
    fontFamily: Fonts.bold,
    color: '#FFFFFF',
  },

  /* Data indicator dot below the day number */
  dataIndicatorDot: {
    position: 'absolute',
    bottom: 3,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#1677E8',
  },

  /* Selected date pill */
  selectedDatePillWrap: {
    alignItems: 'center',
    marginTop: 14,
  },
  selectedDatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  selectedDatePillText: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: '#1677E8',
  },

  /* ── Summary Section ───────────────────────────────────────── */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  sectionMeta: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textMuted,
  },
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 4,
  },
  summaryLabel: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: Colors.textMuted,
    marginBottom: 4,
  },
  summaryVal: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: Colors.textPrimary,
  },
  thresholdText: {
    fontFamily: Fonts.regular,
    fontSize: 10,
    color: '#94A3B8',
  },
  rangeStrip: {
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginTop: 6,
    alignItems: 'center',
  },
  rangeStripText: {
    fontFamily: Fonts.medium,
    fontSize: 10,
    color: Colors.textSecondary,
  },

  /* ── Period Filter Pills ───────────────────────────────────── */
  timeFiltersWrap: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    marginBottom: 12,
  },
  timeFilterBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeFilterBtnActive: {
    backgroundColor: '#1677E8',
    borderColor: '#1677E8',
  },
  timeFilterText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  timeFilterTextActive: {
    fontFamily: Fonts.bold,
    color: '#FFFFFF',
  },

  /* ── Graph Card ────────────────────────────────────────────── */
  graphCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginTop: 2,
  },
  graphCardTitle: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  legendRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  svgWrap: {
    position: 'relative',
    marginTop: 4,
    alignItems: 'center',
  },
  xAxisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingLeft: 28,
    paddingRight: 14,
    marginTop: 4,
  },
  xAxisText: {
    fontFamily: Fonts.regular,
    fontSize: 9,
    color: '#94A3B8',
  },
  tooltipBubble: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
    minWidth: 110,
    zIndex: 10,
  },
  tooltipTime: {
    fontFamily: Fonts.bold,
    fontSize: 11,
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  tooltipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  tooltipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  tooltipText: {
    fontFamily: Fonts.medium,
    fontSize: 10,
    color: Colors.textSecondary,
  },

  /* ── Empty State ───────────────────────────────────────────── */
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 4,
    marginBottom: 10,
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 6,
  },
  emptySub: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
  loaderWrap: {
    padding: 30,
    alignItems: 'center',
    gap: 8,
  },
  loaderText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.textMuted,
  },

  /* ── Pond Selector Modal ───────────────────────────────────── */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  modalTitle: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 14,
  },
  pondOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 6,
    backgroundColor: '#F8FAFC',
  },
  pondOptionSelected: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  pondOptionName: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  pondOptionNameSelected: {
    color: Colors.primary,
  },
  pondOptionSpecies: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  csvExportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  csvExportText: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: Colors.primary,
  },
  logsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 14,
  },
  logsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  logsTitle: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  logRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  logTime: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: Colors.textMuted,
  },
  logVals: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: Colors.textPrimary,
  },
});

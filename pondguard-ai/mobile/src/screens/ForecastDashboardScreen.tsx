import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import {
  ArrowLeft,
  Clock,
  Sparkles,
  Cpu,
  AlertTriangle,
  CheckCircle2,
  AlertOctagon,
  RefreshCw,
  Droplets,
  Wind,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  Info,
} from 'lucide-react-native';
import Svg, {
  Path,
  Circle,
  Line,
  Text as SvgText,
  Rect,
  Defs,
  LinearGradient,
  Stop,
  G,
} from 'react-native-svg';
import { Colors } from '../theme/colors';
import { Fonts } from '../theme/typography';
import { PondProfile, PondForecastData, WaterReading } from '../types';
import { apiService } from '../services/apiService';
import { AquaInsight } from '../components/AquaInsight';
import { useLanguage } from '../services/languageContext';
import { getSpeciesThreshold } from '../services/conditionEvaluator';

const { width: SCREEN_W } = Dimensions.get('window');

interface Props {
  pond: PondProfile;
  onBack: () => void;
  onNavigateModelPerf: (pond: PondProfile) => void;
}

type ActiveSeriesFilter = 'DO' | 'PH' | 'AMMONIA' | 'ALL';

// Cubic Bezier spline smoothing for modern analytics curves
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

function buildSmoothAreaPath(points: { x: number; y: number }[], baseY: number): string {
  if (points.length === 0) return '';
  const curve = buildSmoothPath(points);
  const first = points[0];
  const last = points[points.length - 1];
  return `${curve} L ${last.x.toFixed(1)} ${baseY.toFixed(1)} L ${first.x.toFixed(1)} ${baseY.toFixed(1)} Z`;
}

export const ForecastDashboardScreen: React.FC<Props> = ({
  pond,
  onBack,
  onNavigateModelPerf,
}) => {
  const { language } = useLanguage();
  const [forecastData, setForecastData] = useState<PondForecastData | null>(null);
  const [readings, setReadings] = useState<WaterReading[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [forceRefreshing, setForceRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState<ActiveSeriesFilter>('DO');
  const [selectedPointIndex, setSelectedPointIndex] = useState<number | null>(null);
  const [tableExpanded, setTableExpanded] = useState(false);

  const species = getSpeciesThreshold(pond.species || pond.primarySpecies);
  const speciesLabel = pond.species || pond.primarySpecies || 'Tilapia';

  const loadData = async (force = false) => {
    if (force) setForceRefreshing(true);
    else setRefreshing(true);
    try {
      const [f, r] = await Promise.all([
        apiService.getForecasts(pond.pondId, 24, force),
        apiService.getReadings(pond.pondId, 10),
      ]);
      setForecastData(f);
      setReadings(r);
      if (f?.predictions && f.predictions.length > 0) {
        setSelectedPointIndex(Math.min(3, f.predictions.length - 1));
      }
    } finally {
      setRefreshing(false);
      setForceRefreshing(false);
    }
  };

  useEffect(() => {
    loadData(false);
  }, [pond.pondId]);

  const predictions = forecastData?.predictions || [];
  const isReliable = forecastData?.is_reliable !== false && forecastData?.isReliable !== false && predictions.length > 0;
  const currentReading = readings.length > 0 ? readings[0] : (forecastData?.currentReading || null);

  const genTimeStr = forecastData?.generated_at || forecastData?.generatedAt;
  const expTimeStr = forecastData?.expires_at || forecastData?.expiresAt;

  const formatLocalTime = (iso?: string) => {
    if (!iso) return '--';
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' ' + (d.getMonth() + 1) + '/' + d.getDate();
    } catch {
      return iso;
    }
  };

  const formatHourOnly = (iso?: string) => {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  // Safe range helpers
  const getDoSafeLabel = (v: number) => {
    if (v < species.doCritHypoxia) return { text: language === 'tl' ? 'Mapanganib' : 'Danger', color: Colors.critical };
    if (v < species.doWarning) return { text: language === 'tl' ? 'Mababa' : 'Watch', color: Colors.warning };
    return { text: language === 'tl' ? 'Ligtas' : 'Safe', color: Colors.good };
  };

  const getPhSafeLabel = (v: number) => {
    if (v < species.phCritLow || v > species.phCritHigh) return { text: language === 'tl' ? 'Mapanganib' : 'Danger', color: Colors.critical };
    if (v < species.phOptimalMin || v > species.phOptimalMax) return { text: language === 'tl' ? 'Medyo Alanganin' : 'Watch', color: Colors.warning };
    return { text: language === 'tl' ? 'Ligtas' : 'Safe', color: Colors.good };
  };

  const getNh3SafeLabel = (v: number, toxicVal?: number) => {
    if (typeof toxicVal === 'number' && toxicVal > 0) {
      if (toxicVal > species.nh3Critical) return { text: language === 'tl' ? 'Mapanganib' : 'Danger', color: Colors.critical };
      if (toxicVal > species.nh3Warning) return { text: language === 'tl' ? 'Medyo Mataas' : 'Watch', color: Colors.warning };
      return { text: language === 'tl' ? 'Ligtas' : 'Safe', color: Colors.good };
    }
    // TAN (Total Ammonia Nitrogen) thresholds: Safe < 1.0, Warning 1.0 - 2.0, Critical > 2.0
    if (v > 2.0) return { text: language === 'tl' ? 'Mapanganib' : 'Danger', color: Colors.critical };
    if (v > 1.0) return { text: language === 'tl' ? 'Medyo Mataas' : 'Watch', color: Colors.warning };
    return { text: language === 'tl' ? 'Ligtas' : 'Safe', color: Colors.good };
  };

  const confLabel = forecastData?.confidence_label || forecastData?.confidenceLabel || 'Calibrated Baseline';
  const confExpl = forecastData?.confidence_explanation || forecastData?.confidenceExplanation;

  const getConfidenceStyle = (label: string) => {
    if (label.includes('High')) return { backgroundColor: '#ECFDF5', borderColor: '#10B981' };
    if (label.includes('Moderate')) return { backgroundColor: '#FFFBEB', borderColor: '#F59E0B' };
    if (label.includes('Insufficient')) return { backgroundColor: '#FEF2F2', borderColor: '#EF4444' };
    return { backgroundColor: '#EEF2FF', borderColor: '#6366F1' };
  };

  const getConfidenceTextStyle = (label: string) => {
    if (label.includes('High')) return { color: '#047857' };
    if (label.includes('Moderate')) return { color: '#B45309' };
    if (label.includes('Insufficient')) return { color: '#B91C1C' };
    return { color: '#4338CA' };
  };

  // SVG Chart Geometry
  const chartW = Math.max(300, SCREEN_W - 32);
  const chartH = 230;
  const pLeft = 34;
  const pRight = 12;
  const pTop = 48;   // extra space for floating tooltip
  const pBottom = 28;
  const innerW = chartW - pLeft - pRight;
  const innerH = chartH - pTop - pBottom;

  const normY = (val: number, min: number, max: number) => {
    const clamped = Math.max(min, Math.min(max, val));
    const ratio = (clamped - min) / (max - min);
    return pTop + innerH - ratio * innerH;
  };

  // Sample points: 24 hourly predictions
  const displayPoints = predictions.slice(0, 24);
  const totalSteps = Math.max(displayPoints.length - 1, 1);

  // Dynamic max for Ammonia so it doesn't clip
  const maxNh3Val = Math.max(
    0.6,
    ...displayPoints.map((p) => {
      const v = typeof p.predicted_ammonia === 'number' ? p.predicted_ammonia : (p.predictedAmmonia ?? 0.05);
      return isNaN(v) ? 0.05 : v;
    })
  ) * 1.25;

  // Primary active color & unit definition
  let activeMetricTitle = 'Dissolved Oxygen';
  let activeUnit = 'mg/L';
  let activeColor = '#10B981'; // Vibrant emerald green like in reference image
  let yMin = 0;
  let yMax = 10;
  let yTicks = [0, 2, 4, 6, 8, 10];
  let refThresholdVal: number | null = species.doOptimalMin;
  let refThresholdLabel = `Safe Min: ${species.doOptimalMin} mg/L`;

  if (activeFilter === 'PH') {
    activeMetricTitle = 'pH Level';
    activeUnit = 'pH';
    activeColor = '#0D9488';
    yMin = 4.0;
    yMax = 10.0;
    yTicks = [4, 6, 8, 10];
    refThresholdVal = species.phOptimalMin;
    refThresholdLabel = `Safe: ${species.phOptimalMin}-${species.phOptimalMax}`;
  } else if (activeFilter === 'AMMONIA') {
    activeMetricTitle = 'Total Ammonia (TAN)';
    activeUnit = 'mg/L';
    activeColor = '#D97706';
    yMin = 0.0;
    yMax = maxNh3Val;
    yTicks = [0, Number((maxNh3Val * 0.33).toFixed(2)), Number((maxNh3Val * 0.66).toFixed(2)), Number(maxNh3Val.toFixed(2))];
    refThresholdVal = 1.0;
    refThresholdLabel = `Safe TAN: < 1.0 mg/L`;
  } else if (activeFilter === 'ALL') {
    activeMetricTitle = 'Combined Water Quality';
    activeUnit = 'Multi-sensor';
    activeColor = '#10B981';
    yMin = 0;
    yMax = 10;
    yTicks = [0, 5, 10];
    refThresholdVal = null;
    refThresholdLabel = '';
  }

  // Build coordinate arrays for all 3 series
  const doCoords = displayPoints.map((p, i) => {
    const val = typeof p.predicted_do === 'number' ? p.predicted_do : (p.predictedDo ?? 5.0);
    const x = pLeft + (i / totalSteps) * innerW;
    const y = normY(val, 0, 10);
    return { x, y, val, p };
  });

  const phCoords = displayPoints.map((p, i) => {
    const val = typeof p.predicted_ph === 'number' ? p.predicted_ph : (p.predictedPh ?? 7.5);
    const x = pLeft + (i / totalSteps) * innerW;
    const y = normY(val, 4.0, 10.0);
    return { x, y, val, p };
  });

  const nh3Coords = displayPoints.map((p, i) => {
    const val = typeof p.predicted_ammonia === 'number' ? p.predicted_ammonia : (p.predictedAmmonia ?? 0.02);
    const x = pLeft + (i / totalSteps) * innerW;
    const y = normY(val, 0, maxNh3Val);
    return { x, y, val, p };
  });

  // Active coordinates based on selected filter
  let primaryCoords = doCoords;
  if (activeFilter === 'PH') primaryCoords = phCoords;
  else if (activeFilter === 'AMMONIA') primaryCoords = nh3Coords;

  const primaryCurvePath = buildSmoothPath(primaryCoords);
  const primaryAreaPath = buildSmoothAreaPath(primaryCoords, pTop + innerH);

  // Reference species threshold line coordinates (like the gray comparison line in user's image)
  const refLineY = refThresholdVal !== null ? normY(refThresholdVal, yMin, yMax) : null;

  // Selected Point details
  const activeIdx = selectedPointIndex !== null && selectedPointIndex < displayPoints.length ? selectedPointIndex : 0;
  const activePred = displayPoints[activeIdx] || displayPoints[0];
  const activePt = primaryCoords[activeIdx] || primaryCoords[0];

  const activePredDo = activePred ? (typeof activePred.predicted_do === 'number' ? activePred.predicted_do : (activePred.predictedDo ?? 0)) : 0;
  const activePredPh = activePred ? (typeof activePred.predicted_ph === 'number' ? activePred.predicted_ph : (activePred.predictedPh ?? 0)) : 0;
  const activePredNh3 = activePred ? (typeof activePred.predicted_ammonia === 'number' ? activePred.predicted_ammonia : (activePred.predictedAmmonia ?? 0)) : 0;
  const activePredTime = activePred ? (activePred.forecast_timestamp || activePred.timestamp) : '';
  const activePredReason = activePred ? (activePred.risk_reason || activePred.riskReason || '') : '';

  let activeDisplayVal = activePredDo.toFixed(1);
  let activeSafeObj = getDoSafeLabel(activePredDo);
  if (activeFilter === 'PH') {
    activeDisplayVal = activePredPh.toFixed(1);
    activeSafeObj = getPhSafeLabel(activePredPh);
  } else if (activeFilter === 'AMMONIA') {
    activeDisplayVal = activePredNh3.toFixed(2);
    const activeToxic = (activePred as any)?.predicted_toxic_nh3 ?? (activePred as any)?.predictedToxicNh3;
    activeSafeObj = getNh3SafeLabel(activePredNh3, activeToxic);
  }

  // Floating Tooltip Pill — always 42px above the dot, never below pTop
  const tooltipText = `${activeDisplayVal} ${activeUnit} • ${activeSafeObj.text}`;
  const pillW = Math.max(110, tooltipText.length * 6.8);
  const pillH = 26;
  const rawPillX = activePt ? activePt.x - pillW / 2 : pLeft;
  const pillX = Math.max(pLeft + 2, Math.min(chartW - pRight - pillW - 2, rawPillX));
  const pillY = activePt ? Math.max(4, activePt.y - 44) : 4;

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 130 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadData(false)} colors={[Colors.primary]} />}
    >
      {/* ── 1. Top Header ────────────────────────────────────────── */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={onBack} style={styles.backButton} activeOpacity={0.75}>
            <ArrowLeft size={22} color={Colors.textPrimary} />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>24-Hour Water Forecast</Text>
            <Text style={styles.pondSubName}>{pond.name} • {speciesLabel}</Text>
          </View>

          <TouchableOpacity
            style={styles.forceRefreshBtn}
            onPress={() => loadData(true)}
            activeOpacity={0.75}
            disabled={forceRefreshing}
          >
            {forceRefreshing ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <RefreshCw size={18} color={Colors.primary} />
            )}
          </TouchableOpacity>
        </View>

        {/* 24-Hour Validity Banner */}
        <View style={styles.scheduleBanner}>
          <Clock size={13} color={Colors.primary} />
          <Text style={styles.scheduleBannerText}>
            Generated: {formatLocalTime(genTimeStr)} • Valid until: {formatLocalTime(expTimeStr)}
          </Text>
        </View>
      </View>

      <View style={styles.body}>
        {/* ── 2. Insufficient History Notice ─────────────────────── */}
        {!isReliable ? (
          <View style={styles.insufficientCard}>
            <View style={styles.insufficientHeader}>
              <AlertTriangle size={24} color={Colors.warning} />
              <Text style={styles.insufficientTitle}>Insufficient Historical Data</Text>
            </View>
            <Text style={styles.insufficientBody}>
              {forecastData?.unreliable_reason ||
                `PondGuard AI requires at least 4 real sensor readings to accurately model 24-hour cycles for ${speciesLabel}. Once your sensor transmits enough data, predictions will automatically begin without fabricating values.`}
            </Text>

            {currentReading && (
              <View style={styles.refBox}>
                <Text style={styles.refBoxTitle}>Latest Current Readings (Reference):</Text>
                <View style={styles.refRow}>
                  <Text style={styles.refItem}>
                    pH: {((currentReading as any)?.ph != null ? Number((currentReading as any).ph).toFixed(1) : '--')}
                  </Text>
                  <Text style={styles.refItem}>
                    DO: {((currentReading as any)?.doMgL != null
                      ? Number((currentReading as any).doMgL).toFixed(1) + ' mg/L'
                      : (currentReading as any)?.do_mg_l != null
                        ? Number((currentReading as any).do_mg_l).toFixed(1) + ' mg/L'
                        : '--')}
                  </Text>
                  <Text style={styles.refItem}>
                    NH₃: {((currentReading as any)?.ammoniaMgL != null
                      ? Number((currentReading as any).ammoniaMgL).toFixed(2) + ' mg/L'
                      : (currentReading as any)?.ammonia_mg_l != null
                        ? Number((currentReading as any).ammonia_mg_l).toFixed(2) + ' mg/L'
                        : '--')}
                  </Text>
                </View>
              </View>
            )}
          </View>
        ) : (
          <>
            {/* ── 2b. AI Water Quality Score (WQI) ─────────── */}
            {(forecastData?.water_quality_score !== undefined || forecastData?.waterQualityScore !== undefined) && (
              <View style={styles.wqiScoreCard}>
                <View style={styles.wqiScoreLeft}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Sparkles size={16} color={Colors.primary} />
                    <Text style={styles.wqiScoreLabel}>AI Water Quality Index</Text>
                  </View>
                  <Text style={styles.wqiScoreDesc}>
                    Continuous biological safety index (DO 50%, pH 25%, NH₃ 25%)
                  </Text>
                </View>
                <View style={styles.wqiScoreRight}>
                  <Text style={styles.wqiScoreNumber}>
                    {forecastData?.water_quality_score ?? forecastData?.waterQualityScore}%
                  </Text>
                  <View
                    style={[
                      styles.wqiScoreBadge,
                      {
                        backgroundColor:
                          ((forecastData?.water_quality_grade || forecastData?.waterQualityGrade) === 'Excellent' ||
                           (forecastData?.water_quality_grade || forecastData?.waterQualityGrade) === 'Good')
                            ? Colors.goodBg
                            : (forecastData?.water_quality_grade || forecastData?.waterQualityGrade) === 'Fair'
                              ? Colors.warningBg
                              : Colors.criticalBg,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.wqiScoreBadgeText,
                        {
                          color:
                            ((forecastData?.water_quality_grade || forecastData?.waterQualityGrade) === 'Excellent' ||
                             (forecastData?.water_quality_grade || forecastData?.waterQualityGrade) === 'Good')
                              ? Colors.good
                              : (forecastData?.water_quality_grade || forecastData?.waterQualityGrade) === 'Fair'
                                ? Colors.warning
                                : Colors.critical,
                        },
                      ]}
                    >
                      {forecastData?.water_quality_grade || forecastData?.waterQualityGrade || 'Safe'}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* ── 3. AI Farmer Action Plan & Confidence Card ─────────── */}
            <View style={styles.actionPlanCard}>
              <View style={styles.actionPlanHeader}>
                <View style={styles.actionPlanTitleRow}>
                  <Sparkles size={18} color="#0D9488" />
                  <Text style={styles.actionPlanTitle}>AI Action Plan for {speciesLabel}</Text>
                </View>
                <View style={[styles.confidencePill, getConfidenceStyle(confLabel)]}>
                  <Text style={[styles.confidencePillText, getConfidenceTextStyle(confLabel)]}>{confLabel}</Text>
                </View>
              </View>

              {forecastData?.farmer_summary && (
                <View style={styles.summaryBox}>
                  <Text style={styles.summaryText}>{forecastData.farmer_summary}</Text>
                </View>
              )}

              {confExpl ? (
                <View style={styles.confExplBox}>
                  <Info size={13} color="#475569" />
                  <Text style={styles.confExplText}>{confExpl}</Text>
                </View>
              ) : null}

              {forecastData?.farmer_advice && (
                <View style={styles.actionItemsList}>
                  <View style={styles.actionItemRow}>
                    <View style={[styles.actionIconBubble, { backgroundColor: '#EBF5FF' }]}>
                      <Wind size={16} color="#1677E8" />
                    </View>
                    <View style={styles.actionContent}>
                      <Text style={styles.actionItemTitle}>Aeration Guidance</Text>
                      <Text style={styles.actionItemBody}>{forecastData.farmer_advice.aeration}</Text>
                    </View>
                  </View>

                  <View style={styles.actionItemRow}>
                    <View style={[styles.actionIconBubble, { backgroundColor: '#FEF3C7' }]}>
                      <Droplets size={16} color="#D97706" />
                    </View>
                    <View style={styles.actionContent}>
                      <Text style={styles.actionItemTitle}>Feeding Adjustment</Text>
                      <Text style={styles.actionItemBody}>{forecastData.farmer_advice.feeding}</Text>
                    </View>
                  </View>

                  <View style={styles.actionItemRow}>
                    <View style={[styles.actionIconBubble, { backgroundColor: '#F0FDF4' }]}>
                      <ShieldAlert size={16} color="#10B981" />
                    </View>
                    <View style={styles.actionContent}>
                      <Text style={styles.actionItemTitle}>Water Quality Care</Text>
                      <Text style={styles.actionItemBody}>{forecastData.farmer_advice.water_treatment}</Text>
                    </View>
                  </View>
                </View>
              )}
            </View>

            {/* ── 4. Clean Analytics Chart (Matching User Reference) ─── */}
            <View style={styles.chartCard}>
              {/* Card Top: Title & Value Highlight */}
              <View style={styles.chartCardTop}>
                <View>
                  <Text style={styles.chartMetricTitle}>{activeMetricTitle}</Text>
                  <View style={styles.valueHighlightRow}>
                    <Text style={[styles.valueHighlightNumber, { color: activeColor }]}>
                      {activeDisplayVal} <Text style={styles.valueHighlightUnit}>{activeUnit}</Text>
                    </Text>
                    <View style={[styles.statusMiniPill, { backgroundColor: activeSafeObj.color === Colors.good ? '#ECFDF5' : activeSafeObj.color === Colors.warning ? '#FFFBEB' : '#FEF2F2' }]}>
                      <Text style={[styles.statusMiniPillText, { color: activeSafeObj.color }]}>
                        {activeSafeObj.text}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.selectedTimeSub}>
                    At +{activePred.hours_ahead || activePred.hoursAhead || 0}h • {formatHourOnly(activePredTime) || 'Selected Hour'}
                  </Text>
                </View>

                {/* Filter Selector Buttons */}
                <View style={styles.filterTabsWrap}>
                  <TouchableOpacity
                    style={[styles.filterTabBtn, activeFilter === 'DO' && { backgroundColor: '#10B981', borderColor: '#10B981' }]}
                    onPress={() => setActiveFilter('DO')}
                  >
                    <Text style={[styles.filterTabBtnText, activeFilter === 'DO' && styles.filterTabBtnTextActive]}>DO</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.filterTabBtn, activeFilter === 'PH' && { backgroundColor: '#0D9488', borderColor: '#0D9488' }]}
                    onPress={() => setActiveFilter('PH')}
                  >
                    <Text style={[styles.filterTabBtnText, activeFilter === 'PH' && styles.filterTabBtnTextActive]}>pH</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.filterTabBtn, activeFilter === 'AMMONIA' && { backgroundColor: '#D97706', borderColor: '#D97706' }]}
                    onPress={() => setActiveFilter('AMMONIA')}
                  >
                    <Text style={[styles.filterTabBtnText, activeFilter === 'AMMONIA' && styles.filterTabBtnTextActive]}>NH₃</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.filterTabBtn, activeFilter === 'ALL' && { backgroundColor: '#0F172A', borderColor: '#0F172A' }]}
                    onPress={() => setActiveFilter('ALL')}
                  >
                    <Text style={[styles.filterTabBtnText, activeFilter === 'ALL' && styles.filterTabBtnTextActive]}>All</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* SVG Canvas with Curved Gradient Line and Floating Tooltip */}
              <View style={styles.svgWrap}>
                <Svg width={chartW} height={chartH}>
                  <Defs>
                    {/* Area fill gradient matching user's image */}
                    <LinearGradient id="primaryAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0%" stopColor={activeColor} stopOpacity={0.28} />
                      <Stop offset="100%" stopColor={activeColor} stopOpacity={0.01} />
                    </LinearGradient>
                  </Defs>

                  {/* Horizontal Dashed Gridlines across Y-axis */}
                  {yTicks.map((tickVal, i) => {
                    const y = normY(tickVal, yMin, yMax);
                    return (
                      <G key={i}>
                        <Line
                          x1={pLeft}
                          y1={y}
                          x2={pLeft + innerW}
                          y2={y}
                          stroke="#E2E8F0"
                          strokeWidth={1}
                          strokeDasharray="4,4"
                        />
                        <SvgText
                          x={pLeft - 6}
                          y={y + 3.5}
                          fontSize="9"
                          fill="#94A3B8"
                          textAnchor="end"
                          fontWeight="600"
                        >
                          {tickVal}
                        </SvgText>
                      </G>
                    );
                  })}

                  {/* Reference Threshold Comparison Line (like the gray "Old company" line in image) */}
                  {refLineY !== null && activeFilter !== 'ALL' ? (
                    <Line
                      x1={pLeft}
                      y1={refLineY}
                      x2={pLeft + innerW}
                      y2={refLineY}
                      stroke="#94A3B8"
                      strokeWidth={1.5}
                      strokeDasharray="6,4"
                    />
                  ) : null}

                  {/* Multi-series mode paths */}
                  {activeFilter === 'ALL' ? (
                    <>
                      <Path d={buildSmoothPath(doCoords)} fill="none" stroke="#10B981" strokeWidth={2.5} />
                      <Path d={buildSmoothPath(phCoords)} fill="none" stroke="#0D9488" strokeWidth={2.5} />
                      <Path d={buildSmoothPath(nh3Coords)} fill="none" stroke="#D97706" strokeWidth={2.5} />
                    </>
                  ) : (
                    <>
                      {/* Gradient Area Fill under smooth curve */}
                      <Path d={primaryAreaPath} fill="url(#primaryAreaGrad)" />
                      {/* Smooth Foreground Curve */}
                      <Path d={primaryCurvePath} fill="none" stroke={activeColor} strokeWidth={2.8} />
                    </>
                  )}

                  {/* Chart.js Style Vertical Crosshair Cursor Line */}
                  {activePt && (
                    <Line
                      x1={activePt.x}
                      y1={pTop}
                      x2={activePt.x}
                      y2={pTop + innerH}
                      stroke="#94A3B8"
                      strokeWidth={1.2}
                      strokeDasharray="3,3"
                    />
                  )}

                  {/* Interactive Touch Target & Points along Curve */}
                  {primaryCoords.map((pt, idx) => {
                    const isSelected = activeIdx === idx;
                    return (
                      <Circle
                        key={idx}
                        cx={pt.x}
                        cy={pt.y}
                        r={isSelected ? 6 : 3.5}
                        fill={isSelected ? '#FFFFFF' : activeColor}
                        stroke={activeColor}
                        strokeWidth={isSelected ? 3 : 1}
                        onPress={() => setSelectedPointIndex(idx)}
                      />
                    );
                  })}

                  {/* Floating Dark Tooltip Pill (Chart.js Modern Style) */}
                  {activePt && (
                    <G>
                      {/* Tooltip connector tick line */}
                      <Line
                        x1={activePt.x}
                        y1={pillY + pillH}
                        x2={activePt.x}
                        y2={activePt.y - 7}
                        stroke="#0F172A"
                        strokeWidth={1.5}
                      />
                      {/* Dark rounded box with shadow styling */}
                      <Rect
                        x={pillX}
                        y={pillY}
                        width={pillW}
                        height={pillH}
                        rx={7}
                        fill="#0F172A"
                      />
                      {/* Tooltip metric text */}
                      <SvgText
                        x={pillX + pillW / 2}
                        y={pillY + 17}
                        fontSize="11"
                        fill="#FFFFFF"
                        textAnchor="middle"
                        fontWeight="700"
                      >
                        {tooltipText}
                      </SvgText>
                      {/* High-visibility glowing crosshair dot */}
                      <Circle
                        cx={activePt.x}
                        cy={activePt.y}
                        r={6.5}
                        fill="#FFFFFF"
                        stroke={activeColor}
                        strokeWidth={3}
                      />
                    </G>
                  )}

                  {/* Bottom X-Axis Time Labels */}
                  {[0, 6, 12, 18, Math.min(23, displayPoints.length - 1)].map((idx) => {
                    const pt = displayPoints[idx];
                    if (!pt) return null;
                    const x = pLeft + (idx / totalSteps) * innerW;
                    const hourLabel = idx === 0 ? 'Now' : formatHourOnly(pt.forecast_timestamp || pt.timestamp);
                    return (
                      <SvgText
                        key={idx}
                        x={x}
                        y={chartH - 6}
                        fontSize="9.5"
                        fill="#64748B"
                        textAnchor="middle"
                        fontWeight="600"
                      >
                        {hourLabel}
                      </SvgText>
                    );
                  })}
                </Svg>
              </View>

              {/* Bottom Clean Legend (Matching user's reference image) */}
              <View style={styles.chartLegendRow}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDash, { backgroundColor: activeColor }]} />
                  <Text style={styles.legendItemText}>
                    {activeFilter === 'ALL' ? 'DO Trend' : `Predicted ${activeMetricTitle}`}
                  </Text>
                </View>

                {refThresholdLabel ? (
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDash, { backgroundColor: '#94A3B8' }]} />
                    <Text style={styles.legendItemText}>{refThresholdLabel}</Text>
                  </View>
                ) : null}

                {activeFilter === 'ALL' ? (
                  <>
                    <View style={styles.legendItem}>
                      <View style={[styles.legendDash, { backgroundColor: '#0D9488' }]} />
                      <Text style={styles.legendItemText}>pH Trend</Text>
                    </View>
                    <View style={styles.legendItem}>
                      <View style={[styles.legendDash, { backgroundColor: '#D97706' }]} />
                      <Text style={styles.legendItemText}>NH₃ Trend</Text>
                    </View>
                  </>
                ) : null}
              </View>

              {/* Quick-Jump Hour Selector (Chart.js Interactive Control) */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.quickHourScroll}
                contentContainerStyle={styles.quickHourContent}
              >
                {[0, 2, 4, 6, 8, 12, 16, 20, Math.min(23, displayPoints.length - 1)].map((idx) => {
                  const pt = displayPoints[idx];
                  if (!pt) return null;
                  const isSel = activeIdx === idx;
                  const label = idx === 0 ? 'Now' : `+${pt.hours_ahead || pt.hoursAhead || idx}h`;
                  return (
                    <TouchableOpacity
                      key={idx}
                      style={[styles.quickHourPill, isSel && { backgroundColor: activeColor, borderColor: activeColor }]}
                      onPress={() => setSelectedPointIndex(idx)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.quickHourPillText, isSel && { color: '#FFFFFF', fontWeight: '700' }]}>
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Reason Explanation if present */}
              {activePredReason ? (
                <View style={styles.chartReasonBox}>
                  <Text style={styles.chartReasonText}>• {activePredReason}</Text>
                </View>
              ) : null}
            </View>

            {/* ── 5. Expandable 24-Hour Forecast Timeline Table ─────── */}
            <View style={styles.card}>
              <TouchableOpacity
                style={styles.tableToggleHeader}
                onPress={() => setTableExpanded(!tableExpanded)}
                activeOpacity={0.8}
              >
                <View>
                  <Text style={styles.cardTitle}>Hourly Prediction Timeline</Text>
                  <Text style={styles.cardSub}>Tap to view tabulated forecast points</Text>
                </View>
                {tableExpanded ? <ChevronUp size={20} color={Colors.textSecondary} /> : <ChevronDown size={20} color={Colors.textSecondary} />}
              </TouchableOpacity>

              {tableExpanded && (
                <View style={styles.tableContainer}>
                  <View style={styles.tableHeaderRow}>
                    <Text style={[styles.thCell, { flex: 1.4 }]}>Time</Text>
                    <Text style={[styles.thCell, { flex: 1 }]}>DO</Text>
                    <Text style={[styles.thCell, { flex: 1 }]}>pH</Text>
                    <Text style={[styles.thCell, { flex: 1.1 }]}>Ammonia</Text>
                    <Text style={[styles.thCell, { flex: 1.2 }]}>Condition</Text>
                  </View>

                  {displayPoints.filter((_, idx) => idx % 3 === 0 || idx === displayPoints.length - 1).map((item, idx) => {
                    const doVal = typeof item.predicted_do === 'number' ? item.predicted_do : (item.predictedDo ?? 0);
                    const phVal = typeof item.predicted_ph === 'number' ? item.predicted_ph : (item.predictedPh ?? 0);
                    const nh3Val = typeof item.predicted_ammonia === 'number' ? item.predicted_ammonia : (item.predictedAmmonia ?? 0);
                    const toxicNh3 = typeof item.predicted_toxic_nh3 === 'number' ? item.predicted_toxic_nh3 : (item.predictedToxicNh3 ?? 0);

                    // Use backend ML risk level if available (it applies the full biological Emerson formula)
                    const backendRisk = item.risk_level || item.riskLevel;
                    let isCrit = backendRisk === 'CRITICAL';
                    let isWarn = backendRisk === 'WARNING';

                    // Fallback to local parameter checks if risk_level is omitted
                    if (!backendRisk) {
                      const isToxicCrit = toxicNh3 > 0 ? toxicNh3 > species.nh3Critical : nh3Val > 2.0;
                      const isToxicWarn = toxicNh3 > 0 ? toxicNh3 > species.nh3Warning : nh3Val > 1.0;
                      isCrit = doVal < species.doCritHypoxia || phVal < species.phCritLow || phVal > species.phCritHigh || isToxicCrit;
                      isWarn = !isCrit && (doVal < species.doWarning || phVal < species.phOptimalMin || phVal > species.phOptimalMax || isToxicWarn);
                    }

                    return (
                      <View key={idx} style={[styles.tableRow, idx % 2 === 1 && styles.tableRowAlt]}>
                        <Text style={[styles.tdCell, { flex: 1.4, fontWeight: '600' }]}>
                          +{item.hours_ahead || item.hoursAhead || 0}h ({formatHourOnly(item.forecast_timestamp || item.timestamp)})
                        </Text>
                        <Text style={[styles.tdCell, { flex: 1, color: '#10B981' }]}>{doVal.toFixed(1)}</Text>
                        <Text style={[styles.tdCell, { flex: 1, color: '#0D9488' }]}>{phVal.toFixed(1)}</Text>
                        <Text style={[styles.tdCell, { flex: 1.1, color: '#D97706' }]}>{nh3Val.toFixed(2)}</Text>
                        <View style={[styles.statusMiniBadge, { flex: 1.2, backgroundColor: isCrit ? Colors.criticalBg : isWarn ? Colors.warningBg : Colors.goodBg }]}>
                          <Text style={[styles.statusMiniText, { color: isCrit ? Colors.critical : isWarn ? Colors.warning : Colors.good }]}>
                            {isCrit ? 'Danger' : isWarn ? 'Watch' : 'Safe'}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>

            {/* ── 6. Multi-Horizon AI Validation & Model Card ─────── */}
            <View style={styles.card}>
              <View style={styles.guideHeader}>
                <Cpu size={18} color={Colors.primary} />
                <Text style={styles.cardTitle}>Forecast Confidence & Evaluation</Text>
              </View>
              <Text style={styles.modelMetaText}>
                Engine: {forecastData?.calculation_source?.replace(/_/g, ' ') || 'RandomForest Regressor'} • Version {forecastData?.modelVersion || '2.1.0'}
              </Text>

              <View style={styles.horizonGrid}>
                {['1h', '6h', '12h', '24h'].map((hKey) => {
                  const m = forecastData?.multi_horizon_metrics?.[hKey];
                  return (
                    <View key={hKey} style={styles.horizonCell}>
                      <Text style={styles.horizonKey}>+{hKey} Horizon</Text>
                      <Text style={styles.horizonVal}>
                        {m?.do_rmse != null ? `DO RMSE ±${m.do_rmse.toFixed(2)}` : 'Species Tol.'}
                      </Text>
                      <Text style={styles.horizonStatus}>
                        {m?.status || 'Baseline'}
                      </Text>
                    </View>
                  );
                })}
              </View>
              <Text style={styles.horizonFootnote}>
                PondGuard AI uses honest chronological cross-validation. To reach verified ≥90% confidence on full 24-hour horizons, the ESP32 sensor node should maintain continuous telemetry for at least 48 hours.
              </Text>
            </View>

            {/* ── 7. Farmer Guide: What Do These Sensors Measure? ─── */}
            <View style={styles.card}>
              <View style={styles.guideHeader}>
                <Info size={18} color={Colors.primary} />
                <Text style={styles.cardTitle}>Farmer Water Guide for {speciesLabel}</Text>
              </View>

              <View style={styles.guideItem}>
                <Text style={styles.guideName}>Dissolved Oxygen (DO):</Text>
                <Text style={styles.guideDesc}>
                  The air fish breathe in the water. Keep above {species.doOptimalMin} mg/L. Aerate immediately if it drops below {species.doCritHypoxia} mg/L.
                </Text>
              </View>

              <View style={styles.guideItem}>
                <Text style={styles.guideName}>pH Level:</Text>
                <Text style={styles.guideDesc}>
                  Measures how sweet or acidic water is. Safe range for {speciesLabel} is {species.phOptimalMin} to {species.phOptimalMax}. Add lime (apog) if acidic.
                </Text>
              </View>

              <View style={styles.guideItem}>
                <Text style={styles.guideName}>Ammonia (NH₃):</Text>
                <Text style={styles.guideDesc}>
                  Waste from fish and uneaten feed. Keep below {species.nh3Critical} mg/L. Stop feeding and change water if elevated.
                </Text>
              </View>
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    padding: 6,
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  pondSubName: {
    fontSize: 12,
    color: Colors.primary,
    fontWeight: '600',
    marginTop: 2,
  },
  forceRefreshBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
  },
  scheduleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 10,
  },
  scheduleBannerText: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '500',
    flex: 1,
  },
  body: {
    padding: 14,
    paddingTop: 16,
    gap: 14,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  wqiScoreCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  wqiScoreLeft: {
    flex: 1,
    paddingRight: 12,
  },
  wqiScoreLabel: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: '#0369A1',
  },
  wqiScoreDesc: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 15,
  },
  wqiScoreRight: {
    alignItems: 'center',
    gap: 4,
  },
  wqiScoreNumber: {
    fontFamily: Fonts.bold,
    fontSize: 22,
    color: Colors.textPrimary,
  },
  wqiScoreBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  wqiScoreBadgeText: {
    fontFamily: Fonts.bold,
    fontSize: 11,
  },
  chartCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  chartCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  chartMetricTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  valueHighlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  valueHighlightNumber: {
    fontSize: 24,
    fontWeight: '800',
  },
  valueHighlightUnit: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  selectedTimeSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },
  statusMiniPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusMiniPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  filterTabsWrap: {
    flexDirection: 'row',
    gap: 4,
    backgroundColor: '#F1F5F9',
    padding: 3,
    borderRadius: 10,
  },
  filterTabBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  filterTabBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  filterTabBtnTextActive: {
    color: '#FFFFFF',
  },
  chartLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDash: {
    width: 14,
    height: 3,
    borderRadius: 1.5,
  },
  legendItemText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  chartReasonBox: {
    backgroundColor: '#F8FAFC',
    padding: 8,
    borderRadius: 8,
    marginTop: 8,
  },
  chartReasonText: {
    fontSize: 11,
    color: '#334155',
    lineHeight: 15,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  cardSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  actionPlanCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#99F6E4',
    shadowColor: '#0D9488',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  actionPlanHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
    flexWrap: 'wrap',
    gap: 6,
  },
  actionPlanTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    flex: 1,
  },
  actionPlanTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F766E',
    flexShrink: 1,
  },
  confidencePill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    maxWidth: 140,
    flexShrink: 0,
  },
  confidencePillText: {
    fontSize: 10,
    fontWeight: '700',
    flexWrap: 'wrap',
  },
  summaryBox: {
    backgroundColor: '#F0FDFA',
    padding: 12,
    borderRadius: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#0D9488',
    marginBottom: 10,
  },
  summaryText: {
    fontSize: 13,
    color: '#134E4A',
    lineHeight: 18,
    fontWeight: '600',
  },
  confExplBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  confExplText: {
    fontSize: 11,
    color: '#475569',
    lineHeight: 16,
    flex: 1,
  },
  actionItemsList: {
    gap: 10,
  },
  actionItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  actionIconBubble: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  actionContent: {
    flex: 1,
  },
  actionItemTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  actionItemBody: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 17,
    marginTop: 1,
  },
  svgWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
  },
  insufficientCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1.5,
    borderColor: '#FCD34D',
    borderRadius: 16,
    padding: 16,
  },
  insufficientHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  insufficientTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#92400E',
  },
  insufficientBody: {
    fontSize: 13,
    color: '#78350F',
    lineHeight: 19,
  },
  refBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  refBoxTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  refRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  refItem: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },
  tableToggleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tableContainer: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 8,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  thCell: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  tableRowAlt: {
    backgroundColor: '#F8FAFC',
  },
  tdCell: {
    fontSize: 11,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  statusMiniBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    alignItems: 'center',
  },
  statusMiniText: {
    fontSize: 10,
    fontWeight: '700',
  },
  modelMetaText: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
    marginBottom: 10,
  },
  horizonGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 8,
  },
  horizonCell: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  horizonKey: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  horizonVal: {
    fontSize: 9,
    color: Colors.primary,
    fontWeight: '600',
    marginTop: 2,
  },
  horizonStatus: {
    fontSize: 8,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },
  horizonFootnote: {
    fontSize: 11,
    color: '#64748B',
    lineHeight: 16,
    marginTop: 4,
  },
  guideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  guideItem: {
    marginTop: 8,
  },
  guideName: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  guideDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 17,
    marginTop: 2,
  },
  quickHourScroll: {
    marginVertical: 10,
  },
  quickHourContent: {
    gap: 6,
    paddingHorizontal: 4,
  },
  quickHourPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickHourPillText: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
});

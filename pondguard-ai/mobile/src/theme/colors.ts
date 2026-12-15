// PondGuard AI Design System Color Palette
// Inspired by IoT Water-Quality Dashboard reference

export const Colors = {
  // Brand Aqua Palette (Official Specification)
  primary: '#20B8D4',          // Primary Aqua Blue
  primaryDark: '#1796AD',      // Deep Aqua
  secondaryAqua: '#62D8E8',    // Secondary Aqua Glow
  primaryLight: '#E8F8FA',     // Soft Aqua Tint
  primaryMuted: '#62D8E8',     // Sky Cyan
  
  // Backgrounds & Surfaces
  backgroundLight: '#F4F7F9',  // Background Light
  surfaceLight: '#FFFFFF',     // Surface Light
  backgroundDark: '#151B22',   // Background Dark
  surfaceDark: '#202832',      // Surface Dark
  borderLight: '#E5EBEF',      // Border Light
  
  // Backwards compatibility surfaces
  headerDark: '#151B22',       // Dark Slate Header
  headerDarker: '#0D1117',
  background: '#F4F7F9',       // Clean Canvas
  card: '#FFFFFF',             // Surface Card
  cardElevated: '#FFFFFF',
  surfaceSubtle: '#F4F7F9',
  surfaceAqua: '#E8F8FA',
  border: '#E5EBEF',
  borderActive: '#20B8D4',
  
  // Water Telemetry Colors
  doCyan: '#20B8D4',           // Dissolved Oxygen
  phTeal: '#0D9488',           // pH Level
  ammoniaAmber: '#F5A623',     // Ammonia / TAN
  tempOrange: '#EA580C',       // Temperature
  
  // Status Indicator Accents (Good, Warning, Critical)
  success: '#28B87A',          // Success Green
  good: '#28B87A',             // Good / Healthy Green
  goodBg: '#E8F8F0',
  warning: '#F5A623',          // Warning Amber / Orange
  warningBg: '#FEF6E9',
  critical: '#F04452',         // Critical Danger Red
  criticalBg: '#FDECEE',
  danger: '#F04452',
  offline: '#84929E',          // Muted Offline Slate
  offlineBg: '#EEF2F5',

  // Legacy mappings for backward compatibility
  successLight: '#E8F8F0',
  warningLight: '#FEF6E9',
  dangerLight: '#FDECEE',
  teal: '#0D9488',
  tealLight: '#CCFBF1',
  solar: '#F5A623',
  battery: '#28B87A',
  batteryLow: '#F04452',
  
  // Typography — High Contrast Palette for Maximum Sunlight & Low-Vision Legibility
  primaryText: '#0F172A',      // Slate-900 (Deep, high contrast)
  secondaryText: '#334155',    // Slate-700 (> 8:1 contrast ratio)
  textPrimary: '#0F172A',      // Slate-900 (Crisp on white)
  textSecondary: '#334155',    // Slate-700 (Clear secondary text)
  textMuted: '#475569',        // Slate-600 (High contrast sub-labels)
  textLight: '#64748B',        // Slate-500 (Clean tertiary info)
  textWhite: '#FFFFFF',
  textWhiteMuted: 'rgba(255, 255, 255, 0.92)',

  // Simulation & Hardware Tags
  simulatedTagBg: '#FEF6E9',
  simulatedTagText: '#C07D10',
  simulatedBorder: '#FDE68A',
  hardwareTagBg: '#E8F8FA',
  hardwareTagText: '#1796AD',
  hardwareBorder: '#BAE6FD',

  // Aqua Theme Elements
  aquaGlow: 'rgba(32, 184, 212, 0.25)',
  aquaBorder: 'rgba(32, 184, 212, 0.22)',
  aquaBubble: '#E8F8FA',
};

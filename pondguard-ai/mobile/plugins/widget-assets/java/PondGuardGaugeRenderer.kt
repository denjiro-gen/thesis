package com.pondguard.ai

import android.content.Context
import android.graphics.*
import android.util.Log

/**
 * PondGuardGaugeRenderer
 *
 * Pixel-perfect circular gauge renderer matching the official PondGuard AI design.
 * Generates transparent PNG bitmaps with:
 * - Circular track & progress arc
 * - Center values (Parameter, Reading, Unit)
 * - Status pill (Good, Warning, Critical)
 * - Configured range limits ("Range: 4 - 8 mg/L", etc.)
 *
 * Uses genuine Poppins typography loaded from assets.
 */
object PondGuardGaugeRenderer {

    private const val TAG = "PondGuardGaugeRenderer"

    // Theme Colors (Clean Light Theme)
    private const val COLOR_TRACK      = 0xFFE5EBF2.toInt()   // Subtle light gray/blue track
    private const val COLOR_TEXT_NAVY  = 0xFF0F172A.toInt()   // Big bold reading (#0F172A / #102A43)
    private const val COLOR_TEXT_MUTED = 0xFF8C9BAE.toInt()   // Labels and units

    // Status Colors (Matching Design Guide)
    private const val COLOR_BLUE_PRIMARY = 0xFF1677E8.toInt() // Good / Optimal Blue
    private const val COLOR_WARNING      = 0xFFF5A623.toInt() // Amber / Warning
    private const val COLOR_CRITICAL     = 0xFFF04452.toInt() // Red / Critical
    private const val COLOR_OFFLINE      = 0xFF8C9BAE.toInt() // Muted Gray

    // Pill Backgrounds
    private const val PILL_BG_GOOD     = 0xFFE8F2FE.toInt()
    private const val PILL_BG_WARN     = 0xFFFEF3C7.toInt()
    private const val PILL_BG_CRIT     = 0xFFFEE2E2.toInt()
    private const val PILL_BG_OFFLINE  = 0xFFF1F5F9.toInt()

    // Pill Text Colors
    private const val PILL_TXT_GOOD    = 0xFF1677E8.toInt()
    private const val PILL_TXT_WARN    = 0xFFD97706.toInt()
    private const val PILL_TXT_CRIT    = 0xFFDC2626.toInt()
    private const val PILL_TXT_OFFLINE = 0xFF64748B.toInt()

    // Cached Typefaces for Poppins
    private var fontBold: Typeface? = null
    private var fontSemiBold: Typeface? = null
    private var fontMedium: Typeface? = null
    private var fontRegular: Typeface? = null
    private var fontsLoaded = false

    private fun loadFonts(context: Context) {
        if (fontsLoaded) return
        try {
            fontBold = Typeface.createFromAsset(context.assets, "fonts/Poppins-Bold.ttf")
            fontSemiBold = Typeface.createFromAsset(context.assets, "fonts/Poppins-SemiBold.ttf")
            fontMedium = Typeface.createFromAsset(context.assets, "fonts/Poppins-Medium.ttf")
            fontRegular = Typeface.createFromAsset(context.assets, "fonts/Poppins-Regular.ttf")
        } catch (e: Exception) {
            Log.w(TAG, "Poppins fonts could not be loaded: ${e.message}")
            fontBold = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            fontSemiBold = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            fontMedium = Typeface.create(Typeface.DEFAULT, Typeface.NORMAL)
            fontRegular = Typeface.create(Typeface.DEFAULT, Typeface.NORMAL)
        }
        fontsLoaded = true
    }

    enum class GaugeType {
        DO,
        PH,
        NH3,
        POND_HEALTH
    }

    /**
     * Compute normalized arc fraction (0.0 .. 1.0) based on validated sensor scales.
     */
    fun calculateFraction(type: GaugeType, rawVal: Float): Float {
        if (rawVal.isNaN() || rawVal < 0f) return 0.05f
        return when (type) {
            GaugeType.DO -> {
                // DO scale: 0.0 to 12.0 mg/L (target 4 - 8 mg/L is middle range)
                (rawVal / 12.0f).coerceIn(0.05f, 1.0f)
            }
            GaugeType.PH -> {
                // pH scale: 4.0 to 10.0 (target 6.5 - 8.5)
                ((rawVal - 4.0f) / 6.0f).coerceIn(0.05f, 1.0f)
            }
            GaugeType.NH3 -> {
                // NH3 scale: 0.0 to 0.50 mg/L (target < 0.1 mg/L)
                (rawVal / 0.50f).coerceIn(0.05f, 1.0f)
            }
            GaugeType.POND_HEALTH -> {
                (rawVal / 100.0f).coerceIn(0.05f, 1.0f)
            }
        }
    }

    /**
     * Renders standard sensor gauge with:
     * - Circular arc
     * - Parameter label, reading, unit
     * - Rounded status pill
     * - Range guide text
     */
    fun renderSensorGauge(
        context: Context,
        type: GaugeType,
        valueStr: String,
        statusStr: String,
        fraction: Float,
        sizeW: Int = 300,
        sizeH: Int = 390
    ): Bitmap {
        loadFonts(context)

        val bitmap = Bitmap.createBitmap(sizeW, sizeH, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val w = sizeW.toFloat()
        val h = sizeH.toFloat()
        val cx = w / 2f

        // Geometry
        val cy = w * 0.46f
        val radius = w * 0.35f
        val strokeW = w * 0.075f

        val startAngle = 135f
        val totalSweep = 270f
        val progressSweep = (totalSweep * fraction.coerceIn(0.05f, 1f))

        val arcRect = RectF(cx - radius, cy - radius, cx + radius, cy + radius)

        // 1. Background Track Arc
        val trackPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = COLOR_TRACK
            style = Paint.Style.STROKE
            strokeWidth = strokeW
            strokeCap = Paint.Cap.ROUND
        }
        canvas.drawArc(arcRect, startAngle, totalSweep, false, trackPaint)

        // 2. Status Color selection
        val statusNorm = statusStr.trim().lowercase()
        val (arcColor, pillBg, pillTxt) = when {
            statusNorm.contains("good") || statusNorm.contains("optimal") || statusNorm.contains("healthy") ->
                Triple(COLOR_BLUE_PRIMARY, PILL_BG_GOOD, PILL_TXT_GOOD)
            statusNorm.contains("warn") ->
                Triple(COLOR_WARNING, PILL_BG_WARN, PILL_TXT_WARN)
            statusNorm.contains("crit") || statusNorm.contains("danger") ->
                Triple(COLOR_CRITICAL, PILL_BG_CRIT, PILL_TXT_CRIT)
            else ->
                Triple(COLOR_OFFLINE, PILL_BG_OFFLINE, PILL_TXT_OFFLINE)
        }

        // 3. Progress Arc
        val progressPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = arcColor
            style = Paint.Style.STROKE
            strokeWidth = strokeW
            strokeCap = Paint.Cap.ROUND
        }
        canvas.drawArc(arcRect, startAngle, progressSweep, false, progressPaint)

        // 4. Texts inside circle: Parameter Label, Value, Unit
        val (label, unit, rangeText) = when (type) {
            GaugeType.DO -> Triple("DO", "mg/L", "Range: 4 - 8 mg/L")
            GaugeType.PH -> Triple("pH", "pH", "Range: 6.5 - 8.5")
            GaugeType.NH3 -> Triple("NH₃", "mg/L", "Range: < 0.1 mg/L")
            GaugeType.POND_HEALTH -> Triple("HEALTH", "%", "Good Condition")
        }

        // Top label inside gauge
        val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = COLOR_TEXT_MUTED
            typeface = fontMedium ?: Typeface.DEFAULT
            textSize = w * 0.10f
            textAlign = Paint.Align.CENTER
        }
        canvas.drawText(label, cx, cy - (radius * 0.28f), labelPaint)

        // Big Bold value in center
        val valuePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = COLOR_TEXT_NAVY
            typeface = fontBold ?: Typeface.DEFAULT_BOLD
            textSize = if (valueStr.length > 4) w * 0.17f else w * 0.21f
            textAlign = Paint.Align.CENTER
        }
        canvas.drawText(valueStr, cx, cy + (radius * 0.18f), valuePaint)

        // Unit underneath value
        val unitPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = COLOR_TEXT_MUTED
            typeface = fontRegular ?: Typeface.DEFAULT
            textSize = w * 0.082f
            textAlign = Paint.Align.CENTER
        }
        canvas.drawText(unit, cx, cy + (radius * 0.54f), unitPaint)

        // 5. Rounded Status Pill below circle
        val pillTop = cy + radius + (w * 0.08f)
        val pillH = w * 0.14f
        val pillW = w * 0.55f
        val pillRect = RectF(cx - (pillW / 2f), pillTop, cx + (pillW / 2f), pillTop + pillH)

        val pillBgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = pillBg
            style = Paint.Style.FILL
        }
        canvas.drawRoundRect(pillRect, pillH / 2f, pillH / 2f, pillBgPaint)

        val pillTxtPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = pillTxt
            typeface = fontSemiBold ?: Typeface.DEFAULT_BOLD
            textSize = w * 0.085f
            textAlign = Paint.Align.CENTER
        }
        // Center text vertically inside pill
        val pillBaseline = pillTop + (pillH * 0.70f)
        canvas.drawText(statusStr.capitalize(), cx, pillBaseline, pillTxtPaint)

        // 6. Configured Range Guide Text
        val rangePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = COLOR_TEXT_MUTED
            typeface = fontRegular ?: Typeface.DEFAULT
            textSize = w * 0.075f
            textAlign = Paint.Align.CENTER
        }
        val rangeY = pillTop + pillH + (w * 0.14f)
        canvas.drawText(rangeText, cx, rangeY, rangePaint)

        return bitmap
    }

    /**
     * Renders Pond Health Circular Gauge for Small (2x2) Widget
     */
    fun renderHealthGauge(
        context: Context,
        healthScore: Int,
        statusStr: String,
        fraction: Float,
        size: Int = 340
    ): Bitmap {
        loadFonts(context)

        val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val w = size.toFloat()
        val cx = w / 2f
        val cy = w / 2f

        val radius = w * 0.38f
        val strokeW = w * 0.075f

        val startAngle = 135f
        val totalSweep = 270f
        val progressSweep = (totalSweep * fraction.coerceIn(0.05f, 1f))

        val arcRect = RectF(cx - radius, cy - radius, cx + radius, cy + radius)

        // Track
        val trackPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = COLOR_TRACK
            style = Paint.Style.STROKE
            strokeWidth = strokeW
            strokeCap = Paint.Cap.ROUND
        }
        canvas.drawArc(arcRect, startAngle, totalSweep, false, trackPaint)

        // Progress Arc
        val statusNorm = statusStr.trim().lowercase()
        val arcColor = when {
            statusNorm.contains("good") || statusNorm.contains("optimal") || statusNorm.contains("healthy") -> COLOR_BLUE_PRIMARY
            statusNorm.contains("warn") -> COLOR_WARNING
            statusNorm.contains("crit") || statusNorm.contains("danger") -> COLOR_CRITICAL
            else -> COLOR_OFFLINE
        }

        val progressPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = arcColor
            style = Paint.Style.STROKE
            strokeWidth = strokeW
            strokeCap = Paint.Cap.ROUND
        }
        canvas.drawArc(arcRect, startAngle, progressSweep, false, progressPaint)

        // Center Big Percentage: e.g. "85%"
        val percentPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = COLOR_TEXT_NAVY
            typeface = fontBold ?: Typeface.DEFAULT_BOLD
            textSize = w * 0.22f
            textAlign = Paint.Align.CENTER
        }
        canvas.drawText("$healthScore%", cx, cy - (w * 0.02f), percentPaint)

        // Subtitle: "POND HEALTH"
        val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = COLOR_TEXT_MUTED
            typeface = fontSemiBold ?: Typeface.DEFAULT_BOLD
            textSize = w * 0.072f
            textAlign = Paint.Align.CENTER
        }
        canvas.drawText("POND HEALTH", cx, cy + (w * 0.10f), labelPaint)

        // Condition status: e.g. "Good"
        val statusPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = arcColor
            typeface = fontSemiBold ?: Typeface.DEFAULT_BOLD
            textSize = w * 0.082f
            textAlign = Paint.Align.CENTER
        }
        canvas.drawText(statusStr.capitalize(), cx, cy + (w * 0.22f), statusPaint)

        return bitmap
    }

    private fun String.capitalize(): String {
        return this.replaceFirstChar { if (it.isLowerCase()) it.titlecase() else it.toString() }
    }
}

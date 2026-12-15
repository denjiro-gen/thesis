package com.pondguard.ai

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.widget.RemoteViews
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.*
import java.util.concurrent.Executors

/**
 * PondGuardWidgetUpdater
 *
 * Updates all PondGuard AI Android Home Screen Widgets exactly matching the design specification:
 * - Small Widget (2x2): AI Assistant & Health
 * - Medium Widget (4x2): 3 Sensor Gauges + AI Status
 * - Large Widget (4x3): Full Dashboard Overview
 */
object PondGuardWidgetUpdater {

    const val PREFS_NAME = "PondGuardWidget"

    const val KEY_GATEWAY_URL = "gateway_url"
    const val KEY_POND_ID = "pond_id"
    const val KEY_POND_NAME = "pond_name"
    const val KEY_POND_SPECIES = "pond_species"
    const val KEY_PH = "ph"
    const val KEY_DO = "do_val"
    const val KEY_NH3 = "nh3"
    const val KEY_PH_STATUS = "ph_status"
    const val KEY_DO_STATUS = "do_status"
    const val KEY_NH3_STATUS = "nh3_status"
    const val KEY_OVERALL_STATUS = "overall_status"
    const val KEY_POND_HEALTH = "pond_health"
    const val KEY_EXPRESSION = "expression"
    const val KEY_AI_TITLE = "ai_title"
    const val KEY_AI_MESSAGE = "ai_message"
    const val KEY_PREDICTION_TITLE = "prediction_title"
    const val KEY_PREDICTION_CONFIDENCE = "prediction_confidence"
    const val KEY_RECOMMENDED_ACTION = "recommended_action"
    const val KEY_LAST_UPDATED_MS = "last_updated_ms"

    const val ACTION_REFRESH_WIDGET = "com.pondguard.ai.ACTION_REFRESH_WIDGET"
    private const val DEFAULT_GATEWAY_URL = "http://192.168.4.1:8000"
    private val fetchExecutor = Executors.newSingleThreadExecutor()

    /**
     * Fetches the latest reading directly from the Raspberry Pi edge REST API in a background
     * thread and refreshes all active widgets even when the React Native app is closed.
     */
    fun fetchLiveAndRefreshWidgets(context: Context) {
        val appContext = context.applicationContext
        fetchExecutor.execute {
            try {
                val prefs = getSharedPrefs(appContext)
                val baseUrl = (prefs.getString(KEY_GATEWAY_URL, DEFAULT_GATEWAY_URL) ?: DEFAULT_GATEWAY_URL)
                    .trim().trimEnd('/')
                val pondId = prefs.getString(KEY_POND_ID, "") ?: ""

                var readingObj = fetchLatestReadingJson(baseUrl, pondId)
                if (readingObj == null && pondId.isNotEmpty()) {
                    readingObj = fetchLatestReadingJson(baseUrl, "")
                }
                if (readingObj != null) {
                    val doVal = if (readingObj.isNull("do_mg_l")) null else readingObj.optDouble("do_mg_l")
                    val phVal = if (readingObj.isNull("ph")) null else readingObj.optDouble("ph")
                    val nh3Val = if (readingObj.isNull("ammonia_mg_l")) null else readingObj.optDouble("ammonia_mg_l")

                    val doStatus = when {
                        doVal == null || doVal.isNaN() -> "Offline"
                        doVal >= 5.0 -> "Good"
                        doVal >= 3.0 -> "Warning"
                        else -> "Critical"
                    }
                    val phStatus = when {
                        phVal == null || phVal.isNaN() -> "Offline"
                        phVal in 6.5..8.5 -> "Good"
                        phVal in 6.0..9.0 -> "Warning"
                        else -> "Critical"
                    }
                    val nh3Status = when {
                        nh3Val == null || nh3Val.isNaN() -> "Offline"
                        nh3Val <= 0.05 -> "Good"
                        nh3Val <= 0.5 -> "Warning"
                        else -> "Critical"
                    }
                    val overall = when {
                        doStatus == "Offline" && phStatus == "Offline" && nh3Status == "Offline" -> "Offline"
                        doStatus == "Critical" || phStatus == "Critical" || nh3Status == "Critical" -> "Critical"
                        doStatus == "Warning" || phStatus == "Warning" || nh3Status == "Warning" -> "Warning"
                        else -> "Good"
                    }

                    var score = 100
                    if (doVal != null && !doVal.isNaN()) {
                        if (doVal < 3.0) score -= 40 else if (doVal < 5.0) score -= 20
                    }
                    if (phVal != null && !phVal.isNaN()) {
                        if (phVal < 6.0 || phVal > 9.0) score -= 30 else if (phVal < 6.5 || phVal > 8.5) score -= 15
                    }
                    if (nh3Val != null && !nh3Val.isNaN()) {
                        if (nh3Val > 0.5) score -= 30 else if (nh3Val > 0.05) score -= 15
                    }
                    score = score.coerceIn(10, 100)

                    val expr = when (overall) {
                        "Critical" -> "critical"
                        "Warning" -> "worried"
                        "Offline" -> "offline"
                        else -> "happy"
                    }
                    val aiMsg = when (overall) {
                        "Critical" -> "Critical condition detected! Inspect pond aeration immediately."
                        "Warning" -> "Parameters approaching warning threshold. Monitoring closely."
                        "Offline" -> "Waiting for latest sensor telemetry from IoT node."
                        else -> "Great! Your pond conditions are stable and within the optimal range."
                    }

                    val pondName = readingObj.optString("pond_name", "").ifEmpty {
                        prefs.getString(KEY_POND_NAME, "Pond 01") ?: "Pond 01"
                    }
                    val species = readingObj.optString("primary_species", "").ifEmpty {
                        prefs.getString(KEY_POND_SPECIES, "Tilapia") ?: "Tilapia"
                    }

                    prefs.edit().apply {
                        putString(KEY_POND_NAME, pondName)
                        putString(KEY_POND_SPECIES, species)
                        putString(KEY_DO, if (doVal != null && !doVal.isNaN()) String.format(Locale.US, "%.2f", doVal) else "--")
                        putString(KEY_PH, if (phVal != null && !phVal.isNaN()) String.format(Locale.US, "%.2f", phVal) else "--")
                        putString(KEY_NH3, if (nh3Val != null && !nh3Val.isNaN()) String.format(Locale.US, "%.3f", nh3Val) else "--")
                        putString(KEY_DO_STATUS, doStatus)
                        putString(KEY_PH_STATUS, phStatus)
                        putString(KEY_NH3_STATUS, nh3Status)
                        putString(KEY_OVERALL_STATUS, overall)
                        putInt(KEY_POND_HEALTH, score)
                        putString(KEY_EXPRESSION, expr)
                        putString(KEY_AI_MESSAGE, aiMsg)
                        putLong(KEY_LAST_UPDATED_MS, System.currentTimeMillis())
                        apply()
                    }
                }
            } catch (_: Exception) {
                // Keep cached last-known readings intact when Pi is unreachable
            } finally {
                updateAllWidgets(appContext)
            }
        }
    }

    private fun fetchLatestReadingJson(baseUrl: String, pondId: String): JSONObject? {
        val query = if (pondId.isNotEmpty()) {
            "$baseUrl/api/readings?limit=1&pond_id=${URLEncoder.encode(pondId, "UTF-8")}"
        } else {
            "$baseUrl/api/readings?limit=1"
        }
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(query).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 4000
                readTimeout = 4000
            }
            if (conn.responseCode in 200..299) {
                val body = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
                val arr = JSONObject(body).optJSONArray("data")
                if (arr != null && arr.length() > 0) arr.getJSONObject(0) else null
            } else {
                null
            }
        } catch (_: Exception) {
            null
        } finally {
            conn?.disconnect()
        }
    }

    fun updateAllWidgets(context: Context) {
        val appWidgetManager = AppWidgetManager.getInstance(context)

        // 1. Medium Widget (4x2)
        val mediumComp = ComponentName(context, PondQualityWidget::class.java)
        val mediumIds = appWidgetManager.getAppWidgetIds(mediumComp)
        for (id in mediumIds) {
            updateMediumWidget(context, appWidgetManager, id)
        }

        // 2. Small Widget (2x2)
        val smallComp = ComponentName(context, PondSmallWidget::class.java)
        val smallIds = appWidgetManager.getAppWidgetIds(smallComp)
        for (id in smallIds) {
            updateSmallWidget(context, appWidgetManager, id)
        }

        // 3. Large Widget (4x3)
        val largeComp = ComponentName(context, PondLargeWidget::class.java)
        val largeIds = appWidgetManager.getAppWidgetIds(largeComp)
        for (id in largeIds) {
            updateLargeWidget(context, appWidgetManager, id)
        }
    }

    private fun getSharedPrefs(context: Context): SharedPreferences {
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    }

    /**
     * Map pond condition and dynamic expression to Aqua mascot image
     */
    fun getMascotDrawable(status: String, expression: String?): Int {
        val expr = expression?.trim()?.lowercase()
        if (!expr.isNullOrEmpty()) {
            when (expr) {
                "happy", "healthy" -> return R.drawable.aqua_happy
                "worried", "warning" -> return R.drawable.aqua_worried
                "critical", "sad", "alert", "alarmed" -> return R.drawable.aqua_critical
                "offline", "standby", "concerned" -> return R.drawable.aqua_offline
                "neutral", "monitoring" -> return R.drawable.aqua_neutral
            }
        }
        return when (status.trim().lowercase()) {
            "critical", "danger" -> R.drawable.aqua_critical
            "warning" -> R.drawable.aqua_worried
            "offline" -> R.drawable.aqua_offline
            else -> R.drawable.aqua_happy
        }
    }

    private fun getLaunchPendingIntent(context: Context, route: String? = null): PendingIntent {
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            if (route != null) {
                putExtra("widget_route", route)
            }
        }
        return PendingIntent.getActivity(
            context,
            route?.hashCode() ?: 0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun getRefreshPendingIntent(context: Context): PendingIntent {
        val intent = Intent(context, PondQualityWidget::class.java).apply {
            action = ACTION_REFRESH_WIDGET
        }
        return PendingIntent.getBroadcast(
            context,
            999,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    /**
     * SMALL WIDGET (2x2): AI Assistant & Health
     */
    fun updateSmallWidget(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int) {
        val prefs = getSharedPrefs(context)
        val pondName = prefs.getString(KEY_POND_NAME, "Pond 01") ?: "Pond 01"
        val overallStatus = prefs.getString(KEY_OVERALL_STATUS, "Good") ?: "Good"
        val healthScore = prefs.getInt(KEY_POND_HEALTH, 85)
        val expression = prefs.getString(KEY_EXPRESSION, null)
        val aiMessage = prefs.getString(KEY_AI_MESSAGE, "Your pond is looking healthy!") ?: "Your pond is looking healthy!"
        val lastUpdatedMs = prefs.getLong(KEY_LAST_UPDATED_MS, System.currentTimeMillis())

        val views = RemoteViews(context.packageName, R.layout.pond_quality_widget_small)

        // Mascot avatar
        val avatarRes = getMascotDrawable(overallStatus, expression)
        views.setImageViewResource(R.id.widget_ai_avatar, avatarRes)

        // Speech bubble message
        views.setTextViewText(R.id.widget_ai_message, aiMessage)

        // Pond Health Circular Gauge
        val healthFraction = PondGuardGaugeRenderer.calculateFraction(
            PondGuardGaugeRenderer.GaugeType.POND_HEALTH, healthScore.toFloat()
        )
        val healthBitmap = PondGuardGaugeRenderer.renderHealthGauge(
            context, healthScore, overallStatus, healthFraction, 320
        )
        views.setImageViewBitmap(R.id.widget_gauge_health, healthBitmap)

        // Pond Name
        views.setTextViewText(R.id.widget_pond_name, pondName)

        // Footer time
        val timeFmt = SimpleDateFormat("h:mm a", Locale.getDefault())
        val timeStr = timeFmt.format(Date(if (lastUpdatedMs > 0L) lastUpdatedMs else System.currentTimeMillis()))
        views.setTextViewText(R.id.widget_last_updated, timeStr)

        // Online status text
        val isOffline = overallStatus.equals("Offline", ignoreCase = true)
        views.setTextViewText(R.id.widget_online_status, if (isOffline) "Offline" else "Online")
        views.setTextColor(R.id.widget_online_status, if (isOffline) 0xFF8C9BAE.toInt() else 0xFF28B87A.toInt())

        // Tap interactions
        val openAppPI = getLaunchPendingIntent(context)
        views.setOnClickPendingIntent(R.id.widget_root, openAppPI)

        appWidgetManager.updateAppWidget(appWidgetId, views)
    }

    /**
     * MEDIUM WIDGET (4x2): 3 Sensor Gauges + AI Status
     */
    fun updateMediumWidget(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int) {
        val prefs = getSharedPrefs(context)
        val pondName = prefs.getString(KEY_POND_NAME, "Pond 01") ?: "Pond 01"
        val species = prefs.getString(KEY_POND_SPECIES, "Crayfish") ?: "Crayfish"
        val phStr = prefs.getString(KEY_PH, "7.2") ?: "7.2"
        val doStr = prefs.getString(KEY_DO, "5.8") ?: "5.8"
        val nh3Str = prefs.getString(KEY_NH3, "0.02") ?: "0.02"
        val phStatus = prefs.getString(KEY_PH_STATUS, "Good") ?: "Good"
        val doStatus = prefs.getString(KEY_DO_STATUS, "Good") ?: "Good"
        val nh3Status = prefs.getString(KEY_NH3_STATUS, "Good") ?: "Good"
        val overallStatus = prefs.getString(KEY_OVERALL_STATUS, "Good") ?: "Good"
        val expression = prefs.getString(KEY_EXPRESSION, null)
        val aiMessage = prefs.getString(KEY_AI_MESSAGE, "Monitoring your pond. All parameters are normal.") ?: "Monitoring your pond. All parameters are normal."
        val lastUpdatedMs = prefs.getLong(KEY_LAST_UPDATED_MS, System.currentTimeMillis())

        val views = RemoteViews(context.packageName, R.layout.pond_quality_widget)

        // Header Subtitle: "Pond 01 - Crayfish Pond"
        val subtitle = if (pondName.contains("-")) pondName else "$pondName - $species Pond"
        views.setTextViewText(R.id.widget_pond_name, subtitle)

        // Online status
        val isOffline = overallStatus.equals("Offline", ignoreCase = true)
        views.setTextViewText(R.id.widget_online_status, if (isOffline) "Offline" else "Online")
        views.setTextColor(R.id.widget_online_status, if (isOffline) 0xFF8C9BAE.toInt() else 0xFF28B87A.toInt())

        // AI Mascot & Message
        val avatarRes = getMascotDrawable(overallStatus, expression)
        views.setImageViewResource(R.id.widget_ai_avatar, avatarRes)
        views.setTextViewText(R.id.widget_ai_message, aiMessage)

        // Render 3 Circular Gauges with Status Pills & Ranges
        val doVal = doStr.toFloatOrNull() ?: 5.8f
        val phVal = phStr.toFloatOrNull() ?: 7.2f
        val nh3Val = nh3Str.toFloatOrNull() ?: 0.02f

        val doFraction = PondGuardGaugeRenderer.calculateFraction(PondGuardGaugeRenderer.GaugeType.DO, doVal)
        val phFraction = PondGuardGaugeRenderer.calculateFraction(PondGuardGaugeRenderer.GaugeType.PH, phVal)
        val nh3Fraction = PondGuardGaugeRenderer.calculateFraction(PondGuardGaugeRenderer.GaugeType.NH3, nh3Val)

        val doBitmap = PondGuardGaugeRenderer.renderSensorGauge(
            context, PondGuardGaugeRenderer.GaugeType.DO, doStr, doStatus, doFraction, 300, 390
        )
        val phBitmap = PondGuardGaugeRenderer.renderSensorGauge(
            context, PondGuardGaugeRenderer.GaugeType.PH, phStr, phStatus, phFraction, 300, 390
        )
        val nh3Bitmap = PondGuardGaugeRenderer.renderSensorGauge(
            context, PondGuardGaugeRenderer.GaugeType.NH3, nh3Str, nh3Status, nh3Fraction, 300, 390
        )

        views.setImageViewBitmap(R.id.widget_gauge_do, doBitmap)
        views.setImageViewBitmap(R.id.widget_gauge_ph, phBitmap)
        views.setImageViewBitmap(R.id.widget_gauge_nh3, nh3Bitmap)

        // Footer time
        val timeFmt = SimpleDateFormat("h:mm a", Locale.getDefault())
        val timeStr = timeFmt.format(Date(if (lastUpdatedMs > 0L) lastUpdatedMs else System.currentTimeMillis()))
        views.setTextViewText(R.id.widget_last_updated, "Updated: $timeStr")

        // Tap interactions
        val openAppPI = getLaunchPendingIntent(context)
        val refreshPI = getRefreshPendingIntent(context)

        views.setOnClickPendingIntent(R.id.widget_root, openAppPI)
        views.setOnClickPendingIntent(R.id.widget_btn_refresh, refreshPI)
        views.setOnClickPendingIntent(R.id.widget_gauge_do, getLaunchPendingIntent(context, "do"))
        views.setOnClickPendingIntent(R.id.widget_gauge_ph, getLaunchPendingIntent(context, "ph"))
        views.setOnClickPendingIntent(R.id.widget_gauge_nh3, getLaunchPendingIntent(context, "nh3"))

        appWidgetManager.updateAppWidget(appWidgetId, views)
    }

    /**
     * LARGE WIDGET (4x3): Full Dashboard Overview
     */
    fun updateLargeWidget(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int) {
        val prefs = getSharedPrefs(context)
        val pondName = prefs.getString(KEY_POND_NAME, "Pond 01") ?: "Pond 01"
        val species = prefs.getString(KEY_POND_SPECIES, "Crayfish") ?: "Crayfish"
        val phStr = prefs.getString(KEY_PH, "7.2") ?: "7.2"
        val doStr = prefs.getString(KEY_DO, "5.8") ?: "5.8"
        val nh3Str = prefs.getString(KEY_NH3, "0.02") ?: "0.02"
        val phStatus = prefs.getString(KEY_PH_STATUS, "Good") ?: "Good"
        val doStatus = prefs.getString(KEY_DO_STATUS, "Good") ?: "Good"
        val nh3Status = prefs.getString(KEY_NH3_STATUS, "Good") ?: "Good"
        val overallStatus = prefs.getString(KEY_OVERALL_STATUS, "Good") ?: "Good"
        val healthScore = prefs.getInt(KEY_POND_HEALTH, 85)
        val expression = prefs.getString(KEY_EXPRESSION, null)
        val aiMessage = prefs.getString(
            KEY_AI_MESSAGE,
            "Great! Your pond conditions are stable and within the optimal range."
        ) ?: "Great! Your pond conditions are stable and within the optimal range."
        val predictionTitle = prefs.getString(KEY_PREDICTION_TITLE, "Stable Conditions") ?: "Stable Conditions"
        val predictionConfidence = prefs.getString(KEY_PREDICTION_CONFIDENCE, "Confidence: 72%") ?: "Confidence: 72%"
        val recommendedAction = prefs.getString(
            KEY_RECOMMENDED_ACTION,
            "Continue regular monitoring and maintain aeration for best results."
        ) ?: "Continue regular monitoring and maintain aeration for best results."
        val lastUpdatedMs = prefs.getLong(KEY_LAST_UPDATED_MS, System.currentTimeMillis())

        val views = RemoteViews(context.packageName, R.layout.pond_quality_widget_large)

        // Header Subtitle: "Pond 01 - Crayfish Pond"
        val subtitle = if (pondName.contains("-")) pondName else "$pondName - $species Pond"
        views.setTextViewText(R.id.widget_pond_name, subtitle)

        // Online status
        val isOffline = overallStatus.equals("Offline", ignoreCase = true)
        views.setTextViewText(R.id.widget_online_status, if (isOffline) "Offline" else "Online")
        views.setTextColor(R.id.widget_online_status, if (isOffline) 0xFF8C9BAE.toInt() else 0xFF28B87A.toInt())

        // AI Mascot & Message
        val avatarRes = getMascotDrawable(overallStatus, expression)
        views.setImageViewResource(R.id.widget_ai_avatar, avatarRes)
        views.setTextViewText(R.id.widget_ai_message, aiMessage)

        // Render 4 Circular Gauges (DO, pH, NH₃, HEALTH)
        val doVal = doStr.toFloatOrNull() ?: 5.8f
        val phVal = phStr.toFloatOrNull() ?: 7.2f
        val nh3Val = nh3Str.toFloatOrNull() ?: 0.02f

        val doFraction = PondGuardGaugeRenderer.calculateFraction(PondGuardGaugeRenderer.GaugeType.DO, doVal)
        val phFraction = PondGuardGaugeRenderer.calculateFraction(PondGuardGaugeRenderer.GaugeType.PH, phVal)
        val nh3Fraction = PondGuardGaugeRenderer.calculateFraction(PondGuardGaugeRenderer.GaugeType.NH3, nh3Val)
        val healthFraction = PondGuardGaugeRenderer.calculateFraction(
            PondGuardGaugeRenderer.GaugeType.POND_HEALTH, healthScore.toFloat()
        )

        val doBitmap = PondGuardGaugeRenderer.renderSensorGauge(
            context, PondGuardGaugeRenderer.GaugeType.DO, doStr, doStatus, doFraction, 280, 370
        )
        val phBitmap = PondGuardGaugeRenderer.renderSensorGauge(
            context, PondGuardGaugeRenderer.GaugeType.PH, phStr, phStatus, phFraction, 280, 370
        )
        val nh3Bitmap = PondGuardGaugeRenderer.renderSensorGauge(
            context, PondGuardGaugeRenderer.GaugeType.NH3, nh3Str, nh3Status, nh3Fraction, 280, 370
        )
        val healthBitmap = PondGuardGaugeRenderer.renderSensorGauge(
            context, PondGuardGaugeRenderer.GaugeType.POND_HEALTH, "$healthScore%", overallStatus, healthFraction, 280, 370
        )

        views.setImageViewBitmap(R.id.widget_gauge_do, doBitmap)
        views.setImageViewBitmap(R.id.widget_gauge_ph, phBitmap)
        views.setImageViewBitmap(R.id.widget_gauge_nh3, nh3Bitmap)
        views.setImageViewBitmap(R.id.widget_gauge_health, healthBitmap)

        // Water Quality Status
        val statusTitle = when {
            overallStatus.equals("Critical", ignoreCase = true) -> "Critical Risk Detected"
            overallStatus.equals("Warning", ignoreCase = true) -> "Parameters Approaching Limit"
            overallStatus.equals("Offline", ignoreCase = true) -> "Sensor Offline"
            else -> "All Parameters Normal"
        }
        views.setTextViewText(R.id.widget_status_title, statusTitle)

        // AI Prediction Box
        views.setTextViewText(R.id.widget_prediction_title, predictionTitle)
        views.setTextViewText(R.id.widget_prediction_confidence, predictionConfidence)

        // Recommended Action
        views.setTextViewText(R.id.widget_action_text, recommendedAction)

        // Last Updated text: e.g. "2:30 PM • June 3, 2025"
        val fullDateFmt = SimpleDateFormat("h:mm a '•' MMMM d, yyyy", Locale.getDefault())
        val dateStr = fullDateFmt.format(Date(if (lastUpdatedMs > 0L) lastUpdatedMs else System.currentTimeMillis()))
        views.setTextViewText(R.id.widget_last_updated, dateStr)

        // Tap interactions
        val openAppPI = getLaunchPendingIntent(context)
        val refreshPI = getRefreshPendingIntent(context)

        views.setOnClickPendingIntent(R.id.widget_root, openAppPI)
        views.setOnClickPendingIntent(R.id.widget_btn_refresh, refreshPI)
        views.setOnClickPendingIntent(R.id.widget_btn_refresh_bottom, refreshPI)
        views.setOnClickPendingIntent(R.id.widget_gauge_do, getLaunchPendingIntent(context, "do"))
        views.setOnClickPendingIntent(R.id.widget_gauge_ph, getLaunchPendingIntent(context, "ph"))
        views.setOnClickPendingIntent(R.id.widget_gauge_nh3, getLaunchPendingIntent(context, "nh3"))
        views.setOnClickPendingIntent(R.id.widget_gauge_health, openAppPI)

        appWidgetManager.updateAppWidget(appWidgetId, views)
    }
}

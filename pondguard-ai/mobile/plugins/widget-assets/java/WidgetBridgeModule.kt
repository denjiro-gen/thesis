package com.pondguard.ai

import android.content.Context
import android.content.SharedPreferences
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap

/**
 * WidgetBridgeModule
 *
 * Native module called from React Native whenever a new sensor reading,
 * alert, or pond selection arrives. Persists snapshot to SharedPreferences
 * and triggers immediate redraw of all circular gauge widgets.
 */
class WidgetBridgeModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "WidgetBridge"

    @ReactMethod
    fun updateWidget(data: ReadableMap) {
        val context: Context = reactApplicationContext
        val prefs: SharedPreferences =
            context.getSharedPreferences(PondGuardWidgetUpdater.PREFS_NAME, Context.MODE_PRIVATE)

        prefs.edit().apply {
            if (data.hasKey("gateway_url")) {
                putString(PondGuardWidgetUpdater.KEY_GATEWAY_URL, data.getString("gateway_url"))
            }
            if (data.hasKey("pond_id")) {
                putString(PondGuardWidgetUpdater.KEY_POND_ID, data.getString("pond_id"))
            }
            putString(PondGuardWidgetUpdater.KEY_POND_NAME,      data.getString("pond_name")      ?: "Pond 01")
            putString(PondGuardWidgetUpdater.KEY_POND_SPECIES,   data.getString("pond_species")   ?: "Crayfish")
            putString(PondGuardWidgetUpdater.KEY_PH,             data.getString("ph")             ?: "7.2")
            putString(PondGuardWidgetUpdater.KEY_DO,             data.getString("do_val")         ?: "5.8")
            putString(PondGuardWidgetUpdater.KEY_NH3,            data.getString("nh3")            ?: "0.02")
            putString(PondGuardWidgetUpdater.KEY_PH_STATUS,      data.getString("ph_status")      ?: "Good")
            putString(PondGuardWidgetUpdater.KEY_DO_STATUS,      data.getString("do_status")      ?: "Good")
            putString(PondGuardWidgetUpdater.KEY_NH3_STATUS,     data.getString("nh3_status")     ?: "Good")
            putString(PondGuardWidgetUpdater.KEY_OVERALL_STATUS, data.getString("overall_status") ?: "Good")

            if (data.hasKey("pond_health")) {
                putInt(PondGuardWidgetUpdater.KEY_POND_HEALTH, data.getInt("pond_health"))
            } else {
                putInt(PondGuardWidgetUpdater.KEY_POND_HEALTH, 85)
            }

            if (data.hasKey("expression")) {
                putString(PondGuardWidgetUpdater.KEY_EXPRESSION, data.getString("expression"))
            }

            if (data.hasKey("ai_title")) {
                putString(PondGuardWidgetUpdater.KEY_AI_TITLE, data.getString("ai_title"))
            }
            if (data.hasKey("ai_message")) {
                putString(PondGuardWidgetUpdater.KEY_AI_MESSAGE, data.getString("ai_message"))
            }
            if (data.hasKey("prediction_title")) {
                putString(PondGuardWidgetUpdater.KEY_PREDICTION_TITLE, data.getString("prediction_title"))
            }
            if (data.hasKey("prediction_confidence")) {
                putString(PondGuardWidgetUpdater.KEY_PREDICTION_CONFIDENCE, data.getString("prediction_confidence"))
            }
            if (data.hasKey("recommended_action")) {
                putString(PondGuardWidgetUpdater.KEY_RECOMMENDED_ACTION, data.getString("recommended_action"))
            }
            putLong(PondGuardWidgetUpdater.KEY_LAST_UPDATED_MS, System.currentTimeMillis())
            apply()
        }

        // Trigger updates across all active widgets (Small, Medium, Large)
        PondGuardWidgetUpdater.updateAllWidgets(context)
    }

    /**
     * Clear widget data on logout or pond removal
     */
    @ReactMethod
    fun clearWidget() {
        val context: Context = reactApplicationContext
        val prefs: SharedPreferences =
            context.getSharedPreferences(PondGuardWidgetUpdater.PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().clear().apply()

        PondGuardWidgetUpdater.updateAllWidgets(context)
    }
}

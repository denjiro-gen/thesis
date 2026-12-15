package com.pondguard.ai

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent

/**
 * PondLargeWidget
 * Detailed (4x3+) Android Home Screen Widget displaying 3 Circular Sensor Gauges,
 * Pond Health Circular Gauge, Dynamic AI Agent Mascot, Advisory, and Interactive Controls.
 */
class PondLargeWidget : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            PondGuardWidgetUpdater.updateLargeWidget(context, appWidgetManager, appWidgetId)
        }
        PondGuardWidgetUpdater.fetchLiveAndRefreshWidgets(context)
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == PondGuardWidgetUpdater.ACTION_REFRESH_WIDGET ||
            intent.action == AppWidgetManager.ACTION_APPWIDGET_UPDATE
        ) {
            PondGuardWidgetUpdater.fetchLiveAndRefreshWidgets(context)
        }
    }
}

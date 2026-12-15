package com.pondguard.ai

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent

/**
 * PondQualityWidget
 * Primary Medium (4x2) Android Home Screen Widget displaying 3 Circular Gauges (DO, pH, NH₃)
 * and the dynamic AI Agent mascot.
 */
class PondQualityWidget : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            PondGuardWidgetUpdater.updateMediumWidget(context, appWidgetManager, appWidgetId)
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

const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withMainApplication,
  withStringsXml,
  withDangerousMod,
  AndroidConfig,
} = require('@expo/config-plugins');

const ASSETS_ROOT = path.join(__dirname, 'widget-assets');

const WIDGET_STRINGS = [
  { name: 'widget_title', value: 'PondGuard 3 Gauges (Medium)' },
  { name: 'widget_description', value: 'Live circular gauges for DO, pH, and NH₃ with dynamic AI assistant.' },
  { name: 'widget_small_title', value: 'PondGuard Health (Small)' },
  { name: 'widget_small_description', value: 'Pond Health Index circular gauge with dynamic AI assistant.' },
  { name: 'widget_large_title', value: 'PondGuard Full Monitor (Large)' },
  { name: 'widget_large_description', value: 'Complete monitoring dashboard with 3 sensor gauges, Pond Health gauge, and AI advice.' },
];

const WIDGET_RECEIVERS = [
  {
    name: '.PondQualityWidget',
    label: '@string/widget_title',
    resource: '@xml/pond_quality_widget_info',
  },
  {
    name: '.PondSmallWidget',
    label: '@string/widget_small_title',
    resource: '@xml/pond_quality_widget_small_info',
  },
  {
    name: '.PondLargeWidget',
    label: '@string/widget_large_title',
    resource: '@xml/pond_quality_widget_large_info',
  },
];

function copyDirFiles(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirFiles(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

module.exports = function withPondGuardWidgets(config) {
  // 1. Ensure widget labels & descriptions exist in strings.xml
  config = withStringsXml(config, (cfg) => {
    for (const item of WIDGET_STRINGS) {
      cfg.modResults = AndroidConfig.Strings.setStringItem(
        [
          {
            $: { name: item.name },
            _: item.value,
          },
        ],
        cfg.modResults
      );
    }
    return cfg;
  });

  // 2. Register the 3 AppWidgetProvider receivers in AndroidManifest.xml
  config = withAndroidManifest(config, (cfg) => {
    const mainApp = cfg.modResults.manifest.application?.[0];
    if (!mainApp) return cfg;

    mainApp.receiver = mainApp.receiver || [];

    for (const w of WIDGET_RECEIVERS) {
      const exists = mainApp.receiver.some((r) => r.$?.['android:name'] === w.name);
      if (!exists) {
        mainApp.receiver.push({
          $: {
            'android:name': w.name,
            'android:exported': 'true',
            'android:label': w.label,
          },
          'intent-filter': [
            {
              action: [
                { $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } },
                { $: { 'android:name': 'com.pondguard.ai.ACTION_REFRESH_WIDGET' } },
              ],
            },
          ],
          'meta-data': [
            {
              $: {
                'android:name': 'android.appwidget.provider',
                'android:resource': w.resource,
              },
            },
          ],
        });
      }
    }
    return cfg;
  });

  // 3. Register WidgetBridgePackage() inside MainApplication.kt
  config = withMainApplication(config, (cfg) => {
    let contents = cfg.modResults.contents;
    if (!contents.includes('WidgetBridgePackage()')) {
      const anchor = 'PackageList(this).packages.apply {';
      if (contents.includes(anchor)) {
        contents = contents.replace(
          anchor,
          `${anchor}\n              add(WidgetBridgePackage())`
        );
      } else {
        // Fallback for older/alternate Expo template formatting
        contents = contents.replace(
          /PackageList\(this\)\.packages/,
          'PackageList(this).packages.apply { add(WidgetBridgePackage()) }'
        );
      }
      cfg.modResults.contents = contents;
    }
    return cfg;
  });

  // 4. Copy Kotlin widget classes, drawables, XML layouts, widget metadata, and Poppins fonts
  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const androidMain = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main');
      copyDirFiles(path.join(ASSETS_ROOT, 'java'), path.join(androidMain, 'java', 'com', 'pondguard', 'ai'));
      copyDirFiles(path.join(ASSETS_ROOT, 'res', 'drawable'), path.join(androidMain, 'res', 'drawable'));
      copyDirFiles(path.join(ASSETS_ROOT, 'res', 'layout'), path.join(androidMain, 'res', 'layout'));
      copyDirFiles(path.join(ASSETS_ROOT, 'res', 'xml'), path.join(androidMain, 'res', 'xml'));
      copyDirFiles(path.join(ASSETS_ROOT, 'fonts'), path.join(androidMain, 'assets', 'fonts'));
      return cfg;
    },
  ]);

  return config;
};

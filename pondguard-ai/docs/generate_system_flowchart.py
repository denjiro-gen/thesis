import matplotlib.pyplot as plt
import matplotlib.patches as patches

fig, ax = plt.subplots(figsize=(12, 10), dpi=300)
ax.set_xlim(0, 100)
ax.set_ylim(0, 100)
ax.axis('off')

# Color palette
c_sensors = '#E0F2FE'  # light sky blue
c_sensors_border = '#0284C7'
c_esp = '#FEF3C7'      # light amber
c_esp_border = '#D97706'
c_pi = '#F3E8FF'       # light purple
c_pi_border = '#7E22CE'
c_mobile = '#DCFCE7'   # light green
c_mobile_border = '#16A34A'
c_arrow = '#334155'

# Title
ax.text(50, 97, 'PondGuard AI: End-to-End System Hardware & Data Flowchart', 
        fontsize=15, fontweight='bold', ha='center', color='#0F172A')
ax.text(50, 94, 'Sensors  ->  ESP32 Field Node  ->  Raspberry Pi Edge Gateway  ->  Mobile Application', 
        fontsize=10.5, style='italic', ha='center', color='#475569')

# ─────────────────────────────────────────────────────────────────────────────
# 1. SENSORS LAYER (Bottom or Left) -> Let's lay it out vertically:
# Top: Mobile App (y: 78 - 90)
# Mid-Top: Raspberry Pi (y: 50 - 70)
# Mid-Bottom: ESP32 (y: 28 - 42)
# Bottom: Sensors (y: 6 - 20)
# ─────────────────────────────────────────────────────────────────────────────

# --- LEVEL 1: SENSORS (y: 6 to 18) ---
sensor_box = patches.FancyBboxPatch((6, 5), 88, 14, boxstyle="round,pad=1", 
                                     facecolor=c_sensors, edgecolor=c_sensors_border, linewidth=1.8)
ax.add_patch(sensor_box)
ax.text(50, 16.5, '1. SENSING LAYER (Submerged in Aquaculture Pond)', fontsize=11, fontweight='bold', ha='center', color='#0369A1')

# 4 Individual Sensors inside
s_w = 19
sensors_data = [
    ('pH Sensor\n(Analog Signal)', 11),
    ('Dissolved Oxygen\n(DO Probe / ADC)', 33),
    ('Ammonia Sensor\n(TAN Analog Probe)', 55),
    ('Water Temp\n(DS18B20 1-Wire)', 77)
]
for title, x_pos in sensors_data:
    box = patches.FancyBboxPatch((x_pos, 6.5), 15, 7.5, boxstyle="round,pad=0.5", 
                                 facecolor='#FFFFFF', edgecolor='#38BDF8', linewidth=1.2)
    ax.add_patch(box)
    ax.text(x_pos + 7.5, 10.2, title, fontsize=8.5, ha='center', va='center', fontweight='600', color='#0F172A')

# --- LEVEL 2: ESP32 FIELD NODE (y: 26 to 40) ---
esp_box = patches.FancyBboxPatch((12, 26), 76, 14, boxstyle="round,pad=1", 
                                 facecolor=c_esp, edgecolor=c_esp_border, linewidth=1.8)
ax.add_patch(esp_box)
ax.text(50, 37.5, '2. ESP32 MICROCONTROLLER FIELD NODE (Data Acquisition & Pre-processing)', 
        fontsize=11, fontweight='bold', ha='center', color='#B45309')

esp_items = [
    ('12-Bit ADC Sampling\n(Multi-channel reads)', 18),
    ('Voltage Calibration\n(Gain/Offset Formulas)', 41),
    ('JSON Packaging\n& UART Streamer', 64)
]
for title, x_pos in esp_items:
    box = patches.FancyBboxPatch((x_pos, 28), 18, 7, boxstyle="round,pad=0.5", 
                                 facecolor='#FFFFFF', edgecolor='#FBBF24', linewidth=1.2)
    ax.add_patch(box)
    ax.text(x_pos + 9, 31.5, title, fontsize=8.5, ha='center', va='center', fontweight='600', color='#0F172A')

# --- LEVEL 3: RASPBERRY PI CENTRAL EDGE HUB (y: 48 to 68) ---
pi_box = patches.FancyBboxPatch((8, 48), 84, 20, boxstyle="round,pad=1", 
                                facecolor=c_pi, edgecolor=c_pi_border, linewidth=1.8)
ax.add_patch(pi_box)
ax.text(50, 65.5, '3. RASPBERRY PI 4 / 3B+ (Central Edge Server & AI Forecasting Engine)', 
        fontsize=11, fontweight='bold', ha='center', color='#6B21A8')

pi_items = [
    ('UART Bridge Daemon\n(uart_bridge.py /dev/serial0)', 13, 51.5, 22, 10.5),
    ('SQLite Database\n(pondguard.db Time-Series)', 39, 51.5, 22, 10.5),
    ('Random Forest AI &\nEmerson NH3 Engine\n(24h DO/pH Trajectory)', 65, 51.5, 24, 10.5),
]
for title, x_pos, y_pos, w, h in pi_items:
    box = patches.FancyBboxPatch((x_pos, y_pos), w, h, boxstyle="round,pad=0.5", 
                                 facecolor='#FFFFFF', edgecolor='#C084FC', linewidth=1.2)
    ax.add_patch(box)
    ax.text(x_pos + w/2, y_pos + h/2, title, fontsize=8.5, ha='center', va='center', fontweight='600', color='#0F172A')

# --- LEVEL 4: MOBILE APPLICATION (y: 76 to 90) ---
mobile_box = patches.FancyBboxPatch((12, 76), 76, 14, boxstyle="round,pad=1", 
                                    facecolor=c_mobile, edgecolor=c_mobile_border, linewidth=1.8)
ax.add_patch(mobile_box)
ax.text(50, 87.5, '4. MOBILE APPLICATION (React Native / Expo Dashboard for Farmer)', 
        fontsize=11, fontweight='bold', ha='center', color='#15803D')

mobile_items = [
    ('Real-Time Water\nQuality Cards (pH, DO, NH3)', 18),
    ('24-Hour AI Predictive\nCurves & Trend Charts', 41),
    ('Aqua Virtual Assistant\nAdvisories & Alerts', 64)
]
for title, x_pos in mobile_items:
    box = patches.FancyBboxPatch((x_pos, 78), 18, 7, boxstyle="round,pad=0.5", 
                                 facecolor='#FFFFFF', edgecolor='#4ADE80', linewidth=1.2)
    ax.add_patch(box)
    ax.text(x_pos + 9, 81.5, title, fontsize=8.5, ha='center', va='center', fontweight='600', color='#0F172A')

# ─────────────────────────────────────────────────────────────────────────────
# CONNECTING ARROWS & INTERFACE LABELS
# ─────────────────────────────────────────────────────────────────────────────

# Arrow 1: Sensors -> ESP32
ax.annotate('', xy=(50, 26), xytext=(50, 19),
            arrowprops=dict(facecolor=c_arrow, edgecolor=c_arrow, width=2, headwidth=8, shrink=0.05))
ax.text(51.5, 22.5, 'Analog Voltage & 1-Wire Digital Signals (GPIO / ADC Pins)', 
        fontsize=8.5, fontweight='bold', color='#1E293B', va='center')

# Arrow 2: ESP32 -> Raspberry Pi
ax.annotate('', xy=(50, 48), xytext=(50, 40),
            arrowprops=dict(facecolor=c_arrow, edgecolor=c_arrow, width=2, headwidth=8, shrink=0.05))
ax.text(51.5, 44, 'Hardware UART Serial (115200 Baud, GPIO 17 TX2 -> GPIO 15 RXD)', 
        fontsize=8.5, fontweight='bold', color='#1E293B', va='center')

# Arrow 3: Raspberry Pi <-> Mobile App (Bidirectional)
ax.annotate('', xy=(50, 76), xytext=(50, 68),
            arrowprops=dict(facecolor=c_arrow, edgecolor=c_arrow, width=2, headwidth=8, shrink=0.05))
ax.annotate('', xy=(48, 68), xytext=(48, 76),
            arrowprops=dict(facecolor=c_arrow, edgecolor=c_arrow, width=2, headwidth=8, shrink=0.05))
ax.text(51.5, 72, 'Offline Wi-Fi AP (192.168.4.1) / REST JSON Telemetry & Forecast API', 
        fontsize=8.5, fontweight='bold', color='#1E293B', va='center')

plt.tight_layout()
output_path = r'C:\xampp\htdocs\thesis\pondguard-ai\docs\system_flowchart_architecture.png'
plt.savefig(output_path, dpi=300)
print(f'Flowchart diagram saved to: {output_path}')

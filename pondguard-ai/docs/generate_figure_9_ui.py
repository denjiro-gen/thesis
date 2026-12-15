import matplotlib.pyplot as plt
import matplotlib.patches as patches

# High-resolution figure representing 5 smartphone screens side-by-side
fig, ax = plt.subplots(figsize=(16, 9.2), dpi=300)
ax.set_xlim(0, 100)
ax.set_ylim(0, 56)
ax.axis('off')

# Background
fig.patch.set_facecolor('#F8FAFC')

# Header Title
ax.text(50, 54, 'Figure 9. PondGuard AI Mobile Dashboard Interface', 
        fontsize=15, fontweight='bold', ha='center', color='#0F172A')
ax.text(50, 51.5, 'Illustrating (left to right): (1) Home Compliance & Status Ring, (2) Live Sensor Metrics & Safe Ranges,\n(3) 24-Hour AI Predictive Trajectory Hub, (4) Historical Trend Analytics & Logs, and (5) Severity-Filtered Alerts & Aqua Advisory', 
        fontsize=10, ha='center', color='#475569', style='italic')

# Screen coordinates (5 screens)
screen_w = 16.5
screen_h = 42
screen_y = 6.5
x_positions = [2.5, 22.0, 41.5, 61.0, 80.5]

titles = [
    '(1) Home Compliance Ring',
    '(2) Live Sensor Metrics',
    '(3) 24h AI Forecast Hub',
    '(4) Historical Analytics',
    '(5) Alerts & Aqua Advisory'
]

# Function to draw phone chassis
def draw_phone(x, title):
    # Shadow
    shadow = patches.FancyBboxPatch((x+0.4, screen_y-0.4), screen_w, screen_h, boxstyle="round,pad=0.8,rounding_size=1.5",
                                     facecolor='#CBD5E1', edgecolor='none', alpha=0.5)
    ax.add_patch(shadow)
    # Chassis
    phone = patches.FancyBboxPatch((x, screen_y), screen_w, screen_h, boxstyle="round,pad=0.8,rounding_size=1.5",
                                   facecolor='#FFFFFF', edgecolor='#0F172A', linewidth=2.2)
    ax.add_patch(phone)
    # Speaker notch
    notch = patches.Rectangle((x + screen_w/2 - 2, screen_y + screen_h - 1.2), 4, 0.4, 
                              facecolor='#1E293B', edgecolor='none')
    ax.add_patch(notch)
    # Bottom Home Bar
    home_bar = patches.Rectangle((x + screen_w/2 - 2.5, screen_y + 0.8), 5, 0.3, 
                                 facecolor='#94A3B8', edgecolor='none')
    ax.add_patch(home_bar)
    # Sub-title under screen
    ax.text(x + screen_w/2, screen_y - 2.5, title, fontsize=9.5, fontweight='bold', ha='center', color='#0F172A')
    # Bottom Navigation bar representation
    ax.text(x + screen_w/2, screen_y + 2.2, 'Home   Ponds   Alerts   History   Settings', fontsize=5.8, ha='center', color='#64748B', fontweight='600')
    ax.plot([x + 1, x + screen_w - 1], [screen_y + 3.4, screen_y + 3.4], color='#E2E8F0', lw=0.8)

for i in range(5):
    draw_phone(x_positions[i], titles[i])

# ─────────────────────────────────────────────────────────────────────────────
# SCREEN 1: Home Compliance Ring & Status
# ─────────────────────────────────────────────────────────────────────────────
x1 = x_positions[0]
ax.text(x1 + 1.5, 45, 'PondGuard AI', fontsize=9, fontweight='bold', color='#0284C7')
ax.text(x1 + screen_w - 1.5, 45, 'Pond 1 [v]', fontsize=7.5, color='#64748B', ha='right', fontweight='bold')

# Overall Ring Gauge
circle_bg = plt.Circle((x1 + screen_w/2, 36.5), 4.2, color='#E2E8F0', fill=False, linewidth=5)
circle_fg = plt.Circle((x1 + screen_w/2, 36.5), 4.2, color='#10B981', fill=False, linewidth=5)
ax.add_patch(circle_bg)
ax.add_patch(circle_fg)
ax.text(x1 + screen_w/2, 37.3, '98%', fontsize=13, fontweight='bold', ha='center', color='#0F172A')
ax.text(x1 + screen_w/2, 35.0, 'OPTIMAL', fontsize=7.5, fontweight='bold', ha='center', color='#10B981')

# Active Status Banner
status_banner = patches.FancyBboxPatch((x1 + 1.5, 27.5), screen_w - 3, 3.2, boxstyle="round,pad=0.3",
                                       facecolor='#DCFCE7', edgecolor='#86EFAC', lw=1)
ax.add_patch(status_banner)
ax.text(x1 + 2.5, 29.1, 'NORMAL CONDITION', fontsize=7.5, fontweight='bold', color='#15803D')
ax.text(x1 + 2.5, 28.0, 'All parameters in safe zone', fontsize=6.5, color='#166534')

# Mini cards
c1 = patches.FancyBboxPatch((x1 + 1.5, 19.5), screen_w - 3, 6, boxstyle="round,pad=0.3",
                            facecolor='#F8FAFC', edgecolor='#E2E8F0', lw=1)
ax.add_patch(c1)
ax.text(x1 + 2.5, 23.5, 'Tilapia Juvenile Cohort', fontsize=7.5, fontweight='bold', color='#1E293B')
ax.text(x1 + 2.5, 21.8, 'Stocking: 2,500 fish · 450 m2', fontsize=6.5, color='#64748B')
ax.text(x1 + 2.5, 20.3, 'Biomass: 312 kg · Day 48', fontsize=6.5, color='#0284C7')

# Aqua Speech Bubble
aqua_box = patches.FancyBboxPatch((x1 + 1.5, 11.5), screen_w - 3, 6.5, boxstyle="round,pad=0.3",
                                  facecolor='#EFF6FF', edgecolor='#BFDBFE', lw=1)
ax.add_patch(aqua_box)
ax.text(x1 + 2.5, 16.2, 'Aqua AI Assistant:', fontsize=7.5, fontweight='bold', color='#1D4ED8')
ax.text(x1 + 2.5, 14.2, '"Water equilibrium is stable.', fontsize=6.5, color='#1E40AF')
ax.text(x1 + 2.5, 12.7, 'Oxygen level safe for feeding."', fontsize=6.5, color='#1E40AF')

# ─────────────────────────────────────────────────────────────────────────────
# SCREEN 2: Live Multi-Sensor Metrics & Safe Ranges
# ─────────────────────────────────────────────────────────────────────────────
x2 = x_positions[1]
ax.text(x2 + 1.5, 45, 'Live Telemetry', fontsize=9, fontweight='bold', color='#0F172A')
ax.text(x2 + screen_w - 1.5, 45, 'Live (3s)', fontsize=7.5, color='#10B981', ha='right', fontweight='bold')

# Card 1: pH
p1 = patches.FancyBboxPatch((x2 + 1.5, 36.5), screen_w - 3, 6.8, boxstyle="round,pad=0.3",
                            facecolor='#F0FDFA', edgecolor='#5EEAD4', lw=1.2)
ax.add_patch(p1)
ax.text(x2 + 2.5, 41.5, 'pH Level', fontsize=7.5, fontweight='bold', color='#0D9488')
ax.text(x2 + screen_w - 2.5, 41.5, '7.42', fontsize=12, fontweight='bold', color='#0F766E', ha='right')
ax.text(x2 + 2.5, 39.5, 'Status: OPTIMAL', fontsize=6.8, fontweight='bold', color='#059669')
ax.text(x2 + 2.5, 37.5, 'Safe Range: 6.8 - 8.5', fontsize=6.5, color='#64748B')

# Card 2: DO
p2 = patches.FancyBboxPatch((x2 + 1.5, 28), screen_w - 3, 6.8, boxstyle="round,pad=0.3",
                            facecolor='#F0F9FF', edgecolor='#7DD3FC', lw=1.2)
ax.add_patch(p2)
ax.text(x2 + 2.5, 33, 'Dissolved Oxygen', fontsize=7.5, fontweight='bold', color='#0284C7')
ax.text(x2 + screen_w - 2.5, 33, '6.35 mg/L', fontsize=11, fontweight='bold', color='#0369A1', ha='right')
ax.text(x2 + 2.5, 31, 'Status: HEALTHY', fontsize=6.8, fontweight='bold', color='#059669')
ax.text(x2 + 2.5, 29, 'Target: >= 5.0 mg/L', fontsize=6.5, color='#64748B')

# Card 3: Ammonia
p3 = patches.FancyBboxPatch((x2 + 1.5, 19.5), screen_w - 3, 6.8, boxstyle="round,pad=0.3",
                            facecolor='#FFFBEB', edgecolor='#FCD34D', lw=1.2)
ax.add_patch(p3)
ax.text(x2 + 2.5, 24.5, 'Toxic Ammonia (NH3)', fontsize=7.5, fontweight='bold', color='#D97706')
ax.text(x2 + screen_w - 2.5, 24.5, '0.012 mg/L', fontsize=11, fontweight='bold', color='#B45309', ha='right')
ax.text(x2 + 2.5, 22.5, 'Emerson Dissoc: Safe', fontsize=6.8, fontweight='bold', color='#059669')
ax.text(x2 + 2.5, 20.5, 'Threshold: < 0.025 mg/L', fontsize=6.5, color='#64748B')

# Water Temp Box
p4 = patches.FancyBboxPatch((x2 + 1.5, 11.5), screen_w - 3, 6.2, boxstyle="round,pad=0.3",
                            facecolor='#F8FAFC', edgecolor='#E2E8F0', lw=1)
ax.add_patch(p4)
ax.text(x2 + 2.5, 15.5, 'Water Temperature: 28.5 °C', fontsize=7.2, fontweight='bold', color='#334155')
ax.text(x2 + 2.5, 13.5, 'Pond Depth: 1.2 m · Battery: 94%', fontsize=6.5, color='#64748B')

# ─────────────────────────────────────────────────────────────────────────────
# SCREEN 3: 24-Hour AI Predictive Trajectory Hub
# ─────────────────────────────────────────────────────────────────────────────
x3 = x_positions[2]
ax.text(x3 + 1.5, 45, '24h AI Forecast Hub', fontsize=9, fontweight='bold', color='#0F172A')
ax.text(x3 + screen_w - 1.5, 45, 'Random Forest', fontsize=7, color='#7C3AED', ha='right', fontweight='bold')

# Overall Risk Badge
badge3 = patches.FancyBboxPatch((x3 + 1.5, 40), screen_w - 3, 3.2, boxstyle="round,pad=0.3",
                                facecolor='#EDE9FE', edgecolor='#C4B5FD', lw=1)
ax.add_patch(badge3)
ax.text(x3 + 2.5, 41.5, 'Trajectory Risk: STABLE', fontsize=7.5, fontweight='bold', color='#6D28D9')
ax.text(x3 + screen_w - 2.5, 41.5, 'Confidence: 94%', fontsize=7, color='#7C3AED', ha='right')

# Mini Chart: 24h DO Trajectory
chart3 = patches.FancyBboxPatch((x3 + 1.5, 23.5), screen_w - 3, 14.5, boxstyle="round,pad=0.3",
                                facecolor='#FFFFFF', edgecolor='#E2E8F0', lw=1.2)
ax.add_patch(chart3)
ax.text(x3 + 2.5, 36.5, 'Predicted DO Curve (Next 24 Hours)', fontsize=7, fontweight='bold', color='#0F172A')

# Plot mini trajectory line inside screen 3
t_x = [x3 + 3, x3 + 6, x3 + 9, x3 + 12, x3 + 15]
t_y = [33, 31.5, 29, 27.5, 31]
ax.plot(t_x, t_y, color='#0284C7', marker='o', markersize=3.5, lw=1.5)
# Safe line
ax.plot([x3 + 2.5, x3 + 15.5], [29.5, 29.5], color='#10B981', linestyle='--', lw=1)
ax.text(x3 + 15.5, 30, '5.0', fontsize=6, color='#10B981', ha='right')
ax.text(x3 + 3, 25.5, 'Now      +6h      +12h     +18h    +24h', fontsize=5.8, color='#64748B')

# Predictions Summary Grid
pred_box = patches.FancyBboxPatch((x3 + 1.5, 11.5), screen_w - 3, 10.5, boxstyle="round,pad=0.3",
                                  facecolor='#F8FAFC', edgecolor='#E2E8F0', lw=1)
ax.add_patch(pred_box)
ax.text(x3 + 2.5, 20.2, '24h Checkpoints Forecast:', fontsize=7, fontweight='bold', color='#334155')
ax.text(x3 + 2.5, 18.2, '• Min DO Expected: 4.8 mg/L at 04:00 AM', fontsize=6.5, color='#D97706')
ax.text(x3 + 2.5, 16.4, '• Peak pH Expected: 8.1 at 02:00 PM', fontsize=6.5, color='#0D9488')
ax.text(x3 + 2.5, 14.6, '• Toxic NH3 Expected: 0.018 mg/L (Safe)', fontsize=6.5, color='#64748B')
ax.text(x3 + 2.5, 12.8, 'Advisory: Inspect aeration prior to night drop.', fontsize=6.5, color='#0284C7', style='italic')

# ─────────────────────────────────────────────────────────────────────────────
# SCREEN 4: Historical Analytics & Telemetry Logs
# ─────────────────────────────────────────────────────────────────────────────
x4 = x_positions[3]
ax.text(x4 + 1.5, 45, 'Historical Analytics', fontsize=9, fontweight='bold', color='#0F172A')
ax.text(x4 + screen_w - 1.5, 45, 'Export CSV', fontsize=7, color='#0284C7', ha='right', fontweight='bold')

# Timeframe Pills
p_24h = patches.FancyBboxPatch((x4 + 1.5, 40), 3.2, 2.5, boxstyle="round,pad=0.2", facecolor='#0284C7', edgecolor='none')
p_7d = patches.FancyBboxPatch((x4 + 5.2, 40), 3.2, 2.5, boxstyle="round,pad=0.2", facecolor='#F1F5F9', edgecolor='none')
p_30d = patches.FancyBboxPatch((x4 + 8.9, 40), 3.4, 2.5, boxstyle="round,pad=0.2", facecolor='#F1F5F9', edgecolor='none')
p_cust = patches.FancyBboxPatch((x4 + 12.8, 40), 3.4, 2.5, boxstyle="round,pad=0.2", facecolor='#F1F5F9', edgecolor='none')
ax.add_patch(p_24h); ax.add_patch(p_7d); ax.add_patch(p_30d); ax.add_patch(p_cust)
ax.text(x4 + 3.1, 41.2, '24H', fontsize=6.5, fontweight='bold', color='#FFFFFF', ha='center')
ax.text(x4 + 6.8, 41.2, '7D', fontsize=6.5, color='#64748B', ha='center')
ax.text(x4 + 10.6, 41.2, '30D', fontsize=6.5, color='#64748B', ha='center')
ax.text(x4 + 14.5, 41.2, 'Custom', fontsize=6, color='#64748B', ha='center')

# Multi-parameter Graph
chart4 = patches.FancyBboxPatch((x4 + 1.5, 23.5), screen_w - 3, 14.5, boxstyle="round,pad=0.3",
                                facecolor='#FFFFFF', edgecolor='#E2E8F0', lw=1.2)
ax.add_patch(chart4)
ax.text(x4 + 2.5, 36.5, '7-Day Trend Comparison', fontsize=7, fontweight='bold', color='#0F172A')

# Plot two historical curves
hx = [x4 + 2.5, x4 + 5.5, x4 + 8.5, x4 + 11.5, x4 + 14.5]
hy_do = [34, 32, 33.5, 31, 35]
hy_ph = [28, 29.5, 27, 28.5, 29]
ax.plot(hx, hy_do, color='#0284C7', lw=1.5)
ax.plot(hx, hy_ph, color='#0D9488', lw=1.5, linestyle=':')
ax.text(x4 + 2.5, 25.5, 'Mon    Tue    Wed    Thu    Fri', fontsize=6, color='#64748B')
ax.text(x4 + screen_w - 2.5, 36.5, 'DO: Blue  pH: Teal', fontsize=6, color='#64748B', ha='right')

# Telemetry Log Table snippet
log_box = patches.FancyBboxPatch((x4 + 1.5, 11.5), screen_w - 3, 10.5, boxstyle="round,pad=0.3",
                                 facecolor='#F8FAFC', edgecolor='#E2E8F0', lw=1)
ax.add_patch(log_box)
ax.text(x4 + 2.5, 20.2, 'Recent Database Logs (pondguard.db):', fontsize=6.8, fontweight='bold', color='#334155')
ax.text(x4 + 2.5, 18.2, '10:15 - pH: 7.42 | DO: 6.35 | NH3: 0.012', fontsize=6, color='#475569')
ax.text(x4 + 2.5, 16.4, '10:10 - pH: 7.40 | DO: 6.38 | NH3: 0.011', fontsize=6, color='#475569')
ax.text(x4 + 2.5, 14.6, '10:05 - pH: 7.41 | DO: 6.40 | NH3: 0.012', fontsize=6, color='#475569')
ax.text(x4 + 2.5, 12.8, '10:00 - pH: 7.39 | DO: 6.42 | NH3: 0.012', fontsize=6, color='#475569')

# ─────────────────────────────────────────────────────────────────────────────
# SCREEN 5: Alerts & Aqua Virtual Advisory
# ─────────────────────────────────────────────────────────────────────────────
x5 = x_positions[4]
ax.text(x5 + 1.5, 45, 'Alerts & System Logs', fontsize=9, fontweight='bold', color='#0F172A')
ax.text(x5 + screen_w - 1.5, 45, 'Search', fontsize=7, color='#64748B', ha='right')

# Alert Counter Badges
b_crit = patches.FancyBboxPatch((x5 + 1.5, 39.5), 4.5, 3.5, boxstyle="round,pad=0.2", facecolor='#FEE2E2', edgecolor='#FCA5A5', lw=1)
b_warn = patches.FancyBboxPatch((x5 + 6.8, 39.5), 4.5, 3.5, boxstyle="round,pad=0.2", facecolor='#FEF3C7', edgecolor='#FCD34D', lw=1)
b_norm = patches.FancyBboxPatch((x5 + 12.0, 39.5), 4.5, 3.5, boxstyle="round,pad=0.2", facecolor='#DCFCE7', edgecolor='#86EFAC', lw=1)
ax.add_patch(b_crit); ax.add_patch(b_warn); ax.add_patch(b_norm)
ax.text(x5 + 3.75, 41.7, '0', fontsize=8.5, fontweight='bold', color='#DC2626', ha='center')
ax.text(x5 + 3.75, 40.2, 'CRITICAL', fontsize=5.5, fontweight='bold', color='#991B1B', ha='center')
ax.text(x5 + 9.05, 41.7, '1', fontsize=8.5, fontweight='bold', color='#D97706', ha='center')
ax.text(x5 + 9.05, 40.2, 'WARNING', fontsize=5.5, fontweight='bold', color='#92400E', ha='center')
ax.text(x5 + 14.25, 41.7, '24', fontsize=8.5, fontweight='bold', color='#16A34A', ha='center')
ax.text(x5 + 14.25, 40.2, 'RESOLVED', fontsize=5.5, fontweight='bold', color='#14532D', ha='center')

# Alert Card 1: Active Warning
ac1 = patches.FancyBboxPatch((x5 + 1.5, 27.5), screen_w - 3, 9.8, boxstyle="round,pad=0.3",
                             facecolor='#FFFBEB', edgecolor='#FCD34D', lw=1.2)
ax.add_patch(ac1)
ax.text(x5 + 2.5, 35.5, '[!] Nocturnal Oxygen Drop Risk', fontsize=7, fontweight='bold', color='#B45309')
ax.text(x5 + screen_w - 2.5, 35.5, '12m ago', fontsize=6, color='#92400E', ha='right')
ax.text(x5 + 2.5, 33.7, 'Predicted DO will drop below 4.5 mg/L', fontsize=6.2, color='#451A03')
ax.text(x5 + 2.5, 32.3, 'around 03:30 AM due to algal respiration.', fontsize=6.2, color='#451A03')
# Action button
act_btn = patches.FancyBboxPatch((x5 + 2.5, 28.5), screen_w - 5, 2.4, boxstyle="round,pad=0.2",
                                 facecolor='#D97706', edgecolor='none')
ax.add_patch(act_btn)
ax.text(x5 + screen_w/2, 29.7, 'View Recommended Action ->', fontsize=5.8, fontweight='bold', color='#FFFFFF', ha='center', va='center')

# Alert Card 2: Resolved
ac2 = patches.FancyBboxPatch((x5 + 1.5, 16.5), screen_w - 3, 9.5, boxstyle="round,pad=0.3",
                             facecolor='#F8FAFC', edgecolor='#E2E8F0', lw=1)
ax.add_patch(ac2)
ax.text(x5 + 2.5, 24.5, '[OK] pH Returned to Safe Zone', fontsize=7, fontweight='bold', color='#059669')
ax.text(x5 + screen_w - 2.5, 24.5, '2h ago', fontsize=6, color='#64748B', ha='right')
ax.text(x5 + 2.5, 22.7, 'pH stabilized at 7.42 following natural', fontsize=6.2, color='#475569')
ax.text(x5 + 2.5, 21.3, 'afternoon buffering. Toxicity index normal.', fontsize=6.2, color='#475569')
ax.text(x5 + 2.5, 18.8, 'Status: Automatically Cleared', fontsize=6, color='#10B981', style='italic')

# Filter pills under
ax.text(x5 + screen_w/2, 13.5, 'Filter: [All]  [Critical]  [Warning]  [Tips]', fontsize=6, ha='center', color='#64748B')

plt.tight_layout()
output_path = r'C:\xampp\htdocs\thesis\pondguard-ai\docs\figure_9_mobile_dashboard_interface.png'
plt.savefig(output_path, dpi=300)
print(f'UI figure saved successfully to: {output_path}')

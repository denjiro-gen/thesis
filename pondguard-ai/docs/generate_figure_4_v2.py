import matplotlib.pyplot as plt
import numpy as np

# Set publication style
plt.style.use('seaborn-v0_8-whitegrid' if 'seaborn-v0_8-whitegrid' in plt.style.available else 'default')
fig, ax = plt.subplots(figsize=(8, 5.5), dpi=300)

# Data points for the 6 hypoxic scenarios (5 trials each = 30 trials)
# Deficits in mg/L (Threshold 5.0 - Initial DO)
# Predicted 24-Hour DO level in mg/L

# S4: Low dissolved oxygen (Normal temp 28-31C, pH 7.2-7.6)
s4_deficits = [1.2, 1.6, 2.0, 2.5, 2.9]
s4_pred_do = [3.2, 2.8, 2.4, 2.0, 1.8]

# S6: Low pH with low DO (Acidic 5.6-6.2, Temp 26-29C)
s6_deficits = [1.6, 1.9, 2.2, 2.5, 2.8]
s6_pred_do = [2.8, 2.5, 2.2, 1.9, 1.6]

# S8: Low DO with elevated ammonia (Dual Crisis)
s8_deficits = [1.8, 2.1, 2.4, 2.7, 3.0]
s8_pred_do = [2.5, 2.1, 1.9, 1.6, 1.4]

# S9: Multiple water quality issues (Extreme Multi-Hazard)
s9_deficits = [2.2, 2.4, 2.7, 2.9, 3.2]
s9_pred_do = [2.1, 1.8, 1.6, 1.4, 1.2]

# S10: High pH and low DO (Post-Bloom Crash - non-linear response)
s10_deficits = [1.4, 1.8, 2.2, 2.5, 2.7]
s10_pred_do = [2.9, 2.6, 2.2, 2.0, 1.7]

# S12: Water quality at threshold boundary (Trials with deficit > 0)
s12_deficits = [0.1, 0.2]
s12_pred_do = [4.7, 4.4]

# Plot lines and markers
ax.plot(s4_deficits, s4_pred_do, marker='o', linewidth=1.8, label='S4: Low DO isolated', color='#0284C7')
ax.plot(s6_deficits, s6_pred_do, marker='s', linewidth=1.8, label='S6: Low pH + low DO', color='#0D9488')
ax.plot(s8_deficits, s8_pred_do, marker='^', linewidth=1.8, label='S8: Low DO + elev. NH3', color='#D97706')
ax.plot(s9_deficits, s9_pred_do, marker='D', linewidth=1.8, label='S9: Multi-hazard issue', color='#DC2626')
ax.plot(s10_deficits, s10_pred_do, marker='v', linewidth=1.8, linestyle='--', label='S10: High pH + low DO', color='#8B5CF6')
ax.scatter(s12_deficits, s12_pred_do, marker='X', s=70, color='#EC4899', label='S12: Boundary deficit', zorder=5)

# Safe Threshold Line
ax.axhline(y=5.0, color='#16A34A', linestyle=':', linewidth=1.5, label='Safe DO Threshold (5.0 mg/L)')

# Annotate S10 inflection
ax.annotate('S10 Non-linear Plateau:\nBiological respiration limit\n(forecasted DO ~2.0 mg/L)',
            xy=(2.2, 2.2), xytext=(1.45, 3.8),
            arrowprops=dict(facecolor='#475569', shrink=0.08, width=1, headwidth=6),
            fontsize=8.5, color='#1E293B',
            bbox=dict(boxstyle='round,pad=0.3', facecolor='#F8FAFC', edgecolor='#CBD5E1', alpha=0.9))

# Labels and formatting
ax.set_xlabel('Measured Dissolved Oxygen Deficit (Threshold 5.0 mg/L − Measured DO, mg/L)', fontsize=10.5, fontweight='bold', labelpad=8)
ax.set_ylabel('Random Forest Forecasted 24-Hour DO (mg/L)', fontsize=10.5, fontweight='bold', labelpad=8)
ax.set_title('Figure 4.X. Random Forest 24-Hour Forecasted DO Trajectory vs. Measured DO Deficit\nAcross Hypoxic Scenarios Below 5.0 mg/L Threshold (30 Trials)', 
             fontsize=11, fontweight='bold', pad=12)

ax.set_xlim(0, 3.5)
ax.set_ylim(0, 6.0)
ax.grid(True, linestyle='--', alpha=0.5)
ax.legend(loc='upper right', frameon=True, fontsize=8.5, framealpha=0.9)

plt.tight_layout()
output_path = r'C:\xampp\htdocs\thesis\pondguard-ai\docs\figure_4_predicted_do_trajectory_vs_deficit.png'
plt.savefig(output_path, dpi=300)
print(f'Chart successfully saved to {output_path}')

import matplotlib.pyplot as plt
import numpy as np

# Set publication style
plt.style.use('seaborn-v0_8-whitegrid' if 'seaborn-v0_8-whitegrid' in plt.style.available else 'default')
fig, ax = plt.subplots(figsize=(8, 5.5), dpi=300)

# Data points for the 6 hypoxic scenarios (5 trials each = 30 trials)
# Deficits in mg/L (Threshold 5.0 - Initial DO)
# Predicted aeration output in minutes

# S4: Low dissolved oxygen (Normal temp 28-31C, pH 7.2-7.6)
s4_deficits = [1.2, 1.6, 2.0, 2.5, 2.9]
s4_aeration = [24.5, 33.0, 42.0, 52.0, 58.0]

# S6: Low pH with low DO (Acidic 5.6-6.2, Temp 26-29C)
s6_deficits = [1.6, 1.9, 2.2, 2.5, 2.8]
s6_aeration = [28.0, 37.5, 47.0, 56.5, 62.0]

# S8: Low DO with elevated ammonia (Dual Crisis)
s8_deficits = [1.8, 2.1, 2.4, 2.7, 3.0]
s8_aeration = [45.0, 55.0, 66.0, 74.0, 80.0]

# S9: Multiple water quality issues (Extreme Multi-Hazard)
s9_deficits = [2.2, 2.4, 2.7, 2.9, 3.2]
s9_aeration = [55.0, 64.0, 76.0, 84.0, 90.0]

# S10: High pH and low DO (Post-Bloom Crash - non-linear response!)
s10_deficits = [1.4, 1.8, 2.2, 2.5, 2.7]
s10_aeration = [20.0, 31.0, 45.0, 48.0, 45.5]

# S12: Water quality at threshold boundary (Trials with deficit > 0)
s12_deficits = [0.1, 0.2]
s12_aeration = [9.0, 12.0]

# Plot lines and markers
ax.plot(s4_deficits, s4_aeration, marker='o', linewidth=1.8, label='S4: Low DO isolated', color='#0284C7')
ax.plot(s6_deficits, s6_aeration, marker='s', linewidth=1.8, label='S6: Low pH + low DO', color='#0D9488')
ax.plot(s8_deficits, s8_aeration, marker='^', linewidth=1.8, label='S8: Low DO + elev. NH3', color='#D97706')
ax.plot(s9_deficits, s9_aeration, marker='D', linewidth=1.8, label='S9: Multi-hazard issue', color='#DC2626')
ax.plot(s10_deficits, s10_aeration, marker='v', linewidth=1.8, linestyle='--', label='S10: High pH + low DO', color='#8B5CF6')
ax.scatter(s12_deficits, s12_aeration, marker='X', s=70, color='#EC4899', label='S12: Boundary deficit', zorder=5)

# Annotate S10 non-linear inflection (similar to the callout in Figure 5 of the reference paper)
ax.annotate('S10 non-linear plateau:\ndeficit 2.2-2.7 mg/L, ~46 min\n(suppressed ammonia volatilization)',
            xy=(2.2, 45.0), xytext=(1.45, 12.0),
            arrowprops=dict(facecolor='#475569', shrink=0.08, width=1, headwidth=6),
            fontsize=8.5, color='#1E293B',
            bbox=dict(boxstyle='round,pad=0.3', facecolor='#F8FAFC', edgecolor='#CBD5E1', alpha=0.9))

# Labels and formatting
ax.set_xlabel('Dissolved Oxygen Deficit (Threshold 5.0 mg/L − Initial DO, mg/L)', fontsize=10.5, fontweight='bold', labelpad=8)
ax.set_ylabel('Predicted Aeration Duration (minutes)', fontsize=10.5, fontweight='bold', labelpad=8)
ax.set_title('Figure 4.X. Random Forest-Predicted Paddlewheel Aeration Runtime vs. DO Deficit\nAcross Hypoxic Scenarios Below 5.0 mg/L Threshold (30 Trials)', 
             fontsize=11, fontweight='bold', pad=12)

ax.set_xlim(0, 3.5)
ax.set_ylim(0, 100)
ax.grid(True, linestyle='--', alpha=0.5)
ax.legend(loc='upper left', frameon=True, fontsize=8.5, framealpha=0.9)

plt.tight_layout()
output_path = r'C:\xampp\htdocs\thesis\pondguard-ai\docs\figure_4_predicted_aeration_vs_deficit.png'
plt.savefig(output_path, dpi=300)
print(f'Chart successfully saved to {output_path}')

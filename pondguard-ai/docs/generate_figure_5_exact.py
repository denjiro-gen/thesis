import matplotlib.pyplot as plt
import numpy as np

# Set clean academic publication style
plt.style.use('seaborn-v0_8-whitegrid' if 'seaborn-v0_8-whitegrid' in plt.style.available else 'default')
fig, ax = plt.subplots(figsize=(7.5, 6), dpi=300)

# ─────────────────────────────────────────────────────────────────────────────
# In the reference paper (Figure 5):
# X-axis: Moisture deficit (Threshold - measured value)
# Y-axis: Predicted output (Amount of deficit/drop predicted by model) -> Slopes UPWARDS!
# ─────────────────────────────────────────────────────────────────────────────

# S4: Low DO isolated (Normal temp 28-31C, pH 7.2-7.6)
s4_deficits = [1.2, 1.6, 2.0, 2.5, 2.9]
s4_drop = [1.8, 2.2, 2.6, 3.0, 3.2]

# S6: Low pH with low DO (Acidic 5.6-6.2, Temp 26-29C)
s6_deficits = [1.6, 1.9, 2.2, 2.5, 2.8]
s6_drop = [2.2, 2.5, 2.8, 3.1, 3.4]

# S8: Low DO with elevated ammonia (Dual Crisis)
s8_deficits = [1.8, 2.1, 2.4, 2.7, 3.0]
s8_drop = [2.5, 2.9, 3.1, 3.4, 3.6]

# S9: Multiple water quality issues (Extreme Multi-Hazard)
s9_deficits = [2.2, 2.4, 2.7, 2.9, 3.2]
s9_drop = [2.9, 3.2, 3.4, 3.6, 3.8]

# S10: High pH and low DO (Post-bloom crash with IRREGULAR non-linear dip!)
# Rises from 1.4 to 2.2 mg/L, then drops at 2.5 and 2.7 mg/L!
s10_deficits = [1.4, 1.8, 2.2, 2.5, 2.7]
s10_drop = [2.1, 2.7, 3.0, 2.4, 1.9]

# S12: Boundary condition (Slight deficit just below threshold 5.0 mg/L)
s12_deficits = [0.1, 0.2]
s12_drop = [0.3, 0.6]

# Colors and marker styles matching academic publication
c_s4 = '#1f77b4'   # blue
c_s6 = '#2ca02c'   # green
c_s8 = '#ff7f0e'   # orange
c_s9 = '#d62728'   # red
c_s10 = '#bcbd22'  # olive yellow/gold (like S10 in ref paper)
c_s12 = '#e377c2'  # pink

# Plot lines and markers
ax.plot(s4_deficits, s4_drop, marker='o', markersize=6, linewidth=1.6, label='S4: low DO isolated', color=c_s4)
ax.plot(s6_deficits, s6_drop, marker='s', markersize=6, linewidth=1.6, label='S6: low pH, low DO', color=c_s6)
ax.plot(s8_deficits, s8_drop, marker='^', markersize=6, linewidth=1.6, label='S8: low DO, high NH3', color=c_s8)
ax.plot(s9_deficits, s9_drop, marker='D', markersize=5.5, linewidth=1.6, label='S9: multi-hazard issues', color=c_s9)
ax.plot(s10_deficits, s10_drop, marker='v', markersize=6, linewidth=1.6, linestyle='--', label='S10: high pH, low DO', color=c_s10)
ax.plot(s12_deficits, s12_drop, marker='+', markersize=8, linewidth=1.6, linestyle=':', label='S12: boundary trials', color=c_s12)

# Annotate the S10 irregular dip (identically formatted to Figure 5 in the reference paper!)
ax.annotate('S10, deficit 2.7:\n1.9 mg/L drop',
            xy=(2.7, 1.9), xytext=(2.15, 1.2),
            arrowprops=dict(facecolor='#334155', arrowstyle='->', lw=1.2),
            fontsize=8.5, color='#0F172A',
            bbox=dict(boxstyle='square,pad=0.25', facecolor='#F8FAFC', edgecolor='#CBD5E1', lw=0.8))

# Axis ranges and ticks
ax.set_xlim(0, 3.5)
ax.set_ylim(0, 4.5)

# Axis labels matching reference paper conventions
ax.set_xlabel('Dissolved oxygen deficit (threshold 5.0 mg/L − measured DO, mg/L)', fontsize=9.5, fontweight='normal', labelpad=8)
ax.set_ylabel('Predicted 24-hour dissolved oxygen decline, ΔDO (mg/L)', fontsize=9.5, fontweight='normal', labelpad=8)

# Legend placed in upper-left corner with small compact frame
ax.legend(loc='upper left', frameon=True, fontsize=8, framealpha=0.95, edgecolor='#CBD5E1')

ax.grid(True, linestyle='-', linewidth=0.5, color='#E2E8F0')
ax.tick_params(direction='out', length=4, width=0.8, colors='#334155', labelsize=9)

plt.tight_layout()
output_path = r'C:\xampp\htdocs\thesis\pondguard-ai\docs\figure_5_predicted_do_drop_vs_deficit.png'
plt.savefig(output_path, dpi=300)
print(f'Figure 5 successfully saved to: {output_path}')

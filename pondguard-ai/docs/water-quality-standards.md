# PondGuard AI — Aquaculture Water Quality Thresholds Reference

Scientifically verified water quality tolerance standards implemented in PondGuard AI edge server and mobile monitoring system.

---

## 1. Water Quality Threshold Table by Species

| Fish / Crustacean Species | Scientific Name | Optimal Dissolved Oxygen (DO) | Critical Hypoxia (DO Danger) | Optimal pH Range | Critical pH Limits | Toxic Ammonia ($\text{NH}_3$) Limit | Optimal Water Temp | Scientific Reference Source |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Tilapia** | *Oreochromis niloticus* | **$\ge 5.0$ mg/L** | $< 3.0$ mg/L | **$7.0 - 8.5$** | $< 5.5$ or $> 9.8$ | $< 0.05$ mg/L (Crit: $>0.10$) | $26.0 - 31.0\ ^\circ\text{C}$ | FAO Fisheries Tech Paper 449; Boyd & Tucker (1998) |
| **Crayfish / Redclaw** | *Cherax quadricarinatus* | **$\ge 6.0$ mg/L** | $< 4.0$ mg/L | **$7.2 - 8.4$** | $< 6.5$ or $> 9.2$ | $< 0.02$ mg/L (Crit: $>0.05$) | $24.0 - 30.0\ ^\circ\text{C}$ | Jones (1995); Masser & Rouse (1997) |
| **Milkfish / Bangus** | *Chanos chanos* | **$\ge 5.5$ mg/L** | $< 3.5$ mg/L | **$7.5 - 8.5$** | $< 6.5$ or $> 9.2$ | $< 0.03$ mg/L (Crit: $>0.08$) | $26.0 - 32.0\ ^\circ\text{C}$ | SEAFDEC Manual; Bagarinao (1994) |
| **Catfish / Hito** | *Clarias gariepinus* | **$\ge 4.0$ mg/L** | $< 1.5$ mg/L | **$6.8 - 8.5$** | $< 6.0$ or $> 9.5$ | $< 0.05$ mg/L (Crit: $>0.15$) | $26.0 - 32.0\ ^\circ\text{C}$ | Viveen et al. (1985); FAO Catfish Manual |
| **Freshwater Shrimp / Ulang** | *Macrobrachium rosenbergii* | **$\ge 6.0$ mg/L** | $< 4.0$ mg/L | **$7.4 - 8.5$** | $< 6.5$ or $> 9.2$ | $< 0.02$ mg/L (Crit: $>0.05$) | $27.0 - 31.0\ ^\circ\text{C}$ | FAO Fisheries Tech Paper 428 (New, 2002) |
| **Common / Grass Carp** | *Cyprinus carpio* | **$\ge 5.0$ mg/L** | $< 3.0$ mg/L | **$7.0 - 8.2$** | $< 6.0$ or $> 9.4$ | $< 0.03$ mg/L (Crit: $>0.06$) | $22.0 - 28.0\ ^\circ\text{C}$ | Horvath et al. (1992); FAO Synopsis 31 |
| **Pangasius** | *Pangasianodon hypophthalmus* | **$\ge 4.5$ mg/L** | $< 2.5$ mg/L | **$6.8 - 8.2$** | $< 6.0$ or $> 9.2$ | $< 0.04$ mg/L (Crit: $>0.08$) | $26.0 - 32.0\ ^\circ\text{C}$ | Phuong & Oanh (2010); NACA BMPs |
| **Mud Crab** | *Scylla serrata* | **$\ge 5.0$ mg/L** | $< 3.5$ mg/L | **$7.5 - 8.5$** | $< 6.8$ or $> 9.2$ | $< 0.02$ mg/L (Crit: $>0.05$) | $26.0 - 32.0\ ^\circ\text{C}$ | SEAFDEC Mangrove Crab Manual |

---

## 2. Key Parameter Biological Explanations

### 1. Dissolved Oxygen (DO)
* **What it does**: Essential for cellular respiration in fish and beneficial nitrifying bacteria.
* **Diurnal Pattern**: Rises during sunny daytime due to microalgae photosynthesis (often peaking at 8–10 mg/L at 2:00 PM), and crashes before dawn (often dipping below 3–4 mg/L between 3:00 AM – 6:00 AM) due to combined fish and algae respiration.
* **Farmer Action**: Run paddlewheel / surface aerators during nocturnal dips before DO drops below critical hypoxia.

### 2. Potential of Hydrogen (pH)
* **What it does**: Measures water acidity (<7.0) vs alkalinity (>7.0).
* **Diurnal Pattern**: Rises in the afternoon as phytoplankton consume dissolved carbon dioxide ($CO_2$), and falls overnight as $CO_2$ is released.
* **Toxicity Interaction**: High pH (>8.5) causes ammonium ($NH_4^+$) to shift rapidly into toxic un-ionized ammonia ($NH_3$), increasing fish mortality.

### 3. Total Ammonia Nitrogen (TAN) vs Toxic Un-ionized Ammonia ($\text{NH}_3$)
* **What it does**: Excreted by fish gills and produced by decomposing excess feed and feces.
* **Chemistry**: Total Ammonia Nitrogen (TAN) exists in two forms in equilibrium:
  $$\text{TAN} = \text{NH}_4^+ \text{ (non-toxic ammonium)} + \text{NH}_3 \text{ (lethal un-ionized ammonia)}$$
* **The Emerson et al. (1975) Equation**:
  The toxic fraction ($\text{NH}_3$) depends strictly on **water temperature** and **pH**:
  $$pKa = \frac{2729.92}{T_K} + 0.09018$$
  $$f = \frac{1}{10^{(pKa - \text{pH})} + 1}$$
  $$\text{Toxic NH}_3 = \text{TAN} \times f$$
  *Example*: At pH 7.0 and 28°C, only **0.6%** of TAN is toxic. But at pH 8.5 and 28°C, over **15%** of TAN becomes lethal!

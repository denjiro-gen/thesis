# PondGuard AI — Machine Learning Methodology & Predictive Modeling

## 1. Aquaculture Chemical & Biological Dynamics

Water quality in fish ponds exhibits pronounced **diurnal (24-hour) cyclical dynamics** governed by solar radiation, phytoplankton photosynthesis, and aquatic respiration:

### 1.1 Dissolved Oxygen (DO) Diurnal Cycle
- **Daylight (07:00 – 17:00):** Sunlight drives phytoplankton photosynthesis:
  $$6CO_2 + 6H_2O + \text{photons} \rightarrow C_6H_{12}O_6 + 6O_2$$
  DO supersaturates the surface water, often peaking between 14:00 and 16:00 (reaching 8–12 mg/L).
- **Nighttime (18:00 – 06:00):** Photosynthesis stops. Total biological respiration (fish, zooplankton, benthic bacteria decomposing organic waste and uneaten feed) consumes DO continuously.
- **Predawn Danger Zone (03:00 – 06:00):** DO reaches its absolute minimum. If solar radiation was low the previous afternoon or stocking density is excessive, DO drops below critical survival levels (< 3.0 mg/L for Tilapia, < 2.0 mg/L for Pangasius), causing catastrophic fish mortality.

### 1.2 pH Dynamics
- During peak daytime photosynthesis, algae consume dissolved carbon dioxide ($CO_2$), shifting the carbonate equilibrium:
  $$CO_2 + H_2O \rightleftharpoons H_2CO_3 \rightleftharpoons HCO_3^- + H^+$$
  As acidic $CO_2$ is depleted, **pH rises sharply** (frequently peaking between 8.5 and 9.2).
- At night, $CO_2$ is released through respiration, forming carbonic acid and causing **pH to drop** (typically to 7.0–7.5).

### 1.3 Ammonia Equilibrium & Toxicity
- Total Ammonia Nitrogen (TAN) increases from fish protein metabolism (excreted via gills) and decomposition of nitrogenous sludge.
- Toxic un-ionized ammonia ($NH_3$) proportion depends exponentially on temperature and pH according to the Emerson (1975) equation:
  $$pK_a = 0.09018 + \frac{2729.92}{273.15 + T_C}$$
  $$f = \frac{1}{10^{(pK_a - pH)} + 1}$$
- **Compound Hazard:** At 15:00 on a sunny day, high pH (>8.8) combined with high afternoon water temperature (>31°C) can turn an otherwise safe TAN level into a lethal $NH_3$ toxicity event!

---

## 2. Machine Learning Problem Formulation

We frame water quality forecasting as an **autoregressive multi-step time-series regression task**:
Given historical sensor measurements $X_{t-k:t}$ and pond profile features $C$, forecast the future trajectories of parameter vector $Y = [\text{DO}, \text{pH}, \text{Ammonia}]$ at horizon $h \in \{24\text{h}, 48\text{h}\}$:

$$\hat{Y}_{t+h} = f_\theta(X_{t-k:t}, C, \tau)$$

where $\tau$ represents cyclical temporal features.

---

## 3. Baselines & Benchmark Models

To scientifically evaluate our machine-learning model (as required for an engineering thesis defense), we compare against two rigorous baselines:

### Baseline 1: Naive Persistence
Assumes tomorrow's value will equal current value:
$$\hat{Y}_{t+h}^{\text{pers}} = Y_t$$

### Baseline 2: Diurnal Seasonal Persistence
Assumes tomorrow's value at hour $k$ will match yesterday's value at the exact same solar hour:
$$\hat{Y}_{t+h}^{\text{diurnal}} = Y_{t+h-24\text{h}}$$

### Proposed Machine Learning Model: Lagged Random Forest Regressor
- **Architecture:** Multi-Output Random Forest Regressor with 150 estimators, max depth 12.
- **Why Random Forest initially:**
  - Robust against non-linear interactions between temperature, solar time, and water parameters.
  - Resilient against outliers caused by sensor noise.
  - Does not require GPU acceleration, executing inference in < 150ms on a Raspberry Pi 4 CPU.
  - Can output feature importances to validate physical principles.

---

## 4. Feature Engineering Pipeline

For every time step $t$ (sampled at 15-minute or 1-hour resampled intervals):

1. **Temporal Harmonic Features:**
   - $\sin(2\pi \cdot \text{hour} / 24)$, $\cos(2\pi \cdot \text{hour} / 24)$
   - $\sin(2\pi \cdot \text{day\_of\_year} / 365)$, $\cos(2\pi \cdot \text{day\_of\_year} / 365)$
2. **Autoregressive Lags:**
   - Historical lags at $t - 1\text{h}, t - 2\text{h}, t - 3\text{h}, t - 6\text{h}, t - 12\text{h}, t - 24\text{h}$ for DO, pH, Ammonia, and Temperature.
3. **Rolling Window Aggregations:**
   - 6-hour and 24-hour rolling mean, standard deviation, min, max, and rate-of-change ($\Delta / \Delta t$).
4. **Physical / Biological Context:**
   - Current water temperature ($T_C$).
   - Pond surface area to depth ratio ($A / D$).
   - Stocking density ($\text{fish} / \text{m}^2$).
   - Active aeration schedule flag ($1$ if aerator runs at hour $h$, else $0$).

---

## 5. Prevention of Data Leakage & Validation Protocol

- **Strict Chronological Splitting:**
  - Standard randomized K-Fold cross validation is **strictly prohibited** because it causes severe lookahead leakage in autocorrelated time-series.
  - We employ `TimeSeriesSplit` (Walk-forward chronological validation):
    - Split 1: Train 0–60%, Test 60–70%
    - Split 2: Train 0–70%, Test 70–80%
    - Split 3: Train 0–80%, Test 80–100%
- **Evaluation Metrics Reported:**
  - Mean Absolute Error (MAE): $\frac{1}{N} \sum |y - \hat{y}|$
  - Root Mean Squared Error (RMSE): $\sqrt{\frac{1}{N} \sum (y - \hat{y})^2}$
  - Mean Absolute Percentage Error (MAPE)
  - Relative Skill Score over Baseline: $\text{SS} = 1 - \frac{\text{RMSE}_{\text{model}}}{\text{RMSE}_{\text{persistence}}}$

---

## 6. Risk Engine Separation

Machine learning algorithms forecast **measurements**, but they **must never autonomously prescribe treatments or classify hazard levels**.

Hazard classification is evaluated by a deterministic, rule-based **Aquaculture Risk Engine** referencing scientific limits:

| Parameter | Species | Optimal Range | Warning Level | Critical Hazard Level |
| :--- | :--- | :--- | :--- | :--- |
| **DO** | Tilapia (*O. niloticus*) | 5.0 – 9.0 mg/L | 3.0 – 4.9 mg/L | < 3.0 mg/L |
| **DO** | Pangasius (*P. hypophthalmus*) | 4.0 – 8.0 mg/L | 2.5 – 3.9 mg/L | < 2.0 mg/L |
| **DO** | Catfish (*Clarias*) | 4.0 – 8.0 mg/L | 2.0 – 3.9 mg/L | < 1.5 mg/L |
| **pH** | All Freshwater Species | 6.5 – 8.5 | 6.0 – 6.4 OR 8.6 – 9.0 | < 5.5 OR > 9.5 |
| **Un-ionized $NH_3$** | All Freshwater Species | < 0.02 mg/L | 0.02 – 0.05 mg/L | > 0.05 mg/L |

If a predicted or current reading breaches a threshold:
1. Severity is designated `WARNING` or `CRITICAL`.
2. Advisory protocol is looked up in the peer-reviewed guidance dictionary (e.g. "Activate paddlewheel aerator immediately", "Withhold feeding to prevent ammonia spike", "Exchange 20% bottom water").

# PondGuard AI — Scientific Sensor Calibration, Validation & DO Response Guide

Comprehensive guide for calibrating, diagnosing, and testing the **DFRobot Dissolved Oxygen Sensor V1.0**, the **PH-4502C Analog pH Sensor**, and the **MQ-137 Headspace Ammonia Gas Sensor**.

---

## 1. Root Cause Diagnosis: Why the DO Reading Stays Below 1 mg/L

During testing with an oxygen pump, several physical and algorithmic factors caused the DO reading to remain near or below 1 mg/L:

### A. The Mathematical Cause in Firmware (Hardcoded $V_{\text{air\_sat}}$)
* In the previous code, the air-saturation calibration voltage was hardcoded to `1.84 V` (`_doAirSatV = 1.84f`).
* At 28°C, water saturated with air holds **$7.83\text{ mg/L}$** of dissolved oxygen.
* The previous formula was:
  $$\text{DO} = \frac{V_{\text{measured}}}{1.84} \times 7.83$$
* If your physical probe outputs **$0.25\text{ V}$** in water or air (due to probe sensitivity, supply voltage, or electrolyte level), the formula calculated:
  $$\text{DO} = \frac{0.25}{1.84} \times 7.83 = 1.06\text{ mg/L}$$
* Even if an oxygen pump increased water DO to full saturation, the probe's electrical output was divided by an uncalibrated $1.84\text{ V}$, suppressing the result below 1–2 mg/L.

### B. Physical Probe Condition (The Galvanic Cell)
* The DFRobot V1.0 probe is a **Galvanic Cell** (Lead anode, Silver cathode, Teflon membrane).
* **0.5 M NaOH Electrolyte**: Unlike optical sensors, a galvanic probe requires a liquid electrolyte solution (**$0.5\text{ mol/L NaOH}$**) inside the membrane cap. If the probe was shipped dry, or the solution leaked or dried out, **no electrochemical current flows**, and the probe outputs only baseline circuit noise (~0.05V to 0.2V).
* **Oxygen Consumption & Boundary Layer**: Galvanic probes *consume* oxygen at the cathode surface. In stagnant water, oxygen directly at the membrane tip is consumed within 30 seconds, forming an artificial micro-depletion layer. **The probe must be gently agitated or have water flow ($0.1 - 0.3\text{ m/s}$) across the tip.**
* **Air Bubbles on the Membrane**: Bubbles from the oxygen pump clinging to the outside of the Teflon membrane or bubbles trapped inside the electrolyte cap block water contact.

### C. ESP32 ADC Non-Linearity
* Standard ESP32 ADC reads using `(avg * 3.3) / 4095.0` are non-linear, especially in the 0–500 mV region.
* **Fix Applied**: Upgraded to `analogReadMilliVolts()`, which uses the Espressif factory eFuse calibration curve stored inside your ESP32 chip.

---

## 2. Sensor Mathematical Models & Formulas

### 1. Dissolved Oxygen (DO) Model
The sensor output voltage is linearly proportional to the partial pressure of dissolved oxygen across the permeable Teflon membrane:

$$\text{DO} = \frac{V_{\text{measured}} - V_{\text{zero}}}{V_{\text{air\_sat}} - V_{\text{zero}}} \times \text{DO}_{\text{sat}}(T)$$

Where:
* $V_{\text{measured}}$ = Real-time voltage read on GPIO 34 (mV).
* $V_{\text{zero}}$ = Voltage measured in a 0 mg/L solution (e.g., 5% sodium sulfite $Na_2SO_3$), or baseline zero offset (~40 mV).
* $V_{\text{air\_sat}}$ = Voltage measured when the probe is held in open, water-saturated air (100% saturation).
* $\text{DO}_{\text{sat}}(T)$ = Freshwater saturation concentration at temperature $T$ (°C) and 1 atm pressure, calculated using the standard **APHA / Benson & Krause (1984)** polynomial:

$$\text{DO}_{\text{sat}}(T) = 14.652 - 0.41022 T + 0.007991 T^2 - 0.000077774 T^3$$

*Reference Values*:
* At $20^\circ\text{C}$: $9.09\text{ mg/L}$
* At $25^\circ\text{C}$: $8.26\text{ mg/L}$
* At $28^\circ\text{C}$: $7.83\text{ mg/L}$
* At $30^\circ\text{C}$: $7.56\text{ mg/L}$

---

### 2. pH Model (PH-4502C Module)
The glass combination electrode produces a voltage according to the Nernst equation, amplified by the on-board op-amp:

$$\text{pH} = 7.00 + \text{slope} \times (V_{\text{measured}} - V_{\text{neutral}})$$

$$\text{slope} = \frac{7.00 - 4.01}{V_{\text{neutral}} - V_{\text{acid}}}$$

Where:
* $V_{\text{neutral}}$ = Voltage measured in Standard Buffer pH 7.00 (typically ~2500 mV, adjustable via the blue trimpot).
* $V_{\text{acid}}$ = Voltage measured in Standard Buffer pH 4.01 (typically ~3030 mV).
* Temperature Compensation:
  $$\text{pH}_{\text{comp}} = \text{pH} + 0.003 \times (25.0 - T)$$

---

### 3. Ammonia Sensor Interpretation (MQ-137 Ambient Gas)
* **Crucial Scientific Distinction**: The MQ-137 is a **gas sensor positioned in the air headspace above the pond**. It is **NOT** a submerged water-ammonia probe.
* **Why MQ-137 voltage cannot be converted directly to dissolved TAN**:
  Dissolved ammonium ($NH_4^+$) and dissolved aqueous ammonia ($NH_3$) stay in solution unless stripped by turbulent aeration, high water temperature, or alkaline pH ($>8.5$). In ambient outdoor air, gaseous ammonia disperses immediately with wind.
* **How PondGuard AI handles MQ-137**:
  * Labeled as `GAS_AIR_MQ137` (headspace air monitor).
  * Reports raw voltage / relative air index.
  * For certified aqueous TAN monitoring, an electrochemical ISE probe (e.g., Vernier, Bante, or lab test kit) is recommended.

#### When Valid Aqueous TAN is Measured:
The toxic fraction ($\text{NH}_3\text{-N}$) is calculated using the **Emerson et al. (1975)** equilibrium equation:

$$pK_a = \frac{2729.92}{T_K} + 0.09018 \quad (T_K = T_{^\circ\text{C}} + 273.15)$$

$$f_{\text{NH}_3} = \frac{1}{10^{(pK_a - \text{pH})} + 1}$$

$$\text{Toxic NH}_3\text{-N} = \text{TAN} \times f_{\text{NH}_3}$$

---

## 3. Step-by-Step Interactive Calibration (Using the Serial Monitor)

Calibration values are permanently saved in the ESP32 Flash memory (**NVS Preferences**) and survive reboots and power outages.

### Step 1: Open the Serial Monitor
In your VS Code terminal, run:
```powershell
& "$env:USERPROFILE\.platformio\penv\Scripts\pio.exe" device monitor -b 115200
```
Type **`HELP`** and press Enter to view the calibration menu.

### Step 2: Calibrate the Dissolved Oxygen Probe (100% Air Saturation)
1. Remove the probe from water.
2. Gently blot the Teflon membrane dry with a soft tissue (do not scratch or press hard on the membrane).
3. Hold the probe in open air (or suspend it 1 cm above water in a closed container for 100% relative humidity).
4. Wait 60–90 seconds for the voltage to stabilize.
5. In the Serial Monitor, type:
   ```text
   CAL DO_AIR
   ```
6. The ESP32 will record the physical millivolts (e.g., 850 mV or 1600 mV) and save it as your $100\%$ saturation point.

*(Optional)* **Zero-Oxygen Calibration ($0\text{ mg/L}$)**:
1. Submerge the probe in a freshly prepared 5% Sodium Sulfite ($Na_2SO_3$) zero-oxygen solution.
2. Wait 3 minutes, then type:
   ```text
   CAL DO_ZERO
   ```

### Step 3: Calibrate the pH Sensor (2-Point Buffer Method)
1. Rinse the pH probe with distilled water and blot dry.
2. Submerge the probe in **pH 7.00 Buffer Solution**. Stir gently and wait 60 seconds.
3. In the Serial Monitor, type:
   ```text
   CAL PH7
   ```
4. Rinse the probe with distilled water and submerge in **pH 4.01 Buffer Solution**.
5. Wait 60 seconds, then type:
   ```text
   CAL PH4
   ```
6. The ESP32 will calculate the exact slope and offset and save them to flash memory.

### Step 4: Verify Calibration
Type:
```text
CAL STATUS
```
It will display:
```text
─── Current Calibration Parameters (NVS Stored) ───
  DO 100% Air Saturation : 1640.2 mV
  DO 0% Zero-Oxygen     : 42.1 mV
  pH 7.00 Buffer Voltage : 2510.5 mV
  pH 4.01 Buffer Voltage : 3045.0 mV
  Derived pH Slope       : -5.59 pH/V
───────────────────────────────────────────────────
```

---

## 4. Oxygen Pump Aeration Test Procedure

Follow this procedure to verify DO response without manipulating formulas:

1. **Prepare Water**:
   * Fill a 5–10 liter bucket or tank with water.
   * If testing from low DO, you can gently boil and cool the water or use water that has sat undisturbed overnight.
2. **Initial Measurement**:
   * Submerge the calibrated DO probe into the water.
   * Gently stir the probe (0.2 m/s). Record:
     * Raw ADC counts
     * Measured mV
     * Initial DO (mg/L)
3. **Start Aeration**:
   * Turn on the oxygen pump with an airstone placed on the opposite side of the bucket.
   * *Note*: Do not place the probe directly inside the rising bubble plume; bubbles clinging to the membrane tip will cause erratic readings.
4. **Log Equilibrium**:
   * Record readings at 0 min, 5 min, 10 min, 15 min, and 20 min.
   * You will observe the raw voltage and calculated DO gradually rise until reaching the saturation asymptote (~$7.8\text{ mg/L}$ at 28°C).

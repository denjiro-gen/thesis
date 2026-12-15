# PondGuard AI — Hardware Wiring & Electrical Specification

## 1. Electrical Architecture Overview

The PondGuard AI sensor node is designed around the **ESP32-WROOM-32** microcontroller, powered by an off-grid solar-photovoltaic charging system with 18650 Li-ion batteries.

```
+-----------------------------------------------------------------------------------------+
|                                    POWER ARCHITECTURE                                   |
|                                                                                         |
|  [Solar Panel 18V 30W] ---> [Charge Controller 12V 10A] <---> [18650 3S Battery 12V]    |
|                                     |                                                   |
|                                     v                                                   |
|                         [DC-DC Buck Converter 5V 2A]                                    |
|                                     |                                                   |
|                    +----------------+----------------+                                  |
|                    |                                 |                                  |
|                    v                                 v                                  |
|          [5V Rail (Sensors/Boards)]        [ESP32 VIN / 3.3V LDO]                       |
+-----------------------------------------------------------------------------------------+
```

---

## 2. GPIO Pinout & Sensor Interfacing

The table below provides the production pin assignments for the ESP32 node.

| Sensor / Module | Hardware Model Example | Interface Type | ESP32 GPIO | Operating Voltage | Notes & Signal Conditioning |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Dissolved Oxygen (DO)** | DFRobot Gravity Analog DO / Atlas EZO-DO | Analog ADC (0–3.0V) or UART RX/TX | **GPIO 34** (ADC1_CH6) *(Placeholder)* | 3.3V–5.0V | Input only; requires galvanic isolator board if sharing ground with pH to prevent ground loops. |
| **pH Sensor** | DFRobot Gravity Analog pH V2 | Analog ADC (0–3.0V) | **GPIO 32** (ADC1_CH4) *(Placeholder)* | 5.0V (Signal 0–3.3V) | High-impedance BNC probe with signal amplifier. Neutral pH 7.0 corresponds to ~1.5V–1.65V. |
| **Ammonia (Aqueous)** | Industrial TAN / ISE Transmitter / RS485 | Analog (0–3.3V) / UART / Modbus | **GPIO 33** (ADC1_CH5) / GPIO 16 (RX2), 17 (TX2) | 5.0V / 12V | *See Section 3 for critical scientific and chemical distinction.* |
| **Water Temperature** | Dallas DS18B20 Waterproof Probe | 1-Wire Digital Bus | **GPIO 4** | 3.3V / 5.0V | Requires a 4.7kΩ pull-up resistor between VCC and DATA line. |
| **Battery Voltage** | Resistor Divider (100kΩ / 27kΩ) | Analog ADC (0–3.3V) | **GPIO 36** (SENSOR_VP / ADC1_CH0) | Max 15V in | Division factor $K = \frac{27}{100 + 27} = 0.2126$. 12.6V battery yields 2.68V at ADC. |
| **Solar Current & Bus Voltage** | INA219 High-Side Power Sensor | I2C Bus | **GPIO 21** (SDA)<br>**GPIO 22** (SCL) | 3.3V Logic | Measures solar panel charging current up to ±3.2A and solar bus voltage up to 26V. |
| **Status RGB LED** | Common Cathode RGB LED | Digital Outputs (PWM) | **GPIO 25** (Red)<br>**GPIO 26** (Green)<br>**GPIO 27** (Blue) | 3.3V (220Ω resistors) | Indicates connection state: Blinking blue (Wi-Fi connecting), solid green (healthy), red (sensor/sync fault). |
| **Calibration / Reset Button** | Tactile Pushbutton | Active Low Interrupt | **GPIO 0** / **GPIO 14** | 3.3V (Internal pull-up) | Short press: trigger forced transmission. 5-sec hold: factory network reset. |

> [!IMPORTANT]
> **ADC Pin Constraint on ESP32:**  
> When Wi-Fi is active, **ADC2** (GPIOs 0, 2, 4, 12, 13, 14, 15, 25, 26, 27) is used internally by the Wi-Fi driver and will return invalid readings or crash if read. Therefore, **all analog sensors (DO, pH, Ammonia, Battery) must strictly use ADC1** (GPIO 32, 33, 34, 35, 36, 39).

---

## 3. Scientific Note on Aquatic Ammonia Sensing

A critical scientific distinction is required for fish pond ammonia monitoring:

1. **Air vs. Water Sensors:**
   - Cheap gas sensors such as the **MQ-137** measure gaseous $NH_3$ in ambient air (in ppm), **not dissolved aqueous ammonia in water**. Deploying an MQ sensor directly in pond water will destroy it.
   - For true dissolved ammonia, aquaculture requires an **Ion-Selective Electrode (ISE)** probe measuring Ammonium ($NH_4^+$) or a reagent-based optical sensor.

2. **Total Ammonia Nitrogen (TAN) vs. Toxic Un-Ionized Ammonia ($NH_3$):**
   - In aqueous solution, ammonia exists in a chemical equilibrium between un-ionized ammonia ($NH_3$, highly toxic to fish) and ionized ammonium ($NH_4^+$, relatively non-toxic):
     $$NH_3 + H_2O \rightleftharpoons NH_4^+ + OH^-$$
   - Sensors measure **Total Ammonia Nitrogen (TAN)** ($TAN = [NH_3] + [NH_4^+]$).
   - The fraction $f$ of toxic $NH_3$ depends strongly on **pH and Water Temperature**, calculated via the **Emerson et al. (1975) / US EPA formula**:
     $$pK_a = 0.09018 + \frac{2729.92}{T_K}$$
     where $T_K = T_{\text{celsius}} + 273.15$.
     $$f = \frac{1}{10^{(pK_a - pH)} + 1}$$
     $$[NH_3]_{\text{toxic}} = TAN \times f$$
   - **Conclusion:** Any accurate alert or forecast for ammonia toxicity *must* compensate with concurrent pH and water temperature measurements.

---

## 4. Galvanic Isolation & Ground Loops

When submerging multiple probes (e.g. pH and Dissolved Oxygen) into the same conductive body of water with a shared electrical ground, **ground loop currents** flow between electrodes, resulting in:
- Drastic pH measurement skew (errors up to ±2.0 pH).
- Premature galvanic sensor depletion.
- Severe reading jitter.

**Hardware Countermeasure:**
- Use an analog signal isolator (e.g., DFRobot Gravity Analog Signal Isolator or an isolated DC-DC converter like B0505S-1W with digital optocouplers) on at least one of the submerged probes.

---

## 5. Wiring Diagram Checklist

```
ESP32 DevKit V1
+---------------------------+
| 3V3       --------------> | DS18B20 VCC, INA219 VCC
| GND       --------------> | Common Ground (Star Ground topology)
| GPIO 36   <-------------- | Battery Divider Midpoint (100k / 27k)
| GPIO 34   <-------------- | DO Sensor Analog Signal
| GPIO 32   <-------------- | pH Sensor Analog Signal
| GPIO 33   <-------------- | Ammonia Sensor Analog Signal
| GPIO 4    <-------------- | DS18B20 1-Wire Data (with 4.7kΩ pull-up to 3V3)
| GPIO 21   <-------------- | INA219 SDA (I2C)
| GPIO 22   <-------------- | INA219 SCL (I2C)
| GPIO 25   --------------> | 220Ω resistor -> Red LED Anode
| GPIO 26   --------------> | 220Ω resistor -> Green LED Anode
| GPIO 27   --------------> | 220Ω resistor -> Blue LED Anode
| VIN (5V)  <-------------- | Output of LM2596 5V Buck Converter
+---------------------------+
```

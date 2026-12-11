# Hardware Integration & Wiring Guide (ESP32 + Sensors)

## 1. Bill of Materials
| Component | Model | Purpose | Supply Voltage |
|---|---|---|---|
| Microcontroller | ESP32-WROOM-32 DevKit v1 | Wi-Fi telemetry & pulse counting | 5V USB / 3.3V logic |
| Water-Level Sensor | HC-SR04 or JSN-SR04T (waterproof) | Measures air gap from tank lid to water surface | 5V |
| Inflow Flow Meter | YF-S201 Hall-Effect Sensor | Measures rooftop rainwater inflow (L/min) | 5V |
| Outflow Flow Meter | YF-S201 Hall-Effect Sensor | Measures campus consumption draw (L/min) | 5V |
| Rain Sensor | FC-37 / YL-83 Raindrop Module | Detects active precipitation & wetness | 3.3V |
| Logic Safety | 1 kΩ + 2 kΩ Resistors | Voltage divider for 5V Ultrasonic `ECHO` → 3.3V ESP32 GPIO | — |

## 2. Hardware Connection Diagram

```mermaid
flowchart LR
    subgraph SENSORS["Field Sensors (Tank & Roof)"]
        US["Ultrasonic Level Sensor<br/>(JSN-SR04T / HC-SR04)"]
        FIN["Inflow Meter<br/>(YF-S201 Gutter Pipe)"]
        FOUT["Outflow Meter<br/>(YF-S201 Supply Line)"]
        RAIN["Rain Sensor Module<br/>(YL-83 + LM393)"]
    end

    subgraph ESP["ESP32 DevKit v1 (3.3V Logic)"]
        G5["GPIO 5 (TRIG)"]
        G18["GPIO 18 (ECHO via 1k/2k Divider)"]
        G19["GPIO 19 (Inflow IRQ)"]
        G21["GPIO 21 (Outflow IRQ)"]
        G22["GPIO 22 (Rain D0) & GPIO 34 (A0)"]
        WIFI["Wi-Fi HTTP Client"]
    end

    subgraph BACKEND["RainDrop FastAPI Server"]
        API["POST /api/sensors/ingest<br/>Header: X-IoT-API-Key"]
        DB[("SQLite / Supabase DB")]
        UI["React Live Monitoring Console"]
    end

    US -- "TRIG" --> G5
    US -- "5V ECHO -> 3.3V" --> G18
    FIN -- "Pulse" --> G19
    FOUT -- "Pulse" --> G21
    RAIN -- "D0 / A0" --> G22
    WIFI -- "JSON over HTTPS" --> API
    API --> DB
    DB --> UI
```

## 3. Pinout Mapping Table

| Sensor Pin | ESP32 Pin | Notes |
|---|---|---|
| Ultrasonic `VCC` | `VIN` (5V) | Requires 5V supply |
| Ultrasonic `GND` | `GND` | Common ground |
| Ultrasonic `TRIG` | `GPIO 5` | Output trigger pulse |
| Ultrasonic `ECHO` | `GPIO 18` | **Use 1 kΩ (series) + 2 kΩ (to GND) voltage divider** to step 5V down to 3.3V |
| Inflow `YF-S201` Signal | `GPIO 19` | Hardware interrupt rising edge |
| Outflow `YF-S201` Signal | `GPIO 21` | Hardware interrupt rising edge |
| Rain Module `D0` | `GPIO 22` | Active LOW when raindrops bridge grid |
| Rain Module `A0` | `GPIO 34` | Analog wetness reading (ADC1) |
| Rain Module `VCC` | `3V3` | Powered at 3.3V |

## 4. Flashing & Calibration Steps
1. Copy `iot/esp32_raindrop_firmware/config.h.example` to `config.h`.
2. Enter your Wi-Fi SSID/password, backend `/api/sensors/ingest` URL, and `X-IoT-API-Key` (found in RainDrop **Settings**).
3. Measure your storage tank internal vertical height in cm (`TANK_HEIGHT_CM`) and update both `config.h` and RainDrop **Settings → Tank Height (cm)**.
4. Flash `raindrop_esp32.ino` using Arduino IDE (ESP32 board package v2.x/3.x).
5. In the RainDrop web app, switch **Live Monitoring** to **2. Live IoT Mode**. The status badge automatically changes to **ESP32 Connected** as soon as the first packet arrives, and triggers a critical **Sensor Connection Lost** alert if heartbeats stop beyond `sensor_timeout_seconds`.

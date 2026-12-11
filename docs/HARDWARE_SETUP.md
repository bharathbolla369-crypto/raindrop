# RainDrop — Hardware Connection & ESP32 Setup Guide

## 1. Bill of Materials (College Lab / Campus Prototype)

| Component | Model | Purpose | Quantity |
|---|---|---|---|
| Microcontroller | ESP32 DevKit v1 (38-pin / 30-pin) | Wi-Fi telemetry & pulse counting | 1 |
| Ultrasonic Sensor | HC-SR04 or waterproof JSN-SR04T | Tank water-level depth (cm) | 1 |
| Rain Sensor | YL-83 / MH-RD Rain Module | Surface rain detection & wetness | 1 |
| Water Flow Sensor | YF-S201 (1–30 L/min) | Rooftop inlet & outlet flow (L/min) | 1–2 |
| Resistors | 1 kΩ and 2 kΩ (voltage divider) + 10 kΩ pull-up | Protect 3.3V ESP32 GPIO from 5V ECHO | 3 |
| Power Supply | 5V 2A USB / Buck Converter | Power ESP32 & 5V sensors | 1 |

## 2. Hardware Wiring Diagram

```
                     +------------------------------------+
                     |         ESP32 DevKit v1            |
  HC-SR04 (5V)       |                                    |
  +----------+       |                                    |
  | VCC   5V |<------+ VIN (5V)                           |
  | GND      |<------+ GND                                |
  | TRIG     |<------+ GPIO 5                             |
  | ECHO     |--[1k]-+--> GPIO 18 --[2k]-- GND  (3.3V safe divider!)
  +----------+       |                                    |
                     |                                    |
  YL-83 Rain (3.3V)  |                                    |
  +----------+       |                                    |
  | VCC 3.3V |<------+ 3V3                                |
  | AO       |------>| GPIO 34 (ADC1)                     |
  | DO       |------>| GPIO 27                            |
  | GND      |<------+ GND                                |
  +----------+       |                                    |
                     |                                    |
  YF-S201 Flow (5V)  |                                    |
  +----------+       |                                    |
  | Red (5V) |<------+ VIN (5V)                           |
  | Blk(GND) |<------+ GND                                |
  | Yel(SIG) |------>| GPIO 19 (Inlet)  [10k pull-up 3V3] |
  | Yel(Out) |------>| GPIO 21 (Outlet) [optional]        |
  +----------+       +------------------------------------+
```

> **Important Electrical Safety Note:** The HC-SR04 `ECHO` pin outputs 5V logic. Always pass it through a `1 kΩ / 2 kΩ` voltage divider (`5V × 2k / (1k + 2k) = 3.33V`) before connecting to ESP32 `GPIO 18`.

## 3. Tank Level Calibration Formula

The backend converts ultrasonic air-gap distance (`ultrasonic_distance_cm`) into litres using the tank height (`tank_height_cm`, default `250 cm`) and capacity (`tank_capacity_liters`, default `10,000 L`) saved in **Settings**:

$$\text{Water Height (cm)} = \max(0, \text{Tank Height} - \text{Ultrasonic Distance})$$
$$\text{Fill \%} = \frac{\text{Water Height}}{\text{Tank Height}} \times 100$$
$$\text{Tank Volume (L)} = \frac{\text{Fill \%}}{100} \times \text{Tank Capacity (L)}$$

## 4. Flashing the Firmware

1. Open [esp32_raindrop_firmware.ino](file:///c:/Users/Admin/BHARATH/iot/esp32_raindrop_firmware/esp32_raindrop_firmware.ino) in Arduino IDE (with ESP32 board support installed).
2. Update `WIFI_SSID`, `WIFI_PASSWORD`, `API_ENDPOINT` (your backend IP/domain), and `IOT_API_KEY` (copied from **Settings & IoT**).
3. Flash at `115200` baud and open Serial Monitor to confirm `[HTTP] Status: 201`.
4. In the RainDrop web app, switch **Live Monitoring** to **Live IoT Mode** (Administrator or Faculty role). The status pill immediately transitions to **ESP32 Connected**.

## 5. Testing Without Physical Hardware (Curl / PowerShell)

You can test the live hardware ingestion endpoint from any terminal:

```powershell
Invoke-RestMethod -Method Post -Uri "http://localhost:8000/api/sensors/ingest" `
  -Headers @{ "X-IoT-API-Key" = "raindrop-esp32-dev-key-2026" } `
  -ContentType "application/json" `
  -Body '{"device_id":"ESP32-TEST-01","ultrasonic_distance_cm":45,"flow_rate_lpm":12.5,"rainfall_mm":4.2,"rain_detected":true,"consumption_lpm":3.1}'
```

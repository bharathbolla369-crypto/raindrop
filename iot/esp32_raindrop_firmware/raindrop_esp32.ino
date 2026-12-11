/*
 * RainDrop — ESP32 Smart Rainwater Harvesting Sensor Node Firmware
 *
 * Sensors supported:
 *  - HC-SR04 / JSN-SR04T Waterproof Ultrasonic Water-Level Sensor
 *  - YF-S201 Hall-Effect Water Flow Sensor (Inflow)
 *  - YF-S201 Hall-Effect Water Flow Sensor (Outflow / Consumption)
 *  - Digital / Analog Raindrop Detection Module
 *
 * Communication:
 *  - HTTPS/HTTP POST JSON to FastAPI /api/sensors/ingest with X-IoT-API-Key header
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include "config.h"

// GPIO Pin Assignments
const int PIN_TRIG = 5;
const int PIN_ECHO = 18;           // Use 1k/2k voltage divider if sensor Echo is 5V!
const int PIN_INFLOW_PULSE = 19;
const int PIN_OUTFLOW_PULSE = 21;
const int PIN_RAIN_DIGITAL = 22;   // Active LOW on most rain sensor comparator boards
const int PIN_RAIN_ANALOG = 34;    // ADC1 channel (safe while Wi-Fi is active)
const int PIN_STATUS_LED = 2;

volatile uint32_t inflowPulses = 0;
volatile uint32_t outflowPulses = 0;
unsigned long lastPostMillis = 0;

void IRAM_ATTR onInflowPulse() {
  inflowPulses++;
}

void IRAM_ATTR onOutflowPulse() {
  outflowPulses++;
}

float measureUltrasonicDistanceCm() {
  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(3);
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);

  long durationUs = pulseIn(PIN_ECHO, HIGH, 35000);
  if (durationUs <= 0) {
    return -1.0f;  // Timeout / sensor unplugged
  }
  return (durationUs * 0.0343f) / 2.0f;
}

void ensureWiFiConnected() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.print("Connecting to Wi-Fi");
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  int retries = 0;
  while (WiFi.status() != WL_CONNECTED && retries < 30) {
    delay(500);
    Serial.print(".");
    retries++;
  }
  Serial.println();
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("Wi-Fi connected. IP: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("Wi-Fi reconnect failed; will retry next cycle.");
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);
  pinMode(PIN_INFLOW_PULSE, INPUT_PULLUP);
  pinMode(PIN_OUTFLOW_PULSE, INPUT_PULLUP);
  pinMode(PIN_RAIN_DIGITAL, INPUT);
  pinMode(PIN_STATUS_LED, OUTPUT);

  attachInterrupt(digitalPinToInterrupt(PIN_INFLOW_PULSE), onInflowPulse, RISING);
  attachInterrupt(digitalPinToInterrupt(PIN_OUTFLOW_PULSE), onOutflowPulse, RISING);

  WiFi.mode(WIFI_STA);
  ensureWiFiConnected();
  lastPostMillis = millis();
}

void loop() {
  unsigned long now = millis();
  if (now - lastPostMillis < POST_INTERVAL_MS) {
    delay(100);
    return;
  }

  float elapsedSeconds = (now - lastPostMillis) / 1000.0f;
  lastPostMillis = now;

  // Snapshot and reset pulse counters atomically
  noInterrupts();
  uint32_t inCount = inflowPulses;
  uint32_t outCount = outflowPulses;
  inflowPulses = 0;
  outflowPulses = 0;
  interrupts();

  // YF-S201 calibration: Frequency (Hz) ~= 7.5 * FlowRate (L/min)
  float inflowLpm = (inCount / elapsedSeconds) / 7.5f;
  float outflowLpm = (outCount / elapsedSeconds) / 7.5f;

  float distanceCm = measureUltrasonicDistanceCm();
  if (distanceCm < 0.0f) {
    Serial.println("Warning: Ultrasonic echo timeout; skipping invalid level sample.");
    return;
  }

  bool rainDetected = (digitalRead(PIN_RAIN_DIGITAL) == LOW);
  int rainRaw = analogRead(PIN_RAIN_ANALOG);
  // Estimate instantaneous rainfall intensity (mm per reporting interval) from analog wetness
  float rainfallMm = rainDetected ? max(0.2f, (4095.0f - rainRaw) / 500.0f) : 0.0f;

  ensureWiFiConnected();
  if (WiFi.status() != WL_CONNECTED) return;

  HTTPClient http;
  http.begin(RAINDROP_API_URL);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-IoT-API-Key", RAINDROP_IOT_API_KEY);

  String payload = "{";
  payload += "\"device_id\":\"" + String(DEVICE_ID) + "\",";
  payload += "\"ultrasonic_distance_cm\":" + String(distanceCm, 1) + ",";
  payload += "\"flow_rate_lpm\":" + String(inflowLpm, 2) + ",";
  payload += "\"rainfall_mm\":" + String(rainfallMm, 2) + ",";
  payload += "\"rain_detected\":" + String(rainDetected ? "true" : "false") + ",";
  payload += "\"consumption_lpm\":" + String(outflowLpm, 2) + ",";
  payload += "\"temperature_c\":25.0";
  payload += "}";

  int code = http.POST(payload);
  Serial.printf("POST %s -> HTTP %d\n", RAINDROP_API_URL, code);
  digitalWrite(PIN_STATUS_LED, code >= 200 && code < 300 ? HIGH : LOW);
  http.end();
}

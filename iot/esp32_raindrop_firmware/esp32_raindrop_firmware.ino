/*
 * RainDrop — Smart Rainwater Harvesting & Water Management System
 * ESP32 Telemetry Firmware (HTTP REST Integration)
 *
 * Hardware Connections:
 *   - Ultrasonic Water-Level Sensor (HC-SR04 or waterproof JSN-SR04T):
 *       TRIG -> GPIO 5
 *       ECHO -> GPIO 18 (use 1k/2k resistor voltage divider from 5V ECHO to 3.3V GPIO!)
 *       VCC  -> 5V (VIN), GND -> GND
 *   - Rain Sensor Module (YL-83 / MH-RD):
 *       AO   -> GPIO 34 (ADC1_CH6)
 *       DO   -> GPIO 27 (Digital Rain Detected LOW when wet)
 *       VCC  -> 3.3V, GND -> GND
 *   - Inlet Water Flow Sensor (YF-S201):
 *       SIGNAL -> GPIO 19 (Interrupt, 10k pull-up to 3.3V)
 *       VCC    -> 5V (VIN), GND -> GND
 *   - Outlet Consumption Flow Sensor (YF-S201, optional):
 *       SIGNAL -> GPIO 21 (Interrupt, 10k pull-up to 3.3V)
 *   - Status LED:
 *       GPIO 2 (Built-in LED on most ESP32 DevKit boards)
 */

#include <WiFi.h>
#include <HTTPClient.h>

// -------- Configuration (Update before flashing) --------
const char* WIFI_SSID     = "YOUR_CAMPUS_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_CAMPUS_WIFI_PASSWORD";

// Example: "http://192.168.1.50:8000/api/sensors/ingest" or Render HTTPS URL
const char* API_ENDPOINT  = "http://192.168.1.50:8000/api/sensors/ingest";
const char* IOT_API_KEY   = "raindrop-esp32-dev-key-2026";
const char* DEVICE_ID     = "ESP32-SCI-ROOF-01";

// -------- Pin Definitions --------
const int PIN_TRIG        = 5;
const int PIN_ECHO        = 18;
const int PIN_RAIN_ANALOG = 34;
const int PIN_RAIN_DIG    = 27;
const int PIN_FLOW_IN     = 19;
const int PIN_FLOW_OUT    = 21;
const int PIN_LED         = 2;

// -------- Sampling Interval --------
const unsigned long POST_INTERVAL_MS = 10000; // Send packet every 10 seconds

volatile unsigned long inletPulseCount  = 0;
volatile unsigned long outletPulseCount = 0;
unsigned long lastPostMs = 0;

void IRAM_ATTR onInletPulse() {
  inletPulseCount++;
}

void IRAM_ATTR onOutletPulse() {
  outletPulseCount++;
}

float measureUltrasonicDistanceCm() {
  // Take median of 3 samples to filter acoustic echoes
  float readings[3];
  for (int i = 0; i < 3; i++) {
    digitalWrite(PIN_TRIG, LOW);
    delayMicroseconds(2);
    digitalWrite(PIN_TRIG, HIGH);
    delayMicroseconds(10);
    digitalWrite(PIN_TRIG, LOW);

    long durationUs = pulseIn(PIN_ECHO, HIGH, 35000); // 35ms timeout (~600cm)
    if (durationUs <= 0) {
      readings[i] = -1.0f;
    } else {
      readings[i] = (durationUs * 0.0343f) / 2.0f;
    }
    delay(30);
  }

  // Sort 3 readings
  for (int i = 0; i < 2; i++) {
    for (int j = i + 1; j < 3; j++) {
      if (readings[j] < readings[i]) {
        float tmp = readings[i];
        readings[i] = readings[j];
        readings[j] = tmp;
      }
    }
  }
  return readings[1];
}

void ensureWiFiConnected() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.print("[WiFi] Connecting to ");
  Serial.println(WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  int retries = 0;
  while (WiFi.status() != WL_CONNECTED && retries < 30) {
    delay(500);
    Serial.print(".");
    retries++;
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("[WiFi] Connected! IP: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("[WiFi] Connection failed, will retry.");
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);
  pinMode(PIN_RAIN_DIG, INPUT_PULLUP);
  pinMode(PIN_FLOW_IN, INPUT_PULLUP);
  pinMode(PIN_FLOW_OUT, INPUT_PULLUP);
  pinMode(PIN_LED, OUTPUT);

  attachInterrupt(digitalPinToInterrupt(PIN_FLOW_IN), onInletPulse, RISING);
  attachInterrupt(digitalPinToInterrupt(PIN_FLOW_OUT), onOutletPulse, RISING);

  ensureWiFiConnected();
  lastPostMs = millis();
}

void loop() {
  ensureWiFiConnected();

  unsigned long now = millis();
  if (now - lastPostMs < POST_INTERVAL_MS) {
    delay(100);
    return;
  }

  float elapsedSec = (now - lastPostMs) / 1000.0f;
  lastPostMs = now;

  // Snapshot and reset pulse counters atomically
  noInterrupts();
  unsigned long inPulses = inletPulseCount;
  unsigned long outPulses = outletPulseCount;
  inletPulseCount = 0;
  outletPulseCount = 0;
  interrupts();

  // YF-S201 calibration: ~7.5 pulses per second = 1 L/min (450 pulses per litre)
  float flowInLpm  = (inPulses / elapsedSec) / 7.5f;
  float flowOutLpm = (outPulses / elapsedSec) / 7.5f;

  // Read Ultrasonic Distance (cm from sensor at tank roof to water surface)
  float distanceCm = measureUltrasonicDistanceCm();
  if (distanceCm < 0.0f) {
    Serial.println("[Sensor] Ultrasonic timeout — skipping packet to avoid corrupt data.");
    return;
  }

  // Read Rain Sensor (lower analog ADC reading = wetter plate)
  int rainAdc = analogRead(PIN_RAIN_ANALOG);
  bool rainDigital = (digitalRead(PIN_RAIN_DIG) == LOW);
  bool rainDetected = rainDigital || (rainAdc < 2600);

  // Estimate step rainfall intensity proxy (mm) when tipping-bucket is absent
  float rainIntensityMm = 0.0f;
  if (rainDetected) {
    float wetness = constrain((4095.0f - rainAdc) / 4095.0f, 0.1f, 1.0f);
    rainIntensityMm = wetness * 6.0f;
  }

  // Construct JSON Payload
  String payload = "{";
  payload += "\"device_id\":\"" + String(DEVICE_ID) + "\",";
  payload += "\"ultrasonic_distance_cm\":" + String(distanceCm, 1) + ",";
  payload += "\"flow_rate_lpm\":" + String(flowInLpm, 2) + ",";
  payload += "\"rainfall_mm\":" + String(rainIntensityMm, 2) + ",";
  payload += "\"rain_detected\":" + String(rainDetected ? "true" : "false") + ",";
  payload += "\"consumption_lpm\":" + String(flowOutLpm, 2);
  payload += "}";

  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(API_ENDPOINT);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-IoT-API-Key", IOT_API_KEY);

    digitalWrite(PIN_LED, HIGH);
    int httpCode = http.POST(payload);
    String resp = http.getString();
    digitalWrite(PIN_LED, LOW);

    Serial.print("[HTTP] Status: ");
    Serial.print(httpCode);
    Serial.print(" | Payload: ");
    Serial.println(payload);
    if (httpCode >= 400) {
      Serial.print("[HTTP] Error body: ");
      Serial.println(resp);
    }
    http.end();
  }
}

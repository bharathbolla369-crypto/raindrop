"""
Optional MQTT-to-HTTP Bridge for RainDrop ESP32 Nodes.

Use this when your ESP32 publishes telemetry to an MQTT broker (e.g., Mosquitto)
on topic `raindrop/sensors/telemetry` and you want it forwarded to the RainDrop
FastAPI `/api/sensors/ingest` REST endpoint.

Install dependency: pip install paho-mqtt httpx
"""

import json
import os
import sys
import httpx

try:
    import paho.mqtt.client as mqtt
except ImportError:
    print("Install paho-mqtt first: pip install paho-mqtt httpx")
    sys.exit(1)

MQTT_BROKER = os.getenv("MQTT_BROKER", "localhost")
MQTT_PORT = int(os.getenv("MQTT_PORT", "1883"))
MQTT_TOPIC = os.getenv("MQTT_TOPIC", "raindrop/sensors/telemetry")

RAINDROP_API_URL = os.getenv("RAINDROP_API_URL", "http://127.0.0.1:8000/api/sensors/ingest")
IOT_API_KEY = os.getenv("IOT_API_KEY", "raindrop-esp32-dev-key-2026")


def on_connect(client, _userdata, _flags, reason_code, _properties=None):
    print(f"[MQTT] Connected ({reason_code}), subscribing to {MQTT_TOPIC}")
    client.subscribe(MQTT_TOPIC)


def on_message(_client, _userdata, msg):
    try:
        payload = json.loads(msg.payload.decode("utf-8"))
        res = httpx.post(
            RAINDROP_API_URL,
            json=payload,
            headers={"X-IoT-API-Key": IOT_API_KEY},
            timeout=10.0,
        )
        print(f"[Bridge] Forwarded packet -> HTTP {res.status_code}: {res.text[:160]}")
    except Exception as exc:
        print(f"[Bridge] Failed to process message: {exc}")


def main():
    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
    client.on_connect = on_connect
    client.on_message = on_message
    client.connect(MQTT_BROKER, MQTT_PORT, keepalive=60)
    client.loop_forever()


if __name__ == "__main__":
    main()

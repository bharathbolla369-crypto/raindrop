"""
Optional MQTT-to-HTTP Bridge for RainDrop.
If your campus ESP32 nodes publish JSON telemetry to an MQTT broker (e.g., Mosquitto / HiveMQ)
on topic `raindrop/sensors/telemetry`, run this bridge to forward validated payloads to FastAPI.

Requires: pip install paho-mqtt httpx
"""

import json
import os
import httpx

try:
    import paho.mqtt.client as mqtt
except ImportError as exc:
    raise SystemExit("Install paho-mqtt first: pip install paho-mqtt httpx") from exc

MQTT_BROKER = os.getenv("MQTT_BROKER", "localhost")
MQTT_PORT = int(os.getenv("MQTT_PORT", "1883"))
MQTT_TOPIC = os.getenv("MQTT_TOPIC", "raindrop/sensors/telemetry")
RAINDROP_API_URL = os.getenv("RAINDROP_API_URL", "http://localhost:8000/api/sensors/ingest")
IOT_API_KEY = os.getenv("IOT_API_KEY", "raindrop-esp32-dev-key-2026")


def on_connect(client, _userdata, _flags, reason_code, _properties=None):
    print(f"Connected to MQTT broker ({reason_code}); subscribing to {MQTT_TOPIC}")
    client.subscribe(MQTT_TOPIC)


def on_message(_client, _userdata, msg):
    try:
        payload = json.loads(msg.payload.decode("utf-8"))
        res = httpx.post(
            RAINDROP_API_URL,
            headers={"X-IoT-API-Key": IOT_API_KEY, "Content-Type": "application/json"},
            json=payload,
            timeout=5.0,
        )
        print(f"Forwarded MQTT telemetry -> HTTP {res.status_code}")
    except Exception as err:
        print(f"Bridge error: {err}")


if __name__ == "__main__":
    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
    client.on_connect = on_connect
    client.on_message = on_message
    client.connect(MQTT_BROKER, MQTT_PORT, keepalive=60)
    client.loop_forever()

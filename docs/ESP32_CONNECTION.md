# 🔌 Conexión de Dispositivos IoT a LiveKit

Guía completa para conectar dispositivos IoT (ESP32, Raspberry Pi, Arduino, etc.) al sistema de agente de voz usando LiveKit.

## 📋 Requisitos

### Hardware

- ESP32, Raspberry Pi, Arduino, o cualquier dispositivo con WiFi
- Micrófono I2S (para ESP32) o USB (para Raspberry Pi)
- Speaker/Altavoz para reproducir audio

### Software (ESP32)

- Arduino IDE o PlatformIO
- Librerías necesarias:
  - `WiFi.h`
  - `HTTPClient.h`
  - `ArduinoJson`
  - Cliente WebRTC/WebSocket compatible con LiveKit

## 🏗️ Arquitectura

```
┌─────────────┐  1. Request Token      ┌──────────────┐
│ Dispositivo │ ────────────────────> │ Token Server │
│   (ESP32)   │  X-API-Key: secret     │  (port 3000) │
└─────────────┘                         └──────────────┘
      │                                        │
      │    2. { token, url }                   │
      │ <─────────────────────────────────────┘
      │
      │  3. Connect WebRTC
      ▼
┌──────────────────┐
│  LiveKit Server  │ ← wss://your-project.livekit.cloud
└──────────────────┘
      │
      ▼
┌──────────────────┐
│   Voice Agent    │ ← Procesa audio y responde
└──────────────────┘
```

## 🚀 Paso 1: Configurar el Servidor

### 1.1 Variables de Entorno

Asegúrate de tener configurado tu `.env.local`:

```bash
GOOGLE_API_KEY=tu-api-key-de-google
LIVEKIT_URL=wss://tu-proyecto.livekit.cloud
LIVEKIT_API_KEY=tu-api-key
LIVEKIT_API_SECRET=tu-api-secret
ESP32_API_KEY=tu-clave-secreta-para-dispositivos
```

### 1.2 Iniciar Servicios

```bash
# Terminal 1: Servidor de tokens
pnpm run server

# Terminal 2: Agente de voz
pnpm run dev
```

## 🔑 Paso 2: Obtener Token de Acceso

### Endpoint

```
POST http://localhost:3000/api/token
```

### Headers Requeridos

```
Content-Type: application/json
X-API-Key: tu-clave-secreta-para-dispositivos
```

### Body

```json
{
  "deviceId": "mesa-1",
  "deviceType": "esp32"
}
```

**Nota:** `deviceType` es opcional. Si no se provee, usa `"iot-device"` por defecto.

### Respuesta Exitosa (200)

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "url": "wss://your-project.livekit.cloud",
  "roomName": "esp32-mesa-1",
  "participantName": "esp32-mesa-1",
  "deviceType": "esp32",
  "expiresIn": "6h"
}
```

### Errores Posibles

- **401 Unauthorized**: API key faltante o incorrecta
- **400 Bad Request**: Body inválido (deviceId faltante)
- **429 Too Many Requests**: Rate limit excedido (10 req/min por IP)
- **500 Internal Server Error**: Error del servidor

## 💻 Paso 3: Implementación en ESP32

### Código Completo

```cpp
#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

// Configuración WiFi
const char* ssid = "tu-wifi";
const char* password = "tu-password";

// Configuración del servidor de tokens
const char* tokenServerUrl = "http://192.168.1.100:3000/api/token"\;
const char* apiKey = "tu-clave-secreta-para-dispositivos";

// Identificación del dispositivo
const char* deviceId = "mesa-1";
const char* deviceType = "esp32";

// Variables para almacenar la respuesta
String livekitToken;
String livekitUrl;
String roomName;

void setup() {
  Serial.begin(115200);

  // Conectar a WiFi
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWiFi conectado");

  // Obtener token
  if (requestToken()) {
    Serial.println("✓ Token obtenido exitosamente");
    Serial.println("Room: " + roomName);

    // Aquí conectarías con LiveKit usando el token
    // connectToLiveKit(livekitToken, livekitUrl, roomName);
  } else {
    Serial.println("✗ Error obteniendo token");
  }
}

bool requestToken() {
  HTTPClient http;
  http.begin(tokenServerUrl);

  // Headers
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-API-Key", apiKey);

  // Body JSON
  StaticJsonDocument<200> requestDoc;
  requestDoc["deviceId"] = deviceId;
  requestDoc["deviceType"] = deviceType;

  String requestBody;
  serializeJson(requestDoc, requestBody);

  // Hacer POST request
  int httpCode = http.POST(requestBody);

  if (httpCode == 200) {
    String payload = http.getString();

    // Parsear respuesta
    StaticJsonDocument<1024> responseDoc;
    DeserializationError error = deserializeJson(responseDoc, payload);

    if (error) {
      Serial.println("Error parseando JSON");
      http.end();
      return false;
    }

    // Extraer datos
    livekitToken = responseDoc["token"].as<String>();
    livekitUrl = responseDoc["url"].as<String>();
    roomName = responseDoc["roomName"].as<String>();

    http.end();
    return true;

  } else {
    Serial.print("HTTP Error: ");
    Serial.println(httpCode);

    if (httpCode > 0) {
      String errorPayload = http.getString();
      Serial.println("Response: " + errorPayload);
    }

    http.end();
    return false;
  }
}

void loop() {
  // Tu lógica principal aquí
  delay(1000);
}
```

## 🎤 Paso 4: Conectar a LiveKit con WebRTC

Una vez que tengas el token, necesitas conectarte a LiveKit usando WebRTC. Actualmente no existe una librería oficial de LiveKit para ESP32, pero puedes:

### Opción 1: Usar un Cliente WebSocket Custom

Implementar un cliente WebSocket que siga el protocolo de LiveKit (complejo).

### Opción 2: Raspberry Pi con Python

Para proyectos más complejos, considera usar Raspberry Pi:

```python
import requests
from livekit import rtc

# Obtener token
response = requests.post(
    "http://localhost:3000/api/token",
    headers={"X-API-Key": "tu-clave-secreta"},
    json={"deviceId": "pi-001", "deviceType": "raspberry-pi"}
)

data = response.json()
token = data["token"]
url = data["url"]
room_name = data["roomName"]

# Conectar a LiveKit
room = rtc.Room()
await room.connect(url, token)

print(f"Conectado a {room_name}")
```

### Opción 3: Arduino con Proxy

Usar el ESP32 solo para audio I2S y un servidor proxy que maneje WebRTC.

## 📡 API Reference

### GET /health

Verificar estado del servidor:

```bash
curl http://localhost:3000/health
```

**Respuesta:**

```json
{
  "status": "ok",
  "timestamp": "2025-12-30T10:00:00.000Z",
  "service": "livekit-token-server"
}
```

### POST /api/token

Generar token de acceso (ver Paso 2 arriba).

## 🔒 Seguridad

### API Key

La `ESP32_API_KEY` debe estar:

- ✅ En el `.env.local` del servidor
- ✅ Hardcodeada en el firmware del ESP32
- ⚠️ **NUNCA** en el código fuente público

### Rate Limiting

- Límite: 10 requests por minuto por IP
- Si excedes el límite: error 429
- Espera 60 segundos antes de reintentar

### Expiración de Tokens

- Los tokens expiran en **6 horas**
- Después de expirar, solicita uno nuevo
- Implementa lógica de renovación automática

### Mejores Prácticas

```cpp
// ✅ BUENO: Reintenta con backoff
int retries = 3;
int delay = 1000;

for (int i = 0; i < retries; i++) {
  if (requestToken()) {
    break;
  }
  delay *= 2; // Exponential backoff
  delay(delay);
}

// ✅ BUENO: Verifica expiración
unsigned long tokenTimestamp = millis();
const unsigned long TOKEN_LIFETIME = 5 * 60 * 60 * 1000; // 5 horas

if (millis() - tokenTimestamp > TOKEN_LIFETIME) {
  requestToken(); // Renovar antes de expirar
}
```

## 🛠️ Troubleshooting

### Error: "API key is required"

**Solución:** Verifica que el header `X-API-Key` esté incluido en la request.

```cpp
http.addHeader("X-API-Key", apiKey); // ← Asegúrate de tener esto
```

### Error: "Rate limit exceeded"

**Solución:** Espera 60 segundos o reduce la frecuencia de requests.

### Error: "Invalid request body"

**Solución:** Verifica que `deviceId` esté presente y sea un string válido (1-50 caracteres).

### Token inválido en LiveKit

**Solución:**

- Verifica que `LIVEKIT_API_KEY` y `LIVEKIT_API_SECRET` sean correctos
- Asegúrate de usar la URL correcta de LiveKit
- Confirma que el token no haya expirado

### No puedo conectar al servidor

**Solución:**

- Verifica que el servidor esté corriendo: `pnpm run server`
- Confirma la IP correcta (usa `ifconfig` o `ipconfig`)
- Verifica el firewall no bloquee el puerto 3000

## 💡 Ejemplos Adicionales

### Testing con cURL

```bash
# Obtener token
curl -X POST http://localhost:3000/api/token \
  -H "Content-Type: application/json" \
  -H "X-API-Key: tu-clave-secreta" \
  -d '{"deviceId": "test-001", "deviceType": "esp32"}'

# Health check
curl http://localhost:3000/health
```

### Testing con JavaScript

```javascript
const response = await fetch('http://localhost:3000/api/token', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-API-Key': 'tu-clave-secreta'
  },
  body: JSON.stringify({
    deviceId: 'mesa-1',
    deviceType: 'esp32'
  })
})

const data = await response.json()
console.log('Token:', data.token)
console.log('Room:', data.roomName)
```

## 📚 Recursos Adicionales

- [Documentación LiveKit](https://docs.livekit.io/) - Protocolo y APIs
- [LiveKit Python SDK](https://github.com/livekit/python-sdks) - Para Raspberry Pi
- [ESP32 WebSocket](https://github.com/Links2004/arduinoWebSockets) - Librería WebSocket para Arduino
- [ArduinoJson](https://arduinojson.org/) - Documentación de la librería JSON

## 🚀 Próximos Pasos

1. ✅ Obtener token desde el ESP32
2. ⬜ Implementar cliente WebRTC/WebSocket
3. ⬜ Configurar micrófono I2S
4. ⬜ Agregar speaker para reproducir audio
5. ⬜ Implementar reconexión automática
6. ⬜ Agregar logging y telemetría

---

**¿Necesitas ayuda?** Consulta el [README principal](../README.md) o abre un issue en el repositorio.

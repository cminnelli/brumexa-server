# Brumexa - Agente de Voz Inteligente

Sistema completo de agente de voz con LiveKit, incluyendo servidor de tokens para dispositivos IoT (ESP32, Raspberry Pi, Arduino, etc.) y búsqueda semántica con Gemini embeddings.

## 🏗️ Arquitectura

```
┌─────────────────┐  1. POST /api/token       ┌──────────────────────┐
│  Dispositivo    │  ────────────────────────> │  Token Server        │
│  IoT (ESP32)    │  (HTTP + API Key)          │  (Express - :3000)   │
└─────────────────┘                             └──────────────────────┘
        │                                                  │
        │              2. Response: { token, url }        │
        │ <───────────────────────────────────────────────┘
        │
        │  3. WebSocket/WebRTC + JWT
        │
        ▼
┌─────────────────────────────────────────────────────────┐
│              LiveKit Server (Cloud/Self-hosted)         │
│              wss://your-project.livekit.cloud           │
└─────────────────────────────────────────────────────────┘
        │
        │  4. Audio/Video Stream
        │
        ▼
┌─────────────────────────────────────────────────────────┐
│                    Voice Agent                          │
│  - LiveKit Agents SDK                                   │
│  - Speech-to-Text (Deepgram)                            │
│  - LLM (GPT-4o-mini)                                    │
│  - Text-to-Speech (Cartesia)                            │
│  - RAG con búsqueda semántica (Gemini embeddings)      │
└─────────────────────────────────────────────────────────┘
```

## 🚀 Inicio Rápido

```bash
# 1. Instalar dependencias
pnpm install

# 2. Configurar variables de entorno (.env.local)
GOOGLE_API_KEY=tu-api-key-de-google
LIVEKIT_URL=wss://tu-proyecto.livekit.cloud
LIVEKIT_API_KEY=tu-api-key
LIVEKIT_API_SECRET=tu-api-secret
ESP32_API_KEY=tu-clave-secreta-para-dispositivos

# 2. Descargar modelos dentro de agent.ts
2 - pnpm download-files

# 3. Generar embeddings (primera vez)
pnpm run generate-embeddings

# 4a. Iniciar el servidor de tokens (en una terminal)
pnpm run server

# 4b. Iniciar el agente de voz (en otra terminal)
pnpm run dev
```

## 💡 Cómo Funciona

### Servidor de Tokens (Token Server)

1. Dispositivos IoT solicitan un token JWT enviando \`deviceId\` y \`deviceType\`
2. El servidor valida la API key en el header \`X-API-Key\`
3. Cada dispositivo recibe su propio room privado: \`{deviceType}-{deviceId}\`
4. El token expira en 6 horas para mayor seguridad

### Agente de Voz (Voice Agent)

1. **Base de datos**: \`data/restaurant-database.txt\` contiene la información
2. **Embeddings**: Pre-generados con \`pnpm run generate-embeddings\` y cacheados localmente
3. **Búsqueda semántica**: Encuentra información relevante usando similitud de coseno
4. **RAG**: El LLM usa el contexto recuperado para generar respuestas precisas

## 📁 Estructura del Proyecto

```
brumexa/
├── config/
│   └── env.ts                        # Variables de entorno
├── src/
│   ├── agent.ts                      # Agente de voz principal
│   ├── server/
│   │   ├── api.ts                    # API REST para tokens
│   │   ├── token.service.ts          # Generación de tokens JWT
│   │   ├── auth.middleware.ts        # Validación de API key
│   │   └── rate-limiter.middleware.ts # Rate limiting
│   ├── services/
│   │   ├── embeddings.service.ts     # Generación de embeddings
│   │   ├── vector-store.service.ts   # Búsqueda semántica
│   │   └── cache.service.ts          # Cache LRU genérico
│   ├── tools/
│   │   └── restaurant-info.tool.ts   # Tool para LLM
│   ├── utils/
│   │   ├── similarity.ts             # Cosine similarity
│   │   └── retry.ts                  # Retry con backoff
│   └── types/
│       └── index.ts                  # Tipos TypeScript
├── scripts/
│   └── generate-embeddings.ts        # Generación de embeddings
├── data/
│   ├── restaurant-database.txt       # Base de conocimiento
│   └── restaurant-database-embeddings.json # Cache (auto-generado)
└── docs/
    └── ESP32_CONNECTION.md           # Guía de conexión IoT
```

## 🔧 Scripts

```bash
pnpm run dev                  # Iniciar agente de voz
pnpm run server               # Iniciar servidor de tokens y autenticación
pnpm run generate-embeddings  # Regenerar embeddings
pnpm run clean                # Limpiar dependencias
```

## 🤖 Uso

### 1. Playground de LiveKit

Prueba el agente directamente desde tu navegador:
[LiveKit Agents Playground](https://agents-playground.livekit.io/)

### 2. Dispositivos IoT (ESP32, Raspberry Pi, etc.)

#### Paso 1: Obtener token

```bash
curl -X POST http://localhost:3000/api/token \
  -H "Content-Type: application/json" \
  -H "X-API-Key: tu-clave-secreta" \
  -d '{"deviceId": "mesa-1", "deviceType": "esp32"}'
```

**Respuesta:**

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

#### Paso 2: Conectar con LiveKit

Usa el \`token\` y \`url\` para conectarte vía WebRTC desde tu dispositivo.
Ver \`docs/ESP32_CONNECTION.md\` para ejemplos completos.

### 3. Testing

```bash
# Probar servidor de tokens
node test-token-server.js
```

## 🎯 Características

### Agente de Voz

- ✅ **Multilingüe**: Español (configurable a otros idiomas)
- ✅ **STT**: Deepgram Nova 2 (optimizado para español)
- ✅ **LLM**: GPT-4o-mini con function calling
- ✅ **TTS**: Cartesia Sonic 3 con voz natural
- ✅ **VAD**: Silero para detección de voz
- ✅ **Noise Cancellation**: Cancelación de ruido de fondo

### Búsqueda Semántica

- ✅ **RAG local**: Sin base de datos vectorial externa
- ✅ **Cache inteligente**: LRU con TTL de 30 minutos
- ✅ **Embeddings**: Google Gemini text-embedding-004
- ✅ **Retry automático**: Manejo de errores de red/API

### Servidor de Tokens

- ✅ **Autenticación**: Validación con API key
- ✅ **Rate limiting**: 10 requests/min por IP
- ✅ **Rooms privados**: Un room único por dispositivo
- ✅ **Tokens seguros**: JWT firmados con expiración de 6h
- ✅ **Multi-dispositivo**: Soporta ESP32, Raspberry Pi, Arduino, etc.

## 📝 Actualizar Información

1. Edita \`data/restaurant-database.txt\`
2. Ejecuta \`pnpm run generate-embeddings\`
3. Reinicia el agente (el cache se limpiará automáticamente)

## 🔒 Seguridad

- **API Keys**: Nunca commitees \`.env.local\` al repositorio
- **Rate Limiting**: Protección contra abuso (10 req/min por IP)
- **Tokens JWT**: Firmados y con expiración automática
- **Room Isolation**: Cada dispositivo en su propio room privado
- **Retry Logic**: Manejo seguro de fallos temporales

## 🚀 Producción

### Variables de Entorno Requeridas

```bash
GOOGLE_API_KEY=         # Para embeddings de Gemini
LIVEKIT_URL=            # URL del servidor LiveKit
LIVEKIT_API_KEY=        # Credenciales LiveKit
LIVEKIT_API_SECRET=     # Credenciales LiveKit
ESP32_API_KEY=          # Key secreta para dispositivos IoT
PORT=3000               # Puerto del servidor de tokens (opcional)
```

### Recomendaciones

- Usa HTTPS en producción para el servidor de tokens
- Implementa monitoreo de rate limits y uso de API
- Rota la \`ESP32_API_KEY\` periódicamente
- Considera usar diferentes API keys por tipo de dispositivo
- Configura logs estructurados para debugging
- Habilita alertas para errores críticos

## 📚 Documentación Adicional

- [Conexión ESP32](docs/ESP32_CONNECTION.md) - Guía completa para dispositivos IoT
- [LiveKit Docs](https://docs.livekit.io/) - Documentación oficial de LiveKit
- [Gemini Embeddings](https://ai.google.dev/docs/embeddings_guide) - Guía de embeddings

---

**Desarrollado con ❤️ usando TypeScript, LiveKit y Google Gemini**

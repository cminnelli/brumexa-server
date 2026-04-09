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

## 🔄 Historial de Cambios

### Cambios respecto a la versión original

---

#### ✅ Fix: Crash `mutex lock failed` entre sesiones

**Problema:** El proceso del agente crasheaba con `libc++abi: terminating due to uncaught exception of type std::__1::system_error: mutex lock failed: Invalid argument` al finalizar una sesión.

**Causa:** `BackgroundVoiceCancellation` de `@livekit/noise-cancellation-node` usa código nativo C++ con mutexes. Al terminar el proceso hijo (job process), esos mutexes se destruían en un estado inválido en macOS.

**Fix:** Se eliminó `BackgroundVoiceCancellation` y la dependencia de `@livekit/noise-cancellation-node` del código del agente.

```ts
// ANTES
import { BackgroundVoiceCancellation } from '@livekit/noise-cancellation-node';
await session.start({
    agent: assistant,
    room: ctx.room,
    inputOptions: { noiseCancellation: BackgroundVoiceCancellation() },
});

// DESPUÉS
await session.start({ agent: assistant, room: ctx.room });
```

---

#### ✅ Fix: Crash con `MultilingualModel` de turn detection

**Problema:** Similar al anterior — `livekit.turnDetector.MultilingualModel()` también usa ONNX Runtime internamente. Tenerlo activo junto con el VAD de Silero (que también usa ONNX) generaba conflictos de threading en macOS y causaba que el job process quedara "unresponsive".

**Causa:** Dos instancias de ONNX Runtime en el mismo proceso generan conflictos de mutex al cerrar.

**Fix:** Se desactivó `MultilingualModel` temporalmente. El turn detection queda manejado por el VAD de Silero únicamente.

```ts
// ANTES
const session = new voice.AgentSession({
    vad,
    stt: "deepgram/nova-2:es",
    llm: "openai/gpt-4o-mini",
    tts: ...,
    turnDetection: new livekit.turnDetector.MultilingualModel(), // ← ELIMINADO
});
```

---

#### ✅ Fix: Event listeners registrados antes de `ctx.connect()`

**Problema:** Los eventos `participantConnected` / `participantDisconnected` se registraban *después* de `ctx.connect()`. Por defecto, `ctx.connect()` espera a que haya un participante para resolver — lo que significa que cuando el primer `participantConnected` disparaba, no había nadie escuchando todavía.

**Fix:** Los listeners se registran *antes* de llamar `ctx.connect()`.

---

#### ✅ Fix: Reconexión del participante no reiniciaba la conversación

**Problema:** Cuando un cliente apretaba "Detener" y se volvía a conectar, el agente no respondía o crasheaba silenciosamente.

**Causa raíz:** Cuando un participante se desconecta, LiveKit cierra la `AgentSession` internamente con razón `participant_disconnected`. Al reconectarse, el código llamaba `session.generateReply()` sobre esa sesión ya cerrada → silencio.

**Fix:** Se escucha el evento `'close'` de la sesión para rastrear si está muerta. Al reconectarse, se crea una nueva `AgentSession`:

```ts
let sessionClosed = false;

(session as any).on('close', (ev) => {
    sessionClosed = true; // la sesión murió
});

ctx.room.on("participantConnected", async (participant) => {
    if (sessionClosed) {
        // Crear sesión nueva — la vieja no puede reiniciarse
        const newSession = createSession(vad);
        await newSession.start({ agent: freshAssistant, room: ctx.room });
    }
    activeSession.generateReply({ instructions: 'Saluda al usuario...' });
});
```

---

#### ✅ Fix: La conversación no reseteaba al reconectarse

**Problema:** Aunque se creaba una nueva `AgentSession`, el agente "recordaba" la conversación anterior.

**Causa:** El `voice.Agent` es el objeto que acumula el historial de conversación. Se estaba reutilizando la misma instancia entre sesiones.

**Fix:** Al crear una nueva sesión, también se crea un nuevo `voice.Agent`:

```ts
// ANTES — mismo assistant, historial acumulado
await newSession.start({ agent: assistant, room: ctx.room });

// DESPUÉS — assistant fresco, pizarrón limpio
const freshAssistant = new voice.Agent({ instructions, tools: { lookupRestaurantInfo } });
await newSession.start({ agent: freshAssistant, room: ctx.room });
```

---

#### ✅ Nuevo: Sistema de logging a archivo

Se agregó logging estructurado que escribe en `logs/sessions.log`:

```
[2026-04-08T22:19:04Z] WORKER_ENTRY {"room":"my-room"}
[2026-04-08T22:19:10Z] PARTICIPANT_CONNECTED {"identity":"user-123","room":"my-room"}
[2026-04-08T22:19:45Z] SESSION_CLOSED {"reason":"participant_disconnected"}
[2026-04-08T22:19:50Z] PARTICIPANT_CONNECTED {"identity":"user-123","room":"my-room"}
[2026-04-08T22:19:50Z] SESSION_RESTART {"identity":"user-123","room":"my-room"}
[2026-04-08T22:19:51Z] SESSION_STARTED {"room":"my-room"}
```

Eventos registrados: `WORKER_ENTRY`, `AGENT_CONNECTED`, `SESSION_STARTED`, `SESSION_CLOSED`, `SESSION_RESTART`, `PARTICIPANT_CONNECTED`, `PARTICIPANT_DISCONNECTED`, `TRACK_PUBLISHED`, `SESSION_ERROR`.

---

**Desarrollado con ❤️ usando TypeScript, LiveKit y Google Gemini**

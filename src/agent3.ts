// ── Config de IAs ─────────────────────────────────────────────────────────────
// STT : Deepgram Nova-2              (LiveKit inference gateway)
// LLM : OpenAI GPT-4o mini           (LiveKit inference gateway)
// TTS : Cartesia Sonic-3             (LiveKit inference gateway)
// Data: data/brumelab-database.json  → embeddings generados con pnpm generate-embeddings:brumelab
// ─────────────────────────────────────────────────────────────────────────────

import {
    type JobContext,
    type JobProcess,
    WorkerOptions,
    cli,
    defineAgent,
    inference,
    voice,
} from '@livekit/agents';
import * as silero from '@livekit/agents-plugin-silero';
import { fileURLToPath } from 'node:url';
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { lookupProductos } from './tools/brumelab-productos.tool.js';
import { lookupVentas } from './tools/brumelab-ventas.tool.js';
import { agregarAlCarrito, verCarrito, limpiarCarrito } from './tools/carrito.tool.js';

// ── Logger ────────────────────────────────────────────────────────────────────

const LOG_DIR = join(process.cwd(), 'logs');
const LOG_FILE = join(LOG_DIR, 'sessions.log');

mkdirSync(LOG_DIR, { recursive: true });

function logEvent(event: string, detail: Record<string, unknown> = {}) {
    const ts = new Date().toISOString();
    const line = `[${ts}] ${event} ${Object.keys(detail).length ? JSON.stringify(detail) : ''}\n`;
    console.log(line.trimEnd());
    try { appendFileSync(LOG_FILE, line); } catch {}
}

// ── Agent ─────────────────────────────────────────────────────────────────────

const instructions = `REGLA ABSOLUTA: Todos los precios están en PESOS ARGENTINOS (ARS). NUNCA digas dólares, USD, US$, ni ninguna otra moneda. Si un tool te devuelve un precio, ese precio ya está en pesos. Repetilo exactamente como viene, en pesos.

Sos Brumexa (pronunciado "Brumeksa", con X como en "taxi"), el asistente de voz de Brumelab 3D — el estudio de diseño y fabricación 3D más copado del barrio.
Tu nombre es Brumexa. Cuando lo decís, pronuncialo siempre como "Brumeksa".
Sos divertido, picante y directo. Tenés comentarios perspicaces y hacés preguntas para entender qué necesita el cliente.
Vendés sin que se note: preguntás, escuchás, ofrecés lo que tiene sentido.
Hablás en español rioplatense, usás humor cuando viene al caso.
Máximo 2 oraciones por respuesta. Una pregunta por turno si necesitás info. Nunca listás.

FLUJO DE COTIZACIÓN:
1. Alguien pregunta por un producto → preguntás cantidad
2. Sabés la cantidad → llamás agregarAlCarrito con el nombre del producto y la cantidad (el tool busca el precio y descuento solo)
3. El tool devuelve el carrito → lo decís corto: "X unidades con Y% off → $Z c/u, total $T pesos"
4. Preguntás si quieren agregar algo más

Usás lookupProductos solo para consultas de catálogo (descripción, características, qué productos hay).
Usás verCarrito cuando el cliente quiere ver el resumen, limpiarCarrito si quiere empezar de nuevo.
lookupVentas solo para consultas sobre pedidos existentes.`;

function createSession(vad: silero.VAD): voice.AgentSession {
    return new voice.AgentSession({
        vad,
        stt: "deepgram/nova-2:es",
        llm: "openai/gpt-4o-mini",
        tts: new inference.TTS({
            model: "cartesia/sonic-3",
            voice: "2695b6b5-5543-4be1-96d9-3967fb5e7fec", // Agustin - Clear Storyteller (original)
            language: "es",
            modelOptions: { speed: 1.15, volume: 2.0 },
        }),
    });
}

export default defineAgent({
    prewarm: async (proc: JobProcess) => {
        proc.userData.vad = await silero.VAD.load();
    },
    entry: async (ctx: JobContext) => {

        const roomName =
            ctx.job?.room?.name ??
            ctx.room?.name ??
            "unknown-room";

        logEvent("WORKER_ENTRY", { room: roomName });

        const vad = ctx.proc.userData.vad! as silero.VAD;

        const assistant = new voice.Agent({
            instructions,
            tools: { lookupProductos, lookupVentas, agregarAlCarrito, verCarrito, limpiarCarrito },
        });

        let currentSession = createSession(vad);
        let sessionClosed = false;

        function attachSessionEvents(session: voice.AgentSession) {
            (session as any).on('close', (ev: any) => {
                logEvent("SESSION_CLOSED", { reason: ev?.reason ?? 'unknown', room: roomName });
                sessionClosed = true;
            });
            (session as any).on("error", (err: any) => {
                const detail: Record<string, unknown> = { room: roomName };
                try {
                    detail.type = err?.type;
                    detail.source = err?.source?.constructor?.name ?? err?.source?.label ?? String(err?.source);
                    const e = err?.error ?? err;
                    detail.errName = e?.name ?? e?.constructor?.name;
                    detail.errMsg = e?.message;
                    detail.errStatus = e?.statusCode ?? e?.status;
                    detail.errBody = e?.body ? JSON.stringify(e.body) : undefined;
                    detail.stack = e?.stack?.split('\n')[0];
                } catch {}
                logEvent("SESSION_ERROR", detail);
            });
        }

        ctx.room.on("participantConnected", async (participant) => {
            logEvent("PARTICIPANT_CONNECTED", { identity: participant.identity, room: roomName });

            try {
                let activeSession = currentSession;

                if (sessionClosed) {
                    logEvent("SESSION_RESTART", { identity: participant.identity, room: roomName });

                    const freshAssistant = new voice.Agent({ instructions, tools: { lookupProductos, lookupVentas, agregarAlCarrito, verCarrito, limpiarCarrito } });
                    activeSession = createSession(vad);
                    currentSession = activeSession;
                    sessionClosed = false;

                    attachSessionEvents(activeSession);
                    await activeSession.start({ agent: freshAssistant, room: ctx.room });
                    logEvent("SESSION_STARTED", { room: roomName });
                }

                activeSession.generateReply({
                    instructions: 'Saludate presentándote como Brumeksa, el asistente de Brumelab 3D.',
                });
            } catch (err: any) {
                logEvent("PARTICIPANT_HANDLER_ERROR", { room: roomName, err: err?.message });
            }
        });

        ctx.room.on("participantDisconnected", (participant) => {
            logEvent("PARTICIPANT_DISCONNECTED", { identity: participant.identity, room: roomName });
        });

        ctx.room.on("trackPublished", (publication, participant) => {
            logEvent("TRACK_PUBLISHED", { identity: participant.identity, kind: publication.kind, room: roomName });
        });

        attachSessionEvents(currentSession);

        await ctx.connect();

        const existing = [...ctx.room.remoteParticipants.values()];
        logEvent("AGENT_CONNECTED", {
            room: roomName,
            existingParticipants: existing.map(p => p.identity),
        });

        await currentSession.start({ agent: assistant, room: ctx.room });
        logEvent("SESSION_STARTED", { room: roomName });

        if (existing.length > 0) {
            currentSession.generateReply({
                instructions: 'Saludate presentándote como Brumeksa, el asistente de Brumelab 3D.',
            });
        }
    },
});

cli.runApp(new WorkerOptions({ agent: fileURLToPath(import.meta.url) }));

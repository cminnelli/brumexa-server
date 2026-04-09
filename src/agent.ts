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
import { vectorStore } from "./services/vector-store.service.js";
import { lookupRestaurantInfo } from './tools/restaurant-info.tool.js';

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

const instructions = `Eres un asistante de voz para el restaurante "El Rincón del Sabor".
Tu trabajo es ayudar a los clientes con información sobre el restaurante, el menú y horarios. Los precios estan en pesos argentinos (ARS).
Usa la herramienta lookupRestaurantInfo para buscar información específica cuando el usuario haga preguntas acerca del restaurante.
Sé amable, conciso y útil en tus respuestas.`;

function createSession(vad: silero.VAD): voice.AgentSession {
    return new voice.AgentSession({
        vad,
        stt: "deepgram/nova-2:es",
        llm: "openai/gpt-4o-mini",
        tts: new inference.TTS({
            model: "cartesia/sonic-3",
            voice: "15d0c2e2-8d29-44c3-be23-d585d5f154a1",
            language: "es",
        }),
        // MultilingualModel desactivado — conflicto ONNX con silero en macOS
    });
}

export default defineAgent({
    prewarm: async (proc: JobProcess) => {
        proc.userData.vad = await silero.VAD.load();
        vectorStore.initialize();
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
            tools: { lookupRestaurantInfo },
        });

        let currentSession = createSession(vad);
        let sessionClosed = false;

        function attachSessionEvents(session: voice.AgentSession) {
            (session as any).on('close', (ev: any) => {
                logEvent("SESSION_CLOSED", { reason: ev?.reason ?? 'unknown', room: roomName });
                sessionClosed = true;
            });
            (session as any).on("error", (err: any) => {
                logEvent("SESSION_ERROR", { message: err?.message ?? String(err), room: roomName });
            });
        }

        // Registrar eventos ANTES de conectar para no perder el primer participante
        ctx.room.on("participantConnected", async (participant) => {
            logEvent("PARTICIPANT_CONNECTED", { identity: participant.identity, room: roomName });

            let activeSession = currentSession;

            if (sessionClosed) {
                logEvent("SESSION_RESTART", { identity: participant.identity, room: roomName });

                // Nueva sesión + nuevo agente para resetear el historial de conversación
                const freshAssistant = new voice.Agent({ instructions, tools: { lookupRestaurantInfo } });
                activeSession = createSession(vad);
                currentSession = activeSession;
                sessionClosed = false;

                attachSessionEvents(activeSession);
                await activeSession.start({ agent: freshAssistant, room: ctx.room });
                logEvent("SESSION_STARTED", { room: roomName });
            }

            activeSession.generateReply({
                instructions: 'Saluda al usuario y ofrece tu asistencia.',
            });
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

        // Saludo inicial
        currentSession.generateReply({
            instructions: 'Saluda al usuario y ofrece tu asistencia.',
        });
    },
});

cli.runApp(new WorkerOptions({ agent: fileURLToPath(import.meta.url) }));

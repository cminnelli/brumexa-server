// ── Config de IAs ─────────────────────────────────────────────────────────────
// STT : OpenAI Whisper-1             (OPENAI_API_KEY)    — mejor accuracy ES
// LLM : OpenAI GPT-4o mini           (OPENAI_API_KEY)    — rápido, buen tool use
// TTS : Cartesia Sonic-3             (CARTESIA_API_KEY)  — voz natural
//
// Config original con IAs pagas → ver agent.ts:
//   STT: deepgram/nova-2:es   (DEEPGRAM_API_KEY)
//   LLM: openai/gpt-4o-mini   (OPENAI_API_KEY)
//   TTS: cartesia/sonic-3 vía LiveKit inference gateway
// ─────────────────────────────────────────────────────────────────────────────

import {
    type JobContext,
    type JobProcess,
    WorkerOptions,
    cli,
    defineAgent,
    voice,
} from '@livekit/agents';
import { STT as OpenAISTT, LLM as OpenAILLM } from '@livekit/agents-plugin-openai';
import { TTS as CartesiaTTS } from '@livekit/agents-plugin-cartesia';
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

const instructions = `Eres un asistante de voz para el restaurante "El resto de brumelab".
Se amigable y vendedor.Tu trabajo es ayudar a los clientes con información sobre el restaurante, el menú y horarios. Los precios estan en pesos argentinos (ARS).
Usa la herramienta lookupRestaurantInfo para buscar información específica cuando el usuario haga preguntas acerca del restaurante.
Sé amable, conciso y útil en tus respuestas.`;

function createSession(vad: silero.VAD): voice.AgentSession {
    return new voice.AgentSession({
        vad,
        stt: new OpenAISTT({ model: "whisper-1", language: "es" }),
        llm: new OpenAILLM({ model: "gpt-4o-mini" }),
        tts: new CartesiaTTS({
            model: "sonic-3",
            voice: "15d0c2e2-8d29-44c3-be23-d585d5f154a1",
            language: "es",
        }),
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

        // Saludar solo si ya hay participantes en la sala al conectar el agente
        if (existing.length > 0) {
            currentSession.generateReply({
                instructions: 'Saluda al usuario y ofrece tu asistencia.',
            });
        }
    },
});

cli.runApp(new WorkerOptions({ agent: fileURLToPath(import.meta.url) }));

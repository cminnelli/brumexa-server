import {
    type JobContext,
    type JobProcess,
    WorkerOptions,
    cli,
    defineAgent,
    inference,
    voice,
} from '@livekit/agents';
import * as livekit from '@livekit/agents-plugin-livekit';
import * as silero from '@livekit/agents-plugin-silero';
import { BackgroundVoiceCancellation } from '@livekit/noise-cancellation-node';
import { fileURLToPath } from 'node:url';
import { vectorStore } from "./services/vector-store.service.js";
import { lookupRestaurantInfo } from './tools/restaurant-info.tool.js';

const instructions = `Eres un asistante de voz para el restaurante "El Rincón del Sabor". 
Tu trabajo es ayudar a los clientes con información sobre el restaurante, el menú y horarios. Los precios estan en pesos argentinos (ARS).
Usa la herramienta lookupRestaurantInfo para buscar información específica cuando el usuario haga preguntas acerca del restaurante.
Sé amable, conciso y útil en tus respuestas.`;

export default defineAgent({
    prewarm: async (proc: JobProcess) => {
        proc.userData.vad = await silero.VAD.load();
        vectorStore.initialize();
    },
    entry: async (ctx: JobContext) => {

        await ctx.connect(); 

        const vad = ctx.proc.userData.vad! as silero.VAD;

        const assistant = new voice.Agent({
            instructions: instructions,
            tools: { lookupRestaurantInfo },
        });

        const session = new voice.AgentSession({
            vad,
            stt: "deepgram/nova-2:es",
            llm: "openai/gpt-4o-mini",
            tts: new inference.TTS({
                model: "cartesia/sonic-3",
                voice: "15d0c2e2-8d29-44c3-be23-d585d5f154a1",
                language: "es",
            }),
            turnDetection: new livekit.turnDetector.MultilingualModel(),
        });
        

        

    const roomName =
        ctx.job?.room?.name ??
        ctx.room?.name ??
        "unknown-room";

    console.log(`🟢 AGENT conectado a room ${roomName}`);

    ctx.room.on("participantConnected", (participant) => {
        console.log(
            `👤 ${participant.identity} conectado a room ${roomName}`
        );
    });

    ctx.room.on("participantDisconnected", (participant) => {
        console.log(
            `❌ ${participant.identity} desconectado de room ${roomName}`
        );
    });

    ctx.room.on("trackPublished", (publication, participant) => {
        console.log(
            `📡 ${participant.identity} publicó ${publication.kind} en room ${roomName}`
        );
    });

    ctx.room.on("trackSubscribed", (track, publication, participant) => {
        console.log(
            `🎧 ${participant.identity} enviando ${track.kind} en room ${roomName}`
        );
    });   

       await session.start({
            agent: assistant,
            room: ctx.room,
            inputOptions: {
                videoEnabled: false,
                noiseCancellation: BackgroundVoiceCancellation(),
            },
        });


    


        session.generateReply({
            instructions: 'Saluda al usuario y ofrece tu asistencia.',
        });
    },
});

cli.runApp(new WorkerOptions({ agent: fileURLToPath(import.meta.url) }));

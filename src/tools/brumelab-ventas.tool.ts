import { llm } from '@livekit/agents';
import { z } from 'zod';
import { VectorStoreService } from '../services/vector-store.service.js';

const ventasStore = new VectorStoreService('brumelab-ventas-embeddings.json');

export const lookupVentas = llm.tool({
    description: 'Busca información sobre ventas y pedidos de Brumelab 3D: qué se vendió, cantidades, precios, descuentos, productores asignados y estado de producción.',
    parameters: z.object({
        query: z.string().describe('Lo que el usuario quiere saber sobre las ventas (ej: "últimas ventas", "estado del pedido Jardín Vertical", "quién produce los pedidos")'),
    }),
    execute: async ({ query }) => {
        console.log(`[ventas] buscando: "${query}"`);
        try {
            return await ventasStore.query(query, 3);
        } catch (err) {
            console.error('[ventas] error:', err);
            return 'No pude encontrar información de ventas en este momento.';
        }
    },
});

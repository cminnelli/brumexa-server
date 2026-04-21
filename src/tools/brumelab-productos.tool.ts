import { llm } from '@livekit/agents';
import { z } from 'zod';
import { VectorStoreService } from '../services/vector-store.service.js';

const productosStore = new VectorStoreService('brumelab-productos-embeddings.json');

export const lookupProductos = llm.tool({
    description: 'Busca información del catálogo de productos de Brumelab 3D: nombres, descripciones, precios, tiempo de producción, personalización y precios mayoristas.',
    parameters: z.object({
        query: z.string().describe('Lo que el usuario quiere saber sobre los productos (ej: "precio del porta shampoo", "productos con personalización", "tiempo de entrega")'),
    }),
    execute: async ({ query }) => {
        console.log(`[productos] buscando: "${query}"`);
        try {
            return await productosStore.query(query, 3);
        } catch (err) {
            console.error('[productos] error:', err);
            return 'No pude encontrar información de productos en este momento.';
        }
    },
});

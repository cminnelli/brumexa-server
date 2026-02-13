import { llm } from '@livekit/agents';
import { z } from 'zod';
import { vectorStore } from '../services/vector-store.service.js';

/**
 * Tool para buscar información del restaurante en la base de datos vectorial local
 */
export const lookupRestaurantInfo = llm.tool({
    description: 'Busca información sobre el restaurante, incluyendo horarios, menú, servicios, ubicación y precios.',
    parameters: z.object({
        query: z.string().describe('La consulta del usuario sobre el restaurante (ej: "horarios de atención", "platos principales", "ubicación")'),
    }),
    execute: async ({ query }) => {
        console.log(`Buscando información del restaurante para: "${query}"`);

        try {
            const result = await vectorStore.query(query, 3);
            console.log('Información encontrada:', result.substring(0, 200) + '...');
            return result;
        } catch (error) {
            console.error('Error al buscar información del restaurante:', error);
            return 'Lo siento, no pude encontrar esa información en este momento.';
        }
    },
});

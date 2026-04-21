import { llm } from '@livekit/agents';
import { z } from 'zod';
import { VectorStoreService } from '../services/vector-store.service.js';

const brumelabVectorStore = new VectorStoreService('brumelab-database-embeddings.json');

export const lookupBrumelabInfo = llm.tool({
    description: 'Busca información sobre Brumelab 3D, incluyendo servicios, proyectos, precios y contacto.',
    parameters: z.object({
        query: z.string().describe('La consulta del usuario sobre Brumelab 3D'),
    }),
    execute: async ({ query }) => {
        console.log(`Buscando información de Brumelab para: "${query}"`);
        try {
            const result = await brumelabVectorStore.query(query, 3);
            console.log('Información encontrada:', result.substring(0, 200) + '...');
            return result;
        } catch (error) {
            console.error('Error al buscar información de Brumelab:', error);
            return 'Lo siento, no pude encontrar esa información en este momento.';
        }
    },
});

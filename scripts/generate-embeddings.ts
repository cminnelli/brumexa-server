import { readFileSync, writeFileSync } from 'fs';
import process from 'node:process';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { EmbeddingsService } from '../src/services/embeddings.service.js';
import type { DocumentChunk } from '../src/types/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function generateEmbeddings() {
    const embeddingsService = new EmbeddingsService();

    console.log('📚 Generador de Embeddings\n');

    // Read the database file
    const filePath = join(__dirname, '..', 'data', 'restaurant-database.txt');
    const embeddingsPath = join(__dirname, '..', 'data', 'restaurant-database-embeddings.json');

    console.log(`📖 Leyendo: ${filePath}`);
    const content = readFileSync(filePath, 'utf-8');

    // Split content into sections
    const sections = content.split('\n\n').filter(section => section.trim().length > 0);
    console.log(`✓ Encontradas ${sections.length} secciones\n`);

    // Create document chunks
    const documents: DocumentChunk[] = sections.map(section => ({
        content: section.trim(),
    }));

    // Generate embeddings
    console.log('🔄 Generando embeddings con Gemini...');
    for (let i = 0; i < documents.length; i++) {
        const doc = documents[i]!;
        process.stdout.write(`   Procesando sección ${i + 1}/${documents.length}... `);

        try {
            doc.embedding = await embeddingsService.generateEmbedding(doc.content);
            console.log('✓');
        } catch (error) {
            console.log('✗');
            console.error(`   Error en sección ${i + 1}:`, error);
            throw error;
        }
    }

    // Save to file
    console.log(`\n💾 Guardando embeddings en: ${embeddingsPath}`);
    writeFileSync(embeddingsPath, JSON.stringify(documents, null, 2), 'utf-8');

    console.log('✓ Embeddings generados exitosamente!\n');
    console.log('📊 Resumen:');
    console.log(`   - Secciones procesadas: ${documents.length}`);
    console.log(`   - Dimensiones del vector: ${documents[0]?.embedding?.length || 0}`);
    console.log(`   - Archivo generado: restaurant-database-embeddings.json`);
}

// Run the script
generateEmbeddings().catch(error => {
    console.error('\n❌ Error:', error);
    process.exit(1);
});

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

    const nameArg = process.argv.find(a => a.startsWith('--name='))?.split('=')[1]
        ?? (process.argv.indexOf('--name') !== -1 ? process.argv[process.argv.indexOf('--name') + 1] : null)
        ?? 'restaurant';

    console.log(`📚 Generador de Embeddings — dataset: ${nameArg}\n`);

    const embeddingsPath = join(__dirname, '..', 'data', `${nameArg}-database-embeddings.json`);

    // Detect input file: prefer .json, fallback to .txt
    const jsonPath = join(__dirname, '..', 'data', `${nameArg}-database.json`);
    const txtPath  = join(__dirname, '..', 'data', `${nameArg}-database.txt`);

    let documents: DocumentChunk[];

    const { existsSync } = await import('fs');
    if (existsSync(jsonPath)) {
        console.log(`📖 Leyendo JSON: ${jsonPath}`);
        const raw = JSON.parse(readFileSync(jsonPath, 'utf-8')) as Array<{ title?: string; content: string } | string>;
        documents = raw.map(entry => ({
            content: typeof entry === 'string'
                ? entry.trim()
                : entry.title ? `${entry.title}\n${entry.content}`.trim() : entry.content.trim(),
        }));
    } else {
        console.log(`📖 Leyendo TXT: ${txtPath}`);
        const content = readFileSync(txtPath, 'utf-8');
        documents = content.split('\n\n')
            .filter(s => s.trim().length > 0)
            .map(s => ({ content: s.trim() }));
    }

    console.log(`✓ Encontradas ${documents.length} secciones\n`);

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
    console.log(`   - Archivo generado: ${nameArg}-database-embeddings.json`);
}

// Run the script
generateEmbeddings().catch(error => {
    console.error('\n❌ Error:', error);
    process.exit(1);
});

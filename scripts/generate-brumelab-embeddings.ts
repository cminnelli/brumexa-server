import { readFileSync, writeFileSync } from 'fs';
import process from 'node:process';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { EmbeddingsService } from '../src/services/embeddings.service.js';
import type { DocumentChunk } from '../src/types/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ── Transformers ──────────────────────────────────────────────────────────────

function productoToText(p: any): string {
    const g = p.general;
    if (!g?.nombre) return '';

    const lines: string[] = [
        `Producto: ${g.nombre}`,
    ];

    if (g.descripcion) lines.push(`Descripción: ${g.descripcion}`);
    if (g.precio)      lines.push(`Precio base: $${g.precio.toLocaleString('es-AR')}`);
    if (g.tiempoProduccion) lines.push(`Tiempo de producción: ${g.tiempoProduccion} días`);

    const mayoristas = g.preciosMayoristas?.filter((m: any) => m.escala > 1 && m.descuento_mayorista > 0);
    if (mayoristas?.length) {
        const desc = mayoristas.map((m: any) => `${m.escala}+ unidades: ${m.descuento_mayorista}% off`).join(', ');
        lines.push(`Precios mayoristas: ${desc}`);
    }

    const pers = p.personalizacion;
    if (pers?.bLogoPersonalizacion) lines.push('Personalización: admite logo personalizado');
    if (pers?.partesProducto?.length) {
        const partes = pers.partesProducto.map((p: any) => p.nombre).join(', ');
        lines.push(`Partes del producto: ${partes}`);
    }

    if (g.habilitado === false) lines.push('Estado: deshabilitado');

    return lines.join('\n');
}

function ventaToText(v: any): string {
    const lines: string[] = [
        `Venta: ${v.nombre}`,
        `Cantidad: ${v.q}`,
    ];

    if (v.varianteElegida) {
        const vr = v.varianteElegida;
        lines.push(`Variante: ${vr.nombre}`);
        lines.push(`Precio: $${(vr.precio_final ?? vr.precio)?.toLocaleString('es-AR')}`);
    }

    if (v.descuento) lines.push(`Descuento: ${v.descuento}%`);

    if (v.asignaciones?.length) {
        const asig = v.asignaciones.map((a: any) => `${a.productor} (${a.estadoProduccion})`).join(', ');
        lines.push(`Productores: ${asig}`);
    }

    if (v.fechaSplit?.$date) {
        const fecha = new Date(v.fechaSplit.$date).toLocaleDateString('es-AR');
        lines.push(`Fecha: ${fecha}`);
    }

    return lines.join('\n');
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function run() {
    const embeddingsService = new EmbeddingsService();
    const dataPath = join(__dirname, '..', 'data', 'brumelab-database.json');

    console.log('📚 Generador de Embeddings — Brumelab 3D\n');
    console.log(`📖 Leyendo: ${dataPath}`);

    const raw = JSON.parse(readFileSync(dataPath, 'utf-8'));
    const productos: any[] = raw.productos ?? [];
    const ventas: any[]    = raw.ventas ?? [];

    console.log(`   → ${productos.length} productos, ${ventas.length} ventas\n`);

    async function generateAndSave(name: string, chunks: DocumentChunk[]) {
        console.log(`🔄 Generando embeddings para ${name} (${chunks.length} chunks)...`);

        for (let i = 0; i < chunks.length; i++) {
            const doc = chunks[i]!;
            process.stdout.write(`   ${i + 1}/${chunks.length} ${doc.content.split('\n')[0]}... `);
            try {
                doc.embedding = await embeddingsService.generateEmbedding(doc.content);
                console.log('✓');
            } catch (err) {
                console.log('✗');
                throw err;
            }
        }

        const outPath = join(__dirname, '..', 'data', `brumelab-${name}-embeddings.json`);
        writeFileSync(outPath, JSON.stringify(chunks, null, 2), 'utf-8');
        console.log(`💾 Guardado: brumelab-${name}-embeddings.json (${chunks.length} chunks)\n`);
    }

    // Productos
    const productoChunks: DocumentChunk[] = productos
        .map(p => ({ content: productoToText(p) }))
        .filter(c => c.content.length > 0);
    await generateAndSave('productos', productoChunks);

    // Ventas
    const ventaChunks: DocumentChunk[] = ventas
        .map(v => ({ content: ventaToText(v) }))
        .filter(c => c.content.length > 0);
    await generateAndSave('ventas', ventaChunks);

    console.log('✅ Embeddings de Brumelab generados exitosamente.');
}

run().catch(err => {
    console.error('\n❌ Error:', err);
    process.exit(1);
});

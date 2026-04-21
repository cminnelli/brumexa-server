import { llm } from '@livekit/agents';
import { z } from 'zod';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

interface ProductoDB {
    general: {
        nombre: string;
        precio: number;
        preciosMayoristas: { escala: number; descuento_mayorista: number }[];
    };
}

function cargarProductos(): ProductoDB[] {
    const path = join(__dirname, '..', '..', 'data', 'brumelab-database.json');
    const data = JSON.parse(readFileSync(path, 'utf-8'));
    return data.productos ?? [];
}

function buscarProducto(nombre: string): ProductoDB | undefined {
    const productos = cargarProductos();
    const q = nombre.toLowerCase().trim();
    return productos.find(p =>
        p.general.nombre.toLowerCase().includes(q) ||
        q.includes(p.general.nombre.toLowerCase())
    );
}

function calcularDescuento(cantidad: number, escalas: { escala: number; descuento_mayorista: number }[]): number {
    const sorted = [...escalas].sort((a, b) => b.escala - a.escala);
    return sorted.find(e => cantidad >= e.escala)?.descuento_mayorista ?? 0;
}

function fmt(n: number): string {
    return '$' + Math.round(n).toLocaleString('es-AR') + ' pesos';
}

interface ItemCarrito {
    producto: string;
    cantidad: number;
    precioUnitario: number;
    descuentoPct: number;
    precioFinal: number;
    subtotal: number;
}

const carrito: ItemCarrito[] = [];

export const agregarAlCarrito = llm.tool({
    description: 'Agrega un producto al carrito calculando el precio y descuento mayorista automáticamente desde la base de datos. Solo necesitás el nombre del producto y la cantidad.',
    parameters: z.object({
        producto: z.string().describe('Nombre del producto tal como aparece en el catálogo'),
        cantidad: z.number().int().min(1).describe('Cantidad de unidades'),
    }),
    execute: async ({ producto, cantidad }) => {
        console.log(`[carrito] agregando: ${cantidad}x "${producto}"`);

        const found = buscarProducto(producto);
        if (!found) {
            return `No encontré el producto "${producto}" en la base de datos. Verificá el nombre con lookupProductos.`;
        }

        const { nombre, precio: precioUnitario, preciosMayoristas } = found.general;
        const descuentoPct = calcularDescuento(cantidad, preciosMayoristas);
        const precioFinal = precioUnitario * (1 - descuentoPct / 100);
        const subtotal = precioFinal * cantidad;

        console.log(`[carrito] ${nombre}: precio=${precioUnitario} desc=${descuentoPct}% final=${precioFinal} subtotal=${subtotal}`);

        const idx = carrito.findIndex(i => i.producto.toLowerCase() === nombre.toLowerCase());
        const item: ItemCarrito = { producto: nombre, cantidad, precioUnitario, descuentoPct, precioFinal, subtotal };
        if (idx >= 0) {
            carrito[idx] = item;
        } else {
            carrito.push(item);
        }

        const totalCarrito = carrito.reduce((sum, i) => sum + i.subtotal, 0);
        const lineas = carrito.map(i =>
            `${i.producto}: ${i.cantidad}u${i.descuentoPct > 0 ? ` (-${i.descuentoPct}%)` : ''} → ${fmt(i.precioFinal)} c/u = ${fmt(i.subtotal)}`
        ).join(' | ');

        return `Carrito: ${lineas} || TOTAL: ${fmt(totalCarrito)}`;
    },
});

export const verCarrito = llm.tool({
    description: 'Muestra el contenido actual del carrito con todos los productos y el total.',
    parameters: z.object({}),
    execute: async () => {
        console.log('[carrito] consultando carrito');
        if (carrito.length === 0) return 'El carrito está vacío.';

        const totalCarrito = carrito.reduce((sum, i) => sum + i.subtotal, 0);
        const lineas = carrito.map(i =>
            `${i.producto}: ${i.cantidad}u${i.descuentoPct > 0 ? ` (-${i.descuentoPct}%)` : ''} → ${fmt(i.precioFinal)} c/u = ${fmt(i.subtotal)}`
        ).join(' | ');

        return `Carrito: ${lineas} || TOTAL: ${fmt(totalCarrito)}`;
    },
});

export const limpiarCarrito = llm.tool({
    description: 'Vacía el carrito completamente.',
    parameters: z.object({}),
    execute: async () => {
        console.log('[carrito] limpiando carrito');
        carrito.length = 0;
        return 'Carrito vaciado.';
    },
});

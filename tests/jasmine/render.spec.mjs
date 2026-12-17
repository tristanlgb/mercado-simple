import { renderStore } from '../../shared/render.ts';
import { prepareStoreAssets } from '../../server/assets.ts';
import { store, png } from '../helpers/fixtures.mjs';

describe('Jasmine | comportamiento de la tienda generada', () => {
  it('genera un documento HTML con identidad y producto', () => {
    const html=renderStore(store);
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('Forma &amp; Casa');
    expect(html).toContain('Taza');
  });
  it('muestra la moneda configurada', () => {
    const html=renderStore({...store,currency:'USD'});
    expect(html).toContain('USD');
  });
  it('incluye búsqueda, categoría y carrito', () => {
    const html=renderStore(store);
    expect(html).toContain('Hogar');
    expect(html).toContain('new Map()');
    expect(html).toContain('search');
  });
  it('incluye el contacto por WhatsApp', () => expect(renderStore(store)).toContain('wa.me/'));
  it('no incluye el creador dentro de una tienda publicada', () => expect(renderStore(store)).not.toContain('id="create"'));
  it('habilita el creador solamente en el catálogo de ejemplo', () => expect(renderStore(store,true)).toContain('id="create"'));
  it('escapa etiquetas y contenido potencialmente ejecutable', () => {
    const html=renderStore({...store,title:'<script>alert(1)</script>'});
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>alert(1)</script>');
  });
  it('refleja el logo cargado y utiliza archivos separados al publicar', () => {
    const input={...store,logo:png};
    expect(renderStore(input)).toContain('data:image/png;base64,');
    expect(renderStore(prepareStoreAssets(input).store)).toContain('src="/assets/logo.png"');
  });
  it('produce un snapshot independiente de futuras modificaciones', () => {
    const source=structuredClone(store);
    const html=renderStore(source);
    source.products[0].name='Producto actualizado';
    expect(html).not.toContain('Producto actualizado');
    expect(renderStore(source)).toContain('Producto actualizado');
  });
});

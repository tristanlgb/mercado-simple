import { expect } from 'chai';
import { blankStore, slugify, validateStore } from '../../shared/store.ts';
import { parseImage, IMAGE_LIMITS } from '../../shared/images.ts';
import { prepareStoreAssets } from '../../server/assets.ts';
import { signReceipt, verifyReceipt } from '../../server/manage.ts';
import {store, png, key, signed} from '../helpers/fixtures.mjs';

describe('Mocha + Chai | modelo y seguridad', () => {
  it('normaliza tildes, espacios y signos en la URL', () => expect(slugify('  Tienda Ágil!  ')).to.equal('tienda-agil'));
  it('limita el slug a 55 caracteres sin guión final', () => {
    const slug = slugify('a'.repeat(54) + ' b');
    expect(slug.length).to.be.at.most(55);
    expect(slug.endsWith('-')).to.equal(false);
  });
  it('acepta un catálogo completo', () => expect(validateStore(store)).to.deep.equal([]));
  it('rechaza un formulario vacío', () => expect(validateStore(blankStore())).not.to.be.empty);
  it('rechaza slug inválido y moneda no admitida', () => expect(validateStore({...store,slug:'Mi tienda',currency:'GBP'})).to.have.lengthOf.at.least(2));
  it('rechaza WhatsApp y email incorrectos', () => expect(validateStore({...store,phone:'123',email:'x'})).to.have.lengthOf.at.least(2));
  it('rechaza cero productos', () => expect(validateStore({...store,products:[]})).not.to.be.empty);
  it('rechaza más de 30 productos', () => expect(validateStore({...store,products:Array.from({length:31},(_,i)=>({...store.products[0],id:String(i)}))})).not.to.be.empty);
  it('rechaza IDs de productos duplicados', () => expect(validateStore({...store,products:[store.products[0],store.products[0]]})).not.to.be.empty);
  it('rechaza precio negativo y stock fraccionario', () => expect(validateStore({...store,products:[{...store.products[0],price:-1,stock:0.5}]})).not.to.be.empty);
  it('acepta PNG válido y rechaza MIME falsificado', () => {
    expect(parseImage(png,'logo')).to.include({ext:'png',mime:'image/png'});
    expect(parseImage(png.replace('image/png','image/webp'),'logo')).to.equal(null);
  });
  it('rechaza SVG y un archivo por encima del tamaño permitido', () => {
    expect(parseImage('data:image/svg+xml;base64,PHN2Zy8+','logo')).to.equal(null);
    expect(parseImage('data:image/png;base64,'+'A'.repeat(IMAGE_LIMITS.logo*2),'logo')).to.equal(null);
  });
  it('crea archivos independientes y conserva los datos de origen', () => {
    const source={...store,logo:png,heroImage:png,products:[{...store.products[0],image:png}]};
    const result=prepareStoreAssets(source);
    expect(result.files.map(f=>f.file)).to.deep.equal(['assets/logo.png','assets/cover.png','assets/product-1.png']);
    expect(result.store.products[0].image).to.equal('/assets/product-1.png');
    expect(source.products[0].image).to.equal(png);
  });
  it('firma y recupera un recibo sin cambios', () => expect(verifyReceipt(signReceipt(signed,key),key)).to.deep.equal(signed));
  it('rechaza un recibo alterado o firmado con una clave diferente', () => {
    const token=signReceipt(signed,key);
    expect(()=>verifyReceipt(token+'x',key)).to.throw();
    expect(()=>verifyReceipt(token,'other-test-key')).to.throw();
  });
});

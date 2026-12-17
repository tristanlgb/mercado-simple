import { demoStore } from '../../shared/store.ts';

export const store = Object.freeze({
  ...demoStore,
  slug: 'tienda-test',
  phone: '+54 9 11 1234 5678',
  products: [{id:'p1',name:'Taza',description:'Cerámica',category:'Hogar',price:5000,stock:10,image:''}]
});
export const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXUsAAAAASUVORK5CYII=';
export const key = 'test-only-key-for-mercado-simple-not-production';
export const signed = {projectId:'prj_test',deploymentId:'dpl_test',slug:store.slug,title:store.title,createdAt:'2026-01-01T00:00:00Z'};

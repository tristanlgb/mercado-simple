import { createServer } from 'node:http';
import handler from '../../server/manage.ts';
import { MAX_PUBLISH_BYTES } from '../../shared/images.ts';

// Adaptador HTTP solo para tests. Ejecuta la función real, sin Vercel ni Express.
export function createTestServer(){
  return createServer(async (req,res)=>{
    const response={setHeader:(name,value)=>res.setHeader(name,value),status(code){res.statusCode=code;return response},json(data){res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))}};
    if (new URL(req.url,'http://127.0.0.1').pathname!=='/api/manage') return response.status(404).json({error:'Ruta inexistente'});
    try {
      let count=0, chunks=[];
      for await (const chunk of req) {
        count+=chunk.length;
        if(count<=MAX_PUBLISH_BYTES)chunks.push(chunk);
      }
      if(count>MAX_PUBLISH_BYTES)return response.status(400).json({error:'Solicitud demasiado grande'});
      const raw=Buffer.concat(chunks).toString();
      await handler({method:req.method,headers:req.headers,body:raw||undefined}, response);
    }catch{
      if(!res.headersSent)response.status(500).json({error:'Fallo HTTP de prueba'});
      else res.end();
    }
  });
}

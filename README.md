# Mercado Simple

**Generador de catálogos de ecommerce independientes, con publicación automática en Vercel.**

Proyecto de Tristan. Adaptado de un trabajo final de React: generaliza el catálogo, las categorías, el carrito y la consulta de compra para distintos rubros comerciales. Utiliza React, TypeScript, Vite y funciones serverless de Node.js. No exige que cada comerciante cree una cuenta de Vercel ni sepa programar.

- [Aplicación online](https://mercado-simple-web.vercel.app/)
- [Abrir el creador](https://mercado-simple-web.vercel.app/?crear)
- [Publicaciones de la comunidad](https://mercado-simple-web.vercel.app/?comunidad)
- [Contrato de la API — OpenAPI YAML](docs/openapi.yaml)
- [Arquitectura y flujo YAML](docs/architecture.yaml)
- [Plan y resultados de pruebas YAML](docs/testing.yaml)

## ¿Qué hace?

Un negocio puede completar un formulario, subir sus fotos, definir su identidad, cargar sus productos y publicar una tienda con un nombre personalizado en `vercel.app`. Cada publicación crea un proyecto nuevo dentro de la cuenta de Vercel del administrador, con su propio despliegue y archivos. Se puede compartir la URL sin depender de la sesión del creador.

Los comercios reciben consultas y pedidos por WhatsApp. La tienda funciona como catálogo con carrito; no incluye cobro online, facturación, gestión de pedidos ni inventario sincronizado.

## Cómo utilizarlo

1. Abrir el home de ejemplo y presionar el engranaje discreto, abajo a la derecha, o entrar a `/?crear`.
2. Cargar nombre, nombre de URL, título principal, descripción e información adicional.
3. Elegir color, subir logo y portada directamente desde el dispositivo y completar WhatsApp, dirección/zona de entrega, correo opcional y moneda (ARS, USD o EUR).
4. Agregar entre 1 y 30 productos: nombre, categoría, descripción, precio, stock y foto.
5. Revisar la vista previa en formato escritorio o móvil. Es posible guardar una prueba local, sin URL pública.
6. Presionar **Publicar**. El servidor valida la solicitud, crea un proyecto nuevo y genera el deployment de producción.
7. Entrar en **Comunidad**. Todas las tiendas existentes de Mercado Simple se consultan directamente desde Vercel. Cuando el estado es Publicado (alias exacto verificado), copiar y compartir la URL.
8. Cualquier visitante puede eliminar cualquier tienda de la comunidad, sin cuenta ni clave. La interfaz solicita escribir su nombre de URL para confirmar una eliminación irreversible.

**Las tiendas no son editables desde Mercado Simple.** Para cambiar contenido, completar nuevamente el formulario y publicar otra tienda con otro nombre, o eliminar la anterior y comprobar si su nombre vuelve a estar disponible. Un administrador con acceso directo a Vercel conserva sus facultades sobre los proyectos.

## Funcionalidades

| Área | Funcionalidad |
| --- | --- |
| Creador | Formulario público, validación, personalización, previsualización |
| Imágenes | Selección y compresión local de archivos; logo, portada, fotos de productos |
| Catálogo | Navegación, categorías, búsqueda, carrito y consulta de compra vía WhatsApp |
| Publicación | Proyecto y deployment separados, alias elegido por el usuario |
| Gestión colectiva | Listar y eliminar todas las tiendas de Mercado Simple sin identificación; sin edición |
| Prueba local | Vista previa y catálogo guardado en localStorage, no publicado |

## Arquitectura

```mermaid
flowchart TD
 A[Formulario React + TypeScript] --> B[Validación y compresión de imágenes]
 B --> C[Preview HTML en iframe]
 B --> D[POST /api/manage]
 D --> E[Validación y cuota]
 E --> F[API Vercel: crear proyecto nuevo]
 F --> G[Generar HTML y archivos de imagen]
 G --> H[Crear deployment de producción]
 H --> I[Marca interna de Mercado Simple]
 I --> J[Listado colectivo desde Vercel]
 J --> K[URL pública de la tienda]
 J --> L[Confirmar nombre y verificar proyecto antes de eliminar]
```

El frontend administra el formulario con estado React y genera una vista previa a partir de la misma plantilla que utiliza el servidor. El backend serverless vuelve a validar los datos: nunca confía solamente en el navegador.

La función `server/manage.ts` hace llamadas HTTPS a la API de Vercel con credenciales disponibles exclusivamente en el servidor. Crea un proyecto nuevo (no reutiliza un proyecto existente). `shared/render.ts` genera el HTML, CSS y JavaScript del catálogo. `server/assets.ts` convierte los datos de imágenes en archivos con nombres asignados por el servidor. El resultado no necesita React, API propia ni base de datos para mostrar productos.

El registro colectivo se consulta directamente desde los proyectos existentes en Vercel, sin depender de localStorage ni de una base de datos adicional. Solo se incluyen proyectos del equipo configurado con la marca del generador en su deployment de producción (`public-v2` histórico o `community-v3`). La API devuelve exclusivamente identificadores, nombre, fecha, URL y estado. La eliminación verifica nuevamente equipo, marca, proyecto, deployment y nombre antes de llamar a Vercel. Los recibos HMAC anteriores se conservan por compatibilidad y para el seguimiento del alias; no son necesarios para administrar la comunidad.

### Estructura del repositorio

```text
src/
  main.tsx             # Formulario, vista previa y gestión de publicaciones
  ImageUpload.tsx      # Selector de imágenes y estado de subida
  upload.ts            # Compresión usando Canvas
  style.css            # Estilos del creador
shared/
  store.ts             # Modelos TypeScript, validación y catálogo de ejemplo
  images.ts            # Formatos admitidos, límites y firma de formatos de imagen
  render.ts            # Plantilla HTML/CSS/JS de los catálogos publicados
server/
  manage.ts            # API, cuota, Vercel y firma de recibos
  assets.ts            # Generación de archivos estáticos de imágenes
  community.ts         # Identificación y proyección segura de tiendas colectivas
api/
  manage.js            # Bundle serverless generado desde server/manage.ts
tests/
  store.test.ts        # Pruebas de validación, renderizado, imágenes y HMAC
  api.test.ts          # Pruebas del handler con Vercel simulado
  community.test.ts    # Listado común, paginación y aislamiento de eliminación
  mocha/               # Pruebas unitarias con Mocha y Chai
  jasmine/             # Comportamiento del HTML generado
  supertest/           # Integración de la API HTTP
  helpers/             # Fixtures y adaptador HTTP local
  load/artillery.yaml  # Escenarios de carga locales
scripts/               # Runners y generación de informes
reports/               # Evidencias JSON y resumen de resultados
docs/
  openapi.yaml         # Contrato HTTP OpenAPI 3.1
  architecture.yaml    # Componentes, flujos y límites
  testing.yaml         # Estrategia, escenarios y verificación manual
.github/workflows/
  ci.yml               # CI: pruebas, carga local, compilación e informes
vercel.json            # Configuración de build y función serverless
```

## Instalación y desarrollo

Requisitos: Git, Node.js 24 (versión usada para ejecutar las pruebas), npm y un navegador moderno.

```bash
git clone https://github.com/tristanlgb/mercado-simple.git
cd mercado-simple
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci
npm run dev
```

Vite inicia el frontend y muestra la URL local en la terminal. La previsualización y el guardado local funcionan sin infraestructura. Para ejecutar también la API serverless, configurar las variables y usar `npx vercel dev` (requiere CLI y cuenta del administrador). El servidor de Vite por sí solo no implementa `/api/manage`.

### Activar publicación real

Importar este repositorio en Vercel como proyecto principal (framework Vite). Configurar las variables del servidor en Settings → Environment Variables. Mantener las credenciales privadas.

| Variable | Requisito | Propósito |
| --- | --- | --- |
| `VERCEL_TOKEN` | Sí | Token con permisos sobre el equipo propietario |
| `VERCEL_TEAM_ID` | Sí | ID del equipo |
| `RECEIPT_SECRET` | Sí | Secreto estable de 32 caracteres como mínimo |
| `MAX_STORES_PER_DAY` | No | Límite de proyectos recientes; 10 por defecto, admite 1–100 |

Usar `.env.example` como referencia. Para generar un secreto nuevo se puede ejecutar `openssl rand -hex 32`. No publicar variables reales, ni utilizar el prefijo `VITE_` para ellas. Desplegar de nuevo el proyecto principal después de configurarlas. El cliente no necesita conocer ninguna de estas variables.

```bash
npm run build
```

El build verifica TypeScript, vuelve a generar `api/manage.js` con esbuild y compila el frontend en `dist/`. La configuración `vercel.json` asigna hasta 60 segundos a la función serverless.

## API REST

| Método | Ruta | Acción | Respuesta habitual |
| --- | --- | --- | --- |
| GET | /api/manage | Estado de configuración | 200, configured true/false |
| POST | /api/manage | publish + store | 201, recibo y estado QUEUED |
| POST | /api/manage | status + token | 200, recibo y estado actualizado |
| POST | /api/manage | delete + token (compatibilidad) | 200, deleted: true |
| POST | /api/manage | listCommunity | 200, publications |
| POST | /api/manage | deleteCommunity + projectId + deploymentId + slug | 200, deleted: true |

Para publicar se envía el objeto `Store` completo en JSON. La respuesta 201 significa que se solicitó el despliegue, no que la URL ya funcione. El estado se consulta hasta verificar que el alias elegido esté asignado al deployment. `DOMAIN_PENDING` o `DOMAIN_UNAVAILABLE` indican que el alias aún no está confirmado. No hay operación update.

Ejemplo seguro de health check:

```bash
curl https://mercado-simple-web.vercel.app/api/manage
```

El contrato completo con esquemas de tienda, productos, recibos, solicitud, errores y ejemplos está en [docs/openapi.yaml](docs/openapi.yaml). Se puede importar en Swagger Editor para visualizarlo. La aplicación no sirve Swagger UI automáticamente.

## Imágenes y datos

La interfaz permite seleccionar fotos locales: no es necesario pegar una URL ni abrir alojamiento de imágenes. Canvas reduce el lado mayor a 600 px (logo), 1600 px (portada) o 1000 px (producto), y vuelve a codificar a WebP o, según soporte, PNG/JPEG. Admite originales de hasta 18 MiB; otros formatos de fotografía dependen del decodificador del navegador. No acepta SVG.

| Tipo | Máximo tras compresión |
| --- | ---: |
| Logo | 55 KiB |
| Portada | 140 KiB |
| Producto | 80 KiB |
| Cuerpo JSON de publicación | 3.900.000 bytes |

El servidor comprueba tipos, tamaño y cabeceras de archivos, asigna nombres como `assets/logo.png`, `assets/cover.webp` y `assets/product-1.jpg`. Los archivos se envían al deployment como datos base64 y el HTML publicado referencia sus rutas locales. Se mantienen URLs HTTPS para compatibilidad con ejemplos/plantillas antiguas.

## Pruebas y CI

El proceso de calidad utiliza Node Test Runner, Mocha, Chai, Jasmine, Supertest y Artillery. Las pruebas no necesitan credenciales ni crean proyectos reales.

**Resultados de ejecución local — 17 de diciembre de 2026 (Node 24.24.0).**

| Herramienta | Alcance | Aprobadas | Fallidas |
| --- | --- | ---: | ---: |
| Node Test Runner | Validación y API colectiva simulada (incluye grupos padres) | 22 | 0 |
| Mocha + Chai | Modelo, validaciones, seguridad, imágenes | 15 | 0 |
| Jasmine | HTML, comportamiento y snapshot del catálogo | 9 | 0 |
| Supertest | Contrato HTTP del backend | 16 | 0 |
| Artillery | 115 usuarios virtuales, 230 solicitudes HTTP esperadas | 230 | 0 |

Compilación TypeScript + esbuild + Vite: correcta.

### Ejecutar

```bash
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci
npm test
npm run test:mocha
npm run test:jasmine
npm run test:supertest
npm run test:artillery
npm run build
# Ejecutar todas las suites (incluida carga):
npm run test:all
```

En PowerShell se puede establecer la variable antes de `npm ci`: `$env:PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = "1"`. Las pruebas de Artillery usan HTTP, sin navegador. `npm run test:chai` es un alias de la suite Mocha + Chai, no un conjunto independiente.

### Resultados de Artillery

La configuración [tests/load/artillery.yaml](tests/load/artillery.yaml) ejecuta 20 segundos de llegadas (3, 5 y 10 usuarios/s en tres fases). Cada usuario hace un GET de configuración y un POST con datos inválidos. El estado 400 es una respuesta intencional y correcta a esa solicitud.

| Métrica | Resultado |
| --- | ---: |
| Usuarios virtuales completados | 115/115 |
| Solicitudes con estado esperado | 230/230 |
| HTTP 200 / HTTP 400 | 115 / 115 |
| Errores de red | 0 |
| Latencia media | 0,7 ms |
| P95 | 1 ms |
| P99 | 4 ms |
| Máximo | 30 ms |

La aceptación exige 115 usuarios, 230 respuestas esperadas, cero fallos y P95 ≤ 500 ms. Se superó el criterio en la corrida de esta versión. La primera corrida del entorno devolvió 115 ECONNRESET; se corrigió la configuración de proxy para tráfico local y se preservó su resumen. Las cifras deben interpretarse **solo como prueba del handler local**, no como capacidad, concurrencia máxima ni velocidad de Vercel en producción.

### Evidencias

- [Informe Mocha + Chai](reports/mocha.json)
- [Informe Jasmine](reports/jasmine.json)
- [Informe Supertest](reports/supertest.json)
- [Informe Artillery completo](reports/artillery.json) · [resumen](reports/artillery-summary.json) · [primer intento fallido](reports/artillery-initial-attempt.json)
- [Metodología YAML](docs/testing.yaml)
- [Guía de informes](reports/README.md)

GitHub Actions instala dependencias, ejecuta las cinco suites, compila el proyecto y publica los informes JSON como artefactos de cada ejecución. No usa secretos de Vercel ni publica tiendas. El adaptador HTTP de pruebas ejecuta el mismo handler sin infraestructura de producción. Las pruebas del HTML no sustituyen una prueba de navegador; las pruebas simuladas no sustituyen una integración real con Vercel.

## Seguridad, costos y limitaciones

- El engranaje es solo un acceso discreto: la publicación y eliminación colectiva son públicas y sin login por diseño. No es una barrera de seguridad. Cualquier visitante puede eliminar cualquier tienda de Mercado Simple; no hay restauración automática. Escribir el nombre de la URL evita errores accidentales, no es autenticación.
- Hay una cuota basada en proyectos recientes del equipo en una ventana de 24 h (incluye creaciones manuales), pausa de 60 segundos por conexión y límite de operaciones simultáneas en la instancia. No son distribuidos ni atómicos, y eliminar un proyecto puede liberar cuota. No constituyen protección completa contra abuso.
- Antes de escalar a muchos clientes, considerar protección antibots, limitación distribuida, auditoría, copias de respaldo y recuperación segura y alertas de consumo. Revisar plan, términos comerciales y límites de Vercel.
- El alias solicitado no se garantiza disponible. No se sobrescribe deliberadamente otro proyecto ni se reasignan dominios ajenos. Revisar la protección de producción si una tienda debe ser pública.
- Las publicaciones no son editables desde la app; el propietario de la cuenta Vercel sí puede administrarlas externamente.
- El listado colectivo y las eliminaciones no requieren recibo ni registro. El recibo HMAC legado se mantiene para compatibilidad y seguimiento de estados; no debe divulgarse. La API no devuelve las credenciales de Vercel ni metadatos privados. Los demás proyectos no forman parte del listado y el endpoint colectivo rechaza eliminarlos.
- Solo las pruebas locales y el seguimiento de publicaciones pendientes usan localStorage; el listado de tiendas reales se obtiene de Vercel y se refresca cada 15 segundos en la pestaña Comunidad. El stock es informativo y estático, y el checkout de WhatsApp no procesa pagos.
- No subir datos sensibles o claves en los textos, imágenes o repositorio público. Las tiendas son visibles para cualquiera con el enlace.

## Autor

**Tristan** — [GitHub](https://github.com/tristanlgb).

### Verificación del modelo colectivo

Se añadieron pruebas automatizadas de compatibilidad con tiendas históricas, listado paginado sin token, filtrado por equipo y metadata, exclusión de proyectos ajenos, protección ante identificadores incorrectos o desactualizados y borrado simulado. La eliminación real de tiendas existentes no forma parte de las pruebas.

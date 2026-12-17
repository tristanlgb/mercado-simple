# Mercado Simple

**Generador de catálogos de ecommerce independientes, con publicación automática en Vercel.**

Proyecto de Tristan Lenzberg. Adaptado del trabajo final de React Lenzberg: generaliza el catálogo, las categorías, el carrito y la consulta de compra para distintos rubros comerciales. Utiliza React, TypeScript, Vite y funciones serverless de Node.js. No exige que cada comerciante cree una cuenta de Vercel ni sepa programar.

- [Aplicación online](https://mercado-simple-lenzberg.vercel.app/)
- [Abrir el creador](https://mercado-simple-lenzberg.vercel.app/?crear)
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
7. Entrar en **Mis publicaciones**. Cuando la API confirma el estado `READY` y el alias exacto, copiar y compartir la URL.
8. Guardar en privado la clave de gestión. Sirve para recuperar, consultar o eliminar esa tienda desde otro navegador.

**Las tiendas no son editables desde Mercado Simple.** Para cambiar contenido, completar nuevamente el formulario y publicar otra tienda con otro nombre, o eliminar la anterior y comprobar si su nombre vuelve a estar disponible. Un administrador con acceso directo a Vercel conserva sus facultades sobre los proyectos.

## Funcionalidades

| Área | Funcionalidad |
| --- | --- |
| Creador | Formulario público, validación, personalización, previsualización |
| Imágenes | Selección y compresión local de archivos; logo, portada, fotos de productos |
| Catálogo | Navegación, categorías, búsqueda, carrito y consulta de compra vía WhatsApp |
| Publicación | Proyecto y deployment separados, alias elegido por el usuario |
| Gestión | Consultar estado, recuperar mediante clave privada y eliminar; sin edición |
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
 H --> I[Recibo HMAC privado]
 I --> J[Consultar estado y verificar dominio]
 J --> K[URL pública de la tienda]
 I --> L[Eliminar proyecto autorizado]
```

El frontend administra el formulario con estado React y genera una vista previa a partir de la misma plantilla que utiliza el servidor. El backend serverless vuelve a validar los datos: nunca confía solamente en el navegador.

La función `server/manage.ts` hace llamadas HTTPS a la API de Vercel con credenciales disponibles exclusivamente en el servidor. Crea un proyecto nuevo (no reutiliza un proyecto existente). `shared/render.ts` genera el HTML, CSS y JavaScript del catálogo. `server/assets.ts` convierte los datos de imágenes en archivos con nombres asignados por el servidor. El resultado no necesita React, API propia ni base de datos para mostrar productos.

La recuperación usa un recibo firmado con HMAC-SHA256 que contiene los IDs del proyecto y deployment. Quien posee el recibo puede consultar o eliminar ese proyecto; no otorga acceso a la cuenta de Vercel. No se guarda la clave de Vercel en las publicaciones.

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
api/
  manage.js            # Bundle serverless generado desde server/manage.ts
tests/
  store.test.ts        # Pruebas de validación, renderizado, imágenes y HMAC
  api.test.ts          # Pruebas del handler con Vercel simulado
docs/
  openapi.yaml         # Contrato HTTP OpenAPI 3.1
  architecture.yaml    # Componentes, flujos y límites
  testing.yaml         # Estrategia, escenarios y verificación manual
.github/workflows/
  ci.yml               # CI: instalación reproducible, pruebas y compilación
vercel.json            # Configuración de build y función serverless
```

## Instalación y desarrollo

Requisitos: Git, Node.js 24 (versión usada para ejecutar las pruebas), npm y un navegador moderno.

```bash
git clone https://github.com/tristanlgb/mercado-simple.git
cd mercado-simple
npm ci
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
| POST | /api/manage | delete + token | 200, deleted: true |

Para publicar se envía el objeto `Store` completo en JSON. La respuesta 201 significa que se solicitó el despliegue, no que la URL ya funcione. El estado se consulta hasta verificar que el alias elegido esté asignado al deployment. `DOMAIN_PENDING` o `DOMAIN_UNAVAILABLE` indican que el alias aún no está confirmado. No hay operación update.

Ejemplo seguro de health check:

```bash
curl https://mercado-simple-lenzberg.vercel.app/api/manage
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

```bash
npm test
npm run build
```

**Verificación local: 16 pruebas aprobadas, 0 fallidas (incluido el grupo padre de integración), y build correcto.**

- Pruebas unitarias: normalización del slug, validación del catálogo, escape de HTML y carrito, integridad de recibos e imágenes.
- API con Vercel simulado: health, métodos, validación, publicación, duplicados, alias exacto, estado pendiente, eliminación, cuota y limpieza ante fallos.
- CI en GitHub Actions: Node 24, `npm ci`, `npm test` y `npm run build` al subir cambios, abrir PR o iniciar manualmente. No requiere credenciales de hosting ni crea tiendas.

El conjunto simulado no consume recursos de Vercel. No sustituye a una prueba de integración real con la API ni a pruebas de navegador. Consultar [docs/testing.yaml](docs/testing.yaml) para reproducir el flujo manual.

## Seguridad, costos y limitaciones

- El engranaje es solo un acceso discreto: la publicación es pública y sin login por diseño. No es una barrera de seguridad.
- Hay una cuota basada en proyectos recientes del equipo en una ventana de 24 h (incluye creaciones manuales), pausa de 60 segundos por conexión y límite de operaciones simultáneas en la instancia. No son distribuidos ni atómicos, y eliminar un proyecto puede liberar cuota. No constituyen protección completa contra abuso.
- Antes de escalar a muchos clientes, considerar protección antibots, limitación distribuida, registro persistente de publicaciones, auditoría, recuperación segura y alertas de consumo. Revisar plan, términos comerciales y límites de Vercel.
- El alias solicitado no se garantiza disponible. No se sobrescribe deliberadamente otro proyecto ni se reasignan dominios ajenos. Revisar la protección de producción si una tienda debe ser pública.
- Las publicaciones no son editables desde la app; el propietario de la cuenta Vercel sí puede administrarlas externamente.
- El recibo es una credencial de gestión: no compartirlo con compradores. No hay recuperación central si se pierde. Rotar el secreto sin una migración invalida recibos previos.
- La lista del navegador y las pruebas locales están en localStorage, no en una base de datos común. El stock es informativo y estático, y el checkout de WhatsApp no procesa pagos.
- No subir datos sensibles o claves en los textos, imágenes o repositorio público. Las tiendas son visibles para cualquiera con el enlace.

## Autor

**Tristan Lenzberg** — [GitHub](https://github.com/tristanlgb).

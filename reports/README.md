# Evidencias de testing — Mercado Simple

Fecha: 17/12/2026. Node.js 24.24.0. Los JSON conservan los resultados de la corrida local que acompaña este commit.

| Suite | Evidencia | Resultado |
| --- | --- | --- |
| Mocha + Chai | [mocha.json](mocha.json) | 15/15 |
| Jasmine | [jasmine.json](jasmine.json) | 9/9 |
| Supertest | [supertest.json](supertest.json) | 16/16 |
| Artillery | [artillery.json](artillery.json) | 115 usuarios completados y 230 solicitudes correctas |
| Artillery (resumen) | [artillery-summary.json](artillery-summary.json) | Criterios de aceptación aprobados |
| Artillery (intento inicial) | [artillery-initial-attempt.json](artillery-initial-attempt.json) | Fallo de conexión, repetido con configuración local corregida |

## Interpretación

El ensayo de carga ejecuta el handler real en un servidor Node de prueba en 127.0.0.1:4175. Se bloquean las llamadas externas del servidor; no se usa el token del usuario y no se contacta a Vercel. Cada usuario virtual hace dos solicitudes HTTP: GET con código 200 y POST con datos inválidos y código 400 esperado. P95 de 1 ms significa que al menos el 95 % de tiempos medidos se encuentra aproximadamente en ese valor o por debajo, según el cálculo de Artillery. El valor medido no representa latencia ni capacidad de producción.

La primera ejecución histórica reportó 115 ECONNRESET; al excluir los proxies del proceso de prueba local, la segunda ejecución se completó. El primer intento se conserva para no ocultar la incidencia.

La configuración, metodología y escenarios están en [docs/testing.yaml](../docs/testing.yaml). Los comandos se encuentran en el [README principal](../README.md). Cada ejecución de GitHub Actions vuelve a producir evidencias (los artefactos de CI pueden tener tiempos diferentes).

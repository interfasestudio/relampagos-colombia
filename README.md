# Relámpagos de Colombia

Visor 3D de la última hora de relámpagos sobre Colombia y sus fronteras.
Luis Alejandro Fraile Arce · Interfase Studio

## Cómo funciona

1. GitHub corre `scripts/actualizar.py` cada 10 minutos (a veces más tarde, según su cola).
2. El script baja de NOAA los últimos 60 minutos del satélite GOES-19 y guarda `ultima-hora.json` en la rama `datos`, siempre en un solo commit.
3. Cloudflare publica la carpeta `web/`. El visor lee ese archivo y revisa cada 5 minutos si hay uno nuevo.

Si no hay datos en vivo, muestra una hora grabada (`web/datos.json`) y lo dice en pantalla.

## Ponerlo en marcha

1. Crea en GitHub un repositorio **público** llamado `relampagos-colombia` en la cuenta `interfasestudio` y sube esta carpeta.
2. En la pestaña **Actions**, abre "Actualizar relámpagos" y pulsa **Run workflow**. Al terminar debe existir la rama `datos`.
3. En Cloudflare, crea un Worker conectado a ese repositorio (rama `main`). La configuración ya está en `wrangler.jsonc`. Desactiva las compilaciones de otras ramas para que la rama `datos` no dispare despliegues.

Si cambias el nombre del repositorio o de la cuenta, actualiza la etiqueta `datos-vivos` al inicio de `web/index.html`.

## Datos y límites

- Relámpagos: NOAA, GOES-19 GLM L2 LCFA (dominio público). Cuadros de unos 8 km. No distingue si un rayo tocó tierra.
- Relieve: archivo de altitud incluido en `pvlib`. Fronteras: Natural Earth. Municipios: `country-state-city`.
- No sirve como alerta de tormentas ni reemplaza una evaluación de riesgo por rayos.
- GitHub puede pausar las tareas programadas de un repositorio sin actividad durante 60 días. Si pasa, se reactivan en Actions.

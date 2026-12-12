# Evolución (PWA)

App personal de peso, comida, planes, entrenamiento, yoga facial, mewing y recuperación, al estilo del plan de tres meses. Funciona sin internet y guarda todo en el teléfono.

## Estructura

```
index.html              ← página única
manifest.webmanifest    ← nombre, íconos, modo app
sw.js                   ← service worker (modo sin internet). Sube VERSION en cada cambio
.nojekyll               ← evita que GitHub Pages procese los archivos
css/styles.css
js/data.js              ← datos extraídos de tus Excel (alimentos, planes, rutina, yoga)
js/store.js             ← guardado local, respaldo JSON, exportar a Excel (.xlsx)
js/app.js               ← navegación, ajustes, utilidades
js/peso.js              ← sección Peso
js/comida.js            ← sección Comida
js/planes.js · js/entreno.js · js/yoga.js
js/mewing.js            ← sección Mewing (chequeos del día, práctica guiada, tus videos)
js/cuerpo.js            ← dentro de Entreno: Simetría (variantes de pectoral, piernas) y Recuperación (tapete, arena, sandalias)
icons/                  ← íconos de la app
```

## Publicar en GitHub Pages

1. Crea una cuenta en github.com (si no tienes).
2. Botón **+** → **New repository**. Nombre: `mi-plan`. Público. Crear.
3. En el repositorio: **Add file → Upload files**. Arrastra el *contenido* de esta carpeta (no la carpeta). **Commit changes**.
4. **Settings → Pages**. En *Source*: **Deploy from a branch**, rama `main`, carpeta `/ (root)`. **Save**.
5. En 1–2 minutos estará en `https://TU-USUARIO.github.io/mi-plan/`.

## Instalar en el teléfono

- **iPhone**: abre el enlace en **Safari** → botón Compartir → **Agregar a pantalla de inicio**.
- **Android**: abre en **Chrome** → menú ⋮ → **Instalar app** (o *Agregar a pantalla principal*).

Abre la app una vez con internet; después funciona sin conexión.

## Actualizar

Sube los archivos nuevos y cambia `VERSION` en `sw.js` (y `APP_VERSION` en `index.html`). La app mostrará “Hay una versión nueva → Actualizar”.

## Tus datos

Viven solo en ese teléfono y navegador. Haz **Ajustes → Descargar respaldo completo** de vez en cuando (la app te lo recuerda cada 14 días). Para pasar a otro teléfono: **Importar respaldo**.

# Mediterráneo en casa (PWA)

Dieta mediterránea paso a paso: qué comer cada día, tres recetas sin fuego ni cuchillo y consejos según tu edad y tu región. Funciona sin internet y guarda tu nombre, tu perfil y lo que comiste hoy solo en el teléfono.

Vive en la carpeta `mediterraneo/` del repositorio `mi-plan`, junto a Evolución, y se publica en `https://alexsanderfers-ux.github.io/mi-plan/mediterraneo/`.

## Archivos

```
index.html             ← la app completa (un solo archivo)
manifest.webmanifest   ← nombre, íconos, modo app
sw.js                  ← modo sin internet. Sube VERSION en cada cambio
icons/                 ← ícono de rama de olivo con la paleta de hojas de otoño
```

Colores: paleta de hojas de otoño (#33150F, #EEB031, #104756, #9E550D, #64766C), con modo claro y oscuro.

## Instalar en el teléfono

- **Android**: abre el enlace en **Chrome** → menú ⋮ → **Instalar app** (o *Agregar a pantalla principal*).
- **iPhone**: abre el enlace en **Safari** → Compartir → **Agregar a pantalla de inicio**.

Ábrela una vez con internet; después funciona sin conexión.

## Notas

- Los datos se guardan con el prefijo `mediterraneo.` y no se mezclan con los de Evolución (`miplan.`).
- El service worker solo borra cachés que empiezan con `mediterraneo-`, para no tocar Evolución.

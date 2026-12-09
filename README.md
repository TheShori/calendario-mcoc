# Calendario MCOC · TheShori

Agenda de TheShori MCOC en castellano: eventos, fichas, imágenes, enlaces, destacados, filtros, calendario mensual y exportación `.ics`. Identidad visual verde esmeralda y dorado, adaptada a móvil y escritorio.

## Sincronización

GitHub Actions consulta el feed público configurado en `scripts/sync.py` cada hora (minuto 17), además de cada cambio en `main` y ejecución manual. Importa todos los grupos, también los futuros y los que aún no tienen fecha. Conserva todos los campos originales. Los horarios originales son UTC y la web los convierte a la zona seleccionada, incluyendo cambios de hora estacionales.

`data/translations.json` contiene las traducciones revisadas y actúa como caché persistente. Los textos nuevos se traducen con el servicio público MyMemory (solo se envía texto público de eventos, sin claves ni datos de visitantes). Tiene cuotas y no garantiza disponibilidad ni terminología oficial. Si falla, se publica el evento original con aviso de traducción pendiente y se reintenta en la siguiente ejecución. Se puede corregir cualquier traducción editando ese archivo.

Las imágenes e ilustraciones de personajes se cargan desde el proveedor de datos configurado. Así recogen los cambios automáticamente. El texto incrustado en imágenes y las páginas externas conservan su idioma original. Si falta una imagen se muestra un icono alternativo.

Si la fuente devuelve un error, datos vacíos o un formato incompatible, la ejecución falla y se conserva la última publicación válida. La web muestra la última comprobación y avisa si supera las tres horas. Las comprobaciones del navegador cada cinco minutos consultan la última copia publicada; no disparan el sincronizador.

Los horarios de GitHub Actions son aproximados y pueden retrasarse. GitHub puede desactivar los cron de repositorios públicos tras 60 días sin actividad; se pueden reactivar en Actions. Un cambio incompatible en la API de origen requiere adaptar `scripts/sync.py`.

## Desarrollo

Sin dependencias de compilación. Python 3.12 y navegador moderno:

```sh
python -m unittest discover -s tests
python scripts/sync.py
python -m http.server 8000
```

GitHub Pages debe usar **GitHub Actions** como fuente. El workflow valida, sincroniza, guarda la copia y publica la web. `workflow_dispatch` permite actualizar manualmente desde Actions.

## Marca y recursos

Interfaz y versión en castellano de TheShori MCOC. Proyecto de fans no afiliado a Kabam o Marvel. Las marcas, personajes y recursos pertenecen a sus titulares. Las direcciones técnicas del proveedor se mantienen en el código para que siga funcionando la sincronización. No se incluyen menciones promocionales al proveedor en la interfaz.

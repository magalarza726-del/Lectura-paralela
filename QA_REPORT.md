# QA — Lectura paralela v0.5

## Verificaciones estructurales

- Los capítulos originales 0–5 permanecen en `story-data.js` sin alteraciones de contenido.
- El modo desarrollador almacena capítulos separados mediante IndexedDB.
- Los identificadores de los capítulos originales no pueden sobrescribirse.
- Cada capítulo personalizado mantiene una cantidad canónica de secciones.
- Un idioma no puede guardarse si su número de secciones difiere de la estructura canónica.
- La transliteración, cuando se proporciona, debe tener el mismo número de secciones que el texto principal.
- Los capítulos personalizados se integran en el selector sin modificar la fuente estática.
- Las bocinas y micrófonos se generan con la misma plantilla usada por los capítulos originales.

## Métodos comprobados

- Párrafos completos con límite flexible.
- Separación por líneas vacías.
- Separación por cada salto de línea.
- Agrupación por oraciones.
- Separador manual configurable.

## Persistencia

- Guardado, lectura y eliminación con IndexedDB.
- Exportación JSON de capítulos personalizados.
- Importación con validación de identificadores, idiomas y conteos.
- Los capítulos importados no pueden sustituir capítulos originales.

## Limitaciones conocidas

- La aplicación valida el número y orden de secciones, pero no puede comprobar automáticamente que una traducción exprese exactamente la misma idea.
- El usuario debe revisar la vista previa y usar el separador manual cuando la segmentación automática no coincida entre idiomas.
- Las grabaciones de voz siguen conservándose solo durante la sesión actual.
- El rōmaji japonés automático requiere los recursos externos de Kuroshiro y Kuromoji durante la primera carga.


## Selector de vista

- El estado `viewMode` se conserva en `localStorage` junto con capítulo, página, idiomas y tema.
- Escritorio conserva el lector en dos columnas amplias.
- Móvil horizontal usa un marco compacto y mantiene los idiomas lado a lado.
- Móvil vertical apila los dos idiomas y compacta controles y navegación.
- El selector actualiza `aria-pressed`, el texto del botón y el atributo `data-view` del documento.
- En pantallas menores al formato elegido, el ancho se limita al viewport para evitar desbordamiento horizontal.

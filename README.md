# Lectura paralela v0.5

Aplicación web estática para estudiar una misma historia en dos idiomas a la vez, con audio por sección, grabación y evaluación básica de pronunciación.

## Novedad v0.5: selector de vista

La barra superior incluye un botón de vista con tres formatos:

- **Escritorio**: dos páginas amplias enfrentadas.
- **Móvil horizontal**: interfaz compacta que mantiene ambos idiomas lado a lado.
- **Móvil vertical**: los idiomas se apilan para facilitar la lectura en pantalla estrecha.

La selección se guarda en `localStorage` y se mantiene al volver a abrir la app. En una computadora, los modos móviles también funcionan como previsualización del diseño.

## Modo desarrollador

El botón **DEV** abre un editor que permite crear capítulos nuevos y añadirlos idioma por idioma sin modificar los capítulos originales.

### Flujo recomendado

1. Crea un capítulo y escribe su título.
2. Selecciona el primer idioma y pega el capítulo completo.
3. Elige un método de seccionamiento y revisa la vista previa.
4. Guarda el primer idioma. Esa primera versión establece la cantidad canónica de secciones.
5. Agrega los demás idiomas. Para guardarlos, deben producir exactamente la misma cantidad de secciones.
6. Cuando el capítulo aparezca en el lector, cada sección recibe automáticamente su bocina, micrófono, reproducción de la grabación y notas.

## Métodos de seccionamiento

- **Párrafos completos + límite flexible**: opción recomendada. Agrupa párrafos completos hasta un máximo orientativo, por defecto 500 caracteres. Si un solo párrafo supera el límite, se conserva entero.
- **Cada párrafo separado por línea vacía**: cada párrafo se convierte en una sección.
- **Cada salto de línea**: útil para contenido preparado línea por línea.
- **Agrupar oraciones hasta el límite**: reúne oraciones sin superar aproximadamente el máximo configurado.
- **Separador manual**: usa una línea con `---` para marcar exactamente dónde empieza cada sección. Es el método más seguro para alinear traducciones.

## Protección contra mezclas

La app no fusiona, traduce, reordena ni empareja semánticamente contenido. El primer idioma define la estructura canónica y cada idioma posterior debe tener el mismo número de secciones. Si la cantidad no coincide, la app bloquea el guardado y muestra la diferencia.

Esto evita que una escena del lado izquierdo termine enfrentada a una escena diferente del lado derecho.

## Persistencia y copias de seguridad

Los capítulos personalizados se guardan mediante **IndexedDB** en el navegador. El modo desarrollador permite:

- Editar un capítulo personalizado.
- Añadir idiomas gradualmente.
- Eliminar capítulos personalizados.
- Exportar todos los capítulos personalizados a JSON.
- Importar un respaldo JSON en otro navegador o dispositivo.

Los capítulos originales 0–5 son de solo lectura y no pueden sobrescribirse desde el modo desarrollador.

## Contenido incluido

- Capítulo 0: Presentación — 9 bloques
- Capítulo 1: Tiempo, números y fechas — 10 bloques
- Capítulo 2: Familia y transporte — 11 bloques
- Capítulo 3: Nuevas rutinas — 14 bloques
- Capítulo 4: Una tarde de cine — 16 bloques
- Capítulo 5: El anillo perfecto — 15 bloques

Idiomas disponibles:

- Español
- Inglés
- Francés
- Alemán
- Italiano
- Portugués brasileño
- Hindi con transliteración
- Ruso con transliteración
- Japonés con rōmaji generado en el navegador
- Mandarín simplificado con pinyin

## Funciones de lectura

- Dos selectores de idioma independientes.
- Lectura enfrentada tipo libro digital.
- Navegación por capítulo y grupos de párrafos.
- Bocina automática para cada sección.
- Micrófono automático para cada sección.
- Reproducción de la grabación durante la sesión.
- Notas de precisión, fluidez y coincidencia sobre 100.
- Tema claro y nocturno.
- Selector persistente de vista: escritorio, móvil horizontal y móvil vertical.
- PWA básica y compatibilidad con GitHub Pages.

## Publicar en GitHub Pages

1. Descomprime el ZIP.
2. Sube el contenido de la carpeta `lectura_paralela_web_v0.5` a la raíz del repositorio.
3. En GitHub, abre **Settings → Pages**.
4. Selecciona **Deploy from a branch**.
5. Elige la rama principal y la carpeta raíz `/`.
6. Espera a que GitHub muestre el enlace publicado.

El micrófono necesita HTTPS o `localhost`. GitHub Pages ya utiliza HTTPS.

## Archivos principales

- `index.html`: interfaz de lectura y editor.
- `styles.css`: diseño adaptable.
- `app.js`: lectura, selectores, audio, grabación y evaluación.
- `developer.js`: almacenamiento, seccionamiento, validación, importación y exportación.
- `data/story-data.js`: historia original alineada.
- `sw.js`: caché PWA.

## Limitación importante

Los capítulos personalizados viven en el navegador donde fueron creados. Exporta periódicamente el archivo JSON para evitar perderlos al borrar los datos del sitio o cambiar de dispositivo.

# Lectura paralela v0.3

Aplicación web estática para estudiar una misma historia A1–A2 en dos idiomas a la vez.

## Qué cambió en esta versión

La información ya no se sincroniza por porcentaje ni mezcla ediciones completas con versiones resumidas. Los capítulos 0 al 5 usan una sola estructura de **75 bloques narrativos equivalentes**. El mismo identificador —por ejemplo, `c3-p07`— representa la misma escena y el mismo conjunto de intervenciones en todos los idiomas.

Los documentos resumidos de alemán, italiano, hindi y ruso no se cargan en la aplicación. Esos cuatro idiomas fueron ampliados y reescritos de forma natural, manteniendo nivel A1–A2 y siguiendo la estructura completa de la historia.

## Contenido

- Capítulo 0: Presentación — 9 bloques
- Capítulo 1: Tiempo, números y fechas — 10 bloques
- Capítulo 2: Familia y transporte — 11 bloques
- Capítulo 3: Nuevas rutinas — 14 bloques
- Capítulo 4: Una tarde de cine — 16 bloques
- Capítulo 5: El anillo perfecto — 15 bloques

Total: **75 bloques por idioma**.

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

## Funciones

- Dos selectores de idioma independientes.
- Lectura enfrentada, tipo libro digital.
- Navegación por capítulo y por grupos de párrafos.
- Bocina al final de cada bloque para escuchar el texto.
- Micrófono para grabar la lectura.
- Reproducción de la grabación durante la sesión.
- Notas de precisión, fluidez y coincidencia sobre 100.
- Tema claro y nocturno.
- Guardado local de preferencias y resultados.
- PWA básica y compatibilidad con GitHub Pages.

## Publicar en GitHub Pages

1. Descomprime el ZIP.
2. Sube el contenido de la carpeta `lectura_paralela_web_v0.3` a la raíz del repositorio.
3. En GitHub, abre **Settings → Pages**.
4. Selecciona **Deploy from a branch**.
5. Elige la rama principal y la carpeta raíz `/`.
6. Espera a que GitHub muestre el enlace publicado.

El micrófono necesita HTTPS o `localhost`. GitHub Pages ya utiliza HTTPS.

## Archivos principales

- `index.html`: interfaz.
- `styles.css`: diseño adaptable.
- `app.js`: selectores, navegación, audio, grabación y evaluación básica.
- `data/story-data.js`: historia alineada en los diez idiomas.
- `data/build-report.json`: conteos estructurales.
- `data/source-map.json`: procedencia y método de preparación.
- `QA_REPORT.md`: pruebas y limitaciones conocidas.

## Evaluación de pronunciación

Las notas usan el reconocimiento de voz del navegador. Son una ayuda práctica, no una evaluación fonética profesional. La disponibilidad y calidad del reconocimiento varían según navegador, sistema operativo e idioma.

## Rōmaji japonés

El rōmaji se genera con Kuroshiro y Kuromoji. En la primera carga necesita conexión para descargar el diccionario. Si ese recurso no está disponible, el japonés y su audio continúan funcionando, pero el rōmaji muestra un aviso.

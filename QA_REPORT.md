# Informe de control — Lectura paralela v0.3

## Resultado estructural

| Capítulo | Bloques por idioma |
|---|---:|
| 0. Presentación | 9 |
| 1. Tiempo, números y fechas | 10 |
| 2. Familia y transporte | 11 |
| 3. Nuevas rutinas | 14 |
| 4. Una tarde de cine | 16 |
| 5. El anillo perfecto | 15 |
| **Total** | **75** |

Los diez idiomas tienen exactamente los mismos 75 identificadores, en el mismo orden y repartidos de la misma manera entre los seis capítulos.

## Reglas aplicadas

1. No se sincronizan documentos por porcentaje de avance.
2. No se ofrecen ediciones “completa” y “resumida” como si fueran equivalentes.
3. Cada bloque conserva todas las intervenciones y acciones de su escena.
4. Español y japonés tenían algunas divisiones adicionales de párrafo; se unieron divisiones contiguas sin eliminar texto.
5. Alemán, italiano, hindi y ruso fueron reescritos a partir de la estructura completa, utilizando los documentos resumidos únicamente como referencia de tono y vocabulario.
6. Las transliteraciones pertenecen al mismo bloque que el texto principal.

## Comprobaciones automáticas realizadas

- 10 idiomas cargados.
- 6 capítulos cargados.
- 75 identificadores únicos por idioma.
- 0 bloques vacíos.
- 0 identificadores faltantes o fuera de orden.
- La cantidad de líneas internas coincide entre inglés, alemán, italiano, hindi y ruso en cada bloque.
- Pinyin, transliteración hindi y transliteración rusa presentes en los 75 bloques correspondientes.
- Sintaxis de `app.js` validada con Node.js.
- Caché del service worker actualizado a `lectura-paralela-v3.0.0`.

## Procedencia del contenido

Ediciones completas usadas directamente:

- Español
- Inglés
- Francés
- Portugués brasileño
- Japonés
- Mandarín simplificado

Ediciones reconstruidas y ampliadas para igualar la historia completa:

- Alemán
- Italiano
- Hindi
- Ruso

## Limitaciones conocidas

- La retroalimentación de pronunciación depende de Web Speech Recognition y no funciona igual en todos los navegadores.
- Las grabaciones se conservan solo durante la sesión; las notas sí quedan en almacenamiento local.
- El rōmaji japonés necesita descargar un diccionario en la primera carga.
- La aplicación no usa todavía un servicio fonético especializado por palabra o fonema.

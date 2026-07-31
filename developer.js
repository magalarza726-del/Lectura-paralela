(() => {
  'use strict';

  const DB_NAME = 'lectura-paralela-developer';
  const DB_VERSION = 1;
  const STORE_NAME = 'chapters';
  const EXPORT_VERSION = 1;

  let uiContext = null;
  let activeRecord = null;
  let lastPreview = null;

  window.DeveloperMode = {
    loadAndMerge,
    initUI,
    _test: { segmentText }
  };

  async function loadAndMerge(data) {
    removeMergedCustomChapters(data);
    const chapters = await getAllChapters();
    chapters.sort((a, b) => Number(a.id) - Number(b.id));

    for (const chapter of chapters) {
      if (!isValidStoredChapter(chapter, data)) continue;
      const id = Number(chapter.id);
      data.app.chapters.push({ id, title: chapter.title, custom: true });
      data.app.chapterOrder.push(id);
      data.chapters[String(id)] = {
        title: chapter.title,
        custom: true,
        content: {}
      };

      for (const [languageCode, languageData] of Object.entries(chapter.languages || {})) {
        if (!data.languages[languageCode]) continue;
        data.chapters[String(id)].content[languageCode] = (languageData.blocks || []).map((block, index) => ({
          id: `c${id}-p${String(index + 1).padStart(2, '0')}`,
          text: String(block.text || '').trim(),
          transliteration: String(block.transliteration || '').trim()
        })).filter(block => block.text);
      }
    }

    data.app.chapters.sort((a, b) => Number(a.id) - Number(b.id));
    data.app.chapterOrder = [...new Set(data.app.chapters.map(chapter => Number(chapter.id)))];
    return chapters;
  }

  function removeMergedCustomChapters(data) {
    const customIds = new Set(data.app.chapters.filter(chapter => chapter.custom).map(chapter => String(chapter.id)));
    data.app.chapters = data.app.chapters.filter(chapter => !chapter.custom);
    data.app.chapterOrder = data.app.chapterOrder.filter(id => !customIds.has(String(id)));
    for (const id of customIds) delete data.chapters[id];
  }

  function initUI(context) {
    uiContext = context;
    const { elements, data } = context;
    populateLanguageOptions(elements.devLanguage, data.languages);
    attachUIEvents();
    resetToNewChapter();
  }

  function attachUIEvents() {
    const { elements } = uiContext;
    elements.developerButton.addEventListener('click', openDeveloperDialog);
    elements.devNewChapter.addEventListener('click', resetToNewChapter);
    elements.devChapterSelect.addEventListener('change', loadSelectedChapter);
    elements.devLanguage.addEventListener('change', loadLanguageDraft);
    elements.devSegmentation.addEventListener('change', updateSegmentationVisibility);
    elements.devPreview.addEventListener('click', previewCurrentInput);
    elements.devSaveLanguage.addEventListener('click', saveCurrentLanguage);
    elements.devDeleteChapter.addEventListener('click', deleteCurrentChapter);
    elements.devExport.addEventListener('click', exportCustomChapters);
    elements.devImport.addEventListener('click', () => elements.devImportFile.click());
    elements.devImportFile.addEventListener('change', importCustomChapters);
    elements.devTitle.addEventListener('input', () => {
      lastPreview = null;
      renderDeveloperSummary();
    });
    elements.devChapterId.addEventListener('input', () => {
      lastPreview = null;
      renderDeveloperSummary();
    });
    elements.devText.addEventListener('input', invalidatePreview);
    elements.devTransliteration.addEventListener('input', invalidatePreview);
    elements.devMaxChars.addEventListener('input', invalidatePreview);
    elements.devDelimiter.addEventListener('input', invalidatePreview);
  }

  async function openDeveloperDialog() {
    await refreshDeveloperChapterOptions();
    uiContext.elements.developerDialog.showModal();
  }

  async function refreshDeveloperChapterOptions(preferredId = null) {
    const { elements } = uiContext;
    const chapters = await getAllChapters();
    chapters.sort((a, b) => Number(a.id) - Number(b.id));
    elements.devChapterSelect.innerHTML = [
      '<option value="new">＋ Nuevo capítulo</option>',
      ...chapters.map(chapter => `<option value="${Number(chapter.id)}">${Number(chapter.id)} · ${escapeHtml(chapter.title)}</option>`)
    ].join('');

    if (preferredId !== null && chapters.some(chapter => Number(chapter.id) === Number(preferredId))) {
      elements.devChapterSelect.value = String(preferredId);
    } else if (activeRecord && chapters.some(chapter => Number(chapter.id) === Number(activeRecord.id))) {
      elements.devChapterSelect.value = String(activeRecord.id);
    } else {
      elements.devChapterSelect.value = 'new';
    }
  }

  async function resetToNewChapter() {
    const { elements, data } = uiContext;
    const stored = await getAllChapters();
    const usedIds = [
      ...data.app.chapters.filter(chapter => !chapter.custom).map(chapter => Number(chapter.id)),
      ...stored.map(chapter => Number(chapter.id))
    ].filter(Number.isFinite);
    const nextId = usedIds.length ? Math.max(...usedIds) + 1 : 0;

    activeRecord = null;
    lastPreview = null;
    elements.devChapterSelect.value = 'new';
    elements.devChapterId.value = String(nextId);
    elements.devChapterId.disabled = false;
    elements.devTitle.value = '';
    elements.devLanguage.value = data.languages.es ? 'es' : Object.keys(data.languages)[0];
    elements.devSegmentation.value = 'flexible';
    elements.devMaxChars.value = '500';
    elements.devDelimiter.value = '---';
    elements.devText.value = '';
    elements.devTransliteration.value = '';
    elements.devDeleteChapter.disabled = true;
    updateSegmentationVisibility();
    updateTransliterationVisibility();
    renderDeveloperSummary();
    renderPreview([]);
  }

  async function loadSelectedChapter() {
    const value = uiContext.elements.devChapterSelect.value;
    if (value === 'new') {
      await resetToNewChapter();
      return;
    }
    const record = await getChapter(Number(value));
    if (!record) {
      await resetToNewChapter();
      return;
    }
    activeRecord = record;
    lastPreview = null;
    const { elements } = uiContext;
    elements.devChapterId.value = String(record.id);
    elements.devChapterId.disabled = true;
    elements.devTitle.value = record.title;
    elements.devDeleteChapter.disabled = false;

    const firstAvailable = Object.keys(record.languages || {})[0];
    elements.devLanguage.value = firstAvailable || (uiContext.data.languages.es ? 'es' : Object.keys(uiContext.data.languages)[0]);
    loadLanguageDraft();
  }

  function loadLanguageDraft() {
    const { elements } = uiContext;
    const languageCode = elements.devLanguage.value;
    const draft = activeRecord?.languages?.[languageCode];
    const segmentation = draft?.segmentation || activeRecord?.defaultSegmentation || {
      mode: 'flexible', maxChars: 500, delimiter: '---'
    };

    elements.devSegmentation.value = segmentation.mode || 'flexible';
    elements.devMaxChars.value = String(segmentation.maxChars || 500);
    elements.devDelimiter.value = segmentation.delimiter || '---';
    elements.devText.value = draft?.rawText || blocksToManualText(draft?.blocks || [], false);
    elements.devTransliteration.value = draft?.rawTransliteration || blocksToManualText(draft?.blocks || [], true);
    lastPreview = null;
    updateSegmentationVisibility();
    updateTransliterationVisibility();
    renderDeveloperSummary();
    renderPreview(draft?.blocks || []);
  }

  function blocksToManualText(blocks, transliteration) {
    return blocks
      .map(block => String(transliteration ? block.transliteration || '' : block.text || '').trim())
      .filter(Boolean)
      .join('\n\n---\n\n');
  }

  function updateSegmentationVisibility() {
    const { elements } = uiContext;
    const mode = elements.devSegmentation.value;
    elements.devMaxCharsWrap.hidden = !['flexible', 'sentences'].includes(mode);
    elements.devDelimiterWrap.hidden = mode !== 'manual';
    invalidatePreview();
  }

  function updateTransliterationVisibility() {
    const { elements, data } = uiContext;
    const meta = data.languages[elements.devLanguage.value];
    elements.devTransliterationWrap.hidden = !meta?.transliteration;
    elements.devTransliterationLabel.textContent = meta?.autoRomanize
      ? 'Rōmaji opcional (si se deja vacío, se genera al leer)'
      : 'Transliteración opcional';
  }

  function invalidatePreview() {
    lastPreview = null;
    renderDeveloperSummary();
  }

  function previewCurrentInput() {
    const result = buildPreviewResult();
    lastPreview = result;
    renderPreview(result.blocks || []);
    renderDeveloperSummary(result);
    return result;
  }

  function buildPreviewResult() {
    const { elements } = uiContext;
    const mode = elements.devSegmentation.value;
    const maxChars = clampNumber(elements.devMaxChars.value, 100, 5000, 500);
    const delimiter = elements.devDelimiter.value.trim() || '---';
    const rawText = elements.devText.value;
    const rawTransliteration = elements.devTransliteration.value;
    const blocks = segmentText(rawText, { mode, maxChars, delimiter });
    const transliterationBlocks = rawTransliteration.trim()
      ? segmentText(rawTransliteration, { mode, maxChars, delimiter })
      : [];

    const errors = [];
    const warnings = [];
    if (!blocks.length) errors.push('Pega el contenido del capítulo antes de crear las secciones.');
    if (transliterationBlocks.length && transliterationBlocks.length !== blocks.length) {
      errors.push(`La transliteración produjo ${transliterationBlocks.length} secciones y el texto ${blocks.length}. Deben coincidir.`);
    }

    const canonicalCount = activeRecord?.canonicalCount || 0;
    const languageCode = elements.devLanguage.value;
    const storedLanguages = Object.keys(activeRecord?.languages || {});
    const canRedefineCanonical = Boolean(
      activeRecord &&
      storedLanguages.length === 1 &&
      activeRecord.languages?.[languageCode]
    );
    if (canonicalCount && blocks.length !== canonicalCount && !canRedefineCanonical) {
      errors.push(`Este capítulo usa ${canonicalCount} secciones canónicas. El idioma actual produjo ${blocks.length}.`);
    } else if (canonicalCount && blocks.length !== canonicalCount && canRedefineCanonical) {
      warnings.push(`Al guardar, la estructura canónica cambiará de ${canonicalCount} a ${blocks.length} secciones porque todavía solo existe este idioma.`);
    }

    const enriched = blocks.map((text, index) => ({
      text,
      transliteration: transliterationBlocks[index] || '',
      chars: Array.from(text).length,
      overLimit: ['flexible', 'sentences'].includes(mode) && Array.from(text).length > maxChars
    }));

    if (enriched.some(block => block.overLimit) && mode === 'flexible') {
      warnings.push('Algunos párrafos superan el límite, pero se conservaron completos para no cortar una idea a la mitad.');
    }

    return {
      blocks: enriched,
      rawText,
      rawTransliteration,
      segmentation: { mode, maxChars, delimiter },
      canonicalCount,
      errors,
      warnings
    };
  }

  async function saveCurrentLanguage() {
    const { elements, data, onDataChanged, showToast } = uiContext;
    const title = elements.devTitle.value.trim();
    const id = Number(elements.devChapterId.value);
    const languageCode = elements.devLanguage.value;
    const result = previewCurrentInput();

    if (!Number.isInteger(id) || id < 0) {
      renderDeveloperMessage('El número del capítulo debe ser un entero igual o mayor que cero.', 'error');
      return;
    }
    if (!title) {
      renderDeveloperMessage('Escribe el título del capítulo.', 'error');
      return;
    }
    const fixedIds = new Set(data.app.chapters.filter(chapter => !chapter.custom).map(chapter => Number(chapter.id)));
    if (!activeRecord && fixedIds.has(id)) {
      renderDeveloperMessage(`El capítulo ${id} forma parte de la historia original y no puede sobrescribirse.`, 'error');
      return;
    }
    if (!activeRecord) {
      const existingCustom = await getChapter(id);
      if (existingCustom) {
        renderDeveloperMessage(`Ya existe un capítulo personalizado con el número ${id}. Selecciónalo en la lista para editarlo.`, 'error');
        return;
      }
    }
    if (result.errors.length) {
      renderDeveloperMessage(result.errors.join(' '), 'error');
      return;
    }

    let record = activeRecord ? structuredCloneSafe(activeRecord) : {
      schemaVersion: 1,
      id,
      title,
      canonicalCount: result.blocks.length,
      baseLanguage: languageCode,
      defaultSegmentation: result.segmentation,
      languages: {},
      createdAt: Date.now()
    };

    record.title = title;
    record.updatedAt = Date.now();
    record.languages ||= {};
    const storedLanguageCodes = Object.keys(record.languages);
    const canRedefineCanonical = storedLanguageCodes.length <= 1 && (!storedLanguageCodes.length || record.languages[languageCode]);
    if (!record.canonicalCount || canRedefineCanonical) record.canonicalCount = result.blocks.length;
    record.languages[languageCode] = {
      rawText: result.rawText,
      rawTransliteration: result.rawTransliteration,
      segmentation: result.segmentation,
      blocks: result.blocks.map((block, index) => ({
        id: `c${id}-p${String(index + 1).padStart(2, '0')}`,
        text: block.text,
        transliteration: block.transliteration || ''
      })),
      updatedAt: Date.now()
    };

    await putChapter(record);
    activeRecord = record;
    elements.devChapterId.disabled = true;
    elements.devDeleteChapter.disabled = false;
    await refreshDeveloperChapterOptions(record.id);
    await onDataChanged(record.id);
    renderDeveloperSummary(result);
    showToast(`${data.languages[languageCode].name} guardado en el capítulo ${record.id}.`);
  }

  async function deleteCurrentChapter() {
    if (!activeRecord) return;
    const accepted = window.confirm(`¿Eliminar el capítulo ${activeRecord.id} · ${activeRecord.title}? Esta acción no puede deshacerse.`);
    if (!accepted) return;
    const deletedId = activeRecord.id;
    await deleteChapter(deletedId);
    activeRecord = null;
    await uiContext.onDataChanged(null, deletedId);
    await refreshDeveloperChapterOptions();
    await resetToNewChapter();
    uiContext.showToast(`Capítulo ${deletedId} eliminado.`);
  }

  async function exportCustomChapters() {
    const chapters = await getAllChapters();
    const payload = {
      app: 'Lectura paralela',
      type: 'custom-chapters',
      exportVersion: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      chapters
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `lectura-paralela-capitulos-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    uiContext.showToast(`${chapters.length} capítulo(s) exportado(s).`);
  }

  async function importCustomChapters(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const chapters = Array.isArray(parsed) ? parsed : parsed.chapters;
      if (!Array.isArray(chapters)) throw new Error('El archivo no contiene una lista de capítulos.');

      const fixedIds = new Set(uiContext.data.app.chapters.filter(chapter => !chapter.custom).map(chapter => Number(chapter.id)));
      let imported = 0;
      for (const chapter of chapters) {
        const normalized = validateImportedChapter(chapter, uiContext.data, fixedIds);
        await putChapter(normalized);
        imported += 1;
      }
      await uiContext.onDataChanged();
      await refreshDeveloperChapterOptions();
      renderDeveloperMessage(`${imported} capítulo(s) importado(s) correctamente.`, 'success');
      uiContext.showToast('Importación terminada.');
    } catch (error) {
      renderDeveloperMessage(error.message || 'No se pudo importar el archivo.', 'error');
    }
  }

  function validateImportedChapter(chapter, data, fixedIds) {
    const id = Number(chapter?.id);
    const title = String(chapter?.title || '').trim();
    const canonicalCount = Number(chapter?.canonicalCount);
    if (!Number.isInteger(id) || id < 0) throw new Error('Un capítulo importado tiene un identificador inválido.');
    if (fixedIds.has(id)) throw new Error(`El capítulo ${id} pertenece al contenido original y no puede reemplazarse.`);
    if (!title) throw new Error(`El capítulo ${id} no tiene título.`);
    if (!Number.isInteger(canonicalCount) || canonicalCount < 1) throw new Error(`El capítulo ${id} no tiene una cantidad canónica válida.`);

    const languages = {};
    for (const [code, languageData] of Object.entries(chapter.languages || {})) {
      if (!data.languages[code]) continue;
      const blocks = Array.isArray(languageData.blocks) ? languageData.blocks : [];
      if (blocks.length !== canonicalCount) {
        throw new Error(`El capítulo ${id}, idioma ${code}, tiene ${blocks.length} secciones; se esperaban ${canonicalCount}.`);
      }
      languages[code] = {
        rawText: String(languageData.rawText || blocks.map(block => block.text).join('\n\n---\n\n')),
        rawTransliteration: String(languageData.rawTransliteration || blocks.map(block => block.transliteration || '').join('\n\n---\n\n')),
        segmentation: normalizeSegmentation(languageData.segmentation),
        blocks: blocks.map((block, index) => ({
          id: `c${id}-p${String(index + 1).padStart(2, '0')}`,
          text: String(block.text || '').trim(),
          transliteration: String(block.transliteration || '').trim()
        })),
        updatedAt: Number(languageData.updatedAt) || Date.now()
      };
    }
    if (!Object.keys(languages).length) throw new Error(`El capítulo ${id} no contiene idiomas válidos.`);

    return {
      schemaVersion: 1,
      id,
      title,
      canonicalCount,
      baseLanguage: data.languages[chapter.baseLanguage] ? chapter.baseLanguage : Object.keys(languages)[0],
      defaultSegmentation: normalizeSegmentation(chapter.defaultSegmentation),
      languages,
      createdAt: Number(chapter.createdAt) || Date.now(),
      updatedAt: Date.now()
    };
  }

  function normalizeSegmentation(value) {
    const allowed = new Set(['flexible', 'paragraphs', 'lines', 'sentences', 'manual']);
    return {
      mode: allowed.has(value?.mode) ? value.mode : 'flexible',
      maxChars: clampNumber(value?.maxChars, 100, 5000, 500),
      delimiter: String(value?.delimiter || '---')
    };
  }

  function renderDeveloperSummary(preview = lastPreview) {
    const { elements, data } = uiContext;
    const record = activeRecord;
    const languageCode = elements.devLanguage.value;
    const canonicalCount = record?.canonicalCount || preview?.blocks?.length || 0;
    const languages = record?.languages || {};

    elements.devCanonicalCount.textContent = canonicalCount ? String(canonicalCount) : '—';
    elements.devLanguageStatus.innerHTML = Object.entries(data.languages).map(([code, meta]) => {
      const count = languages[code]?.blocks?.length || 0;
      const status = count ? `${count}/${canonicalCount || count}` : 'Pendiente';
      const stateClass = count && (!canonicalCount || count === canonicalCount) ? 'complete' : '';
      return `<button type="button" class="language-status ${stateClass}${code === languageCode ? ' active' : ''}" data-language="${code}">
        <span>${escapeHtml(meta.name)}</span><small>${status}</small>
      </button>`;
    }).join('');

    elements.devLanguageStatus.querySelectorAll('[data-language]').forEach(button => {
      button.addEventListener('click', () => {
        elements.devLanguage.value = button.dataset.language;
        loadLanguageDraft();
      });
    });

    const completed = Object.values(languages).filter(item => item.blocks?.length === canonicalCount).length;
    elements.devCompletion.textContent = canonicalCount
      ? `${completed} de ${Object.keys(data.languages).length} idiomas listos`
      : 'El primer idioma guardado establecerá la estructura canónica.';

    if (preview?.errors?.length) renderDeveloperMessage(preview.errors.join(' '), 'error');
    else if (preview?.warnings?.length) renderDeveloperMessage(preview.warnings.join(' '), 'warning');
    else if (preview?.blocks?.length) renderDeveloperMessage(`${preview.blocks.length} secciones detectadas. La vista previa no modifica la historia hasta que guardes el idioma.`, 'success');
    else renderDeveloperMessage('La app nunca fusiona ni reordena secciones automáticamente. Para alinear traducciones con precisión, usa el separador manual --- cuando sea necesario.', 'neutral');
  }

  function renderDeveloperMessage(message, type = 'neutral') {
    const element = uiContext.elements.devMessage;
    element.textContent = message;
    element.dataset.type = type;
  }

  function renderPreview(blocks) {
    const { elements } = uiContext;
    elements.devPreviewList.innerHTML = '';
    if (!blocks.length) {
      elements.devPreviewList.innerHTML = '<p class="developer-empty">La vista previa aparecerá aquí.</p>';
      return;
    }
    blocks.forEach((block, index) => {
      const item = document.createElement('article');
      item.className = `preview-block${block.overLimit ? ' over-limit' : ''}`;
      item.innerHTML = `
        <div class="preview-number">${index + 1}</div>
        <div>
          <p>${escapeHtml(truncate(String(block.text || ''), 250))}</p>
          ${block.transliteration ? `<small>${escapeHtml(truncate(String(block.transliteration), 180))}</small>` : ''}
        </div>
        <span class="preview-count">${Array.from(String(block.text || '')).length} caracteres</span>`;
      elements.devPreviewList.appendChild(item);
    });
  }

  function segmentText(rawText, settings) {
    const text = normalizeRawText(rawText);
    if (!text) return [];
    switch (settings.mode) {
      case 'manual': return splitManual(text, settings.delimiter);
      case 'lines': return text.split('\n').map(cleanBlock).filter(Boolean);
      case 'paragraphs': return splitParagraphs(text);
      case 'sentences': return packSentences(text, settings.maxChars);
      case 'flexible':
      default: return packWholeParagraphs(text, settings.maxChars);
    }
  }

  function normalizeRawText(value) {
    return String(value || '')
      .replace(/\r\n?/g, '\n')
      .replace(/[\t\u00a0]+/g, ' ')
      .replace(/[ ]+\n/g, '\n')
      .trim();
  }

  function splitParagraphs(text) {
    return text.split(/\n\s*\n+/).map(cleanBlock).filter(Boolean);
  }

  function cleanBlock(value) {
    return String(value || '')
      .split('\n')
      .map(line => line.trim())
      .filter(Boolean)
      .join('\n')
      .trim();
  }

  function packWholeParagraphs(text, maxChars) {
    const paragraphs = splitParagraphs(text);
    const result = [];
    let current = '';
    for (const paragraph of paragraphs) {
      const candidate = current ? `${current}\n\n${paragraph}` : paragraph;
      if (current && Array.from(candidate).length > maxChars) {
        result.push(current);
        current = paragraph;
      } else {
        current = candidate;
      }
    }
    if (current) result.push(current);
    return result;
  }

  function packSentences(text, maxChars) {
    const paragraphs = splitParagraphs(text);
    const units = [];
    for (const paragraph of paragraphs) {
      const sentences = splitSentences(paragraph);
      if (sentences.length) units.push(...sentences);
      else units.push(paragraph);
    }
    const result = [];
    let current = '';
    for (const sentence of units) {
      const candidate = current ? `${current} ${sentence}` : sentence;
      if (current && Array.from(candidate).length > maxChars) {
        result.push(current.trim());
        current = sentence;
      } else {
        current = candidate;
      }
      if (Array.from(current).length > maxChars * 1.7) {
        const chunks = hardSplitAtWords(current, maxChars);
        result.push(...chunks.slice(0, -1));
        current = chunks.at(-1) || '';
      }
    }
    if (current.trim()) result.push(current.trim());
    return result;
  }

  function splitSentences(text) {
    if (window.Intl?.Segmenter) {
      try {
        const segmenter = new Intl.Segmenter(undefined, { granularity: 'sentence' });
        return [...segmenter.segment(text)].map(item => item.segment.trim()).filter(Boolean);
      } catch (_) {}
    }
    return text.match(/[^.!?。！？]+[.!?。！？]+|[^.!?。！？]+$/gu)?.map(value => value.trim()).filter(Boolean) || [];
  }

  function hardSplitAtWords(text, maxChars) {
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length <= 1) {
      const chars = Array.from(text);
      const chunks = [];
      for (let i = 0; i < chars.length; i += maxChars) chunks.push(chars.slice(i, i + maxChars).join(''));
      return chunks;
    }
    const chunks = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (current && Array.from(candidate).length > maxChars) {
        chunks.push(current);
        current = word;
      } else current = candidate;
    }
    if (current) chunks.push(current);
    return chunks;
  }

  function splitManual(text, delimiter) {
    const escaped = escapeRegExp(delimiter || '---');
    const expression = new RegExp(`^\\s*${escaped}\\s*$`, 'gm');
    return text.split(expression).map(cleanBlock).filter(Boolean);
  }

  function populateLanguageOptions(select, languages) {
    select.innerHTML = Object.entries(languages)
      .map(([code, meta]) => `<option value="${code}">${escapeHtml(meta.name)}</option>`)
      .join('');
    select.addEventListener('change', updateTransliterationVisibility);
  }

  function isValidStoredChapter(chapter, data) {
    if (!chapter || !Number.isInteger(Number(chapter.id)) || !chapter.title || !chapter.canonicalCount) return false;
    return Object.entries(chapter.languages || {}).some(([code, language]) =>
      data.languages[code] && Array.isArray(language.blocks) && language.blocks.length === chapter.canonicalCount
    );
  }

  function structuredCloneSafe(value) {
    if (typeof structuredClone === 'function') return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
  }

  function clampNumber(value, min, max, fallback) {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(min, Math.min(max, Math.round(number))) : fallback;
  }

  function truncate(value, length) {
    return value.length > length ? `${value.slice(0, length - 1)}…` : value;
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function openDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.addEventListener('upgradeneeded', () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      });
      request.addEventListener('success', () => resolve(request.result));
      request.addEventListener('error', () => reject(request.error));
    });
  }

  async function withStore(mode, operation) {
    const database = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode);
      const store = transaction.objectStore(STORE_NAME);
      let request;
      try { request = operation(store); }
      catch (error) { database.close(); reject(error); return; }
      request.addEventListener('success', () => resolve(request.result));
      request.addEventListener('error', () => reject(request.error));
      transaction.addEventListener('complete', () => database.close());
      transaction.addEventListener('abort', () => { database.close(); reject(transaction.error); });
    });
  }

  function getAllChapters() { return withStore('readonly', store => store.getAll()); }
  function getChapter(id) { return withStore('readonly', store => store.get(Number(id))); }
  function putChapter(chapter) { return withStore('readwrite', store => store.put(chapter)); }
  function deleteChapter(id) { return withStore('readwrite', store => store.delete(Number(id))); }
})();

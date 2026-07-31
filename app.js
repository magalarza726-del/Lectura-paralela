(() => {
  'use strict';

  const data = window.STORY_DATA;
  if (!data) throw new Error('No se pudo cargar la historia.');

  const STORAGE_KEY = 'lectura-paralela:v5';
  const LEGACY_STORAGE_KEY = 'lectura-paralela:v4';
  const RESULTS_KEY = 'lectura-paralela:results:v3';
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const PARAGRAPHS_PER_PAGE = data.app.paragraphsPerPage || 4;
  const VIEW_MODES = {
    desktop: { label: 'Escritorio', icon: '▣' },
    'mobile-landscape': { label: 'Móvil horizontal', icon: '▭' },
    'mobile-portrait': { label: 'Móvil vertical', icon: '▯' }
  };

  const elements = {
    chapter: document.getElementById('chapterSelect'),
    page: document.getElementById('pageSelect'),
    leftLanguage: document.getElementById('leftLanguageSelect'),
    rightLanguage: document.getElementById('rightLanguageSelect'),
    leftSubtitle: document.getElementById('leftLanguageSubtitle'),
    rightSubtitle: document.getElementById('rightLanguageSubtitle'),
    leftDot: document.getElementById('leftLanguageDot'),
    rightDot: document.getElementById('rightLanguageDot'),
    leftPage: document.getElementById('leftPage'),
    rightPage: document.getElementById('rightPage'),
    leftParagraphs: document.getElementById('leftParagraphs'),
    rightParagraphs: document.getElementById('rightParagraphs'),
    previous: document.getElementById('previousPage'),
    next: document.getElementById('nextPage'),
    previousTop: document.getElementById('previousPageTop'),
    nextTop: document.getElementById('nextPageTop'),
    dots: document.getElementById('pageDots'),
    toast: document.getElementById('toast'),
    template: document.getElementById('paragraphTemplate'),
    infoButton: document.getElementById('infoButton'),
    infoDialog: document.getElementById('infoDialog'),
    themeButton: document.getElementById('themeButton'),
    viewButton: document.getElementById('viewButton'),
    viewButtonIcon: document.getElementById('viewButtonIcon'),
    viewButtonLabel: document.getElementById('viewButtonLabel'),
    viewDialog: document.getElementById('viewDialog'),
    viewClose: document.querySelector('.view-close'),
    viewOptions: [...document.querySelectorAll('[data-view-mode]')],
    developerButton: document.getElementById('developerButton'),
    developerDialog: document.getElementById('developerDialog'),
    developerClose: document.querySelector('.developer-close'),
    devChapterSelect: document.getElementById('devChapterSelect'),
    devNewChapter: document.getElementById('devNewChapter'),
    devExport: document.getElementById('devExport'),
    devImport: document.getElementById('devImport'),
    devImportFile: document.getElementById('devImportFile'),
    devChapterId: document.getElementById('devChapterId'),
    devTitle: document.getElementById('devTitle'),
    devLanguage: document.getElementById('devLanguage'),
    devSegmentation: document.getElementById('devSegmentation'),
    devMaxCharsWrap: document.getElementById('devMaxCharsWrap'),
    devMaxChars: document.getElementById('devMaxChars'),
    devDelimiterWrap: document.getElementById('devDelimiterWrap'),
    devDelimiter: document.getElementById('devDelimiter'),
    devText: document.getElementById('devText'),
    devTransliterationWrap: document.getElementById('devTransliterationWrap'),
    devTransliterationLabel: document.getElementById('devTransliterationLabel'),
    devTransliteration: document.getElementById('devTransliteration'),
    devPreview: document.getElementById('devPreview'),
    devSaveLanguage: document.getElementById('devSaveLanguage'),
    devDeleteChapter: document.getElementById('devDeleteChapter'),
    devMessage: document.getElementById('devMessage'),
    devCanonicalCount: document.getElementById('devCanonicalCount'),
    devCompletion: document.getElementById('devCompletion'),
    devLanguageStatus: document.getElementById('devLanguageStatus'),
    devPreviewList: document.getElementById('devPreviewList')
  };

  const saved = safeParse(localStorage.getItem(STORAGE_KEY), safeParse(localStorage.getItem(LEGACY_STORAGE_KEY), {}));
  const languageCodes = Object.keys(data.languages);
  let chapterIds = data.app.chapterOrder.map(Number);
  const state = {
    chapterId: Number.isInteger(Number(saved.chapterId)) ? Number(saved.chapterId) : 0,
    pageIndex: Number.isInteger(saved.pageIndex) ? saved.pageIndex : 0,
    leftLanguage: languageCodes.includes(saved.leftLanguage) ? saved.leftLanguage : 'ja',
    rightLanguage: languageCodes.includes(saved.rightLanguage) ? saved.rightLanguage : 'de',
    theme: saved.theme === 'night' ? 'night' : 'light',
    viewMode: Object.hasOwn(VIEW_MODES, saved.viewMode) ? saved.viewMode : inferViewMode()
  };

  let activeRecording = null;
  let toastTimer = null;
  const audioUrls = new Map();
  const romanizationCache = new Map();
  let kuroshiroInstance = null;
  let kuroshiroPromise = null;

  init();

  async function init() {
    document.documentElement.dataset.theme = state.theme;
    applyViewMode();
    try {
      await window.DeveloperMode?.loadAndMerge(data);
    } catch (error) {
      console.warn('No se pudieron cargar los capítulos personalizados.', error);
    }
    refreshChapterIds();
    if (!chapterIds.includes(Number(state.chapterId))) state.chapterId = chapterIds[0] ?? 0;

    populateChapterSelector();
    populateLanguageSelectors();
    attachEvents();
    window.DeveloperMode?.initUI({
      data,
      elements,
      showToast,
      onDataChanged: reloadCustomChapters
    });
    clampPage();
    render();

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  function refreshChapterIds() {
    chapterIds = data.app.chapterOrder.map(Number).filter(Number.isFinite);
  }

  async function reloadCustomChapters(preferredId = null, deletedId = null) {
    await window.DeveloperMode.loadAndMerge(data);
    refreshChapterIds();
    populateChapterSelector();

    if (deletedId !== null && Number(state.chapterId) === Number(deletedId)) {
      state.chapterId = chapterIds[0] ?? 0;
      state.pageIndex = 0;
    } else if (preferredId !== null && chapterIds.includes(Number(preferredId))) {
      state.chapterId = Number(preferredId);
      state.pageIndex = 0;
    } else if (!chapterIds.includes(Number(state.chapterId))) {
      state.chapterId = chapterIds[0] ?? 0;
      state.pageIndex = 0;
    }
    persistState();
    render();
  }

  function populateChapterSelector() {
    elements.chapter.innerHTML = data.app.chapters
      .map(chapter => `<option value="${chapter.id}">${chapter.id} · ${escapeHtml(chapter.title)}${chapter.custom ? ' · Personalizado' : ''}</option>`)
      .join('');
    elements.chapter.value = String(state.chapterId);
  }

  function populateLanguageSelectors() {
    const options = Object.entries(data.languages)
      .map(([code, meta]) => `<option value="${code}">${escapeHtml(meta.name)}</option>`)
      .join('');
    elements.leftLanguage.innerHTML = options;
    elements.rightLanguage.innerHTML = options;
    elements.leftLanguage.value = state.leftLanguage;
    elements.rightLanguage.value = state.rightLanguage;
  }

  function populatePageSelector(pageCount) {
    const total = Math.max(
      chapterParagraphs(state.leftLanguage).length,
      chapterParagraphs(state.rightLanguage).length
    );
    elements.page.innerHTML = Array.from({ length: pageCount }, (_, index) => {
      if (!total) return `<option value="${index}">Sin contenido en los idiomas elegidos</option>`;
      const first = index * PARAGRAPHS_PER_PAGE + 1;
      const last = Math.min(total, first + PARAGRAPHS_PER_PAGE - 1);
      return `<option value="${index}">Párrafos ${first}–${last} de ${total}</option>`;
    }).join('');
    elements.page.value = String(state.pageIndex);
  }

  function attachEvents() {
    elements.chapter.addEventListener('change', () => changeChapter(Number(elements.chapter.value)));
    elements.leftLanguage.addEventListener('change', () => changeLanguage('left', elements.leftLanguage.value));
    elements.rightLanguage.addEventListener('change', () => changeLanguage('right', elements.rightLanguage.value));
    elements.page.addEventListener('change', () => goToPage(Number(elements.page.value)));
    elements.previous.addEventListener('click', () => goToPage(state.pageIndex - 1));
    elements.next.addEventListener('click', () => goToPage(state.pageIndex + 1));
    elements.previousTop.addEventListener('click', () => goToPage(state.pageIndex - 1));
    elements.nextTop.addEventListener('click', () => goToPage(state.pageIndex + 1));
    elements.infoButton.addEventListener('click', () => elements.infoDialog.showModal());
    elements.themeButton.addEventListener('click', toggleTheme);
    elements.viewButton.addEventListener('click', () => elements.viewDialog.showModal());
    elements.viewClose.addEventListener('click', () => elements.viewDialog.close());
    elements.viewOptions.forEach(option => {
      option.addEventListener('click', () => changeViewMode(option.dataset.viewMode));
    });
    elements.viewDialog.addEventListener('click', event => {
      if (event.target === elements.viewDialog) elements.viewDialog.close();
    });
    elements.developerClose.addEventListener('click', () => elements.developerDialog.close());
    document.addEventListener('keydown', handleKeyboardNavigation);
  }

  function handleKeyboardNavigation(event) {
    if (event.target.matches('select, button, input, textarea')) return;
    if (event.key === 'ArrowLeft') goToPage(state.pageIndex - 1);
    if (event.key === 'ArrowRight') goToPage(state.pageIndex + 1);
  }

  function toggleTheme() {
    state.theme = state.theme === 'night' ? 'light' : 'night';
    document.documentElement.dataset.theme = state.theme;
    persistState();
  }

  function inferViewMode() {
    if (window.innerWidth <= 620) return 'mobile-portrait';
    if (window.innerWidth <= 980) return 'mobile-landscape';
    return 'desktop';
  }

  function applyViewMode() {
    const mode = VIEW_MODES[state.viewMode] || VIEW_MODES.desktop;
    document.documentElement.dataset.view = state.viewMode;
    elements.viewButtonIcon.textContent = mode.icon;
    elements.viewButtonLabel.textContent = mode.label;
    elements.viewButton.setAttribute('aria-label', `Vista actual: ${mode.label}. Cambiar vista`);
    elements.viewButton.title = `Vista actual: ${mode.label}`;
    elements.viewOptions.forEach(option => {
      const active = option.dataset.viewMode === state.viewMode;
      option.classList.toggle('active', active);
      option.setAttribute('aria-pressed', String(active));
    });
  }

  function changeViewMode(viewMode) {
    if (!Object.hasOwn(VIEW_MODES, viewMode)) return;
    state.viewMode = viewMode;
    applyViewMode();
    persistState();
    elements.viewDialog.close();
    showToast(`Vista ${VIEW_MODES[viewMode].label.toLowerCase()} activada.`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function changeChapter(chapterId) {
    if (activeRecording) {
      showToast('Termina la grabación antes de cambiar de capítulo.');
      elements.chapter.value = String(state.chapterId);
      return;
    }
    state.chapterId = chapterIds.includes(chapterId) ? chapterId : 0;
    state.pageIndex = 0;
    persistState();
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function changeLanguage(side, nextLanguage) {
    if (activeRecording) {
      showToast('Termina la grabación antes de cambiar de idioma.');
      elements.leftLanguage.value = state.leftLanguage;
      elements.rightLanguage.value = state.rightLanguage;
      return;
    }
    const otherKey = side === 'left' ? 'rightLanguage' : 'leftLanguage';
    const thisKey = side === 'left' ? 'leftLanguage' : 'rightLanguage';
    if (nextLanguage === state[otherKey]) {
      const previous = state[thisKey];
      state[otherKey] = previous;
      showToast('Intercambié los idiomas para mantener dos lecturas distintas.');
    }
    state[thisKey] = nextLanguage;
    persistState();
    render();
  }

  function currentChapter() {
    return data.chapters[String(state.chapterId)] || { title: '', content: {} };
  }

  function chapterParagraphs(languageCode) {
    return currentChapter().content[languageCode] || [];
  }

  function pageCountForLanguage(languageCode) {
    return Math.max(1, Math.ceil(chapterParagraphs(languageCode).length / PARAGRAPHS_PER_PAGE));
  }

  function pairPageCount() {
    return Math.max(
      pageCountForLanguage(state.leftLanguage),
      pageCountForLanguage(state.rightLanguage)
    );
  }

  function mapPairPageToLanguage() {
    return state.pageIndex;
  }

  function clampPage() {
    state.pageIndex = Math.max(0, Math.min(state.pageIndex, pairPageCount() - 1));
  }

  function goToPage(index) {
    if (activeRecording) {
      showToast('Termina la grabación antes de cambiar de página.');
      return;
    }
    const maximum = pairPageCount() - 1;
    const nextIndex = Math.max(0, Math.min(index, maximum));
    if (nextIndex === state.pageIndex && (index < 0 || index > maximum)) {
      showToast(index < 0 ? 'Estás en la primera página.' : 'Has llegado a la última página del capítulo.');
      return;
    }
    state.pageIndex = nextIndex;
    persistState();
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function render() {
    clampPage();
    const pageCount = pairPageCount();
    populatePageSelector(pageCount);

    elements.chapter.value = String(state.chapterId);
    elements.page.value = String(state.pageIndex);
    elements.leftLanguage.value = state.leftLanguage;
    elements.rightLanguage.value = state.rightLanguage;

    renderLanguagePage('left', state.leftLanguage, pageCount);
    renderLanguagePage('right', state.rightLanguage, pageCount);
    renderDots(pageCount);

    const atStart = state.pageIndex === 0;
    const atEnd = state.pageIndex === pageCount - 1;
    elements.previous.disabled = atStart;
    elements.previousTop.disabled = atStart;
    elements.next.disabled = atEnd;
    elements.nextTop.disabled = atEnd;
  }

  function renderLanguagePage(side, languageCode, pairPages) {
    const meta = data.languages[languageCode];
    const content = chapterParagraphs(languageCode);
    const languagePageIndex = mapPairPageToLanguage(languageCode, pairPages);
    const start = languagePageIndex * PARAGRAPHS_PER_PAGE;
    const visibleParagraphs = content.slice(start, start + PARAGRAPHS_PER_PAGE);

    const container = side === 'left' ? elements.leftParagraphs : elements.rightParagraphs;
    const subtitle = side === 'left' ? elements.leftSubtitle : elements.rightSubtitle;
    const dot = side === 'left' ? elements.leftDot : elements.rightDot;

    const firstVisible = start + 1;
    const lastVisible = Math.min(content.length, start + visibleParagraphs.length);
    subtitle.textContent = content.length
      ? `${meta.nativeName} · Párrafos ${firstVisible}–${lastVisible} de ${content.length}`
      : `${meta.nativeName} · Este capítulo todavía no se ha agregado en este idioma`;
    dot.style.background = meta.color;
    container.innerHTML = '';

    if (!visibleParagraphs.length) {
      container.innerHTML = content.length
        ? '<p class="empty-page">No hay texto disponible en esta página.</p>'
        : '<div class="missing-language"><strong>Idioma pendiente</strong><p>Abre el modo desarrollador y agrega este capítulo en el idioma seleccionado. Las bocinas y los micrófonos aparecerán automáticamente en cada sección guardada.</p></div>';
      return;
    }

    visibleParagraphs.forEach((paragraph, localIndex) => {
      const fragment = elements.template.content.cloneNode(true);
      const block = fragment.querySelector('.paragraph-block');
      const text = fragment.querySelector('.paragraph-text');
      const transliteration = fragment.querySelector('.transliteration');
      const listenButton = fragment.querySelector('.listen-button');
      const recordButton = fragment.querySelector('.record-button');
      const playbackButton = fragment.querySelector('.playback-button');
      const status = fragment.querySelector('.recording-status');

      const absoluteIndex = start + localIndex;
      const resultKey = makeResultKey(languageCode, paragraph.id);
      block.dataset.resultKey = resultKey;
      block.dataset.language = languageCode;
      block.dataset.paragraphIndex = String(absoluteIndex);
      text.textContent = paragraph.text;
      text.lang = meta.locale;
      transliteration.textContent = paragraph.transliteration || (meta.autoRomanize ? 'Generando rōmaji…' : '');
      if (meta.autoRomanize) fillJapaneseRomanization(paragraph, transliteration);

      listenButton.addEventListener('click', () => speakText(paragraph.text, meta.locale));
      recordButton.addEventListener('click', () => toggleRecording({
        block,
        recordButton,
        playbackButton,
        status,
        paragraph,
        languageCode,
        locale: meta.locale
      }));
      playbackButton.addEventListener('click', () => playRecording(resultKey));

      restoreScore(block, resultKey);
      container.appendChild(fragment);
    });
  }

  async function fillJapaneseRomanization(paragraph, element) {
    const cacheKey = paragraph.id;
    if (romanizationCache.has(cacheKey)) {
      element.textContent = romanizationCache.get(cacheKey);
      return;
    }
    try {
      const kuroshiro = await getKuroshiro();
      const value = await kuroshiro.convert(paragraph.text, {
        to: 'romaji', mode: 'spaced', romajiSystem: 'hepburn'
      });
      romanizationCache.set(cacheKey, value);
      if (element.isConnected) element.textContent = value;
    } catch (_) {
      if (element.isConnected) element.textContent = 'Rōmaji no disponible sin conexión. El audio japonés sigue funcionando.';
    }
  }

  function getKuroshiro() {
    if (kuroshiroInstance) return Promise.resolve(kuroshiroInstance);
    if (kuroshiroPromise) return kuroshiroPromise;
    kuroshiroPromise = (async () => {
      if (!window.Kuroshiro || !window.KuromojiAnalyzer) throw new Error('Dependencia de rōmaji no disponible.');
      const engine = new window.Kuroshiro();
      await engine.init(new window.KuromojiAnalyzer({
        dictPath: 'https://cdn.jsdelivr.net/npm/kuromoji@0.1.2/dict/'
      }));
      kuroshiroInstance = engine;
      return engine;
    })();
    return kuroshiroPromise;
  }

  function renderDots(pageCount) {
    elements.dots.innerHTML = '';
    const indexes = compactPageIndexes(pageCount, state.pageIndex);
    indexes.forEach(index => {
      if (index === null) {
        const ellipsis = document.createElement('span');
        ellipsis.className = 'page-ellipsis';
        ellipsis.textContent = '…';
        elements.dots.appendChild(ellipsis);
        return;
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `page-dot${index === state.pageIndex ? ' active' : ''}`;
      button.ariaLabel = `Ir a la página ${index + 1} de ${pageCount}`;
      button.title = `Página ${index + 1}`;
      button.addEventListener('click', () => goToPage(index));
      elements.dots.appendChild(button);
    });
  }

  function compactPageIndexes(total, current) {
    if (total <= 9) return Array.from({ length: total }, (_, index) => index);
    const keep = new Set([0, total - 1, current - 2, current - 1, current, current + 1, current + 2]);
    const sorted = [...keep].filter(index => index >= 0 && index < total).sort((a, b) => a - b);
    const result = [];
    sorted.forEach((index, position) => {
      if (position && index - sorted[position - 1] > 1) result.push(null);
      result.push(index);
    });
    return result;
  }

  function speakText(text, locale) {
    if (!('speechSynthesis' in window)) {
      showToast('Este navegador no ofrece lectura por voz.');
      return;
    }
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale;
    utterance.rate = 0.88;
    utterance.pitch = 1;
    const voices = speechSynthesis.getVoices();
    const voice = voices.find(item => item.lang.toLowerCase() === locale.toLowerCase()) ||
      voices.find(item => item.lang.toLowerCase().startsWith(locale.slice(0, 2).toLowerCase()));
    if (voice) utterance.voice = voice;
    utterance.onerror = () => showToast('No se encontró una voz adecuada para este idioma.');
    speechSynthesis.speak(utterance);
  }

  async function toggleRecording(context) {
    if (activeRecording) {
      if (activeRecording.resultKey === context.block.dataset.resultKey) {
        stopActiveRecording();
      } else {
        showToast('Ya hay otro párrafo grabándose. Tócalo de nuevo para detenerlo.');
      }
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      context.status.textContent = 'La grabación no está disponible en este navegador.';
      context.status.className = 'recording-status error';
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      let transcript = '';
      let interimTranscript = '';
      const startedAt = performance.now();
      let recognition = null;

      recorder.addEventListener('dataavailable', event => {
        if (event.data.size > 0) chunks.push(event.data);
      });

      recorder.addEventListener('stop', () => {
        const durationMs = performance.now() - startedAt;
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        const resultKey = context.block.dataset.resultKey;
        const previousUrl = audioUrls.get(resultKey);
        if (previousUrl) URL.revokeObjectURL(previousUrl);
        audioUrls.set(resultKey, url);
        context.playbackButton.hidden = false;
        stream.getTracks().forEach(track => track.stop());

        if (transcript.trim()) {
          const scores = calculateScores(context.paragraph.text, transcript, durationMs, context.locale);
          saveResult(resultKey, { ...scores, transcript, durationMs, updatedAt: Date.now() });
          applyScore(context.block, scores);
          context.status.textContent = `Reconocido: “${truncate(transcript.trim(), 115)}”`;
          context.status.className = 'recording-status success';
        } else {
          context.status.textContent = Recognition
            ? 'Grabación lista, pero el navegador no reconoció texto suficiente. Puedes escucharla y repetir.'
            : 'Grabación lista. Este navegador no permite calcular notas automáticas.';
          context.status.className = 'recording-status error';
        }

        context.recordButton.classList.remove('is-recording');
        context.recordButton.setAttribute('aria-label', 'Grabar pronunciación');
        activeRecording = null;
      });

      if (Recognition) {
        recognition = new Recognition();
        recognition.lang = context.locale;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;
        recognition.addEventListener('result', event => {
          interimTranscript = '';
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const piece = event.results[i][0].transcript;
            if (event.results[i].isFinal) transcript += `${piece} `;
            else interimTranscript += piece;
          }
          const liveText = `${transcript}${interimTranscript}`.trim();
          context.status.textContent = liveText ? `Escuchando: ${truncate(liveText, 100)}` : 'Escuchando…';
        });
        recognition.addEventListener('error', event => {
          if (!['no-speech', 'aborted'].includes(event.error)) {
            context.status.textContent = `Reconocimiento de voz: ${event.error}. La grabación continuará.`;
          }
        });
        try { recognition.start(); } catch (_) {}
      }

      const resultKey = context.block.dataset.resultKey;
      activeRecording = { recorder, recognition, resultKey };
      context.recordButton.classList.add('is-recording');
      context.recordButton.setAttribute('aria-label', 'Detener grabación');
      context.status.textContent = 'Grabando… toca nuevamente el micrófono para detener.';
      context.status.className = 'recording-status';
      recorder.start();
    } catch (error) {
      context.status.textContent = error?.name === 'NotAllowedError'
        ? 'Necesitas permitir el uso del micrófono para practicar.'
        : 'No se pudo iniciar la grabación.';
      context.status.className = 'recording-status error';
    }
  }

  function stopActiveRecording() {
    if (!activeRecording) return;
    try { activeRecording.recognition?.stop(); } catch (_) {}
    const recorder = activeRecording.recorder;
    window.setTimeout(() => {
      if (recorder.state !== 'inactive') recorder.stop();
    }, 320);
  }

  function playRecording(resultKey) {
    const url = audioUrls.get(resultKey);
    if (!url) {
      showToast('La grabación solo se conserva durante esta sesión. Graba el párrafo nuevamente.');
      return;
    }
    new Audio(url).play().catch(() => showToast('No se pudo reproducir la grabación.'));
  }

  function calculateScores(expected, heard, durationMs, locale) {
    const expectedTokens = tokenize(expected, locale);
    const heardTokens = tokenize(heard, locale);
    const overlap = multisetOverlap(expectedTokens, heardTokens);
    const precision = clampScore(100 * overlap / Math.max(1, heardTokens.length));
    const recall = 100 * overlap / Math.max(1, expectedTokens.length);
    const precisionRatio = precision / 100;
    const recallRatio = recall / 100;
    const f1 = precisionRatio + recallRatio === 0 ? 0 :
      (2 * precisionRatio * recallRatio / (precisionRatio + recallRatio)) * 100;

    const expectedNormalized = normalizeForComparison(expected, locale);
    const heardNormalized = normalizeForComparison(heard, locale);
    const editSimilarity = 100 * (1 - levenshtein(expectedNormalized, heardNormalized) /
      Math.max(1, expectedNormalized.length, heardNormalized.length));
    const match = clampScore(editSimilarity * 0.55 + f1 * 0.45);

    const cjk = /^(zh|ja)/i.test(locale);
    const units = cjk ? Array.from(expectedNormalized.replace(/\s/g, '')).length : expectedTokens.length;
    const targetUnitsPerSecond = cjk ? 3.5 : 2.05;
    const expectedSeconds = Math.max(2.2, units / targetUnitsPerSecond);
    const actualSeconds = Math.max(0.5, durationMs / 1000);
    const ratio = actualSeconds / expectedSeconds;
    const paceScore = 100 - Math.min(70, Math.abs(Math.log(ratio)) * 65);
    const fluency = clampScore(paceScore * 0.68 + match * 0.32);

    return { precision, fluency, match };
  }

  function tokenize(text, locale) {
    const normalized = normalizeForComparison(text, locale);
    if (/^(zh|ja)/i.test(locale)) return Array.from(normalized.replace(/\s/g, ''));
    if (window.Intl?.Segmenter) {
      try {
        const segmenter = new Intl.Segmenter(locale, { granularity: 'word' });
        return [...segmenter.segment(normalized)].filter(item => item.isWordLike).map(item => item.segment);
      } catch (_) {}
    }
    return normalized.split(/\s+/).filter(Boolean);
  }

  function normalizeForComparison(text, locale) {
    const lower = text.toLocaleLowerCase(locale || undefined).normalize('NFKC');
    const withoutPunctuation = lower.replace(/[\p{P}\p{S}]/gu, ' ');
    return withoutPunctuation.replace(/\s+/g, ' ').trim();
  }

  function multisetOverlap(first, second) {
    const counts = new Map();
    first.forEach(token => counts.set(token, (counts.get(token) || 0) + 1));
    let matches = 0;
    second.forEach(token => {
      const remaining = counts.get(token) || 0;
      if (remaining > 0) {
        matches += 1;
        counts.set(token, remaining - 1);
      }
    });
    return matches;
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
    for (let i = 1; i <= a.length; i += 1) {
      const current = [i];
      for (let j = 1; j <= b.length; j += 1) {
        current[j] = Math.min(
          current[j - 1] + 1,
          previous[j] + 1,
          previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
        );
      }
      previous = current;
    }
    return previous[b.length];
  }

  function applyScore(block, scores) {
    const row = block.querySelector('.score-row');
    block.querySelector('.precision-score').textContent = `${scores.precision}/100`;
    block.querySelector('.fluency-score').textContent = `${scores.fluency}/100`;
    block.querySelector('.match-score').textContent = `${scores.match}/100`;
    row.classList.add('has-score');
  }

  function restoreScore(block, resultKey) {
    const results = safeParse(localStorage.getItem(RESULTS_KEY), {});
    const result = results[resultKey];
    if (result) applyScore(block, result);
  }

  function saveResult(resultKey, result) {
    const results = safeParse(localStorage.getItem(RESULTS_KEY), {});
    results[resultKey] = result;
    localStorage.setItem(RESULTS_KEY, JSON.stringify(results));
  }

  function makeResultKey(languageCode, paragraphId) {
    return `${state.chapterId}:${languageCode}:${paragraphId}`;
  }

  function persistState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      chapterId: state.chapterId,
      pageIndex: state.pageIndex,
      leftLanguage: state.leftLanguage,
      rightLanguage: state.rightLanguage,
      theme: state.theme,
      viewMode: state.viewMode
    }));
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    elements.toast.textContent = message;
    elements.toast.classList.add('show');
    toastTimer = setTimeout(() => elements.toast.classList.remove('show'), 3200);
  }

  function safeParse(value, fallback) {
    try { return value ? JSON.parse(value) : fallback; }
    catch (_) { return fallback; }
  }

  function clampScore(value) {
    return Math.round(Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0)));
  }

  function truncate(value, length) {
    return value.length > length ? `${value.slice(0, length - 1)}…` : value;
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }
})();

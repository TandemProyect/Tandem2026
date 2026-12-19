/**
 * Desing_2 — Captura fachada con Google Street View.
 * Flujo: Mapa → Foto → Medir (2 puntos + metros, varias cotas)
 * → Capturar foto (analiza con las cotas) → Importar → Insertar.
 */
(function (global) {
  'use strict';

  var DEFAULT_LAT = 40.4168;
  var DEFAULT_LNG = -3.7038;
  var DEFAULT_ZOOM = 18;
  var MAX_FILES = 6;
  var googleMapsWaiters = [];
  var googleMapsLoading = false;

  var state = {
    modalEl: null,
    viewHostEl: null,
    mapEl: null,
    streetViewEl: null,
    earthEl: null,
    earthFrameEl: null,
    earthFallbackEl: null,
    earthOpenEl: null,
    earthOpenExtEl: null,
    earthHudTextEl: null,
    earthTargetEl: null,
    earthMetersEl: null,
    earthApplyEl: null,
    measureMapLabelEl: null,
    map: null,
    mapMarker: null,
    panorama: null,
    svService: null,
    viewMode: 'map',
    viewMapBtn: null,
    viewEarthBtn: null,
    viewPhotoBtn: null,
    gotoMapBtn: null,
    gotoPhotoBtn: null,
    earthUrl: '',
    lengthInput: null,
    heightInput: null,
    windowInput: null,
    windowHeightInput: null,
    thicknessInput: null,
    measureHeightBtn: null,
    measureWindowHeightBtn: null,
    addressInput: null,
    searchBtn: null,
    filesInput: null,
    thumbsEl: null,
    previewEl: null,
    statusEl: null,
    captureBtn: null,
    importBtn: null,
    insertBtn: null,
    moreBtn: null,
    resultEl: null,
    resultThreeEl: null,
    resultSummaryEl: null,
    actionsCaptureEl: null,
    measureBtn: null,
    measureWindowBtn: null,
    measureUndoBtn: null,
    captureMeasuresBtn: null,
    /** @type {{x1:number,y1:number,x2:number,y2:number,meters:number}[]} coords 0..1 */
    photoCotas: [],
    waitingCotaMeters: false,
    /** Última cota Google (metros) pendiente de Capturar medidas. */
    lastGoogleMeters: NaN,
    lastGoogleWindowMeters: NaN,
    mapMeasureLabel: null,
    /** Metros de la última cota dibujada sobre la foto. */
    photoCotaMeters: NaN,
    measureLayerEl: null,
    measureCanvasEl: null,
    measureBackBtn: null,
    measureBannerEl: null,
    measureMetersWrap: null,
    measureMetersInput: null,
    measureApplyBtn: null,
    previewMode: false,
    measureTarget: 'length',
    measureActive: false,
    /** Medir metros con 2 clics en el mapa (Google Geometry). */
    mapMeasureActive: false,
    mapMeasurePts: [],
    mapMeasureMarkers: [],
    mapMeasureLine: null,
    measurePts: [],
    measurePose: null,
    lockedMeasurePose: null,
    measureStartTimer: null,
    restoringPose: false,
    /** @type {File[]} */
    files: [],
    /** @type {object|null} */
    sketch: null,
    sufficient: false,
    busy: false,
    analyzeUrl: '',
    searchUrl: '',
    apiKey: '',
    onToast: null,
    onReadyToInsert: null,
    lastPlace: null,
  };

  function toast(msg) {
    if (typeof state.onToast === 'function' && msg) state.onToast(msg);
  }

  function attr(name, fallback) {
    if (!state.modalEl) return fallback || '';
    return state.modalEl.getAttribute(name) || fallback || '';
  }

  function readNum(el, fallback) {
    if (!el) return fallback;
    var raw = String(el.value || '').trim().replace(',', '.');
    var n = Number(raw);
    return isFinite(n) ? n : fallback;
  }

  function setStatus(text) {
    if (state.statusEl) state.statusEl.textContent = text || '';
  }

  function syncButtons() {
    if (state.captureBtn) state.captureBtn.disabled = !!state.busy || state.previewMode;
    if (state.importBtn) {
      state.importBtn.disabled = state.busy || !state.sufficient || !state.sketch || state.previewMode;
    }
  }

  function showResultPanel(show) {
    state.previewMode = !!show;
    if (state.resultEl) state.resultEl.classList.toggle('d-none', !show);
    if (state.actionsCaptureEl) state.actionsCaptureEl.classList.toggle('d-none', !!show);
    syncButtons();
    if (show && state.sketch) {
      fillResultSummary(state.sketch);
      showThreePreview(state.sketch);
      setStatus(attr('data-ma-stl-facade-result-ready', 'Revisa el resultado antes de insertar'));
      if (state.resultEl && typeof state.resultEl.scrollIntoView === 'function') {
        state.resultEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    } else {
      disposeThreePreview();
    }
  }

  function showThreePreview(sketch) {
    if (!state.resultThreeEl) return;
    global.setTimeout(function () {
      if (
        global.Desing2FacadePreview &&
        typeof global.Desing2FacadePreview.show === 'function'
      ) {
        global.Desing2FacadePreview.show(state.resultThreeEl, sketch);
      } else {
        toast('Visor 3D de fachada no disponible');
      }
    }, 50);
  }

  function disposeThreePreview() {
    if (global.Desing2FacadePreview && typeof global.Desing2FacadePreview.dispose === 'function') {
      global.Desing2FacadePreview.dispose();
    }
  }

  function fillResultSummary(sketch) {
    if (!state.resultSummaryEl) return;
    state.resultSummaryEl.innerHTML = '';
    var openings = sketch.Openings || sketch.openings || [];
    var protrusions = sketch.Protrusions || sketch.protrusions || [];
    var w = Number(sketch.WidthM != null ? sketch.WidthM : sketch.widthM);
    var h = Number(sketch.HeightM != null ? sketch.HeightM : sketch.heightM);
    var t = Number(sketch.ThicknessM != null ? sketch.ThicknessM : sketch.thicknessM);
    function addLi(text) {
      var li = document.createElement('li');
      li.textContent = text;
      state.resultSummaryEl.appendChild(li);
    }
    addLi(
      'Fachada ' +
        (isFinite(w) ? String(w).replace('.', ',') : '—') +
        ' × ' +
        (isFinite(h) ? String(h).replace('.', ',') : '—') +
        ' m · espesor ' +
        (isFinite(t) ? String(t).replace('.', ',') : '—') +
        ' m'
    );
    addLi(openings.length + ' hueco(s) · ' + protrusions.length + ' saliente(s)');
    var max = Math.min(openings.length, 10);
    for (var i = 0; i < max; i++) {
      var o = openings[i];
      addLi(
        (o.Kind || o.kind || 'hueco') +
          ': ' +
          String(o.WidthM != null ? o.WidthM : o.widthM).replace('.', ',') +
          '×' +
          String(o.HeightM != null ? o.HeightM : o.heightM).replace('.', ',') +
          ' m'
      );
    }
  }

  function openImportPreview() {
    if (!state.sketch || !state.sufficient) {
      toast(attr('data-ma-stl-facade-need-more', 'Captura hasta tener datos suficientes'));
      return;
    }
    showResultPanel(true);
  }

  function backToMoreCaptures() {
    showResultPanel(false);
    setStatus(attr('data-ma-stl-facade-step-capture', 'Orienta Street View y pulsa Capturar foto'));
    toast(attr('data-ma-stl-facade-more-toast', 'Sigue con más capturas'));
  }

  function resolvePlace() {
    if (state.lastPlace && isFinite(state.lastPlace.lat) && isFinite(state.lastPlace.lng)) {
      return state.lastPlace;
    }
    return { lat: DEFAULT_LAT, lng: DEFAULT_LNG };
  }

  function getApiKey() {
    if (state.apiKey) return state.apiKey;
    if (state.modalEl) {
      state.apiKey = String(state.modalEl.getAttribute('data-ma-stl-google-maps-key') || '').trim();
    }
    return state.apiKey;
  }

  function mapsReady() {
    return !!(global.google && global.google.maps && global.google.maps.Map);
  }

  function ensureGoogleMaps(done) {
    if (typeof done !== 'function') done = function () {};
    if (mapsReady()) {
      done(null);
      return;
    }
    var key = getApiKey();
    if (!key) {
      done(new Error('Falta la clave de Google Maps'));
      return;
    }
    googleMapsWaiters.push(done);
    if (googleMapsLoading) return;
    googleMapsLoading = true;

    var existing = document.getElementById('tandem-google-maps-js');
    if (existing && mapsReady()) {
      googleMapsLoading = false;
      flushGoogleWaiters(null);
      return;
    }

    var cbName = '__desing2FacadeMapsCb_' + String(Date.now());
    global[cbName] = function () {
      try {
        delete global[cbName];
      } catch (e) {
        global[cbName] = undefined;
      }
      googleMapsLoading = false;
      flushGoogleWaiters(mapsReady() ? null : new Error('Google Maps no listo'));
    };

    var script = document.createElement('script');
    script.id = existing ? '' : 'tandem-google-maps-js';
    script.async = true;
    script.defer = true;
    script.onerror = function () {
      googleMapsLoading = false;
      flushGoogleWaiters(new Error('No se ha podido cargar Google Maps'));
    };
    var qs = [
      'key=' + encodeURIComponent(key),
      'loading=async',
      'v=weekly',
      'libraries=geometry',
      'language=es',
      'region=ES',
      'callback=' + encodeURIComponent(cbName),
    ];
    script.src = 'https://maps.googleapis.com/maps/api/js?' + qs.join('&');
    document.head.appendChild(script);

    global.setTimeout(function () {
      if (googleMapsLoading) {
        googleMapsLoading = false;
        if (mapsReady()) flushGoogleWaiters(null);
        else flushGoogleWaiters(new Error('Tiempo de espera de Google Maps'));
      }
    }, 15000);
  }

  function flushGoogleWaiters(err) {
    var q = googleMapsWaiters.splice(0, googleMapsWaiters.length);
    for (var i = 0; i < q.length; i++) q[i](err);
  }

  function clearPhotoMeasureDrawing() {
    state.measurePts = [];
    redrawMeasureCanvas();
  }

  function setPanoramaNavEnabled(enabled) {
    if (!state.panorama || typeof state.panorama.setOptions !== 'function') return;
    try {
      state.panorama.setOptions({
        scrollwheel: !!enabled,
        clickToGo: !!enabled,
        linksControl: !!enabled,
        // Evita el widget de entrar al local mientras se mide.
        disableDefaultUI: false,
      });
    } catch (e) {
      /* ignore */
    }
  }

  function keepPhotoPoseLocked() {
    return (
      state.viewMode === 'photo' &&
      state.photoCotas &&
      state.photoCotas.length > 0 &&
      !!state.lockedMeasurePose
    );
  }

  function hideMeasureLayer() {
    // Sale del modo Medir; las cotas ya aplicadas se quedan dibujadas en Foto.
    state.measureActive = false;
    state.waitingCotaMeters = false;
    state.measurePts = [];
    state.photoCotaMeters = NaN;
    showMetersEntry(false);
    if (state.viewHostEl) state.viewHostEl.classList.remove('is-measuring-photo');
    if (state.measureBtn) {
      state.measureBtn.classList.remove('active');
      state.measureBtn.setAttribute('aria-pressed', 'false');
    }
    if (state.photoCotas.length && state.lockedMeasurePose) {
      if (keepPhotoPoseLocked()) {
        setPanoramaNavEnabled(false);
        applyStreetViewPose(state.lockedMeasurePose);
      }
    } else {
      state.lockedMeasurePose = null;
      setPanoramaNavEnabled(true);
    }
    syncCotasOverlay();
  }

  function clearPhotoCotas() {
    state.photoCotas = [];
    state.measurePts = [];
    state.waitingCotaMeters = false;
    state.lockedMeasurePose = null;
    setPanoramaNavEnabled(true);
    syncCotasOverlay();
  }

  function syncCotasOverlay() {
    if (!state.measureLayerEl) return;
    var onPhoto = state.viewMode === 'photo';
    var hasCotas = state.photoCotas && state.photoCotas.length > 0;
    var show = onPhoto && (state.measureActive || hasCotas);
    state.measureLayerEl.classList.toggle('d-none', !show);
    state.measureLayerEl.setAttribute('aria-hidden', show ? 'false' : 'true');
    state.measureLayerEl.classList.toggle('is-passive', show && !state.measureActive);
    if (show) {
      global.setTimeout(function () {
        syncMeasureCanvasSize();
        redrawMeasureCanvas();
      }, 40);
    }
  }

  /**
   * Restaura la misma foto (pano id). Nunca usar setPosition aquí:
   * Google puede saltar al interior del local.
   */
  function applyStreetViewPose(pose) {
    if (!pose || !state.panorama || state.restoringPose) return;
    state.restoringPose = true;
    try {
      var curPano =
        typeof state.panorama.getPano === 'function' ? state.panorama.getPano() : null;
      if (pose.panoId && typeof state.panorama.setPano === 'function') {
        if (curPano !== pose.panoId) state.panorama.setPano(pose.panoId);
      }
      var pov = state.panorama.getPov && state.panorama.getPov();
      var needPov =
        !pov ||
        Math.abs((Number(pov.heading) || 0) - (Number(pose.heading) || 0)) > 0.05 ||
        Math.abs((Number(pov.pitch) || 0) - (Number(pose.pitch) || 0)) > 0.05;
      if (needPov) {
        state.panorama.setPov({
          heading: Number(pose.heading) || 0,
          pitch: Number(pose.pitch) || 0,
        });
      }
      if (isFinite(pose.zoom) && typeof state.panorama.getZoom === 'function') {
        var curZ = Number(state.panorama.getZoom());
        if (!isFinite(curZ) || Math.abs(curZ - pose.zoom) > 0.05) {
          state.panorama.setZoom(pose.zoom);
        }
      }
    } catch (e) {
      /* ignore */
    }
    global.setTimeout(function () {
      state.restoringPose = false;
    }, 0);
  }

  function syncMeasureCanvasSize() {
    if (!state.measureCanvasEl || !state.measureLayerEl) return;
    var w = state.measureLayerEl.clientWidth || 0;
    var h = state.measureLayerEl.clientHeight || 0;
    if (w < 2 || h < 2) return;
    if (state.measureCanvasEl.width !== w || state.measureCanvasEl.height !== h) {
      state.measureCanvasEl.width = w;
      state.measureCanvasEl.height = h;
    }
  }

  function drawCotaSegment(ctx, ax, ay, bx, by, meters) {
    ctx.strokeStyle = '#ffab00';
    ctx.fillStyle = '#ffab00';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    function dot(x, y) {
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#ffab00';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = '#ffab00';
      ctx.lineWidth = 3;
    }
    dot(ax, ay);
    dot(bx, by);
    if (isFinite(meters) && meters >= 0.1) {
      var mx = (ax + bx) / 2;
      var my = (ay + by) / 2;
      var label = String(Math.round(meters * 100) / 100).replace('.', ',') + ' m';
      ctx.font = '600 14px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var tw = ctx.measureText(label).width + 12;
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(mx - tw / 2, my - 11, tw, 22);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, mx, my);
    }
  }

  function redrawMeasureCanvas() {
    if (!state.measureCanvasEl) return;
    syncMeasureCanvasSize();
    var ctx = state.measureCanvasEl.getContext('2d');
    if (!ctx) return;
    var w = state.measureCanvasEl.width;
    var h = state.measureCanvasEl.height;
    ctx.clearRect(0, 0, w, h);
    var i;
    for (i = 0; i < state.photoCotas.length; i++) {
      var c = state.photoCotas[i];
      drawCotaSegment(ctx, c.x1 * w, c.y1 * h, c.x2 * w, c.y2 * h, c.meters);
    }
    if (!state.measurePts.length) return;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffab00';
    ctx.fillStyle = '#ffab00';
    for (i = 0; i < state.measurePts.length; i++) {
      var p = state.measurePts[i];
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    if (state.measurePts.length === 2) {
      var a = state.measurePts[0];
      var b = state.measurePts[1];
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  function hintsFromPhotoCotas() {
    var horiz = [];
    var vert = [];
    for (var i = 0; i < state.photoCotas.length; i++) {
      var c = state.photoCotas[i];
      if (!(c.meters >= 0.3)) continue;
      var dx = Math.abs(c.x2 - c.x1);
      var dy = Math.abs(c.y2 - c.y1);
      if (dx >= dy) horiz.push(c.meters);
      else vert.push(c.meters);
    }
    horiz.sort(function (a, b) {
      return b - a;
    });
    vert.sort(function (a, b) {
      return b - a;
    });
    return {
      lengthM: horiz.length ? horiz[0] : NaN,
      heightM: vert.length ? vert[0] : NaN,
      windowM: horiz.length > 1 ? horiz[horiz.length - 1] : NaN,
      windowHeightM: vert.length > 1 ? vert[vert.length - 1] : NaN,
    };
  }

  /** Distancia cámara Street View → pin del edificio (metros Google). */
  function facadeDistanceFromGoogle(pose) {
    var place = resolvePlace();
    var svLat = pose && isFinite(pose.lat) ? pose.lat : place.svLat;
    var svLng = pose && isFinite(pose.lng) ? pose.lng : place.svLng;
    if (!isFinite(svLat) || !isFinite(svLng)) {
      svLat = place.lat;
      svLng = place.lng;
    }
    var d = distanceMetersGoogle(
      { lat: svLat, lng: svLng },
      { lat: place.lat, lng: place.lng }
    );
    if (!(d >= 4)) d = 12;
    if (d > 60) d = 60;
    return d;
  }

  /**
   * Metros de una cota en la foto: plano de fachada a distancia Google
   * (cámara SV → edificio) + FOV del panorama.
   */
  function estimateMetersFromPhotoClicks(ptA, ptB, pose) {
    if (!state.measureCanvasEl || !pose) return NaN;
    var w = state.measureCanvasEl.width || 0;
    var h = state.measureCanvasEl.height || 0;
    if (w < 2 || h < 2) return NaN;
    var fovH = ((Number(pose.fov) || 90) * Math.PI) / 180;
    var fovV = 2 * Math.atan(Math.tan(fovH / 2) * (h / Math.max(w, 1)));
    var D = facadeDistanceFromGoogle(pose);
    var th = Math.tan(fovH / 2);
    var tv = Math.tan(fovV / 2);
    var x1 = D * (ptA.x / w - 0.5) * 2 * th;
    var y1 = D * (0.5 - ptA.y / h) * 2 * tv;
    var x2 = D * (ptB.x / w - 0.5) * 2 * th;
    var y2 = D * (0.5 - ptB.y / h) * 2 * tv;
    return Math.sqrt((x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1));
  }

  function pickPhotoMeasureTarget(ptA, ptB) {
    var dx = Math.abs((ptA && ptB ? ptA.x - ptB.x : 0) || 0);
    var dy = Math.abs((ptA && ptB ? ptA.y - ptB.y : 0) || 0);
    var vertical = dy > dx * 1.15;
    var L = readNum(state.lengthInput, NaN);
    var H = readNum(state.heightInput, NaN);
    var W = readNum(state.windowInput, NaN);
    var WH = readNum(state.windowHeightInput, NaN);
    if (vertical) {
      if (!(H >= 0.5)) return 'height';
      if (!(WH >= 0.3)) return 'windowHeight';
      return 'height';
    }
    if (!(L >= 0.5)) return 'length';
    if (!(W >= 0.3)) return 'window';
    return 'length';
  }

  function targetMetersInput() {
    if (state.measureTarget === 'window') return state.windowInput;
    if (state.measureTarget === 'windowHeight') return state.windowHeightInput;
    if (state.measureTarget === 'height') return state.heightInput;
    return state.lengthInput;
  }

  function showMetersEntry(show) {
    if (!state.measureMetersWrap) return;
    state.measureMetersWrap.classList.toggle('d-none', !show);
    if (show && state.measureMetersInput) {
      state.measureMetersInput.value = '';
      global.setTimeout(function () {
        try {
          state.measureMetersInput.focus();
          state.measureMetersInput.select();
        } catch (e) {
          /* ignore */
        }
      }, 30);
    }
  }

  function parseMetersValue(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return NaN;
    // "2,50" / "2.50" / "2,5 m" / "2.5m"
    s = s.replace(/\s/g, '').replace(/m$/i, '');
    // Si hay coma y punto, asume formato europeo 1.234,56
    if (s.indexOf(',') >= 0 && s.indexOf('.') >= 0) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(',', '.');
    }
    var n = Number(s);
    return isFinite(n) ? n : NaN;
  }

  function applyMeasuredMeters(raw) {
    var n = parseMetersValue(raw);
    var min =
      state.measureTarget === 'window' || state.measureTarget === 'windowHeight' ? 0.3 : 0.5;
    if (!isFinite(n) || n < min) {
      toast(
        attr(
          'data-ma-stl-facade-measure-bad-m',
          'Indica los metros (ej. 2,50) y pulsa Aplicar'
        )
      );
      showMetersEntry(true);
      return false;
    }
    var rounded = Math.round(n * 100) / 100;
    var el = targetMetersInput();
    if (!el) {
      toast('Campo de medida no disponible');
      return false;
    }
    // type=number del formulario: valor con punto
    el.value = String(rounded);
    try {
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    } catch (e0) {
      /* ignore */
    }
    if (state.measureMetersInput) {
      state.measureMetersInput.value = String(rounded).replace('.', ',');
    }
    var label =
      state.measureTarget === 'window'
        ? 'ancho ventana'
        : state.measureTarget === 'windowHeight'
          ? 'alto ventana'
          : state.measureTarget === 'height'
            ? 'alto edificio'
            : 'largo';
    var msg =
      attr('data-ma-stl-facade-measured', 'Medido') +
      ' (' +
      label +
      '): ' +
      String(rounded).replace('.', ',') +
      ' m';
    setStatus(msg);
    if (state.measureBannerEl) state.measureBannerEl.textContent = msg;
    toast(msg);
    showMetersEntry(false);
    // Dejar visible el valor en el campo destino (scroll/focus).
    try {
      el.focus();
    } catch (e1) {
      /* ignore */
    }
    return true;
  }

  function showMeasureLayer(pose) {
    if (!state.measureLayerEl) return;
    state.measurePose = pose;
    state.lockedMeasurePose = pose;
    state.measureActive = true;
    state.measurePts = [];
    state.waitingCotaMeters = false;
    state.photoCotaMeters = NaN;
    if (state.viewHostEl) state.viewHostEl.classList.add('is-measuring-photo');
    if (state.measureBtn) {
      state.measureBtn.classList.add('active');
      state.measureBtn.setAttribute('aria-pressed', 'true');
    }
    setPanoramaNavEnabled(false);
    applyStreetViewPose(pose);
    showMetersEntry(false);
    var click1 = attr('data-ma-stl-facade-measure-click1', 'Clic 1 en la foto: inicio de la cota');
    if (state.measureBannerEl) state.measureBannerEl.textContent = click1;
    setStatus(click1);
    syncCotasOverlay();
    global.setTimeout(function () {
      applyStreetViewPose(pose);
      syncMeasureCanvasSize();
      redrawMeasureCanvas();
    }, 80);
  }

  function commitPendingCota(raw) {
    if (!state.waitingCotaMeters || state.measurePts.length < 2 || !state.measureCanvasEl) {
      toast(
        attr(
          'data-ma-stl-facade-measure-bad-m',
          'Marca dos puntos y escribe los metros'
        )
      );
      return false;
    }
    var n = parseMetersValue(raw);
    if (!isFinite(n) || n < 0.2) {
      toast(
        attr(
          'data-ma-stl-facade-measure-bad-m',
          'Indica los metros (ej. 2,50) y pulsa Aplicar'
        )
      );
      showMetersEntry(true);
      return false;
    }
    var w = state.measureCanvasEl.width || 1;
    var h = state.measureCanvasEl.height || 1;
    var a = state.measurePts[0];
    var b = state.measurePts[1];
    state.photoCotas.push({
      x1: a.x / w,
      y1: a.y / h,
      x2: b.x / w,
      y2: b.y / h,
      meters: Math.round(n * 100) / 100,
    });
    state.measurePts = [];
    state.waitingCotaMeters = false;
    showMetersEntry(false);
    redrawMeasureCanvas();
    var msg =
      attr('data-ma-stl-facade-measured', 'Cota') +
      ': ' +
      String(Math.round(n * 100) / 100).replace('.', ',') +
      ' m · ' +
      state.photoCotas.length +
      ' cota(s). Sigue midiendo o pulsa Listo';
    if (state.measureBannerEl) state.measureBannerEl.textContent = msg;
    setStatus(msg);
    return true;
  }

  function undoLastPhotoCota() {
    if (state.waitingCotaMeters) {
      state.measurePts = [];
      state.waitingCotaMeters = false;
      showMetersEntry(false);
      redrawMeasureCanvas();
      return;
    }
    if (!state.photoCotas.length) return;
    state.photoCotas.pop();
    redrawMeasureCanvas();
    setStatus(state.photoCotas.length + ' cota(s)');
    if (!state.photoCotas.length && !state.measureActive) {
      state.lockedMeasurePose = null;
      setPanoramaNavEnabled(true);
    }
  }

  function startPhotoMeasure() {
    if (state.busy || state.previewMode) return;
    if (state.measureActive) {
      hideMeasureLayer();
      setStatus(
        attr('data-ma-stl-facade-sv-ready', 'Street View listo: orienta la fachada y pulsa Capturar foto')
      );
      return;
    }
    ensureGoogleMaps(function (err) {
      if (err) {
        toast(err.message || String(err));
        return;
      }
      var fromMap = state.viewMode !== 'photo';
      if (fromMap) {
        setViewMode('photo', { silent: true });
      }
      ensureStreetView();
      function beginMeasure() {
        var pose = readStreetViewPose();
        if (!pose || !isFinite(pose.lat) || !isFinite(pose.lng)) {
          toast(
            attr(
              'data-ma-stl-facade-sv-missing',
              'No hay Street View. Busca una dirección y pasa a Foto.'
            )
          );
          return;
        }
        showMeasureLayer(pose);
      }
      if (fromMap) {
        var place = resolvePlace();
        setStreetViewNear(place.lat, place.lng, place.label || '', function () {
          global.setTimeout(beginMeasure, 180);
        });
        return;
      }
      beginMeasure();
    });
  }

  function onMeasureCanvasClick(ev) {
    if (!state.measureActive || !state.measureCanvasEl) return;
    if (state.waitingCotaMeters) {
      toast('Escribe los metros de esta cota y pulsa Aplicar');
      showMetersEntry(true);
      return;
    }
    syncMeasureCanvasSize();
    var rect = state.measureCanvasEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var x = ((ev.clientX - rect.left) / rect.width) * state.measureCanvasEl.width;
    var y = ((ev.clientY - rect.top) / rect.height) * state.measureCanvasEl.height;
    state.measurePts.push({ x: x, y: y });
    redrawMeasureCanvas();
    if (state.measurePts.length === 1) {
      var click2 = attr(
        'data-ma-stl-facade-measure-click2',
        'Clic 2 en la foto: fin de la cota'
      );
      setStatus(click2);
      if (state.measureBannerEl) state.measureBannerEl.textContent = click2;
      return;
    }
    var a = state.measurePts[0];
    var b = state.measurePts[1];
    var dx = a.x - b.x;
    var dy = a.y - b.y;
    var px = Math.sqrt(dx * dx + dy * dy);
    if (px < 8) {
      toast(attr('data-ma-stl-facade-measure-short', 'Distancia demasiado corta'));
      state.measurePts = [];
      redrawMeasureCanvas();
      setStatus(attr('data-ma-stl-facade-measure-click1', 'Clic 1 en la foto: inicio de la cota'));
      return;
    }
    state.waitingCotaMeters = true;
    var ask = attr(
      'data-ma-stl-facade-measure-type-m',
      'Escribe los metros de esta cota y pulsa Aplicar'
    );
    if (state.measureBannerEl) state.measureBannerEl.textContent = ask;
    setStatus(ask);
    showMetersEntry(true);
  }

  function syncViewToggleButtons() {
    var isMap = state.viewMode === 'map';
    if (state.viewMapBtn) {
      state.viewMapBtn.classList.toggle('btn-primary', isMap);
      state.viewMapBtn.classList.toggle('btn-outline-primary', !isMap);
      state.viewMapBtn.disabled = false;
    }
    if (state.viewPhotoBtn) {
      state.viewPhotoBtn.classList.toggle('btn-primary', !isMap);
      state.viewPhotoBtn.classList.toggle('btn-outline-primary', isMap);
      state.viewPhotoBtn.disabled = false;
    }
    if (state.gotoMapBtn) state.gotoMapBtn.classList.toggle('d-none', isMap);
    if (state.gotoPhotoBtn) state.gotoPhotoBtn.classList.toggle('d-none', !isMap);
  }

  function setViewMode(mode, opts) {
    opts = opts || {};
    var next = mode === 'photo' ? 'photo' : 'map';
    state.viewMode = next;
    hideMeasureLayer();
    stopMapMeasure();

    if (next === 'map') {
      if (state.panorama) {
        try {
          state.panorama.setVisible(false);
        } catch (e0) {
          /* ignore */
        }
      }
      if (state.mapEl) {
        state.mapEl.classList.remove('d-none');
        state.mapEl.classList.add('is-active');
      }
      if (state.streetViewEl) {
        state.streetViewEl.classList.add('d-none');
        state.streetViewEl.classList.remove('is-active');
      }
      ensureMap();
      var place = resolvePlace();
      if (state.map && place) {
        state.map.setCenter({ lat: place.lat, lng: place.lng });
        setMapMarker(place.lat, place.lng);
      }
      global.setTimeout(function () {
        if (state.map) global.google.maps.event.trigger(state.map, 'resize');
      }, 80);
      if (!opts.silent) {
        setStatus(
          attr(
            'data-ma-stl-facade-map-hint',
            'Mapa: navega o haz clic para elegir el punto, luego pulsa Foto'
          )
        );
      }
    } else {
      if (state.mapEl) {
        state.mapEl.classList.add('d-none');
        state.mapEl.classList.remove('is-active');
      }
      if (state.streetViewEl) {
        state.streetViewEl.classList.remove('d-none');
        state.streetViewEl.classList.add('is-active');
      }
      var placePhoto = resolvePlace();
      ensureStreetView();
      if (state.panorama) {
        try {
          state.panorama.setVisible(true);
        } catch (e1) {
          /* ignore */
        }
      }
      if (!opts.skipSvUpdate) {
        setStreetViewNear(placePhoto.lat, placePhoto.lng, placePhoto.label || '');
      }
      global.setTimeout(function () {
        if (state.panorama) global.google.maps.event.trigger(state.panorama, 'resize');
      }, 80);
    }
    syncViewToggleButtons();
    syncCotasOverlay();
  }

  function setMapMarker(lat, lng) {
    if (!state.map || !mapsReady()) return;
    var pos = { lat: lat, lng: lng };
    if (!state.mapMarker) {
      state.mapMarker = new global.google.maps.Marker({
        map: state.map,
        position: pos,
        draggable: true,
        title: 'Punto de la fachada',
      });
      state.mapMarker.addListener('dragend', function () {
        var p = state.mapMarker.getPosition();
        if (!p) return;
        state.lastPlace = {
          lat: p.lat(),
          lng: p.lng(),
          label: (state.lastPlace && state.lastPlace.label) || '',
        };
      });
    } else {
      state.mapMarker.setPosition(pos);
    }
  }

  function clearMapMeasureGraphics() {
    for (var i = 0; i < state.mapMeasureMarkers.length; i++) {
      try {
        state.mapMeasureMarkers[i].setMap(null);
      } catch (e) {
        /* ignore */
      }
    }
    state.mapMeasureMarkers = [];
    if (state.mapMeasureLine) {
      try {
        state.mapMeasureLine.setMap(null);
      } catch (e2) {
        /* ignore */
      }
      state.mapMeasureLine = null;
    }
    if (state.mapMeasureLabel) {
      try {
        state.mapMeasureLabel.close();
      } catch (e3) {
        /* ignore */
      }
      state.mapMeasureLabel = null;
    }
    state.mapMeasurePts = [];
  }

  function showGoogleCotaLabel(a, b, meters) {
    if (!state.map || !global.google || !global.google.maps) return;
    var mid = {
      lat: (a.lat + b.lat) / 2,
      lng: (a.lng + b.lng) / 2,
    };
    var txt = String(Math.round(meters * 100) / 100).replace('.', ',') + ' m';
    if (state.mapMeasureLabel) {
      try {
        state.mapMeasureLabel.close();
      } catch (e0) {
        /* ignore */
      }
    }
    state.mapMeasureLabel = new global.google.maps.InfoWindow({
      position: mid,
      content:
        '<div style="font:600 13px/1.2 system-ui,sans-serif;padding:2px 4px;white-space:nowrap">' +
        txt +
        '</div>',
      disableAutoPan: true,
    });
    state.mapMeasureLabel.open({ map: state.map });
  }

  function closeMeasureMapStrip() {
    if (state.viewHostEl) state.viewHostEl.classList.remove('is-measuring-map');
    if (state.measureMapLabelEl) {
      state.measureMapLabelEl.classList.add('d-none');
      state.measureMapLabelEl.setAttribute('aria-hidden', 'true');
    }
  }

  function openMeasureMapStrip() {
    if (!state.viewHostEl) return;
    state.viewHostEl.classList.add('is-measuring-map');
    if (state.measureMapLabelEl) {
      state.measureMapLabelEl.classList.remove('d-none');
      state.measureMapLabelEl.setAttribute('aria-hidden', 'false');
    }
    // Foto arriba visible; mapa abajo para la regla.
    if (state.streetViewEl) {
      state.streetViewEl.classList.remove('d-none');
      state.streetViewEl.classList.add('is-active');
    }
    if (state.mapEl) {
      state.mapEl.classList.remove('d-none');
      state.mapEl.classList.add('is-active');
    }
    if (state.panorama) {
      try {
        state.panorama.setVisible(true);
      } catch (e) {
        /* ignore */
      }
    }
  }

  function stopMapMeasure() {
    state.mapMeasureActive = false;
    closeMeasureMapStrip();
    if (state.viewHostEl) state.viewHostEl.classList.remove('is-measuring-map');
    if (state.map && state.map.setOptions) {
      try {
        state.map.setOptions({ draggableCursor: null });
      } catch (e) {
        /* ignore */
      }
    }
    if (state.mapMarker) {
      try {
        state.mapMarker.setOptions({ clickable: true, draggable: true });
      } catch (eM) {
        /* ignore */
      }
    }
    // Si medimos desde Foto, restaurar solo Street View a pantalla completa.
    if (state.viewMode === 'photo') {
      if (state.mapEl) {
        state.mapEl.classList.add('d-none');
        state.mapEl.classList.remove('is-active');
      }
      if (state.streetViewEl) {
        state.streetViewEl.classList.remove('d-none');
        state.streetViewEl.classList.add('is-active');
      }
      global.setTimeout(function () {
        if (state.panorama) global.google.maps.event.trigger(state.panorama, 'resize');
      }, 80);
    }
    syncViewToggleButtons();
    if (typeof syncMeasureButtons === 'function') syncMeasureButtons();
  }

  function distanceMetersGoogle(a, b) {
    if (
      global.google &&
      global.google.maps &&
      global.google.maps.geometry &&
      global.google.maps.geometry.spherical &&
      typeof global.google.maps.geometry.spherical.computeDistanceBetween === 'function'
    ) {
      return global.google.maps.geometry.spherical.computeDistanceBetween(
        new global.google.maps.LatLng(a.lat, a.lng),
        new global.google.maps.LatLng(b.lat, b.lng)
      );
    }
    // Fallback haversine
    var R = 6371000;
    var toRad = Math.PI / 180;
    var dLat = (b.lat - a.lat) * toRad;
    var dLng = (b.lng - a.lng) * toRad;
    var lat1 = a.lat * toRad;
    var lat2 = b.lat * toRad;
    var h =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  function onMapMeasureClick(ev) {
    if (!state.mapMeasureActive || !ev || !ev.latLng || !state.map) return;
    var pt = { lat: ev.latLng.lat(), lng: ev.latLng.lng() };
    if (state.mapMeasurePts.length >= 2) clearMapMeasureGraphics();
    state.mapMeasurePts.push(pt);
    var marker = new global.google.maps.Marker({
      map: state.map,
      position: pt,
      icon: {
        path: global.google.maps.SymbolPath.CIRCLE,
        scale: 7,
        fillColor: '#ffab00',
        fillOpacity: 1,
        strokeColor: '#ffffff',
        strokeWeight: 2,
      },
    });
    state.mapMeasureMarkers.push(marker);
    if (state.mapMeasurePts.length === 1) {
      setStatus(
        attr('data-ma-stl-facade-measure-click2', 'Clic 2 en el mapa: fin de la cota Google')
      );
      return;
    }
    var a = state.mapMeasurePts[0];
    var b = state.mapMeasurePts[1];
    var meters = distanceMetersGoogle(a, b);
    if (!(meters >= 0.3)) {
      toast(attr('data-ma-stl-facade-measure-short', 'Distancia demasiado corta'));
      clearMapMeasureGraphics();
      setStatus(
        attr('data-ma-stl-facade-measure-click1', 'Clic 1 en el mapa: inicio de la cota Google')
      );
      return;
    }
    state.mapMeasureLine = new global.google.maps.Polyline({
      map: state.map,
      path: [a, b],
      strokeColor: '#ffab00',
      strokeOpacity: 1,
      strokeWeight: 3,
    });
    showGoogleCotaLabel(a, b, meters);
    var rounded = Math.round(meters * 100) / 100;
    // 1ª cota → Largo; 2ª → ancho ventana.
    if (isFinite(state.lastGoogleMeters) && state.lastGoogleMeters >= 0.3) {
      state.lastGoogleWindowMeters = rounded;
    } else {
      state.lastGoogleMeters = rounded;
    }
    stopMapMeasure();
    applyGoogleMetersToInputs();
  }

  function onNavMapClick(ev) {
    if (!ev || !ev.latLng) return;
    if (state.mapMeasureActive) {
      onMapMeasureClick(ev);
      return;
    }
    if (state.measureActive) return;
    var lat = ev.latLng.lat();
    var lng = ev.latLng.lng();
    state.lastPlace = {
      lat: lat,
      lng: lng,
      label: (state.lastPlace && state.lastPlace.label) || '',
    };
    setMapMarker(lat, lng);
    setStatus(
      attr(
        'data-ma-stl-facade-map-picked',
        'Punto marcado. Pulsa Foto para ver la fachada'
      )
    );
  }

  function ensureMap() {
    if (!mapsReady() || !state.mapEl) return null;
    if (state.map) {
      try {
        global.google.maps.event.trigger(state.map, 'resize');
      } catch (e) {
        /* ignore */
      }
      return state.map;
    }
    var place = resolvePlace();
    state.map = new global.google.maps.Map(state.mapEl, {
      center: { lat: place.lat, lng: place.lng },
      zoom: DEFAULT_ZOOM,
      mapTypeId: 'hybrid',
      streetViewControl: false,
      fullscreenControl: false,
      mapTypeControl: true,
      scaleControl: true,
      gestureHandling: 'greedy',
    });
    state.map.addListener('click', onNavMapClick);
    setMapMarker(place.lat, place.lng);
    return state.map;
  }

  function ensureStreetView() {
    if (!mapsReady() || !state.streetViewEl) return null;
    if (state.panorama) {
      try {
        global.google.maps.event.trigger(state.panorama, 'resize');
      } catch (e) {
        /* ignore */
      }
      return state.panorama;
    }
    var place = resolvePlace();
    state.panorama = new global.google.maps.StreetViewPanorama(state.streetViewEl, {
      position: { lat: place.lat, lng: place.lng },
      pov: { heading: 0, pitch: 0 },
      zoom: 1,
      addressControl: true,
      linksControl: true,
      panControl: true,
      enableCloseButton: false,
      fullscreenControl: true,
      motionTracking: false,
      visible: true,
    });
    if (!state.svService) {
      state.svService = new global.google.maps.StreetViewService();
    }
    // Peg pegado: al moverse en Street View actualizamos lastPlace
    state.panorama.addListener('position_changed', function () {
      if (!state.panorama || state.restoringPose) return;
      // Durante la medida o con cotas: recuperar el pano bloqueado.
      if ((state.measureActive || keepPhotoPoseLocked()) && state.lockedMeasurePose) {
        applyStreetViewPose(state.lockedMeasurePose);
        return;
      }
      var pos = state.panorama.getPosition();
      if (!pos) return;
      state.lastPlace = state.lastPlace || {};
      state.lastPlace.svLat = pos.lat();
      state.lastPlace.svLng = pos.lng();
      state.lastPlace.lat = state.lastPlace.lat != null ? state.lastPlace.lat : pos.lat();
      state.lastPlace.lng = state.lastPlace.lng != null ? state.lastPlace.lng : pos.lng();
      if (state.map) {
        setMapMarker(pos.lat(), pos.lng());
        state.map.panTo({ lat: pos.lat(), lng: pos.lng() });
      }
    });
    if (typeof state.panorama.addListener === 'function') {
      state.panorama.addListener('pano_changed', function () {
        if (
          state.restoringPose ||
          !(state.measureActive || keepPhotoPoseLocked()) ||
          !state.lockedMeasurePose ||
          !state.panorama
        ) {
          return;
        }
        var want = state.lockedMeasurePose.panoId;
        if (!want) return;
        var cur =
          typeof state.panorama.getPano === 'function' ? state.panorama.getPano() : null;
        if (cur && cur !== want) applyStreetViewPose(state.lockedMeasurePose);
      });
    }
    return state.panorama;
  }

  function setStreetViewNear(lat, lng, label, onDone) {
    var done =
      typeof onDone === 'function'
        ? onDone
        : function () {
            /* no-op */
          };
    if (!mapsReady()) {
      done(new Error('Google Maps no listo'));
      return;
    }
    if (!state.svService) {
      state.svService = new global.google.maps.StreetViewService();
    }
    ensureStreetView();
    var target = { lat: lat, lng: lng };
    if (state.map) {
      state.map.setCenter(target);
      state.map.setZoom(Math.max(state.map.getZoom() || DEFAULT_ZOOM, DEFAULT_ZOOM));
      setMapMarker(lat, lng);
    }
    state.svService.getPanorama(
      { location: target, radius: 80, preference: 'nearest' },
      function (data, status) {
        if (status === 'OK' && data && data.location && data.location.latLng) {
          var pos = data.location.latLng;
          var pLat = pos.lat();
          var pLng = pos.lng();
          if (state.panorama) {
            state.panorama.setPosition({ lat: pLat, lng: pLng });
            var heading = global.google.maps.geometry
              ? global.google.maps.geometry.spherical.computeHeading(pos, target)
              : 0;
            state.panorama.setPov({ heading: heading, pitch: 0 });
            state.panorama.setVisible(true);
          }
          state.lastPlace = {
            lat: lat,
            lng: lng,
            label: label || (state.lastPlace && state.lastPlace.label) || '',
            svLat: pLat,
            svLng: pLng,
          };
          if (state.viewMode === 'photo') {
            setStatus(
              attr(
                'data-ma-stl-facade-sv-ready',
                'Street View listo: orienta la fachada y pulsa Capturar foto'
              )
            );
          }
          done(null);
        } else {
          toast(
            attr(
              'data-ma-stl-facade-sv-missing',
              'No hay Street View cerca de esa dirección. Prueba otra o acerca el pin.'
            )
          );
          setStatus('');
          if (state.panorama) {
            state.panorama.setPosition(target);
            state.panorama.setVisible(true);
          }
          state.lastPlace = {
            lat: lat,
            lng: lng,
            label: label || (state.lastPlace && state.lastPlace.label) || '',
          };
          done(new Error('Sin Street View'));
        }
      }
    );
  }

  function flyToPlace(lat, lng, label) {
    state.lastPlace = { lat: lat, lng: lng, label: label || '' };
    if (state.addressInput && label) state.addressInput.value = label;
    ensureGoogleMaps(function (err) {
      if (err) {
        toast(err.message || String(err));
        return;
      }
      ensureMap();
      ensureStreetView();
      setStreetViewNear(lat, lng, label);
      setViewMode('map', { silent: true, skipSvUpdate: true });
      setStatus(
        attr(
          'data-ma-stl-facade-map-hint',
          'Mapa: navega o haz clic para elegir el punto, luego pulsa Foto'
        )
      );
    });
  }

  function searchAddress() {
    var q = state.addressInput ? String(state.addressInput.value || '').trim() : '';
    if (!q) {
      toast(attr('data-ma-stl-facade-need-address', 'Escribe una dirección'));
      return;
    }
    if (!state.searchUrl) {
      toast('URL de búsqueda no configurada');
      return;
    }
    var url = state.searchUrl + (state.searchUrl.indexOf('?') >= 0 ? '&' : '?') + 'q=' + encodeURIComponent(q);
    setStatus(attr('data-ma-stl-facade-searching', 'Buscando dirección…'));
    fetch(url, { method: 'GET', credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (resp) {
        if (!resp || !resp.Exito || !resp.Datos || !resp.Datos.length) {
          toast((resp && resp.Mensaje) || 'Sin resultados');
          setStatus('');
          return;
        }
        var first = resp.Datos[0];
        var lat = Number(first.Lat != null ? first.Lat : first.lat);
        var lng = Number(first.Lng != null ? first.Lng : first.lng);
        var label = first.DisplayName || first.displayName || q;
        if (!isFinite(lat) || !isFinite(lng)) {
          toast('Coordenadas no válidas');
          return;
        }
        flyToPlace(lat, lng, label);
      })
      .catch(function (err) {
        toast(err && err.message ? err.message : String(err));
        setStatus('');
      });
  }

  function syncMeasureButtons() {
    if (!state.captureMeasuresBtn) return;
    var measuring = !!(state.mapMeasureActive || state.measureActive);
    state.captureMeasuresBtn.classList.toggle('active', measuring);
    state.captureMeasuresBtn.setAttribute('aria-pressed', measuring ? 'true' : 'false');
  }

  /** Activa cotas Google en el mapa (debe estar visible). */
  function enableGoogleCotasOnCurrentMap(opts) {
    opts = opts || {};
    if (!mapsReady() || !state.map) {
      ensureMap();
    }
    if (!state.map) return false;
    hideMeasureLayer();
    if (state.measureStartTimer) {
      global.clearTimeout(state.measureStartTimer);
      state.measureStartTimer = null;
    }
    closeMeasureMapStrip();
    if (state.mapMeasurePts.length === 1) clearMapMeasureGraphics();
    state.mapMeasurePts = [];
    state.mapMeasureActive = true;
    state.measureTarget = 'length';
    if (state.viewHostEl) state.viewHostEl.classList.add('is-measuring-map');
    if (state.map.setOptions) {
      try {
        state.map.setOptions({
          draggableCursor: 'crosshair',
          gestureHandling: 'greedy',
          scaleControl: true,
        });
      } catch (e) {
        /* ignore */
      }
    }
    if (state.mapMarker) {
      try {
        state.mapMarker.setOptions({ clickable: false, draggable: false });
      } catch (e2) {
        /* ignore */
      }
    }
    var place = resolvePlace();
    if (place) {
      state.map.setCenter({ lat: place.lat, lng: place.lng });
      state.map.setZoom(Math.max(state.map.getZoom() || DEFAULT_ZOOM, 19));
    }
    if (!opts.quiet) {
      setStatus(
        attr(
          'data-ma-stl-facade-measure-click1',
          'Cotas Google activas: clic 1 en una esquina del edificio'
        )
      );
      toast(
        attr(
          'data-ma-stl-facade-measure-hint',
          'Cotas Google activas: 2 clics en el mapa (esquina → esquina)'
        )
      );
    }
    syncMeasureButtons();
    global.setTimeout(function () {
      if (state.map) global.google.maps.event.trigger(state.map, 'resize');
    }, 80);
    return true;
  }

  function applyGoogleMetersToInputs() {
    var hasL = isFinite(state.lastGoogleMeters) && state.lastGoogleMeters >= 0.3;
    var hasW =
      isFinite(state.lastGoogleWindowMeters) && state.lastGoogleWindowMeters >= 0.3;
    if (!hasL) return false;

    if (state.lengthInput) {
      state.lengthInput.value = String(state.lastGoogleMeters);
      try {
        state.lengthInput.dispatchEvent(new Event('input', { bubbles: true }));
        state.lengthInput.dispatchEvent(new Event('change', { bubbles: true }));
      } catch (e0) {
        /* ignore */
      }
    }
    if (hasW && state.windowInput) {
      state.windowInput.value = String(state.lastGoogleWindowMeters);
      try {
        state.windowInput.dispatchEvent(new Event('input', { bubbles: true }));
        state.windowInput.dispatchEvent(new Event('change', { bubbles: true }));
      } catch (e1) {
        /* ignore */
      }
    }

    var msg =
      attr('data-ma-stl-facade-capture-measures-ok', 'Medidas Google aplicadas') +
      ': Largo ' +
      String(state.lastGoogleMeters).replace('.', ',') +
      ' m';
    if (hasW) {
      msg +=
        ' · ventana ' + String(state.lastGoogleWindowMeters).replace('.', ',') + ' m';
    }
    setStatus(msg);
    toast(msg);
    syncMeasureButtons();
    return true;
  }

  /**
   * Cotas en Google Earth: abre Earth (herramienta Medir) y prepara Aplicar metros.
   * Si ya hay metros en el HUD de Earth, los aplica al campo elegido.
   */
  function captureGoogleMeasuresIntoInputs() {
    if (state.busy || state.previewMode) return;

    if (
      state.viewMode === 'earth' &&
      state.earthMetersEl &&
      String(state.earthMetersEl.value || '').trim()
    ) {
      applyEarthMetersToInputs();
      return;
    }

    stopMapMeasure();
    hideMeasureLayer();
    setViewMode('earth', { silent: false });
    refreshEarthHrefBeforeNav();
    toast(
      attr(
        'data-ma-stl-facade-earth-hud',
        'Pulsa Abrir Google Earth → Medir → acota → escribe metros y Aplicar'
      )
    );
    if (state.earthMetersEl) {
      global.setTimeout(function () {
        try {
          state.earthMetersEl.focus();
        } catch (e) {
          /* ignore */
        }
      }, 300);
    }
  }

  function renderThumbs() {
    if (!state.thumbsEl) return;
    state.thumbsEl.innerHTML = '';
    for (var i = 0; i < state.files.length; i++) {
      (function (file, idx) {
        var img = document.createElement('img');
        img.alt = file.name || 'toma ' + (idx + 1);
        img.title = img.alt + ' (clic para quitar)';
        img.style.cursor = 'pointer';
        img.onclick = function () {
          state.files.splice(idx, 1);
          state.sketch = null;
          state.sufficient = false;
          renderThumbs();
          renderPreview(null);
          syncButtons();
        };
        var url = URL.createObjectURL(file);
        img.onload = function () {
          URL.revokeObjectURL(url);
        };
        img.src = url;
        state.thumbsEl.appendChild(img);
      })(state.files[i], i);
    }
  }

  function renderPreview(sketch) {
    if (!state.previewEl) return;
    state.previewEl.innerHTML = '';
    if (!sketch) return;
    var openings = sketch.Openings || sketch.openings || [];
    var protrusions = sketch.Protrusions || sketch.protrusions || [];
    var w = Number(sketch.WidthM != null ? sketch.WidthM : sketch.widthM);
    var h = Number(sketch.HeightM != null ? sketch.HeightM : sketch.heightM);
    var li0 = document.createElement('li');
    li0.textContent =
      (isFinite(w) ? String(w).replace('.', ',') : '—') +
      ' × ' +
      (isFinite(h) ? String(h).replace('.', ',') : '—') +
      ' m · ' +
      openings.length +
      ' hueco(s) · ' +
      protrusions.length +
      ' saliente(s)';
    state.previewEl.appendChild(li0);
  }

  function evaluateSufficient(sketch) {
    if (!sketch) return false;
    var w = Number(sketch.WidthM != null ? sketch.WidthM : sketch.widthM);
    var h = Number(sketch.HeightM != null ? sketch.HeightM : sketch.heightM);
    var openings = sketch.Openings || sketch.openings || [];
    var protrusions = sketch.Protrusions || sketch.protrusions || [];
    if (!(isFinite(w) && w >= 1.5) || !(isFinite(h) && h >= 2)) return false;
    // Con visión basta un boceto con cotas; huecos ayudan pero no son obligatorios.
    if (openings.length === 0 && protrusions.length === 0 && !(w >= 3 && h >= 3)) return false;
    return true;
  }

  function addFiles(fileList, autoAnalyze) {
    if (!fileList || !fileList.length) return;
    var added = 0;
    for (var i = 0; i < fileList.length; i++) {
      var f = fileList[i];
      if (!f || !f.type || f.type.indexOf('image/') !== 0) continue;
      if (state.files.length >= MAX_FILES) break;
      state.files.push(f);
      added++;
    }
    if (!added) return;
    state.sketch = null;
    state.sufficient = false;
    renderThumbs();
    renderPreview(null);
    syncButtons();
    if (autoAnalyze) {
      captureAnalyze();
    } else {
      setStatus(attr('data-ma-stl-facade-step-capture', 'Orienta Street View y pulsa Capturar foto'));
    }
  }

  function readStreetViewPose() {
    var lat;
    var lng;
    var heading = 0;
    var pitch = 0;
    var fov = 90;
    var zoom;
    var panoId = null;
    if (state.panorama) {
      var pos = state.panorama.getPosition();
      if (pos) {
        lat = pos.lat();
        lng = pos.lng();
      }
      var pov = state.panorama.getPov();
      if (pov) {
        heading = Number(pov.heading) || 0;
        pitch = Number(pov.pitch) || 0;
      }
      if (typeof state.panorama.getPano === 'function') {
        panoId = state.panorama.getPano() || null;
      }
      var z = Number(state.panorama.getZoom());
      if (isFinite(z)) {
        zoom = z;
        // Street View zoom ~0..5 ≈ FOV ~120..20
        fov = Math.max(30, Math.min(120, 120 - z * 20));
      }
    }
    if (!isFinite(lat) || !isFinite(lng)) {
      var place = resolvePlace();
      lat = place.svLat != null ? place.svLat : place.lat;
      lng = place.svLng != null ? place.svLng : place.lng;
    }
    if (!isFinite(lat) || !isFinite(lng)) return null;
    var out = {
      lat: lat,
      lng: lng,
      heading: heading,
      pitch: pitch,
      fov: Math.round(fov),
      panoId: panoId,
    };
    if (isFinite(zoom)) out.zoom = zoom;
    return out;
  }

  function applyRecognizedDimensions(sk) {
    if (!sk) return;
    var w = Number(sk.WidthM != null ? sk.WidthM : sk.widthM);
    var h = Number(sk.HeightM != null ? sk.HeightM : sk.heightM);
    var t = Number(sk.ThicknessM != null ? sk.ThicknessM : sk.thicknessM);
    // Conservar metros de la regla Google si el campo ya tiene valor válido.
    var hadL = readNum(state.lengthInput, NaN);
    var hadH = readNum(state.heightInput, NaN);
    var hadWin = readNum(state.windowInput, NaN);
    var hadWinH = readNum(state.windowHeightInput, NaN);

    if (state.lengthInput) {
      if (isFinite(hadL) && hadL >= 0.5) state.lengthInput.value = String(hadL);
      else if (isFinite(w) && w >= 0.5) state.lengthInput.value = String(w);
    }
    if (state.heightInput) {
      if (isFinite(hadH) && hadH >= 0.5) state.heightInput.value = String(hadH);
      else if (isFinite(h) && h >= 0.5) state.heightInput.value = String(h);
    }
    if (state.thicknessInput && isFinite(t) && t >= 0.1) state.thicknessInput.value = String(t);

    var openings = sk.Openings || sk.openings || [];
    var winW = [];
    var winH = [];
    for (var i = 0; i < openings.length; i++) {
      var o = openings[i];
      if (!o) continue;
      var kind = String(o.Kind || o.kind || '').toLowerCase();
      if (kind && kind !== 'window' && kind !== 'door') continue;
      var ow = Number(o.WidthM != null ? o.WidthM : o.widthM);
      var oh = Number(o.HeightM != null ? o.HeightM : o.heightM);
      if (isFinite(ow) && ow >= 0.3) winW.push(ow);
      if (isFinite(oh) && oh >= 0.3) winH.push(oh);
    }
    function median(arr) {
      if (!arr.length) return NaN;
      var a = arr.slice().sort(function (x, y) {
        return x - y;
      });
      var mid = Math.floor(a.length / 2);
      return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
    }
    var mw = median(winW);
    var mh = median(winH);
    if (state.windowInput) {
      if (isFinite(hadWin) && hadWin >= 0.3) {
        state.windowInput.value = String(Math.round(hadWin * 100) / 100);
      } else if (isFinite(mw)) {
        state.windowInput.value = String(Math.round(mw * 100) / 100);
      }
    }
    if (state.windowHeightInput) {
      if (isFinite(hadWinH) && hadWinH >= 0.3) {
        state.windowHeightInput.value = String(Math.round(hadWinH * 100) / 100);
      } else if (isFinite(mh)) {
        state.windowHeightInput.value = String(Math.round(mh * 100) / 100);
      }
    }
  }

  function captureStreetViewPhotoThenAnalyze() {
    if (state.busy) return;
    hideMeasureLayer();
    stopMapMeasure();
    if (!state.photoCotas.length) {
      toast(
        attr(
          'data-ma-stl-facade-need-cotas',
          'Pulsa Medir, marca dos puntos y escribe los metros antes de Capturar foto'
        )
      );
      setStatus(
        attr(
          'data-ma-stl-facade-need-cotas',
          'Pulsa Medir, marca dos puntos y escribe los metros antes de Capturar foto'
        )
      );
      return;
    }
    ensureGoogleMaps(function (err) {
      if (err) {
        toast(err.message || String(err));
        return;
      }
      var place = resolvePlace();
      var alreadyPhoto = state.viewMode === 'photo';
      var poseNow = alreadyPhoto ? readStreetViewPose() : null;
      var panoramaVisible = false;
      try {
        panoramaVisible =
          !!(state.panorama &&
            typeof state.panorama.getVisible === 'function' &&
            state.panorama.getVisible());
      } catch (eVis) {
        panoramaVisible = alreadyPhoto;
      }
      var hasLivePose =
        poseNow && isFinite(poseNow.lat) && isFinite(poseNow.lng) && panoramaVisible;

      function runWithPose() {
        var pose = readStreetViewPose();
        if (!pose || !isFinite(pose.lat) || !isFinite(pose.lng)) {
          toast(
            attr(
              'data-ma-stl-facade-sv-missing',
              'No hay Street View. Busca una dirección y pulsa Foto primero.'
            )
          );
          return;
        }
        // Captura Street View + visión: reconoce y aplica dimensiones.
        captureAnalyze(pose);
      }

      if (alreadyPhoto && hasLivePose) {
        runWithPose();
        return;
      }

      setViewMode('photo', { silent: true, skipSvUpdate: true });
      ensureStreetView();
      setStatus(
        attr('data-ma-stl-facade-analyzing', 'Capturando Street View y reconociendo cotas…')
      );
      setStreetViewNear(place.lat, place.lng, place.label || '', function (svErr) {
        if (svErr && !readStreetViewPose()) {
          toast(
            attr(
              'data-ma-stl-facade-sv-missing',
              'No hay Street View. Busca una dirección y pulsa Foto primero.'
            )
          );
          setStatus('');
          return;
        }
        // Dar un frame a Maps para fijar pano/heading antes de leer la pose.
        global.setTimeout(runWithPose, 200);
      });
    });
  }

  function buildInsertDatos() {
    var sk = state.sketch;
    if (!sk) return null;
    var widthM = Number(sk.WidthM != null ? sk.WidthM : sk.widthM);
    var heightM = Number(sk.HeightM != null ? sk.HeightM : sk.heightM);
    var thicknessM = Number(sk.ThicknessM != null ? sk.ThicknessM : sk.thicknessM);
    if (!(isFinite(thicknessM) && thicknessM >= 0.1)) thicknessM = 0.3;
    var hints = hintsFromPhotoCotas();
    if (isFinite(hints.lengthM) && hints.lengthM >= 0.5) widthM = hints.lengthM;
    if (isFinite(hints.heightM) && hints.heightM >= 0.5) heightM = hints.heightM;
    return {
      Source: 'StreetViewFacade',
      HeightM: heightM,
      ThicknessM: thicknessM,
      CadastralAddress:
        (state.addressInput && String(state.addressInput.value || '').trim()) ||
        sk.Address ||
        sk.address ||
        null,
      FacadeSketch: {
        WidthM: widthM,
        HeightM: heightM,
        ThicknessM: thicknessM,
        Openings: sk.Openings || sk.openings || [],
        Protrusions: sk.Protrusions || sk.protrusions || [],
        Notes: sk.Notes || sk.notes || [],
        Address: sk.Address || sk.address || null,
        Modelo: sk.Modelo || sk.modelo || null,
      },
    };
  }

  function captureAnalyze(streetViewPose) {
    if (state.busy) return;
    var pose = streetViewPose || null;
    if (!state.files.length && !pose) {
      toast(attr('data-ma-stl-facade-need-captures', 'Añade al menos una captura'));
      return;
    }
    var hints = hintsFromPhotoCotas();
    var lengthM = hints.lengthM;
    var heightM = hints.heightM;
    var windowM = hints.windowM;
    var windowHM = hints.windowHeightM;
    if (!state.analyzeUrl) {
      toast('URL de análisis no configurada');
      return;
    }

    state.busy = true;
    syncButtons();
    setStatus(
      attr(
        'data-ma-stl-facade-analyzing',
        'Capturando Street View y reconociendo cotas…'
      )
    );

    var fd = new FormData();
    for (var i = 0; i < state.files.length; i++) {
      fd.append('images', state.files[i], state.files[i].name || 'facade-' + i + '.jpg');
    }
    if (pose) {
      fd.append('svLat', String(pose.lat));
      fd.append('svLng', String(pose.lng));
      fd.append('heading', String(pose.heading));
      fd.append('pitch', String(pose.pitch));
      fd.append('fov', String(pose.fov));
      if (pose.panoId) fd.append('svPano', String(pose.panoId));
    }
    if (isFinite(lengthM) && lengthM >= 0.5) fd.append('lengthM', String(lengthM));
    if (isFinite(heightM) && heightM >= 0.5) fd.append('heightM', String(heightM));
    if (isFinite(windowM) && windowM >= 0.3) fd.append('windowM', String(windowM));
    if (isFinite(windowHM) && windowHM >= 0.3) fd.append('windowHeightM', String(windowHM));
    try {
      fd.append(
        'cotasJson',
        JSON.stringify(
          state.photoCotas.map(function (c) {
            return {
              meters: c.meters,
              horizontal: Math.abs(c.x2 - c.x1) >= Math.abs(c.y2 - c.y1),
              x1: Math.round(c.x1 * 1000) / 1000,
              y1: Math.round(c.y1 * 1000) / 1000,
              x2: Math.round(c.x2 * 1000) / 1000,
              y2: Math.round(c.y2 * 1000) / 1000,
            };
          })
        )
      );
    } catch (eCotas) {
      /* ignore */
    }
    var address = state.addressInput ? String(state.addressInput.value || '').trim() : '';
    if (address) fd.append('address', address);

    fetch(state.analyzeUrl, {
      method: 'POST',
      credentials: 'same-origin',
      body: fd,
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (resp) {
        state.busy = false;
        if (!resp || !resp.Exito || !resp.Datos) {
          toast((resp && resp.Mensaje) || 'Error al capturar');
          setStatus((resp && resp.Mensaje) || 'Error');
          syncButtons();
          return;
        }
        state.sketch = resp.Datos;
        var sk = state.sketch;
        var userHints = hintsFromPhotoCotas();
        if (sk) {
          if (isFinite(userHints.lengthM) && userHints.lengthM >= 0.5) {
            sk.WidthM = userHints.lengthM;
            sk.widthM = userHints.lengthM;
          }
          if (isFinite(userHints.heightM) && userHints.heightM >= 0.5) {
            sk.HeightM = userHints.heightM;
            sk.heightM = userHints.heightM;
          }
        }
        renderPreview(sk);
        state.sufficient = evaluateSufficient(sk);
        syncButtons();
        showResultPanel(false);
        var applied =
          attr('data-ma-stl-facade-dims-applied', 'Foto analizada con tus cotas') +
          ': ' +
          state.photoCotas.length +
          ' cota(s)' +
          (isFinite(userHints.lengthM)
            ? ' · Largo ' + String(userHints.lengthM).replace('.', ',')
            : '') +
          (isFinite(userHints.heightM)
            ? ' · Alto ' + String(userHints.heightM).replace('.', ',')
            : '') +
          ' m';
        if (state.sufficient) {
          openImportPreview();
          toast(applied);
        } else {
          setStatus(
            applied +
              ' — ' +
              attr(
                'data-ma-stl-facade-need-more',
                'Revisa las cotas a mano y vuelve a Capturar foto'
              )
          );
          toast(applied);
        }
      })
      .catch(function (err) {
        state.busy = false;
        syncButtons();
        toast(err && err.message ? err.message : String(err));
        setStatus('');
      });
  }

  function insertIntoDesign() {
    if (!state.sufficient || !state.sketch || !state.previewMode) {
      toast(attr('data-ma-stl-facade-need-preview', 'Primero Importar y revisa el resultado'));
      return;
    }
    var datos = buildInsertDatos();
    if (!datos) return;
    hideModal();
    if (typeof state.onReadyToInsert === 'function') state.onReadyToInsert(datos);
  }

  function getModalInstance() {
    if (!state.modalEl || typeof global.bootstrap === 'undefined' || !global.bootstrap.Modal) {
      return null;
    }
    return global.bootstrap.Modal.getOrCreateInstance(state.modalEl);
  }

  function showModal() {
    var inst = getModalInstance();
    if (inst) inst.show();
  }

  function hideModal() {
    disposeThreePreview();
    var inst = getModalInstance();
    if (inst) inst.hide();
  }

  function resetSessionKeepPlace() {
    state.files = [];
    state.sketch = null;
    state.sufficient = false;
    state.lastGoogleMeters = NaN;
    state.lastGoogleWindowMeters = NaN;
    if (state.filesInput) state.filesInput.value = '';
    hideMeasureLayer();
    clearPhotoCotas();
    stopMapMeasure();
    clearMapMeasureGraphics();
    state.measurePose = null;
    renderThumbs();
    renderPreview(null);
    showResultPanel(false);
    setStatus('');
    syncButtons();
  }

  function initViewsOnShow() {
    ensureGoogleMaps(function (err) {
      if (err) {
        toast(err.message || String(err));
        setStatus(err.message || String(err));
        return;
      }
      ensureMap();
      ensureStreetView();
      var place = resolvePlace();
      if (place) setStreetViewNear(place.lat, place.lng, place.label || '');
      setViewMode(state.viewMode || 'map', { silent: true, skipSvUpdate: true });
      global.setTimeout(function () {
        if (state.map) global.google.maps.event.trigger(state.map, 'resize');
        if (state.panorama) global.google.maps.event.trigger(state.panorama, 'resize');
      }, 150);
    });
  }

  function bindOnce() {
    if (!state.modalEl || state.modalEl.getAttribute('data-desing2-facade-bound') === '1') return;
    state.modalEl.setAttribute('data-desing2-facade-bound', '1');

    if (state.searchBtn) {
      state.searchBtn.addEventListener('click', function (ev) {
        ev.preventDefault();
        searchAddress();
      });
    }
    if (state.addressInput) {
      state.addressInput.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          searchAddress();
        }
      });
    }
    function goMap(ev) {
      if (ev) ev.preventDefault();
      setViewMode('map');
    }
    function goPhoto(ev) {
      if (ev) ev.preventDefault();
      setViewMode('photo');
    }
    if (state.viewMapBtn) state.viewMapBtn.addEventListener('click', goMap);
    if (state.viewPhotoBtn) state.viewPhotoBtn.addEventListener('click', goPhoto);
    if (state.gotoMapBtn) state.gotoMapBtn.addEventListener('click', goMap);
    if (state.gotoPhotoBtn) state.gotoPhotoBtn.addEventListener('click', goPhoto);
    if (state.measureBtn) {
      state.measureBtn.addEventListener('click', function (ev) {
        ev.preventDefault();
        startPhotoMeasure();
      });
    }
    if (state.measureCanvasEl) {
      state.measureCanvasEl.addEventListener('click', onMeasureCanvasClick);
    }
    if (state.measureUndoBtn) {
      state.measureUndoBtn.addEventListener('click', function (ev) {
        ev.preventDefault();
        undoLastPhotoCota();
      });
    }
    if (state.measureBackBtn) {
      state.measureBackBtn.addEventListener('click', function (ev) {
        ev.preventDefault();
        hideMeasureLayer();
        setStatus(
          attr('data-ma-stl-facade-sv-ready', 'Street View listo: orienta la fachada y pulsa Capturar foto')
        );
      });
    }
    // Delegación: sobrevive a re-aperturas del modal y evita el “bound once” viejo.
    if (state.measureLayerEl && state.measureLayerEl.getAttribute('data-meters-bound') !== '1') {
      state.measureLayerEl.setAttribute('data-meters-bound', '1');
      state.measureLayerEl.addEventListener(
        'click',
        function (ev) {
          var t = ev.target;
          if (!t) return;
          if (t.id === 'ma-stl-facade-measure-apply' || (t.closest && t.closest('#ma-stl-facade-measure-apply'))) {
            ev.preventDefault();
            ev.stopPropagation();
            var inp = document.getElementById('ma-stl-facade-measure-meters');
            commitPendingCota(inp ? inp.value : '');
            return;
          }
          if (
            t.id === 'ma-stl-facade-measure-meters' ||
            t.id === 'ma-stl-facade-measure-meters-wrap' ||
            (t.closest && t.closest('#ma-stl-facade-measure-meters-wrap'))
          ) {
            ev.stopPropagation();
          }
        },
        true
      );
      state.measureLayerEl.addEventListener(
        'mousedown',
        function (ev) {
          var t = ev.target;
          if (
            t &&
            (t.id === 'ma-stl-facade-measure-meters' ||
              t.id === 'ma-stl-facade-measure-apply' ||
              (t.closest && t.closest('#ma-stl-facade-measure-meters-wrap')))
          ) {
            ev.stopPropagation();
          }
        },
        true
      );
      state.measureLayerEl.addEventListener(
        'keydown',
        function (ev) {
          if (ev.key !== 'Enter') return;
          var t = ev.target;
          if (!t || t.id !== 'ma-stl-facade-measure-meters') return;
          ev.preventDefault();
          ev.stopPropagation();
          commitPendingCota(t.value);
        },
        true
      );
    }
    if (state.captureBtn) {
      state.captureBtn.addEventListener('click', function (ev) {
        ev.preventDefault();
        if (state.busy || state.previewMode) return;
        captureStreetViewPhotoThenAnalyze();
      });
    }
    if (state.importBtn) {
      state.importBtn.addEventListener('click', function (ev) {
        ev.preventDefault();
        openImportPreview();
      });
    }
    if (state.moreBtn) {
      state.moreBtn.addEventListener('click', function (ev) {
        ev.preventDefault();
        backToMoreCaptures();
      });
    }
    if (state.insertBtn) {
      state.insertBtn.addEventListener('click', function (ev) {
        ev.preventDefault();
        insertIntoDesign();
      });
    }
    if (state.filesInput) {
      state.filesInput.addEventListener('change', function () {
        addFiles(state.filesInput.files, true);
      });
    }
    state.modalEl.addEventListener('shown.bs.modal', function () {
      initViewsOnShow();
    });
    state.modalEl.addEventListener('paste', function (ev) {
      var items = ev.clipboardData && ev.clipboardData.items;
      if (!items) return;
      var files = [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.indexOf('image/') === 0) {
          var blob = items[i].getAsFile();
          if (blob) files.push(blob);
        }
      }
      if (files.length) {
        ev.preventDefault();
        addFiles(files, true);
      }
    });
  }

  function open(options) {
    options = options || {};
    state.modalEl = document.getElementById('ma-stl-facade-capture-modal');
    if (!state.modalEl) {
      toast('Modal de captura fachada no disponible');
      return;
    }
    state.viewHostEl = document.getElementById('ma-stl-facade-view-host');
    state.mapEl = document.getElementById('ma-stl-facade-map');
    state.streetViewEl = document.getElementById('ma-stl-facade-streetview');
    state.earthEl = document.getElementById('ma-stl-facade-earth');
    state.earthFrameEl = document.getElementById('ma-stl-facade-earth-frame');
    state.earthFallbackEl = document.getElementById('ma-stl-facade-earth-fallback');
    state.earthOpenEl = document.getElementById('ma-stl-facade-earth-open');
    state.earthOpenExtEl = document.getElementById('ma-stl-facade-earth-open-ext');
    state.earthHudTextEl = document.getElementById('ma-stl-facade-earth-hud-text');
    state.earthTargetEl = document.getElementById('ma-stl-facade-earth-target');
    state.earthMetersEl = document.getElementById('ma-stl-facade-earth-meters');
    state.earthApplyEl = document.getElementById('ma-stl-facade-earth-apply');
    state.measureMapLabelEl = null;
    state.viewMapBtn = document.getElementById('ma-stl-facade-view-map');
    state.viewEarthBtn = document.getElementById('ma-stl-facade-view-earth');
    state.viewPhotoBtn = document.getElementById('ma-stl-facade-view-photo');
    state.gotoMapBtn = document.getElementById('ma-stl-facade-goto-map');
    state.gotoPhotoBtn = document.getElementById('ma-stl-facade-goto-photo');
    state.measureLayerEl = document.getElementById('ma-stl-facade-measure-layer');
    state.measureCanvasEl = document.getElementById('ma-stl-facade-measure-canvas');
    state.measureBackBtn = document.getElementById('ma-stl-facade-measure-back');
    state.measureUndoBtn = document.getElementById('ma-stl-facade-measure-undo');
    state.measureBannerEl = document.getElementById('ma-stl-facade-measure-banner');
    state.measureMetersWrap = document.getElementById('ma-stl-facade-measure-meters-wrap');
    state.measureMetersInput = document.getElementById('ma-stl-facade-measure-meters');
    state.measureApplyBtn = document.getElementById('ma-stl-facade-measure-apply');
    state.measureBtn = document.getElementById('ma-stl-facade-measure-btn');
    state.lengthInput = null;
    state.heightInput = null;
    state.windowInput = null;
    state.windowHeightInput = null;
    state.thicknessInput = null;
    state.addressInput = document.getElementById('ma-stl-facade-address');
    state.searchBtn = document.getElementById('ma-stl-facade-search-btn');
    state.filesInput = document.getElementById('ma-stl-facade-files');
    state.thumbsEl = document.getElementById('ma-stl-facade-thumbs');
    state.previewEl = document.getElementById('ma-stl-facade-preview');
    state.statusEl = document.getElementById('ma-stl-facade-status');
    state.captureBtn = document.getElementById('ma-stl-facade-capture-btn');
    state.captureMeasuresBtn = document.getElementById('ma-stl-facade-capture-measures-btn');
    state.importBtn = document.getElementById('ma-stl-facade-import-btn');
    state.insertBtn = document.getElementById('ma-stl-facade-insert-btn');
    state.moreBtn = document.getElementById('ma-stl-facade-more-btn');
    state.resultEl = document.getElementById('ma-stl-facade-result');
    state.resultThreeEl = document.getElementById('ma-stl-facade-result-three');
    state.resultSummaryEl = document.getElementById('ma-stl-facade-result-summary');
    state.actionsCaptureEl = document.getElementById('ma-stl-facade-actions-capture');
    state.measureHeightBtn = null;
    state.measureWindowBtn = null;
    state.measureWindowHeightBtn = null;
    if (!state.viewMode) state.viewMode = 'map';
    state.onToast = options.onToast || null;
    state.onReadyToInsert = options.onReadyToInsert || null;
    state.analyzeUrl = options.analyzeUrl || '';
    state.searchUrl = options.searchUrl || '';
    state.apiKey = getApiKey();
    if (options.shell) {
      if (!state.analyzeUrl) {
        state.analyzeUrl =
          options.shell.getAttribute('data-ma-stl-map-building-facade-analyze-url') || '';
      }
      if (!state.searchUrl) {
        state.searchUrl = options.shell.getAttribute('data-ma-stl-map-building-search-url') || '';
      }
    }
    if (options.place && isFinite(options.place.lat) && isFinite(options.place.lng)) {
      state.lastPlace = {
        lat: options.place.lat,
        lng: options.place.lng,
        label: options.place.label || '',
      };
    }
    bindOnce();
    resetSessionKeepPlace();
    showModal();
  }

  function setLastPlace(lat, lng, label) {
    if (!isFinite(lat) || !isFinite(lng)) return;
    state.lastPlace = { lat: lat, lng: lng, label: label || '' };
  }

  global.Desing2FacadeCapture = {
    open: open,
    setLastPlace: setLastPlace,
  };
})(typeof window !== 'undefined' ? window : this);

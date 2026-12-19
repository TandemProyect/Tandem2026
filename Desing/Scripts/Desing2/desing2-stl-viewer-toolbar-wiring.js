// @ts-nocheck
(function () {
    'use strict';

    function wireHoverLockPanel(rootSel, collapseId, hoverZoneCls) {
        const root = document.querySelector(rootSel);
        const btn = document.getElementById(collapseId);
        const zone = root ? root.querySelector(hoverZoneCls) : null;
        if (!root || !btn || !zone) return;
        var leftSinceLock = false;
        btn.addEventListener('click', (clickEv) => {
            clickEv.preventDefault();
            root.classList.add('is-hover-locked');
            leftSinceLock = false;
            try {
                btn.blur();
            } catch (_ex) {
                /* ignore */
            }
        });
        zone.addEventListener('mouseleave', () => {
            if (root.classList.contains('is-hover-locked')) leftSinceLock = true;
        });
        zone.addEventListener('mouseenter', () => {
            if (root.classList.contains('is-hover-locked') && leftSinceLock) {
                root.classList.remove('is-hover-locked');
                leftSinceLock = false;
            }
        });
    }

    function wireToolbarPin(panelSel, btnId, iconCls) {
        const panel = document.querySelector(panelSel);
        const btn = document.getElementById(btnId);
        if (!panel || !btn) return;
        const icon = panel.querySelector(iconCls);
        if (!icon) return;
        const pinTitle = btn.getAttribute('data-ma-pin-title') || '';
        const unpinTitle = btn.getAttribute('data-ma-unpin-title') || '';
        function syncPinUi() {
            const pinned = panel.classList.contains('is-pinned');
            btn.setAttribute('aria-pressed', pinned ? 'true' : 'false');
            btn.title = pinned ? unpinTitle : pinTitle;
            btn.setAttribute('aria-label', pinned ? unpinTitle : pinTitle);
            icon.classList.toggle('ri-pushpin-line', !pinned);
            icon.classList.toggle('ri-pushpin-fill', pinned);
        }
        btn.addEventListener('click', (clickEv) => {
            clickEv.preventDefault();
            panel.classList.toggle('is-pinned');
            syncPinUi();
            try {
                btn.blur();
            } catch (_ex) {
                /* ignore */
            }
        });
        syncPinUi();
    }

    function wireInitialStlBoot() {
        var booted = false;
        function tryBoot() {
            if (booted) return;
            var bootBtn = document.getElementById('desing2-initial-stl-boot');
            if (!bootBtn) return;
            var stlUrl = bootBtn.getAttribute('data-stl-url');
            if (!stlUrl) return;
            booted = true;
            bootBtn.click();
        }
        document.addEventListener('ma-stl-desing2-viewer-ready', tryBoot, { once: true });
        setTimeout(tryBoot, 400);
    }

    function wireRulersFlyout() {
        const flyout = document.getElementById('desing2-stl-rulers-flyout');
        const toggleBtn = document.getElementById('desing2-stl-rulers-flyout-toggle');
        const panel = document.getElementById('desing2-stl-rulers-flyout-panel');
        if (!flyout || !toggleBtn || !panel) return;

        const childToggleIds = [
            'ma-stl-grid-toggle',
            'ma-stl-ucs-rulers-toggle',
            'ma-stl-edge-rulers-toggle',
            'ma-stl-ruler-anchor-pick-toggle',
            'ma-stl-ruler-anchor-object-pick-toggle'
        ];

        function childButtons() {
            return childToggleIds
                .map(function (id) {
                    return document.getElementById(id);
                })
                .filter(Boolean);
        }

        function syncParentActiveState() {
            const anyActive = childButtons().some(function (btn) {
                return btn.classList.contains('active') || btn.getAttribute('aria-pressed') === 'true';
            });
            toggleBtn.classList.toggle('has-active-children', anyActive);
        }

        function setOpen(open) {
            const isOpen = !!open;
            toggleBtn.classList.toggle('is-open', isOpen);
            toggleBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
            if (isOpen) {
                panel.removeAttribute('hidden');
            } else {
                panel.setAttribute('hidden', 'hidden');
            }
        }

        toggleBtn.addEventListener('click', function (clickEv) {
            clickEv.preventDefault();
            clickEv.stopPropagation();
            setOpen(!toggleBtn.classList.contains('is-open'));
            try {
                toggleBtn.blur();
            } catch (_ex) {
                /* ignore */
            }
        });

        document.addEventListener('click', function (docEv) {
            if (!toggleBtn.classList.contains('is-open')) return;
            if (flyout.contains(docEv.target)) return;
            setOpen(false);
        });

        document.addEventListener('keydown', function (keyEv) {
            if (keyEv.key === 'Escape' && toggleBtn.classList.contains('is-open')) {
                setOpen(false);
            }
        });

        childButtons().forEach(function (btn) {
            btn.addEventListener('click', function () {
                window.setTimeout(syncParentActiveState, 0);
            });
        });

        childButtons().forEach(function (btn) {
            if (typeof MutationObserver === 'undefined') return;
            const observer = new MutationObserver(syncParentActiveState);
            observer.observe(btn, {
                attributes: true,
                attributeFilter: ['class', 'aria-pressed']
            });
        });

        syncParentActiveState();
    }

    function wireModeSystemDropdown() {
        const toggle = document.getElementById('ma-stl-mode-system-dropdown');
        if (!toggle) return;
        const menu = document.querySelector('.desing2-stl-mode-toolbar__systems-menu');
        if (!menu) return;

        const items = Array.prototype.slice.call(menu.querySelectorAll('.dropdown-item'));
        if (!items.length) return;

        function setActiveItem(item) {
            if (!item || item.classList.contains('disabled') || item.disabled) return;
            items.forEach(function (it) {
                it.classList.remove('active');
                it.removeAttribute('aria-current');
            });
            item.classList.add('active');
            item.setAttribute('aria-current', 'true');
            const label = (item.getAttribute('data-ma-system') || item.textContent || '').trim();
            if (label) {
                toggle.textContent = label;
            }
        }

        items.forEach(function (item) {
            item.addEventListener('click', function (ev) {
                if (item.classList.contains('disabled') || item.disabled) {
                    ev.preventDefault();
                    return;
                }
                setActiveItem(item);
            });
        });
    }

    function wireClientOfferOpenFromDesign() {
        const btn = document.getElementById('ma-stl-open-client-offer');
        if (!btn) return;
        let offerPanelResizeBound = false;
        let offerPanelDragBound = false;
        let offerPanelDragState = null;
        let offerPanelMoved = false;
        let offerPanelLoadToken = 0;

        function notify(msg) {
            if (!msg) return;
            if (typeof window.maStlDesing2ShowSaveViewToast === 'function') {
                window.maStlDesing2ShowSaveViewToast(msg);
                return;
            }
            window.alert(msg);
        }

        function currentDesignId() {
            const shell = document.getElementById('ma-stl-viewer-shell');
            const id = shell ? (shell.getAttribute('data-ma-stl-design-id') || '').trim() : '';
            if (id) return id;
            return (btn.getAttribute('data-ma-client-offer-design-id') || '').trim();
        }

        function closeOfferPanel() {
            const root = document.getElementById('ma-stl-client-offer-panel');
            const frame = document.getElementById('ma-stl-client-offer-frame');
            const loading = document.getElementById('ma-stl-client-offer-loading');
            offerPanelLoadToken++;
            if (frame) frame.src = 'about:blank';
            if (loading) loading.style.display = 'none';
            if (root) root.style.display = 'none';
        }

        function openOfferPanel(url, loadingMessage) {
            let root = document.getElementById('ma-stl-client-offer-panel');
            let frame = document.getElementById('ma-stl-client-offer-frame');
            if (!root) {
                root = document.createElement('div');
                root.id = 'ma-stl-client-offer-panel';
                root.setAttribute('role', 'dialog');
                root.setAttribute('aria-label', 'Oferta cliente');
                root.style.cssText =
                    'position:fixed;z-index:2147483200;display:none;flex-direction:column;box-sizing:border-box;'
                    + 'background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;box-shadow:0 12px 32px rgba(15,23,42,0.28);overflow:hidden;';

                const head = document.createElement('div');
                head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px 8px 14px;background:#0f172a;color:#ffffff;flex:0 0 auto;cursor:move;user-select:none;';

                const title = document.createElement('div');
                title.textContent = 'Oferta cliente';
                title.style.cssText = 'flex:1;font-size:14px;font-weight:600;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

                const closeBtn = document.createElement('button');
                closeBtn.type = 'button';
                closeBtn.title = 'Cerrar';
                closeBtn.setAttribute('aria-label', 'Cerrar');
                closeBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 10.586l4.95-4.95 1.414 1.414-4.95 4.95 4.95 4.95-1.414 1.414-4.95-4.95-4.95 4.95-1.414-1.414 4.95-4.95-4.95-4.95L7.05 5.636z"/></svg>';
                closeBtn.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;padding:0;border:none;border-radius:6px;background:transparent;color:#ffffff;cursor:pointer;';
                closeBtn.addEventListener('click', closeOfferPanel);

                head.appendChild(title);
                head.appendChild(closeBtn);
                root.appendChild(head);

                const body = document.createElement('div');
                body.style.cssText = 'position:relative;flex:1 1 auto;min-height:0;background:#fff;';

                frame = document.createElement('iframe');
                frame.id = 'ma-stl-client-offer-frame';
                frame.style.cssText = 'display:block;width:100%;height:100%;border:0;background:#fff;';
                frame.setAttribute('title', 'Formulario oferta cliente');

                body.appendChild(frame);

                const loading = document.createElement('div');
                loading.id = 'ma-stl-client-offer-loading';
                loading.style.cssText = 'position:absolute;inset:0;display:none;align-items:center;justify-content:center;flex-direction:column;gap:10px;background:rgba(255,255,255,0.95);color:#0f172a;text-align:center;padding:16px;z-index:2;';

                const loadingTitle = document.createElement('div');
                loadingTitle.style.cssText = 'font-size:14px;font-weight:700;';
                loadingTitle.textContent = 'Generando oferta';

                const loadingText = document.createElement('div');
                loadingText.id = 'ma-stl-client-offer-loading-text';
                loadingText.style.cssText = 'font-size:13px;color:#334155;';
                loadingText.textContent = 'Preparando datos del diseño...';

                loading.appendChild(loadingTitle);
                loading.appendChild(loadingText);
                body.appendChild(loading);
                root.appendChild(body);
                (document.body || document.documentElement).appendChild(root);

                root.addEventListener('keydown', function (ev) {
                    if (ev.key === 'Escape') {
                        ev.stopPropagation();
                        closeOfferPanel();
                    }
                });

                head.addEventListener('mousedown', function (ev) {
                    if (ev.button !== 0) return;
                    if (ev.target === closeBtn || closeBtn.contains(ev.target)) return;
                    const rect = root.getBoundingClientRect();
                    offerPanelDragState = {
                        dx: ev.clientX - rect.left,
                        dy: ev.clientY - rect.top
                    };
                    ev.preventDefault();
                });
            }

            function setPanelPosition(left, top) {
                const margin = 8;
                const width = root.offsetWidth || parseFloat(root.style.width) || 760;
                const height = root.offsetHeight || parseFloat(root.style.height) || 560;
                const maxLeft = Math.max(margin, window.innerWidth - width - margin);
                const maxTop = Math.max(margin, window.innerHeight - height - margin);
                const nextLeft = Math.max(margin, Math.min(maxLeft, left));
                const nextTop = Math.max(margin, Math.min(maxTop, top));
                root.style.left = nextLeft + 'px';
                root.style.top = nextTop + 'px';
            }

            function layout() {
                const margin = 12;
                const width = Math.max(760, Math.min(1320, window.innerWidth - (margin * 2)));
                const height = Math.max(560, Math.min(920, window.innerHeight - (margin * 2)));
                root.style.width = width + 'px';
                root.style.height = height + 'px';
                if (!offerPanelMoved) {
                    setPanelPosition(window.innerWidth - width - margin, margin);
                } else {
                    setPanelPosition(parseFloat(root.style.left) || margin, parseFloat(root.style.top) || margin);
                }
            }

            layout();
            if (!offerPanelResizeBound) {
                window.addEventListener('resize', layout);
                offerPanelResizeBound = true;
            }
            if (!offerPanelDragBound) {
                window.addEventListener('mousemove', function (ev) {
                    if (!offerPanelDragState || root.style.display === 'none') return;
                    offerPanelMoved = true;
                    setPanelPosition(ev.clientX - offerPanelDragState.dx, ev.clientY - offerPanelDragState.dy);
                });
                window.addEventListener('mouseup', function () {
                    offerPanelDragState = null;
                });
                offerPanelDragBound = true;
            }

            root.style.display = 'flex';
            const loading = document.getElementById('ma-stl-client-offer-loading');
            const loadingText = document.getElementById('ma-stl-client-offer-loading-text');
            const setLoading = function (visible, message) {
                if (!loading) return;
                if (loadingText && message) loadingText.textContent = message;
                loading.style.display = visible ? 'flex' : 'none';
            };

            if (!url) {
                setLoading(true, loadingMessage || 'Preparando datos del diseño...');
                frame.src = 'about:blank';
                return;
            }

            offerPanelLoadToken++;
            const token = offerPanelLoadToken;
            let iframeReady = false;
            setLoading(true, loadingMessage || 'Cargando editor de oferta...');
            window.setTimeout(function () {
                if (offerPanelLoadToken !== token || iframeReady) return;
                setLoading(true, 'Estamos preparando la oferta, puede tardar unos segundos...');
            }, 2500);

            function bindIframeNavigationOverlay() {
                try {
                    const doc = frame.contentDocument || (frame.contentWindow && frame.contentWindow.document);
                    if (!doc) return;
                    const forms = doc.getElementsByTagName('form');
                    for (let i = 0; i < forms.length; i++) {
                        forms[i].addEventListener('submit', function () {
                            if (offerPanelLoadToken !== token) return;
                            iframeReady = false;
                            setLoading(true, 'Generando oferta...');
                        });
                    }
                } catch (_err) { }
            }

            frame.onload = function () {
                if (offerPanelLoadToken !== token) return;
                iframeReady = true;
                setLoading(false);
                bindIframeNavigationOverlay();
            };
            frame.onerror = function () {
                if (offerPanelLoadToken !== token) return;
                setLoading(true, 'No se pudo cargar la oferta. Cierra y vuelve a intentar.');
            };
            frame.src = url;
        }

        function ensureSavedBeforeOffer() {
            var savePromise = Promise.resolve(null);
            if (typeof window.maStlDesing2SaveDesignWallsToServer === 'function') {
                savePromise = window.maStlDesing2SaveDesignWallsToServer({
                    includePhoto: false,
                    quiet: true
                });
            }

            return savePromise.then(function (saveResult) {
                if (saveResult && saveResult.needDesign) {
                    notify('Primero guarda el diseño para poder crear la oferta.');
                    return false;
                }
                return true;
            }).catch(function () {
                notify('No se pudo guardar automáticamente. Se abre la oferta igualmente.');
                return true;
            });
        }

        function onClientOfferClick() {
            const baseUrl = (btn.getAttribute('data-ma-client-offer-url') || '').trim();
            const designId = currentDesignId();
            if (!baseUrl || !designId) {
                notify('Primero guarda el diseño para poder crear la oferta.');
                return;
            }

            const run = function () {
                btn.disabled = true;
                openOfferPanel('', 'Preparando datos del diseño...');
                ensureSavedBeforeOffer().then(function (ok) {
                    if (!ok) {
                        closeOfferPanel();
                        return;
                    }
                    const systemToggle = document.getElementById('ma-stl-mode-system-dropdown');
                    const systemLabel = systemToggle ? (systemToggle.textContent || '').trim() : '';
                    const separator = baseUrl.indexOf('?') >= 0 ? '&' : '?';
                    const url = baseUrl + separator
                        + 'designId=' + encodeURIComponent(designId)
                        + '&systemLabel=' + encodeURIComponent(systemLabel)
                        + '&popup=true';
                    openOfferPanel(url, 'Cargando editor de oferta...');
                }).catch(function (_err) {
                    closeOfferPanel();
                    notify('No se pudo preparar la oferta cliente.');
                }).then(function () {
                    btn.disabled = false;
                });
            };

            run();
        }

        if (btn.getAttribute('data-ma-client-offer-wired') !== '1') {
            btn.setAttribute('data-ma-client-offer-wired', '1');
            btn.addEventListener('click', onClientOfferClick);
        }
    }

    /**
     * Lista IdsJson de Encofrar ATK-60 (geometría 3D, caras de esquina, separación de puntales).
     * Sale del clic de «Encofrar» sin cambios para que el Asistente IA calcule un muro con la misma
     * entrada (maStlDesing2PreviewWallFormworkAtk60). Sin efectos: no toca la escena ni guarda nada.
     */
    function buildAtk60IdsDetailed(walls, wallConnections) {
        function toNum(v) {
            const n = Number(v);
            return Number.isFinite(n) ? n : null;
        }

        function pointXmm(p) {
            if (!p || typeof p !== 'object') return null;
            return toNum(p.xMm != null ? p.xMm : p.x);
        }

        function pointYmm(p) {
            if (!p || typeof p !== 'object') return null;
            return toNum(p.yMm != null ? p.yMm : p.y);
        }

        function pointZmm(p) {
            if (!p || typeof p !== 'object') return null;
            return toNum(p.zMm != null ? p.zMm : p.z);
        }

        function buildWallGeom(w) {
            const attrs = (w && w.Attributes && typeof w.Attributes === 'object') ? w.Attributes : {};
            const p1 = w && w.P1 ? w.P1 : attrs.p1;
            const p2 = w && w.P2 ? w.P2 : attrs.p2;

            const startXmm = pointXmm(p1) != null ? pointXmm(p1) : toNum(attrs.InicioX);
            const startYmm = pointYmm(p1) != null ? pointYmm(p1) : toNum(attrs.InicioZ);
            const startZmm = pointZmm(p1) != null ? pointZmm(p1) : toNum(attrs.InicioY);

            const endXmm = pointXmm(p2) != null ? pointXmm(p2) : toNum(attrs.FinX);
            const endYmm = pointYmm(p2) != null ? pointYmm(p2) : toNum(attrs.FinZ);
            const endZmm = pointZmm(p2) != null ? pointZmm(p2) : toNum(attrs.FinY);

            let lengthMm = null;
            if (startXmm != null && startZmm != null && endXmm != null && endZmm != null) {
                const dx = endXmm - startXmm;
                const dz = endZmm - startZmm;
                lengthMm = Math.sqrt(dx * dx + dz * dz);
            }

            let widthMm = toNum(attrs._DataWith);
            if (widthMm != null) widthMm = widthMm * 1000;
            if (widthMm == null) widthMm = toNum(attrs.ThicknessMm);

            let heightMm = toNum(attrs._DataHeight);
            if (heightMm != null) heightMm = heightMm * 1000;
            if (heightMm == null) heightMm = toNum(attrs.HeightMm);

            return {
                Id: w && w.Id != null ? String(w.Id) : null,
                LineId: w && w.LineId != null ? String(w.LineId) : null,
                WallId: w && w.WallId != null ? String(w.WallId) : null,
                StartXmm: startXmm,
                StartYmm: startYmm,
                StartZmm: startZmm,
                EndXmm: endXmm,
                EndYmm: endYmm,
                EndZmm: endZmm,
                LengthMm: lengthMm,
                WidthMm: widthMm,
                HeightMm: heightMm,
            };
        }

        const wallGeom = walls
            .map(buildWallGeom)
            .filter(function (g) {
                return g
                    && (g.Id || g.LineId || g.WallId)
                    && g.StartXmm != null
                    && g.StartZmm != null
                    && g.EndXmm != null
                    && g.EndZmm != null;
            });

        // Recorte 450 mm en nudos: Atk60WallsRepository.SolveFromIdsJson
        // (mismo código para Desing y AutoCAD). No recortar aquí.
        for (let i = 0; i < wallGeom.length; i++) {
            const g = wallGeom[i];
            g.RawStartXmm = g.StartXmm;
            g.RawStartZmm = g.StartZmm;
            g.RawEndXmm = g.EndXmm;
            g.RawEndZmm = g.EndZmm;
            g.RawLengthMm = g.LengthMm;
            g.TrimStartMm = 0;
            g.TrimEndMm = 0;
        }

        const wallGeomById = Object.create(null);
        function indexGeomKey(key, geom) {
            if (key == null) return;
            const k = String(key).trim();
            if (!k) return;
            wallGeomById[k] = geom;
        }
        for (let i = 0; i < wallGeom.length; i++) {
            const g = wallGeom[i];
            indexGeomKey(g.Id, g);
            indexGeomKey(g.LineId, g);
            indexGeomKey(g.WallId, g);
        }

        // Lista de envío al controlador con atributos normalizados desde geometría 3D real.
        function cornerFacesForAxis(connections, axisId) {
            const lines = connections && Array.isArray(connections.lines) ? connections.lines : [];
            const id = axisId == null ? '' : String(axisId);
            const out = [];
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];
                if (!line || String(line.wallRole || '') !== 'face') continue;
                if (String(line.linkOffsetFromLineId) !== id) continue;
                const p1 = line.p1 || {};
                const p2 = line.p2 || {};
                const x1 = toNum(p1.xMm != null ? p1.xMm : p1.x);
                const z1 = toNum(p1.zMm != null ? p1.zMm : p1.z);
                const x2 = toNum(p2.xMm != null ? p2.xMm : p2.x);
                const z2 = toNum(p2.zMm != null ? p2.zMm : p2.z);
                if (x1 == null || z1 == null || x2 == null || z2 == null) continue;
                let lengthMm = toNum(line.lengthMm);
                if (lengthMm == null) {
                    const dx = x2 - x1;
                    const dz = z2 - z1;
                    lengthMm = Math.sqrt((dx * dx) + (dz * dz));
                }
                out.push({
                    side: Number(line.numberWallFaceSideSign) < 0 ? -1 : 1,
                    lengthMm: lengthMm,
                    x1: x1,
                    z1: z1,
                    x2: x2,
                    z2: z2,
                });
            }
            return out;
        }

        function planAxisIdNearWall(connections, startX, startZ, endX, endZ, fallbackId) {
            const lines = connections && Array.isArray(connections.lines) ? connections.lines : [];
            let bestId = null;
            let best = 150 * 150;
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];
                if (!line || String(line.wallRole || '') !== 'axis') continue;
                const p1 = line.p1 || {};
                const p2 = line.p2 || {};
                const x1 = toNum(p1.xMm != null ? p1.xMm : p1.x);
                const z1 = toNum(p1.zMm != null ? p1.zMm : p1.z);
                const x2 = toNum(p2.xMm != null ? p2.xMm : p2.x);
                const z2 = toNum(p2.zMm != null ? p2.zMm : p2.z);
                if (x1 == null || z1 == null || x2 == null || z2 == null) continue;
                const same = ((startX - x1) * (startX - x1)) + ((startZ - z1) * (startZ - z1))
                    + ((endX - x2) * (endX - x2)) + ((endZ - z2) * (endZ - z2));
                const flip = ((startX - x2) * (startX - x2)) + ((startZ - z2) * (startZ - z2))
                    + ((endX - x1) * (endX - x1)) + ((endZ - z1) * (endZ - z1));
                const dist = same < flip ? same : flip;
                if (dist < best) {
                    best = dist;
                    bestId = line.id;
                }
            }
            return bestId != null ? bestId : fallbackId;
        }

        const idsDetailed = walls
            .map(function (w) {
                const id = w && w.LineId != null
                    ? String(w.LineId)
                    : (w && w.Id != null ? String(w.Id) : '');
                if (!id) return null;

                const lineId = w && w.LineId != null ? String(w.LineId) : null;
                const wallId = w && w.WallId != null ? String(w.WallId) : null;
                const geom = wallGeomById[id] || wallGeomById[lineId] || wallGeomById[wallId] || null;
                const baseAttrs = (w && w.Attributes && typeof w.Attributes === 'object')
                    ? Object.assign({}, w.Attributes)
                    : Object.assign({}, w || {});

                if (typeof window.maStlDesing2PropSpacingMm === 'function') {
                    const propSpacingMm = Number(window.maStlDesing2PropSpacingMm());
                    if (Number.isFinite(propSpacingMm) && propSpacingMm > 0) {
                        baseAttrs._PropSpacingMm = propSpacingMm;
                    }
                }

                if (geom) {
                    // Convención del backend: InicioY/FinY corresponden a Z en planta, InicioZ/FinZ a Y vertical.
                    baseAttrs.InicioX = geom.StartXmm;
                    baseAttrs.InicioY = geom.StartZmm;
                    baseAttrs.InicioZ = geom.StartYmm != null ? geom.StartYmm : 0;
                    baseAttrs.FinX = geom.EndXmm;
                    baseAttrs.FinY = geom.EndZmm;
                    baseAttrs.FinZ = geom.EndYmm != null ? geom.EndYmm : 0;

                    // Mantener unidades legacy esperadas por C#.
                    if (geom.LengthMm != null) baseAttrs._Datalong = geom.LengthMm / 1000;
                    if (geom.WidthMm != null) baseAttrs._DataWith = geom.WidthMm / 1000;
                    if (geom.HeightMm != null) baseAttrs._DataHeight = geom.HeightMm / 1000;

                    const cx = (geom.StartXmm + geom.EndXmm) * 0.5;
                    const cy = ((geom.StartYmm != null ? geom.StartYmm : 0) + (geom.EndYmm != null ? geom.EndYmm : 0)) * 0.5;
                    const cz = (geom.StartZmm + geom.EndZmm) * 0.5;
                    baseAttrs._XCoordinate = cx;
                    baseAttrs._YCoordinate = cy;
                    baseAttrs._ZCoordinate = cz;

                    baseAttrs.__Source3D = true;
                    baseAttrs.__Geom3D = {
                        id: geom.Id,
                        lineId: geom.LineId,
                        wallId: geom.WallId,
                        startXmm: geom.StartXmm,
                        startYmm: geom.StartYmm,
                        startZmm: geom.StartZmm,
                        endXmm: geom.EndXmm,
                        endYmm: geom.EndYmm,
                        endZmm: geom.EndZmm,
                        lengthMm: geom.LengthMm,
                        rawStartXmm: geom.RawStartXmm,
                        rawStartZmm: geom.RawStartZmm,
                        rawEndXmm: geom.RawEndXmm,
                        rawEndZmm: geom.RawEndZmm,
                        rawLengthMm: geom.RawLengthMm,
                        trimStartMm: geom.TrimStartMm,
                        trimEndMm: geom.TrimEndMm,
                    };
                }

                if (geom) {
                    const axisId = planAxisIdNearWall(
                        wallConnections,
                        geom.StartXmm,
                        geom.StartZmm,
                        geom.EndXmm,
                        geom.EndZmm,
                        lineId || id
                    );
                    const cornerFaces = cornerFacesForAxis(wallConnections, axisId);
                    if (cornerFaces.length) {
                        baseAttrs.CornerFaces = cornerFaces;
                    }
                }

                return {
                    Id: id,
                    LineId: lineId,
                    WallGroupId: w && w.WallGroupId != null ? String(w.WallGroupId) : null,
                    Attributes: baseAttrs,
                };
            })
            .filter(Boolean);

        return { wallGeom: wallGeom, idsDetailed: idsDetailed };
    }

    /**
     * Asistente IA: encofrado de UN muro sin pintar ni tocar la escena ni el último encofrado.
     * Envía al mismo endpoint de «Encofrar» (GetWallsAtk-60, con Preview = true para que el servidor no
     * pise el JSON de depuración) el muro y sus vecinos hasta dos uniones de distancia (L, T, X), solo
     * como contexto de las esquinas, y se queda con las piezas cuyo IdWall es el del muro.
     * Comprobado en el banco .NET (126 muros de los casos de regresión): mismo recuento que el cálculo
     * de todo el diseño. El muro curvo va solo (no tiene uniones).
     * No hace los arreglos previos de «Encofrar» (pasar parejas de líneas a muro, fusionar ejes
     * colineales y guardarlos): si el dibujo los necesita, la vista previa puede diferir del Encofrar real.
     * @param {Array<string|number>} keys claves del muro (como maStlWallAiFormworkAccess)
     * @param {{p1:{x:number,z:number},p2:{x:number,z:number}}|null} axisMm eje (respaldo si no casa ninguna clave)
     * @param {{ attrs?: object }} [opts] atributos que se cambian SOLO en esta petición (p. ej. _PanelStock)
     * @returns {Promise<{ ok: boolean, message?: string, idWall?: string, elements?: object[], anchors?: object[],
     *          notes?: object[]|null, contextWalls?: number }>}
     */
    function previewWallFormworkAtk60(keys, axisMm, opts) {
        const options = opts && typeof opts === 'object' ? opts : {};
        const btn = document.getElementById('ma-stl-mode-formwork');
        const url = btn ? btn.getAttribute('data-ma-formwork-url-atk60') : '';
        if (!url) return Promise.resolve({ ok: false, message: 'no-url' });
        const pick = function (fn) { return typeof fn === 'function' ? (fn() || []) : []; };
        const isSpecial = typeof window.maStlDesing2WallIsSpecial === 'function'
            ? window.maStlDesing2WallIsSpecial
            : function (w) {
                const a = w && w.Attributes ? w.Attributes : w;
                return !!(a && (a.isSpecial === true || a.IsSpecial === true || a._IsFormwork === false || a._IsFormwork === 0));
            };
        const norm = function (raw) {
            if (!raw) return null;
            const lineId = raw.LineId != null ? raw.LineId : raw.id;
            const wallGroupId = raw.WallGroupId != null ? raw.WallGroupId : raw.wallGroupId;
            const wallId = lineId != null ? lineId : (raw.Id != null ? raw.Id : (raw.wallId != null ? raw.wallId : wallGroupId));
            const attrs = raw.Attributes && typeof raw.Attributes === 'object' ? raw.Attributes : Object.assign({}, raw);
            return Object.assign({}, raw, { Id: wallId, LineId: lineId, WallGroupId: wallGroupId != null ? wallGroupId : null, Attributes: attrs });
        };
        const unique = function (list) {
            const out = [];
            const seen = Object.create(null);
            for (let i = 0; i < list.length; i++) {
                const w = norm(list[i]);
                if (!w) continue;
                const k = String(w.LineId != null ? w.LineId : w.Id);
                if (!k || seen[k]) continue;
                seen[k] = true;
                out.push(w);
            }
            return out;
        };
        let walls = unique(pick(window.maStlDesing2GetStraightWallsFromWallModelSource)).filter(function (w) { return !isSpecial(w); });
        if (!walls.length) walls = unique(pick(window.maStlDesing2GetStraightWallsFromScene)).filter(function (w) { return !isSpecial(w); });
        if (!walls.length) return Promise.resolve({ ok: false, message: 'no-walls' });
        const built = typeof window.maStlDesing2BuildWallConnectionsPayload === 'function'
            ? window.maStlDesing2BuildWallConnectionsPayload()
            : null;
        const items = buildAtk60IdsDetailed(walls, built && built.payload ? built.payload : null).idsDetailed;

        const num = function (v) { const n = Number(v); return Number.isFinite(n) ? n : null; };
        const segOf = function (it) {
            const a = it && it.Attributes ? it.Attributes : {};
            const s = [num(a.InicioX), num(a.InicioY), num(a.FinX), num(a.FinY)];
            return s.every(function (v) { return v != null; }) ? s : null;
        };
        const isCurved = function (it) { return !!(it && it.Attributes && it.Attributes._TypeMesh === 'MuroCurvo'); };
        const keyList = (Array.isArray(keys) ? keys : []).filter(function (k) { return k != null && k !== ''; }).map(String);
        let target = -1;
        for (let k = 0; k < keyList.length && target < 0; k++) {
            for (let i = 0; i < items.length; i++) {
                const it = items[i];
                const a = it.Attributes || {};
                if ([it.Id, it.LineId, a._idObject].some(function (v) { return v != null && String(v) === keyList[k]; })) {
                    target = i;
                    break;
                }
            }
        }
        if (target < 0 && axisMm && axisMm.p1 && axisMm.p2) {
            const ax = num(axisMm.p1.x), az = num(axisMm.p1.z), bx = num(axisMm.p2.x), bz = num(axisMm.p2.z);
            let best = 25 * 25;
            for (let i = 0; i < items.length; i++) {
                const s = segOf(items[i]);
                if (!s || ax == null) continue;
                const same = Math.pow(s[0] - ax, 2) + Math.pow(s[1] - az, 2) + Math.pow(s[2] - bx, 2) + Math.pow(s[3] - bz, 2);
                const flip = Math.pow(s[0] - bx, 2) + Math.pow(s[1] - bz, 2) + Math.pow(s[2] - ax, 2) + Math.pow(s[3] - az, 2);
                const d = Math.min(same, flip);
                if (d < best) { best = d; target = i; }
            }
        }
        if (target < 0) return Promise.resolve({ ok: false, message: 'no-target' });

        const pointSeg = function (px, pz, s) {
            const dx = s[2] - s[0], dz = s[3] - s[1];
            const l2 = dx * dx + dz * dz;
            let t = l2 < 1e-9 ? 0 : ((px - s[0]) * dx + (pz - s[1]) * dz) / l2;
            t = Math.max(0, Math.min(1, t));
            return Math.hypot(px - s[0] - t * dx, pz - s[1] - t * dz);
        };
        const touch = function (s1, s2) {
            if (!s1 || !s2) return false;
            const tol = 10;
            return pointSeg(s1[0], s1[1], s2) <= tol || pointSeg(s1[2], s1[3], s2) <= tol
                || pointSeg(s2[0], s2[1], s1) <= tol || pointSeg(s2[2], s2[3], s1) <= tol;
        };
        const keep = [target];
        if (!isCurved(items[target])) {
            const segs = items.map(segOf);
            let front = [target];
            for (let ring = 0; ring < 2; ring++) {
                const next = [];
                for (let f = 0; f < front.length; f++) {
                    for (let i = 0; i < items.length; i++) {
                        if (keep.indexOf(i) >= 0 || next.indexOf(i) >= 0 || isCurved(items[i])) continue;
                        if (touch(segs[front[f]], segs[i])) next.push(i);
                    }
                }
                for (let i = 0; i < next.length; i++) keep.push(next[i]);
                front = next;
            }
        }
        keep.sort(function (x, y) { return x - y; });
        const subset = keep.map(function (i) {
            if (i !== target || !options.attrs) return items[i];
            const attrs = Object.assign({}, items[i].Attributes || {});
            Object.keys(options.attrs).forEach(function (k) {
                if (options.attrs[k] == null) delete attrs[k];
                else attrs[k] = options.attrs[k];
            });
            return Object.assign({}, items[i], { Attributes: attrs });
        });
        const t = items[target];
        const idWall = String(t.WallId != null ? t.WallId : (t.Id != null ? t.Id : t.LineId));
        const body = new URLSearchParams();
        body.set('IdsJson', JSON.stringify(subset));
        body.set('Preview', 'true');
        return fetch(url, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' },
            body: body.toString(),
        }).then(function (resp) {
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            return resp.json();
        }).then(function (resp) {
            if (!resp || resp.Exito !== true) return { ok: false, message: (resp && resp.Mensaje) || 'error' };
            const payload = resp.ElementsForThreeJs || {};
            const mine = function (x) { return x && x.IdWall != null && String(x.IdWall) === idWall; };
            return {
                ok: true,
                idWall: idWall,
                elements: (Array.isArray(payload.Elements) ? payload.Elements : []).filter(mine),
                anchors: (Array.isArray(payload.Walls) ? payload.Walls : []).filter(mine),
                /* null: el servidor publicado aún no tiene _PanelStock (falta recompilar). */
                notes: Array.isArray(resp.PanelStockNotes) ? resp.PanelStockNotes.filter(mine) : null,
                serverHasPreview: resp.Preview === true,
                contextWalls: subset.length,
                attrs: Object.assign({}, t.Attributes || {}),
            };
        });
    }

    window.maStlDesing2BuildAtk60IdsDetailed = buildAtk60IdsDetailed;
    window.maStlDesing2PreviewWallFormworkAtk60 = previewWallFormworkAtk60;

    function wireFormworkButton() {
        const btn = document.getElementById('ma-stl-mode-formwork');
            const colorBtn = document.getElementById('ma-stl-mode-formwork-color');
        if (!btn) return;
            let colorClick = false;
            let colorModeLatched = false;

        function formworkColorLatch(fromColorButton, continuing, latched) {
            if (fromColorButton) return true;
            if (continuing) return latched === true;
            return false;
        }

        function formworkAlreadyPainted() {
            if (typeof window.maStlDesing2HasFormworkPanels === 'function') {
                return window.maStlDesing2HasFormworkPanels() === true;
            }
            return false;
        }

        function phaseAskIsOpen() {
            const modal = document.getElementById('desing2FormworkPhaseModal');
            return !!(modal && modal.classList.contains('show'));
        }

        function repaintFormworkMode(colorOn) {
            colorModeLatched = colorOn === true;
            window.maStlFormworkColorMode = colorModeLatched;
            if (typeof window.maStlDesing2RepaintFormworkColors === 'function') {
                window.maStlDesing2RepaintFormworkColors();
            }
        }

        const systemToggle = document.getElementById('ma-stl-mode-system-dropdown');
        const overlayRoot = document.getElementById('ma-stl-formwork-render-overlay');
        const overlayTitle = document.getElementById('ma-stl-formwork-render-title');
        const overlayStatus = document.getElementById('ma-stl-formwork-render-status');
        const overlayEta = document.getElementById('ma-stl-formwork-render-eta');
        const overlayBar = document.getElementById('ma-stl-formwork-render-bar');
        const overlayProgress = overlayRoot
            ? overlayRoot.querySelector('.desing2-stl-render-overlay__progress')
            : null;
        let formworkBusy = false;
        let formworkTickTimer = null;
        let formworkState = null;

        function overlayAttr(name, fallback) {
            if (!overlayRoot) return fallback;
            const v = overlayRoot.getAttribute(name);
            return v != null && String(v).trim() !== '' ? String(v) : fallback;
        }

        function overlayFill(tpl, value) {
            return String(tpl || '').replace('{0}', String(value));
        }

        function formatFormworkEta(ms) {
            const almost = overlayAttr(
                'data-ma-stl-formwork-eta-almost',
                'Casi listo…'
            );
            if (!(ms > 0) || ms < 1400) return almost;
            const sec = Math.max(1, Math.ceil(ms / 1000));
            if (sec < 55) {
                return overlayFill(
                    overlayAttr('data-ma-stl-formwork-eta-seconds', 'Quedan unos {0} s'),
                    sec
                );
            }
            const min = Math.max(1, Math.round(sec / 60));
            if (min <= 1) {
                return overlayAttr('data-ma-stl-formwork-eta-minute', 'Queda 1 min');
            }
            return overlayFill(
                overlayAttr('data-ma-stl-formwork-eta-minutes', 'Quedan unos {0} min'),
                min
            );
        }

        function estimateServerMs(wallCount) {
            const n = Math.max(1, wallCount || 1);
            return 1600 + n * 420;
        }

        function stopFormworkTicker() {
            if (formworkTickTimer) {
                window.clearInterval(formworkTickTimer);
                formworkTickTimer = null;
            }
        }

        function refreshFormworkOverlay() {
            if (!overlayRoot || !formworkState) return;
            const now = Date.now();
            let remainingMs;
            let pct;
            if (formworkState.phase === 'paint' && formworkState.total > 0) {
                const done = Math.max(0, formworkState.done || 0);
                const total = formworkState.total;
                const elapsedPaint = Math.max(1, now - (formworkState.paintStartedAt || now));
                const avgMs = done > 0 ? elapsedPaint / done : 70;
                remainingMs = Math.max(500, (total - done) * avgMs);
                pct = Math.max(8, Math.min(99, Math.round((done / total) * 100)));
                if (overlayStatus) {
                    overlayStatus.textContent = overlayAttr(
                        'data-ma-stl-formwork-phase-paint',
                        'Pintando paneles…'
                    );
                }
            } else {
                const predicted = formworkState.predictedMs || estimateServerMs(formworkState.wallCount);
                const elapsed = now - formworkState.startedAt;
                remainingMs = Math.max(1100, predicted - elapsed * 0.72);
                pct = Math.max(6, Math.min(42, Math.round((elapsed / predicted) * 38)));
                if (overlayStatus) {
                    overlayStatus.textContent = overlayAttr(
                        'data-ma-stl-formwork-phase-server',
                        'Calculando módulos…'
                    );
                }
            }
            if (overlayEta) overlayEta.textContent = formatFormworkEta(remainingMs);
            if (overlayBar) overlayBar.style.width = pct + '%';
            if (overlayProgress) overlayProgress.setAttribute('aria-valuenow', String(pct));
        }

        function showFormworkOverlay(systemName, wallCount) {
            if (!overlayRoot) return;
            formworkState = {
                phase: 'server',
                startedAt: Date.now(),
                wallCount: wallCount,
                predictedMs: estimateServerMs(wallCount),
                done: 0,
                total: 0,
                paintStartedAt: 0,
            };
            const titleTpl = overlayAttr(
                'data-ma-stl-formwork-title',
                'Renderizando sistema {0}'
            );
            if (overlayTitle) overlayTitle.textContent = overlayFill(titleTpl, systemName || 'ATK-60');
            const spinner = overlayRoot.querySelector('.spinner-border');
            if (spinner) spinner.classList.remove('d-none');
            overlayRoot.classList.remove('d-none');
            overlayRoot.setAttribute('aria-hidden', 'false');
            overlayRoot.setAttribute('aria-busy', 'true');
            refreshFormworkOverlay();
            stopFormworkTicker();
            formworkTickTimer = window.setInterval(refreshFormworkOverlay, 280);
        }

        function beginFormworkPaintPhase(total) {
            if (!formworkState) return;
            formworkState.phase = 'paint';
            formworkState.total = Math.max(0, total || 0);
            formworkState.done = 0;
            formworkState.paintStartedAt = Date.now();
            refreshFormworkOverlay();
        }

        function updateFormworkPaintProgress(done, total) {
            if (!formworkState) return;
            formworkState.phase = 'paint';
            if (Number.isFinite(total)) formworkState.total = Math.max(0, total);
            if (Number.isFinite(done)) formworkState.done = Math.max(0, done);
            refreshFormworkOverlay();
        }

        function clockNow() {
            const now = new Date();
            const pad = function (n) { return n < 10 ? '0' + n : String(n); };
            return pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());
        }

        function finishHideFormworkOverlay(ok, message) {
            if (overlayRoot) {
                overlayRoot.classList.add('d-none');
                overlayRoot.setAttribute('aria-hidden', 'true');
                overlayRoot.setAttribute('aria-busy', 'false');
            }
            formworkBusy = false;
            btn.disabled = false;
            btn.classList.remove('disabled');
            document.dispatchEvent(new CustomEvent('desing2-formwork-settled', {
                detail: { ok: ok !== false, message: message || '' }
            }));
        }

        function hideFormworkOverlay(ok, message) {
            stopFormworkTicker();
            formworkState = null;
            const showing = overlayRoot && !overlayRoot.classList.contains('d-none');
            if (ok !== false && showing) {
                if (overlayBar) overlayBar.style.width = '100%';
                if (overlayProgress) overlayProgress.setAttribute('aria-valuenow', '100');
                const clock = clockNow();
                if (overlayEta) overlayEta.textContent = clock;
                if (overlayStatus) overlayStatus.textContent = clock;
                const spinner = overlayRoot.querySelector('.spinner-border');
                if (spinner) spinner.classList.add('d-none');
                overlayRoot.setAttribute('aria-busy', 'false');
                window.setTimeout(function () { finishHideFormworkOverlay(true, message); }, 1600);
                return;
            }
            if (overlayBar) overlayBar.style.width = '100%';
            finishHideFormworkOverlay(ok, message);
        }

        function settleFormworkEarly(message) {
            document.dispatchEvent(new CustomEvent('desing2-formwork-settled', {
                detail: { ok: false, message: message || '' }
            }));
        }

        let skipPhaseAsk = false;
        let selectedPhase = 0;
        let askingPhase = false;

        function phasesFromByWall(byWall) {
            const seen = {};
            Object.keys(byWall || {}).forEach(function (id) {
                const n = Number(byWall[id]);
                if (n >= 1) seen[n] = true;
            });
            return Object.keys(seen).map(Number).sort(function (a, b) { return a - b; });
        }

        function loadPhaseNumbers() {
            const plan = window.desing2PhaseStartPlan;
            const local = phasesFromByWall(plan && plan.byWall);
            if (local.length >= 2) return Promise.resolve(local);
            if (local.length === 1 && plan && plan.byWall) return Promise.resolve(local);
            const shell = document.getElementById('ma-stl-viewer-shell');
            const designId = shell ? Number(shell.getAttribute('data-ma-stl-design-id')) : 0;
            const url = btn.getAttribute('data-phase-load-url') || '';
            if (!designId || !url) return Promise.resolve(local);
            const join = url.indexOf('?') >= 0 ? '&' : '?';
            return fetch(url + join + 'designId=' + encodeURIComponent(String(designId)), {
                method: 'GET',
                headers: { Accept: 'application/json' },
                credentials: 'same-origin'
            }).then(function (res) {
                return res.ok ? res.json() : null;
            }).then(function (resp) {
                const rows = resp && (resp.Walls || resp.walls) ? (resp.Walls || resp.walls) : [];
                if (!rows.length) return local;
                const byWall = {};
                rows.forEach(function (row) {
                    const phase = Number(row.Phase != null ? row.Phase : row.phase);
                    const wallId = String(row.WallId != null ? row.WallId : (row.wallId || ''));
                    if (wallId && phase >= 1) byWall[wallId] = phase;
                });
                if (!window.desing2PhaseStartPlan) window.desing2PhaseStartPlan = {};
                window.desing2PhaseStartPlan.byWall = byWall;
                return phasesFromByWall(byWall);
            }).catch(function () { return local; });
        }

        const PHASE_OVERLAP_MM = 150;

        function jointOf(raw) {
            const text = String(raw || '').trim();
            const cut = text.indexOf(':');
            if (cut < 1) return null;
            const kind = text.slice(0, cut);
            if (kind !== 'L' && kind !== 'T' && kind !== 'Cross') return null;
            const members = text.slice(cut + 1).split('-').map(function (part) { return part.trim(); }).filter(Boolean);
            if (members.length < 2) return null;
            return { kind: kind, members: members };
        }

        function readPhaseAxes() {
            if (typeof window.maStlDesing2BuildWallExchangePayload !== 'function') return [];
            let lines = [];
            try {
                const payload = window.maStlDesing2BuildWallExchangePayload();
                lines = payload && payload.walls ? payload.walls : [];
            } catch (_err) {
                return [];
            }
            const out = [];
            lines.forEach(function (line) {
                if (!line || line.wallRole !== 'axis' || !line.p1Mm || !line.p2Mm) return;
                out.push({
                    lineId: line.id != null ? String(line.id) : '',
                    wallId: line.wallId != null ? String(line.wallId) : (line.id != null ? String(line.id) : ''),
                    conn: [line._Idconnection_1 || '', line._Idconnection_2 || ''],
                    x1: Number(line.p1Mm.x),
                    z1: Number(line.p1Mm.z),
                    x2: Number(line.p2Mm.x),
                    z2: Number(line.p2Mm.z)
                });
            });
            return out;
        }

        function phaseOfId(byWall, id) {
            if (id == null || id === '') return 0;
            const n = Number(byWall[String(id)]);
            return n >= 1 ? n : 0;
        }

        function cornerOwner(members, byWall, axes) {
            let best = 0;
            members.forEach(function (id) {
                const phase = phaseOfMember(byWall, axes, id);
                if (phase >= 1 && (best === 0 || phase < best)) best = phase;
            });
            return best;
        }

        function phaseOfMember(byWall, axes, id) {
            const direct = phaseOfId(byWall, id);
            if (direct) return direct;
            const key = String(id);
            for (let i = 0; i < axes.length; i++) {
                if (axes[i].lineId === key || axes[i].wallId === key) {
                    return phaseOfId(byWall, axes[i].wallId) || phaseOfId(byWall, axes[i].lineId);
                }
            }
            return 0;
        }

        function forgetId(bag, axes, id) {
            const key = String(id);
            delete bag[key];
            for (let i = 0; i < axes.length; i++) {
                if (axes[i].lineId !== key && axes[i].wallId !== key) continue;
                if (axes[i].lineId) delete bag[axes[i].lineId];
                if (axes[i].wallId) delete bag[axes[i].wallId];
            }
        }

        function rememberId(bag, axes, id) {
            const key = String(id);
            bag[key] = true;
            for (let i = 0; i < axes.length; i++) {
                if (axes[i].lineId !== key && axes[i].wallId !== key) continue;
                if (axes[i].lineId) bag[axes[i].lineId] = true;
                if (axes[i].wallId) bag[axes[i].wallId] = true;
            }
        }

        function phaseWallIds(phaseNo) {
            const byWall = (window.desing2PhaseStartPlan && window.desing2PhaseStartPlan.byWall) || {};
            const axes = readPhaseAxes();
            const include = Object.create(null);
            const want = Number(phaseNo);
            Object.keys(byWall).forEach(function (id) {
                if (Number(byWall[id]) === want) rememberId(include, axes, id);
            });
            return { include: include, axes: axes, byWall: byWall };
        }

        function memberInPour(id, picked) {
            const key = String(id);
            if (picked.include[key]) return true;
            for (let i = 0; i < picked.axes.length; i++) {
                const ax = picked.axes[i];
                if (ax.lineId !== key && ax.wallId !== key) continue;
                return !!(picked.include[ax.wallId] || picked.include[ax.lineId]);
            }
            return false;
        }

        function endNeighbors(ax, endIndex, picked, phaseNo) {
            const want = Number(phaseNo);
            const joint = jointOf(ax.conn[endIndex]);
            let later = false;
            let earlier = false;
            if (joint) {
                joint.members.forEach(function (id) {
                    if (String(id) === ax.wallId || String(id) === ax.lineId) return;
                    if (memberInPour(id, picked)) return;
                    const phase = phaseOfMember(picked.byWall, picked.axes, id);
                    if (phase > want) later = true;
                    else if (phase >= 1 && phase < want) earlier = true;
                });
            } else if (continuationAt(ax, endIndex === 0, picked.axes, picked.include, picked.byWall, phaseNo)) {
                later = true;
            }
            return { later: later, earlier: earlier, joint: joint };
        }

        function axisFlips(p1, p2) {
            if (!p1 || !p2) return false;
            const dx = p2.x - p1.x;
            const dz = p2.z - p1.z;
            return dx < -1e-9 || (Math.abs(dx) <= 1e-9 && dz < -1e-9);
        }

        function connectionKeyForPoint(wall, x, z) {
            const p1 = wallPoint(wall && wall.P1);
            const p2 = wallPoint(wall && wall.P2);
            const d1 = p1 ? ((p1.x - x) * (p1.x - x)) + ((p1.z - z) * (p1.z - z)) : 1e12;
            const d2 = p2 ? ((p2.x - x) * (p2.x - x)) + ((p2.z - z) * (p2.z - z)) : 1e12;
            const nearerP1 = d1 <= d2;
            if (!axisFlips(p1, p2)) return nearerP1 ? '_Idconnection_1' : '_Idconnection_2';
            return nearerP1 ? '_Idconnection_2' : '_Idconnection_1';
        }

        function clearTapeOnFreeEnd(attrs, atStart) {
            if (!attrs) return;
            if (atStart) {
                attrs._Tape_1 = '';
                attrs._ChekSolapeIni = false;
            } else {
                attrs._Tape_2 = '';
                attrs._ChekSolapeEnd = false;
            }
            attrs._Tape_0 = '';
        }

        function setConnectionAt(wall, x, z, value) {
            if (!wall || !wall.Attributes) return;
            wall.Attributes[connectionKeyForPoint(wall, x, z)] = value;
        }

        function trimPouredOverlaps(list, phaseNo, picked) {
            list.forEach(function (wall) {
                const ax = axisOfWall(wall, picked.axes);
                if (!ax || !wall.Attributes) return;
                [0, 1].forEach(function (endIndex) {
                    const near = endNeighbors(ax, endIndex, picked, phaseNo);
                    if (!near.joint || !near.earlier || near.later) return;
                    const x = endIndex === 0 ? ax.x1 : ax.x2;
                    const z = endIndex === 0 ? ax.z1 : ax.z2;
                    let hostAx = null;
                    near.joint.members.forEach(function (id) {
                        if (hostAx) return;
                        if (String(id) === ax.wallId || String(id) === ax.lineId) return;
                        const phase = phaseOfMember(picked.byWall, picked.axes, id);
                        if (phase >= 1 && phase < Number(phaseNo)) hostAx = axisByMember(picked.axes, id);
                    });
                    const skip = (hostAx ? cornerStubMm(hostAx, ax, x, z, null, wall) : (600 + PHASE_OVERLAP_MM)) - PHASE_OVERLAP_MM;
                    if (!(skip > 40)) return;
                    const p1 = wallPoint(wall.P1);
                    const p2 = wallPoint(wall.P2);
                    if (!p1 || !p2) return;
                    const d1 = ((p1.x - x) * (p1.x - x)) + ((p1.z - z) * (p1.z - z));
                    const d2 = ((p2.x - x) * (p2.x - x)) + ((p2.z - z) * (p2.z - z));
                    const atP1 = d1 <= d2;
                    const here = atP1 ? p1 : p2;
                    const other = atP1 ? p2 : p1;
                    const dx = other.x - here.x;
                    const dz = other.z - here.z;
                    const len = Math.hypot(dx, dz);
                    if (!(len > skip + 300)) return;
                    const overlapKey = connectionKeyForPoint(wall, here.x, here.z);
                    writeWallPoint(atP1 ? wall.P1 : wall.P2, here.x + (dx / len) * skip, here.z + (dz / len) * skip);
                    wall.Attributes._Datalong = (len - skip) / 1000;
                    wall.Attributes[overlapKey] = 'Overlap';
                });
            });
        }

        function releasePhaseEnds(list, phaseNo, picked) {
            list.forEach(function (wall) {
                const ax = axisOfWall(wall, picked.axes);
                if (!ax || !wall.Attributes) return;
                [0, 1].forEach(function (endIndex) {
                    if (picked.cornerEnds && (picked.cornerEnds[ax.lineId + ':' + endIndex] || picked.cornerEnds[ax.wallId + ':' + endIndex])) return;
                    const near = endNeighbors(ax, endIndex, picked, phaseNo);
                    const x = endIndex === 0 ? ax.x1 : ax.x2;
                    const z = endIndex === 0 ? ax.z1 : ax.z2;
                    if (near.earlier && !near.later) {
                        setConnectionAt(wall, x, z, 'Overlap');
                        return;
                    }
                    if (near.later && !near.joint) setConnectionAt(wall, x, z, 'Overlap');
                });
            });
        }

        function wallThicknessMm(wall) {
            const attrs = wall && wall.Attributes ? wall.Attributes : {};
            let width = Number(attrs._DataWith);
            if (Number.isFinite(width) && width > 0) {
                if (width < 20) width *= 1000;
                return width;
            }
            width = Number(attrs.ThicknessMm);
            if (Number.isFinite(width) && width > 0) return width;
            return 300;
        }

        function exteriorModuleMm(otherThicknessMm) {
            const span = otherThicknessMm + 300;
            let module = 300;
            const steps = [300, 450, 600, 750, 900, 1050];
            for (let i = 0; i < steps.length; i++) {
                if (span > steps[i]) module = steps[i] + 150;
            }
            return module;
        }

        function dirFromVertex(ax, vx, vz) {
            const d1 = ((ax.x1 - vx) * (ax.x1 - vx)) + ((ax.z1 - vz) * (ax.z1 - vz));
            const d2 = ((ax.x2 - vx) * (ax.x2 - vx)) + ((ax.z2 - vz) * (ax.z2 - vz));
            const farX = d1 <= d2 ? ax.x2 : ax.x1;
            const farZ = d1 <= d2 ? ax.z2 : ax.z1;
            const dx = farX - vx;
            const dz = farZ - vz;
            const len = Math.hypot(dx, dz);
            if (!(len > 40)) return null;
            return { x: dx / len, z: dz / len };
        }

        function axisTrimMm(intoX, intoZ, otherX, otherZ, selfT, otherT) {
            const module = exteriorModuleMm(otherT);
            const cross = (intoX * otherZ) - (intoZ * otherX);
            if (Math.abs(cross) < 1e-9) return module;
            function planNormal(ux, uz, sign) {
                const s = sign >= 0 ? 1 : -1;
                return { x: -uz * s, z: ux * s };
            }
            const n1 = planNormal(intoX, intoZ, cross > 0 ? -1 : 1);
            const n2 = planNormal(otherX, otherZ, cross > 0 ? 1 : -1);
            const dx = (n2.x * otherT * 0.5) - (n1.x * selfT * 0.5);
            const dz = (n2.z * otherT * 0.5) - (n1.z * selfT * 0.5);
            const along = ((dx * otherZ) - (dz * otherX)) / cross;
            return Math.max(0, along + module);
        }

        function cornerStubMm(hostAx, laterAx, vx, vz, hostWall, laterWall) {
            const hostInto = dirFromVertex(hostAx, vx, vz);
            const laterInto = dirFromVertex(laterAx, vx, vz);
            const laterT = wallThicknessMm(laterWall);
            const hostT = wallThicknessMm(hostWall);
            let trim = hostT * 0.5 + 300;
            if (hostInto && laterInto) {
                trim = Math.max(trim, axisTrimMm(laterInto.x, laterInto.z, hostInto.x, hostInto.z, laterT, hostT));
            }
            return trim + PHASE_OVERLAP_MM;
        }

        function axisByMember(axes, id) {
            const key = String(id);
            for (let i = 0; i < axes.length; i++) {
                if (axes[i].lineId === key || axes[i].wallId === key) return axes[i];
            }
            return null;
        }

        function wallForAxis(pool, ax) {
            for (let i = 0; i < pool.length; i++) {
                if (axisOfWall(pool[i], [ax])) return pool[i];
            }
            return null;
        }

        function pointRecord(x, z) {
            return { x: x, y: 0, z: z, xMm: x, yMm: 0, zMm: z };
        }

        function writeAxisGeometry(wall, x1, z1, x2, z2) {
            if (!wall) return;
            if (!wall.P1) wall.P1 = {};
            if (!wall.P2) wall.P2 = {};
            writeWallPoint(wall.P1, x1, z1);
            writeWallPoint(wall.P2, x2, z2);
            if (!wall.Attributes) wall.Attributes = {};
            const attrs = wall.Attributes;
            const len = Math.hypot(x2 - x1, z2 - z1);
            attrs.InicioX = x1;
            attrs.InicioY = z1;
            attrs.InicioZ = 0;
            attrs.FinX = x2;
            attrs.FinY = z2;
            attrs.FinZ = 0;
            attrs._Datalong = len / 1000;
            attrs.p1 = pointRecord(x1, z1);
            attrs.P1 = pointRecord(x1, z1);
            attrs.p2 = pointRecord(x2, z2);
            attrs.P2 = pointRecord(x2, z2);
            if (attrs.Extra && typeof attrs.Extra === 'object') {
                attrs.Extra.p1 = pointRecord(x1, z1);
                attrs.Extra.P1 = pointRecord(x1, z1);
                attrs.Extra.p2 = pointRecord(x2, z2);
                attrs.Extra.P2 = pointRecord(x2, z2);
                attrs.Extra.InicioX = x1;
                attrs.Extra.InicioY = z1;
                attrs.Extra.FinX = x2;
                attrs.Extra.FinY = z2;
            }
        }

        function connectionAt(wall, x, z) {
            if (!wall || !wall.Attributes) return '';
            return String(wall.Attributes[connectionKeyForPoint(wall, x, z)] || '');
        }

        function snapEndTo(wall, vx, vz) {
            const p1 = wallPoint(wall && wall.P1);
            const p2 = wallPoint(wall && wall.P2);
            if (!p1 || !p2) return;
            const d1 = ((p1.x - vx) * (p1.x - vx)) + ((p1.z - vz) * (p1.z - vz));
            const d2 = ((p2.x - vx) * (p2.x - vx)) + ((p2.z - vz) * (p2.z - vz));
            const near = Math.min(d1, d2);
            if (near < 1 || near > 800 * 800) return;
            const moveP1 = d1 <= d2;
            const keep = moveP1 ? p2 : p1;
            const movedConn = connectionAt(wall, (moveP1 ? p1 : p2).x, (moveP1 ? p1 : p2).z);
            const keepConn = connectionAt(wall, keep.x, keep.z);
            if (moveP1) writeAxisGeometry(wall, vx, vz, keep.x, keep.z);
            else writeAxisGeometry(wall, keep.x, keep.z, vx, vz);
            wall.Attributes._Idconnection_1 = '';
            wall.Attributes._Idconnection_2 = '';
            if (movedConn) setConnectionAt(wall, vx, vz, movedConn);
            if (keepConn) setConnectionAt(wall, keep.x, keep.z, keepConn);
        }

        function syncAxisJoints(list, picked) {
            list.forEach(function (wall) {
                const ax = axisOfWall(wall, picked.axes);
                if (!ax || !wall.Attributes) return;
                [0, 1].forEach(function (endIndex) {
                    const raw = ax.conn[endIndex] || '';
                    if (!jointOf(raw)) return;
                    const x = endIndex === 0 ? ax.x1 : ax.x2;
                    const z = endIndex === 0 ? ax.z1 : ax.z2;
                    setConnectionAt(wall, x, z, raw);
                });
            });
        }

        function makeCornerStub(source, vx, vz, jointRaw, stubLenMm) {
            const stub = cloneFormworkWall(source);
            const p1 = wallPoint(stub.P1);
            const p2 = wallPoint(stub.P2);
            if (!p1 || !p2) return null;
            const d1 = ((p1.x - vx) * (p1.x - vx)) + ((p1.z - vz) * (p1.z - vz));
            const d2 = ((p2.x - vx) * (p2.x - vx)) + ((p2.z - vz) * (p2.z - vz));
            const far = d1 <= d2 ? p2 : p1;
            const dx = far.x - vx;
            const dz = far.z - vz;
            const len = Math.hypot(dx, dz);
            if (!(len > 40)) return null;
            const stubLen = Math.min(len, stubLenMm > 40 ? stubLenMm : (600 + PHASE_OVERLAP_MM));
            const tipX = vx + (dx / len) * stubLen;
            const tipZ = vz + (dz / len) * stubLen;
            writeAxisGeometry(stub, vx, vz, tipX, tipZ);
            if (stub.Attributes) {
                stub.Attributes._Idconnection_1 = '';
                stub.Attributes._Idconnection_2 = '';
                stub.Attributes._Tape_1 = '';
                stub.Attributes._Tape_2 = '';
                stub.Attributes._ChekSolapeIni = false;
                stub.Attributes._ChekSolapeEnd = false;
                if (jointRaw) setConnectionAt(stub, vx, vz, jointRaw);
                clearTapeOnFreeEnd(stub.Attributes, connectionKeyForPoint(stub, tipX, tipZ) === '_Idconnection_1');
            }
            const tag = String(source.LineId || source.Id || source.WallId || 'w') + '-exit';
            stub.Id = tag;
            stub.LineId = tag;
            stub.WallId = tag;
            return stub;
        }

        function addCornerStubs(list, pool, phaseNo, picked) {
            const want = Number(phaseNo);
            const seen = Object.create(null);
            picked.cornerEnds = Object.create(null);
            picked.axes.forEach(function (ax) {
                if (!picked.include[ax.wallId] && !picked.include[ax.lineId]) return;
                ax.conn.forEach(function (raw, endIndex) {
                    const joint = jointOf(raw);
                    if (!joint) return;
                    if (cornerOwner(joint.members, picked.byWall, picked.axes) !== want) return;
                    const vx = endIndex === 0 ? ax.x1 : ax.x2;
                    const vz = endIndex === 0 ? ax.z1 : ax.z2;
                    let stubbed = false;
                    joint.members.forEach(function (id) {
                        if (String(id) === ax.wallId || String(id) === ax.lineId) return;
                        if (memberInPour(id, picked)) return;
                        const phase = phaseOfMember(picked.byWall, picked.axes, id);
                        if (!(phase > want)) return;
                        const other = axisByMember(picked.axes, id);
                        if (!other) return;
                        const mark = other.lineId + '@' + Math.round(vx) + ',' + Math.round(vz);
                        if (seen[mark]) {
                            stubbed = true;
                            return;
                        }
                        const source = wallForAxis(pool, other);
                        if (!source) return;
                        const host = wallForAxis(list, ax);
                        const stubLen = cornerStubMm(ax, other, vx, vz, host, source);
                        const stub = makeCornerStub(source, vx, vz, raw, stubLen);
                        if (!stub) return;
                        seen[mark] = true;
                        stubbed = true;
                        list.push(stub);
                    });
                    if (stubbed) {
                        const host = wallForAxis(list, ax);
                        if (host) snapEndTo(host, vx, vz);
                        picked.cornerEnds[ax.lineId + ':' + endIndex] = true;
                        picked.cornerEnds[ax.wallId + ':' + endIndex] = true;
                    }
                });
            });
        }

        function sealCollinearRuns(list) {
            let changed = true;
            while (changed) {
                changed = false;
                for (let i = 0; i < list.length && !changed; i++) {
                    const a1 = wallPoint(list[i] && list[i].P1);
                    const a2 = wallPoint(list[i] && list[i].P2);
                    if (!a1 || !a2) continue;
                    const adx = a2.x - a1.x;
                    const adz = a2.z - a1.z;
                    const alen = Math.hypot(adx, adz);
                    if (!(alen > 40)) continue;
                    for (let j = i + 1; j < list.length && !changed; j++) {
                        const b1 = wallPoint(list[j] && list[j].P1);
                        const b2 = wallPoint(list[j] && list[j].P2);
                        if (!b1 || !b2) continue;
                        const bdx = b2.x - b1.x;
                        const bdz = b2.z - b1.z;
                        const blen = Math.hypot(bdx, bdz);
                        if (!(blen > 40)) continue;
                        if (Math.abs(((adx / alen) * (bdx / blen)) + ((adz / alen) * (bdz / blen))) < 0.85) continue;
                        const endsA = [a1, a2];
                        const endsB = [b1, b2];
                        let hit = null;
                        for (let ia = 0; ia < 2 && !hit; ia++) {
                            for (let ib = 0; ib < 2 && !hit; ib++) {
                                const dx = endsA[ia].x - endsB[ib].x;
                                const dz = endsA[ia].z - endsB[ib].z;
                                if ((dx * dx) + (dz * dz) > 80 * 80) continue;
                                if (jointOf(connectionAt(list[i], endsA[ia].x, endsA[ia].z))) continue;
                                if (jointOf(connectionAt(list[j], endsB[ib].x, endsB[ib].z))) continue;
                                hit = { ia: ia, ib: ib };
                            }
                        }
                        if (!hit) continue;
                        const farA = hit.ia === 0 ? a2 : a1;
                        const farB = hit.ib === 0 ? b2 : b1;
                        const connA = connectionAt(list[i], farA.x, farA.z);
                        const connB = connectionAt(list[j], farB.x, farB.z);
                        writeAxisGeometry(list[i], farA.x, farA.z, farB.x, farB.z);
                        list[i].Attributes._Idconnection_1 = '';
                        list[i].Attributes._Idconnection_2 = '';
                        if (connA) setConnectionAt(list[i], farA.x, farA.z, connA);
                        if (connB) setConnectionAt(list[i], farB.x, farB.z, connB);
                        list.splice(j, 1);
                        changed = true;
                    }
                }
            }
        }

        function segsForIds(axes, include) {
            const segs = [];
            axes.forEach(function (ax) {
                if (!include[ax.wallId] && !include[ax.lineId]) return;
                segs.push({
                    id: ax.lineId,
                    wallId: ax.wallId,
                    x1: ax.x1,
                    z1: ax.z1,
                    x2: ax.x2,
                    z2: ax.z2
                });
            });
            return segs;
        }

        function cloneFormworkWall(wall) {
            const attrs = Object.assign({}, wall && wall.Attributes ? wall.Attributes : {});
            if (attrs.Extra && typeof attrs.Extra === 'object') attrs.Extra = Object.assign({}, attrs.Extra);
            if (attrs.p1Mm && typeof attrs.p1Mm === 'object') attrs.p1Mm = Object.assign({}, attrs.p1Mm);
            if (attrs.p2Mm && typeof attrs.p2Mm === 'object') attrs.p2Mm = Object.assign({}, attrs.p2Mm);
            return Object.assign({}, wall, {
                P1: Object.assign({}, wall && wall.P1 ? wall.P1 : {}),
                P2: Object.assign({}, wall && wall.P2 ? wall.P2 : {}),
                Attributes: attrs
            });
        }

        function wallPoint(p) {
            if (!p) return null;
            const x = Number(p.xMm != null ? p.xMm : p.x);
            const z = Number(p.zMm != null ? p.zMm : p.z);
            if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
            return { x: x, z: z };
        }

        function writeWallPoint(p, x, z) {
            if (!p) return;
            p.x = x;
            p.z = z;
            if (p.xMm != null || p.zMm != null) {
                p.xMm = x;
                p.zMm = z;
            }
        }

        function axisOfWall(wall, axes) {
            const attrs = wall && wall.Attributes ? wall.Attributes : {};
            const keys = [wall && wall.LineId, wall && wall.Id, wall && wall.WallId, attrs._idObject, attrs.wallId, attrs.id];
            for (let i = 0; i < axes.length; i++) {
                const ax = axes[i];
                for (let k = 0; k < keys.length; k++) {
                    if (keys[k] != null && keys[k] !== '' && (String(keys[k]) === ax.lineId || String(keys[k]) === ax.wallId)) {
                        return ax;
                    }
                }
            }
            return null;
        }

        function continuationAt(ax, atStart, axes, include, byWall, phaseNo) {
            if (jointOf(atStart ? ax.conn[0] : ax.conn[1])) return null;
            const x = atStart ? ax.x1 : ax.x2;
            const z = atStart ? ax.z1 : ax.z2;
            const dx = ax.x2 - ax.x1;
            const dz = ax.z2 - ax.z1;
            const len = Math.hypot(dx, dz) || 1;
            const ux = dx / len;
            const uz = dz / len;
            const outX = atStart ? -ux : ux;
            const outZ = atStart ? -uz : uz;
            for (let i = 0; i < axes.length; i++) {
                const other = axes[i];
                if (!other || other.lineId === ax.lineId) continue;
                if (include[other.wallId] || include[other.lineId]) continue;
                const otherPhase = phaseOfId(byWall, other.wallId) || phaseOfId(byWall, other.lineId);
                if (!(otherPhase > Number(phaseNo))) continue;
                const d1 = ((other.x1 - x) * (other.x1 - x)) + ((other.z1 - z) * (other.z1 - z));
                const d2 = ((other.x2 - x) * (other.x2 - x)) + ((other.z2 - z) * (other.z2 - z));
                if (d1 > 80 * 80 && d2 > 80 * 80) continue;
                const intoStart = d1 <= d2;
                const odx = other.x2 - other.x1;
                const odz = other.z2 - other.z1;
                const olen = Math.hypot(odx, odz) || 1;
                const intoX = (odx / olen) * (intoStart ? 1 : -1);
                const intoZ = (odz / olen) * (intoStart ? 1 : -1);
                if ((intoX * outX) + (intoZ * outZ) < 0.85) continue;
                return { outX: outX, outZ: outZ, room: Math.hypot(odx, odz) };
            }
            return null;
        }

        function extendPhaseExits(list, phaseNo, picked) {
            list.forEach(function (wall) {
                const ax = axisOfWall(wall, picked.axes);
                if (!ax) return;
                [true, false].forEach(function (atStart) {
                    const step = continuationAt(ax, atStart, picked.axes, picked.include, picked.byWall, phaseNo);
                    if (!step || !(step.room > 40)) return;
                    const extra = Math.min(PHASE_OVERLAP_MM, step.room);
                    const target = { x: atStart ? ax.x1 : ax.x2, z: atStart ? ax.z1 : ax.z2 };
                    const p1 = wallPoint(wall.P1);
                    const p2 = wallPoint(wall.P2);
                    const d1 = p1 ? ((p1.x - target.x) * (p1.x - target.x)) + ((p1.z - target.z) * (p1.z - target.z)) : 1e12;
                    const d2 = p2 ? ((p2.x - target.x) * (p2.x - target.x)) + ((p2.z - target.z) * (p2.z - target.z)) : 1e12;
                    const point = d1 <= d2 ? wall.P1 : wall.P2;
                    const here = d1 <= d2 ? p1 : p2;
                    if (!here || !point) return;
                    writeWallPoint(point, here.x + (step.outX * extra), here.z + (step.outZ * extra));
                });
            });
        }

        function markPhaseOverlaps(list, phaseNo, picked) {
            list.forEach(function (wall) {
                const ax = axisOfWall(wall, picked.axes);
                if (!ax || !wall.Attributes) return;
                [true, false].forEach(function (atStart) {
                    const endIndex = atStart ? 0 : 1;
                    if (picked.cornerEnds && (picked.cornerEnds[ax.lineId + ':' + endIndex] || picked.cornerEnds[ax.wallId + ':' + endIndex])) return;
                    const near = endNeighbors(ax, endIndex, picked, phaseNo);
                    if (near.joint && !(near.earlier && !near.later)) return;
                    const x = atStart ? ax.x1 : ax.x2;
                    const z = atStart ? ax.z1 : ax.z2;
                    if (near.earlier && !near.later) {
                        setConnectionAt(wall, x, z, 'Overlap');
                        return;
                    }
                    for (let i = 0; i < picked.axes.length; i++) {
                        const other = picked.axes[i];
                        if (!other || other.lineId === ax.lineId) continue;
                        const otherPhase = phaseOfId(picked.byWall, other.wallId) || phaseOfId(picked.byWall, other.lineId);
                        if (!(otherPhase >= 1 && otherPhase < Number(phaseNo))) continue;
                        const d1 = ((other.x1 - x) * (other.x1 - x)) + ((other.z1 - z) * (other.z1 - z));
                        const d2 = ((other.x2 - x) * (other.x2 - x)) + ((other.z2 - z) * (other.z2 - z));
                        if (d1 > 80 * 80 && d2 > 80 * 80) continue;
                        const p1 = wallPoint(wall.P1);
                        const p2 = wallPoint(wall.P2);
                        const jd1 = p1 ? ((p1.x - x) * (p1.x - x)) + ((p1.z - z) * (p1.z - z)) : 1e12;
                        const jd2 = p2 ? ((p2.x - x) * (p2.x - x)) + ((p2.z - z) * (p2.z - z)) : 1e12;
                        const key = connectionKeyForPoint(wall, x, z);
                        const current = wall.Attributes[key];
                        if (current && jointOf(current)) return;
                        if (!current || current === 'null' || current === '0') wall.Attributes[key] = 'Overlap';
                        return;
                    }
                });
            });
        }

        function phaseSegments(phaseNo) {
            const plan = window.desing2PhaseStartPlan || {};
            const byWall = plan.byWall || {};
            const wanted = Object.create(null);
            Object.keys(byWall).forEach(function (wallId) {
                if (Number(byWall[wallId]) === Number(phaseNo)) wanted[String(wallId)] = true;
            });
            const segs = [];
            if (typeof window.maStlDesing2BuildWallExchangePayload !== 'function') return segs;
            let lines = [];
            try {
                const payload = window.maStlDesing2BuildWallExchangePayload();
                lines = payload && payload.walls ? payload.walls : [];
            } catch (_err) {
                return segs;
            }
            lines.forEach(function (line) {
                if (!line || line.wallRole !== 'axis' || !line.p1Mm || !line.p2Mm) return;
                const wid = line.wallId != null ? String(line.wallId) : String(line.id);
                const lid = line.id != null ? String(line.id) : '';
                if (!wanted[wid] && !wanted[lid]) return;
                segs.push({
                    id: lid,
                    wallId: wid,
                    x1: Number(line.p1Mm.x),
                    z1: Number(line.p1Mm.z),
                    x2: Number(line.p2Mm.x),
                    z2: Number(line.p2Mm.z)
                });
            });
            return segs;
        }

        function wallOnPhase(wall, segs) {
            if (!wall || !segs.length) return false;
            const attrs = wall.Attributes || {};
            const lineKeys = [wall.Id, wall.LineId, attrs._idObject, attrs.id];
            const wallKeys = [wall.WallId, attrs.wallId, attrs.WallId];
            for (let s = 0; s < segs.length; s++) {
                const seg = segs[s];
                for (let i = 0; i < lineKeys.length; i++) {
                    if (lineKeys[i] != null && lineKeys[i] !== '' && String(lineKeys[i]) === seg.id) return true;
                }
                for (let j = 0; j < wallKeys.length; j++) {
                    if (wallKeys[j] != null && wallKeys[j] !== '' && String(wallKeys[j]) === seg.wallId) return true;
                }
            }
            const p1 = wall.P1 || {};
            const p2 = wall.P2 || {};
            const x1 = Number(p1.xMm != null ? p1.xMm : attrs.InicioX);
            const z1 = Number(p1.zMm != null ? p1.zMm : attrs.InicioY);
            const x2 = Number(p2.xMm != null ? p2.xMm : attrs.FinX);
            const z2 = Number(p2.zMm != null ? p2.zMm : attrs.FinY);
            if (![x1, z1, x2, z2].every(function (n) { return Number.isFinite(n); })) return false;
            for (let s = 0; s < segs.length; s++) {
                const seg = segs[s];
                const same = ((x1 - seg.x1) * (x1 - seg.x1)) + ((z1 - seg.z1) * (z1 - seg.z1))
                    + ((x2 - seg.x2) * (x2 - seg.x2)) + ((z2 - seg.z2) * (z2 - seg.z2));
                const flip = ((x1 - seg.x2) * (x1 - seg.x2)) + ((z1 - seg.z2) * (z1 - seg.z2))
                    + ((x2 - seg.x1) * (x2 - seg.x1)) + ((z2 - seg.z1) * (z2 - seg.z1));
                if (Math.min(same, flip) < 500 * 500) return true;
            }
            return false;
        }

        function phaseColor(phaseNo) {
            const summary = window.desing2PhaseStartPlan && window.desing2PhaseStartPlan.phaseSummary;
            if (Array.isArray(summary)) {
                for (let i = 0; i < summary.length; i++) {
                    if (Number(summary[i].phase) === Number(phaseNo) && summary[i].color) return summary[i].color;
                }
            }
            const colors = ['#3b82f6', '#16a34a', '#d97706', '#9333ea', '#dc2626', '#0891b2'];
            return colors[(Number(phaseNo) - 1) % colors.length];
        }

        function fillPhaseLabel(phaseNo) {
            const tpl = btn.getAttribute('data-phase-label') || 'Fase {0}';
            return String(tpl).replace('{0}', String(phaseNo));
        }

        function openPhasePicker(phases, onChoose) {
            let modal = document.getElementById('desing2FormworkPhaseModal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'desing2FormworkPhaseModal';
                modal.className = 'modal fade';
                modal.tabIndex = -1;
                modal.innerHTML =
                    '<div class="modal-dialog modal-dialog-centered modal-sm">' +
                    '<div class="modal-content">' +
                    '<div class="modal-header py-2"><h6 class="modal-title mb-0"></h6>' +
                    '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>' +
                    '<div class="modal-body d-grid gap-2" data-choices></div>' +
                    '<div class="modal-footer py-2"><button type="button" class="btn btn-sm btn-outline-secondary" data-bs-dismiss="modal" data-cancel></button></div>' +
                    '</div></div>';
                document.body.appendChild(modal);
            }
            const title = modal.querySelector('.modal-title');
            const choices = modal.querySelector('[data-choices]');
            const cancel = modal.querySelector('[data-cancel]');
            if (title) title.textContent = btn.getAttribute('data-phase-ask') || '¿Qué fase quieres ver?';
            if (cancel) cancel.textContent = btn.getAttribute('data-phase-cancel') || 'Cancelar';
            choices.innerHTML = '';
            phases.forEach(function (phaseNo) {
                const choice = document.createElement('button');
                choice.type = 'button';
                choice.className = 'btn btn-outline-primary text-start';
                choice.innerHTML = '<i class="d-inline-block rounded-circle me-2" style="width:.7rem;height:.7rem;background:' +
                    phaseColor(phaseNo) + '"></i>' + fillPhaseLabel(phaseNo);
                choice.addEventListener('click', function () {
                    if (window.bootstrap && window.bootstrap.Modal) {
                        window.bootstrap.Modal.getOrCreateInstance(modal).hide();
                    }
                    onChoose(phaseNo);
                });
                choices.appendChild(choice);
            });
            if (!window.bootstrap || !window.bootstrap.Modal) {
                onChoose(phases[0]);
                return;
            }
            modal.addEventListener('hidden.bs.modal', function () {
                if (askingPhase) askingPhase = false;
            }, { once: true });
            window.bootstrap.Modal.getOrCreateInstance(modal).show();
        }

        if (colorBtn) {
                    colorBtn.addEventListener('click', function () {
                        if (askingPhase && !phaseAskIsOpen()) askingPhase = false;
                        if (formworkBusy || btn.disabled || askingPhase) return;
                        const action = typeof window.maStlFormworkModeClickAction === 'function'
                            ? window.maStlFormworkModeClickAction(formworkAlreadyPainted(), true, window.maStlFormworkColorMode === true)
                            : 'solve';
                        if (action === 'repaint-color') {
                            repaintFormworkMode(true);
                            return;
                        }
                        colorClick = true;
                        window.maStlFormworkColorMode = true;
                        btn.click();
                    });
                }

                btn.addEventListener('click', function () {
            if (askingPhase && !phaseAskIsOpen()) askingPhase = false;
            if (formworkBusy || btn.disabled || askingPhase) return;
                    const fromColorButton = colorClick;
                    colorClick = false;
                    const colorWasOn = colorModeLatched === true || window.maStlFormworkColorMode === true;
                    const action = typeof window.maStlFormworkModeClickAction === 'function'
                        ? window.maStlFormworkModeClickAction(formworkAlreadyPainted(), fromColorButton, colorWasOn)
                        : 'solve';
                    if (action === 'repaint-color' || action === 'repaint-system') {
                        repaintFormworkMode(action === 'repaint-color');
                        return;
                    }
                    colorModeLatched = formworkColorLatch(fromColorButton, skipPhaseAsk === true, colorModeLatched);
                    window.maStlFormworkColorMode = colorModeLatched;
            const selectedSystem = ((systemToggle && systemToggle.textContent) || '').trim();

            if (selectedSystem !== 'Atk-60') {
                console.warn('Sistema no soportado por ahora:', selectedSystem);
                settleFormworkEarly('Sistema no soportado.');
                return;
            }

            const atk60Url = btn.getAttribute('data-ma-formwork-url-atk60');
            if (!atk60Url) {
                console.error('No existe URL configurada para Encofrar ATK-60.');
                settleFormworkEarly('No existe URL configurada para Encofrar ATK-60.');
                return;
            }

            if (!skipPhaseAsk) {
                askingPhase = true;
                loadPhaseNumbers().then(function (phases) {
                    if (!phases || phases.length < 2) {
                        askingPhase = false;
                        skipPhaseAsk = true;
                        selectedPhase = 0;
                        btn.click();
                        return;
                    }
                    openPhasePicker(phases, function (phaseNo) {
                        askingPhase = false;
                        skipPhaseAsk = true;
                        selectedPhase = phaseNo;
                        btn.click();
                    });
                }).catch(function () {
                    askingPhase = false;
                    skipPhaseAsk = true;
                    selectedPhase = 0;
                    btn.click();
                });
                return;
            }
            skipPhaseAsk = false;
            const formPhase = selectedPhase;
            selectedPhase = 0;

            function normalizeWall(raw) {
                if (!raw) return null;
                const lineId = raw.LineId != null ? raw.LineId : raw.id;
                const wallGroupId = raw.WallGroupId != null ? raw.WallGroupId : raw.wallGroupId;
                const wallId = lineId != null
                    ? lineId
                    : (raw.Id != null ? raw.Id : (raw.wallId != null ? raw.wallId : wallGroupId));
                const attrs = raw.Attributes && typeof raw.Attributes === 'object'
                    ? raw.Attributes
                    : Object.assign({}, raw);

                return Object.assign({}, raw, {
                    Id: wallId,
                    LineId: lineId,
                    WallGroupId: wallGroupId != null ? wallGroupId : null,
                    Attributes: attrs,
                });
            }

            function mergeWallsUnique(sources) {
                const out = [];
                const seen = Object.create(null);
                for (let si = 0; si < sources.length; si++) {
                    const src = sources[si];
                    if (!Array.isArray(src)) continue;
                    for (let i = 0; i < src.length; i++) {
                        const w = normalizeWall(src[i]);
                        if (!w) continue;
                        const key = String(w.LineId != null ? w.LineId : w.Id);
                        if (!key || seen[key]) continue;
                        seen[key] = true;
                        out.push(w);
                    }
                }
                return out;
            }

            /* Dos lineas simples paralelas (<= 1,20 m) -> muro real antes de encofrar. */
            if (typeof window.maStlDesing2PersistLinePairWalls === 'function') {
                window.maStlDesing2PersistLinePairWalls('formwork-lines-to-wall');
            }
            if (typeof window.maStlDesing2MergeCollinearAxisRuns === 'function') {
                const mergedAxes = window.maStlDesing2MergeCollinearAxisRuns();
                if (mergedAxes > 0 && typeof window.maStlDesing2SaveDesignWallsToServer === 'function') {
                    window.maStlDesing2SaveDesignWallsToServer({ includePhoto: false, quiet: true }).catch(function () {});
                }
            }
            if (typeof window.maStlDesing2ReleaseEmptySpecialWalls === 'function') {
                window.maStlDesing2ReleaseEmptySpecialWalls();
            }

            const getWallsFromScene = window.maStlDesing2GetStraightWallsFromScene;
            const wallsFromScene = typeof getWallsFromScene === 'function' ? getWallsFromScene() : [];

            const getWallsForFormwork = window.maStlDesing2GetStraightWallsForFormwork;
            const wallsFromFormwork = typeof getWallsForFormwork === 'function' ? getWallsForFormwork() : [];

            const getWallsFromWallModelSource = window.maStlDesing2GetStraightWallsFromWallModelSource;
            const wallsFromWallModelSource = typeof getWallsFromWallModelSource === 'function'
                ? getWallsFromWallModelSource()
                : [];

            const buildConnections = window.maStlDesing2BuildWallConnectionsPayload;
            const builtConnections = typeof buildConnections === 'function' ? buildConnections() : null;
            const wallConnections = builtConnections && builtConnections.payload ? builtConnections.payload : null;

            // Fuente estricta: solo sólidos 3D dibujados.
            // Si no hay sólidos, no enviamos líneas 2D al backend.
            let walls = mergeWallsUnique([
                wallsFromWallModelSource,
            ]);

            if (!Array.isArray(walls)) walls = [];
            const wallIsSpecial = typeof window.maStlDesing2WallIsSpecial === 'function'
                ? window.maStlDesing2WallIsSpecial
                : function (w) {
                    const attrs = w && w.Attributes ? w.Attributes : w;
                    return !!(attrs && (attrs.isSpecial === true || attrs.IsSpecial === true
                        || attrs._IsFormwork === false || attrs._IsFormwork === 0));
                };
            walls = walls.filter(function (w) { return !wallIsSpecial(w); });
            if (!walls.length) {
                // Fallback 3D seguro: ejes de muro en escena (misma fuente del inspector de atributos).
                walls = mergeWallsUnique([wallsFromScene]).filter(function (w) { return !wallIsSpecial(w); });
                if (!walls.length) {
                    window.alert('ATK60: no hay muros 3D para encofrar (los especiales se omiten).');
                    console.error('ATK60 abortado: sin muros 3D automáticos.');
                    settleFormworkEarly('No hay muros 3D para encofrar.');
                    return;
                }
                console.warn('ATK60 fallback: usando ejes 3D de escena por wallModelSource vacío.');
            }
            /* IA «edítame el muro N»: encofrar solo ese muro. */
            if (typeof window.maStlDesing2AiFilterFormworkWalls === 'function'
                && typeof window.maStlDesing2AiFocusedWallKeys === 'function'
                && window.maStlDesing2AiFocusedWallKeys()) {
                const focused = window.maStlDesing2AiFilterFormworkWalls(walls);
                if (!focused || !focused.length) {
                    window.alert('ATK60: el muro enfocado no está entre los muros 3D a encofrar.');
                    settleFormworkEarly('El muro enfocado no tiene sólido 3D para encofrar.');
                    return;
                }
                walls = focused;
            }

            if (formPhase > 0) {
                const picked = phaseWallIds(formPhase);
                const segs = segsForIds(picked.axes, picked.include);
                // Muro curvo: no entra en las fases (no tiene conexiones); se encofra con «Todo».
                const pool = walls
                    .filter(function (w) { return !(w.Attributes && w.Attributes._TypeMesh === 'MuroCurvo'); })
                    .map(cloneFormworkWall);
                walls = pool.filter(function (w) { return wallOnPhase(w, segs.length ? segs : phaseSegments(formPhase)); });
                if (!walls.length) {
                    const none = btn.getAttribute('data-phase-none') || 'Esa fase no tiene muros para encofrar.';
                    window.alert(none);
                    settleFormworkEarly(none);
                    return;
                }
                syncAxisJoints(walls, picked);
                addCornerStubs(walls, pool, formPhase, picked);
                extendPhaseExits(walls, formPhase, picked);
                trimPouredOverlaps(walls, formPhase, picked);
                releasePhaseEnds(walls, formPhase, picked);
                markPhaseOverlaps(walls, formPhase, picked);
                sealCollinearRuns(walls);
            }

            // Flujo legacy (ayer): inserta panel GLB + marcas.
            // Se deja comentado para referencia, pero desactivado en esta fase
            // porque debemos pintar unicamente el punto inicial desde C#.
            // function insertAtk60SampleOnWalls(rawWalls) {
            //     const insertFn = window.maStlDesing2InsertAtk60SampleOnWalls;
            //     if (typeof insertFn !== 'function') {
            //         return Promise.reject(new Error('No existe API maStlDesing2InsertAtk60SampleOnWalls.'));
            //     }
            //     return insertFn(rawWalls, { clearPrevious: true });
            // }
            //
            // insertAtk60SampleOnWalls(walls)
            //     .then(function (result) {
            //         const inserted = result && result.inserted != null ? result.inserted : 0;
            //         const requested = result && result.requested != null ? result.requested : 0;
            //         console.info('GLB ATK-60 insertado:', inserted + '/' + requested);
            //     })
            //     .catch(function (err) {
            //         const msg = err && err.message ? err.message : String(err || 'Error al insertar GLB');
            //         console.error('No se pudo insertar GLB ATK-60:', msg);
            //     });

            const builtIds = buildAtk60IdsDetailed(walls, wallConnections);
            const wallGeom = builtIds.wallGeom;
            const idsDetailed = builtIds.idsDetailed;

            const geomMatchedCount = idsDetailed.reduce(function (acc, item) {
                const attrs = item && item.Attributes ? item.Attributes : null;
                return acc + (attrs && attrs.__Source3D === true ? 1 : 0);
            }, 0);
            console.info('ATK60 source3D matched walls:', geomMatchedCount + '/' + idsDetailed.length);
            const lineLikeCount = idsDetailed.reduce(function (acc, item) {
                const attrs = item && item.Attributes ? item.Attributes : null;
                const tipo = attrs && attrs.Tipo != null ? String(attrs.Tipo) : '';
                return acc + (tipo.toLowerCase() === 'line' ? 1 : 0);
            }, 0);
            console.info('ATK60 line-like payload walls:', lineLikeCount);
            console.info('ATK60 wall sources:', {
                wallModelSource: Array.isArray(wallsFromWallModelSource) ? wallsFromWallModelSource.length : 0,
                scene: Array.isArray(wallsFromScene) ? wallsFromScene.length : 0,
                formwork: Array.isArray(wallsFromFormwork) ? wallsFromFormwork.length : 0,
                merged: walls.length,
            });

            walls = idsDetailed;

            const payload = {
                id: 0,
                list: walls,
                system: selectedSystem,
                walls: walls,
                wallGeom: wallGeom,
                wallConnections: wallConnections,
                meta: {
                    generatedAtUtc: new Date().toISOString(),
                    pageUrl: window.location.href,
                    counts: {
                        scene: Array.isArray(wallsFromScene) ? wallsFromScene.length : 0,
                        formwork: Array.isArray(wallsFromFormwork) ? wallsFromFormwork.length : 0,
                        wallModelSource: Array.isArray(wallsFromWallModelSource) ? wallsFromWallModelSource.length : 0,
                        connections: wallConnections && Array.isArray(wallConnections.Nodes) ? wallConnections.Nodes.length : 0,
                        merged: walls.length,
                        geom: wallGeom.length,
                    },
                },
            };

            if (typeof window.jQuery === 'undefined' || !window.jQuery.ajax) {
                console.error('No existe jQuery.ajax disponible para encofrar.');
                settleFormworkEarly('No existe jQuery.ajax disponible para encofrar.');
                return;
            }

            formworkBusy = true;
            btn.disabled = true;
            btn.classList.add('disabled');
            showFormworkOverlay(selectedSystem === 'Atk-60' ? 'ATK-60' : (selectedSystem || 'ATK-60'), walls.length);
            const formworkEpoch = window.maStlDesing2FormworkEpoch || 0;

            window.jQuery.ajax({
                type: 'POST',
                url: atk60Url,
                dataType: 'json',
                data: {
                    IdsJson: JSON.stringify(idsDetailed),
                },
                success: function (resp) {
                    if ((window.maStlDesing2FormworkEpoch || 0) !== formworkEpoch) {
                        hideFormworkOverlay(true);
                        return;
                    }
                    if (!resp || resp.Exito !== true) {
                        console.error((resp && resp.Mensaje) || 'No se pudo iniciar Encofrar ATK-60.');
                        hideFormworkOverlay(false, (resp && resp.Mensaje) || 'No se pudo iniciar Encofrar ATK-60.');
                        return;
                    }

                    const renderAnchors = window.maStlDesing2RenderAtk60AnchorPoints;
                    const renderElements = window.maStlDesing2RenderAtk60Elements;
                    const anchorWalls = resp
                        && resp.ElementsForThreeJs
                        && Array.isArray(resp.ElementsForThreeJs.Walls)
                        ? resp.ElementsForThreeJs.Walls
                        : [];
                    const elementItems = resp
                        && resp.ElementsForThreeJs
                        && Array.isArray(resp.ElementsForThreeJs.Elements)
                        ? resp.ElementsForThreeJs.Elements
                        : [];
                    window.maStlAtk60SystemPanelColor = resp.SystemPanelColor || resp.systemPanelColor || '';

                    if (typeof renderAnchors === 'function') {
                        const result = renderAnchors(anchorWalls, { clearPrevious: true });
                        const inserted = result && result.inserted != null ? result.inserted : 0;
                        const requested = result && result.requested != null ? result.requested : 0;
                        console.info('ATK-60 puntos ancla pintados:', inserted + '/' + requested);
                    } else {
                        console.error('No existe API maStlDesing2RenderAtk60AnchorPoints.');
                    }

                    let paintDone = Promise.resolve();
                    if (typeof renderElements === 'function') {
                        beginFormworkPaintPhase(elementItems.length);
                        paintDone = renderElements(elementItems, {
                            clearPrevious: false,
                            epoch: formworkEpoch,
                            onProgress: function (info) {
                                if (!info) return;
                                updateFormworkPaintProgress(info.done, info.total);
                            },
                        })
                            .then(function (result) {
                                const inserted = result && result.inserted != null ? result.inserted : 0;
                                const requested = result && result.requested != null ? result.requested : 0;
                                console.info('ATK-60 paneles pintados:', inserted + '/' + requested);
                            })
                            .catch(function (err) {
                                const msg = err && err.message ? err.message : String(err || 'Error al pintar paneles');
                                console.error('ATK-60 error al pintar paneles:', msg);
                            });
                    } else {
                        console.error('No existe API maStlDesing2RenderAtk60Elements.');
                    }

                    const wallsReturned = Array.isArray(resp.Walls) ? resp.Walls : [];
                    console.info('Muros recibidos (' + wallsReturned.length + '):', wallsReturned);
                    paintDone.then(function () {
                        if ((window.maStlDesing2FormworkEpoch || 0) !== formworkEpoch) {
                            hideFormworkOverlay(true);
                            return;
                        }
                        repaintFormworkMode(colorModeLatched === true || window.maStlFormworkColorMode === true);
                        if (typeof window.maStlDesing2ShowPouredPhases === 'function') {
                            window.maStlDesing2ShowPouredPhases(formPhase);
                        }
                        hideFormworkOverlay(true);
                        if (Array.isArray(resp.TapeNotes) && resp.TapeNotes.length) {
                            window.alert(resp.TapeNotes.join('\n'));
                        }
                    }, function () { hideFormworkOverlay(false, 'Error al pintar paneles'); });
                },
                error: function (xhr, _status, err) {
                    const serverMsg = xhr && xhr.responseJSON && xhr.responseJSON.Mensaje;
                    console.error('Error al encofrar:', (serverMsg || (err && err.message) || 'Error HTTP'));
                    hideFormworkOverlay(false, serverMsg || (err && err.message) || 'Error HTTP');
                },
            });
        });
    }

    function wireFormworkVisibilityByMode() {
        const formworkBtn = document.getElementById('ma-stl-mode-formwork');
            const colorBtn = document.getElementById('ma-stl-mode-formwork-color');
        const wall3dBtn = document.getElementById('ma-stl-mode-wall-3d');
        const modeBar = document.getElementById('desing2-stl-mode-toolbar');
        if (!formworkBtn || !wall3dBtn || !modeBar) return;

        function isWall3dActive() {
            return wall3dBtn.classList.contains('active') || wall3dBtn.getAttribute('aria-pressed') === 'true';
        }

        function syncVisibility() {
            const formworkOn = formworkBtn.classList.contains('active')
                || formworkBtn.getAttribute('aria-pressed') === 'true';
            const colorOn = !!(colorBtn && (
                colorBtn.classList.contains('active')
                || colorBtn.getAttribute('aria-pressed') === 'true'
            ));
            const visible = isWall3dActive() || formworkOn || colorOn;
            formworkBtn.classList.toggle('d-none', !visible);
            formworkBtn.setAttribute('aria-hidden', visible ? 'false' : 'true');
                    if (colorBtn) {
                        colorBtn.classList.toggle('d-none', !visible);
                        colorBtn.setAttribute('aria-hidden', visible ? 'false' : 'true');
                    }
            if (visible) {
                formworkBtn.removeAttribute('tabindex');
                        if (colorBtn) colorBtn.removeAttribute('tabindex');
            } else {
                formworkBtn.setAttribute('tabindex', '-1');
                        if (colorBtn) colorBtn.setAttribute('tabindex', '-1');
            }
        }

        modeBar.addEventListener('click', function () {
            window.setTimeout(syncVisibility, 0);
        });

        if (typeof MutationObserver !== 'undefined') {
            const observer = new MutationObserver(syncVisibility);
            observer.observe(wall3dBtn, {
                attributes: true,
                attributeFilter: ['class', 'aria-pressed'],
            });
        }

        syncVisibility();
    }

    /** Botón IA de la barra de modos (14/11/2026): aún sin función; solo avisa «próximamente». */
    function wireIaButton() {
        const btn = document.getElementById('ma-stl-mode-ia');
        if (!btn) return;
        btn.addEventListener('click', function (ev) {
            ev.preventDefault();
            /* IA del diseño (14/11/2026): si design-ai-assistant.js ya ha enganchado el botón (visor Desing_2), él abre/cierra
               el panel «Asistente IA – Diseño»; el aviso «próximamente» queda solo si el módulo no ha cargado. */
            if (btn.getAttribute('data-ma-design-ai') === '1') return;
            const msg = btn.getAttribute('data-ma-ia-soon') || 'IA: próximamente';
            if (typeof window.maStlDesing2ShowSaveViewToast === 'function') {
                window.maStlDesing2ShowSaveViewToast(msg, false);
            }
            try {
                btn.blur();
            } catch (_ex) {
                /* ignore */
            }
        });
    }

    wireHoverLockPanel('#desing2-stl-hover-side-panel', 'desing2-stl-side-panel-collapse', '.desing2-stl-hover-side-panel__hover-zone');
    wireHoverLockPanel('#desing2-stl-hover-right-panel', 'desing2-stl-right-panel-collapse', '.desing2-stl-hover-right-panel__hover-zone');
    wireRulersFlyout();
    wireModeSystemDropdown();
    wireClientOfferOpenFromDesign();
    wireFormworkButton();
    wireFormworkVisibilityByMode();
    wireIaButton();
    wireInitialStlBoot();
})();

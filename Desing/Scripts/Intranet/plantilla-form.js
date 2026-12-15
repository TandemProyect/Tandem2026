/**
 * Comportamiento del formulario Crear / Editar Plantilla:
 *  - Sincroniza pickers de color con sus inputs HEX.
 *  - Genera la vista previa de marca (primera letra acento + resto).
 *  - Lee tamano de archivos (logo / favicon) y muestra previa.
 *
 * Las cadenas de UI vienen del objeto global window.plantillaFormDt
 * (serializado desde el .cshtml con Plantilla.* del .resx).
 */
(function ($) {
    'use strict';

    if (!$ || !$.fn) return;

    $(function () {
        var i18n = window.plantillaFormDt || {};
        var fileTooLargeLogo = i18n.fileTooLargeLogo || 'File exceeds 2 MB.';
        var fileTooLargeFavicon = i18n.fileTooLargeFavicon || 'Favicon exceeds 512 KB.';

        var $picker = $('#AttColorPicker');
        var $text = $('#AttColorText');
        var $previewBox = $('#PlantillaPreview');
        var $previewTxt = $('#PlantillaPreviewColorTxt');
        var $previewLogo = $('#PlantillaPreviewLogo');
        var $logo = $('#AttLogo');

        function applyMainColor(c) {
            $previewBox.css('background', c);
            $previewTxt.text(c);
        }

        $picker.on('input change', function () {
            $text.val(this.value);
            applyMainColor(this.value);
        });
        $text.on('input change', function () {
            var v = this.value;
            if (/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(v)) {
                $picker.val(v);
                applyMainColor(v);
            }
        });

        function syncHexPair(pickerSel, inputSel, onChanged) {
            var $p = $(pickerSel), $i = $(inputSel);
            $p.on('input change', function () {
                $i.val(this.value);
                if (typeof onChanged === 'function') { onChanged(); }
            });
            $i.on('input change', function () {
                var v = this.value;
                if (/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(v)) { $p.val(v); }
                if (typeof onChanged === 'function') { onChanged(); }
            });
        }
        syncHexPair('#AttBrandAccentPicker', '#AttBrandAccentColor', applyBrandPreview);
        syncHexPair('#AttBrandTextColorPicker', '#AttBrandTextColor', applyBrandPreview);
        syncHexPair('#AttLinkColorPicker', '#AttLinkColor', applyBrandPreview);
        syncHexPair('#AttLinkHoverColorPicker', '#AttLinkHoverColor', applyBrandPreview);
        syncHexPair('#AttActiveLinkTextColorPicker', '#AttActiveLinkTextColor', applyBrandPreview);

        function readHexOrDefault(inputSel, fallback) {
            var value = ($(inputSel).val() || '').trim();
            return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(value) ? value : fallback;
        }

        function setImportantStyle(selector, propertyName, value) {
            $(selector).each(function () {
                if (this && this.style && this.style.setProperty) {
                    this.style.setProperty(propertyName, value, 'important');
                }
            });
        }

        function applyDesing2Preview() {
            var buttonColor = readHexOrDefault('#AttDesing2ButtonColor', '#186cb7');
            var backgroundColor = readHexOrDefault('#AttDesing2BackgroundColor', '#ffffff');
            var iconColor = readHexOrDefault('#AttDesing2IconColor', '#ffffff');
            var buttonTextColor = readHexOrDefault('#AttDesing2ButtonTextColor', '#ffffff');
            var linkColor = readHexOrDefault('#AttDesing2LinkColor', '#186cb7');

            $('#desing2PreviewToolbar, #desing2PreviewTopToolbar, #desing2PreviewSideHeader, #desing2PreviewLeftToolActive').css({
                background: buttonColor,
                color: iconColor,
                borderColor: buttonColor
            });
            $('#desing2PreviewButton, #desing2PreviewBottomPrimaryBtn, #desing2PreviewSideAcceptBtn, #desing2PreviewSideTabActive, #desing2PreviewStatusTag, #desing2PreviewTopChipA').css({
                background: buttonColor,
                color: buttonTextColor,
                borderColor: buttonColor
            });
            setImportantStyle('#desing2PreviewButton, #desing2PreviewBottomPrimaryBtn, #desing2PreviewSideAcceptBtn, #desing2PreviewSideTabActive, #desing2PreviewStatusTag, #desing2PreviewTopChipA', 'color', buttonTextColor);
            setImportantStyle('#desing2PreviewButton .icon-base, #desing2PreviewBottomPrimaryBtn .icon-base, #desing2PreviewSideAcceptBtn .icon-base', 'color', buttonTextColor);
            $('#desing2PreviewTopIconBtnA, #desing2PreviewTopIconBtnB, #desing2PreviewTopIconBtnC').css({
                color: iconColor,
                borderColor: iconColor
            });
            $('#desing2PreviewTopChipB').css({
                background: 'transparent',
                color: buttonTextColor,
                borderColor: iconColor
            });

            $('#desing2PreviewCanvas, #desing2PreviewBottom, #desing2PreviewBottomViewport, #desing2PreviewStage').css('background', backgroundColor);

            $('#desing2PreviewLink, #desing2PreviewGhostBtn, #desing2PreviewBottomLink, #desing2PreviewBottomGhostBtn, #desing2PreviewSideTabInactive, #desing2PreviewCube, #desing2PreviewCameraMode, #desing2PreviewStageHint, #desing2PreviewStageChip, #desing2PreviewHudF8, #desing2PreviewHudOffset, #desing2PreviewLeftToolA, #desing2PreviewLeftToolB, #desing2PreviewLeftToolC, #desing2PreviewStatusLink, #desing2PreviewStatusLink2, #desing2PreviewStatusLink3').css({
                color: linkColor,
                borderColor: linkColor
            });
            $('#desing2PreviewSideTabInactive').css('background', 'transparent');

            $('#desing2PreviewBottomGuide').css({
                color: linkColor,
                borderColor: linkColor
            });
        }

        syncHexPair('#AttDesing2ButtonColorPicker', '#AttDesing2ButtonColor', applyDesing2Preview);
        syncHexPair('#AttDesing2BackgroundColorPicker', '#AttDesing2BackgroundColor', applyDesing2Preview);
        syncHexPair('#AttDesing2IconColorPicker', '#AttDesing2IconColor', applyDesing2Preview);
        syncHexPair('#AttDesing2ButtonTextColorPicker', '#AttDesing2ButtonTextColor', applyDesing2Preview);
        syncHexPair('#AttDesing2LinkColorPicker', '#AttDesing2LinkColor', applyDesing2Preview);

        function applyBrandPreview() {
            var full = ($('#AttBrandText').val() || 'T Desing.net').trim();
            if (!full.length) full = 'T Desing.net';
            var first = full.charAt(0);
            var rest = full.length > 1 ? full.substring(1) : '';
            $('#pvFirst').text(first).css('color', $('#AttBrandAccentColor').val() || '#f29100');
            var tc = ($('#AttBrandTextColor').val() || '').trim();
            if (!tc) {
                $('#pvRest').text(rest).attr('style', '');
            } else {
                $('#pvRest').text(rest).attr('style', 'color:' + tc + ';');
            }
        }
        $('#AttBrandText').on('input change', applyBrandPreview);
        applyBrandPreview();
        applyDesing2Preview();

        $logo.on('input change', function () {
            var v = this.value;
            if (v && v.length > 0) {
                var src = v.indexOf('http') === 0 ? v : (v.charAt(0) === '/' ? v : '/' + v);
                $previewLogo.attr('src', src);
            }
        });

        $('#logoFile').on('change', function () {
            var file = this.files && this.files[0];
            if (!file) return;
            if (file.size > 2 * 1024 * 1024) {
                alert(fileTooLargeLogo);
                this.value = '';
                return;
            }
            var reader = new FileReader();
            reader.onload = function (e) { $previewLogo.attr('src', e.target.result); };
            reader.readAsDataURL(file);
        });

        var $previewFavicon = $('#PlantillaFaviconPreview');
        $('#faviconFile').on('change', function () {
            var file = this.files && this.files[0];
            if (!file) return;
            if (file.size > 512 * 1024) {
                alert(fileTooLargeFavicon);
                this.value = '';
                return;
            }
            var reader = new FileReader();
            reader.onload = function (e) { $previewFavicon.attr('src', e.target.result); };
            reader.readAsDataURL(file);
        });

        $('#frmPlantilla').on('submit', function () {
            var tc = ($('#AttBrandTextColor').val() || '').trim();
            if (tc === '#ffffff' || tc === '#fff') {
                $('#AttBrandTextColor').val('');
            }
        });
    });
}(window.jQuery));

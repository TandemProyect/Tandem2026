/* Develop › US y Bugs: pegar capturas (Ctrl+V) en el input de ficheros y borrados lógicos por AJAX. */
(function (window, $) {
    'use strict';

    var i18n = window.developIssueI18n || {};
    var urls = window.developIssueUrls || {};

    function token() {
        return $('input[name="__RequestVerificationToken"]').first().val();
    }

    function renderPreview($input) {
        var $preview = $input.closest('form').find('.js-issue-preview').empty();
        Array.prototype.forEach.call($input[0].files || [], function (file, index) {
            if (!/^image\//.test(file.type)) return;
            var $item = $('<div class="position-relative"></div>');
            var $img = $('<img class="rounded border" style="height:90px" />').attr('src', URL.createObjectURL(file)).attr('alt', file.name);
            var $remove = $('<button type="button" class="btn btn-xs btn-danger position-absolute top-0 end-0"><i class="ri ri-close-line"></i></button>')
                .attr('title', i18n.removeFile || '')
                .on('click', function () { removeFile($input, index); });
            $preview.append($item.append($img, $remove));
        });
    }

    function setFiles($input, files) {
        var dt = new DataTransfer();
        files.forEach(function (f) { dt.items.add(f); });
        $input[0].files = dt.files;
        renderPreview($input);
    }

    function removeFile($input, index) {
        var files = Array.prototype.slice.call($input[0].files || []);
        files.splice(index, 1);
        setFiles($input, files);
    }

    $(document).on('change', '.js-issue-captures', function () { renderPreview($(this)); });

    $(document).on('paste', function (e) {
        var $input = $('.js-issue-captures').first();
        var items = (e.originalEvent.clipboardData || {}).items || [];
        if (!$input.length || typeof DataTransfer === 'undefined') return;
        var pasted = [];
        Array.prototype.forEach.call(items, function (item) {
            if (item.kind === 'file' && /^image\//.test(item.type)) {
                var blob = item.getAsFile();
                var ext = (item.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
                pasted.push(new File([blob], 'captura-' + Date.now() + '-' + pasted.length + '.' + ext, { type: item.type }));
            }
        });
        if (!pasted.length) return;
        e.preventDefault();
        setFiles($input, Array.prototype.slice.call($input[0].files || []).concat(pasted));
    });

    $(document).on('click', '.js-issue-delete', function () {
        var $row = $(this).closest('tr');
        if (!window.confirm(i18n.confirmDelete || '')) return;
        $.post(urls.deleteIssue, { id: $row.data('issue-id'), __RequestVerificationToken: token() }, function (r) {
            if (r && r.ok) {
                var dt = $.fn.dataTable && $.fn.dataTable.isDataTable('#DevelopIssuesList') ? $('#DevelopIssuesList').DataTable() : null;
                if (dt) dt.row($row).remove().draw(false); else $row.remove();
                updateTabCounts();
            } else if (r && r.message) {
                window.alert(r.message);
            }
        });
    });

    $(document).on('click', '.js-issue-detail-delete', function () {
        var $card = $(this).closest('.js-issue-detail');
        if (!window.confirm(i18n.confirmDeleteDetail || '')) return;
        $.post(urls.deleteDetail, { id: urls.issueId, detailId: $card.data('detail-id'), __RequestVerificationToken: token() }, function (r) {
            if (r && r.ok) $card.remove();
            else if (r && r.message) window.alert(r.message);
        });
    });

    /* Pestañas Todos + una por estado (TSql_DevelopIssueState). La última elegida se guarda por usuario en cookie. */
    var activeTab = 'ALL';

    function tabStates() {
        var tabs = [];
        $('.develop-issue-tabs [data-issue-tab]').each(function () { tabs.push($(this).attr('data-issue-tab')); });
        return tabs;
    }

    function tabCookieName() {
        var user = $('meta[name="dt-user"]').attr('content') || 'anon';
        return 'develop_issue_tab_' + encodeURIComponent(user);
    }

    function readTabCookie() {
        var name = tabCookieName() + '=';
        var parts = document.cookie.split(';');
        for (var i = 0; i < parts.length; i++) {
            var c = parts[i].replace(/^\s+/, '');
            if (c.indexOf(name) === 0) return decodeURIComponent(c.substring(name.length));
        }
        return '';
    }

    function writeTabCookie(value) {
        document.cookie = tabCookieName() + '=' + encodeURIComponent(value) +
            '; path=/; max-age=' + (365 * 24 * 3600) + '; SameSite=Lax';
    }

    if ($.fn.dataTable) {
        $.fn.dataTable.ext.search.push(function (settings, data, dataIndex) {
            if (settings.nTable.id !== 'DevelopIssuesList' || activeTab === 'ALL') return true;
            var row = settings.aoData[dataIndex];
            var state = row && row.nTr ? $(row.nTr).attr('data-issue-state') : '';
            return state === activeTab;
        });
    }

    function applyTab(tab, save) {
        if (tabStates().indexOf(tab) < 0) tab = 'ALL';
        activeTab = tab;
        $('.develop-issue-tabs [data-issue-tab]').each(function () {
            $(this).toggleClass('active', $(this).attr('data-issue-tab') === tab);
        });
        if (save) writeTabCookie(tab);
        if ($.fn.dataTable && $.fn.dataTable.isDataTable('#DevelopIssuesList')) {
            $('#DevelopIssuesList').DataTable().draw();
        }
    }

    /* Nº de registros de cada pestaña, sin tener en cuenta el buscador. */
    function updateTabCounts() {
        var counts = { ALL: 0 };
        var dt = $.fn.dataTable && $.fn.dataTable.isDataTable('#DevelopIssuesList') ? $('#DevelopIssuesList').DataTable() : null;
        var rows = dt ? dt.rows().nodes().toArray() : $('#DevelopIssuesList tbody tr[data-issue-state]').toArray();
        rows.forEach(function (tr) {
            var state = $(tr).attr('data-issue-state');
            counts.ALL++;
            counts[state] = (counts[state] || 0) + 1;
        });
        $('.develop-issue-tabs [data-issue-tab]').each(function () {
            $(this).find('.js-issue-tab-count').text(counts[$(this).attr('data-issue-tab')] || 0);
        });
    }

    $(document).on('click', '.develop-issue-tabs [data-issue-tab]', function () {
        applyTab($(this).attr('data-issue-tab'), true);
    });

    /* Chat de la ficha: abre en el último mensaje; Ctrl+Intro envía. */
    $(function () {
        var chat = $('.js-issue-chat')[0];
        if (chat) chat.scrollTop = chat.scrollHeight;
    });

    $(document).on('keydown', '.js-issue-chat-text', function (e) {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            $(this).closest('form').trigger('submit');
        }
    });

    $(document).on('submit', '#developIssueDetailForm', function () {
        $(this).find('[type="submit"]').prop('disabled', true);
    });

    /* Toast de Bootstrap 5 (abajo a la derecha). Sobrevive a la recarga por sessionStorage. */
    var toastKey = 'develop_issue_toast';

    function showToast(message, isError) {
        if (!message) return;
        if (!window.bootstrap || !window.bootstrap.Toast) { if (isError) window.alert(message); return; }
        var $box = $('#developIssueToasts');
        if (!$box.length) {
            $box = $('<div id="developIssueToasts" class="toast-container position-fixed bottom-0 end-0 p-3" style="z-index:1100"></div>').appendTo('body');
        }
        var $toast = $('<div class="toast align-items-center border-0" role="status" aria-live="polite" aria-atomic="true">' +
            '<div class="d-flex"><div class="toast-body"></div>' +
            '<button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div></div>')
            .addClass(isError ? 'text-bg-danger' : 'text-bg-success');
        $toast.find('.toast-body').text(message);
        $box.append($toast);
        $toast.on('hidden.bs.toast', function () { $toast.remove(); });
        new window.bootstrap.Toast($toast[0], { delay: isError ? 6000 : 3500 }).show();
    }

    function toastAfterReload(message) {
        try { window.sessionStorage.setItem(toastKey, message); } catch (e) { /* sin storage: no hay toast */ }
        window.location.reload();
    }

    $(function () {
        var pending = null;
        try { pending = window.sessionStorage.getItem(toastKey); window.sessionStorage.removeItem(toastKey); } catch (e) { pending = null; }
        if (pending) showToast(pending, false);
    });

    /* Cambio de estado desde el desplegable (lista y ficha): se guarda, se avisa con un toast y se recarga la página. */
    $(document).on('change', '.js-issue-state', function () {
        var $sel = $(this);
        var previous = $sel.attr('data-v');
        $sel.prop('disabled', true);
        $.post(urls.setState, { id: $sel.data('issue-id'), state: $sel.val(), __RequestVerificationToken: token() })
            .done(function (r) {
                if (!r || !r.ok) {
                    $sel.val(previous).prop('disabled', false);
                    showToast((r && r.message) || i18n.stateError, true);
                    return;
                }
                toastAfterReload((i18n.stateChanged || '{0}').replace('{0}', r.text || r.state));
            })
            .fail(function () {
                $sel.val(previous).prop('disabled', false);
                showToast(i18n.stateError, true);
            });
    });

    $(function () {
        if ($('.develop-issue-tabs').length) applyTab(readTabCookie() || 'ALL', false);
    });
}(window, window.jQuery));

(function () {
    'use strict';

    var session = readSession();
    var identity = String(session.identity || session.userName || '').toLowerCase().replace(/[\s_-]/g, '');
    if (session.accountType !== 'IT Support' && identity.indexOf('itkreezby') !== 0) {
        window.location.replace('../auth/log_in.html');
        return;
    }

    var store = window.KreezbyIssueReports;
    var form = document.getElementById('incident-form');
    var dialog = document.getElementById('report-dialog');
    var tbody = document.getElementById('incident-tbody');
    var empty = document.getElementById('incident-empty');
    var detail = document.getElementById('incident-detail');
    var selectedId = '';
    var statusFilter = '';
    var priorityFilter = '';
    var searchTerm = '';

    if (!store || !form || !dialog || !tbody || !detail) {
        showToast('The incident desk could not load its report service. Refresh the page and try again.', true);
        return;
    }

    function readSession() {
        try {
            var value = JSON.parse(localStorage.getItem('kreezby_session') || '{}');
            return value && typeof value === 'object' ? value : {};
        } catch (error) {
            return {};
        }
    }

    function escapeHtml(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[character];
        });
    }

    function normalizedStatus(status) {
        if (status === 'Resolved' || status === 'Closed') return 'resolved';
        if (status === 'In Progress') return 'progress';
        return 'new';
    }

    function priorityClass(priority) {
        var value = String(priority || 'Normal').toLowerCase();
        return {
            critical: 'priority-critical',
            high: 'priority-high',
            medium: 'priority-medium',
            low: 'priority-low',
            normal: 'priority-normal'
        }[value] || 'priority-normal';
    }

    function statusLabel(status) {
        return status === 'Closed' ? 'Resolved' : (status || 'New');
    }

    function reportTitle(report) {
        return report.incidentTitle || report.issueType || 'Untitled report';
    }

    function findReport(id) {
        var found = null;
        store.list().forEach(function (report) {
            if (report.id === id) found = report;
        });
        return found;
    }

    function formatDate(value, includeTime) {
        if (!value) return 'Not recorded';
        var date = new Date(value);
        if (isNaN(date.getTime())) return String(value);
        return date.toLocaleString('en-PH', includeTime
            ? { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }
            : { month: 'short', day: 'numeric', year: 'numeric' });
    }

    function renderSection(title, value) {
        if (!value) return '';
        return '<section class="detail-section"><h3>' + escapeHtml(title) + '</h3><p>' + escapeHtml(value) + '</p></section>';
    }

    function matchesSearch(report) {
        if (!searchTerm) return true;
        var searchable = [
            report.id, reportTitle(report), report.issueType, report.priority, report.status,
            report.submittedBy, report.contact, report.affectedSystem, report.description,
            report.impact, report.responseActions, report.rootCause, report.recoveryActions,
            report.evidenceReference, report.lessonsLearned
        ].join(' ').toLowerCase();
        return searchable.indexOf(searchTerm) !== -1;
    }

    function visibleReports(reports) {
        return reports.filter(function (report) {
            var statusMatch = !statusFilter || statusLabel(report.status) === statusFilter;
            var priorityMatch = !priorityFilter || String(report.priority || '').toLowerCase() === priorityFilter.toLowerCase();
            return statusMatch && priorityMatch && matchesSearch(report);
        });
    }

    function renderDetail(report) {
        if (!report) {
            detail.innerHTML = '<div class="detail-empty"><span class="detail-empty-icon" aria-hidden="true">↖</span>' +
                '<strong>Select an incident</strong><p>Choose a report from the queue to review its details and update its status.</p></div>';
            return;
        }

        var status = statusLabel(report.status);
        var priority = report.priority || 'Normal';
        var reportedAt = report.submittedAt || '';
        detail.innerHTML =
            '<div class="detail-topline"><div><span class="detail-overline">INCIDENT REPORT</span>' +
            '<h2 class="detail-id">' + escapeHtml(report.id) + '</h2>' +
            '<p class="detail-title">' + escapeHtml(reportTitle(report)) + '</p></div>' +
            '<div class="detail-actions"><button class="mini-button" type="button" data-detail-action="edit">Edit</button>' +
            '<button class="mini-button" type="button" data-detail-action="print">Print</button></div></div>' +
            '<div class="detail-pills"><span class="priority-pill ' + priorityClass(priority) + '">' + escapeHtml(priority) + '</span>' +
            '<span class="status-pill status-' + normalizedStatus(status) + '">' + escapeHtml(status) + '</span></div>' +
            '<div class="detail-facts">' +
            '<div class="detail-fact"><span>Category</span><strong>' + escapeHtml(report.issueType || 'Other') + '</strong></div>' +
            '<div class="detail-fact"><span>Reported by</span><strong>' + escapeHtml(report.submittedBy || 'Unknown') + '</strong></div>' +
            '<div class="detail-fact"><span>Detected</span><strong>' + escapeHtml(formatDate(report.detectedAt || reportedAt, true)) + '</strong></div>' +
            '<div class="detail-fact"><span>Submitted</span><strong>' + escapeHtml(formatDate(reportedAt, true)) + '</strong></div>' +
            '<div class="detail-fact"><span>Affected system</span><strong>' + escapeHtml(report.affectedSystem || (report.reference && report.reference !== '—' ? report.reference : 'Not recorded')) + '</strong></div>' +
            '<div class="detail-fact"><span>Users affected</span><strong>' + escapeHtml(report.affectedUsers || 'Not recorded') + '</strong></div>' +
            (report.detectionMethod ? '<div class="detail-fact"><span>Detection</span><strong>' + escapeHtml(report.detectionMethod) + '</strong></div>' : '') +
            (report.contact ? '<div class="detail-fact"><span>Contact</span><strong>' + escapeHtml(report.contact) + '</strong></div>' : '') +
            '</div><hr class="detail-rule">' +
            renderSection('Incident summary', report.description) +
            renderSection('Business / service impact', report.impact) +
            renderSection('Response and containment', report.responseActions || report.notes) +
            renderSection('Root cause', report.rootCause) +
            renderSection('Recovery / resolution', report.recoveryActions) +
            renderSection('Evidence and follow-up', report.evidenceReference || report.attachmentName) +
            renderSection('Lessons learned / prevention', report.lessonsLearned) +
            '<hr class="detail-rule"><label class="detail-status-label" for="detail-status">Update incident status</label>' +
            '<select class="detail-status" id="detail-status" aria-label="Update incident status">' +
            '<option value="New"' + (status === 'New' ? ' selected' : '') + '>New — needs triage</option>' +
            '<option value="In Progress"' + (status === 'In Progress' ? ' selected' : '') + '>In progress</option>' +
            '<option value="Resolved"' + (status === 'Resolved' ? ' selected' : '') + '>Resolved</option></select>';
    }

    function render() {
        var all = store.list();
        var visible = visibleReports(all);
        var counts = { New: 0, 'In Progress': 0, Resolved: 0, Critical: 0 };

        all.forEach(function (report) {
            var status = statusLabel(report.status);
            if (status === 'New') counts.New += 1;
            else if (status === 'In Progress') counts['In Progress'] += 1;
            else if (status === 'Resolved') counts.Resolved += 1;
            if (status !== 'Resolved' && String(report.priority || '').toLowerCase() === 'critical') counts.Critical += 1;
        });

        document.getElementById('stat-new').textContent = String(counts.New);
        document.getElementById('stat-progress').textContent = String(counts['In Progress']);
        document.getElementById('stat-critical').textContent = String(counts.Critical);
        document.getElementById('stat-resolved').textContent = String(counts.Resolved);
        document.getElementById('nav-open-count').textContent = String(all.length - counts.Resolved);
        document.getElementById('record-count').textContent = String(visible.length);
        document.getElementById('filter-all-count').textContent = String(all.length);

        tbody.innerHTML = visible.map(function (report) {
            var rowClass = report.id === selectedId ? 'incident-row is-selected' : 'incident-row';
            var status = statusLabel(report.status);
            var date = report.submittedAt ? formatDate(report.submittedAt, false) : 'Just now';
            return '<tr class="' + rowClass + '" data-incident-id="' + escapeHtml(report.id) + '" tabindex="0" aria-label="Open ' +
                escapeHtml(reportTitle(report)) + '">' +
                '<td><span class="incident-name">' + escapeHtml(reportTitle(report)) + '</span><span class="incident-meta">' +
                escapeHtml(report.id) + ' · ' + escapeHtml(report.issueType || 'Other') + '</span></td>' +
                '<td><span class="priority-pill ' + priorityClass(report.priority) + '">' + escapeHtml(report.priority || 'Normal') + '</span></td>' +
                '<td class="reporter-cell">' + escapeHtml(report.submittedBy || 'Unknown') + '</td>' +
                '<td><span class="status-pill status-' + normalizedStatus(status) + '">' + escapeHtml(status) + '</span></td>' +
                '<td class="date-cell">' + escapeHtml(date) + '</td></tr>';
        }).join('');

        empty.hidden = visible.length > 0;
        empty.querySelector('strong').textContent = all.length && !visible.length ? 'No matching reports' : 'No incident reports yet';
        empty.querySelector('p').textContent = all.length && !visible.length
            ? 'Try another search or clear the selected filters.'
            : 'New reports from your team will appear here. You can also create a report to document an incident.';

        var selected = null;
        visible.forEach(function (report) {
            if (report.id === selectedId) selected = report;
        });
        if (selectedId && !selected) selectedId = '';
        renderDetail(selected);
    }

    function showToast(message, isError) {
        var toast = document.getElementById('incident-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'incident-toast';
            toast.setAttribute('role', 'status');
            toast.setAttribute('aria-live', 'polite');
            toast.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:20;max-width:360px;padding:12px 16px;border-radius:8px;background:#172033;color:#fff;font:600 12px \"Segoe UI\",sans-serif;box-shadow:0 10px 32px rgba(0,0,0,.2);';
            document.body.appendChild(toast);
        }
        toast.textContent = message;
        toast.style.background = isError ? '#9a3737' : '#172033';
        toast.hidden = false;
        window.clearTimeout(toast.hideTimer);
        toast.hideTimer = window.setTimeout(function () { toast.hidden = true; }, 3200);
    }

    function getReporter() {
        var current = store.currentReporter ? store.currentReporter() : null;
        return current || {
            name: session.userName || 'IT Support',
            role: 'IT Support',
            contact: session.email || '',
            accountId: session.accountId || session.identity || ''
        };
    }

    function setSelectValue(select, value) {
        if (!value) return;
        var exists = Array.prototype.some.call(select.options, function (option) { return option.value === value; });
        if (!exists) select.add(new Option(value, value));
        select.value = value;
    }

    function setLocalDateTime(input, value) {
        var date = value ? new Date(value) : new Date();
        if (isNaN(date.getTime())) date = new Date();
        var offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
        input.value = offsetDate.toISOString().slice(0, 16);
    }

    function openReport(report) {
        form.reset();
        var now = new Date();
        setLocalDateTime(form.elements.detectedAt, report ? (report.detectedAt || report.submittedAt) : now.toISOString());
        document.getElementById('incident-id').value = report ? report.id : '';
        if (report) {
            form.elements.incidentTitle.value = report.incidentTitle || reportTitle(report);
            setSelectValue(form.elements.issueType, report.issueType || '');
            setSelectValue(form.elements.priority, report.priority || 'Medium');
            form.elements.affectedSystem.value = report.affectedSystem || report.reference || '';
            form.elements.affectedUsers.value = report.affectedUsers || '';
            form.elements.detectionMethod.value = report.detectionMethod || '';
            form.elements.description.value = report.description || '';
            form.elements.impact.value = report.impact || '';
            form.elements.responseActions.value = report.responseActions || report.notes || '';
            form.elements.rootCause.value = report.rootCause || '';
            form.elements.recoveryActions.value = report.recoveryActions || '';
            form.elements.evidenceReference.value = report.evidenceReference || report.attachmentName || '';
            form.elements.lessonsLearned.value = report.lessonsLearned || '';
        }
        document.getElementById('dialog-title').textContent = report ? 'Update incident report' : 'Report an incident';
        document.getElementById('submit-report').textContent = report ? 'Save report changes' : 'Save incident report';
        var reporter = getReporter();
        document.getElementById('form-reporter').textContent = 'Submitted by ' + reporter.name + ' · ' + reporter.role;
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
    }

    function saveReport(event) {
        event.preventDefault();
        if (!form.reportValidity()) return;

        var reporter = getReporter();
        var existingId = form.elements.id.value;
        var previous = existingId ? findReport(existingId) : null;

        var detectedAt = new Date(form.elements.detectedAt.value);
        if (isNaN(detectedAt.getTime())) {
            showToast('Enter a valid incident detection date and time.', true);
            return;
        }
        var reportData = {
            id: existingId || undefined,
            role: previous ? previous.role : 'IT Support',
            submittedBy: previous ? previous.submittedBy : reporter.name,
            accountName: previous ? previous.accountName : reporter.name,
            accountId: previous ? previous.accountId : reporter.accountId,
            contact: previous ? previous.contact : reporter.contact,
            incidentTitle: form.elements.incidentTitle.value.trim(),
            issueType: form.elements.issueType.value,
            priority: form.elements.priority.value,
            status: previous ? previous.status : 'New',
            detectedAt: detectedAt.toISOString(),
            affectedSystem: form.elements.affectedSystem.value.trim(),
            reference: form.elements.affectedSystem.value.trim(),
            affectedUsers: form.elements.affectedUsers.value,
            detectionMethod: form.elements.detectionMethod.value.trim(),
            description: form.elements.description.value.trim(),
            impact: form.elements.impact.value.trim(),
            responseActions: form.elements.responseActions.value.trim(),
            rootCause: form.elements.rootCause.value.trim(),
            recoveryActions: form.elements.recoveryActions.value.trim(),
            evidenceReference: form.elements.evidenceReference.value.trim(),
            lessonsLearned: form.elements.lessonsLearned.value.trim(),
            submittedAt: previous ? previous.submittedAt : new Date().toISOString()
        };

        try {
            var saved = existingId ? store.update(existingId, reportData) : store.add(reportData);
            if (!saved) throw new Error('The report could not be saved.');
            var persisted = findReport(saved.id);
            if (!persisted || persisted.status !== saved.status || persisted.incidentTitle !== saved.incidentTitle ||
                persisted.description !== saved.description || persisted.responseActions !== saved.responseActions) {
                throw new Error('The report could not be saved to this browser. Check storage availability and try again.');
            }
            selectedId = saved.id;
            dialog.close();
            render();
            showToast(existingId ? 'Incident report updated.' : 'Incident report submitted.');
        } catch (error) {
            showToast(error && error.message ? error.message : 'The incident report could not be saved.', true);
        }
    }

    document.getElementById('today-label').textContent = new Date().toLocaleDateString('en-PH', {
        weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'
    });
    var reporter = getReporter();
    document.getElementById('user-name').textContent = reporter.name;
    document.getElementById('user-avatar').textContent = String(reporter.name || 'IT').trim().split(/\s+/).slice(0, 2).map(function (part) {
        return part.charAt(0).toUpperCase();
    }).join('');

    document.getElementById('create-report').addEventListener('click', function () { openReport(null); });
    document.getElementById('create-report-side').addEventListener('click', function () { openReport(null); });
    document.getElementById('empty-create-report').addEventListener('click', function () { openReport(null); });
    document.getElementById('close-dialog').addEventListener('click', function () { dialog.close(); });
    document.getElementById('cancel-dialog').addEventListener('click', function () { dialog.close(); });
    form.addEventListener('submit', saveReport);
    dialog.addEventListener('click', function (event) {
        if (event.target === dialog) dialog.close();
    });

    document.getElementById('logout-button').addEventListener('click', function () {
        try { localStorage.removeItem('kreezby_session'); } catch (error) {
            showToast('Could not clear the local session. Please close this browser window.', true);
            return;
        }
        window.location.replace('../auth/log_in.html');
    });

    document.getElementById('incident-search').addEventListener('input', function (event) {
        searchTerm = event.target.value.trim().toLowerCase();
        render();
    });

    document.querySelectorAll('[data-status-filter]').forEach(function (button) {
        button.addEventListener('click', function () {
            statusFilter = button.getAttribute('data-status-filter') || '';
            priorityFilter = '';
            document.querySelectorAll('[data-status-filter]').forEach(function (filterButton) {
                filterButton.classList.toggle('is-active', filterButton === button);
            });
            render();
        });
    });

    document.querySelectorAll('[data-stat-filter]').forEach(function (button) {
        button.addEventListener('click', function () {
            var value = button.getAttribute('data-stat-filter') || '';
            priorityFilter = value === 'Critical' ? 'Critical' : '';
            statusFilter = value === 'Critical' ? '' : value;
            document.querySelectorAll('[data-status-filter]').forEach(function (filterButton) {
                filterButton.classList.toggle('is-active', filterButton.getAttribute('data-status-filter') === statusFilter && !priorityFilter);
            });
            render();
            document.getElementById('incident-list').scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    });

    tbody.addEventListener('click', function (event) {
        var row = event.target.closest('tr[data-incident-id]');
        if (!row) return;
        selectedId = row.getAttribute('data-incident-id');
        render();
    });

    tbody.addEventListener('keydown', function (event) {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        var row = event.target.closest('tr[data-incident-id]');
        if (!row) return;
        event.preventDefault();
        selectedId = row.getAttribute('data-incident-id');
        render();
    });

    detail.addEventListener('click', function (event) {
        var action = event.target.closest('[data-detail-action]');
        if (!action || !selectedId) return;
        var report = findReport(selectedId);
        if (!report) return;
        if (action.getAttribute('data-detail-action') === 'edit') openReport(report);
        else if (action.getAttribute('data-detail-action') === 'print') window.print();
    });

    detail.addEventListener('change', function (event) {
        if (event.target.id !== 'detail-status' || !selectedId) return;
        try {
            var updated = store.setStatus(selectedId, event.target.value);
            if (!updated) throw new Error('The incident could not be found.');
            var persisted = findReport(selectedId);
            if (!persisted || persisted.status !== updated.status) {
                throw new Error('The incident status could not be saved. Check storage availability and try again.');
            }
            render();
            showToast('Incident status updated.');
        } catch (error) {
            showToast(error && error.message ? error.message : 'The incident status could not be updated.', true);
        }
    });

    document.addEventListener('kreezby:remote-state', function (event) {
        var keys = event.detail && event.detail.keys || [];
        if (!keys.length || keys.indexOf(store.STORAGE_KEY) !== -1) render();
    });
    window.addEventListener('storage', function (event) {
        if (event.key === store.STORAGE_KEY) render();
    });

    render();
})();

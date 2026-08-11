/**
 * eSchool - Section Attendance Inspector Controller (viewattendence.js)
 * Purpose: Inspect section student attendance, live Present counter (X / Total), and color state badges.
 * Security: Read-only student details (No edit/delete).
 */

document.addEventListener('DOMContentLoaded', async () => {
    // -----------------------------------------------------------------------
    // 1. Session Guard & URL Parameters
    // -----------------------------------------------------------------------
    const token = localStorage.getItem('token') || sessionStorage.getItem('auth_token');
    const role = localStorage.getItem('user_role') || sessionStorage.getItem('auth_role');
    if (!token || role !== 'Administrator') {
        window.location.replace('login.html?role=Administrator');
        return;
    }
    const API_BASE = (window.location.protocol === 'file:') ? 'http://localhost:3000' : '';

    const urlParams = new URLSearchParams(window.location.search);
    const sectionId = parseInt(urlParams.get('section_id'), 10) || 1;
    let selectedDate = urlParams.get('date') || new Date().toISOString().split('T')[0];

    // Setup Date Picker
    const datePicker = document.getElementById('registerDatePicker');
    if (datePicker) {
        datePicker.value = selectedDate;
        datePicker.addEventListener('change', (e) => {
            selectedDate = e.target.value;
            loadSectionAttendance();
        });
    }

    // Refresh Button
    const refreshBtn = document.getElementById('refreshRegisterBtn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', loadSectionAttendance);
    }

    // Sign out
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('token');
            sessionStorage.removeItem('auth_token');
            sessionStorage.removeItem('auth_role');
            window.location.replace('login.html?role=Administrator');
        });
    }

    // Populate Admin Badge
    const adminBadge = document.getElementById('adminUsernameBadge');
    if (adminBadge) {
        const storedUser = localStorage.getItem('user_name') || sessionStorage.getItem('auth_user') || 'ADMINPASSAPS';
        adminBadge.textContent = `Welcome, ${storedUser}`;
    }

    // -----------------------------------------------------------------------
    // 2. Local Fallback Store
    // -----------------------------------------------------------------------
    const LOCAL_STORE = {
        getSections: () => {
            const data = localStorage.getItem('eschool_sections_cache');
            return data ? JSON.parse(data) : [];
        },
        getStudents: () => {
            const data = localStorage.getItem('eschool_students_cache');
            return data ? JSON.parse(data) : [];
        },
        getAttendanceForSection: (date, secId) => {
            const keySec = `eschool_attendance_${date}_${secId}`;
            const keyDate = `eschool_attendance_${date}`;
            
            const savedSec = JSON.parse(localStorage.getItem(keySec) || '{}');
            const savedDate = JSON.parse(localStorage.getItem(keyDate) || '{}');
            const saved = { ...savedDate, ...savedSec };
            
            const allStudents = LOCAL_STORE.getStudents();
            const sections = LOCAL_STORE.getSections();
            const sec = sections.find(s => s.section_id === secId) || { grade: 'Grade 10', section_name: 'Section A' };

            return allStudents
                .filter(st => st.section_id === secId)
                .map(st => ({
                    student_id: st.student_id,
                    roll_number: st.roll_number,
                    first_name: st.first_name,
                    father_name: st.father_name || '--',
                    surname: st.surname,
                    student_name: `${st.first_name} ${st.surname}`,
                    mobile_number: st.mobile_number || '--',
                    section_id: secId,
                    grade: sec.grade,
                    section_name: sec.section_name,
                    date: date,
                    status: saved[st.student_id] || 'unmarked'
                }));
        },
        saveAttendanceRecord: (date, secId, student_id, status) => {
            const key1 = `eschool_attendance_${date}`;
            const key2 = `eschool_attendance_${date}_${secId}`;
            
            const saved1 = JSON.parse(localStorage.getItem(key1) || '{}');
            saved1[student_id] = status;
            localStorage.setItem(key1, JSON.stringify(saved1));

            const saved2 = JSON.parse(localStorage.getItem(key2) || '{}');
            saved2[student_id] = status;
            localStorage.setItem(key2, JSON.stringify(saved2));
        }
    };

    // Generic API fetch
    async function apiFetch(endpoint, options = {}) {
        const headers = options.headers || {};
        headers['Authorization'] = `Bearer ${token}`;
        headers['Content-Type'] = 'application/json';
        options.headers = headers;

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 1000);
        options.signal = controller.signal;

        try {
            let response = await fetch(endpoint, options);
            clearTimeout(timeoutId);
            if (response.ok) return await response.json();
        } catch (err) {
            clearTimeout(timeoutId);
            if (API_BASE) {
                try {
                    const controller2 = new AbortController();
                    const timeoutId2 = setTimeout(() => controller2.abort(), 1000);
                    options.signal = controller2.signal;
                    let response2 = await fetch(`${API_BASE}${endpoint}`, options);
                    clearTimeout(timeoutId2);
                    if (response2.ok) return await response2.json();
                } catch (e) {}
            }
        }
        return { offlineFallback: true };
    }

    // XSS Sanitization
    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    // Toast Notifications
    const toastNotification = document.getElementById('toastNotification');
    const toastText = document.getElementById('toastText');
    const toastIcon = document.getElementById('toastIcon');
    let toastTimer = null;

    function showToast(message, type = 'success') {
        if (!toastNotification || !toastText) return;
        toastText.textContent = message;
        toastNotification.className = `toast-box ${type} show`;
        if (toastIcon) {
            toastIcon.textContent = type === 'success' ? 'check_circle' : 'error';
        }
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            toastNotification.classList.remove('show');
        }, 3000);
    }

    // -----------------------------------------------------------------------
    // 3. Load Section Information & Attendance
    // -----------------------------------------------------------------------
    let currentAttendanceList = [];

    async function loadSectionAttendance() {
        const tbody = document.getElementById('registerTableBody');
        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="padding: 24px; text-align: left;">
                    <div class="skeleton-box skeleton-text" style="width: 100%; height: 40px; margin-bottom: 8px;"></div>
                    <div class="skeleton-box skeleton-text" style="width: 100%; height: 40px; margin-bottom: 8px;"></div>
                    <div class="skeleton-box skeleton-text" style="width: 100%; height: 40px;"></div>
                </td>
            </tr>
        `;

        // Load section details
        const sections = LOCAL_STORE.getSections();
        const sec = sections.find(s => s.section_id === sectionId) || { grade: 'Grade 10', section_name: 'Section A' };
        
        const sectionTitle = `${sec.grade} - ${sec.section_name}`;
        document.getElementById('sectionHeaderTitle').textContent = sectionTitle;
        document.getElementById('headerSectionSubTag').textContent = `${sectionTitle} &bull; Section ID: #${sectionId}`;

        // Fetch attendance records for this section and date from PHP API
        let records = [];
        const res = await apiFetch(`/api/attendance.php?date=${selectedDate}&section_id=${sectionId}`);
        if (res && res.success && res.data && res.data.length > 0) {
            records = res.data;
        } else {
            const apiRes = await apiFetch(`/api/admin/attendance?date=${selectedDate}&section_id=${sectionId}`);
            if (apiRes && apiRes.success && apiRes.data && apiRes.data.length > 0) {
                records = apiRes.data;
            } else {
                records = LOCAL_STORE.getAttendanceForSection(selectedDate, sectionId);
            }
        }

        currentAttendanceList = records;
        renderAttendanceTable(currentAttendanceList);
        updateSummaryKPIs(currentAttendanceList);
    }

    // -----------------------------------------------------------------------
    // 4. Render Table & Summary KPIs
    // -----------------------------------------------------------------------
    function renderAttendanceTable(records) {
        const tbody = document.getElementById('registerTableBody');
        const badge = document.getElementById('totalEnrolledBadge');
        if (badge) badge.textContent = `${records.length} Enrolled`;

        if (!records || records.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="empty-state-row">
                        <span class="material-symbols-outlined" style="font-size: 32px; color: var(--text-subtle);">folder_off</span>
                        <div style="margin-top: 6px;">No student records found enrolled in this section.</div>
                    </td>
                </tr>
            `;
            return;
        }

        let html = '';
        records.forEach(r => {
            const rawStatus = (r.status || 'unmarked').toLowerCase();
            let stateClass = 'state-unmarked';
            let stateText = 'Unmarked';
            let stateIcon = 'radio_button_unchecked';

            // State styling requirements:
            // Present = Green, Absent = Red, Late = Orange, Half Day = Blue
            if (rawStatus === 'present') {
                stateClass = 'state-present';
                stateText = 'Present';
                stateIcon = 'check_circle';
            } else if (rawStatus === 'absent') {
                stateClass = 'state-absent';
                stateText = 'Absent';
                stateIcon = 'cancel';
            } else if (rawStatus === 'late' || rawStatus === 'alte') {
                stateClass = 'state-late';
                stateText = 'Late';
                stateIcon = 'schedule';
            } else if (rawStatus === 'half day' || rawStatus === 'halfday' || rawStatus === 'half-day') {
                stateClass = 'state-halfday';
                stateText = 'Half Day';
                stateIcon = 'hourglass_bottom';
            }

            html += `
                <tr data-student="${r.student_id}">
                    <td>
                        <span style="font-family: monospace; font-weight: 700; background: var(--surface-container); padding: 3px 8px; border-radius: 4px;">
                            ${escapeHtml(r.roll_number)}
                        </span>
                    </td>
                    <td>
                        <strong style="color: var(--text-main); font-size: 0.95rem;">${escapeHtml(r.first_name)} ${escapeHtml(r.surname)}</strong>
                    </td>
                    <td>${escapeHtml(r.father_name || '--')}</td>
                    <td>
                        <span style="color: var(--text-muted); font-size: 0.88rem;">${escapeHtml(r.mobile_number || '--')}</span>
                    </td>
                    <td>
                        <!-- EXACT ATTENDANCE STATE BADGE -->
                        <span class="state-badge ${stateClass}" id="badge_${r.student_id}">
                            <span class="material-symbols-outlined" style="font-size: 14px;">${stateIcon}</span>
                            <span>${escapeHtml(stateText)}</span>
                        </span>
                    </td>
                    <td>
                        <!-- QUICK STATUS ACTION BUTTONS (Read-only student details) -->
                        <div class="action-btn-group">
                            <button type="button" class="btn-status-toggle btn-present toggle-btn" data-student="${r.student_id}" data-status="present" title="Mark Present (Green)">
                                <span class="material-symbols-outlined" style="font-size: 16px;">check</span>
                            </button>
                            <button type="button" class="btn-status-toggle btn-absent toggle-btn" data-student="${r.student_id}" data-status="absent" title="Mark Absent (Red)">
                                <span class="material-symbols-outlined" style="font-size: 16px;">close</span>
                            </button>
                            <button type="button" class="btn-status-toggle btn-late toggle-btn" data-student="${r.student_id}" data-status="late" title="Mark Late (Orange)">
                                <span class="material-symbols-outlined" style="font-size: 16px;">schedule</span>
                            </button>
                            <button type="button" class="btn-status-toggle btn-halfday toggle-btn" data-student="${r.student_id}" data-status="half day" title="Mark Half Day (Blue)">
                                <span class="material-symbols-outlined" style="font-size: 16px;">hourglass_bottom</span>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        });

        tbody.innerHTML = html;
        bindToggleButtons();
    }

    function bindToggleButtons() {
        document.querySelectorAll('.toggle-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const studentId = parseInt(btn.getAttribute('data-student'), 10);
                const rawStatus = btn.getAttribute('data-status');
                const status = (rawStatus === 'alte' ? 'late' : (rawStatus === 'halfday' ? 'half day' : rawStatus));

                const payload = {
                    student_id: studentId,
                    section_id: sectionId,
                    date: selectedDate,
                    status: status,
                    records: [{
                        student_id: studentId,
                        section_id: sectionId,
                        date: selectedDate,
                        status: status
                    }]
                };

                // Backend call
                await apiFetch('/api/admin/attendance', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });

                await apiFetch('/api/attendance.php', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });

                // Update local storage
                LOCAL_STORE.saveAttendanceRecord(selectedDate, sectionId, studentId, status);

                // Update memory list
                const item = currentAttendanceList.find(s => s.student_id === studentId);
                if (item) item.status = status;

                // Update UI badge
                const badge = document.getElementById(`badge_${studentId}`);
                if (badge) {
                    let stateClass = 'state-unmarked';
                    let stateText = 'Unmarked';
                    let stateIcon = 'radio_button_unchecked';

                    if (status === 'present') {
                        stateClass = 'state-present';
                        stateText = 'Present';
                        stateIcon = 'check_circle';
                    } else if (status === 'absent') {
                        stateClass = 'state-absent';
                        stateText = 'Absent';
                        stateIcon = 'cancel';
                    } else if (status === 'late' || status === 'alte') {
                        stateClass = 'state-late';
                        stateText = 'Late';
                        stateIcon = 'schedule';
                    } else if (status === 'half day' || status === 'halfday' || status === 'half-day') {
                        stateClass = 'state-halfday';
                        stateText = 'Half Day';
                        stateIcon = 'hourglass_bottom';
                    }

                    badge.className = `state-badge ${stateClass}`;
                    badge.innerHTML = `
                        <span class="material-symbols-outlined" style="font-size: 14px;">${stateIcon}</span>
                        <span>${escapeHtml(stateText)}</span>
                    `;
                }

                // Recalculate summary KPIs
                updateSummaryKPIs(currentAttendanceList);
                showToast(`Marked ${status.toUpperCase()} for student.`);
            });
        });
    }

    // Update Summary KPI Metrics: Total Students Present ../..
    function updateSummaryKPIs(records) {
        const total = records.length;
        const presentCount = records.filter(r => (r.status || '').toLowerCase() === 'present').length;
        const absentCount = records.filter(r => (r.status || '').toLowerCase() === 'absent').length;
        const lateCount = records.filter(r => (r.status || '').toLowerCase() === 'late').length;
        const halfDayCount = records.filter(r => ['half day', 'halfday'].includes((r.status || '').toLowerCase())).length;

        const percentage = total > 0 ? Math.round((presentCount / total) * 100) : 0;

        // Metric 1: Total Students Present (../..)
        document.getElementById('kpiPresentSummary').textContent = `${presentCount} / ${total}`;
        document.getElementById('kpiPresentPercentage').textContent = `${percentage}%`;

        // Metric 2: Absent Count
        document.getElementById('kpiAbsentCount').textContent = absentCount;

        // Metric 3: Late Count
        document.getElementById('kpiLateCount').textContent = lateCount;

        // Metric 4: Half Day Count
        document.getElementById('kpiHalfDayCount').textContent = halfDayCount;
    }

    // Search Filter
    const searchInput = document.getElementById('searchStudentInput');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const query = e.target.value.toLowerCase().trim();
            const filtered = currentAttendanceList.filter(s =>
                (s.first_name && s.first_name.toLowerCase().includes(query)) ||
                (s.surname && s.surname.toLowerCase().includes(query)) ||
                (s.roll_number && s.roll_number.toLowerCase().includes(query))
            );
            renderAttendanceTable(filtered);
        });
    }

    // Initial load
    loadSectionAttendance();
});

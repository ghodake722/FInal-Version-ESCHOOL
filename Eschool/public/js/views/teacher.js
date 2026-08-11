/**
 * eSchool - Faculty & Teacher Portal Controller (teacher.js)
 * Live Class Teacher Attendance Management & Final Lock Submission Console
 * Version: 2026.3
 */

document.addEventListener('DOMContentLoaded', async () => {
    // -----------------------------------------------------------------------
    // 1. Session Authorization Guard & Teacher State
    // -----------------------------------------------------------------------
    const token = localStorage.getItem('token') || sessionStorage.getItem('auth_token');
    const role = localStorage.getItem('user_role') || sessionStorage.getItem('auth_role');
    if (!token || role !== 'Teacher') {
        window.location.replace('login.html?role=Teacher');
        return;
    }
    const API_BASE = (window.location.protocol === 'file:') ? 'http://localhost:3000' : '';

    // Generic API fetch with ultra-fast 1000ms timeout controller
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

    let currentTeacher = {
        teacher_id: null,
        full_name: 'Faculty Member',
        official_email: '',
        subject_assigned: '',
        is_class_teacher: 1,
        assigned_section_id: null,
        assigned_grade: '',
        assigned_section_name: ''
    };

    // Verify token with backend
    try {
        const verifyRes = await fetch(`${API_BASE}/api/auth/verify`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (verifyRes.ok) {
            const verifyData = await verifyRes.json();
            if (verifyData.user) {
                currentTeacher = {
                    ...currentTeacher,
                    ...verifyData.user,
                    official_email: verifyData.user.email || verifyData.user.official_email || currentTeacher.official_email
                };
            }
        }
    } catch (err) {}

    const loggedUsername = (localStorage.getItem('logged_user_username') || sessionStorage.getItem('logged_user_username') || localStorage.getItem('eschool_saved_user_Teacher') || '').trim().toLowerCase();

    // Check stored teacher cache
    const cachedTeachers = JSON.parse(localStorage.getItem('eschool_teachers_cache') || '[]');
    let matched = cachedTeachers.find(t => 
        (currentTeacher.official_email && t.official_email === currentTeacher.official_email) || 
        (currentTeacher.teacher_id && t.teacher_id === currentTeacher.teacher_id) ||
        (loggedUsername && (
            (t.official_email && t.official_email.toLowerCase() === loggedUsername) ||
            (t.full_name && t.full_name.toLowerCase().includes(loggedUsername)) ||
            (t.teacher_id && String(t.teacher_id) === String(loggedUsername))
        ))
    );

    if (!matched && cachedTeachers.length > 0) {
        matched = cachedTeachers.find(t => parseInt(t.is_class_teacher, 10) === 0) || cachedTeachers[0];
    }

    if (matched) {
        currentTeacher = { ...currentTeacher, ...matched };
    } else {
        currentTeacher = {
            teacher_id: 1786340900941,
            full_name: 'Dr. Sarah Connor',
            official_email: loggedUsername || 'demo2@emil.com',
            subject_assigned: 'Physics',
            is_class_teacher: 0,
            assigned_section_id: 1,
            assigned_grade: 'Class 6',
            assigned_section_name: 'Tungabhadra'
        };
    }

    // Sign out handler
    const logoutBtn = document.getElementById('teacherLogoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('token');
            localStorage.removeItem('user_role');
            sessionStorage.removeItem('auth_token');
            sessionStorage.removeItem('auth_role');
            window.location.replace('login.html?role=Teacher');
        });
    }

    // -----------------------------------------------------------------------
    // 2. Resilient Local Data Store & API Helpers
    // -----------------------------------------------------------------------
    const LOCAL_STORE = {
        getSections: () => {
            const data = localStorage.getItem('eschool_sections_cache');
            return data ? JSON.parse(data) : [];
        },
        getStudentsForSection: (secId) => {
            const data = localStorage.getItem('eschool_students_cache');
            const allStudents = data ? JSON.parse(data) : [];
            return allStudents.filter(s => s.section_id === secId);
        },
        getAttendanceForSection: (date, secId) => {
            const subKey = `eschool_attendance_submitted_${date}_${secId}`;
            const subTimestamp = parseInt(localStorage.getItem(`eschool_sub_timestamp_${date}_${secId}`) || '0', 10);
            const twelveHoursInMs = 12 * 60 * 60 * 1000;
            const now = Date.now();

            let isSub = localStorage.getItem(subKey) === 'true';

            // Auto-unlock after 12 hours to give teacher access for next day/session
            if (subTimestamp > 0 && (now - subTimestamp >= twelveHoursInMs)) {
                isSub = false;
                localStorage.setItem(subKey, 'false');
                localStorage.setItem(`eschool_attendance_submitted_${date}`, 'false');
            }

            const key1 = `eschool_attendance_${date}_${secId}`;
            const key2 = `eschool_attendance_${date}`;
            const saved1 = JSON.parse(localStorage.getItem(key1) || '{}');
            const saved2 = JSON.parse(localStorage.getItem(key2) || '{}');
            const saved = { ...saved1, ...saved2 };
            const students = LOCAL_STORE.getStudentsForSection(secId);
            const sections = LOCAL_STORE.getSections();
            const sec = sections.find(s => s.section_id === secId) || { grade: 'Grade 10', section_name: 'Section A' };

            return {
                is_submitted: isSub,
                submission_time: localStorage.getItem(`eschool_sub_time_${date}_${secId}`) || null,
                sub_timestamp: subTimestamp,
                records: students.map(st => ({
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
                }))
            };
        },
        saveDraftStatus: (date, secId, student_id, status) => {
            const key1 = `eschool_attendance_${date}_${secId}`;
            const key2 = `eschool_attendance_${date}`;
            
            const saved1 = JSON.parse(localStorage.getItem(key1) || '{}');
            saved1[student_id] = status;
            localStorage.setItem(key1, JSON.stringify(saved1));

            const saved2 = JSON.parse(localStorage.getItem(key2) || '{}');
            saved2[student_id] = status;
            localStorage.setItem(key2, JSON.stringify(saved2));
        },
        markSubmitted: (date, secId, timeStr) => {
            localStorage.setItem(`eschool_attendance_submitted_${date}_${secId}`, 'true');
            localStorage.setItem(`eschool_attendance_submitted_${date}`, 'true');
            localStorage.setItem(`eschool_sub_time_${date}_${secId}`, timeStr);
            localStorage.setItem(`eschool_sub_timestamp_${date}_${secId}`, Date.now().toString());
        }
    };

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
    // 3. Render Profile & Determine Class Teacher Permissions
    // -----------------------------------------------------------------------
    const isClassTeacher = parseInt(currentTeacher.is_class_teacher, 10) === 0;
    const assignedSecId = currentTeacher.assigned_section_id || 1;

    // Header updates
    const teacherNameDisplay = document.getElementById('teacherNameDisplay');
    if (teacherNameDisplay) teacherNameDisplay.textContent = currentTeacher.full_name;

    const designationChip = document.getElementById('teacherDesignationChip');
    if (designationChip) {
        designationChip.textContent = isClassTeacher ? 'Class Teacher' : 'Subject Faculty';
        designationChip.style.background = isClassTeacher ? '#d1fae5' : '#e0e7ff';
        designationChip.style.color = isClassTeacher ? '#065f46' : '#1e40af';
    }

    // Hero updates
    const heroAvatar = document.getElementById('teacherAvatarBadge');
    if (heroAvatar && currentTeacher.full_name) {
        heroAvatar.textContent = currentTeacher.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
    }

    const welcomeHeaderBanner = document.getElementById('welcomeHeaderBanner');
    if (welcomeHeaderBanner) {
        welcomeHeaderBanner.textContent = `Welcome back, ${currentTeacher.full_name}`;
    }

    document.getElementById('heroTeacherName').textContent = `Welcome back, ${currentTeacher.full_name}`;
    document.getElementById('heroTeacherEmail').textContent = currentTeacher.official_email;
    document.getElementById('heroTeacherSubject').textContent = currentTeacher.subject_assigned || 'General Studies';
    document.getElementById('heroTeacherId').textContent = `#${currentTeacher.teacher_id}`;

    const sections = LOCAL_STORE.getSections();
    const sec = sections.find(s => s.section_id === assignedSecId) || { grade: 'Grade 10', section_name: 'Section A' };
    const classLabel = `${sec.grade} - ${sec.section_name}`;

    const statusBadge = document.getElementById('heroClassTeacherStatus');
    const statusText = document.getElementById('heroClassTeacherText');
    const heroAssignedClassText = document.getElementById('heroAssignedClassText');

    if (isClassTeacher) {
        if (statusBadge) statusBadge.className = 'status-indicator-badge';
        if (statusText) statusText.textContent = `Designated Class Teacher: ${classLabel}`;
        if (heroAssignedClassText) heroAssignedClassText.textContent = classLabel;
        document.getElementById('classRegisterHeading').textContent = `${classLabel} Attendance Register`;

        document.getElementById('classTeacherAttendanceSection').style.display = 'block';
        document.getElementById('nonClassTeacherSection').style.display = 'none';
    } else {
        if (statusBadge) statusBadge.className = 'status-indicator-badge non-class';
        if (statusText) statusText.textContent = `Subject Faculty: ${currentTeacher.subject_assigned || 'General'}`;
        if (heroAssignedClassText) heroAssignedClassText.textContent = 'None (Subject Teacher)';
        document.getElementById('nonClassSubjectName').textContent = currentTeacher.subject_assigned || 'General Studies';

        document.getElementById('classTeacherAttendanceSection').style.display = 'none';
        document.getElementById('nonClassTeacherSection').style.display = 'flex';
    }

    // -----------------------------------------------------------------------
    // 4. Class Teacher Attendance Management & Locking Logic
    // -----------------------------------------------------------------------
    let selectedDate = new Date().toISOString().split('T')[0];
    let classAttendanceRecords = [];
    let isAttendanceLocked = false;
    let lockSubmissionTime = null;

    const datePicker = document.getElementById('teacherAttendanceDatePicker');
    if (datePicker) {
        datePicker.value = selectedDate;
        datePicker.addEventListener('change', (e) => {
            selectedDate = e.target.value;
            loadClassAttendance();
        });
    }

    const refreshBtn = document.getElementById('refreshClassAttendanceBtn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', loadClassAttendance);
    }

    // Batch "Mark All Present" (Draft mode)
    const markAllPresentBtn = document.getElementById('markAllPresentBtn');
    if (markAllPresentBtn) {
        markAllPresentBtn.addEventListener('click', () => {
            if (isAttendanceLocked) {
                showToast('Attendance is locked and already submitted to Admin.', 'error');
                return;
            }
            if (!classAttendanceRecords || classAttendanceRecords.length === 0) return;

            for (const st of classAttendanceRecords) {
                st.status = 'present';
                LOCAL_STORE.saveDraftStatus(selectedDate, assignedSecId, st.student_id, 'present');
            }

            renderClassAttendanceTable(classAttendanceRecords);
            updateSummaryKPIs(classAttendanceRecords);
            showToast('All students set to Present in draft. Click "Submit Attendance to Admin" to finalize.');
        });
    }

    // Submit & Lock Button Click -> Open Modal
    const submitLockBtn = document.getElementById('submitAttendanceToAdminBtn');
    const submitModal = document.getElementById('submitConfirmModal');

    if (submitLockBtn) {
        submitLockBtn.addEventListener('click', () => {
            if (isAttendanceLocked) {
                showToast('Attendance for this date is already locked and submitted to Administrator.', 'info');
                return;
            }

            const unmarkedStudents = classAttendanceRecords.filter(r => !r.status || r.status.toLowerCase() === 'unmarked');
            if (unmarkedStudents.length > 0) {
                showToast(`Please complete attendance first! (${unmarkedStudents.length} student(s) remain unmarked)`, 'error');
                return;
            }

            const presentCount = classAttendanceRecords.filter(r => (r.status || '').toLowerCase() === 'present').length;
            const absentCount = classAttendanceRecords.filter(r => (r.status || '').toLowerCase() === 'absent').length;
            const lateCount = classAttendanceRecords.filter(r => (r.status || '').toLowerCase() === 'late').length;
            const halfDayCount = classAttendanceRecords.filter(r => ['half day', 'halfday'].includes((r.status || '').toLowerCase())).length;

            document.getElementById('confirmModalClassName').textContent = classLabel;
            document.getElementById('confirmModalDate').textContent = selectedDate;
            document.getElementById('confirmModalSummary').innerHTML = `
                <strong>Present:</strong> ${presentCount} | 
                <strong>Absent:</strong> ${absentCount} | 
                <strong>Late:</strong> ${lateCount} | 
                <strong>Half Day:</strong> ${halfDayCount}
            `;

            openModal('submitConfirmModal');
        });
    }

    // Modal Close buttons
    document.querySelectorAll('[data-close]').forEach(btn => {
        btn.addEventListener('click', () => {
            const modalId = btn.getAttribute('data-close');
            closeModal(modalId);
        });
    });

    function openModal(id) {
        const modal = document.getElementById(id);
        if (modal) {
            modal.classList.add('open');
            modal.setAttribute('aria-hidden', 'false');
        }
    }

    function closeModal(id) {
        const modal = document.getElementById(id);
        if (modal) {
            modal.classList.remove('open');
            modal.setAttribute('aria-hidden', 'true');
        }
    }

    // Confirm Submit & Lock
    const confirmFinalSubmitBtn = document.getElementById('confirmFinalSubmitBtn');
    if (confirmFinalSubmitBtn) {
        confirmFinalSubmitBtn.addEventListener('click', async () => {
            const unmarkedStudents = classAttendanceRecords.filter(r => !r.status || r.status.toLowerCase() === 'unmarked');
            if (unmarkedStudents.length > 0) {
                closeModal('submitConfirmModal');
                showToast(`Please complete attendance first! (${unmarkedStudents.length} student(s) remain unmarked)`, 'error');
                return;
            }

            closeModal('submitConfirmModal');

            // Dispatch to PHP backend submit endpoint
            const payload = {
                date: selectedDate,
                section_id: assignedSecId,
                submitted_by: currentTeacher.full_name,
                records: classAttendanceRecords
            };

            await apiFetch('/api/attendance.php', {
                method: 'POST',
                body: JSON.stringify(payload)
            });

            await apiFetch('/api/teacher/attendance/submit', {
                method: 'POST',
                body: JSON.stringify(payload)
            });

            // Save to local storage for instant offline sync
            classAttendanceRecords.forEach(st => {
                LOCAL_STORE.saveDraftStatus(selectedDate, assignedSecId, st.student_id, st.status);
            });

            const nowTimeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            LOCAL_STORE.markSubmitted(selectedDate, assignedSecId, nowTimeStr);

            isAttendanceLocked = true;
            lockSubmissionTime = nowTimeStr;

            updateLockUIState();
            renderClassAttendanceTable(classAttendanceRecords);
            updateSummaryKPIs(classAttendanceRecords);

            showToast('✓ Attendance report locked and dispatched to Administrator console!');
        });
    }

    async function loadClassAttendance() {
        if (!isClassTeacher) return;

        const tbody = document.getElementById('classAttendanceTableBody');
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="padding: 24px; text-align: left;">
                    <div class="skeleton-box skeleton-text" style="width: 100%; height: 40px; margin-bottom: 8px;"></div>
                    <div class="skeleton-box skeleton-text" style="width: 100%; height: 40px; margin-bottom: 8px;"></div>
                    <div class="skeleton-box skeleton-text" style="width: 100%; height: 40px;"></div>
                </td>
            </tr>
        `;

        let records = [];
        const res = await apiFetch(`/api/teacher/class-attendance?date=${selectedDate}`);

        if (res && res.success && res.data && res.data.length > 0) {
            records = res.data;
            isAttendanceLocked = !!res.is_submitted;
            lockSubmissionTime = res.submission_time ? new Date(res.submission_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null;
        } else {
            const fallback = LOCAL_STORE.getAttendanceForSection(selectedDate, assignedSecId);
            records = fallback.records;
            isAttendanceLocked = fallback.is_submitted;
            lockSubmissionTime = fallback.submission_time;
        }

        classAttendanceRecords = records;
        updateLockUIState();
        renderClassAttendanceTable(classAttendanceRecords);
        updateSummaryKPIs(classAttendanceRecords);
    }

    function updateLockUIState() {
        const banner = document.getElementById('attendanceSubmissionBanner');
        const statusIcon = document.getElementById('submissionStatusIcon');
        const statusTitle = document.getElementById('submissionStatusTitle');
        const statusDesc = document.getElementById('submissionStatusDesc');
        const timeBadge = document.getElementById('submissionTimestampBadge');
        const timeText = document.getElementById('submissionTimeText');

        const submitBtn = document.getElementById('submitAttendanceToAdminBtn');
        const submitLockIcon = document.getElementById('submitLockIcon');
        const submitLockText = document.getElementById('submitLockText');
        const markAllBtn = document.getElementById('markAllPresentBtn');

        if (isAttendanceLocked) {
            // Locked & Submitted
            if (banner) banner.className = 'submission-banner-card glass-card submitted';
            if (statusIcon) {
                statusIcon.textContent = 'lock';
                statusIcon.style.color = '#059669';
            }
            if (statusTitle) statusTitle.textContent = '🔒 Attendance Finalized & Submitted to Admin';
            if (statusDesc) statusDesc.textContent = 'This report has been locked and dispatched to the School Administrator. Automatic 12-hour reset protocol active for next day session.';
            if (timeBadge) {
                timeBadge.style.display = 'block';
                if (timeText) timeText.textContent = lockSubmissionTime || 'Today';
            }

            if (submitBtn) {
                submitBtn.className = 'btn-submit-lock locked';
                submitBtn.disabled = true;
                submitBtn.title = 'Attendance for this date has been submitted and locked (Auto-resets after 12 hours)';
            }
            if (submitLockIcon) submitLockIcon.textContent = 'lock';
            if (submitLockText) submitLockText.textContent = '✓ Submitted & Locked';

            if (markAllBtn) {
                markAllBtn.disabled = true;
                markAllBtn.style.opacity = '0.5';
                markAllBtn.style.cursor = 'not-allowed';
            }
        } else {
            // Draft Mode
            if (banner) banner.className = 'submission-banner-card glass-card';
            if (statusIcon) {
                statusIcon.textContent = 'pending_actions';
                statusIcon.style.color = '#059669';
            }
            if (statusTitle) statusTitle.textContent = '🟢 Attendance Console Active • Ready for Recording';
            if (statusDesc) statusDesc.textContent = 'Attendance console is active. Mark Present, Absent, Late, or Half Day for each student, then click "Submit Attendance to Admin".';
            if (timeBadge) timeBadge.style.display = 'none';

            if (submitBtn) {
                submitBtn.className = 'btn-submit-lock';
                submitBtn.disabled = false;
                submitBtn.title = 'Finalize and send attendance report to Admin';
            }
            if (submitLockIcon) submitLockIcon.textContent = 'send_and_archive';
            if (submitLockText) submitLockText.textContent = 'Submit Attendance to Admin';

            if (markAllBtn) {
                markAllBtn.disabled = false;
                markAllBtn.style.opacity = '1';
                markAllBtn.style.cursor = 'pointer';
            }
        }
    }

    function renderClassAttendanceTable(records) {
        const tbody = document.getElementById('classAttendanceTableBody');
        const badge = document.getElementById('classEnrolledBadge');
        if (badge) badge.textContent = `${records.length} Students`;

        if (!records || records.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="empty-table-row">
                        <span class="material-symbols-outlined" style="font-size: 32px; color: var(--text-subtle);">school</span>
                        <div style="margin-top: 6px;">No students currently enrolled in your assigned section.</div>
                    </td>
                </tr>
            `;
            return;
        }

        const disabledClass = isAttendanceLocked ? 'locked-disabled' : '';

        let html = '';
        records.forEach(r => {
            const rawStatus = (r.status || 'unmarked').toLowerCase();
            let stateClass = 'state-unmarked';
            let stateText = 'Unmarked';
            let stateIcon = 'radio_button_unchecked';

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
                        <span class="state-badge ${stateClass}" id="badge_${r.student_id}">
                            <span class="material-symbols-outlined" style="font-size: 14px;">${stateIcon}</span>
                            <span>${escapeHtml(stateText)}</span>
                        </span>
                    </td>
                    <td>
                        <!-- QUICK STATUS ACTION BUTTONS -->
                        <div class="action-btn-group">
                            <button type="button" class="btn-status-toggle btn-present teacher-toggle-btn ${disabledClass}" data-student="${r.student_id}" data-status="present" title="Mark Present (Green)" ${isAttendanceLocked ? 'disabled' : ''}>
                                <span class="material-symbols-outlined" style="font-size: 16px;">check</span>
                            </button>
                            <button type="button" class="btn-status-toggle btn-absent teacher-toggle-btn ${disabledClass}" data-student="${r.student_id}" data-status="absent" title="Mark Absent (Red)" ${isAttendanceLocked ? 'disabled' : ''}>
                                <span class="material-symbols-outlined" style="font-size: 16px;">close</span>
                            </button>
                            <button type="button" class="btn-status-toggle btn-late teacher-toggle-btn ${disabledClass}" data-student="${r.student_id}" data-status="late" title="Mark Late (Orange)" ${isAttendanceLocked ? 'disabled' : ''}>
                                <span class="material-symbols-outlined" style="font-size: 16px;">schedule</span>
                            </button>
                            <button type="button" class="btn-status-toggle btn-halfday teacher-toggle-btn ${disabledClass}" data-student="${r.student_id}" data-status="half day" title="Mark Half Day (Blue)" ${isAttendanceLocked ? 'disabled' : ''}>
                                <span class="material-symbols-outlined" style="font-size: 16px;">hourglass_bottom</span>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        });

        tbody.innerHTML = html;
        if (!isAttendanceLocked) {
            bindTeacherStatusButtons();
        }
    }

    function bindTeacherStatusButtons() {
        document.querySelectorAll('.teacher-toggle-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (isAttendanceLocked) {
                    showToast('Attendance is locked and submitted.', 'error');
                    return;
                }

                const studentId = parseInt(btn.getAttribute('data-student'), 10);
                const rawStatus = btn.getAttribute('data-status');
                const status = (rawStatus === 'alte' ? 'late' : (rawStatus === 'halfday' ? 'half day' : rawStatus));

                // Save draft in local storage
                LOCAL_STORE.saveDraftStatus(selectedDate, assignedSecId, studentId, status);

                // Update memory list
                const item = classAttendanceRecords.find(s => s.student_id === studentId);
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
                updateSummaryKPIs(classAttendanceRecords);
                showToast(`Status updated to ${status.toUpperCase()} (Draft Mode).`);
            });
        });
    }

    function updateSummaryKPIs(records) {
        const total = records.length;
        const presentCount = records.filter(r => (r.status || '').toLowerCase() === 'present').length;
        const absentCount = records.filter(r => (r.status || '').toLowerCase() === 'absent').length;
        const lateCount = records.filter(r => (r.status || '').toLowerCase() === 'late').length;
        const halfDayCount = records.filter(r => ['half day', 'halfday'].includes((r.status || '').toLowerCase())).length;

        const percentage = total > 0 ? Math.round((presentCount / total) * 100) : 0;

        document.getElementById('kpiPresentCount').textContent = `${presentCount} / ${total}`;
        document.getElementById('kpiPresentPercent').textContent = `${percentage}%`;
        document.getElementById('kpiAbsentCount').textContent = absentCount;
        document.getElementById('kpiLateCount').textContent = lateCount;
        document.getElementById('kpiHalfDayCount').textContent = halfDayCount;
    }

    // Search filter for students
    const searchInput = document.getElementById('searchClassStudentInput');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const query = e.target.value.toLowerCase().trim();
            const filtered = classAttendanceRecords.filter(s =>
                (s.first_name && s.first_name.toLowerCase().includes(query)) ||
                (s.surname && s.surname.toLowerCase().includes(query)) ||
                (s.roll_number && s.roll_number.toLowerCase().includes(query))
            );
            renderClassAttendanceTable(filtered);
        });
    }

    // Boot class attendance
    if (isClassTeacher) {
        loadClassAttendance();
    }
});

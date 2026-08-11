/**
 * eSchool - Enterprise Role-Adaptive Authentication Controller (login.js)
 * Portals: Teacher & Administrator
 * Target: admin.html (Administrator) | teacher_dashboard.html (Teacher)
 */

document.addEventListener('DOMContentLoaded', () => {

    const ROLE_CONFIG = {
        Teacher: {
            title: 'Faculty Sign In',
            subtitle: 'Mark class attendance, manage student rosters & academic logs.',
            userLabel: 'Teacher User ID or Official Email',
            placeholder: 'e.g. teacher@institution.edu or Teacher ID',
            icon: 'cast_for_education',
            help: 'Enter your registered Teacher User ID or institutional email.',
            badgeText: 'Faculty & Teacher Portal',
            badgeIcon: 'cast_for_education',
            badgeClass: 'teacher',
            defaultRedirect: '/teacher/teacher.html'
        },
        Administrator: {
            title: 'Administrator Sign In',
            subtitle: 'Manage faculty teachers, student enrollment, sections & attendance.',
            userLabel: 'Administrator Username / User ID',
            placeholder: 'e.g. ADMIN',
            icon: 'admin_panel_settings',
            help: 'Enter your administrator ID.',
            badgeText: 'School Administrator Portal',
            badgeIcon: 'admin_panel_settings',
            badgeClass: 'admin',
            defaultRedirect: '/admin/admin.html'
        }
    };

    // DOM Elements
    const titleEl = document.getElementById('loginPageTitle');
    const subtitleEl = document.getElementById('loginPageSubtitle');
    const userLabelEl = document.getElementById('usernameLabelText');
    const usernameInput = document.getElementById('authUsername');
    const usernameIcon = document.getElementById('usernameIcon');
    const usernameHelp = document.getElementById('usernameHelpText');
    const passwordInput = document.getElementById('authPassword');
    const togglePasswordBtn = document.getElementById('togglePasswordBtn');
    const togglePasswordIcon = document.getElementById('togglePasswordIcon');
    const rememberCheckbox = document.getElementById('rememberMeCheckbox');

    const roleBadge = document.getElementById('roleContextBadge');
    const badgeText = document.getElementById('badgeText');
    const badgeIcon = document.getElementById('badgeIcon');

    const alertBanner = document.getElementById('authAlertBanner');
    const alertMessage = document.getElementById('alertMessage');
    const alertIcon = document.getElementById('alertIcon');

    const loginForm = document.getElementById('loginForm');
    const submitBtn = document.getElementById('submitLoginBtn');
    const submitBtnText = document.getElementById('submitBtnText');
    const submitBtnIcon = document.getElementById('submitBtnIcon');
    const submitSpinner = document.getElementById('submitSpinner');
    const demoCredentialsHint = document.getElementById('demoCredentialsHint');

    const helpModal = document.getElementById('helpModal');
    const forgotPasswordBtn = document.getElementById('forgotPasswordBtn');
    const closeHelpModalBtn = document.getElementById('closeHelpModalBtn');
    const helpModalOkBtn = document.getElementById('helpModalOkBtn');
    const helpModalLink = document.getElementById('helpModalLink');

    // -----------------------------------------------------------------------
    // 1. Resolve Active Role from URL
    // -----------------------------------------------------------------------
    const urlParams = new URLSearchParams(window.location.search);
    const rawRoleParam = (urlParams.get('role') || '').trim().toLowerCase();
    const schoolIdParam = urlParams.get('id') || 'APPA_001';

    let resolvedRole = 'Administrator'; // Default

    if (rawRoleParam === 'teacher' || rawRoleParam === 'faculty') {
        resolvedRole = 'Teacher';
    } else {
        resolvedRole = 'Administrator';
    }

    const config = ROLE_CONFIG[resolvedRole];

    // Apply role-specific content to the page
    if (titleEl) titleEl.textContent = config.title;
    if (subtitleEl) subtitleEl.textContent = config.subtitle;
    if (userLabelEl) userLabelEl.textContent = config.userLabel;
    if (usernameInput) usernameInput.placeholder = config.placeholder;
    if (usernameIcon) usernameIcon.textContent = config.icon;
    if (usernameHelp) usernameHelp.textContent = config.help;

    if (roleBadge) {
        roleBadge.className = `role-context-badge ${config.badgeClass}`;
        if (badgeText) badgeText.textContent = config.badgeText;
        if (badgeIcon) badgeIcon.textContent = config.badgeIcon;
    }

    // Set page title dynamically
    document.title = `eSchool - ${config.badgeText} Sign In`;

    // Check localStorage for saved credentials for this role
    const savedUser = localStorage.getItem(`eschool_saved_user_${resolvedRole}`);
    if (savedUser && usernameInput) {
        usernameInput.value = savedUser;
        if (rememberCheckbox) rememberCheckbox.checked = true;
    }

    // -----------------------------------------------------------------------
    // 2. UI Helpers
    // -----------------------------------------------------------------------
    function setAlert(type, message) {
        if (!alertBanner || !alertMessage) return;
        alertBanner.className = `alert-banner ${type} show`;
        alertMessage.textContent = message;
        if (alertIcon) {
            alertIcon.textContent = type === 'success' ? 'check_circle' : 'error';
        }
    }

    function clearAlert() {
        if (!alertBanner) return;
        alertBanner.className = 'alert-banner';
    }

    function resetSubmitButton() {
        if (submitBtn) submitBtn.disabled = false;
        if (submitSpinner) submitSpinner.style.display = 'none';
        if (submitBtnText) submitBtnText.textContent = `Sign In as ${resolvedRole}`;
        if (submitBtnIcon) submitBtnIcon.style.display = 'inline-block';
    }

    // Password Visibility Toggle
    if (togglePasswordBtn && passwordInput && togglePasswordIcon) {
        togglePasswordBtn.addEventListener('click', () => {
            const isPassword = passwordInput.getAttribute('type') === 'password';
            passwordInput.setAttribute('type', isPassword ? 'text' : 'password');
            togglePasswordIcon.textContent = isPassword ? 'visibility_off' : 'visibility';
            togglePasswordBtn.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
        });
    }

    // -----------------------------------------------------------------------
    // 3. Form Submission Handling
    // -----------------------------------------------------------------------
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            clearAlert();

            const username = (usernameInput ? usernameInput.value : '').trim();
            const password = (passwordInput ? passwordInput.value : '');

            if (!username) {
                setAlert('error', `Please enter your ${config.userLabel}.`);
                if (usernameInput) usernameInput.focus();
                return;
            }

            if (!password) {
                setAlert('error', 'Please enter your password.');
                if (passwordInput) passwordInput.focus();
                return;
            }

            if (rememberCheckbox && rememberCheckbox.checked) {
                localStorage.setItem(`eschool_saved_user_${resolvedRole}`, username);
            } else {
                localStorage.removeItem(`eschool_saved_user_${resolvedRole}`);
            }

            if (submitBtn) submitBtn.disabled = true;
            if (submitSpinner) submitSpinner.style.display = 'block';
            if (submitBtnText) submitBtnText.textContent = 'Verifying Credentials...';
            if (submitBtnIcon) submitBtnIcon.style.display = 'none';

            const payload = {
                role: resolvedRole,
                schoolId: schoolIdParam,
                username: username,
                password: password
            };

            const API_BASE = (window.location.protocol === 'file:') ? 'http://localhost:3000' : '';

            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 1000);
                let response = null;
                try {
                    response = await fetch('/api/auth.php', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload),
                        signal: controller.signal
                    });
                } catch (e1) {
                    if (API_BASE) {
                        const controller2 = new AbortController();
                        const tid2 = setTimeout(() => controller2.abort(), 1000);
                        response = await fetch(`${API_BASE}/api/auth/login`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(payload),
                            signal: controller2.signal
                        });
                        clearTimeout(tid2);
                    }
                }
                clearTimeout(timeoutId);

                const data = await response.json();

                if (data.success) {
                    localStorage.setItem('token', data.token);
                    localStorage.setItem('user_role', resolvedRole);
                    localStorage.setItem('logged_user_username', username);
                    sessionStorage.setItem('auth_token', data.token);
                    sessionStorage.setItem('auth_role', resolvedRole);
                    sessionStorage.setItem('logged_user_username', username);
                    if (data.school_id) sessionStorage.setItem('school_id', data.school_id);

                    setAlert('success', 'Authentication successful! Redirecting...');
                    if (submitBtnText) submitBtnText.textContent = 'Redirecting...';

                    const destination = data.redirect || config.defaultRedirect;
                    setTimeout(() => {
                        window.location.href = destination;
                    }, 650);
                } else {
                    setAlert('error', data.error || 'Authentication failed. Please check your credentials.');
                    resetSubmitButton();
                }
            } catch (err) {
                console.warn('Backend server unavailable, evaluating local credentials fallback:', err);

                // Standalone fallback
                const isTeacherDemo = resolvedRole === 'Teacher' && (username.length > 0 && password.length > 0);
                const isAdminDemo = resolvedRole === 'Administrator' && (username.toUpperCase() === 'ADMINPASSAPS' || username.toLowerCase() === 'admin') && (password === 'ADMINPASSAPS' || password === 'ADMINPASSAPS');

                if (isAdminDemo || isTeacherDemo) {
                    const mockToken = 'jwt_token_' + Date.now();
                    localStorage.setItem('token', mockToken);
                    localStorage.setItem('user_role', resolvedRole);
                    localStorage.setItem('logged_user_username', username);
                    sessionStorage.setItem('auth_token', mockToken);
                    sessionStorage.setItem('auth_role', resolvedRole);
                    sessionStorage.setItem('logged_user_username', username);

                    setAlert('success', `Authenticated as ${resolvedRole}! Redirecting...`);
                    if (submitBtnText) submitBtnText.textContent = 'Redirecting...';

                    const destination = config.defaultRedirect;
                    setTimeout(() => {
                        window.location.href = destination;
                    }, 650);
                } else {
                    setAlert('error', 'Invalid credentials. Please check your username and password.');
                    resetSubmitButton();
                }
            }
        });
    }

    // -----------------------------------------------------------------------
    // 4. Help & Forgot Password Modal
    // -----------------------------------------------------------------------
    function openHelpModal() {
        if (helpModal) {
            helpModal.classList.add('open');
            helpModal.setAttribute('aria-hidden', 'false');
            document.body.style.overflow = 'hidden';
        }
    }

    function closeHelpModal() {
        if (helpModal) {
            helpModal.classList.remove('open');
            helpModal.setAttribute('aria-hidden', 'true');
            document.body.style.overflow = '';
        }
    }

    if (forgotPasswordBtn) forgotPasswordBtn.addEventListener('click', (e) => { e.preventDefault(); openHelpModal(); });
    if (closeHelpModalBtn) closeHelpModalBtn.addEventListener('click', closeHelpModal);
    if (helpModalOkBtn) helpModalOkBtn.addEventListener('click', closeHelpModal);
    if (helpModalLink) helpModalLink.addEventListener('click', (e) => { e.preventDefault(); closeHelpModal(); });

    if (helpModal) {
        helpModal.addEventListener('click', (e) => {
            if (e.target === helpModal) closeHelpModal();
        });
    }

    // Initial Button Text
    resetSubmitButton();
});

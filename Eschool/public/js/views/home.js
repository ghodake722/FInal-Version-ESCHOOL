/**
 * eSchool - Academic Precision Platform
 * Client-Side Controller (home.js)
 * Year: 2026
 */

document.addEventListener("DOMContentLoaded", () => {
    // 1. Header scroll elevation effect
    const siteHeader = document.getElementById("siteHeader");
    window.addEventListener("scroll", () => {
        if (window.scrollY > 20) {
            siteHeader.classList.add("scrolled");
        } else {
            siteHeader.classList.remove("scrolled");
        }
    });

    // 2. Mobile Navigation Drawer
    const hamburgerBtn = document.getElementById("hamburgerBtn");
    const navMenu = document.getElementById("navMenu");

    if (hamburgerBtn && navMenu) {
        hamburgerBtn.addEventListener("click", () => {
            navMenu.classList.toggle("mobile-open");
        });

        // Close menu on link click in mobile view
        navMenu.querySelectorAll("a").forEach(link => {
            link.addEventListener("click", () => {
                navMenu.classList.remove("mobile-open");
            });
        });
    }

    // 3. Modals & Dialogs
    const settingsBtn = document.getElementById("settingsBtn");
    const settingsModal = document.getElementById("settingsModal");
    const closeSettingsBtn = document.getElementById("closeSettingsBtn");
    const viewDiagnosticsBtn = document.getElementById("viewDiagnosticsBtn");

    const spellBBtn = document.getElementById("spellBBtn");
    const rootAccessBtn = document.getElementById("rootAccessBtn");

    const rootAuthModal = document.getElementById("rootAuthModal");
    const closeRootAuthBtn = document.getElementById("closeRootAuthBtn");
    const submitRootAuth = document.getElementById("submitRootAuth");
    const rootAuthError = document.getElementById("rootAuthError");

    const toastNotice = document.getElementById("toastNotice");
    const toastMessage = document.getElementById("toastMessage");

    let toastTimer = null;
    function showToast(msg) {
        if (!toastNotice || !toastMessage) return;
        toastMessage.textContent = msg;
        toastNotice.classList.add("show");
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            toastNotice.classList.remove("show");
        }, 3200);
    }

    function openModal(modal) {
        if (modal) {
            modal.classList.add("open");
            document.body.style.overflow = "hidden";
        }
    }

    function closeModal(modal) {
        if (modal) {
            modal.classList.remove("open");
            document.body.style.overflow = "";
        }
    }

    // Settings Modal
    if (settingsBtn) {
        settingsBtn.addEventListener("click", () => openModal(settingsModal));
    }
    if (closeSettingsBtn) {
        closeSettingsBtn.addEventListener("click", () => closeModal(settingsModal));
    }
    if (viewDiagnosticsBtn) {
        viewDiagnosticsBtn.addEventListener("click", () => openModal(settingsModal));
    }

    // Spell B Module Trigger
    if (spellBBtn) {
        spellBBtn.addEventListener("click", () => {
            closeModal(settingsModal);
            window.location.href = "spelling_bee.html";
        });
    }

    // Root Access Trigger
    if (rootAccessBtn) {
        rootAccessBtn.addEventListener("click", () => {
            closeModal(settingsModal);
            window.location.href = "login.html?role=RootAdmin";
        });
    }

    // Close Root Auth Modal
    if (closeRootAuthBtn) {
        closeRootAuthBtn.addEventListener("click", () => {
            closeModal(rootAuthModal);
            if (rootAuthError) rootAuthError.style.display = "none";
        });
    }

    // Close on backdrop click
    [settingsModal, rootAuthModal].forEach(modal => {
        if (modal) {
            modal.addEventListener("click", (e) => {
                if (e.target === modal) {
                    closeModal(modal);
                }
            });
        }
    });

    // Help Desk & Support buttons
    const helpDeskBtn = document.getElementById("helpDeskBtn");
    const contactSupportBtn = document.getElementById("contactSupportBtn");

    if (helpDeskBtn) {
        helpDeskBtn.addEventListener("click", (e) => {
            e.preventDefault();
            showToast("eSchool Help Desk: Available 24/7 for faculty and administrators.");
        });
    }
    if (contactSupportBtn) {
        contactSupportBtn.addEventListener("click", (e) => {
            e.preventDefault();
            showToast("Support Contact: support@eschool.edu (Session 2026–2027)");
        });
    }
});

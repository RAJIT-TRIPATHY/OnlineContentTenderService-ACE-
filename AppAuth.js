const AUTH_PAGES = {
    home: "Appindex.html",
    login: "Applogin.html",
    signup: "Appsignup.html",
    dashboard: "Dashboard.html",
    services: "Services.html",
    booking: "booking.html",
    payment: "payment.html",
    invoice: "Invoice.html",
    contact: "Contact.html"
};


// ==========================================
// AUTHENTICATION OBJECT
// ==========================================

const Auth = {

    getCurrentUser() {
        return ACE_API.getCurrentUser();
    },

    getUsers() {
        return ACE_API.getUsers();
    },

    signup(name, email, phone, password) {
        name = String(name || "").trim();
        email = String(email || "").trim().toLowerCase();
        phone = String(phone || "").trim();

        if (!name || !email || !phone || !password) {
            return {
                success: false,
                message: "Please fill all fields."
            };
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return {
                success: false,
                message: "Please enter a valid email address."
            };
        }

        if (!/^[0-9+\-\s()]{7,18}$/.test(phone)) {
            return {
                success: false,
                message: "Please enter a valid phone number."
            };
        }

        if (password.length < 8) {
            return {
                success: false,
                message: "Password must contain at least 8 characters."
            };
        }

        return ACE_API.addUser({
            name,
            email,
            phone,
            password,
            role: "customer"
        });
    },

    login(email, password) {
        email = String(email || "").trim().toLowerCase();

        if (!email || !password) {
            return {
                success: false,
                message: "Please enter your email and password."
            };
        }

        return ACE_API.login(email, password);
    },

    logout() {
        ACE_API.logout();
        localStorage.removeItem("ace_redirect_after_login");
        window.location.href = AUTH_PAGES.login;
    },

    requireLogin() {
        if (!this.getCurrentUser()) {
            try {
                const currentFile = window.location.pathname.split("/").pop() || AUTH_PAGES.dashboard;
                if (currentFile && !currentFile.toLowerCase().includes("login") && !currentFile.toLowerCase().includes("signup")) {
                    localStorage.setItem("ace_redirect_after_login", currentFile + window.location.search);
                }
            } catch (error) {
                console.warn("Could not store redirect URL.", error);
            }
            window.location.href = AUTH_PAGES.login;
            return false;
        }
        return true;
    },

    syncNavbar() {
        const user = this.getCurrentUser();

        document.querySelectorAll("[data-auth-guest]").forEach(el => {
            el.classList.toggle("d-none", Boolean(user));
        });

        document.querySelectorAll("[data-auth-user]").forEach(el => {
            el.classList.toggle("d-none", !user);
        });

        document.querySelectorAll("[data-auth-username]").forEach(el => {
            el.textContent = user ? (user.name || user.email) : "";
        });
    }
};


function showAuthMessage(elementId, message, isSuccess) {
    const box = document.getElementById(elementId);
    if (!box) return;

    box.textContent = message;
    box.classList.remove("d-none", "alert-danger", "alert-success");
    box.classList.add("alert", isSuccess ? "alert-success" : "alert-danger");
}


// ==========================================
// FORM & PAGE HANDLERS
// ==========================================

document.addEventListener("DOMContentLoaded", function () {

    // Always sync navbar guest vs logged-in visibility across all pages
    Auth.syncNavbar();

    // --------------------------------------
    // REDIRECT IF ALREADY LOGGED IN ON AUTH PAGES
    // --------------------------------------

    const loginForm = document.getElementById("loginForm");
    const signupForm = document.getElementById("signupForm");

    if ((loginForm || signupForm) && Auth.getCurrentUser()) {
        window.location.href = AUTH_PAGES.dashboard;
        return;
    }

    // --------------------------------------
    // RESTORE REMEMBERED EMAIL / REGISTERED NOTICE
    // --------------------------------------

    const rememberedEmail = localStorage.getItem("ace_remembered_email");
    const emailInput = document.getElementById("email");
    const rememberMe = document.getElementById("rememberMe");

    if (emailInput && rememberedEmail) {
        emailInput.value = rememberedEmail;
        if (rememberMe) {
            rememberMe.checked = true;
        }
    }

    if (loginForm) {
        const params = new URLSearchParams(window.location.search);
        if (params.get("registered") === "1") {
            showAuthMessage("authMessage", "Account created successfully! Please login with your credentials.", true);
        }
    }

    // --------------------------------------
    // SIGNUP FORM
    // --------------------------------------

    if (signupForm) {
        signupForm.addEventListener("submit", function (event) {
            event.preventDefault();

            const name = document.getElementById("fullName").value;
            const email = document.getElementById("signupEmail").value;
            const phone = document.getElementById("signupPhone").value;
            const password = document.getElementById("signupPassword").value;
            const confirmPassword = document.getElementById("confirmPassword").value;

            if (password !== confirmPassword) {
                showAuthMessage("authMessage", "Passwords do not match.", false);
                return;
            }

            const result = Auth.signup(name, email, phone, password);

            if (!result.success) {
                showAuthMessage("authMessage", result.message, false);
                return;
            }

            localStorage.setItem("ace_remembered_email", email.trim().toLowerCase());
            showAuthMessage("authMessage", "Account created successfully! Redirecting to login...", true);
            signupForm.reset();

            setTimeout(() => {
                window.location.href = `${AUTH_PAGES.login}?registered=1`;
            }, 600);
        });
    }

    // --------------------------------------
    // LOGIN FORM
    // --------------------------------------

    if (loginForm) {
        loginForm.addEventListener("submit", function (event) {
            event.preventDefault();

            const email = document.getElementById("email").value;
            const password = document.getElementById("password").value;

            const result = Auth.login(email, password);

            if (!result.success) {
                showAuthMessage("authMessage", result.message, false);
                return;
            }

            if (rememberMe && rememberMe.checked) {
                localStorage.setItem("ace_remembered_email", email.trim().toLowerCase());
            } else {
                localStorage.removeItem("ace_remembered_email");
            }

            showAuthMessage("authMessage", "Login successful! Redirecting...", true);

            const redirectTarget = localStorage.getItem("ace_redirect_after_login");
            localStorage.removeItem("ace_redirect_after_login");

            setTimeout(() => {
                window.location.href = redirectTarget || AUTH_PAGES.dashboard;
            }, 400);
        });
    }

    // --------------------------------------
    // PASSWORD VISIBILITY
    // --------------------------------------

    document.querySelectorAll("[data-toggle-password]").forEach(button => {
        button.addEventListener("click", function () {
            const input = document.getElementById(this.dataset.togglePassword);
            if (input) {
                const isHidden = input.type === "password";
                input.type = isHidden ? "text" : "password";
                this.textContent = isHidden ? "Hide" : "Show";
            }
        });
    });

    // --------------------------------------
    // LOGOUT BUTTONS
    // --------------------------------------

    document.querySelectorAll("[data-logout], #logoutBtn").forEach(button => {
        button.addEventListener("click", function (event) {
            event.preventDefault();
            Auth.logout();
        });
    });

});

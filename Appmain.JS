document.addEventListener("DOMContentLoaded", function () {

    console.log("ACE PRODUCTION website initialized.");

    // Update copyright year
    const copyright = document.querySelector("footer p:last-child");
    if (copyright) {
        copyright.textContent = `© ${new Date().getFullYear()} ACE PRODUCTION Pvt. Ltd.`;
    }

    // Navbar scroll effect
    const navbar = document.querySelector(".navbar");
    function handleNavbar() {
        if (navbar) {
            navbar.classList.toggle("scrolled", window.scrollY > 50);
        }
    }
    window.addEventListener("scroll", handleNavbar);
    handleNavbar();

    // Smooth scrolling
    document.querySelectorAll('a[href^="#"]').forEach(link => {
        link.addEventListener("click", function (event) {
            const href = this.getAttribute("href");
            if (!href || href === "#") return;
            const target = document.querySelector(href);
            if (target) {
                event.preventDefault();
                target.scrollIntoView({ behavior: "smooth" });
            }
        });
    });

    // Reveal animations
    const elements = document.querySelectorAll(
        ".about-section, .services-section, .service-card"
    );

    if ("IntersectionObserver" in window && elements.length > 0) {
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("visible");
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.15 });

        elements.forEach(element => {
            element.classList.add("reveal");
            observer.observe(element);
        });
    }

    // Mobile navbar close (supports both #navMenu and #navbarMenu)
    ["navMenu", "navbarMenu"].forEach(menuId => {
        const menuEl = document.getElementById(menuId);
        if (!menuEl) return;

        menuEl.querySelectorAll(".nav-link").forEach(link => {
            link.addEventListener("click", function () {
                if (menuEl.classList.contains("show") && typeof bootstrap !== "undefined") {
                    bootstrap.Collapse.getOrCreateInstance(menuEl).hide();
                }
            });
        });
    });

    // Contact form handler
    const contactForm = document.getElementById("contactForm");
    if (contactForm) {
        contactForm.addEventListener("submit", function (event) {
            event.preventDefault();

            const name = document.getElementById("contactName")?.value.trim() || "";
            const email = document.getElementById("contactEmail")?.value.trim() || "";
            const phone = document.getElementById("contactPhone")?.value.trim() || "";
            const subject = document.getElementById("contactSubject")?.value.trim() || "";
            const message = document.getElementById("contactMessage")?.value.trim() || "";
            const statusBox = document.getElementById("contactStatus");

            if (!name || !email || !subject || !message) {
                if (statusBox) {
                    statusBox.textContent = "Please fill in all required fields.";
                    statusBox.className = "alert alert-danger mt-3";
                }
                return;
            }

            if (typeof ACE_API !== "undefined" && typeof ACE_API.addEnquiry === "function") {
                ACE_API.addEnquiry({ name, email, phone, subject, message });
            }

            if (statusBox) {
                statusBox.textContent = "Thank you! Your enquiry has been received. Our production team will contact you shortly.";
                statusBox.className = "alert alert-success mt-3";
            } else {
                alert("Thank you! Your enquiry has been sent.");
            }

            contactForm.reset();
        });
    }

});

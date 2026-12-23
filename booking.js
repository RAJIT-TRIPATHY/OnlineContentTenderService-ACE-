// =============================================
// ACE PRODUCTION - PROJECT BOOKING SYSTEM
// =============================================

document.addEventListener("DOMContentLoaded", function () {

    const bookingForm = document.getElementById("bookingForm");
    if (!bookingForm) return;

    // 1. CHECK AUTHENTICATION & API
    if (typeof ACE_API === "undefined" || typeof Auth === "undefined") {
        console.error("Api.js or AppAuth.js is not loaded.");
        alert("System modules could not be loaded. Please refresh the page.");
        return;
    }

    if (!Auth.requireLogin()) {
        return;
    }

    const user = Auth.getCurrentUser();

    // 2. GET HTML ELEMENTS
    const customerName = document.getElementById("customerName");
    const customerEmail = document.getElementById("customerEmail");
    const customerPhone = document.getElementById("customerPhone");

    const serviceSelect = document.getElementById("serviceType");
    const packageSelect = document.getElementById("packageType");
    const packageFeaturesBox = document.getElementById("packageFeaturesPreview");

    const projectTitle = document.getElementById("projectTitle");
    const projectDate = document.getElementById("projectDate");
    const projectLocation = document.getElementById("projectLocation");
    const projectDescription = document.getElementById("projectDescription");

    const budget = document.getElementById("budget");
    const estimatedPrice = document.getElementById("estimatedPrice");
    const bookingError = document.getElementById("bookingError");

    const requiredElements = [
        customerName,
        customerEmail,
        customerPhone,
        serviceSelect,
        packageSelect,
        projectTitle,
        projectDate,
        projectLocation,
        projectDescription,
        estimatedPrice
    ];

    if (requiredElements.some(element => !element)) {
        console.error("One or more booking form elements are missing.");
        alert("Booking form configuration error. Please check the HTML IDs.");
        return;
    }

    function showBookingError(msg) {
        if (bookingError) {
            bookingError.textContent = msg;
            bookingError.classList.remove("d-none");
            bookingError.scrollIntoView({ behavior: "smooth", block: "center" });
        } else {
            alert(msg);
        }
    }

    function clearBookingError() {
        if (bookingError) {
            bookingError.classList.add("d-none");
        }
    }

    // 3. AUTO-FILL CUSTOMER INFORMATION
    customerName.value = user.name || user.fullName || "";
    customerEmail.value = user.email || "";
    customerPhone.value = user.phone || "";

    // 4. POPULATE SERVICES FROM CENTRAL API
    const services = ACE_API.getServices();

    function populateServices() {
        serviceSelect.innerHTML = '<option value="">Select Service</option>';
        services.forEach(svc => {
            const opt = document.createElement("option");
            opt.value = svc.name;
            opt.textContent = svc.name;
            opt.dataset.serviceId = svc.serviceId;
            serviceSelect.appendChild(opt);
        });
    }

    populateServices();

    function findService(value) {
        const query = String(value || "").trim().toLowerCase();
        return services.find(service =>
            String(service.name).toLowerCase() === query ||
            String(service.serviceId).toLowerCase() === query ||
            String(service.slug || "").toLowerCase() === query
        ) || null;
    }

    function formatINR(amount) {
        return Number(amount || 0).toLocaleString("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0
        });
    }

    // 5. POPULATE PACKAGES BASED ON SELECTED SERVICE
    function populatePackagesForService(preselectPackageIdOrType = "") {
        const selectedServiceName = serviceSelect.value;
        const packages = ACE_API.getPackagesByService(selectedServiceName);

        packageSelect.innerHTML = '<option value="">Select Package</option>';

        if (!selectedServiceName || packages.length === 0) {
            packageSelect.disabled = true;
            updateEstimatedPrice();
            return;
        }

        packageSelect.disabled = false;

        packages.forEach(pkg => {
            const option = document.createElement("option");
            option.value = pkg.packageId;
            option.textContent = `${pkg.packageType} (${formatINR(pkg.price)})`;
            packageSelect.appendChild(option);
        });

        if (preselectPackageIdOrType) {
            const match = packages.find(pkg =>
                String(pkg.packageId).toLowerCase() === String(preselectPackageIdOrType).toLowerCase() ||
                String(pkg.packageType).toLowerCase() === String(preselectPackageIdOrType).toLowerCase()
            );
            if (match) {
                packageSelect.value = match.packageId;
            }
        } else if (packages.length > 0) {
            // Pre-select Basic/first package when user picks a service directly on booking page
            packageSelect.value = packages[0].packageId;
        }

        updateEstimatedPrice();
    }

    function getSelectedPackage() {
        if (!packageSelect.value) return null;
        return ACE_API.getPackageById(packageSelect.value);
    }

    // 6. UPDATE ESTIMATED PRICE & FEATURES PREVIEW
    function updateEstimatedPrice() {
        const selectedPkg = getSelectedPackage();
        const service = findService(serviceSelect.value);

        const amount = selectedPkg
            ? Number(selectedPkg.price)
            : 0;

        estimatedPrice.textContent = formatINR(amount);

        if (packageFeaturesBox) {
            if (selectedPkg && Array.isArray(selectedPkg.features)) {
                packageFeaturesBox.innerHTML = `
                    <div class="small text-secondary mb-1">Included in <strong>${selectedPkg.serviceName} — ${selectedPkg.packageType}</strong>:</div>
                    <ul class="mb-0 ps-3 small text-light">
                        ${selectedPkg.features.map(f => `<li>${f}</li>`).join("")}
                    </ul>
                `;
                packageFeaturesBox.classList.remove("d-none");
            } else if (service) {
                packageFeaturesBox.innerHTML = `<div class="small text-warning">Please choose a package to see included features and pricing.</div>`;
                packageFeaturesBox.classList.remove("d-none");
            } else {
                packageFeaturesBox.classList.add("d-none");
            }
        }
    }

    // 7. RESTORE PREVIOUSLY SELECTED SERVICE & PACKAGE (from Services.html or URL ?service=...)
    const urlParams = new URLSearchParams(window.location.search);
    const urlService = urlParams.get("service");
    const savedSelection = ACE_API.getSelectedService();

    if (savedSelection) {
        const matchedService = findService(
            savedSelection.serviceId || savedSelection.serviceName || savedSelection.name || savedSelection.slug
        );
        if (matchedService) {
            serviceSelect.value = matchedService.name;
            populatePackagesForService(savedSelection.packageId || savedSelection.packageName);
        } else {
            populatePackagesForService();
        }
    } else if (urlService) {
        const matchedService = findService(urlService);
        if (matchedService) {
            serviceSelect.value = matchedService.name;
            populatePackagesForService();
        } else {
            populatePackagesForService();
        }
    } else {
        populatePackagesForService();
    }

    serviceSelect.addEventListener("change", function () {
        clearBookingError();
        populatePackagesForService();
    });

    packageSelect.addEventListener("change", function () {
        clearBookingError();
        updateEstimatedPrice();
    });

    // 8. PREVENT PAST PROJECT DATES
    const today = new Date();
    const todayString =
        today.getFullYear() + "-" +
        String(today.getMonth() + 1).padStart(2, "0") + "-" +
        String(today.getDate()).padStart(2, "0");

    projectDate.min = todayString;
    if (!projectDate.value) {
        projectDate.value = todayString;
    }

    // 9. SUBMIT BOOKING FORM
    bookingForm.addEventListener("submit", function (event) {
        event.preventDefault();
        clearBookingError();

        const name = customerName.value.trim();
        const email = customerEmail.value.trim();
        const phone = customerPhone.value.trim();

        const serviceName = serviceSelect.value;
        const service = findService(serviceName);
        const selectedPkg = getSelectedPackage();

        const title = projectTitle.value.trim();
        const date = projectDate.value;
        const location = projectLocation.value.trim();
        const description = projectDescription.value.trim();
        const selectedBudget = budget ? budget.value : "";

        // VALIDATION
        if (!name || !email || !phone) {
            showBookingError("Please complete your customer information.");
            return;
        }

        if (!/^\S+@\S+\.\S+$/.test(email)) {
            showBookingError("Please enter a valid email address.");
            return;
        }

        if (!service) {
            showBookingError("Please select a valid service.");
            serviceSelect.focus();
            return;
        }

        if (!selectedPkg) {
            showBookingError("Please select a package before proceeding to billing.");
            packageSelect.focus();
            return;
        }

        const amount = Number(selectedPkg.price);
        if (!Number.isFinite(amount) || amount <= 0) {
            showBookingError("Invalid package price. Please re-select your package.");
            return;
        }

        if (!title || !date || !location) {
            showBookingError("Please complete Project Title, Preferred Date, and Project Location.");
            return;
        }

        if (new Date(date + "T00:00:00") < new Date(todayString + "T00:00:00")) {
            showBookingError("Please select today or a future project date.");
            projectDate.focus();
            return;
        }

        // CREATE & SAVE BOOKING OBJECT
        const booking = {
            bookingId: "ACE" + Date.now(),
            userId: user.id || user.userId || user.email,
            customerName: name,
            customerEmail: email,
            customerPhone: phone,

            serviceId: service.serviceId,
            serviceName: service.name,
            packageId: selectedPkg.packageId,
            packageName: selectedPkg.packageType,
            packageFeatures: selectedPkg.features || [],

            projectTitle: title,
            projectDescription: description,
            shootDate: date,
            projectDate: date,
            location: location,
            budget: selectedBudget,

            amount: amount,
            status: "Pending",
            paymentStatus: "Pending",
            createdAt: new Date().toISOString()
        };

        const savedBooking = ACE_API.addBooking(booking);

        if (!savedBooking) {
            showBookingError("Unable to save booking. Please try again.");
            return;
        }

        ACE_API.clearSelectedService();

        // CONTINUE TO PAYMENT PAGE
        window.location.href = "payment.html";
    });

    console.log("ACE PRODUCTION booking system initialized.");

});

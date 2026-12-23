/* ==========================================
   ACE PRODUCTION - SERVICE PACKAGE SYSTEM
========================================== */

document.addEventListener("DOMContentLoaded", function () {

    if (typeof ACE_API === "undefined") {
        console.error("ACE_API is not loaded.");
        return;
    }

    const serviceCards = [
        {
            serviceId: "SRV001",
            cardId: "editingCard",
            selectId: "editingPackage",
            priceId: "editingPrice",
            featuresId: "editingFeatures",
            buttonId: "editingSelectBtn",
            errorId: "editingError"
        },
        {
            serviceId: "SRV002",
            cardId: "shootingCard",
            selectId: "shootingPackage",
            priceId: "shootingPrice",
            featuresId: "shootingFeatures",
            buttonId: "shootingSelectBtn",
            errorId: "shootingError"
        },
        {
            serviceId: "SRV003",
            cardId: "combinedCard",
            selectId: "combinedPackage",
            priceId: "combinedPrice",
            featuresId: "combinedFeatures",
            buttonId: "combinedSelectBtn",
            errorId: "combinedError"
        }
    ];

    const formatPrice = price =>
        "₹" + Number(price || 0).toLocaleString("en-IN");

    const params = new URLSearchParams(window.location.search);
    const requestedService = (params.get("service") || "").trim().toLowerCase();

    serviceCards.forEach(card => {

        const select = document.getElementById(card.selectId);
        const price = document.getElementById(card.priceId);
        const features = document.getElementById(card.featuresId);
        const button = document.getElementById(card.buttonId);
        const errorBox = document.getElementById(card.errorId);
        const cardEl = document.getElementById(card.cardId);

        if (!select || !price || !features || !button) return;

        const packages = ACE_API.getPackagesByService(card.serviceId);

        // Clear any hardcoded placeholder duplication and rebuild package options
        select.innerHTML = '<option value="">Choose a package</option>';

        packages.forEach(pkg => {
            const option = document.createElement("option");
            option.value = pkg.packageId;
            option.textContent = `${pkg.packageType} - ${formatPrice(pkg.price)}`;
            select.appendChild(option);
        });

        function renderSelectedPackage() {
            const selectedPackage = packages.find(
                pkg => pkg.packageId === select.value
            );

            features.replaceChildren();
            if (errorBox) errorBox.classList.add("d-none");

            if (!selectedPackage) {
                const defaultService = ACE_API.getServices().find(
                    s => s.serviceId === card.serviceId
                );
                price.textContent = defaultService
                    ? `From ${formatPrice(defaultService.price)}`
                    : "Select a package";
                return;
            }

            price.textContent = formatPrice(selectedPackage.price);

            selectedPackage.features.forEach(feature => {
                const li = document.createElement("li");
                li.textContent = feature;
                features.appendChild(li);
            });
        }

        // Default to the first package (Basic) so features & packages are immediately visible
        if (packages.length > 0) {
            select.value = packages[0].packageId;
            renderSelectedPackage();
        }

        select.addEventListener("change", renderSelectedPackage);

        // Highlight card if navigated via ?service=...
        if (requestedService && cardEl) {
            const svc = ACE_API.getServices().find(s => s.serviceId === card.serviceId);
            if (
                requestedService === card.serviceId.toLowerCase() ||
                (svc && (svc.slug === requestedService || svc.name.toLowerCase() === requestedService))
            ) {
                cardEl.classList.add("border-light");
                cardEl.scrollIntoView({ behavior: "smooth", block: "center" });
            }
        }

        button.addEventListener("click", function () {
            const selectedPackage = packages.find(
                pkg => pkg.packageId === select.value
            );

            if (!selectedPackage) {
                if (errorBox) {
                    errorBox.textContent = "Please select a package before proceeding.";
                    errorBox.classList.remove("d-none");
                } else {
                    alert("Please select a package first.");
                }
                select.focus();
                return;
            }

            const selectedService = ACE_API.getServices().find(
                service => service.serviceId === card.serviceId
            );

            if (!selectedService) {
                alert("Service information not found.");
                return;
            }

            const selection = {
                serviceId: selectedService.serviceId,
                serviceName: selectedService.name,
                slug: selectedService.slug || "",
                packageId: selectedPackage.packageId,
                packageName: selectedPackage.packageType,
                amount: selectedPackage.price,
                features: selectedPackage.features
            };

            ACE_API.setSelectedService(selection);
            window.location.href = "booking.html";
        });

    });

});

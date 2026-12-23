// =====================================
// ACE PRODUCTION - PAYMENT SYSTEM
// =====================================

document.addEventListener("DOMContentLoaded", function () {

    const paymentForm = document.getElementById("paymentForm") || document.getElementById("checkoutForm");
    if (!paymentForm) return;

    // =====================================
    // 1. CHECK AUTHENTICATION & API
    // =====================================

    if (typeof ACE_API === "undefined" || typeof Auth === "undefined") {
        alert("System modules could not be loaded.");
        return;
    }

    if (!Auth.requireLogin()) {
        return;
    }

    const user = Auth.getCurrentUser();
    const userId = user.id ?? user.userId ?? user.email;

    // =====================================
    // 2. GET CURRENT BOOKING
    // =====================================

    let booking = ACE_API.getCurrentBooking();

    if (!booking || String(booking.userId) !== String(userId)) {
        // Fallback: check if user has a pending booking in storage
        const userBookings = ACE_API.getUserBookings(userId);
        const latestPending = userBookings
            .slice()
            .reverse()
            .find(item => String(item.paymentStatus || "").toLowerCase() === "pending");

        if (latestPending) {
            booking = latestPending;
            ACE_API.setCurrentBooking(booking);
        }
    }

    if (!booking || String(booking.userId) !== String(userId)) {
        alert("No active booking found. Please book a service and package first.");
        window.location.href = "Services.html";
        return;
    }

    const subtotal = Number(booking.amount);

    if (!Number.isFinite(subtotal) || subtotal <= 0) {
        alert("Invalid booking amount.");
        window.location.href = "booking.html";
        return;
    }

    const gst = Math.round(subtotal * 0.18);
    const totalAmount = subtotal + gst;

    function formatINR(value) {
        return Number(value || 0).toLocaleString("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0
        });
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, ch => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[ch]);
    }

    // =====================================
    // 3. DISPLAY ORDER SUMMARY & TOTALS
    // =====================================

    const orderSummary = document.getElementById("orderSummary");
    const subtotalEl = document.getElementById("subtotal");
    const gstEl = document.getElementById("gst");
    const totalEl = document.getElementById("total");

    if (orderSummary) {
        orderSummary.innerHTML = `
            <p><span>Booking ID</span><strong>${escapeHTML(booking.bookingId)}</strong></p>
            <p><span>Customer</span><strong>${escapeHTML(booking.customerName)}</strong></p>
            <p><span>Service</span><strong>${escapeHTML(booking.serviceName)}</strong></p>
            <p><span>Package</span><strong>${escapeHTML(booking.packageName || "Standard")}</strong></p>
            <p><span>Project</span><strong>${escapeHTML(booking.projectTitle)}</strong></p>
            <p><span>Shoot Date</span><strong>${escapeHTML(booking.shootDate || booking.projectDate || "TBD")}</strong></p>
            <p><span>Location</span><strong>${escapeHTML(booking.location || "TBD")}</strong></p>
        `;
    }

    if (subtotalEl) subtotalEl.textContent = formatINR(subtotal);
    if (gstEl) gstEl.textContent = formatINR(gst);
    if (totalEl) totalEl.textContent = formatINR(totalAmount);

    // =====================================
    // 4. PAYMENT METHOD TOGGLING
    // =====================================

    const upiFields = document.getElementById("upiFields");
    const cardFields = document.getElementById("cardFields");
    const bankFields = document.getElementById("bankFields");
    const cashFields = document.getElementById("cashFields");
    const otpSection = document.getElementById("otpSection");

    function updatePaymentFields() {
        const selected = document.querySelector('input[name="paymentMethod"]:checked');
        const method = selected ? selected.value.toLowerCase() : "upi";

        if (upiFields) upiFields.classList.toggle("d-none", method !== "upi");
        if (cardFields) cardFields.classList.toggle("d-none", method !== "card");
        if (bankFields) bankFields.classList.toggle("d-none", method !== "net banking");
        if (cashFields) cashFields.classList.toggle("d-none", method !== "cash");
        if (otpSection) otpSection.classList.toggle("d-none", method === "cash");
    }

    document.querySelectorAll('input[name="paymentMethod"]').forEach(radio => {
        radio.addEventListener("change", updatePaymentFields);
    });
    updatePaymentFields();

    // =====================================
    // 5. DEMO OTP VERIFICATION
    // =====================================

    const DEMO_OTP = "123456";
    let otpVerified = false;

    const otpInput = document.getElementById("otpInput");
    const verifyOtpBtn = document.getElementById("verifyOTP");
    const otpStatus = document.getElementById("otpStatus");
    const demoOtpHint = document.getElementById("demoOtpHint");

    if (demoOtpHint) {
        demoOtpHint.textContent = `Demo OTP: ${DEMO_OTP}`;
    }

    if (verifyOtpBtn && otpInput) {
        verifyOtpBtn.addEventListener("click", function (event) {
            event.preventDefault();
            const entered = otpInput.value.trim();

            if (entered === DEMO_OTP) {
                otpVerified = true;
                if (otpStatus) {
                    otpStatus.textContent = "OTP verified successfully.";
                    otpStatus.className = "small text-success mt-2";
                }
            } else {
                otpVerified = false;
                if (otpStatus) {
                    otpStatus.textContent = `Invalid OTP. Please enter demo OTP: ${DEMO_OTP}`;
                    otpStatus.className = "small text-danger mt-2";
                }
                otpInput.focus();
            }
        });
    }

    // =====================================
    // 6. SUBMIT PAYMENT
    // =====================================

    const paymentError = document.getElementById("paymentError");

    function showPaymentError(msg) {
        if (paymentError) {
            paymentError.textContent = msg;
            paymentError.classList.remove("d-none");
        } else {
            alert(msg);
        }
    }

    paymentForm.addEventListener("submit", function (event) {
        event.preventDefault();
        if (paymentError) paymentError.classList.add("d-none");

        const selectedMethod = document.querySelector('input[name="paymentMethod"]:checked');
        if (!selectedMethod) {
            showPaymentError("Please select a payment method.");
            return;
        }

        const paymentMethod = selectedMethod.value.trim();
        const methodLower = paymentMethod.toLowerCase();
        const isCash = methodLower === "cash";

        // Validate method-specific inputs
        if (methodLower === "upi") {
            const upiId = document.getElementById("upiId");
            if (upiId && !upiId.value.trim().includes("@")) {
                showPaymentError("Please enter a valid UPI ID (e.g., name@upi).");
                upiId.focus();
                return;
            }
        } else if (methodLower === "card") {
            const cardHolder = document.getElementById("cardHolder");
            const cardNumber = document.getElementById("cardNumber");
            const cardExpiry = document.getElementById("cardExpiry");
            const cardCvv = document.getElementById("cardCvv");
            if (
                (cardHolder && !cardHolder.value.trim()) ||
                (cardNumber && cardNumber.value.replace(/\s+/g, "").length < 12) ||
                (cardExpiry && !cardExpiry.value.trim()) ||
                (cardCvv && cardCvv.value.trim().length < 3)
            ) {
                showPaymentError("Please complete your card details.");
                return;
            }
        } else if (methodLower === "net banking") {
            const bankSelect = document.getElementById("bankSelect");
            if (bankSelect && (!bankSelect.value || bankSelect.value === "Select Bank")) {
                showPaymentError("Please select your bank.");
                bankSelect.focus();
                return;
            }
        }

        if (!isCash && otpInput && !otpVerified) {
            if (otpInput.value.trim() === DEMO_OTP) {
                otpVerified = true;
            } else {
                showPaymentError(`Please verify your OTP first (Demo OTP: ${DEMO_OTP}).`);
                if (otpInput) otpInput.focus();
                return;
            }
        }

        const paymentStatus = isCash ? "Pending" : "Demo Successful";
        const transactionId = "DEMO" + Date.now();

        const payment = {
            paymentId: "PAY" + Date.now(),
            bookingId: booking.bookingId,
            userId: userId,
            subtotal: subtotal,
            gst: gst,
            amount: totalAmount,
            paymentMethod: paymentMethod,
            paymentStatus: paymentStatus,
            transactionId: transactionId,
            paymentDate: new Date().toISOString()
        };

        try {
            const savedPayment = ACE_API.addPayment(payment);
            if (!savedPayment) {
                throw new Error("Could not save payment.");
            }

            const bookingUpdates = {
                paymentStatus: paymentStatus,
                paymentMethod: paymentMethod,
                status: isCash ? "Pending" : "Confirmed",
                subtotal: subtotal,
                gst: gst,
                totalAmount: totalAmount
            };

            ACE_API.updateBooking(booking.bookingId, bookingUpdates);

            window.location.href = "Invoice.html";

        } catch (error) {
            console.error("Payment processing error:", error);
            showPaymentError("Unable to save payment details. Please try again.");
        }
    });

});

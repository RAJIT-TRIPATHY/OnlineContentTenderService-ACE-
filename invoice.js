// =====================================
// ACE PRODUCTION - INVOICE SYSTEM
// =====================================

document.addEventListener("DOMContentLoaded", function () {

    if (typeof ACE_API === "undefined" || typeof Auth === "undefined") {
        console.error("Api.js or AppAuth.js is not loaded.");
        return;
    }

    if (!Auth.requireLogin()) {
        return;
    }

    const user = Auth.getCurrentUser();
    const userId = user.id ?? user.userId ?? user.email;

    let booking = ACE_API.getCurrentBooking();
    let payment = ACE_API.getCurrentPayment();

    // If no current booking, try most recent user booking
    if (!booking) {
        const userBookings = ACE_API.getUserBookings(userId);
        if (userBookings.length > 0) {
            booking = userBookings[userBookings.length - 1];
            ACE_API.setCurrentBooking(booking);
        }
    }

    // Match payment to booking
    if (booking && (!payment || String(payment.bookingId) !== String(booking.bookingId))) {
        payment = ACE_API.getPayments()
            .slice()
            .reverse()
            .find(p => String(p.bookingId) === String(booking.bookingId)) || null;
        if (payment) {
            ACE_API.setCurrentPayment(payment);
        }
    }

    const invoiceContainer = document.querySelector(".invoice-container");

    if (!booking) {
        if (invoiceContainer) {
            invoiceContainer.innerHTML = `
                <div class="text-center py-5">
                    <h2>No Invoice Available</h2>
                    <p class="text-muted">You do not have an active booking invoice yet.</p>
                    <a href="Services.html" class="btn btn-dark me-2">Explore Services</a>
                    <a href="Dashboard.html" class="btn btn-outline-dark">Go to Dashboard</a>
                </div>
            `;
        }
        return;
    }

    const formatINR = val => "₹" + Number(val || 0).toLocaleString("en-IN", {
        maximumFractionDigits: 2
    });

    const subtotal = Number(payment?.subtotal ?? booking.subtotal ?? booking.amount ?? 0);
    const gst = Number(payment?.gst ?? booking.gst ?? Math.round(subtotal * 0.18));
    const total = Number(payment?.amount ?? booking.totalAmount ?? (subtotal + gst));

    const invoiceNumberEl = document.getElementById("invoiceNumber");
    const customerDetailsEl = document.getElementById("customerDetails");
    const bookingDetailsEl = document.getElementById("bookingDetails");
    const invoiceItemsEl = document.getElementById("invoiceItems");
    const invoiceSubtotalEl = document.getElementById("invoiceSubtotal");
    const invoiceGSTEl = document.getElementById("invoiceGST");
    const invoiceTotalEl = document.getElementById("invoiceTotal");
    const paymentMethodEl = document.getElementById("paymentMethod");
    const paymentStatusEl = document.getElementById("paymentStatus");

    const invoiceNum = `ACE-INV-${booking.bookingId}`;

    if (invoiceNumberEl) invoiceNumberEl.textContent = invoiceNum;

    if (customerDetailsEl) {
        customerDetailsEl.innerHTML = `
            <strong>${escapeHTML(booking.customerName || user.name || "")}</strong><br>
            ${escapeHTML(booking.customerEmail || user.email || "")}<br>
            ${escapeHTML(booking.customerPhone || user.phone || "")}
        `;
    }

    if (bookingDetailsEl) {
        bookingDetailsEl.innerHTML = `
            <strong>Booking ID:</strong> ${escapeHTML(booking.bookingId)}<br>
            <strong>Project:</strong> ${escapeHTML(booking.projectTitle || "Production Project")}<br>
            <strong>Shoot Date:</strong> ${escapeHTML(booking.shootDate || booking.projectDate || "TBD")}<br>
            <strong>Location:</strong> ${escapeHTML(booking.location || "TBD")}
        `;
    }

    if (invoiceItemsEl) {
        const desc = `${booking.serviceName || "Production Service"} — ${booking.packageName || "Standard"} Package`;
        invoiceItemsEl.innerHTML = `
            <tr>
                <td>
                    <strong>${escapeHTML(desc)}</strong>
                    ${booking.projectDescription ? `<div class="small text-muted">${escapeHTML(booking.projectDescription)}</div>` : ""}
                </td>
                <td>1</td>
                <td>${formatINR(subtotal)}</td>
            </tr>
        `;
    }

    if (invoiceSubtotalEl) invoiceSubtotalEl.textContent = formatINR(subtotal);
    if (invoiceGSTEl) invoiceGSTEl.textContent = formatINR(gst);
    if (invoiceTotalEl) invoiceTotalEl.textContent = formatINR(total);

    if (paymentMethodEl) {
        paymentMethodEl.textContent = payment?.paymentMethod || booking.paymentMethod || "Not Selected";
    }

    if (paymentStatusEl) {
        const statusText = payment?.paymentStatus || booking.paymentStatus || "Pending";
        paymentStatusEl.textContent = statusText;
    }

    // Record invoice once per booking
    const existingInvoices = ACE_API.getInvoices();
    if (!existingInvoices.some(inv => String(inv.bookingId) === String(booking.bookingId))) {
        ACE_API.addInvoice({
            invoiceNumber: invoiceNum,
            bookingId: booking.bookingId,
            paymentId: payment?.paymentId || null,
            userId: userId,
            subtotal,
            gst,
            total
        });
    }

    const downloadPdfBtn = document.getElementById("downloadPDF");
    if (downloadPdfBtn) {
        downloadPdfBtn.addEventListener("click", function () {
            document.title = `${invoiceNum} - ACE PRODUCTION`;
            window.print();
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

});

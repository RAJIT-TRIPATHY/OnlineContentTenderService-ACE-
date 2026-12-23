document.addEventListener("DOMContentLoaded", function () {

    // ==========================================
    // 0. REQUIRE AUTHENTICATION
    // ==========================================

    if (typeof Auth !== "undefined" && !Auth.requireLogin()) {
        return;
    }

    // ==========================================
    // 1. STORAGE
    // ==========================================

    function readStorage(key) {
        try {
            const data = JSON.parse(localStorage.getItem(key));
            return Array.isArray(data) ? data : [];
        } catch (error) {
            console.error("Storage error:", key, error);
            return [];
        }
    }

    const bookings = (typeof ACE_API !== "undefined") ? ACE_API.getBookings() : readStorage("ace_bookings");
    const payments = (typeof ACE_API !== "undefined") ? ACE_API.getPayments() : readStorage("ace_payments");
    const users = (typeof ACE_API !== "undefined") ? ACE_API.getUsers() : readStorage("ace_users");

    // Include the latest payment if it is not already in the payments list.
    try {
        const currentPayment = (typeof ACE_API !== "undefined")
            ? ACE_API.getCurrentPayment()
            : JSON.parse(localStorage.getItem("ace_current_payment"));

        if (currentPayment) {
            const exists = payments.some(payment =>
                String(payment.transactionId || payment.paymentId || payment.id || "") ===
                String(currentPayment.transactionId || currentPayment.paymentId || currentPayment.id || "")
            );

            if (!exists) {
                payments.push(currentPayment);
            }
        }
    } catch (error) {
        console.warn("Could not read current payment.", error);
    }


    // ==========================================
    // 2. HELPER FUNCTIONS
    // ==========================================

    function getValue(object, keys, fallback = "") {
        for (const key of keys) {
            if (
                object &&
                object[key] !== undefined &&
                object[key] !== null &&
                object[key] !== ""
            ) {
                return object[key];
            }
        }
        return fallback;
    }

    function formatMoney(amount) {
        return Number(amount || 0).toLocaleString("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 2
        });
    }

    function formatDisplayDate(rawDate) {
        if (!rawDate) return "Not available";
        const parsed = new Date(rawDate);
        if (isNaN(parsed.getTime())) return String(rawDate);
        return parsed.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }

    function getServiceName(booking) {
        let service = getValue(booking, [
            "serviceName",
            "service_name",
            "serviceTitle",
            "service",
            "serviceSlug",
            "service_slug"
        ], "Other");

        if (typeof service === "object" && service !== null) {
            service = getValue(service, ["name", "title"], "Other");
        }

        return String(service);
    }

    function getServicePrice(serviceName) {
        const service = String(serviceName).toLowerCase();
        if (service.includes("shooting") && service.includes("editing")) return 12999;
        if (service.includes("shooting")) return 7999;
        if (service.includes("editing")) return 2999;
        return 0;
    }

    function isPaid(paymentStatus) {
        const status = String(paymentStatus).toLowerCase().trim();
        return [
            "paid",
            "success",
            "successful",
            "demo successful",
            "completed",
            "captured"
        ].includes(status);
    }

    function getRecordDate(record) {
        return getValue(record, [
            "paymentDate",
            "paidAt",
            "createdAt",
            "bookingDate",
            "date",
            "shootDate",
            "shoot_date"
        ], "");
    }

    function getCustomerName(booking) {
        const name = getValue(booking, [
            "customerName",
            "fullName",
            "userName",
            "name"
        ], "");

        if (name) return name;

        const userId = getValue(booking, [
            "userId",
            "user_id",
            "email"
        ], "");

        const user = users.find(item =>
            String(item.userId || item.id || item.email || "") === String(userId)
        );

        return user
            ? getValue(user, ["fullName", "name", "email"], "Customer")
            : "Customer";
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }


    // ==========================================
    // 3. CONNECT BOOKINGS AND PAYMENTS
    // ==========================================

    const records = bookings.map((booking, index) => {

        const bookingId = getValue(booking, [
            "bookingId",
            "booking_id",
            "id",
            "bookingNumber",
            "booking_number"
        ], `BOOK-${index + 1}`);

        const payment = payments
            .slice()
            .reverse()
            .find(item => {
                const paymentBookingId = getValue(item, [
                    "bookingId",
                    "booking_id",
                    "bookingNumber",
                    "booking_number"
                ], "");

                return paymentBookingId !== "" &&
                    String(paymentBookingId) === String(bookingId);
            });

        const serviceName = getServiceName(booking);
        const packageName = getValue(booking, ["packageName", "packageType"], "");

        const paymentStatus = getValue(payment, [
            "paymentStatus",
            "payment_status",
            "status"
        ], getValue(booking, [
            "paymentStatus",
            "payment_status"
        ], "Pending"));

        const paymentMethod = getValue(payment, [
            "paymentMethod",
            "payment_method",
            "method"
        ], getValue(booking, [
            "paymentMethod",
            "payment_method"
        ], "Not recorded"));

        let amount = Number(getValue(payment, [
            "amount",
            "totalAmount",
            "total_amount"
        ], getValue(booking, [
            "totalAmount",
            "amount",
            "price",
            "servicePrice",
            "service_price"
        ], 0)));

        if (!amount) {
            amount = getServicePrice(serviceName);
        }

        const date = getRecordDate(payment || booking);

        return {
            bookingId,
            rawBooking: booking,
            rawPayment: payment || null,
            customer: getCustomerName(booking),
            project: getValue(booking, [
                "projectTitle",
                "project_title",
                "projectName"
            ], "Project"),
            service: packageName ? `${serviceName} (${packageName})` : serviceName,
            serviceBase: serviceName,
            method: paymentMethod,
            amount,
            status: paymentStatus,
            paid: isPaid(paymentStatus),
            date
        };
    });

    const paidRecords = records.filter(record => record.paid);

    const pendingRecords = records.filter(record =>
        !record.paid &&
        String(record.status).toLowerCase().includes("pending")
    );

    const totalSales = paidRecords.reduce(
        (sum, record) => sum + record.amount, 0
    );


    // ==========================================
    // 4. UPDATE DASHBOARD CARDS
    // ==========================================

    const setElText = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    };

    setElText("totalSales", formatMoney(totalSales));
    setElText("totalBookings", records.length);
    setElText("paidBookings", paidRecords.length);
    setElText("pendingPayments", pendingRecords.length);
    setElText("currentYear", new Date().getFullYear());


    // ==========================================
    // 5. UPDATE SALES TABLE
    // ==========================================

    const tableBody = document.getElementById("salesTableBody");

    if (tableBody) {
        if (records.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="8" class="text-center text-muted py-4">
                        No booking records available yet. <a href="Services.html" class="text-white">Book a service</a> to get started.
                    </td>
                </tr>
            `;
        } else {
            tableBody.innerHTML = records.slice().reverse().map(record => {
                const statusClass = record.paid ? "success" : "warning text-dark";
                const actionButtons = record.paid
                    ? `<button type="button" class="btn btn-sm btn-outline-light" data-action="invoice" data-booking-id="${escapeHTML(record.bookingId)}">Invoice</button>`
                    : `<button type="button" class="btn btn-sm btn-light me-1" data-action="pay" data-booking-id="${escapeHTML(record.bookingId)}">Pay</button>
                       <button type="button" class="btn btn-sm btn-outline-light" data-action="invoice" data-booking-id="${escapeHTML(record.bookingId)}">Invoice</button>`;

                return `
                    <tr>
                        <td>${escapeHTML(record.bookingId)}</td>
                        <td>${escapeHTML(formatDisplayDate(record.date))}</td>
                        <td>${escapeHTML(record.customer)}</td>
                        <td>${escapeHTML(record.service)}</td>
                        <td>${escapeHTML(record.method)}</td>
                        <td>${formatMoney(record.amount)}</td>
                        <td>
                            <span class="badge bg-${statusClass}">
                                ${escapeHTML(record.status)}
                            </span>
                        </td>
                        <td>${actionButtons}</td>
                    </tr>
                `;
            }).join("");

            tableBody.querySelectorAll("button[data-action]").forEach(btn => {
                btn.addEventListener("click", function () {
                    const bId = this.dataset.bookingId;
                    const rec = records.find(r => String(r.bookingId) === String(bId));
                    if (!rec || typeof ACE_API === "undefined") return;

                    ACE_API.setCurrentBooking(rec.rawBooking);
                    if (rec.rawPayment) {
                        ACE_API.setCurrentPayment(rec.rawPayment);
                    }

                    if (this.dataset.action === "pay") {
                        window.location.href = "payment.html";
                    } else {
                        window.location.href = "Invoice.html";
                    }
                });
            });
        }
    }


    // ==========================================
    // 6. MONTHLY SALES TREND - LINE CHART
    // ==========================================

    function getMonthlySales() {
        const result = [];
        const now = new Date();

        for (let i = 5; i >= 0; i--) {
            const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const month = monthDate.getMonth();
            const year = monthDate.getFullYear();

            const label = monthDate.toLocaleString("en-IN", {
                month: "short",
                year: "numeric"
            });

            const total = paidRecords.reduce((sum, record) => {
                const date = new Date(record.date);
                if (
                    record.date &&
                    !isNaN(date.getTime()) &&
                    date.getMonth() === month &&
                    date.getFullYear() === year
                ) {
                    return sum + record.amount;
                }
                return sum;
            }, 0);

            result.push({ label, total });
        }

        return result;
    }


    // ==========================================
    // 7. SERVICE-WISE & PAYMENT METHOD DATA
    // ==========================================

    const serviceSales = {};
    paidRecords.forEach(record => {
        serviceSales[record.serviceBase] =
            (serviceSales[record.serviceBase] || 0) + record.amount;
    });

    const serviceLabels = Object.keys(serviceSales);
    const serviceValues = Object.values(serviceSales);

    const paymentSales = {};
    paidRecords.forEach(record => {
        paymentSales[record.method] =
            (paymentSales[record.method] || 0) + record.amount;
    });

    const paymentLabels = Object.keys(paymentSales);
    const paymentValues = Object.values(paymentSales);


    // ==========================================
    // 8. CREATE CHARTS (DARK THEME)
    // ==========================================

    if (typeof Chart !== "undefined") {
        Chart.defaults.color = "#cbd5e1";
        Chart.defaults.borderColor = "rgba(255, 255, 255, 0.1)";
    }

    function createChart(canvasId, config) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        if (typeof Chart === "undefined") {
            console.error("Chart.js library was not loaded.");
            return;
        }
        return new Chart(canvas, config);
    }

    const monthlyData = getMonthlySales();

    createChart("salesTrendChart", {
        type: "line",
        data: {
            labels: monthlyData.map(item => item.label),
            datasets: [{
                label: "Monthly Sales (₹)",
                data: monthlyData.map(item => item.total),
                borderColor: "#e2e8f0",
                backgroundColor: "rgba(198, 208, 224, 0.18)",
                pointBackgroundColor: "#ffffff",
                fill: true,
                tension: 0.35
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true
                }
            }
        }
    });

    createChart("serviceDistributionChart", {
        type: "pie",
        data: {
            labels: serviceLabels.length ? serviceLabels : ["No sales data"],
            datasets: [{
                data: serviceValues.length ? serviceValues : [1],
                backgroundColor: [
                    "#e2e8f0",
                    "#94a3b8",
                    "#64748b",
                    "#475569",
                    "#334155"
                ],
                borderColor: "#151515"
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false
        }
    });

    createChart("salesComparisonChart", {
        type: "bar",
        data: {
            labels: serviceLabels.length ? serviceLabels : ["No sales data"],
            datasets: [{
                label: "Sales Amount (₹)",
                data: serviceValues.length ? serviceValues : [0],
                backgroundColor: "#cbd5e1",
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true
                }
            }
        }
    });

    createChart("paymentMethodChart", {
        type: "doughnut",
        data: {
            labels: paymentLabels.length ? paymentLabels : ["No payment data"],
            datasets: [{
                data: paymentValues.length ? paymentValues : [1],
                backgroundColor: [
                    "#f8fafc",
                    "#cbd5e1",
                    "#94a3b8",
                    "#475569"
                ],
                borderColor: "#151515"
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false
        }
    });


    // ==========================================
    // 9. EXPORT CSV & EXCEL REPORTS
    // ==========================================

    function getReportData() {
        return paidRecords.map(record => ({
            "Booking ID": record.bookingId,
            "Date": formatDisplayDate(record.date),
            "Customer": record.customer,
            "Project": record.project,
            "Service": record.service,
            "Payment Method": record.method,
            "Amount (INR)": record.amount,
            "Payment Status": record.status
        }));
    }

    const csvBtn = document.getElementById("downloadCsvBtn");
    if (csvBtn) {
        csvBtn.addEventListener("click", function () {
            const reportData = getReportData();
            if (reportData.length === 0) {
                alert("There are no paid sales records to export.");
                return;
            }

            if (typeof ACE_API !== "undefined") {
                ACE_API.exportCSV(reportData, "ACE_Production_Sales_Report.csv");
            }
        });
    }

    const excelBtn = document.getElementById("downloadExcelBtn");
    if (excelBtn) {
        excelBtn.addEventListener("click", function () {
            if (typeof XLSX === "undefined") {
                alert("Excel export library is not loaded. Check your internet connection.");
                return;
            }

            const reportData = getReportData();
            if (reportData.length === 0) {
                alert("There are no paid sales records to export.");
                return;
            }

            const worksheet = XLSX.utils.json_to_sheet(reportData);
            worksheet["!cols"] = [
                { wch: 18 }, { wch: 18 }, { wch: 24 }, { wch: 24 },
                { wch: 28 }, { wch: 20 }, { wch: 18 }, { wch: 18 }
            ];

            const summaryData = [
                ["ACE PRODUCTION PVT. LTD."],
                ["Sales Report"],
                [],
                ["Total Sales (INR)", totalSales],
                ["Total Bookings", records.length],
                ["Paid Bookings", paidRecords.length],
                ["Pending Payments", pendingRecords.length]
            ];

            const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
            const workbook = XLSX.utils.book_new();

            XLSX.utils.book_append_sheet(workbook, worksheet, "Sales Records");
            XLSX.utils.book_append_sheet(workbook, summarySheet, "Summary");

            XLSX.writeFile(workbook, "ACE_Production_Sales_Report.xlsx");
        });
    }


    // ==========================================
    // 10. LOGOUT
    // ==========================================

    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", function () {
            if (typeof Auth !== "undefined") {
                Auth.logout();
            } else {
                sessionStorage.removeItem("ace_current_user");
                localStorage.removeItem("ace_current_user");
                window.location.href = "Applogin.html";
            }
        });
    }

    console.log("ACE PRODUCTION dashboard loaded successfully.");

});

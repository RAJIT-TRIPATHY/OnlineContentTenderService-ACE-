
document.addEventListener("DOMContentLoaded", function () {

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

    const bookings = readStorage("ace_bookings");
    const payments = readStorage("ace_payments");
    const users = readStorage("ace_users");

    // Include the latest payment if it is not already in the payments list.
    try {
        const currentPayment = JSON.parse(
            localStorage.getItem("ace_current_payment")
        );

        if (currentPayment) {
            const exists = payments.some(payment =>
                String(payment.transactionId || payment.id || "") ===
                String(currentPayment.transactionId || currentPayment.id || "")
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

        if (service.includes("shooting") && service.includes("editing")) {
            return 12999;
        }

        if (service.includes("shooting")) {
            return 7999;
        }

        if (service.includes("editing")) {
            return 2999;
        }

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
            String(item.userId || item.id || item.email || "") ===
            String(userId)
        );

        return user
            ? getValue(user, ["fullName", "name", "email"], "Customer")
            : "Customer";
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

        const payment = payments.find(item => {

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
            customer: getCustomerName(booking),
            project: getValue(booking, [
                "projectTitle",
                "project_title",
                "projectName"
            ], "Project"),
            service: serviceName,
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

    document.getElementById("totalSales").textContent =
        formatMoney(totalSales);

    document.getElementById("totalBookings").textContent =
        records.length;

    document.getElementById("paidBookings").textContent =
        paidRecords.length;

    document.getElementById("pendingPayments").textContent =
        pendingRecords.length;

    document.getElementById("currentYear").textContent =
        new Date().getFullYear();


    // ==========================================
    // 5. UPDATE SALES TABLE
    // ==========================================

    const tableBody = document.getElementById("salesTableBody");

    if (records.length === 0) {

        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center text-muted py-4">
                    No booking records available yet.
                </td>
            </tr>
        `;

    } else {

        tableBody.innerHTML = records.slice().reverse().map(record => {

            const statusClass = record.paid
                ? "success"
                : "warning";

            return `
                <tr>
                    <td>${escapeHTML(record.bookingId)}</td>
                    <td>${escapeHTML(record.date || "Not available")}</td>
                    <td>${escapeHTML(record.customer)}</td>
                    <td>${escapeHTML(record.service)}</td>
                    <td>${escapeHTML(record.method)}</td>
                    <td>${formatMoney(record.amount)}</td>
                    <td>
                        <span class="badge bg-${statusClass}">
                            ${escapeHTML(record.status)}
                        </span>
                    </td>
                </tr>
            `;

        }).join("");
    }


    // Prevent stored user data from being interpreted as HTML.
    function escapeHTML(value) {
        return String(value).replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }


    // ==========================================
    // 6. MONTHLY SALES TREND - LINE CHART
    // ==========================================

    function getMonthlySales() {

        const result = [];
        const now = new Date();

        for (let i = 5; i >= 0; i--) {

            const monthDate = new Date(
                now.getFullYear(),
                now.getMonth() - i,
                1
            );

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
    // 7. SERVICE-WISE SALES DATA
    // ==========================================

    const serviceSales = {};

    paidRecords.forEach(record => {

        serviceSales[record.service] =
            (serviceSales[record.service] || 0) + record.amount;

    });

    const serviceLabels = Object.keys(serviceSales);
    const serviceValues = Object.values(serviceSales);


    // ==========================================
    // 8. PAYMENT METHOD DATA
    // ==========================================

    const paymentSales = {};

    paidRecords.forEach(record => {

        paymentSales[record.method] =
            (paymentSales[record.method] || 0) + record.amount;

    });

    const paymentLabels = Object.keys(paymentSales);
    const paymentValues = Object.values(paymentSales);


    // ==========================================
    // 9. CREATE CHARTS
    // ==========================================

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

    // LINE CHART
    createChart("salesTrendChart", {
        type: "line",

        data: {
            labels: monthlyData.map(item => item.label),

            datasets: [{
                label: "Monthly Sales (₹)",
                data: monthlyData.map(item => item.total),
                borderColor: "#171717",
                backgroundColor: "rgba(23,23,23,0.12)",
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


    // PIE CHART
    createChart("serviceDistributionChart", {
        type: "pie",

        data: {
            labels: serviceLabels.length
                ? serviceLabels
                : ["No sales data"],

            datasets: [{
                data: serviceValues.length
                    ? serviceValues
                    : [1],

                backgroundColor: [
                    "#171717",
                    "#666666",
                    "#999999",
                    "#C4C4C4",
                    "#DADADA"
                ]
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false
        }
    });


    // BAR CHART
    createChart("salesComparisonChart", {
        type: "bar",

        data: {
            labels: serviceLabels.length
                ? serviceLabels
                : ["No sales data"],

            datasets: [{
                label: "Sales Amount (₹)",
                data: serviceValues.length
                    ? serviceValues
                    : [0],

                backgroundColor: "#333333",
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


    // DOUGHNUT CHART
    createChart("paymentMethodChart", {
        type: "doughnut",

        data: {
            labels: paymentLabels.length
                ? paymentLabels
                : ["No payment data"],

            datasets: [{
                data: paymentValues.length
                    ? paymentValues
                    : [1],

                backgroundColor: [
                    "#171717",
                    "#555555",
                    "#888888",
                    "#BBBBBB"
                ]
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false
        }
    });


    // ==========================================
    // 10. PREPARE REPORT DATA
    // ==========================================

    function getReportData() {

        return paidRecords.map(record => ({
            "Booking ID": record.bookingId,
            "Date": record.date,
            "Customer": record.customer,
            "Project": record.project,
            "Service": record.service,
            "Payment Method": record.method,
            "Amount (INR)": record.amount,
            "Payment Status": record.status
        }));
    }


    // ==========================================
    // 11. DOWNLOAD CSV REPORT
    // ==========================================

    document.getElementById("downloadCsvBtn")
        .addEventListener("click", function () {

            const reportData = getReportData();

            if (reportData.length === 0) {
                alert("There are no paid sales records to export.");
                return;
            }

            const headers = Object.keys(reportData[0]);

            const csvRows = [
                headers.join(","),

                ...reportData.map(row =>
                    headers.map(header =>
                        `"${String(row[header] ?? "").replace(/"/g, '""')}"`
                    ).join(",")
                )
            ];

            const csvContent = "\uFEFF" + csvRows.join("\n");

            const blob = new Blob(
                [csvContent],
                { type: "text/csv;charset=utf-8;" }
            );

            const link = document.createElement("a");

            const url = URL.createObjectURL(blob);

            link.href = url;
            link.download = "ACE_Production_Sales_Report.csv";

            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            URL.revokeObjectURL(url);
        });


    // ==========================================
    // 12. DOWNLOAD EXCEL REPORT
    // ==========================================

    document.getElementById("downloadExcelBtn")
        .addEventListener("click", function () {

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
                { wch: 18 },
                { wch: 18 },
                { wch: 24 },
                { wch: 24 },
                { wch: 25 },
                { wch: 20 },
                { wch: 18 },
                { wch: 18 }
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

            const summarySheet =
                XLSX.utils.aoa_to_sheet(summaryData);

            const workbook = XLSX.utils.book_new();

            XLSX.utils.book_append_sheet(
                workbook,
                worksheet,
                "Sales Records"
            );

            XLSX.utils.book_append_sheet(
                workbook,
                summarySheet,
                "Summary"
            );

            XLSX.writeFile(
                workbook,
                "ACE_Production_Sales_Report.xlsx"
            );
        });


    // ==========================================
    // 13. LOGOUT
    // ==========================================

    document.getElementById("logoutBtn")
        .addEventListener("click", function () {

            sessionStorage.removeItem("ace_current_user");

            window.location.href = "Applogin.html";
        });


    console.log("ACE PRODUCTION dashboard loaded successfully.");

});

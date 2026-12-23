const DEMO_DATA = {
    total_sales: 485000,
    conversion_rate: 76,
    satisfaction: 89,
    pricing_achievement: 94,

    labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],

    sales: [65000, 72000, 68000, 85000, 92000, 103000],
    pricing: [70000, 75000, 75000, 80000, 95000, 100000],

    customers: [65, 25, 10],

    actual: 485000,
    target: 520000,

    records: [
        { period: "January", sales: 65000, target: 70000 },
        { period: "February", sales: 72000, target: 75000 },
        { period: "March", sales: 68000, target: 75000 },
        { period: "April", sales: 85000, target: 80000 },
        { period: "May", sales: 92000, target: 95000 },
        { period: "June", sales: 103000, target: 100000 }
    ]
};

let dashboardData = DEMO_DATA;

function currency(value) {
    return "₹" + Number(value).toLocaleString("en-IN");
}

async function loadDashboard() {

    try {
        const response = await fetch(
            `${API_URL}/api/dashboard`,
            { credentials: "include" }
        );

        if (!response.ok) throw new Error("API unavailable");

        dashboardData = await response.json();

    } catch (error) {
        console.warn("Using demonstration data:", error.message);
        dashboardData = DEMO_DATA;
    }

    document.getElementById("totalSales").textContent =
        currency(dashboardData.total_sales);

    document.getElementById("conversion").textContent =
        dashboardData.conversion_rate + "%";

    document.getElementById("satisfaction").textContent =
        dashboardData.satisfaction + "%";

    document.getElementById("pricing").textContent =
        dashboardData.pricing_achievement + "%";

    createSalesChart(
        document.getElementById("chartType").value,
        dashboardData.labels,
        dashboardData.sales,
        dashboardData.pricing
    );

    createCustomerChart(dashboardData.customers);

    createTargetChart(
        dashboardData.actual,
        dashboardData.target
    );

    renderTable(dashboardData.records);
}

function renderTable(records) {

    const table = document.getElementById("salesTable");

    table.innerHTML = records.map(item => {

        const achievement = item.target
            ? ((item.sales / item.target) * 100).toFixed(1)
            : 0;

        return `
            <tr>
                <td>${escapeHTML(item.period)}</td>
                <td>${currency(item.sales)}</td>
                <td>${currency(item.target)}</td>
                <td>${achievement}%</td>
            </tr>
        `;

    }).join("");
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

document.getElementById("chartType").addEventListener("change", function() {

    createSalesChart(
        this.value,
        dashboardData.labels,
        dashboardData.sales,
        dashboardData.pricing
    );

});

// Initial loading
loadDashboard();

// Refresh analytics every 15 seconds
setInterval(loadDashboard, 15000);

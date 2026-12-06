requireRole("AUTHORITY");

async function init() {
  try {
    const res = await apiRequest("/api/complaints/analytics");
    const analytics = await res.json();

    renderStats(analytics);
    renderHeatmap(analytics.heatmapPoints || []);
    renderCategoryChart(analytics.byCategory || {});
    renderDepartmentMetrics(analytics.departmentMetrics || []);
  } catch (err) {
    document.getElementById("dashboardRoot").innerHTML =
      `<div class="empty-state">Couldn't load dashboard data — check your connection to the backend.</div>`;
  }
}

function renderStats(a) {
  const cards = [
    { label: "Total", value: a.total, color: "var(--slate-900)" },
    { label: "Pending", value: a.pending, color: "var(--amber)" },
    { label: "Verified", value: a.verified, color: "var(--primary)" },
    { label: "Assigned", value: a.assigned, color: "var(--primary-hover)" },
    { label: "In progress", value: a.inProgress, color: "var(--amber)" },
    { label: "Done", value: a.done, color: "#10B981" },
    { label: "Completed", value: a.completed, color: "var(--emerald)" },
    { label: "Escalated", value: a.escalated, color: "var(--rose)" },
    { label: "Merged", value: a.merged, color: "var(--slate-500)" },
    { label: "Avg rating", value: a.averageRating != null ? `${a.averageRating} ★` : "—", color: "#F59E0B" },
  ];
  document.getElementById("statsGrid").innerHTML = cards
    .map((c) => `<div class="dashboard-stat"><div class="num" style="color:${c.color}">${c.value}</div><div class="label">${c.label}</div></div>`)
    .join("");
}

function renderHeatmap(points) {
  const map = L.map("heatmapMap").setView([22.9734, 78.6569], 5);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(map);

  if (!points || points.length === 0) return;

  const heatCoords = points.map((p) => [p.latitude, p.longitude, p.intensity || 0.7]);
  if (typeof L.heatLayer === "function") {
    L.heatLayer(heatCoords, { radius: 26, blur: 18, maxZoom: 15 }).addTo(map);
  } else {
    points.forEach((p) => {
      L.circleMarker([p.latitude, p.longitude], { radius: 7, color: "#DC2626", fillOpacity: 0.6 }).addTo(map);
    });
  }

  const bounds = L.latLngBounds(points.map((p) => [p.latitude, p.longitude]));
  map.fitBounds(bounds, { padding: [30, 30], maxZoom: 13 });
}

function renderCategoryChart(byCategory) {
  const canvas = document.getElementById("categoryChart");
  if (!canvas || typeof Chart === "undefined") return;

  const labels = Object.keys(byCategory).map((k) => CATEGORY_LABELS[k] || k);
  const values = Object.values(byCategory);

  new Chart(canvas, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Complaints",
          data: values,
          backgroundColor: ["#2563EB", "#D97706", "#0EA5E9", "#DC2626", "#64748B"],
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0 } },
      },
    },
  });
}

function renderDepartmentMetrics(metrics) {
  const el = document.getElementById("workloadList");
  if (!metrics || metrics.length === 0) {
    el.innerHTML = `<div class="locked-note">No department metrics yet.</div>`;
    return;
  }

  const maxActive = Math.max(1, ...metrics.map((m) => m.activeCount || 0));

  el.innerHTML = `
    <table class="user-table">
      <thead>
        <tr>
          <th>Department</th>
          <th>Active load</th>
          <th>Completed</th>
          <th>Escalated</th>
          <th>Avg resolution</th>
          <th>Avg rating</th>
        </tr>
      </thead>
      <tbody>
        ${metrics
          .map(
            (m) => `
          <tr>
            <td><strong>${escapeHtml(m.departmentName)}</strong></td>
            <td>
              <div style="display:flex; align-items:center; gap:8px;">
                <div class="workload-bar-track" style="flex:1; min-width:80px;">
                  <div class="workload-bar-fill" style="width:${((m.activeCount || 0) / maxActive) * 100}%"></div>
                </div>
                <span class="workload-count">${m.activeCount}</span>
              </div>
            </td>
            <td>${m.completedCount}</td>
            <td style="color:${m.escalatedCount > 0 ? "var(--rose)" : "inherit"}; font-weight:${m.escalatedCount > 0 ? "600" : "400"};">${m.escalatedCount}</td>
            <td>${m.avgResolutionHours != null ? m.avgResolutionHours + " hrs" : "—"}</td>
            <td>${m.avgRating != null ? m.avgRating + " ★" : "—"}</td>
          </tr>
        `
          )
          .join("")}
      </tbody>
    </table>
  `;
}

init();

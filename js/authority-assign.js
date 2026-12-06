requireRole("AUTHORITY");

let departments = [];
let workloadByDept = {};

async function init() {
  try {
    const [pendingRes, deptRes, allRes] = await Promise.all([
      apiRequest("/api/complaints/by-status?status=VERIFIED&size=100"),
      apiRequest("/api/departments"),
      apiRequest("/api/complaints?size=500"),
    ]);
    const page = await pendingRes.json();
    departments = await deptRes.json();
    const allPage = await allRes.json();

    computeWorkload(allPage.content || []);
    const sorted = (page.content || []).sort((a, b) => {
      if (a.escalated !== b.escalated) return a.escalated ? -1 : 1;
      return (b.priorityScore || 0) - (a.priorityScore || 0);
    });
    render(sorted);
  } catch (err) {
    document.getElementById("assignGrid").innerHTML =
      `<div class="empty-state">Couldn't load the assignment queue — check your connection to the backend.</div>`;
  }
}

function computeWorkload(allComplaints) {
  workloadByDept = {};
  allComplaints.forEach((c) => {
    if (["ASSIGNED", "IN_PROGRESS"].includes(c.status) && c.departmentName) {
      workloadByDept[c.departmentName] = (workloadByDept[c.departmentName] || 0) + 1;
    }
  });
}

function buildDeptOptions(suggestedDept) {
  const hintLower = (suggestedDept || "").toLowerCase();
  return departments
    .map((d) => {
      const selected = hintLower && d.name.toLowerCase().includes(hintLower.split(" ")[0]) ? "selected" : "";
      return `<option value="${d.id}" ${selected}>${escapeHtml(d.name)} (${workloadByDept[d.name] || 0} active)</option>`;
    })
    .join("");
}

function render(complaints) {
  document.getElementById("resultCount").textContent = `${complaints.length} verified, awaiting assignment`;

  const grid = document.getElementById("assignGrid");
  if (complaints.length === 0) {
    grid.innerHTML = `<div class="queue-empty">Nothing waiting on assignment right now.</div>`;
    return;
  }

  grid.innerHTML = complaints
    .map(
      (c) => `
      <div class="assign-card" data-id="${c.id}">
        <div class="card-badges">
          ${statusBadgeHtml(c.status)}${priorityBadgeHtml(c.priority, c.dueDate)}${escalatedBadgeHtml(c.escalated)}
          ${c.priorityScore ? `<span class="priority-chip">Score ${Math.round(c.priorityScore)}</span>` : ""}
        </div>
        <div class="card-title">${escapeHtml(c.title)}</div>
        <div class="card-meta">${CATEGORY_LABELS[c.category] || c.category} · ${escapeHtml(c.area || "No area listed")}</div>
        ${c.aiSuggestedDepartment ? `<div class="ai-hint">AI route hint: ${escapeHtml(c.aiSuggestedDepartment)}</div>` : ""}
        <a href="detail.html?id=${c.id}" target="_blank" style="font-family:var(--font-mono); font-size:0.74rem; color:var(--primary); text-decoration:none; font-weight:600;">View full details ↗</a>
        <div class="assign-row">
          <select class="dept-select">${buildDeptOptions(c.aiSuggestedDepartment)}</select>
          <button class="btn-assign">Assign</button>
        </div>
      </div>
    `
    )
    .join("");

  grid.querySelectorAll(".assign-card").forEach((card) => {
    const id = card.dataset.id;
    const btn = card.querySelector(".btn-assign");
    const select = card.querySelector(".dept-select");
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      btn.textContent = "Assigning…";
      try {
        await apiRequest(`/api/complaints/${id}/assign/${select.value}`, { method: "POST" });
        card.remove();
      } catch (err) {
        alert(err.message || "Couldn't assign this complaint.");
        btn.disabled = false;
        btn.textContent = "Assign";
      }
    });
  });
}

init();

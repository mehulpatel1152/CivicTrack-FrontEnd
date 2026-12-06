// Shared across home.html, list.html, my-complaints.html, detail pages.

const STATUS_COLORS = {
  PENDING: "#D97706",
  VERIFIED: "#2563EB",
  ASSIGNED: "#1D4ED8",
  IN_PROGRESS: "#D97706",
  DONE: "#10B981",
  COMPLETED: "#059669",
  REJECTED: "#DC2626",
  MERGED: "#64748B",
};

const STATUS_LABELS = {
  PENDING: "Pending",
  VERIFIED: "Verified",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In progress",
  DONE: "Done",
  COMPLETED: "Completed",
  REJECTED: "Rejected",
  MERGED: "Merged",
};

const CATEGORY_LABELS = {
  ROAD: "Road",
  GARBAGE: "Garbage",
  WATER: "Water",
  ELECTRICITY: "Electricity",
  OTHER: "Other",
};

async function fetchAllComplaints() {
  const res = await apiRequest("/api/complaints?size=200&page=0");
  const page = await res.json();
  return page.content || [];
}

async function fetchNearbyComplaints(lat, lng, radiusKm) {
  const res = await apiRequest(`/api/complaints/nearby?lat=${lat}&lng=${lng}&radius=${radiusKm}`);
  return res.json();
}

async function searchComplaints(keyword) {
  const res = await apiRequest(`/api/complaints/search?keyword=${encodeURIComponent(keyword)}&size=200`);
  const page = await res.json();
  return page.content || [];
}

async function fetchUpvoteCount(complaintId) {
  try {
    const res = await apiRequest(`/api/upvotes/${complaintId}`);
    return res.json();
  } catch (_) {
    return 0;
  }
}

function mediaUrl(path) {
  if (!path) return "";
  return path.startsWith("http://") || path.startsWith("https://") ? path : `${API_BASE}${path}`;
}

function distanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function statusBadgeHtml(status) {
  return `<span class="card-badge" style="background:${STATUS_COLORS[status] || "#64748B"}">${STATUS_LABELS[status] || status}</span>`;
}

const PRIORITY_COLORS = { HIGH: "#DC2626", MEDIUM: "#D97706", LOW: "#059669" };

function priorityBadgeHtml(priority, dueDate) {
  if (!priority) return "";
  const overdue = dueDate && new Date(dueDate) < new Date();
  const label = overdue ? "OVERDUE" : priority;
  const color = overdue ? "#DC2626" : PRIORITY_COLORS[priority] || "#64748B";
  return `<span class="card-badge" style="background:${color};">${label}</span>`;
}

function escalatedBadgeHtml(escalated) {
  if (!escalated) return "";
  return `<span class="card-badge" style="background:#991B1B;">⚠ ESCALATED</span>`;
}

function complaintCardHtml(c, distance) {
  const distanceText = distance != null ? `${distance.toFixed(1)} km away` : (c.area || "Location on file");
  const ratingText = c.citizenRating ? ` · ★ ${c.citizenRating}/5` : "";
  return `
    <a class="complaint-card" href="detail.html?id=${c.id}">
      <div class="card-status-strip" style="background:${STATUS_COLORS[c.status] || "#64748B"}"></div>
      <div class="card-body">
        <div class="card-badges">
          ${statusBadgeHtml(c.status)}${priorityBadgeHtml(c.priority, c.dueDate)}${escalatedBadgeHtml(c.escalated)}
        </div>
        <div class="card-title">${escapeHtml(c.title)}</div>
        <div class="card-meta">${CATEGORY_LABELS[c.category] || c.category} · ${distanceText}${ratingText}</div>
      </div>
    </a>
  `;
}

function openLightbox(src) {
  const overlay = document.createElement("div");
  overlay.className = "lightbox-overlay";
  overlay.innerHTML = `<img src="${src}" alt="Full size preview"/>`;
  overlay.addEventListener("click", () => overlay.remove());
  document.body.appendChild(overlay);
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str || "";
  return div.innerHTML;
}

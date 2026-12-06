// Injects the top navbar into <div id="navbar-mount"></div>
// and highlights whichever page is currently active. Link set depends on role.

const NAV_LINKS_BY_ROLE = {
  USER: [
    { key: "home", label: "Map", href: "home.html" },
    { key: "list", label: "Browse", href: "list.html" },
    { key: "create", label: "Report an issue", href: "create.html" },
    { key: "mine", label: "My reports", href: "my-complaints.html" },
  ],
  VERIFIER: [
    { key: "queue", label: "Verification queue", href: "verifier-queue.html" },
  ],
  AUTHORITY: [
    { key: "assign", label: "Assign", href: "authority-assign.html" },
    { key: "approvals", label: "Approvals", href: "authority-approvals.html" },
    { key: "dashboard", label: "Dashboard", href: "authority-dashboard.html" },
  ],
  DEPARTMENT: [
    { key: "queue", label: "My assignments", href: "department-queue.html" },
  ],
  ADMIN: [
    { key: "users", label: "Users", href: "admin-users.html" },
    { key: "create-user", label: "Create user", href: "admin-create-user.html" },
    { key: "departments", label: "Departments", href: "admin-departments.html" },
  ],
};

function renderNavbar(activePage) {
  const mount = document.getElementById("navbar-mount");
  if (!mount) return;

  const email = localStorage.getItem("civictrack_email") || "";
  const role = getCurrentRole();
  const initial = email.charAt(0).toUpperCase();

  const links = NAV_LINKS_BY_ROLE[role] || NAV_LINKS_BY_ROLE.USER;

  mount.innerHTML = `
    <nav class="navbar">
      <a href="${links[0].href}" class="wordmark navbar-wordmark">CIVIC<span class="dot">·</span>TRACK</a>
      <div class="navbar-links">
        ${links
          .map(
            (l) =>
              `<a href="${l.href}" class="navbar-link ${activePage === l.key ? "active" : ""}">${l.label}</a>`
          )
          .join("")}
      </div>
      <div class="navbar-right">
        <div class="notif-wrap">
          <button class="notif-bell" id="notifBellBtn" title="Notifications" aria-label="Notifications">
            🔔<span class="notif-badge" id="notifBadge" style="display:none;">0</span>
          </button>
          <div class="notif-dropdown" id="notifDropdown" style="display:none;">
            <div class="notif-header">
              <span>Notifications</span>
              <button type="button" id="notifMarkAllBtn">Mark all read</button>
            </div>
            <div class="notif-list" id="notifList">
              <div class="notif-empty">Loading…</div>
            </div>
          </div>
        </div>
        <a href="profile.html" class="navbar-avatar" title="${email}">${initial || "?"}</a>
        <button class="navbar-logout" id="logoutBtn">Log out</button>
      </div>
    </nav>
  `;

  document.getElementById("logoutBtn").addEventListener("click", logout);
  setupNotifications();
}

async function setupNotifications() {
  const bellBtn = document.getElementById("notifBellBtn");
  const dropdown = document.getElementById("notifDropdown");
  const markAllBtn = document.getElementById("notifMarkAllBtn");
  if (!bellBtn || !dropdown) return;

  await refreshUnreadBadge();

  bellBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    const isOpen = dropdown.style.display === "block";
    dropdown.style.display = isOpen ? "none" : "block";
    if (!isOpen) {
      await loadNotificationList();
    }
  });

  document.addEventListener("click", (e) => {
    if (!dropdown.contains(e.target) && e.target !== bellBtn) {
      dropdown.style.display = "none";
    }
  });

  markAllBtn.addEventListener("click", async () => {
    try {
      await markAllNotificationsReadApi();
      await refreshUnreadBadge();
      await loadNotificationList();
    } catch (_) {}
  });
}

async function refreshUnreadBadge() {
  const badge = document.getElementById("notifBadge");
  if (!badge) return;
  try {
    const data = await fetchUnreadCountApi();
    const count = data.count || 0;
    badge.textContent = count > 99 ? "99+" : String(count);
    badge.style.display = count > 0 ? "inline-flex" : "none";
  } catch (_) {}
}

async function loadNotificationList() {
  const listEl = document.getElementById("notifList");
  if (!listEl) return;
  try {
    const items = await fetchNotificationsApi();
    if (!items || items.length === 0) {
      listEl.innerHTML = `<div class="notif-empty">No notifications yet.</div>`;
      return;
    }
    listEl.innerHTML = items
      .slice(0, 15)
      .map(
        (n) => `
        <div class="notif-item ${n.read ? "" : "unread"}" data-id="${n.id}" data-cid="${n.complaintId || ""}">
          <div class="notif-item-title">${escapeHtmlSafe(n.title)}</div>
          <div class="notif-item-msg">${escapeHtmlSafe(n.message)}</div>
        </div>
      `
      )
      .join("");

    listEl.querySelectorAll(".notif-item").forEach((el) => {
      el.addEventListener("click", async () => {
        const id = el.dataset.id;
        const cid = el.dataset.cid;
        try {
          await markNotificationReadApi(id);
        } catch (_) {}
        if (cid) {
          window.location.href = `detail.html?id=${cid}`;
        } else {
          await refreshUnreadBadge();
          await loadNotificationList();
        }
      });
    });
  } catch (_) {
    listEl.innerHTML = `<div class="notif-empty">Couldn't load notifications.</div>`;
  }
}

function escapeHtmlSafe(str) {
  const div = document.createElement("div");
  div.textContent = str || "";
  return div.innerHTML;
}

if (!isLoggedIn()) {
  window.location.href = "login.html";
}

function requireRole(requiredRole) {
  const role = getCurrentRole();
  if (role !== requiredRole) {
    alert("You don't have access to this page.");
    window.location.href = getDefaultLandingPage(role);
  }
}

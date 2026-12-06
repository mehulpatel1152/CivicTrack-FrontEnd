const ACTION_LABELS = {
  CREATED: "Complaint created",
  VERIFIED: "Verified by inspector",
  REJECTED: "Rejected",
  ASSIGNED: "Assigned to department",
  IN_PROGRESS: "Work started",
  MARKED_DONE_BY_DEPARTMENT: "Marked done by department",
  APPROVED_BY_AUTHORITY: "Approved — issue resolved",
  COMPLETED: "Completed",
  ESCALATED: "Escalated — SLA exceeded",
};

function actionLabel(action) {
  if (action.startsWith("REJECTED_AFTER_DONE")) {
    return "Sent back for rework — " + action.split(":").slice(1).join(":").trim();
  }
  if (action.startsWith("REOPENED_BY_CITIZEN")) {
    return "Reopened by citizen — " + action.split(":").slice(1).join(":").trim();
  }
  if (action.startsWith("MERGED_INTO:")) {
    return "Merged into master complaint";
  }
  if (action.startsWith("MERGED_DUPLICATE:")) {
    return "Merged duplicate citizen report";
  }
  if (action.startsWith("RATED_BY_CITIZEN:")) {
    return "Rated " + action.split(":")[1] + "/5 by citizen";
  }
  return ACTION_LABELS[action] || action;
}

function actionColor(action) {
  if (action.includes("REJECT") || action === "ESCALATED" || action.startsWith("REOPENED")) return STATUS_COLORS.REJECTED;
  if (action === "CREATED") return STATUS_COLORS.PENDING;
  if (action === "VERIFIED") return STATUS_COLORS.VERIFIED;
  if (action === "ASSIGNED") return STATUS_COLORS.ASSIGNED;
  if (action === "IN_PROGRESS") return STATUS_COLORS.IN_PROGRESS;
  if (action === "COMPLETED" || action === "APPROVED_BY_AUTHORITY") return STATUS_COLORS.COMPLETED;
  if (action === "MARKED_DONE_BY_DEPARTMENT") return STATUS_COLORS.DONE;
  return "#64748B";
}

function getComplaintId() {
  return new URLSearchParams(window.location.search).get("id");
}

function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function loadDetail() {
  const id = getComplaintId();
  if (!id) {
    document.getElementById("detailRoot").innerHTML = `<div class="empty-state">No complaint specified.</div>`;
    return;
  }

  let complaint, history, media, comments;
  try {
    [complaint, history, media, comments] = await Promise.all([
      fetchComplaint(id),
      fetchHistory(id),
      fetchMedia(id),
      fetchComments(id),
    ]);
  } catch (err) {
    document.getElementById("detailRoot").innerHTML = `<div class="empty-state">Couldn't load this complaint. It may not exist, or the backend isn't reachable.</div>`;
    return;
  }

  renderHeader(complaint);
  renderMap(complaint);
  renderTimeline(history);
  renderMedia(media, complaint.status);
  renderComments(comments);
  renderFeedbackSection(complaint);
  setupUpvote(complaint);
  setupCommentForm(id);
}

function renderHeader(c) {
  document.title = c.title + " · CivicTrack";
  const addressParts = [c.road, c.area, c.pincode].filter(Boolean).join(", ");

  let banners = "";
  if (c.status === "MERGED" && c.mergedIntoId) {
    banners += `
      <div class="info-banner">
        This report was merged into an existing complaint so all progress stays unified.
        <a href="detail.html?id=${c.mergedIntoId}">View master complaint →</a>
      </div>
    `;
  }
  if (c.rejectionReason) {
    banners += `<div class="warn-banner">Note: ${escapeHtml(c.rejectionReason)}</div>`;
  }
  if (c.reopenReason) {
    banners += `<div class="warn-banner">Reopened reason: ${escapeHtml(c.reopenReason)}</div>`;
  }

  document.getElementById("detailHeader").innerHTML = `
    <div class="card-badges">
      ${statusBadgeHtml(c.status)}${priorityBadgeHtml(c.priority, c.dueDate)}${escalatedBadgeHtml(c.escalated)}
      ${c.priorityScore ? `<span class="priority-chip">Score ${Math.round(c.priorityScore)}</span>` : ""}
    </div>
    <h1>${escapeHtml(c.title)}</h1>
    <div class="detail-meta-row">
      <span>${CATEGORY_LABELS[c.category] || c.category}</span>
      <span>·</span>
      <span>Reported ${formatDate(c.createdAt)}</span>
      <span>·</span>
      <span>${c.departmentName ? "Handled by " + escapeHtml(c.departmentName) : "Not yet assigned"}</span>
      ${c.dueDate ? `<span>·</span><span>SLA due ${formatDate(c.dueDate)}</span>` : ""}
    </div>
    ${addressParts ? `<div class="location-hint" style="margin-top:8px;">📍 ${escapeHtml(addressParts)}</div>` : ""}
    ${banners}
    <p class="detail-desc">${escapeHtml(c.description)}</p>
  `;
}

function renderFeedbackSection(c) {
  const el = document.getElementById("feedbackSection");
  if (!el) return;

  const currentEmail = localStorage.getItem("civictrack_email") || "";
  const isOwner = c.userEmail && c.userEmail === currentEmail;

  if (c.citizenRating) {
    const stars = "★".repeat(c.citizenRating) + "☆".repeat(5 - c.citizenRating);
    el.style.display = "block";
    el.innerHTML = `
      <h3>Citizen resolution rating</h3>
      <div class="rating-display">${stars} (${c.citizenRating}/5)</div>
      ${c.citizenFeedback ? `<p class="detail-desc" style="margin-top:8px;">"${escapeHtml(c.citizenFeedback)}"</p>` : ""}
    `;
    return;
  }

  if (c.status === "COMPLETED" && isOwner) {
    el.style.display = "block";
    el.innerHTML = `
      <h3>Rate resolution or reopen</h3>
      <p class="location-hint">Was this issue resolved satisfactorily?</p>
      <div class="star-picker" id="starPicker">
        ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star-btn" data-val="${n}">★</button>`).join("")}
      </div>
      <div class="field" style="margin-top:12px; margin-bottom:12px;">
        <input type="text" id="ratingFeedback" placeholder="Optional feedback on the fix" maxlength="400" />
      </div>
      <div style="display:flex; gap:10px; flex-wrap:wrap;">
        <button type="button" class="btn-verify" id="submitRatingBtn">Submit rating</button>
        <button type="button" class="btn-reject" id="toggleReopenBtn">Issue not fixed? Reopen</button>
      </div>
      <div id="reopenBox" style="display:none; margin-top:14px;">
        <div class="field" style="margin-bottom:10px;">
          <input type="text" id="reopenReasonInput" placeholder="Explain why this needs to be reopened" />
        </div>
        <button type="button" class="btn-reject" id="confirmReopenBtn">Confirm reopen</button>
      </div>
    `;

    let chosenRating = 5;
    const paintStars = (val) => {
      el.querySelectorAll(".star-btn").forEach((b) => {
        b.classList.toggle("active", parseInt(b.dataset.val, 10) <= val);
      });
    };
    paintStars(chosenRating);

    el.querySelectorAll(".star-btn").forEach((b) => {
      b.addEventListener("click", () => {
        chosenRating = parseInt(b.dataset.val, 10);
        paintStars(chosenRating);
      });
    });

    document.getElementById("submitRatingBtn").addEventListener("click", async () => {
      const btn = document.getElementById("submitRatingBtn");
      btn.disabled = true;
      try {
        await rateComplaintApi(c.id, chosenRating, document.getElementById("ratingFeedback").value.trim());
        loadDetail();
      } catch (err) {
        alert(err.message || "Couldn't submit rating.");
        btn.disabled = false;
      }
    });

    document.getElementById("toggleReopenBtn").addEventListener("click", () => {
      const box = document.getElementById("reopenBox");
      box.style.display = box.style.display === "none" ? "block" : "none";
    });

    document.getElementById("confirmReopenBtn").addEventListener("click", async () => {
      const reason = document.getElementById("reopenReasonInput").value.trim();
      if (!reason) {
        alert("Please provide a reason to reopen.");
        return;
      }
      const btn = document.getElementById("confirmReopenBtn");
      btn.disabled = true;
      try {
        await reopenComplaintApi(c.id, reason);
        loadDetail();
      } catch (err) {
        alert(err.message || "Couldn't reopen this complaint.");
        btn.disabled = false;
      }
    });
  }
}

function renderMap(c) {
  if (c.latitude == null || c.longitude == null) return;
  const map = L.map("detailMap", { zoomControl: false, dragging: false, scrollWheelZoom: false }).setView(
    [c.latitude, c.longitude],
    15
  );
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(map);
  L.circleMarker([c.latitude, c.longitude], {
    radius: 9,
    color: STATUS_COLORS[c.status] || "#2563EB",
    fillColor: STATUS_COLORS[c.status] || "#2563EB",
    fillOpacity: 0.9,
    weight: 2,
  }).addTo(map);
}

function renderTimeline(history) {
  const el = document.getElementById("timeline");
  if (!history || history.length === 0) {
    el.innerHTML = `<div class="locked-note">No activity logged yet.</div>`;
    return;
  }
  el.innerHTML = history
    .map(
      (h) => `
      <div class="timeline-item">
        <div class="timeline-dot" style="background:${actionColor(h.action)}"></div>
        <div class="timeline-action">${escapeHtml(actionLabel(h.action))}</div>
        <div class="timeline-time">${formatDate(h.createdAt)}</div>
      </div>
    `
    )
    .join("");
}

function renderMedia(media, status) {
  const el = document.getElementById("mediaGallery");
  const before = media.filter((m) => m.type === "BEFORE");
  const after = media.filter((m) => m.type === "AFTER");

  let html = "";

  html += `<div class="media-subhead">Before</div>`;
  html += before.length
    ? `<div class="media-gallery">${before.map((m) => `<img src="${mediaUrl(m.filePath)}" alt="Before photo" data-lightbox/>`).join("")}</div>`
    : `<div class="locked-note">No photos submitted.</div>`;

  html += `<div class="media-subhead">After</div>`;
  if (status !== "COMPLETED") {
    html += `<div class="locked-note">After-photos unlock once this complaint is marked Completed.</div>`;
  } else if (after.length) {
    html += `<div class="media-gallery">${after.map((m) => `<img src="${mediaUrl(m.filePath)}" alt="After photo" data-lightbox/>`).join("")}</div>`;
  } else {
    html += `<div class="locked-note">No after-photos were uploaded.</div>`;
  }

  el.innerHTML = html;
  el.querySelectorAll("img[data-lightbox]").forEach((img) => {
    img.addEventListener("click", () => openLightbox(img.src));
  });
}

function renderComments(comments) {
  const el = document.getElementById("commentList");
  if (!comments || comments.length === 0) {
    el.innerHTML = `<div class="locked-note">No comments yet. Be the first to add context.</div>`;
    return;
  }
  el.innerHTML = comments
    .map(
      (c) => `
      <div class="comment-item">
        <span class="comment-author">${escapeHtml(c.user ? c.user.name : "Resident")}</span>
        <span class="comment-time">${formatDate(c.createdAt)}</span>
        <div class="comment-content">${escapeHtml(c.content)}</div>
      </div>
    `
    )
    .join("");
}

function setupUpvote(complaint) {
  const btn = document.getElementById("upvoteBtn");
  const countEl = document.getElementById("upvoteCount");
  countEl.textContent = complaint.upvoteCount ?? 0;

  if (complaint.status === "MERGED") {
    btn.disabled = true;
    btn.querySelector(".upvote-label").textContent = "Merged";
    return;
  }

  const upvoted = JSON.parse(localStorage.getItem("civictrack_upvoted") || "[]");
  if (upvoted.includes(complaint.id)) {
    btn.classList.add("upvoted");
    btn.disabled = true;
    btn.querySelector(".upvote-label").textContent = "Upvoted";
  }

  btn.addEventListener("click", async () => {
    btn.disabled = true;
    try {
      await upvoteComplaint(complaint.id);
      countEl.textContent = (parseInt(countEl.textContent, 10) || 0) + 1;
      btn.classList.add("upvoted");
      btn.querySelector(".upvote-label").textContent = "Upvoted";
      const list = JSON.parse(localStorage.getItem("civictrack_upvoted") || "[]");
      list.push(complaint.id);
      localStorage.setItem("civictrack_upvoted", JSON.stringify(list));
    } catch (err) {
      btn.disabled = false;
      alert(err.message || "Couldn't upvote this complaint.");
    }
  });
}

function setupCommentForm(complaintId) {
  const form = document.getElementById("commentForm");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("commentInput");
    const content = input.value.trim();
    if (!content) return;

    const btn = form.querySelector("button");
    btn.disabled = true;
    try {
      await postComment(complaintId, content);
      input.value = "";
      const comments = await fetchComments(complaintId);
      renderComments(comments);
    } catch (err) {
      alert(err.message || "Couldn't post your comment.");
    } finally {
      btn.disabled = false;
    }
  });
}

loadDetail();

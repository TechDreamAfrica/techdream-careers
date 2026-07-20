/* Careers Admin Dashboard logic */

let CURRENT_USER = null;
let IS_ADMIN = false;
let POSITIONS_CACHE = [];
let DEPARTMENTS_CACHE = [];
let APPLICATIONS_CACHE = [];

const loginView = document.getElementById("login-view");
const dashboardView = document.getElementById("dashboard-view");

/* ============================= AUTH ============================= */

async function checkSession() {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session?.user) {
    await handleAuthenticated(session.user);
  } else {
    showLogin();
  }
}

async function handleAuthenticated(user) {
  // Confirm this user is whitelisted in admin_users (RLS also enforces this server-side)
  const { data, error } = await supabaseClient
    .from("admin_users")
    .select("id, full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !data) {
    IS_ADMIN = false;
    showLogin("Your account doesn't have admin access to the careers dashboard. Contact your team lead.");
    await supabaseClient.auth.signOut();
    return;
  }

  CURRENT_USER = { ...user, ...data };
  IS_ADMIN = true;
  showDashboard();
}

function showLogin(message) {
  loginView.style.display = "flex";
  dashboardView.style.display = "none";
  if (message) {
    const el = document.getElementById("login-alert");
    el.textContent = message;
    el.className = "form-alert error";
  }
}

function showDashboard() {
  loginView.style.display = "none";
  dashboardView.style.display = "flex";
  document.getElementById("dash-user").textContent = `Signed in as ${CURRENT_USER.email}`;
  initDashboardData();
}

document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("login-btn");
  const alertEl = document.getElementById("login-alert");
  alertEl.style.display = "none";
  const fd = new FormData(e.target);

  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-circle-notch spin mr-2"></i>Signing in…';

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email: fd.get("email"),
    password: fd.get("password"),
  });

  btn.disabled = false;
  btn.innerHTML = '<i class="fas fa-right-to-bracket mr-2"></i>Sign In';

  if (error) {
    alertEl.textContent = "Incorrect email or password.";
    alertEl.className = "form-alert error";
    return;
  }
  await handleAuthenticated(data.user);
});

document.getElementById("logout-btn").addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  window.location.reload();
});

/* ============================= TABS ============================= */

document.querySelectorAll(".dash-nav-link").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".dash-nav-link").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".dash-tab").forEach((t) => (t.style.display = "none"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).style.display = "block";
  });
});

/* ============================= INIT DATA ============================= */

async function initDashboardData() {
  await loadDepartments();
  await Promise.all([loadPositions(), loadApplications()]);
}

/* ============================= DEPARTMENTS ============================= */

async function loadDepartments() {
  const { data, error } = await supabaseClient.from("departments").select("*").order("name");
  if (error) { console.error(error); return; }
  DEPARTMENTS_CACHE = data || [];
  renderDepartmentsTable();
  populateDepartmentSelects();
}

function renderDepartmentsTable() {
  const tbody = document.getElementById("departments-tbody");
  if (!DEPARTMENTS_CACHE.length) {
    tbody.innerHTML = `<tr><td colspan="3" class="dash-loading">No departments yet.</td></tr>`;
    return;
  }
  tbody.innerHTML = DEPARTMENTS_CACHE.map(
    (d) => `
    <tr>
      <td><strong>${escapeHtml(d.name)}</strong></td>
      <td>${escapeHtml(d.slug)}</td>
      <td class="row-actions">
        <button class="icon-btn" title="Delete" onclick="deleteDepartment('${d.id}')"><i class="fas fa-trash"></i></button>
      </td>
    </tr>`
  ).join("");
}

function populateDepartmentSelects() {
  const selects = [document.getElementById("pf-department"), document.getElementById("app-position-filter") ? null : null].filter(Boolean);
  const deptSelect = document.getElementById("pf-department");
  deptSelect.innerHTML = DEPARTMENTS_CACHE.map((d) => `<option value="${d.id}">${escapeHtml(d.name)}</option>`).join("");
}

document.getElementById("new-dept-btn").addEventListener("click", () => {
  document.getElementById("dept-form").reset();
  document.getElementById("dept-modal").classList.add("open");
});
document.getElementById("dept-modal-close").addEventListener("click", () => {
  document.getElementById("dept-modal").classList.remove("open");
});
document.getElementById("dept-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = new FormData(e.target).get("name").trim();
  const { error } = await supabaseClient.from("departments").insert({ name, slug: slugify(name) });
  if (error) { showToast("Couldn't add department: " + error.message, "error"); return; }
  document.getElementById("dept-modal").classList.remove("open");
  showToast("Department added", "success");
  loadDepartments();
});

async function deleteDepartment(id) {
  if (!confirm("Delete this department? Positions using it will keep their data but lose the department link.")) return;
  const { error } = await supabaseClient.from("departments").delete().eq("id", id);
  if (error) { showToast("Couldn't delete: " + error.message, "error"); return; }
  showToast("Department deleted", "success");
  loadDepartments();
}

/* ============================= POSITIONS ============================= */

async function loadPositions() {
  const { data, error } = await supabaseClient
    .from("positions")
    .select("*, departments(name), applications(count)")
    .order("created_at", { ascending: false });

  if (error) {
    document.getElementById("positions-tbody").innerHTML = `<tr><td colspan="7" class="dash-loading">Couldn't load positions.</td></tr>`;
    console.error(error);
    return;
  }
  POSITIONS_CACHE = data || [];
  renderPositionsTable();
  populatePositionFilterForApplications();
}

function renderPositionsTable() {
  const q = document.getElementById("pos-search").value.trim().toLowerCase();
  const statusFilter = document.getElementById("pos-status-filter").value;

  const filtered = POSITIONS_CACHE.filter((p) => {
    if (q && !p.title.toLowerCase().includes(q)) return false;
    if (statusFilter && p.status !== statusFilter) return false;
    return true;
  });

  const tbody = document.getElementById("positions-tbody");
  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="dash-loading">No positions found.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map((p) => {
    const count = p.applications?.[0]?.count ?? 0;
    return `
    <tr>
      <td><strong>${escapeHtml(p.title)}</strong>${p.featured ? ' <i class="fas fa-star" style="color:var(--tda-red);font-size:.7rem;" title="Featured"></i>' : ""}</td>
      <td>${escapeHtml(p.departments?.name || "—")}</td>
      <td>${escapeHtml(p.location)}</td>
      <td><span class="status-pill status-${p.status}">${p.status}</span></td>
      <td>${count}</td>
      <td>${formatDate(p.posted_at || p.created_at)}</td>
      <td class="row-actions">
        <button class="icon-btn" title="Edit" onclick="openPositionEditor('${p.id}')"><i class="fas fa-pen"></i></button>
        <a class="icon-btn" title="View live" href="../job.html?slug=${encodeURIComponent(p.slug)}" target="_blank"><i class="fas fa-eye"></i></a>
        <button class="icon-btn" title="Delete" onclick="deletePosition('${p.id}')"><i class="fas fa-trash"></i></button>
      </td>
    </tr>`;
  }).join("");
}

document.getElementById("pos-search").addEventListener("input", renderPositionsTable);
document.getElementById("pos-status-filter").addEventListener("change", renderPositionsTable);

/* --- Position editor modal --- */

const posModal = document.getElementById("position-modal");
const posForm = document.getElementById("position-form");

document.getElementById("new-position-btn").addEventListener("click", () => openPositionEditor(null));
document.getElementById("position-modal-close").addEventListener("click", closePositionEditor);
document.getElementById("position-cancel-btn").addEventListener("click", closePositionEditor);

function closePositionEditor() {
  posModal.classList.remove("open");
}

let autoSlug = true;
posForm.title.addEventListener("input", () => {
  if (autoSlug) posForm.slug.value = slugify(posForm.title.value);
});
posForm.slug.addEventListener("input", () => { autoSlug = false; });

function openPositionEditor(id) {
  document.getElementById("position-form-alert").style.display = "none";
  posForm.reset();
  autoSlug = true;
  populateDepartmentSelects();

  if (id) {
    const pos = POSITIONS_CACHE.find((p) => p.id === id);
    document.getElementById("position-modal-title").textContent = "Edit Position";
    posForm.id.value = pos.id;
    posForm.title.value = pos.title;
    posForm.slug.value = pos.slug;
    autoSlug = false;
    posForm.department_id.value = pos.department_id || "";
    posForm.status.value = pos.status;
    posForm.location.value = pos.location;
    posForm.work_mode.value = pos.work_mode;
    posForm.employment_type.value = pos.employment_type;
    posForm.seniority.value = pos.seniority;
    posForm.summary.value = pos.summary;
    posForm.description.value = pos.description;
    posForm.responsibilities.value = (pos.responsibilities || []).join("\n");
    posForm.requirements.value = (pos.requirements || []).join("\n");
    posForm.nice_to_have.value = (pos.nice_to_have || []).join("\n");
    posForm.benefits.value = (pos.benefits || []).join("\n");
    posForm.salary_min.value = pos.salary_min || "";
    posForm.salary_max.value = pos.salary_max || "";
    posForm.salary_is_public.checked = pos.salary_is_public;
    posForm.featured.checked = pos.featured;
    posForm.application_deadline.value = pos.application_deadline || "";
  } else {
    document.getElementById("position-modal-title").textContent = "New Position";
    posForm.id.value = "";
  }
  posModal.classList.add("open");
}

function linesToArray(text) {
  return text.split("\n").map((s) => s.trim()).filter(Boolean);
}

posForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const fd = new FormData(posForm);
  const id = fd.get("id");
  const alertEl = document.getElementById("position-form-alert");
  const saveBtn = document.getElementById("position-save-btn");

  const payload = {
    title: fd.get("title").trim(),
    slug: slugify(fd.get("slug").trim()),
    department_id: fd.get("department_id") || null,
    status: fd.get("status"),
    location: fd.get("location").trim(),
    work_mode: fd.get("work_mode"),
    employment_type: fd.get("employment_type"),
    seniority: fd.get("seniority"),
    summary: fd.get("summary").trim(),
    description: fd.get("description").trim(),
    responsibilities: linesToArray(fd.get("responsibilities") || ""),
    requirements: linesToArray(fd.get("requirements") || ""),
    nice_to_have: linesToArray(fd.get("nice_to_have") || ""),
    benefits: linesToArray(fd.get("benefits") || ""),
    salary_min: fd.get("salary_min") ? Number(fd.get("salary_min")) : null,
    salary_max: fd.get("salary_max") ? Number(fd.get("salary_max")) : null,
    salary_is_public: fd.get("salary_is_public") === "on",
    featured: fd.get("featured") === "on",
    application_deadline: fd.get("application_deadline") || null,
  };

  saveBtn.disabled = true;
  saveBtn.innerHTML = '<i class="fas fa-circle-notch spin mr-2"></i>Saving…';

  let error;
  if (id) {
    ({ error } = await supabaseClient.from("positions").update(payload).eq("id", id));
  } else {
    payload.created_by = CURRENT_USER.id;
    if (!payload.status || payload.status === "open") payload.posted_at = new Date().toISOString();
    ({ error } = await supabaseClient.from("positions").insert(payload));
  }

  saveBtn.disabled = false;
  saveBtn.innerHTML = '<i class="fas fa-check mr-2"></i>Save Position';

  if (error) {
    alertEl.textContent = "Couldn't save position: " + error.message;
    alertEl.className = "form-alert error";
    return;
  }

  closePositionEditor();
  showToast("Position saved", "success");
  loadPositions();
});

async function deletePosition(id) {
  if (!confirm("Delete this position permanently? This also removes its applications.")) return;
  const { error } = await supabaseClient.from("positions").delete().eq("id", id);
  if (error) { showToast("Couldn't delete: " + error.message, "error"); return; }
  showToast("Position deleted", "success");
  loadPositions();
}

/* ============================= APPLICATIONS ============================= */

async function loadApplications() {
  const { data, error } = await supabaseClient
    .from("applications")
    .select("*, positions(title, slug)")
    .order("created_at", { ascending: false });

  if (error) {
    document.getElementById("applications-tbody").innerHTML = `<tr><td colspan="5" class="dash-loading">Couldn't load applications.</td></tr>`;
    console.error(error);
    return;
  }
  APPLICATIONS_CACHE = data || [];
  renderApplicationsTable();
}

function populatePositionFilterForApplications() {
  const sel = document.getElementById("app-position-filter");
  const current = sel.value;
  sel.innerHTML = `<option value="">All positions</option>` + POSITIONS_CACHE.map((p) => `<option value="${p.id}">${escapeHtml(p.title)}</option>`).join("");
  sel.value = current;
}

function renderApplicationsTable() {
  const q = document.getElementById("app-search").value.trim().toLowerCase();
  const posFilter = document.getElementById("app-position-filter").value;
  const statusFilter = document.getElementById("app-status-filter").value;

  const filtered = APPLICATIONS_CACHE.filter((a) => {
    if (q && !(`${a.full_name} ${a.email}`.toLowerCase().includes(q))) return false;
    if (posFilter && a.position_id !== posFilter) return false;
    if (statusFilter && a.status !== statusFilter) return false;
    return true;
  });

  const tbody = document.getElementById("applications-tbody");
  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="dash-loading">No applications found.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map((a) => `
    <tr>
      <td><strong>${escapeHtml(a.full_name)}</strong><br><span style="color:var(--tda-slate-light);font-size:.8rem;">${escapeHtml(a.email)}</span></td>
      <td>${escapeHtml(a.positions?.title || "—")}</td>
      <td>${timeAgo(a.created_at)}</td>
      <td><span class="status-pill status-${a.status}">${a.status}</span></td>
      <td class="row-actions">
        <button class="icon-btn" title="View" onclick="openApplicant('${a.id}')"><i class="fas fa-eye"></i></button>
        <button class="icon-btn" title="Delete" onclick="deleteApplication('${a.id}')"><i class="fas fa-trash"></i></button>
      </td>
    </tr>`
  ).join("");
}

[document.getElementById("app-search"), document.getElementById("app-position-filter"), document.getElementById("app-status-filter")]
  .forEach((el) => el.addEventListener("input", renderApplicationsTable) & el.addEventListener("change", renderApplicationsTable));

document.getElementById("pos-search"); // no-op guard

async function deleteApplication(id) {
  if (!confirm("Delete this application permanently?")) return;
  const { error } = await supabaseClient.from("applications").delete().eq("id", id);
  if (error) { showToast("Couldn't delete: " + error.message, "error"); return; }
  showToast("Application deleted", "success");
  loadApplications();
}

const STATUS_OPTIONS = ["new", "reviewing", "shortlisted", "interview", "offer", "hired", "rejected"];

async function openApplicant(id) {
  const a = APPLICATIONS_CACHE.find((x) => x.id === id);
  if (!a) return;

  const content = document.getElementById("applicant-modal-content");
  content.innerHTML = `
    <div class="applicant-header">
      <div>
        <h3>${escapeHtml(a.full_name)}</h3>
        <p>Applied for <strong>${escapeHtml(a.positions?.title || "—")}</strong> · ${timeAgo(a.created_at)}</p>
      </div>
      <button class="modal-close" onclick="document.getElementById('applicant-modal').classList.remove('open')"><i class="fas fa-times"></i></button>
    </div>

    <div class="applicant-fact-grid">
      <div class="applicant-fact"><span>Email</span><a href="mailto:${escapeHtml(a.email)}">${escapeHtml(a.email)}</a></div>
      <div class="applicant-fact"><span>Phone</span><strong>${escapeHtml(a.phone || "—")}</strong></div>
      <div class="applicant-fact"><span>Location</span><strong>${escapeHtml(a.location || "—")}</strong></div>
      <div class="applicant-fact"><span>Status</span>
        <select id="applicant-status-select" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid var(--tda-border);margin-top:2px;">
          ${STATUS_OPTIONS.map((s) => `<option value="${s}" ${s === a.status ? "selected" : ""}>${s}</option>`).join("")}
        </select>
      </div>
      ${a.linkedin_url ? `<div class="applicant-fact"><span>LinkedIn</span><a href="${escapeHtml(a.linkedin_url)}" target="_blank">${escapeHtml(a.linkedin_url)}</a></div>` : ""}
      ${a.portfolio_url ? `<div class="applicant-fact"><span>Portfolio</span><a href="${escapeHtml(a.portfolio_url)}" target="_blank">${escapeHtml(a.portfolio_url)}</a></div>` : ""}
    </div>

    <div class="applicant-section">
      <h4>Resume</h4>
      <button class="btn-ms btn-ms-ghost btn-ms-sm" id="download-resume-btn"><i class="fas fa-download mr-1"></i> ${escapeHtml(a.resume_filename || "Download resume")}</button>
    </div>

    ${a.cover_letter ? `<div class="applicant-section"><h4>Cover Letter</h4><p>${escapeHtml(a.cover_letter)}</p></div>` : ""}

    <div class="applicant-section">
      <h4>Internal Notes</h4>
      <textarea id="applicant-notes" style="width:100%;min-height:90px;padding:10px 12px;border-radius:8px;border:1px solid var(--tda-border);font-family:inherit;font-size:.88rem;">${escapeHtml(a.internal_notes || "")}</textarea>
    </div>

    <div class="modal-actions">
      <button class="btn-ms btn-ms-outline" onclick="document.getElementById('applicant-modal').classList.remove('open')">Close</button>
      <button class="btn-ms btn-ms-red" id="applicant-save-btn"><i class="fas fa-check mr-2"></i>Save Changes</button>
    </div>
  `;

  document.getElementById("download-resume-btn").addEventListener("click", async () => {
    const { data, error } = await supabaseClient.storage.from("resumes").createSignedUrl(a.resume_path, 300);
    if (error) { showToast("Couldn't generate download link: " + error.message, "error"); return; }
    window.open(data.signedUrl, "_blank");
  });

  document.getElementById("applicant-save-btn").addEventListener("click", async () => {
    const newStatus = document.getElementById("applicant-status-select").value;
    const newNotes = document.getElementById("applicant-notes").value;
    const { error } = await supabaseClient
      .from("applications")
      .update({ status: newStatus, internal_notes: newNotes })
      .eq("id", a.id);
    if (error) { showToast("Couldn't save: " + error.message, "error"); return; }
    showToast("Application updated", "success");
    document.getElementById("applicant-modal").classList.remove("open");
    loadApplications();
  });

  document.getElementById("applicant-modal").classList.add("open");
}

/* ============================= INIT ============================= */

checkSession();

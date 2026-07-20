/* Careers listing page logic */

let ALL_POSITIONS = [];
let DEPARTMENTS = [];

const jobListEl = document.getElementById("job-list");
const filterCountEl = document.getElementById("filter-count");
const searchInput = document.getElementById("filter-search");
const deptSelect = document.getElementById("filter-department");
const locSelect = document.getElementById("filter-location");
const typeSelect = document.getElementById("filter-type");

async function loadDepartments() {
  const { data, error } = await supabaseClient
    .from("departments")
    .select("id, name, slug")
    .order("name");
  if (error) {
    console.error("Failed to load departments", error);
    return;
  }
  DEPARTMENTS = data || [];
  DEPARTMENTS.forEach((d) => {
    const opt = document.createElement("option");
    opt.value = d.id;
    opt.textContent = d.name;
    deptSelect.appendChild(opt);
  });
}

async function loadPositions() {
  const { data, error } = await supabaseClient
    .from("positions")
    .select("id, title, slug, location, work_mode, employment_type, seniority, summary, featured, posted_at, department_id, departments(name)")
    .eq("status", "open")
    .order("featured", { ascending: false })
    .order("posted_at", { ascending: false });

  if (error) {
    console.error("Failed to load positions", error);
    jobListEl.innerHTML = `<div class="empty-state"><i class="fas fa-triangle-exclamation"></i><p>Couldn't load open roles right now. Please refresh, or check back shortly.</p></div>`;
    return;
  }

  ALL_POSITIONS = data || [];
  document.getElementById("stat-open-roles").textContent = ALL_POSITIONS.length;

  populateLocationFilter();
  renderJobs(ALL_POSITIONS);
}

function populateLocationFilter() {
  const locations = [...new Set(ALL_POSITIONS.map((p) => p.location).filter(Boolean))].sort();
  locations.forEach((loc) => {
    const opt = document.createElement("option");
    opt.value = loc;
    opt.textContent = loc;
    locSelect.appendChild(opt);
  });
}

function renderJobs(positions) {
  if (!positions.length) {
    jobListEl.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-inbox"></i>
        <p><strong>No open roles match your filters right now.</strong><br>Try clearing a filter, or check back soon — we post new roles regularly.</p>
      </div>`;
    filterCountEl.textContent = "0 roles";
    return;
  }

  filterCountEl.textContent = `${positions.length} open role${positions.length === 1 ? "" : "s"}`;

  jobListEl.innerHTML = positions
    .map(
      (p) => `
    <a class="job-card reveal in-view" href="job.html?slug=${encodeURIComponent(p.slug)}">
      <div class="job-card-main">
        <h3>${escapeHtml(p.title)} ${p.featured ? '<span class="tag tag-featured" style="margin-left:8px;"><i class="fas fa-star" style="font-size:.65rem;"></i> Featured</span>' : ""}</h3>
        <div class="job-card-meta">
          <span><i class="fas fa-diagram-project"></i> ${escapeHtml(p.departments?.name || "General")}</span>
          <span><i class="fas fa-location-dot"></i> ${escapeHtml(p.location)}</span>
          <span><i class="fas fa-building"></i> ${escapeHtml(p.work_mode)}</span>
          <span><i class="fas fa-clock"></i> ${escapeHtml(p.employment_type)}</span>
          <span><i class="fas fa-layer-group"></i> ${escapeHtml(p.seniority)}</span>
        </div>
        <p class="summary">${escapeHtml(p.summary)}</p>
      </div>
      <div class="job-card-cta">
        <span class="btn-ms btn-ms-outline btn-ms-sm">View Role <i class="fas fa-arrow-right ml-1"></i></span>
      </div>
    </a>`
    )
    .join("");
}

function applyFilters() {
  const q = searchInput.value.trim().toLowerCase();
  const dept = deptSelect.value;
  const loc = locSelect.value;
  const type = typeSelect.value;

  const filtered = ALL_POSITIONS.filter((p) => {
    if (q && !(`${p.title} ${p.summary}`.toLowerCase().includes(q))) return false;
    if (dept && p.department_id !== dept) return false;
    if (loc && p.location !== loc) return false;
    if (type && p.employment_type !== type) return false;
    return true;
  });

  renderJobs(filtered);
}

[searchInput, deptSelect, locSelect, typeSelect].forEach((el) => {
  el.addEventListener("input", applyFilters);
  el.addEventListener("change", applyFilters);
});

(async function init() {
  await Promise.all([loadDepartments(), loadPositions()]);
})();

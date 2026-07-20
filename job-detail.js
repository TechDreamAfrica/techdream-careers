/* Job detail page: load role, render body + apply form, handle submission */

const params = new URLSearchParams(window.location.search);
const slug = params.get("slug");
const root = document.getElementById("job-root");

if (!slug) {
  renderNotFound();
} else {
  loadPosition(slug);
}

async function loadPosition(slug) {
  const { data, error } = await supabaseClient
    .from("positions")
    .select("*, departments(name)")
    .eq("slug", slug)
    .eq("status", "open")
    .single();

  if (error || !data) {
    renderNotFound();
    return;
  }
  renderPosition(data);
}

function renderNotFound() {
  root.innerHTML = `
    <div class="section" style="text-align:center;">
      <div class="container">
        <div class="empty-state">
          <i class="fas fa-circle-exclamation"></i>
          <p><strong>This role isn't available.</strong><br>It may have closed, or the link may be incorrect.</p>
          <a href="index.html" class="btn-ms btn-ms-red" style="margin-top:18px;"><i class="fas fa-arrow-left mr-2"></i>Browse Open Roles</a>
        </div>
      </div>
    </div>`;
}

function listBlock(title, items) {
  if (!items || !items.length) return "";
  return `<h2>${escapeHtml(title)}</h2><ul>${items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>`;
}

function renderPosition(pos) {
  document.title = `${pos.title} — Tech Dream Africa Careers`;
  const salary = formatSalary(pos);

  root.innerHTML = `
    <div class="job-detail-header">
      <div class="container">
        <div class="breadcrumb"><a href="index.html">Open Roles</a> &nbsp;/&nbsp; ${escapeHtml(pos.departments?.name || "General")}</div>
        <h1>${escapeHtml(pos.title)}</h1>
        <div class="job-meta-row">
          <span class="tag"><i class="fas fa-location-dot"></i> ${escapeHtml(pos.location)}</span>
          <span class="tag"><i class="fas fa-building"></i> ${escapeHtml(pos.work_mode)}</span>
          <span class="tag"><i class="fas fa-clock"></i> ${escapeHtml(pos.employment_type)}</span>
          <span class="tag"><i class="fas fa-layer-group"></i> ${escapeHtml(pos.seniority)}</span>
          ${pos.featured ? '<span class="tag tag-featured"><i class="fas fa-star" style="font-size:.65rem;"></i> Featured</span>' : ""}
        </div>
      </div>
    </div>

    <div class="container">
      <div class="job-detail-grid">
        <div class="job-body reveal in-view">
          <h2>About the Role</h2>
          <p>${escapeHtml(pos.description).replace(/\n/g, "<br>")}</p>
          ${listBlock("Responsibilities", pos.responsibilities)}
          ${listBlock("Requirements", pos.requirements)}
          ${listBlock("Nice to Have", pos.nice_to_have)}
          ${listBlock("Benefits", pos.benefits)}

          <div id="apply" style="margin-top:48px;padding-top:12px;border-top:1px solid var(--tda-border);">
            <h2>Apply for This Role</h2>
            <div class="form-alert" id="form-alert"></div>
            <form class="apply-form" id="apply-form">
              <div class="form-row">
                <div class="form-field">
                  <label>Full Name <span class="req">*</span></label>
                  <input type="text" name="full_name" required>
                </div>
                <div class="form-field">
                  <label>Email <span class="req">*</span></label>
                  <input type="email" name="email" required>
                </div>
              </div>
              <div class="form-row">
                <div class="form-field">
                  <label>Phone Number <span class="req">*</span></label>
                  <input type="tel" name="phone" required placeholder="+233 ...">
                </div>
                <div class="form-field">
                  <label>Current Location</label>
                  <input type="text" name="location" placeholder="e.g. Accra, Ghana">
                </div>
              </div>
              <div class="form-row">
                <div class="form-field">
                  <label>LinkedIn URL</label>
                  <input type="url" name="linkedin_url" placeholder="https://linkedin.com/in/…">
                </div>
                <div class="form-field">
                  <label>Portfolio / GitHub URL</label>
                  <input type="url" name="portfolio_url" placeholder="https://…">
                </div>
              </div>
              <div class="form-field">
                <label>Cover Letter</label>
                <textarea name="cover_letter" placeholder="Tell us why you're a great fit for this role…"></textarea>
              </div>
              <div class="form-field">
                <label>Resume / CV <span class="req">*</span></label>
                <div class="file-drop" id="file-drop">
                  <i class="fas fa-cloud-arrow-up"></i>
                  <div><strong>Click to upload</strong> or drag and drop</div>
                  <small>PDF or Word, up to 5MB</small>
                  <div class="file-name" id="file-name"></div>
                </div>
                <input type="file" id="resume-input" accept=".pdf,.doc,.docx" class="visually-hidden">
              </div>
              <p class="form-note">By applying, you consent to Tech Dream Africa storing your application details for recruitment purposes.</p>
              <button type="submit" class="btn-ms btn-ms-red" id="submit-btn" style="align-self:flex-start;">
                <i class="fas fa-paper-plane mr-2"></i>Submit Application
              </button>
            </form>
          </div>
        </div>

        <aside class="job-sidebar">
          <div class="sidebar-card reveal in-view">
            <h3>Role Overview</h3>
            <div class="sidebar-fact"><span>Department</span><span>${escapeHtml(pos.departments?.name || "General")}</span></div>
            <div class="sidebar-fact"><span>Location</span><span>${escapeHtml(pos.location)}</span></div>
            <div class="sidebar-fact"><span>Work Mode</span><span>${escapeHtml(pos.work_mode)}</span></div>
            <div class="sidebar-fact"><span>Employment Type</span><span>${escapeHtml(pos.employment_type)}</span></div>
            <div class="sidebar-fact"><span>Seniority</span><span>${escapeHtml(pos.seniority)}</span></div>
            ${salary ? `<div class="sidebar-fact"><span>Salary Range</span><span>${escapeHtml(salary)}</span></div>` : ""}
            ${pos.application_deadline ? `<div class="sidebar-fact"><span>Apply By</span><span>${formatDate(pos.application_deadline)}</span></div>` : ""}
            <a href="#apply" class="btn-ms btn-ms-red"><i class="fas fa-paper-plane mr-2"></i>Apply Now</a>
          </div>
          <div class="sidebar-card reveal in-view">
            <h3>Share This Role</h3>
            <div style="display:flex;gap:10px;">
              <button class="btn-ms btn-ms-ghost btn-ms-sm" id="copy-link-btn" style="flex:1;"><i class="fas fa-link mr-1"></i>Copy Link</button>
              <a class="btn-ms btn-ms-ghost btn-ms-sm" style="flex:1;text-align:center;" href="mailto:info@techdreamafrica.org?subject=${encodeURIComponent("Job Opportunity: " + pos.title + " at Tech Dream Africa")}&body=${encodeURIComponent(window.location.href)}"><i class="fas fa-envelope mr-1"></i>Email</a>
            </div>
          </div>
        </aside>
      </div>
    </div>
  `;

  initApplyForm(pos);
  initShareCopy();
}

function initShareCopy() {
  const btn = document.getElementById("copy-link-btn");
  btn?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Link copied to clipboard", "success");
    } catch {
      showToast("Couldn't copy the link");
    }
  });
}

function initApplyForm(pos) {
  const form = document.getElementById("apply-form");
  const dropZone = document.getElementById("file-drop");
  const fileInput = document.getElementById("resume-input");
  const fileNameEl = document.getElementById("file-name");
  const alertEl = document.getElementById("form-alert");
  const submitBtn = document.getElementById("submit-btn");
  let selectedFile = null;

  dropZone.addEventListener("click", () => fileInput.click());
  dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("drag"); });
  dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag"));
  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("drag");
    if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
  });
  fileInput.addEventListener("change", () => {
    if (fileInput.files[0]) setFile(fileInput.files[0]);
  });

  function setFile(file) {
    const okType = /\.(pdf|doc|docx)$/i.test(file.name);
    if (!okType) { showAlert("Please upload a PDF or Word document.", "error"); return; }
    if (file.size > 5 * 1024 * 1024) { showAlert("File must be under 5MB.", "error"); return; }
    selectedFile = file;
    fileNameEl.innerHTML = `<i class="fas fa-file-lines mr-1"></i> ${escapeHtml(file.name)}`;
    alertEl.style.display = "none";
  }

  function showAlert(msg, type) {
    alertEl.textContent = msg;
    alertEl.className = `form-alert ${type}`;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    alertEl.style.display = "none";

    if (!selectedFile) {
      showAlert("Please attach your resume/CV before submitting.", "error");
      return;
    }

    const fd = new FormData(form);
    const payload = {
      position_id: pos.id,
      full_name: fd.get("full_name")?.trim(),
      email: fd.get("email")?.trim(),
      phone: fd.get("phone")?.trim(),
      location: fd.get("location")?.trim() || null,
      linkedin_url: fd.get("linkedin_url")?.trim() || null,
      portfolio_url: fd.get("portfolio_url")?.trim() || null,
      cover_letter: fd.get("cover_letter")?.trim() || null,
    };

    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-circle-notch spin mr-2"></i>Submitting…';

    try {
      // 1. Upload resume to Storage
      const ext = selectedFile.name.split(".").pop();
      const path = `${pos.slug}/${Date.now()}-${slugify(payload.full_name || "candidate")}.${ext}`;
      const { error: uploadError } = await supabaseClient.storage
        .from("resumes")
        .upload(path, selectedFile, { cacheControl: "3600", upsert: false });

      if (uploadError) throw uploadError;

      // 2. Insert application row
      const { error: insertError } = await supabaseClient.from("applications").insert({
        ...payload,
        resume_path: path,
        resume_filename: selectedFile.name,
      });

      if (insertError) throw insertError;

      document.getElementById("success-modal").classList.add("open");
      form.reset();
      fileNameEl.textContent = "";
      selectedFile = null;
    } catch (err) {
      console.error(err);
      showAlert("Something went wrong submitting your application. Please try again, or email info@techdreamafrica.org directly.", "error");
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="fas fa-paper-plane mr-2"></i>Submit Application';
    }
  });
}

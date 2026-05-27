function resolveApiRoot() {
  if (window.__API_BASE__) return String(window.__API_BASE__).replace(/\/+$/, "");

  const origin = window.location.origin;
  const isLocalFrontend =
    origin === "null" ||
    window.location.protocol === "file:" ||
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);

  if (isLocalFrontend && !/:(5001)$/.test(origin)) return "http://localhost:5001";
  return (origin || "http://localhost:5001").replace(/\/+$/, "");
}

const API_ROOT = resolveApiRoot();
const API_URL = `${API_ROOT}/api/resume`;

const resumePage = document.getElementById("resumePage");
const downloadBtn = document.getElementById("downloadUploadedBtn");
const backBtn = document.getElementById("resumeBackBtn");
const aiResumeForm = document.getElementById("aiResumeForm");
const aiBuilderOutput = document.getElementById("aiBuilderOutput");

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeFeedback(value) {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (!value) return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  } catch (_error) {
    return String(value)
      .split(/\n|•|-/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
}

function normalizeUpload(upload) {
  if (!upload || !upload.file_name) return null;

  return {
    fileName: String(upload.file_name || "Uploaded resume"),
    mimeType: String(upload.mime_type || upload.file_type || ""),
    byteSize: Number(upload.byte_size || upload.file_size || 0),
    atsScore: Number(upload.ats_score || 0),
    atsFeedback: normalizeFeedback(upload.ats_feedback),
    downloadUrl: String(upload.download_url || "/api/resume-upload/file"),
    updatedAt: upload.updated_at || upload.created_at || ""
  };
}

function absoluteUrl(value) {
  const url = String(value || "/api/resume-upload/file");
  return /^https?:\/\//i.test(url) ? url : `${API_ROOT}${url}`;
}

function withQuery(url, params) {
  const parsedUrl = new URL(url, window.location.href);
  Object.entries(params).forEach(([key, value]) => parsedUrl.searchParams.set(key, value));
  return parsedUrl.toString();
}

function formatFileSize(bytes) {
  if (!bytes || Number.isNaN(bytes)) return "Uploaded file";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

function getScore(value) {
  return Math.max(0, Math.min(100, Math.round(Number(value || 0))));
}

function scoreSummary(score) {
  if (score >= 85) return "Strong ATS-ready CV with solid structure, readable formatting, and useful role keywords.";
  if (score >= 70) return "Good CV foundation. Add stronger role keywords and measurable achievements to improve matching.";
  if (score >= 50) return "Moderate ATS match. Improve section clarity, keyword density, and result-focused bullet points.";
  return "Low ATS match. Use a simpler layout, clear sections, job keywords, and measurable experience details.";
}

function isPdf(upload) {
  return upload.mimeType.toLowerCase().includes("pdf") || upload.fileName.toLowerCase().endsWith(".pdf");
}

function setDownloadButton(upload) {
  if (!upload) {
    downloadBtn.style.display = "none";
    downloadBtn.removeAttribute("href");
    return;
  }

  downloadBtn.style.display = "inline-flex";
  downloadBtn.href = withQuery(absoluteUrl(upload.downloadUrl), { download: "1" });
  downloadBtn.target = "_blank";
  downloadBtn.rel = "noopener";
}

function renderEmpty(message = "Upload a resume from the admin panel and the preview, ATS score, and AI suggestions will appear here.") {
  setDownloadButton(null);
  resumePage.innerHTML = `
    <div class="empty-upload">
      <span class="resume-kicker">No Resume Uploaded</span>
      <h2>No uploaded CV is available yet</h2>
      <p>${escapeHtml(message)}</p>
    </div>
  `;
}

function renderPreview(upload, fileUrl) {
  if (isPdf(upload)) {
    return `
      <iframe class="resume-pdf-object" title="Uploaded resume preview" src="${escapeHtml(fileUrl)}#toolbar=0&navpanes=0"></iframe>
    `;
  }

  return `
    <div class="resume-file-fallback">
      <div>
        <h3>${escapeHtml(upload.fileName)}</h3>
        <p>This file type may not support an in-browser preview. Use the open or download button to view the resume.</p>
        <a class="resume-action primary" href="${escapeHtml(fileUrl)}" target="_blank" rel="noopener">Open Resume</a>
      </div>
    </div>
  `;
}

function buildAnalysis(score, feedback) {
  const text = feedback.join(" ").toLowerCase();
  const hasKeywordsIssue = /keyword|skills|role/.test(text);
  const hasStructureIssue = /section|summary|experience|education|format/.test(text);
  const hasImpactIssue = /measurable|impact|number|percentage|result|achievements/.test(text);
  const hasLengthIssue = /short|details|project/.test(text);

  return [
    {
      label: "ATS Match",
      value: score,
      detail: "Overall parser compatibility"
    },
    {
      label: "Keywords",
      value: Math.max(35, Math.min(94, score + (hasKeywordsIssue ? -12 : 10))),
      detail: hasKeywordsIssue ? "Add more role-specific keywords" : "Keyword coverage looks healthy"
    },
    {
      label: "Structure",
      value: Math.max(35, Math.min(95, score + (hasStructureIssue ? -8 : 12))),
      detail: hasStructureIssue ? "Use clear ATS-friendly sections" : "Sections are easy to scan"
    },
    {
      label: "Impact",
      value: Math.max(30, Math.min(92, score + (hasImpactIssue ? -15 : 6))),
      detail: hasImpactIssue ? "Add numbers and outcome-based bullets" : "Achievements are reasonably clear"
    },
    {
      label: "Readability",
      value: Math.max(42, Math.min(96, score + (hasLengthIssue ? -6 : 8))),
      detail: hasLengthIssue ? "Add more role-relevant detail" : "Content length and readability are balanced"
    }
  ];
}

function renderAnalysisBars(items) {
  return items.map((item) => `
    <div class="analysis-row" style="--metric: ${item.value}">
      <div class="analysis-row-top">
        <strong>${escapeHtml(item.label)}</strong>
        <span>${item.value}/100</span>
      </div>
      <div class="analysis-mini-bar"><span></span></div>
      <p>${escapeHtml(item.detail)}</p>
    </div>
  `).join("");
}

function renderResume(upload) {
  const score = getScore(upload.atsScore);
  const baseFileUrl = absoluteUrl(upload.downloadUrl);
  const previewUrl = withQuery(baseFileUrl, { preview: "1", t: Date.now().toString() });
  const downloadUrl = withQuery(baseFileUrl, { download: "1" });
  const feedback = upload.atsFeedback.length
    ? upload.atsFeedback
    : [
        "Use clear section titles like Summary, Skills, Experience, Projects, and Education.",
        "Add role-specific keywords that match the jobs you are applying for.",
        "Mention measurable impact with numbers wherever possible."
      ];
  const meta = [formatFileSize(upload.byteSize), formatDate(upload.updatedAt)].filter(Boolean).join(" • ");
  const fileType = upload.mimeType || upload.fileName.split(".").pop()?.toUpperCase() || "CV";
  const analysis = buildAnalysis(score, feedback);

  setDownloadButton(upload);
  resumePage.innerHTML = `
    <aside class="ats-card">
      <div class="ats-card-head">
        <div>
          <h2>CV Analysis</h2>
          <p>ATS score, parsing quality, and improvement areas</p>
        </div>
      </div>

      <div class="ats-two-card-grid">
        <div class="ats-dashboard">
          <div class="ats-score-panel">
            <div class="score-ring" style="--score: ${score}">
              <strong>${score}<small>/100</small></strong>
            </div>
            <div class="ats-score-copy">
              <span class="ats-status">${score >= 70 ? "Good Match" : "Needs Optimization"}</span>
              <h3>ATS Compatibility Score</h3>
              <p>${escapeHtml(scoreSummary(score))}</p>
            </div>
          </div>

          <div class="analysis-graph">
            ${renderAnalysisBars(analysis)}
          </div>
        </div>

        <div class="ats-improvement-panel">
          <h3 class="ats-subtitle">Recommended Improvements</h3>
          <ul class="ats-feedback">
            ${feedback.map((tip, index) => `<li><span>${index + 1}</span>${escapeHtml(tip)}</li>`).join("")}
          </ul>
        </div>
      </div>

      <div class="ats-actions">
        <a class="resume-action primary" href="${escapeHtml(downloadUrl)}" target="_blank" rel="noopener">Download CV</a>
        <a class="resume-action" href="${escapeHtml(previewUrl)}" target="_blank" rel="noopener">Open CV</a>
      </div>
    </aside>
  `;
}

function getFormPayload(form) {
  const formData = new FormData(form);
  return Object.fromEntries(Array.from(formData.entries()).map(([key, value]) => [key, String(value || "").trim()]));
}

function renderGeneratedResume(data) {
  const resume = data.resume || {};
  const score = Number(data.score || 0);
  const feedback = Array.isArray(data.feedback) ? data.feedback : [];
  aiBuilderOutput.innerHTML = `
    <div class="generated-resume-card">
      <span class="generated-provider">${escapeHtml(data.provider || "AI CV Builder")}</span>
      <div class="generated-score">
        <div>
          <span>Estimated ATS Score</span>
          <strong>${Math.max(0, Math.min(100, Math.round(score)))}/100</strong>
        </div>
        <p>Export as PDF/DOCX after final review.</p>
      </div>
      <pre class="generated-resume-preview" id="generatedResumeText">${escapeHtml(resume.text || "")}</pre>
      <div class="generated-actions">
        <button type="button" class="resume-action primary" id="copyGeneratedResume">Copy Draft</button>
        <button type="button" class="resume-action" id="downloadGeneratedResume">Download TXT</button>
      </div>
      <ul class="generated-feedback">
        ${feedback.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
      </ul>
    </div>
  `;
}

async function copyGeneratedResume() {
  const text = document.getElementById("generatedResumeText")?.textContent || "";
  if (!text) return;
  await navigator.clipboard.writeText(text);
}

function downloadGeneratedResume() {
  const text = document.getElementById("generatedResumeText")?.textContent || "";
  if (!text) return;
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "ats-friendly-resume-draft.txt";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function generateAiResume(event) {
  event.preventDefault();
  const submitBtn = aiResumeForm.querySelector('button[type="submit"]');
  const originalText = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = "Generating...";
  aiBuilderOutput.innerHTML = `
    <div class="builder-empty-state">
      <span>AI CV Builder</span>
      <h3>Generating ATS-friendly draft...</h3>
      <p>Matching skills, keywords, sections, and measurable impact signals.</p>
    </div>
  `;

  try {
    const response = await fetch(`${API_ROOT}/api/ai-resume-builder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(getFormPayload(aiResumeForm))
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.error || "Resume generation failed");
    renderGeneratedResume(data);
  } catch (error) {
    aiBuilderOutput.innerHTML = `
      <div class="builder-empty-state">
        <span>Generation Failed</span>
        <h3>Could not generate the CV draft</h3>
        <p>${escapeHtml(error.message || "Please try again after checking the backend server.")}</p>
      </div>
    `;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalText;
  }
}

async function loadResume() {
  try {
    const response = await fetch(`${API_URL}?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error("Resume API not available");

    const data = await response.json();
    const upload = normalizeUpload(data.upload);

    if (!upload) {
      renderEmpty();
      return;
    }

    renderResume(upload);
  } catch (_error) {
    renderEmpty(`The resume data could not be loaded. Please make sure the backend is running at ${API_ROOT}.`);
  }
}

backBtn.addEventListener("click", (event) => {
  event.preventDefault();
  if (window.history.length > 1) {
    window.history.back();
    return;
  }
  window.location.href = "../index.html#about";
});

if (aiResumeForm) {
  aiResumeForm.addEventListener("submit", generateAiResume);
}

if (aiBuilderOutput) {
  aiBuilderOutput.addEventListener("click", (event) => {
    if (event.target?.id === "copyGeneratedResume") copyGeneratedResume();
    if (event.target?.id === "downloadGeneratedResume") downloadGeneratedResume();
  });
}

loadResume();

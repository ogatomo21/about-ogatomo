import "../css/activity.css";

export function mountActivity(header) {
  const link = document.createElement("a");
  link.className = "header-activity";
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.hidden = true;
  link.innerHTML = `
    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <circle cx="12" cy="12" r="5"/><path d="M1 12h6m10 0h6"/>
    </svg>
    <div><strong></strong><span></span><small></small></div>`;
  const lines = link.querySelectorAll("strong, span");
  const desktop = matchMedia("(min-width: 768px)");
  function place() {
    const anchor = header.querySelector(desktop.matches ? ".lang-select" : ".header-menu-btn");
    anchor.before(link);
  }
  place();
  desktop.addEventListener("change", place);

  const observer = new ResizeObserver(() => {
    for (const line of lines) {
      const overflow = line.offsetWidth - line.parentElement.clientWidth;
      line.style.setProperty("--travel", `${-overflow}px`);
      line.style.setProperty("--duration", `${2 + Math.max(0, overflow) / 30}s`);
      line.classList.toggle("is-long", overflow > 0);
    }
  });
  observer.observe(link.lastElementChild);
  lines.forEach(line => observer.observe(line));

  let commit;
  function render() {
    if (!commit) return;
    const { repo, message, sha, date } = commit;
    const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(date)) / 60000));
    const [amount, unit] = minutes < 60 ? [minutes, "minute"] :
      minutes < 1440 ? [Math.floor(minutes / 60), "hour"] : [Math.floor(minutes / 1440), "day"];
    const ago = new Intl.RelativeTimeFormat(document.documentElement.lang, { numeric: "auto" }).format(-amount, unit);
    link.querySelector("small").textContent = "GitHub · " + ago;
    link.title = `GitHub · ${repo} · ${message} · ${ago}`;
    link.setAttribute("aria-label", link.title);
    link.href = `https://github.com/${repo}/commit/${sha}`;
    if (lines[0].textContent !== repo) lines[0].textContent = repo;
    if (lines[1].textContent !== message) lines[1].textContent = message;
    link.hidden = false;
  }

  async function refresh() {
    if (document.hidden) return;
    try {
      const response = await fetch("/api/github-activity");
      commit = response.ok && await response.json();
      link.hidden = !commit;
      render();
    } catch {
      commit = null;
      link.hidden = true;
    }
  }
  refresh();
  setInterval(refresh, 300000);
  setInterval(() => { if (!document.hidden) render(); }, 60000);
  document.addEventListener("visibilitychange", refresh);
  new MutationObserver(render).observe(document.documentElement, { attributeFilter: ["lang"] });
}
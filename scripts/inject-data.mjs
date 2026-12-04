/**
 * Build-time: i18n dictionaries + YAML data → localized HTML.
 * Output (gitignored, not source):
 *   .tmp/index.ja.html, .tmp/index.en.html, .tmp/index.html (default home)
 *   .tmp/404.ja.html, .tmp/404.en.html, .tmp/404.html
 *
 * Edit src/index.html / src/404.html / src/data / src/i18n — never edit .tmp/.
 * Client re-applies language without reload via src/js/i18n-runtime.js.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  escapeHtml,
  renderWorks,
  renderWorksList,
  renderLinks,
  renderSkills,
  renderTimeline,
  renderEvents,
  sortByDateDesc,
  personJsonLdString,
  WORKS_HOME_LIMIT,
} from "../src/lib/content-render.js";
import { validateProjectData } from "./validate-data.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "src");
const DATA = path.join(SRC, "data");
const I18N = path.join(SRC, "i18n");
/** Intermediate HTML for Vite — clearly separate from src/ */
const OUT = path.join(ROOT, ".tmp");

const LOCALES = ["ja", "en"];
const SITE = "https://ogtm.dev";

const GENERATED_HTML = [
  "terms.html",
  "terms.en.html",
  "privacy-policy.en.html",
  "privacy-policy.html",
  "index.html",
  "index.ja.html",
  "index.en.html",
  "works.ja.html",
  "works.en.html",
  "404.html",
  "404.ja.html",
  "404.en.html",
];

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function readDict(locale) {
  return readJson(path.join(I18N, `${locale}.json`));
}

/**
 * Replace {{dot.path}} placeholders.
 * @param {"index"|"root"|"works"|"404"} page
 * @param {object|null} person - src/data/person.yaml (for JSON-LD on index)
 */
function applyDict(template, dict, locale, page = "index", person = null) {
  let html = template;
  const flat = flatten(dict);

  const publicBase =
    ["terms", "privacy-policy"].includes(page) ? page + (locale === "en" ? ".en" : "") : page === "root" ? "" : page === "works" ? `works.${locale}` : page === "404" ? `404.${locale}` : `index.${locale}`;
  const pathJa =
    page === "works" ? "works.ja" : page === "404" ? "404.ja" : "index.ja";
  const pathEn =
    page === "works" ? "works.en" : page === "404" ? "404.en" : "index.en";

  flat["page.policy"] = page === "privacy-policy" ? "privacy" : page;
  flat["page.policySuffix"] = locale === "en" ? ".en" : "";
  flat["page.locale"] = locale;
  flat["page.htmlLang"] = dict.htmlLang || locale;
  flat["page.ogLocale"] = dict.locale || locale;
  flat["page.canonical"] = `${SITE}/${publicBase}`;
  flat["page.ogUrl"] = `${SITE}/${publicBase}`;
  flat["page.hreflangJa"] = `${SITE}/${pathJa}`;
  flat["page.hreflangEn"] = `${SITE}/${pathEn}`;
  flat["page.langJaActive"] = locale === "ja" ? "true" : "false";
  flat["page.langEnActive"] = locale === "en" ? "true" : "false";
  flat["page.langJaSelected"] = locale === "ja" ? "selected" : "";
  flat["page.langEnSelected"] = locale === "en" ? "selected" : "";
  flat["page.homeHref"] = `/index.${locale}`;
  flat["page.worksHref"] = `/works.${locale}`;
  if (person) {
    flat["page.jsonLd"] = personJsonLdString(person, locale, flat["page.canonical"]);
  }

  html = html.replace(/\{\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}\}/g, (match, key) => {
    if (Object.prototype.hasOwnProperty.call(flat, key)) {
      return String(flat[key]);
    }
    return match;
  });

  html = html.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (match, key) => {
    if (Object.prototype.hasOwnProperty.call(flat, key)) {
      return escapeHtml(String(flat[key]));
    }
    return match;
  });

  return html;
}

function flatten(obj, prefix = "", out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v != null && typeof v === "object" && !Array.isArray(v)) {
      flatten(v, key, out);
    } else if (Array.isArray(v)) {
      if (typeof v[0] === "string") out[key] = v.join(", ");
    } else {
      out[key] = v;
    }
  }
  return out;
}

function injectMarkers(template, replacements) {
  let html = template;
  for (const [key, value] of Object.entries(replacements)) {
    const markers = [`<!-- inject:${key} -->`, `<!--inject:${key}-->`];
    let found = false;
    for (const marker of markers) {
      if (html.includes(marker)) {
        html = html.split(marker).join(value);
        found = true;
      }
    }
    if (!found) {
      throw new Error(`[inject-data] marker not found: inject:${key}`);
    }
  }
  return html;
}

function getWatchFiles() {
  const dataFiles = fs
    .readdirSync(DATA)
    .filter((name) => name.endsWith(".yaml"))
    .map((name) => path.join(DATA, name));
  const i18nFiles = fs
    .readdirSync(I18N)
    .filter((name) => name.endsWith(".json"))
    .map((name) => path.join(I18N, name));
  return [
    path.join(SRC, "policy.html"),
    path.join(SRC, "terms.html"),
    path.join(SRC, "privacy-policy.html"),
    path.join(SRC, "index.html"),
    path.join(SRC, "works.html"),
    path.join(SRC, "404.html"),
    path.join(SRC, "lib", "content-render.js"),
    ...dataFiles,
    ...i18nFiles,
  ];
}

function writeIfChanged(filePath, content) {
  try {
    if (fs.readFileSync(filePath, "utf8") === content) return false;
  } catch {
    /* missing */
  }
  fs.writeFileSync(filePath, content, "utf8");
  return true;
}

function assertResolved(html, label) {
  if (/\{\{\{?/.test(html)) {
    throw new Error(`[inject-data] unresolved placeholder in ${label}`);
  }
}

function runInject(opts = {}) {
  const { forceLog = false, linkIcons = {} } = opts;
  fs.mkdirSync(OUT, { recursive: true });

  const projectData = validateProjectData();
  projectData.links = projectData.links.map((item) => {
    const host = new URL(item.url).hostname;
    return linkIcons[host] ? { ...item, icon: linkIcons[host] } : item;
  });

  const { works, links, skills, career, events, person } = projectData;
  const worksAll = sortByDateDesc(works);
  const worksHome = worksAll.slice(0, WORKS_HOME_LIMIT);

  const indexSrc = fs.readFileSync(path.join(SRC, "index.html"), "utf8");
  const worksSrc = fs.readFileSync(path.join(SRC, "works.html"), "utf8");
  const notFoundSrc = fs.readFileSync(path.join(SRC, "404.html"), "utf8");

  let anyChanged = writeIfChanged(path.join(OUT, "content.json"), JSON.stringify(projectData));
  for (const name of ["terms.html", "privacy-policy.html"]) {
    const page = name.slice(0, -5);

    const template = fs.readFileSync(path.join(SRC, "policy.html"), "utf8");
    const content = fs.readFileSync(path.join(SRC, name), "utf8");
    for (const locale of LOCALES) {
      const dict = readDict(locale);
      dict.policy = dict[page === "terms" ? "terms" : "privacy"];
      const filename = locale === "en" ? page + ".en.html" : name;
      const html = applyDict(injectMarkers(template, { policy: content }), dict, locale, page);
      assertResolved(html, filename);
      anyChanged = writeIfChanged(path.join(OUT, filename), html) || anyChanged;
    }
  }
  let default404Page = "";
  let defaultIndexPage = "";
  const counts = [];

  for (const locale of LOCALES) {
    const dict = readDict(locale);
    const indexReplacements = {
      works: renderWorks(worksHome, locale),
      links: renderLinks(links, locale),
      skills: renderSkills(skills, locale),
      career: renderTimeline(career, locale, dict.career.detail),
      events: renderEvents(events, locale, dict),
    };

    let page = injectMarkers(indexSrc, indexReplacements);
    if (locale === "ja") {
      defaultIndexPage = applyDict(page, dict, locale, "root", person);
    }
    page = applyDict(page, dict, locale, "index", person);
    assertResolved(page, `index.${locale}.html`);
    if (writeIfChanged(path.join(OUT, `index.${locale}.html`), page)) {
      anyChanged = true;
    }

    let worksPage = injectMarkers(worksSrc, {
      "works-all": renderWorksList(worksAll, locale),
    });
    worksPage = applyDict(worksPage, dict, locale, "works", person);
    assertResolved(worksPage, `works.${locale}.html`);
    if (writeIfChanged(path.join(OUT, `works.${locale}.html`), worksPage)) {
      anyChanged = true;
    }

    let page404 = applyDict(notFoundSrc, dict, locale, "404", person);
    assertResolved(page404, `404.${locale}.html`);
    if (locale === "ja") default404Page = page404;
    if (writeIfChanged(path.join(OUT, `404.${locale}.html`), page404)) {
      anyChanged = true;
    }

    counts.push(`${locale}: works=${worksAll.length}(home=${worksHome.length})`);
  }

  if (writeIfChanged(path.join(OUT, "index.html"), defaultIndexPage)) {
    anyChanged = true;
  }
  // Cloudflare Pages serves 404.html with the original 404 status and request URL.
  // Keep that response in place; redirecting to /404.ja would turn it into a 200 page.
  if (writeIfChanged(path.join(OUT, "404.html"), default404Page)) {
    anyChanged = true;
  }

  if (anyChanged || forceLog) {
    console.log(
      anyChanged
        ? "[inject-data] wrote HTML and content data to .tmp/"
        : "[inject-data] .tmp up to date"
    );
    console.log(
      `[inject-data] ${counts.join(" · ")} links=${links.length} skills=${skills.length} career=${career.length} events=${events.length}`
    );
  }
  return anyChanged;
}

export { runInject, getWatchFiles, LOCALES, GENERATED_HTML };

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  runInject({ forceLog: true });
}

import { getCurrentLang, getDict } from "./i18n-runtime.js";

const CARD_SELECTOR = ".media-card";
const supportsDialog = typeof window.HTMLDialogElement?.prototype.showModal === "function";

export function prepareCardDetails() {
  if (!supportsDialog) return;
  document.querySelectorAll(CARD_SELECTOR).forEach((card) => {
    card.setAttribute("aria-haspopup", "dialog");
    if (card.tagName !== "A") {
      card.setAttribute("role", "button");
      card.tabIndex = 0;
    }
  });
}

export function initCardDetails() {
  if (!supportsDialog || !document.querySelector(CARD_SELECTOR)) return;

  const dialog = document.createElement("dialog");
  dialog.className = "card-detail";
  dialog.setAttribute("aria-labelledby", "card-detail-title");
  dialog.innerHTML = `
    <section class="card-detail__front">
      <button type="button" class="card-detail__close" autofocus></button>
      <div class="card-detail__content">
        <div class="card-detail__image"></div>
        <div class="card-detail__body">
          <div class="media-card__meta"></div>
          <h2 id="card-detail-title"></h2>
          <p class="card-detail__description"></p>
          <div class="card-detail__actions">
            <a class="btn-primary" target="_blank" rel="noopener noreferrer"></a>
          </div>
        </div>
      </div>
    </section>
    <div class="card-detail__back" aria-hidden="true" inert></div>`;
  document.body.append(dialog);

  const content = dialog.querySelector(".card-detail__content");
  const body = dialog.querySelector(".card-detail__body");
  const image = dialog.querySelector(".card-detail__image");
  const title = dialog.querySelector("h2");
  const description = dialog.querySelector(".card-detail__description");
  const meta = dialog.querySelector(".media-card__meta");
  const close = dialog.querySelector("button");
  const link = dialog.querySelector("a");
  const back = dialog.querySelector(".card-detail__back");
  let opener;
  let animation;
  let closing = false;

  function animateCard(origin, reverse = false) {
    const target = dialog.getBoundingClientRect();
    const x = origin.left + origin.width / 2 - target.left - target.width / 2;
    const y = origin.top + origin.height / 2 - target.top - target.height / 2;
    const scale = Math.min(origin.width / target.width, origin.height / target.height, 1);
    const rear = content.cloneNode(true);
    rear.querySelector("h2").removeAttribute("id");
    rear.querySelector("a").removeAttribute("href");
    back.replaceChildren(rear);
    rear.querySelector(".card-detail__body").scrollTop = body.scrollTop;

    return dialog.animate([
      { transform: `perspective(1000px) translate(${x}px, ${y}px) rotateY(-360deg) scale(${scale})` },
      { transform: "perspective(1000px) translate(0, 0) rotateY(0deg) scale(1)" },
    ], { duration: reverse ? 440 : 680, easing: "cubic-bezier(.22,.7,.24,1)", direction: reverse ? "reverse" : "normal", fill: "both" });
  }

  function shouldAnimate() {
    return dialog.animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function requestClose() {
    if (!dialog.open || closing) return;
    if (!shouldAnimate() || !opener?.isConnected) {
      dialog.close();
      return;
    }
    closing = true;
    dialog.classList.add("card-detail--closing");
    if (animation?.playState === "running") {
      animation.reverse();
    } else {
      animation?.cancel();
      animation = animateCard(opener.getBoundingClientRect(), true);
    }
    animation.onfinish = () => dialog.close();
  }

  function open(card) {
    if (dialog.open) return;
    const origin = card.getBoundingClientRect();
    const labels = getDict(getCurrentLang()).cardDetails;
    opener = card;

    const picture = card.querySelector("picture, img").cloneNode(true);
    const img = picture.matches("img") ? picture : picture.querySelector("img");
    img.removeAttribute("loading");
    image.replaceChildren(picture);
    title.textContent = card.querySelector(".media-card__title").textContent;
    description.textContent = card.querySelector(".media-card__desc").textContent.trim();
    description.hidden = !description.textContent;
    const cardMeta = card.querySelector(".media-card__meta");
    meta.replaceChildren(...Array.from(cardMeta.children, (child) => child.cloneNode(true)));
    close.textContent = labels.close;
    link.textContent = labels.openLink;
    const href = card.getAttribute("href");
    link.hidden = !href;
    if (href) link.href = href;
    else link.removeAttribute("href");

    dialog.showModal();
    body.scrollTop = 0;
    document.documentElement.classList.add("card-detail-open");
    opener.classList.add("media-card--detail-open");
    if (shouldAnimate()) {
      animation = animateCard(origin);
      animation.onfinish = () => {
        animation.cancel();
        animation = null;
        back.replaceChildren();
      };
    }
  }

  document.addEventListener("click", (event) => {
    const card = event.target.closest(CARD_SELECTOR);
    if (!card || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open(card);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== " " && event.key !== "Enter") return;
    const card = event.target.closest(CARD_SELECTOR);
    if (!card || event.defaultPrevented || (event.key === "Enter" && card.tagName === "A")) return;
    event.preventDefault();
    if (!event.repeat) open(card);
  });
  close.addEventListener("click", requestClose);
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    requestClose();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) requestClose();
  });
  dialog.addEventListener("close", () => {
    animation?.cancel();
    animation = null;
    closing = false;
    dialog.classList.remove("card-detail--closing");
    back.replaceChildren();
    document.documentElement.classList.remove("card-detail-open");
    opener?.classList.remove("media-card--detail-open");
    opener?.focus({ preventScroll: true });
    opener = null;
  });
}

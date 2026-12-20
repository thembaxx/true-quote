// Capture just the geometry. No draft text or cloned DOM survives submission.
export function captureWelcome() {
  const welcome = document.querySelector(".desk-welcome");
  if (
    !welcome ||
    welcome.closest("[data-lite]") ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return null;
  return {
    mark: welcome.querySelector(".welcome-mark")?.getBoundingClientRect(),
    draft: welcome.querySelector("textarea")?.getBoundingClientRect(),
  };
}

export function enterFirstTurn(origin: ReturnType<typeof captureWelcome>) {
  if (!origin || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  function move(selector: string, from: DOMRect | undefined, duration: number) {
    const target = document.querySelector(selector);
    if (!target?.animate || !from || from.bottom < 0 || from.top > window.innerHeight) return;
    const to = target.getBoundingClientRect();
    if (!to.width) return;
    const x = from.left + from.width / 2 - to.left - to.width / 2;
    const y = from.top + from.height / 2 - to.top - to.height / 2;
    target.animate([{ translate: x + "px " + y + "px" }, { translate: "0px 0px" }], {
      duration,
      easing: "cubic-bezier(.2,.82,.23,1)",
    });
  }
  move("[data-user-turn] > p", origin.draft, 360);
  move("#comparison .reply-mark", origin.mark, 460);
}

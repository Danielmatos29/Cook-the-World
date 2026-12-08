/** Shared accessible status, retry, and loading-placeholder helpers. */
/** Update an accessible live status region with a plain-text message. */
export function setStatus(status, message) {
  status.setAttribute("role", "status");
  status.textContent = message;
}

/** Show an alert with a one-shot retry action. */
export function showRetryableError(status, message, onRetry, retryLabel = "Retry") {
  const retryButton = document.createElement("button");
  retryButton.className = "inline-retry-button";
  retryButton.type = "button";
  retryButton.textContent = "Retry";
  retryButton.setAttribute("aria-label", retryLabel);
  retryButton.addEventListener("click", onRetry, { once: true });

  status.setAttribute("role", "alert");
  status.replaceChildren(document.createTextNode(`${message} `), retryButton);
}

/** Replace a result container with decorative loading-card placeholders. */
export function renderSkeletonCards(container, count = 6) {
  const cards = Array.from({ length: count }, () => {
    const card = document.createElement("div");
    const image = document.createElement("span");
    const firstLine = document.createElement("span");
    const secondLine = document.createElement("span");

    card.className = "skeleton-card";
    image.className = "skeleton-card-image";
    firstLine.className = "skeleton-card-line";
    secondLine.className = "skeleton-card-line is-short";
    card.setAttribute("aria-hidden", "true");
    card.append(image, firstLine, secondLine);
    return card;
  });

  container.setAttribute("aria-busy", "true");
  container.replaceChildren(...cards);
}

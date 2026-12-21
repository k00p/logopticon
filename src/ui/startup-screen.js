// Draws the startup states on the two live regions in index.html (LOG-UI-010).
// #startup-status (role status) carries loading and the empty library. Its
// loading line is already in the HTML, so it shows even before the scripts run.
// #fatal-error (role alert) carries failures, with a retry button when retrying can help.

export function createStartupScreen(document, { reload = () => document.defaultView.location.reload() } = {}) {
  const status = document.getElementById('startup-status');
  const failure = document.getElementById('fatal-error');

  function hideStatus() {
    status.hidden = true;
    status.replaceChildren();
  }

  return {
    showReady: hideStatus,
    showEmpty(notice) {
      status.replaceChildren(card(document, notice, 'startup-card'));
      status.hidden = false;
    },
    showFailure(notice) {
      hideStatus();
      const panel = card(document, notice, 'startup-card startup-failure');
      if (notice.canRetry) panel.append(retryButton(document, notice.retryLabel, reload));
      failure.replaceChildren(panel);
      failure.hidden = false;
      failure.querySelector('button')?.focus();
    },
  };
}

function card(document, notice, className) {
  const panel = document.createElement('div');
  panel.className = className;
  panel.dataset.state = notice.state;
  panel.append(line(document, 'startup-title', notice.title));
  if (notice.detail) panel.append(line(document, 'startup-detail', notice.detail));
  return panel;
}

function line(document, className, text) {
  const paragraph = document.createElement('p');
  paragraph.className = className;
  paragraph.textContent = text;
  return paragraph;
}

function retryButton(document, label, reload) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'startup-retry';
  button.textContent = label;
  button.addEventListener('click', reload);
  return button;
}

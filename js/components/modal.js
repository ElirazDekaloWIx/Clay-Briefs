export function showModal({ title, body, confirmText = 'Confirm', cancelText = 'Cancel', onConfirm, danger = false }) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';

  const modal = document.createElement('div');
  modal.className = 'modal';

  const titleEl = document.createElement('div');
  titleEl.className = 'modal-title';
  titleEl.textContent = title;

  const bodyEl = document.createElement('div');
  if (typeof body === 'string') {
    bodyEl.innerHTML = `<p>${body}</p>`;
  } else {
    bodyEl.appendChild(body);
  }

  const actionsEl = document.createElement('div');
  actionsEl.className = 'modal-actions';

  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'btn';
  cancelBtn.textContent = cancelText;
  cancelBtn.addEventListener('click', close);

  const confirmBtn = document.createElement('button');
  confirmBtn.className = danger ? 'btn btn-danger' : 'btn btn-primary';
  confirmBtn.textContent = confirmText;
  confirmBtn.addEventListener('click', () => {
    if (onConfirm) onConfirm();
    close();
  });

  actionsEl.appendChild(cancelBtn);
  actionsEl.appendChild(confirmBtn);

  modal.appendChild(titleEl);
  modal.appendChild(bodyEl);
  modal.appendChild(actionsEl);
  overlay.appendChild(modal);

  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('active'));

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  function close() {
    overlay.classList.remove('active');
    setTimeout(() => overlay.remove(), 200);
  }

  return close;
}

export function showToast(message, type = 'info', duration = 3000) {
  const toast = document.createElement('div');
  toast.className = `toast ${type === 'error' ? 'toast-error' : ''}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

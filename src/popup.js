document.addEventListener('DOMContentLoaded', () => {
  let isSignedIn = false;
  let currentContacts = [];

  const signedOutView = document.getElementById('signedOutView');
  const contactsList = document.getElementById('contactsList');
  const jsonPanel = document.getElementById('jsonPanel');
  const editPanel = document.getElementById('editPanel');
  const authBtn = document.getElementById('authBtn');
  const connectBtn = document.getElementById('connectBtn');
  const syncBtn = document.getElementById('syncBtn');
  const jsonBtn = document.getElementById('jsonBtn');

  // Auth flow
  connectBtn.addEventListener('click', () => {
    connectBtn.disabled = true;
    connectBtn.textContent = 'Connecting...';
    chrome.runtime.sendMessage({ type: 'SIGN_IN' }, (response) => {
      if (response && response.success) {
        setSignedIn(true);
        syncContacts();
      } else {
        connectBtn.disabled = false;
        connectBtn.textContent = 'Connect Google';
      }
    });
  });

  authBtn.addEventListener('click', () => {
    if (isSignedIn) {
      chrome.runtime.sendMessage({ type: 'SIGN_OUT' }, () => {
        setSignedIn(false);
        currentContacts = [];
        showView('signedOut');
      });
    } else {
      connectBtn.disabled = false;
      connectBtn.textContent = 'Connect Google';
      showView('signedOut');
    }
  });

  // Sync button
  syncBtn.addEventListener('click', () => {
    if (!isSignedIn) return;
    syncBtn.classList.add('spinning');
    syncBtn.disabled = true;
    chrome.runtime.sendMessage({ type: 'SYNC_FROM_DRIVE' }, (response) => {
      syncBtn.classList.remove('spinning');
      syncBtn.disabled = false;
      if (response && response.success) {
        currentContacts = response.contacts || [];
        renderContacts(currentContacts);
        showView('contacts');
      }
    });
  });

  // JSON viewer button
  jsonBtn.addEventListener('click', () => {
    if (!isSignedIn) return;
    jsonPanel.style.display = '';
    contactsList.style.display = 'none';
    editPanel.style.display = 'none';
    signedOutView.style.display = 'none';
    const jsonContent = document.getElementById('jsonContent');
    jsonContent.textContent = 'Loading...';
    chrome.runtime.sendMessage({ type: 'GET_RAW_JSON' }, (response) => {
      if (response && response.success) {
        try {
          jsonContent.textContent = JSON.stringify(JSON.parse(response.data), null, 2);
        } catch (e) {
          jsonContent.textContent = response.data;
        }
      } else {
        jsonContent.textContent = 'Error: ' + (response?.error || 'Unknown');
      }
    });
  });

  document.getElementById('closeJsonBtn').addEventListener('click', () => showView('contacts'));

  // Edit panel
  document.getElementById('closeEditBtn').addEventListener('click', () => showView('contacts'));
  document.getElementById('cancelEditBtn').addEventListener('click', () => showView('contacts'));
  document.getElementById('saveEditBtn').addEventListener('click', handleSaveEdit);

  // Init
  chrome.runtime.sendMessage({ type: 'CHECK_AUTH' }, (response) => {
    if (response && response.signedIn) {
      setSignedIn(true);
      chrome.storage.local.get(['allContacts'], (result) => {
        currentContacts = result.allContacts || [];
        renderContacts(currentContacts);
        showView('contacts');
      });
    } else {
      setSignedIn(false);
      showView('signedOut');
    }
  });

  function setSignedIn(value) {
    isSignedIn = value;
    authBtn.textContent = value ? 'Sign out' : 'Sign in to Google';
    syncBtn.style.opacity = value ? '1' : '0.4';
    jsonBtn.style.opacity = value ? '1' : '0.4';
  }

  function showView(view) {
    signedOutView.style.display = 'none';
    contactsList.style.display = 'none';
    jsonPanel.style.display = 'none';
    editPanel.style.display = 'none';
    if (view === 'signedOut') signedOutView.style.display = '';
    else if (view === 'contacts') contactsList.style.display = '';
    else if (view === 'json') jsonPanel.style.display = '';
    else if (view === 'edit') editPanel.style.display = '';
  }

  function syncContacts() {
    syncBtn.classList.add('spinning');
    chrome.runtime.sendMessage({ type: 'SYNC_FROM_DRIVE' }, (response) => {
      syncBtn.classList.remove('spinning');
      if (response && response.success) {
        currentContacts = response.contacts || [];
        renderContacts(currentContacts);
        showView('contacts');
      }
    });
  }

  function renderContacts(contacts) {
    contactsList.innerHTML = '';

    if (contacts.length === 0) {
      contactsList.innerHTML = '<div class="empty-state">No contacts saved yet.<br><br>Visit a LinkedIn profile and click "Save to Tether".</div>';
      return;
    }

    contacts.forEach(contact => {
      const card = document.createElement('div');
      card.className = 'contact-card';
      card.dataset.id = contact.id;

      let avatarHtml = '';
      if (contact.photoUrl) {
        avatarHtml = `<img src="${contact.photoUrl}" alt="${contact.name}" onerror="this.style.display='none';this.parentNode.textContent='${contact.name.charAt(0)}'">`;
      } else {
        avatarHtml = contact.name.charAt(0);
      }

      const subText = [contact.custom?.title, contact.custom?.company ? 'at ' + contact.custom.company : ''].filter(Boolean).join(' ');

      card.innerHTML = `
        <div class="avatar">${avatarHtml}</div>
        <div class="contact-info">
          <span class="contact-name">${contact.name}</span>
          <span class="contact-sub">${subText}</span>
        </div>
        <div class="contact-actions">
          <button class="btn-card-action edit-btn" data-id="${contact.id}" title="Edit">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="btn-card-action delete-btn" data-id="${contact.id}" title="Delete">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
          </button>
        </div>
      `;
      contactsList.appendChild(card);
    });

    contactsList.querySelectorAll('.edit-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        openEditPanel(id);
      });
    });

    contactsList.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        handleDelete(id, e.currentTarget);
      });
    });
  }

  function openEditPanel(id) {
    const contact = currentContacts.find(c => c.id === id);
    if (!contact) return;
    document.getElementById('editId').value = id;
    document.getElementById('editName').value = contact.name || '';
    document.getElementById('editTitle').value = contact.custom?.title || '';
    document.getElementById('editCompany').value = contact.custom?.company || '';
    document.getElementById('editLinkedin').value = contact.linkedin || '';
    document.getElementById('editHowWeMet').value = contact.custom?.howWeMet || '';
    showView('edit');
  }

  function handleSaveEdit() {
    const id = document.getElementById('editId').value;
    const contact = currentContacts.find(c => c.id === id);
    if (!contact) return;

    const saveBtn = document.getElementById('saveEditBtn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';

    const updated = {
      ...contact,
      name: document.getElementById('editName').value.trim(),
      linkedin: document.getElementById('editLinkedin').value.trim(),
      custom: {
        ...contact.custom,
        title: document.getElementById('editTitle').value.trim(),
        company: document.getElementById('editCompany').value.trim(),
        howWeMet: document.getElementById('editHowWeMet').value.trim()
      }
    };

    chrome.runtime.sendMessage({ type: 'UPDATE_CONTACT', contact: updated }, (response) => {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Changes';
      if (response && response.success) {
        const idx = currentContacts.findIndex(c => c.id === id);
        if (idx !== -1) currentContacts[idx] = updated;
        renderContacts(currentContacts);
        showView('contacts');
      } else {
        saveBtn.textContent = 'Error — retry';
        setTimeout(() => { saveBtn.textContent = 'Save Changes'; }, 2000);
      }
    });
  }

  function handleDelete(id, btn) {
    const card = btn.closest('.contact-card');
    if (card.dataset.confirmDelete === 'true') {
      btn.disabled = true;
      chrome.runtime.sendMessage({ type: 'DELETE_CONTACT', id }, (response) => {
        if (response && response.success) {
          currentContacts = currentContacts.filter(c => c.id !== id);
          renderContacts(currentContacts);
        } else {
          btn.disabled = false;
          card.dataset.confirmDelete = '';
        }
      });
    } else {
      card.dataset.confirmDelete = 'true';
      btn.title = 'Click again to confirm delete';
      btn.classList.add('delete-confirm');
      setTimeout(() => {
        if (card.dataset.confirmDelete === 'true') {
          card.dataset.confirmDelete = '';
          btn.title = 'Delete';
          btn.classList.remove('delete-confirm');
        }
      }, 2500);
    }
  }
});

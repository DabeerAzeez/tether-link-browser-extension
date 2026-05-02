document.addEventListener('DOMContentLoaded', () => {
  let isSignedIn = false;
  let currentContacts = [];
  let detectedProfileData = null;

  // DOM Elements
  const signedOutView = document.getElementById('signedOutView');
  const appLayout = document.getElementById('appLayout');
  const userProfilePic = document.getElementById('userProfilePic');
  const contactsList = document.getElementById('contactsList');

  // Tabs
  const navBtns = document.querySelectorAll('.nav-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  // Buttons
  const connectBtn = document.getElementById('connectBtn');
  const authBtn = document.getElementById('authBtn');
  const syncBtn = document.getElementById('syncBtn');
  const jsonBtn = document.getElementById('jsonBtn');
  const capPhotoPreview = document.getElementById('capPhotoPreview');
  const capPhotoFallback = document.getElementById('capPhotoFallback');
  const capPhotoUpload = document.getElementById('capPhotoUpload');
  const triggerUploadBtn = document.getElementById('triggerUploadBtn');
  const clearCaptureBtn = document.getElementById('clearCaptureBtn');
  const saveCaptureBtn = document.getElementById('saveCaptureBtn');
  const dismissBanner = document.getElementById('dismissBanner');

  // Init
  checkAuthAndInit();

  // New Event Listeners
  dismissBanner.addEventListener('click', () => {
    document.getElementById('detectedBanner').style.display = 'none';
    // Clear detected data so it doesn't re-load
    detectedProfileData = null;
    // Show the gray scan banner so the user knows they can still scan
    const scanBanner = document.getElementById('scanBanner');
    const scanMsg = document.getElementById('scanMsg');
    if (scanBanner) {
      scanMsg.textContent = 'No profile detected';
      scanBanner.style.display = 'flex';
    }
  });

  const scanPageBtn = document.getElementById('scanPageBtn');

  if (scanPageBtn) {
    scanPageBtn.addEventListener('click', () => {
      scanActiveTab(true);
    });
  }

  if (clearCaptureBtn) {
    clearCaptureBtn.addEventListener('click', () => {
      resetCaptureForm();
    });
  }

  if (triggerUploadBtn && capPhotoUpload) {
    triggerUploadBtn.addEventListener('click', () => {
      capPhotoUpload.click();
    });

    capPhotoUpload.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          const dataUrl = event.target.result;
          document.getElementById('capPhotoUrl').value = dataUrl;
          capPhotoPreview.src = dataUrl;
          capPhotoPreview.style.display = 'block';
          capPhotoFallback.style.display = 'none';
        };
        reader.readAsDataURL(file);
      }
    });
  }

  const loadDetectedBtn = document.getElementById('loadDetectedBtn');
  if (loadDetectedBtn) {
    loadDetectedBtn.addEventListener('click', () => {
      if (!detectedProfileData) return;

      const data = detectedProfileData;
      if (data.name) {
        document.getElementById('capName').value = data.name;
        document.getElementById('capPhotoFallback').textContent = data.name.charAt(0).toUpperCase();
      }
      if (data.photoUrl && data.photoUrl.startsWith('http')) {
        document.getElementById('capPhotoUrl').value = data.photoUrl;
        document.getElementById('capPhotoPreview').src = data.photoUrl;
        document.getElementById('capPhotoPreview').style.display = 'block';
        document.getElementById('capPhotoFallback').style.display = 'none';
      } else {
        document.getElementById('capPhotoUrl').value = '';
        document.getElementById('capPhotoPreview').src = ''; // Clear to avoid old images
        document.getElementById('capPhotoPreview').style.display = 'none';
        document.getElementById('capPhotoFallback').style.display = 'flex';
      }
      if (data.headline) {
        document.getElementById('capHeadline').value = data.headline;
      }
      if (data.website) document.getElementById('capUrl').value = data.website;
      if (data.websiteLabel) document.getElementById('capLabel').value = data.websiteLabel;

      document.getElementById('detectedBanner').style.display = 'none';
      const scanBanner = document.getElementById('scanBanner');
      const scanMsg = document.getElementById('scanMsg');
      if (scanBanner) {
        scanMsg.textContent = 'Profile loaded';
        scanBanner.style.display = 'flex';
      }
    });
  }

  // Navigation Logic
  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-target');
      switchTab(targetId);
    });
  });

  function switchTab(tabId) {
    navBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-target') === tabId));
    tabContents.forEach(t => t.classList.toggle('active', t.id === tabId));

    if (tabId === 'tab-capture') {
      // Don't re-scan if we already have a detected profile — just show it
      if (detectedProfileData) {
        document.getElementById('detectedBanner').style.display = 'flex';
        document.getElementById('scanBanner').style.display = 'none';
      } else {
        scanActiveTab();
      }
    } else if (tabId === 'tab-settings' && document.getElementById('jsonCollapsible').classList.contains('expanded')) {
      // Refresh JSON if it's open
      loadRawJson();
    }
  }

  // Auth Logic
  connectBtn.addEventListener('click', () => {
    connectBtn.disabled = true;
    connectBtn.textContent = 'Connecting...';
    chrome.runtime.sendMessage({ type: 'SIGN_IN' }, (response) => {
      console.log('SIGN_IN response:', response);
      if (response && response.success) {
        checkAuthAndInit();
      } else {
        console.error('Sign in failed:', response?.error || 'Unknown error');
        connectBtn.disabled = false;
        connectBtn.textContent = 'Sign in with Google';
      }
    });
  });

  authBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'SIGN_OUT' }, () => {
      setSignedIn(false);
    });
  });

  function checkAuthAndInit() {
    chrome.runtime.sendMessage({ type: 'CHECK_AUTH' }, (response) => {
      if (response && response.signedIn) {
        setSignedIn(true);
        fetchUserProfile();
        loadLocalContacts();
        syncContacts(false); // background sync
        scanActiveTab(); // try scanning immediately in case user switches to capture
      } else {
        setSignedIn(false);
      }
    });
  }

  function setSignedIn(value) {
    isSignedIn = value;
    signedOutView.style.display = value ? 'none' : 'flex';
    appLayout.style.display = value ? 'flex' : 'none';
    if (!value) currentContacts = [];
  }

  function fetchUserProfile() {
    chrome.runtime.sendMessage({ type: 'GET_USER_PROFILE' }, (res) => {
      if (res && res.success && res.profile) {
        const p = res.profile;
        if (p.picture && p.picture.startsWith('http')) {
          userProfilePic.src = p.picture;
          const settingsPhoto = document.getElementById('settingsUserPhoto');
          if (settingsPhoto) settingsPhoto.src = p.picture;
        }
        if (p.name) {
          const settingsName = document.getElementById('settingsUserName');
          if (settingsName) settingsName.textContent = p.name;
        }
        if (p.email) {
          const settingsEmail = document.getElementById('settingsUserEmail');
          if (settingsEmail) settingsEmail.textContent = p.email;
        }
      }
    });
  }

  // Inbox Logic
  function syncContacts(showSpinner) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'SYNC_FROM_DRIVE' }, (response) => {
        if (response && response.success) {
          currentContacts = response.contacts || [];
          renderContacts();
          updateInboxBadge();
        }
        resolve(response);
      });
    });
  }

  function loadLocalContacts() {
    chrome.storage.local.get(['allContacts'], (result) => {
      if (result.allContacts) {
        currentContacts = result.allContacts;
        renderContacts();
        updateInboxBadge();
      }
    });
  }

  function updateInboxBadge() {
    const badge = document.getElementById('inboxBadge');
    if (!badge) return;
    const count = currentContacts.length;
    if (count > 0) {
      badge.textContent = count > 99 ? '99+' : count;
      badge.style.display = 'block';
    } else {
      badge.style.display = 'none';
    }
  }

  function renderContacts() {
    contactsList.innerHTML = '';
    if (currentContacts.length === 0) {
      contactsList.innerHTML = '<div class="empty-state">No contacts in inbox.<br>Add one in the "Add Contact" tab.</div>';
      updateInboxBadge();
      return;
    }

    currentContacts.forEach(contact => {
      const card = document.createElement('div');
      card.className = 'contact-card';

      const initial = contact.name ? contact.name.charAt(0).toUpperCase() : '?';

      card.innerHTML = `
        <div class="avatar" id="avatar-${contact.id}">${initial}</div>
        <div class="contact-info">
          <span class="contact-name">${contact.name || 'Unknown'}</span>
          ${contact.headline ? `<span class="contact-headline">${contact.headline}</span>` : ''}
          <span class="contact-sub">${contact.websiteLabel || 'Custom'} • ${new Date(contact.dateCaptured || Date.now()).toLocaleDateString()}</span>
        </div>
        <div class="contact-actions">
          <button class="btn-card-action edit-btn" data-id="${contact.id}" title="Edit">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
          </button>
          <button class="btn-card-action delete-btn" data-id="${contact.id}" title="Delete">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
          </button>
        </div>
      `;
      contactsList.appendChild(card);

      // Handle avatar image safely
      if (contact.profilePhotoUrl && contact.profilePhotoUrl.startsWith('http')) {
        const img = new Image();
        img.src = contact.profilePhotoUrl;
        img.onload = () => {
          const container = document.getElementById(`avatar-${contact.id}`);
          if (container) {
            container.innerHTML = '';
            container.appendChild(img);
          }
        };
        img.onerror = () => {
          console.warn('Failed to load contact image:', contact.profilePhotoUrl);
        };
      }
    });

    // Edit handlers
    contactsList.querySelectorAll('.edit-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        const contact = currentContacts.find(c => c.id === id);
        if (contact) {
          openEditModal(contact);
        }
      });
    });

    // Delete handlers
    contactsList.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        const contactIndex = currentContacts.findIndex(c => c.id === id);
        if (contactIndex === -1) return;

        const deletedContact = currentContacts[contactIndex];

        // Optimistic UI: Remove immediately
        currentContacts.splice(contactIndex, 1);
        renderContacts();
        updateInboxBadge();

        // Show Undo Toast
        showToast('Contact deleted', () => {
          // Undo action: Put it back
          currentContacts.splice(contactIndex, 0, deletedContact);
          renderContacts();
          updateInboxBadge();
        }, () => {
          // Finalize action: Send to background
          chrome.runtime.sendMessage({ type: 'DELETE_CONTACT', id }, (response) => {
            if (!response || !response.success) {
              console.error('Failed to delete contact in background');
            }
          });
        });
      });
    });

    updateInboxBadge();
  }

  function showToast(message, onUndo, onFinalize) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    container.innerHTML = ''; // Clear existing toasts

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `
      <span>${message}</span>
      <div class="toast-actions">
        ${onUndo ? '<button class="undo-btn">Undo</button>' : ''}
        <button class="toast-dismiss" title="Dismiss">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    `;

    let isUndone = false;
    const undoBtn = toast.querySelector('.undo-btn');
    const dismissBtn = toast.querySelector('.toast-dismiss');

    const hideToast = () => {
      toast.classList.add('hiding');
      setTimeout(() => toast.remove(), 200);
    };

    const finalizeTimeout = setTimeout(() => {
      if (!isUndone) {
        hideToast();
        if (onFinalize) onFinalize();
      }
    }, 5000);

    if (undoBtn) {
      undoBtn.addEventListener('click', () => {
        isUndone = true;
        clearTimeout(finalizeTimeout);
        hideToast();
        if (onUndo) onUndo();
      });
    }

    dismissBtn.addEventListener('click', () => {
      clearTimeout(finalizeTimeout);
      hideToast();
      if (!isUndone && onFinalize) onFinalize();
    });

    container.appendChild(toast);
  }

  // Capture Logic
  function scanActiveTab(isManual = false) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0] && tabs[0].id) {
        const startTime = Date.now();
        const scanBanner = document.getElementById('scanBanner');
        const scanMsg = document.getElementById('scanMsg');
        const scanPageBtn = document.getElementById('scanPageBtn');
        const scanMagnifierIcon = document.getElementById('scanMagnifierIcon');

        // Initial UI state for scanning
        console.log('[Tether Popup] Starting scan...');
        document.getElementById('detectedBanner').style.display = 'none';
        scanBanner.style.display = 'flex';
        scanMsg.textContent = 'Scanning page...';
        const scanBtnText = document.getElementById('scanBtnText');
        if (scanBtnText) scanBtnText.textContent = 'Scanning...';
        scanPageBtn.disabled = true;
        scanPageBtn.style.opacity = '0.7';
        if (scanMagnifierIcon) scanMagnifierIcon.classList.add('spinning');

        console.log('Scanning tab:', tabs[0].url);

        // Ensure content script is injected before sending message
        chrome.scripting.executeScript({
          target: { tabId: tabs[0].id },
          files: ['src/content.js']
        }, () => {
          // Clear lastError in case executeScript failed (e.g. on chrome:// pages)
          const scriptErr = chrome.runtime.lastError;
          if (scriptErr) {
            console.log('[Tether Popup] Script injection failed:', scriptErr.message);
          }

          chrome.tabs.sendMessage(tabs[0].id, { type: 'GET_SCANNED_DATA' }, (response) => {
            const lastError = chrome.runtime.lastError;
            const elapsedTime = Date.now() - startTime;
            const remainingTime = Math.max(0, 500 - elapsedTime);

            console.log('[Tether Popup] Raw response from content script:', response, 'lastError:', lastError?.message);

            setTimeout(() => {
              if (scanMagnifierIcon) scanMagnifierIcon.classList.remove('spinning');
              scanPageBtn.disabled = false;
              scanPageBtn.style.opacity = '1';
              const scanBtnText = document.getElementById('scanBtnText');
              if (scanBtnText) scanBtnText.textContent = 'Scan';

              if (lastError || !response || !response.success) {
                console.log('[Tether Popup] Scan failed or unsupported page:', lastError?.message || 'No data');
                scanMsg.textContent = 'No profile detected';
                scanBanner.style.display = 'flex';
                return;
              }

              // Success
              const data = response.data;
              console.log('[Tether Popup] Received Data:', data);

              if (data && (data.name || data.headline)) {
                console.log('[Tether Popup] Profile found:', data.name);
                detectedProfileData = data;
                const banner = document.getElementById('detectedBanner');
                const msg = document.getElementById('detectedMsg');
                if (msg) {
                  const firstName = data.name ? data.name.split(' ')[0] : 'Profile';
                  msg.textContent = `${firstName}'s profile detected!`;
                }

                const bannerPhoto = document.getElementById('detectedBannerPhoto');
                const bannerFallback = document.getElementById('detectedBannerFallback');
                if (data.photoUrl && data.photoUrl.startsWith('http')) {
                  bannerPhoto.src = data.photoUrl;
                  bannerPhoto.style.display = 'block';
                  bannerFallback.style.display = 'none';
                } else {
                  bannerPhoto.style.display = 'none';
                  bannerFallback.style.display = 'flex';
                  bannerFallback.textContent = data.name ? data.name.charAt(0).toUpperCase() : '?';
                }

                banner.style.display = 'flex';
                scanBanner.style.display = 'none';
              } else {
                console.log('[Tether Popup] No profile found in data');
                scanMsg.textContent = 'No profile detected';
                scanBanner.style.display = 'flex';
                document.getElementById('detectedBanner').style.display = 'none';
              }
            }, remainingTime);
          });
        });
      }
    });
  }

  // Handle capture photo error
  capPhotoPreview.addEventListener('error', () => {
    capPhotoPreview.style.display = 'none';
    capPhotoFallback.style.display = 'flex';
  });

  // Handle banner photo error
  const detectedBannerPhoto = document.getElementById('detectedBannerPhoto');
  if (detectedBannerPhoto) {
    detectedBannerPhoto.addEventListener('error', () => {
      detectedBannerPhoto.style.display = 'none';
      document.getElementById('detectedBannerFallback').style.display = 'flex';
    });
  }

  // Capture Photo Fallback Logic
  document.getElementById('capName').addEventListener('input', (e) => {
    if (document.getElementById('capPhotoPreview').style.display === 'none') {
      const fallback = document.getElementById('capPhotoFallback');
      fallback.textContent = e.target.value ? e.target.value.charAt(0).toUpperCase() : '';
    }
  });

  saveCaptureBtn.addEventListener('click', async () => {
    saveCaptureBtn.disabled = true;
    saveCaptureBtn.textContent = 'Saving...';

    const newContact = {
      name: document.getElementById('capName').value.trim(),
      profilePhotoUrl: document.getElementById('capPhotoUrl').value.trim(),
      headline: document.getElementById('capHeadline').value.trim(),
      website: document.getElementById('capUrl').value.trim(),
      websiteLabel: document.getElementById('capLabel').value,
      howWeMet: document.getElementById('capMet').value.trim(),
      notes: document.getElementById('capNotes').value.trim()
    };

    chrome.runtime.sendMessage({ type: 'SAVE_CONTACT', payload: newContact }, async (response) => {
      if (response && response.success) {
        // Data is already saved and storage updated by background, refresh local UI
        loadLocalContacts();

        // Reset button state
        saveCaptureBtn.disabled = false;
        saveCaptureBtn.textContent = 'Save to Inbox';
        saveCaptureBtn.style.backgroundColor = '';

        // Show success toast
        showToast('Contact Saved');

        // Reset form completely
        resetCaptureForm();

        // Switch to inbox instantly
        switchTab('tab-inbox');
      } else {
        saveCaptureBtn.disabled = false;
        saveCaptureBtn.textContent = 'Error - Retry';
        saveCaptureBtn.style.backgroundColor = '#ef4444';
        setTimeout(() => {
          saveCaptureBtn.textContent = 'Save to Inbox';
          saveCaptureBtn.style.backgroundColor = '';
        }, 2000);
      }
    });
  });

  function resetCaptureForm() {
    document.getElementById('capName').value = '';
    document.getElementById('capHeadline').value = '';
    document.getElementById('capUrl').value = '';
    document.getElementById('capLabel').value = '';
    document.getElementById('capMet').value = '';
    document.getElementById('capNotes').value = '';
    document.getElementById('capPhotoUrl').value = '';
    document.getElementById('capPhotoPreview').src = '';
    document.getElementById('capPhotoPreview').style.display = 'none';
    document.getElementById('capPhotoFallback').style.display = 'flex';
    document.getElementById('capPhotoFallback').textContent = '?';
    if (capPhotoUpload) capPhotoUpload.value = ''; // Clear file input

    // Reset banners and data
    detectedProfileData = null;
    document.getElementById('detectedBanner').style.display = 'none';
    const scanBanner = document.getElementById('scanBanner');
    const scanMsg = document.getElementById('scanMsg');
    if (scanBanner) {
      scanMsg.textContent = 'No profile detected';
      scanBanner.style.display = 'flex';
    }
  }

  // Edit Modal Logic
  const editModal = document.getElementById('editModal');
  const closeEditModal = document.getElementById('closeEditModal');
  const updateContactBtn = document.getElementById('updateContactBtn');

  function openEditModal(contact) {
    document.getElementById('editContactId').value = contact.id;
    document.getElementById('editName').value = contact.name || '';
    document.getElementById('editHeadline').value = contact.headline || '';
    document.getElementById('editLabel').value = contact.websiteLabel || '';
    document.getElementById('editUrl').value = contact.website || '';
    document.getElementById('editMet').value = contact.howWeMet || '';
    document.getElementById('editNotes').value = contact.notes || '';
    document.getElementById('editPhotoUrl').value = contact.profilePhotoUrl || '';

    const preview = document.getElementById('editPhotoPreview');
    const fallback = document.getElementById('editPhotoFallback');

    if (contact.profilePhotoUrl && contact.profilePhotoUrl.startsWith('http')) {
      preview.src = contact.profilePhotoUrl;
      preview.style.display = 'block';
      fallback.style.display = 'none';
    } else {
      preview.style.display = 'none';
      fallback.style.display = 'flex';
      fallback.textContent = contact.name ? contact.name.charAt(0).toUpperCase() : '?';
    }

    editModal.style.display = 'flex';
  }

  function hideEditModal() {
    editModal.style.display = 'none';
  }

  closeEditModal.addEventListener('click', hideEditModal);

  // Close on backdrop click
  editModal.addEventListener('click', (e) => {
    if (e.target === editModal) hideEditModal();
  });

  updateContactBtn.addEventListener('click', () => {
    const id = document.getElementById('editContactId').value;
    const updatedContact = {
      id: id,
      name: document.getElementById('editName').value.trim(),
      headline: document.getElementById('editHeadline').value.trim(),
      websiteLabel: document.getElementById('editLabel').value,
      website: document.getElementById('editUrl').value.trim(),
      howWeMet: document.getElementById('editMet').value.trim(),
      notes: document.getElementById('editNotes').value.trim(),
      profilePhotoUrl: document.getElementById('editPhotoUrl').value.trim(),
      dateCaptured: currentContacts.find(c => c.id === id)?.dateCaptured || new Date().toISOString()
    };

    updateContactBtn.disabled = true;
    updateContactBtn.textContent = 'Updating...';

    chrome.runtime.sendMessage({ type: 'UPDATE_CONTACT', contact: updatedContact }, (response) => {
      updateContactBtn.disabled = false;
      updateContactBtn.textContent = 'Update Contact';

      if (response && response.success) {
        // Optimistic update
        const idx = currentContacts.findIndex(c => c.id === id);
        if (idx !== -1) {
          currentContacts[idx] = updatedContact;
        }
        renderContacts();
        hideEditModal();
        showToast('Contact updated');
      } else {
        console.error('Update failed:', response?.error);
        alert('Update failed: ' + (response?.error || 'Unknown error'));
      }
    });
  });

  // Handle edit photo preview update when name changes
  document.getElementById('editName').addEventListener('input', (e) => {
    if (document.getElementById('editPhotoPreview').style.display === 'none') {
      const fallback = document.getElementById('editPhotoFallback');
      fallback.textContent = e.target.value ? e.target.value.charAt(0).toUpperCase() : '?';
    }
  });

  // Handle edit photo preview error
  document.getElementById('editPhotoPreview').addEventListener('error', (e) => {
    e.target.style.display = 'none';
    document.getElementById('editPhotoFallback').style.display = 'flex';
  });

  // Settings Logic
  jsonBtn.addEventListener('click', () => {
    const collapsible = document.getElementById('jsonCollapsible');
    const isExpanded = collapsible.classList.toggle('expanded');
    const btnSpan = jsonBtn.querySelector('span');

    if (isExpanded) {
      btnSpan.textContent = 'Hide Raw JSON';
      loadRawJson();
    } else {
      btnSpan.textContent = 'View Raw JSON';
    }
  });

  function loadRawJson() {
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
  }

});

document.addEventListener('DOMContentLoaded', () => {
  let isSignedIn = false;
  let currentContacts = [];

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
  const saveCaptureBtn = document.getElementById('saveCaptureBtn');
  const capPhotoPreview = document.getElementById('capPhotoPreview');
  const capPhotoFallback = document.getElementById('capPhotoFallback');
  
  // Init
  checkAuthAndInit();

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
      scanActiveTab();
    } else if (tabId === 'tab-settings' && document.getElementById('jsonPanel').style.display !== 'none') {
      // Refresh JSON if it's open
      loadRawJson();
    }
  }

  // Auth Logic
  connectBtn.addEventListener('click', () => {
    connectBtn.disabled = true;
    connectBtn.textContent = 'Connecting...';
    chrome.runtime.sendMessage({ type: 'SIGN_IN' }, (response) => {
      if (response && response.success) {
        checkAuthAndInit();
      } else {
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
      if (res && res.success && res.profile && res.profile.picture) {
        userProfilePic.src = res.profile.picture;
      }
    });
  }

  // Inbox Logic
  syncBtn.addEventListener('click', () => syncContacts(true));

  function syncContacts(showSpinner) {
    if (showSpinner) syncBtn.classList.add('spinning');
    chrome.runtime.sendMessage({ type: 'SYNC_FROM_DRIVE' }, (response) => {
      if (showSpinner) syncBtn.classList.remove('spinning');
      if (response && response.success) {
        currentContacts = response.contacts || [];
        renderContacts();
      }
    });
  }

  function loadLocalContacts() {
    chrome.storage.local.get(['allContacts'], (result) => {
      if (result.allContacts) {
        currentContacts = result.allContacts;
        renderContacts();
      }
    });
  }

  function renderContacts() {
    contactsList.innerHTML = '';
    if (currentContacts.length === 0) {
      contactsList.innerHTML = '<div class="empty-state">No contacts in inbox.<br>Switch to Capture to add one.</div>';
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
          <span class="contact-sub">${contact.websiteLabel || 'Custom'} • ${new Date(contact.dateCaptured || Date.now()).toLocaleDateString()}</span>
        </div>
        <div class="contact-actions">
          <button class="btn-card-action delete-btn" data-id="${contact.id}" title="Delete">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
          </button>
        </div>
      `;
      contactsList.appendChild(card);

      // Handle avatar image safely
      if (contact.profilePhotoUrl) {
        const img = new Image();
        img.src = contact.profilePhotoUrl;
        img.onload = () => {
          const container = document.getElementById(`avatar-${contact.id}`);
          if (container) {
            container.innerHTML = '';
            container.appendChild(img);
          }
        };
      }
    });

    // Delete handlers
    contactsList.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        const card = e.currentTarget.closest('.contact-card');
        e.currentTarget.disabled = true;
        chrome.runtime.sendMessage({ type: 'DELETE_CONTACT', id }, (response) => {
          if (response && response.success) {
            currentContacts = currentContacts.filter(c => c.id !== id);
            renderContacts();
          } else {
            e.currentTarget.disabled = false;
          }
        });
      });
    });
  }

  // Capture Logic
  function scanActiveTab() {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0] && tabs[0].id) {
        // Just in case it's a social site
        document.getElementById('captureTitle').textContent = 'Scanning...';
        chrome.tabs.sendMessage(tabs[0].id, { type: 'GET_SCANNED_DATA' }, (response) => {
          document.getElementById('captureTitle').textContent = 'Capture Contact';
          if (chrome.runtime.lastError || !response || !response.success) {
            // Failed or unsupported, keep form but maybe pre-fill URL
            if (!document.getElementById('capUrl').value) {
                document.getElementById('capUrl').value = tabs[0].url || '';
            }
            return;
          }
          // Success
          const data = response.data;
          if (data.name) {
              document.getElementById('capName').value = data.name;
              document.getElementById('capPhotoFallback').textContent = data.name.charAt(0).toUpperCase();
          }
          if (data.photoUrl) {
            document.getElementById('capPhotoUrl').value = data.photoUrl;
            document.getElementById('capPhotoPreview').src = data.photoUrl;
            document.getElementById('capPhotoPreview').style.display = 'block';
            document.getElementById('capPhotoFallback').style.display = 'none';
          } else {
            document.getElementById('capPhotoPreview').style.display = 'none';
            document.getElementById('capPhotoFallback').style.display = 'flex';
          }
          if (data.website) document.getElementById('capUrl').value = data.website;
          if (data.websiteLabel) document.getElementById('capLabel').value = data.websiteLabel;
        });
      }
    });
  }

  // Handle capture photo error
  capPhotoPreview.addEventListener('error', () => {
    capPhotoPreview.style.display = 'none';
    capPhotoFallback.style.display = 'flex';
  });

  // Capture Photo Fallback Logic
  document.getElementById('capName').addEventListener('input', (e) => {
    if (document.getElementById('capPhotoPreview').style.display === 'none') {
        const fallback = document.getElementById('capPhotoFallback');
        fallback.textContent = e.target.value ? e.target.value.charAt(0).toUpperCase() : '';
    }
  });

  saveCaptureBtn.addEventListener('click', () => {
    saveCaptureBtn.disabled = true;
    saveCaptureBtn.textContent = 'Saving...';

    const newContact = {
      name: document.getElementById('capName').value.trim(),
      profilePhotoUrl: document.getElementById('capPhotoUrl').value.trim(),
      website: document.getElementById('capUrl').value.trim(),
      websiteLabel: document.getElementById('capLabel').value,
      howWeMet: document.getElementById('capMet').value.trim(),
      notes: document.getElementById('capNotes').value.trim()
    };

    chrome.runtime.sendMessage({ type: 'SAVE_CONTACT', payload: newContact }, (response) => {
      saveCaptureBtn.disabled = false;
      if (response && response.success) {
        saveCaptureBtn.textContent = 'Saved!';
        saveCaptureBtn.style.backgroundColor = '#10b981';
        setTimeout(() => {
          saveCaptureBtn.textContent = 'Save to Inbox';
          saveCaptureBtn.style.backgroundColor = '';
          // Reset form slightly
          document.getElementById('capMet').value = '';
          document.getElementById('capNotes').value = '';
          // Switch to inbox
          switchTab('tab-inbox');
          syncContacts(false);
        }, 1500);
      } else {
        saveCaptureBtn.textContent = 'Error - Retry';
        saveCaptureBtn.style.backgroundColor = '#ef4444';
        setTimeout(() => {
          saveCaptureBtn.textContent = 'Save to Inbox';
          saveCaptureBtn.style.backgroundColor = '';
        }, 2000);
      }
    });
  });

  // Settings Logic
  jsonBtn.addEventListener('click', () => {
    const panel = document.getElementById('jsonPanel');
    if (panel.style.display === 'none') {
      panel.style.display = 'block';
      loadRawJson();
    } else {
      panel.style.display = 'none';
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

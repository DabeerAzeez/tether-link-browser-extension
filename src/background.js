const FILE_NAME = "tether_inbox.json";

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'SAVE_CONTACT') {
    handleSaveContact(message.payload)
      .then(result => sendResponse(result))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (message.type === 'CHECK_AUTH') {
    chrome.identity.getAuthToken({ interactive: false }, (token) => {
      sendResponse({ signedIn: !chrome.runtime.lastError && !!token });
    });
    return true;
  }

  if (message.type === 'SIGN_IN') {
    console.log('Received SIGN_IN request');
    chrome.identity.getAuthToken({ interactive: true }, (token) => {
      if (chrome.runtime.lastError || !token) {
        const error = chrome.runtime.lastError?.message || 'No token';
        console.error('SIGN_IN error:', error);
        sendResponse({ success: false, error: error });
      } else {
        console.log('SIGN_IN success, token obtained');
        sendResponse({ success: true });
      }
    });
    return true;
  }

  if (message.type === 'SIGN_OUT') {
    chrome.identity.getAuthToken({ interactive: false }, (token) => {
      if (token) {
        chrome.identity.removeCachedAuthToken({ token }, () => {
          fetch(`https://accounts.google.com/o/oauth2/revoke?token=${token}`).catch(() => {});
          chrome.storage.local.remove(['allContacts']);
          sendResponse({ success: true });
        });
      } else {
        sendResponse({ success: true });
      }
    });
    return true;
  }

  if (message.type === 'GET_RAW_JSON') {
    chrome.identity.getAuthToken({ interactive: false }, async (token) => {
      if (chrome.runtime.lastError || !token) {
        return sendResponse({ success: false, error: 'Not signed in' });
      }
      try {
        const fileData = await findInboxFile(token);
        if (!fileData) return sendResponse({ success: true, data: '{\n  "contacts": []\n}' });
        const content = await downloadFileContent(token, fileData.id);
        sendResponse({ success: true, data: content });
      } catch (e) {
        sendResponse({ success: false, error: e.message });
      }
    });
    return true;
  }

  if (message.type === 'GET_USER_PROFILE') {
    chrome.identity.getAuthToken({ interactive: false }, async (token) => {
      if (chrome.runtime.lastError || !token) {
        return sendResponse({ success: false, error: 'Not signed in' });
      }
      try {
        const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
          headers: { 'Authorization': 'Bearer ' + token }
        });
        const data = await response.json();
        sendResponse({ success: true, profile: data });
      } catch (e) {
        sendResponse({ success: false, error: e.message });
      }
    });
    return true;
  }

  if (message.type === 'SYNC_FROM_DRIVE') {
    chrome.identity.getAuthToken({ interactive: false }, async (token) => {
      if (chrome.runtime.lastError || !token) {
        return sendResponse({ success: false, error: 'Not signed in' });
      }
      try {
        const fileData = await findInboxFile(token);
        if (!fileData) {
          chrome.storage.local.set({ allContacts: [] });
          return sendResponse({ success: true, contacts: [] });
        }
        const content = await downloadFileContent(token, fileData.id);
        const inbox = JSON.parse(content);
        const contacts = Array.isArray(inbox.contacts) ? inbox.contacts : [];
        chrome.storage.local.set({ allContacts: contacts });
        sendResponse({ success: true, contacts });
      } catch (e) {
        sendResponse({ success: false, error: e.message });
      }
    });
    return true;
  }

  if (message.type === 'DELETE_CONTACT') {
    chrome.identity.getAuthToken({ interactive: false }, async (token) => {
      if (chrome.runtime.lastError || !token) {
        return sendResponse({ success: false, error: 'Not signed in' });
      }
      try {
        const fileData = await findInboxFile(token);
        if (!fileData) return sendResponse({ success: false, error: 'No inbox file found' });
        const content = await downloadFileContent(token, fileData.id);
        const inbox = JSON.parse(content);
        inbox.contacts = inbox.contacts.filter(c => c.id !== message.id);
        await updateFile(token, fileData.id, JSON.stringify(inbox, null, 2));
        chrome.storage.local.set({ allContacts: inbox.contacts });
        sendResponse({ success: true });
      } catch (e) {
        sendResponse({ success: false, error: e.message });
      }
    });
    return true;
  }

  if (message.type === 'UPDATE_CONTACT') {
    chrome.identity.getAuthToken({ interactive: false }, async (token) => {
      if (chrome.runtime.lastError || !token) {
        return sendResponse({ success: false, error: 'Not signed in' });
      }
      try {
        const fileData = await findInboxFile(token);
        if (!fileData) return sendResponse({ success: false, error: 'No inbox file found' });
        const content = await downloadFileContent(token, fileData.id);
        const inbox = JSON.parse(content);
        const idx = inbox.contacts.findIndex(c => c.id === message.contact.id);
        if (idx === -1) return sendResponse({ success: false, error: 'Contact not found' });
        inbox.contacts[idx] = message.contact;
        await updateFile(token, fileData.id, JSON.stringify(inbox, null, 2));
        chrome.storage.local.set({ allContacts: inbox.contacts });
        sendResponse({ success: true });
      } catch (e) {
        sendResponse({ success: false, error: e.message });
      }
    });
    return true;
  }
});

async function handleSaveContact(newContact) {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive: true }, async function(token) {
      if (chrome.runtime.lastError || !token) {
        return reject(new Error("Auth failed: " + (chrome.runtime.lastError?.message || "No token")));
      }

      try {
        const fileData = await findInboxFile(token);
        let inboxContent = { contacts: [] };
        let fileId = null;

        if (fileData) {
          fileId = fileData.id;
          const rawContent = await downloadFileContent(token, fileId);
          try {
            inboxContent = JSON.parse(rawContent);
            if (!inboxContent || !Array.isArray(inboxContent.contacts)) {
              inboxContent = { contacts: [] };
            }
          } catch (e) {
            inboxContent = { contacts: [] };
          }
        }

        newContact.id = crypto.randomUUID ? crypto.randomUUID() : 'id_' + Date.now() + Math.floor(Math.random() * 1000);
        if (!newContact.dateCaptured) newContact.dateCaptured = new Date().toISOString();

        const isDuplicate = inboxContent.contacts.some(c =>
          c.website && newContact.website && c.website === newContact.website
        );

        if (isDuplicate) {
          return resolve({ success: true, status: 'already_added' });
        }

        inboxContent.contacts.unshift(newContact);
        const jsonString = JSON.stringify(inboxContent, null, 2);

        if (fileId) {
          await updateFile(token, fileId, jsonString);
        } else {
          await createFile(token, jsonString);
        }

        chrome.storage.local.set({ allContacts: inboxContent.contacts });
        resolve({ success: true, status: 'added' });
      } catch (err) {
        reject(err);
      }
    });
  });
}

async function findInboxFile(token) {
  const q = `name="${FILE_NAME}"`;
  const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${encodeURIComponent(q)}`;
  const response = await fetch(url, {
    headers: { 'Authorization': 'Bearer ' + token }
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error?.message || `HTTP error! status: ${response.status}`);
  }
  const data = await response.json();
  return data.files && data.files.length > 0 ? data.files[0] : null;
}

async function downloadFileContent(token, fileId) {
  if (!fileId) throw new Error("Missing fileId for download");
  const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { 'Authorization': 'Bearer ' + token }
  });
  if (!response.ok) throw new Error(`Failed to download file: ${response.statusText}`);
  return await response.text();
}

async function createFile(token, content) {
  const metadata = { name: FILE_NAME, parents: ['appDataFolder'] };
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', new Blob([content], { type: 'application/json' }));
  const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + token },
    body: form
  });
  const data = await response.json();
  if (data.error) throw new Error(data.error.message);
  return data;
}

async function updateFile(token, fileId, content) {
  const response = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
    method: 'PATCH',
    headers: {
      'Authorization': 'Bearer ' + token,
      'Content-Type': 'application/json'
    },
    body: content
  });
  const data = await response.json();
  if (data.error) throw new Error(data.error.message);
  return data;
}

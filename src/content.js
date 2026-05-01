function injectButton() {
  if (document.getElementById('tether-save-btn')) return;

  const actionsContainer =
    document.querySelector('._4791b9db._220941f4.e20d0546.aeefcd97.d116f65a') ||
    document.querySelector('.pvs-profile-actions') ||
    document.querySelector('.pv-top-card-v2-ctas') ||
    document.querySelector('[data-view-name="profile-action-bar"]');

  if (!actionsContainer) return;

  const btn = document.createElement('button');
  btn.id = 'tether-save-btn';
  btn.className = 'tether-btn-primary';
  btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg> Save to Tether`;
  btn.addEventListener('click', handleSaveClick);

  // Insert after the first button (Message button) so it appears to its right
  const firstBtn = actionsContainer.querySelector('button, a');
  if (firstBtn && firstBtn.nextSibling) {
    actionsContainer.insertBefore(btn, firstBtn.nextSibling);
  } else {
    actionsContainer.appendChild(btn);
  }
}

async function handleSaveClick(e) {
  const btn = e.currentTarget;
  btn.disabled = true;
  btn.innerHTML = 'Saving...';

  try {
    const contactData = scrapeProfile();
    chrome.runtime.sendMessage({ type: 'SAVE_CONTACT', payload: contactData }, (response) => {
      if (chrome.runtime.lastError) {
        btn.innerHTML = 'Error saving';
        btn.classList.add('tether-btn-error');
        setTimeout(() => { btn.disabled = false; btn.innerHTML = 'Save to Tether'; btn.classList.remove('tether-btn-error'); }, 3000);
        return;
      }
      if (response && response.success) {
        btn.innerHTML = 'Added to Tether ✅';
        btn.classList.add('tether-btn-success');
      } else if (response && response.status === 'already_added') {
        btn.innerHTML = 'Already Added';
        btn.classList.add('tether-btn-warning');
      } else {
        btn.innerHTML = 'Error: ' + (response ? response.error : 'Unknown');
        btn.classList.add('tether-btn-error');
        setTimeout(() => { btn.disabled = false; btn.innerHTML = 'Save to Tether'; btn.classList.remove('tether-btn-error'); }, 3000);
      }
    });
  } catch (error) {
    console.error("Tether Scrape Error:", error);
    btn.innerHTML = 'Error Scraping';
    btn.classList.add('tether-btn-error');
    setTimeout(() => { btn.disabled = false; btn.innerHTML = 'Save to Tether'; btn.classList.remove('tether-btn-error'); }, 3000);
  }
}

function scrapeProfile() {
  let name = "";
  const nameEl = document.querySelector('h2.d5431a5b._46a50973, h1.text-heading-xlarge');
  if (nameEl) name = nameEl.innerText.trim();
  if (!name) {
    const nameFallbacks = document.querySelectorAll('h1');
    if (nameFallbacks.length > 0) name = nameFallbacks[0].innerText.trim();
  }

  let headline = "";
  const headlineEl = document.querySelector('p.d5431a5b._3308f1bd, div.text-body-medium');
  if (headlineEl) headline = headlineEl.innerText.trim();

  let photoUrl = "";
  const avatarEl = document.querySelector('img.pv-top-card-profile-picture__image, img.evi-image');
  if (avatarEl) photoUrl = avatarEl.src;

  let url = window.location.href.split('?')[0].replace(/\/$/, "");

  let title = headline;
  let company = "";

  const expSection = Array.from(document.querySelectorAll('section')).find(sec =>
    sec.querySelector('div[id="experience"]') !== null
  );

  if (expSection) {
    const topExpItem = expSection.querySelector('ul > li');
    if (topExpItem) {
      const dateText = topExpItem.innerText;
      if (dateText.includes("Present") || dateText.includes("Current")) {
        const visuallyHiddenSpans = topExpItem.querySelectorAll('span[aria-hidden="true"]');
        if (visuallyHiddenSpans.length >= 2) {
          title = visuallyHiddenSpans[0].innerText.trim();
          company = visuallyHiddenSpans[1].innerText.trim().split('·')[0].trim();
        }
      }
    }
  }

  return {
    name,
    photoUrl,
    linkedin: url,
    custom: { title, company, howWeMet: "Sourced from LinkedIn" }
  };
}

const observer = new MutationObserver(() => {
  if (!chrome.runtime?.id) { observer.disconnect(); return; }
  if (window.location.href.includes('/in/')) injectButton();
});

observer.observe(document.body, { childList: true, subtree: true });

if (window.location.href.includes('/in/')) {
  setTimeout(injectButton, 1000);
}

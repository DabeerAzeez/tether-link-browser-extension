console.log('[Tether Content] Content script loaded on:', window.location.href);

function scrapeProfile() {
  const hostname = window.location.hostname;
  const data = {
    name: '',
    photoUrl: '',
    headline: '',
    website: window.location.href.split('?')[0],
    websiteLabel: ''
  };

  if (hostname.includes('linkedin.com')) {
    data.websiteLabel = 'LinkedIn';

    // Helper: reject values that are clearly NOT a person's name
    function isValidName(text) {
      if (!text || text.length < 2) return false;
      const lower = text.toLowerCase();
      // Reject obvious ad/UI labels
      const badPhrases = ['ad options', 'sponsored', 'promoted', 'advertisement',
                          'sign in', 'join now', 'try premium', 'linkedin', 'cookie',
                          'privacy', 'terms', 'help center', 'manage preferences',
                          "don't want to see this", "don’t want to see this",
                          'hide this', 'report this', 'undo',
                          'discover more', 'people also viewed', 
                          'people you may know', 'similar pages'];
      for (const phrase of badPhrases) {
        if (lower.includes(phrase)) return false;
      }
      // Reject very short single words that look like UI labels (< 3 chars or all caps short)
      if (text.length < 3) return false;
      // Reject if it looks like a count or label
      if (/^\d+/.test(text)) return false;
      return true;
    }

    // Name selectors — ordered from most specific (logged-in profile) to most generic
    const nameSelectors = [
      // Logged-in / private profile view
      '.pv-text-details__left-panel h1',
      'h1.text-heading-xlarge',
      'span.text-heading-xlarge',
      // Public profile view
      'h1.top-card-layout__title',
      '.pv-top-card-section__name',
      '.artdeco-entity-lockup__title',
      // Broad fallbacks — validated carefully
      'main h1',
      'h1',
      '.profile-topcard-person-entity__name',
      'header h2',
      'main h2',
      'h2'
    ];

    for (let selector of nameSelectors) {
      // For broad selectors, check ALL matching elements — not just the first
      const elements = document.querySelectorAll(selector);
      let found = false;
      for (let el of elements) {
        const text = el.innerText.trim();
        if (isValidName(text)) {
          data.name = text;
          found = true;
          break;
        }
      }
      if (found) break;
    }

    console.log('[Tether Content] Name found:', data.name);

    const pronounRegex = /\((she|he|they|ze|xe)\/(her|him|them|their|zir|hir)\)|^(she|he|they|ze|xe)\/(her|him|them|their|zir|hir)$/i;

    // Helper: reject values that are clearly NOT a headline
    function isValidHeadline(text) {
      if (!text || text.length < 4) return false;
      const lower = text.toLowerCase();
      if (lower.includes('follower') || lower.includes('connection')) return false;
      if (text.includes('·')) return false;
      if (pronounRegex.test(text)) return false;
      if (data.name && (lower === data.name.toLowerCase())) return false;
      // Reject values that are purely a location (city, state format)
      if (/^[A-Z][a-z]+,\s[A-Z]/.test(text) && text.split(' ').length <= 5) return false;
      return true;
    }

    // Headline selectors — ordered from most specific to most generic
    const headlineSelectors = [
      // Logged-in profile
      '.pv-text-details__left-panel .text-body-medium.break-words',
      '.pv-text-details__left-panel .text-body-medium',
      // Public profile
      'h2.top-card-layout__headline',
      '.top-card-layout__headline',
      '.text-body-medium.break-words',
      '.text-body-medium',
      // Broader fallbacks
      '.pv-text-details__left-panel div:nth-child(2)',
      'div.ph5.pb5 .flex-1 > div:nth-child(2) p',
      'div.ph5.pb5 .flex-1 > div:nth-child(2)'
    ];

    for (let selector of headlineSelectors) {
      const elements = document.querySelectorAll(selector);
      let found = false;
      for (let el of elements) {
        const text = el.innerText.trim();
        if (isValidHeadline(text)) {
          data.headline = text;
          found = true;
          break;
        }
      }
      if (found) break;
    }

    console.log('[Tether Content] Headline found:', data.headline);

    // Positional fallback for headline if still empty
    if (data.name && !data.headline) {
      console.log('[Tether Content] Attempting positional fallback for headline');
      const section = document.querySelector('section.pv-top-card') ||
                      document.querySelector('main section') ||
                      document.querySelector('div.ph5') ||
                      document.querySelector('main');

      if (section) {
        const potentials = section.querySelectorAll('p, div, span');
        for (let p of potentials) {
          const text = p.innerText.trim();
          if (isValidHeadline(text) && text.length > 8 &&
              !text.includes('Contact info')) {
            console.log('[Tether Content] Positional fallback found:', text);
            data.headline = text;
            break;
          }
        }
      }
    }

    // Photo selectors
    const imgEl = document.querySelector('img.top-card-layout__entity-image') ||
                  document.querySelector('img.pv-top-card-profile-picture__image') ||
                  document.querySelector('.pv-top-card-profile-picture__image') ||
                  document.querySelector('div[aria-label="Profile photo"] img') ||
                  (data.name ? document.querySelector(`img[alt*="${data.name.split(' ')[0]}"]`) : null) ||
                  document.querySelector('img.evi-image') ||
                  document.querySelector('main figure img') ||
                  document.querySelector('main img[src*="profile-framedphoto"]') ||
                  document.querySelector('main img[src*="profile-displayphoto"]') ||
                  document.querySelector('.pv-top-card--photo img') ||
                  document.querySelector('.presence-entity__image');

    if (imgEl && imgEl.src && (imgEl.src.startsWith('http') || imgEl.src.startsWith('data:'))) {
      data.photoUrl = imgEl.src;
    }
  }
  else if (hostname.includes('instagram.com')) {
    data.websiteLabel = 'Instagram';
    const displaySpan = document.querySelector('span.x1lliihq.x1plvlek.xryxfnj.xvs91rp.xo1l8bm.x5n08af');
    const h2El = document.querySelector('h2.x1lliihq.x1plvlek.xryxfnj');
    
    if (displaySpan) data.name = displaySpan.innerText.trim();
    else if (h2El) data.name = h2El.innerText.trim();

    // Bio
    const bioEl = document.querySelector('section main header section div:nth-child(3) span');
    if (bioEl) data.headline = bioEl.innerText.trim();

    const imgEl = document.querySelector('img.xpdipgo.x972fbf.x10w94by') || document.querySelector('header img');
    if (imgEl && imgEl.src && imgEl.src.startsWith('http')) {
        data.photoUrl = imgEl.src;
    }
  }
  else if (hostname.includes('facebook.com')) {
    data.websiteLabel = 'Facebook';
    const nameEl = document.querySelector('h1.html-h1');
    if (nameEl) data.name = nameEl.innerText.trim();

    if (data.name) {
      const safeName = data.name.replace(/"/g, '\\"');
      const svgEl = document.querySelector(`svg[aria-label="${safeName}"] image`);
      if (svgEl) data.photoUrl = svgEl.getAttribute('xlink:href');
    }
    if (!data.photoUrl) {
      const genericSvgImg = document.querySelector('div.x1rg5ohu svg image');
      if (genericSvgImg) data.photoUrl = genericSvgImg.getAttribute('xlink:href');
    }
  }
  else if (hostname.includes('x.com') || hostname.includes('twitter.com')) {
    data.websiteLabel = 'X';
    const nameContainer = document.querySelector('div[data-testid="UserName"]');
    if (nameContainer) {
      const nameSpans = nameContainer.querySelectorAll('span > span');
      if (nameSpans.length > 0) data.name = nameSpans[0].innerText.trim();
      
      const bioEl = document.querySelector('div[data-testid="UserDescription"]');
      if (bioEl) data.headline = bioEl.innerText.trim();
    }
    const avatarContainer = document.querySelector('div[data-testid^="UserAvatar-Container"]');
    if (avatarContainer) {
      const imgEl = avatarContainer.querySelector('img[alt="Opens profile photo"]') || avatarContainer.querySelector('img[alt="Image"]');
      if (imgEl && imgEl.src && imgEl.src.startsWith('http')) {
          data.photoUrl = imgEl.src;
      }
    }
  }

  console.log('[Tether Content] Scraped Data:', data);
  return data;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[Tether Content] Received message:', message.type);
  if (message.type === 'GET_SCANNED_DATA') {
    const data = scrapeProfile();
    sendResponse({ success: true, data });
  }
  return true;
});

function scrapeProfile() {
  const hostname = window.location.hostname;
  const data = {
    name: '',
    photoUrl: '',
    website: window.location.href.split('?')[0],
    websiteLabel: ''
  };

  if (hostname.includes('linkedin.com')) {
    data.websiteLabel = 'LinkedIn';
    const nameEl = document.querySelector('h2.d5431a5b') || document.querySelector('h1');
    if (nameEl) data.name = nameEl.innerText.trim();

    const imgEl = document.querySelector('div[aria-label="Profile photo"] img._91c5da25') || 
                  document.querySelector('img.pv-top-card-profile-picture__image') || 
                  document.querySelector('img.evi-image');
    if (imgEl) data.photoUrl = imgEl.src;
  }
  else if (hostname.includes('instagram.com')) {
    data.websiteLabel = 'Instagram';
    const displaySpan = document.querySelector('span.x1lliihq.x1plvlek.xryxfnj.xvs91rp.xo1l8bm.x5n08af');
    const h2El = document.querySelector('h2.x1lliihq.x1plvlek.xryxfnj');
    
    if (displaySpan) data.name = displaySpan.innerText.trim();
    else if (h2El) data.name = h2El.innerText.trim();

    const imgEl = document.querySelector('img.xpdipgo.x972fbf.x10w94by') || document.querySelector('header img');
    if (imgEl) data.photoUrl = imgEl.src;
  }
  else if (hostname.includes('facebook.com')) {
    data.websiteLabel = 'Facebook';
    const nameEl = document.querySelector('h1.html-h1');
    if (nameEl) data.name = nameEl.innerText.trim();

    if (data.name) {
      // Escape quotes in name just in case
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
    }
    const avatarContainer = document.querySelector('div[data-testid^="UserAvatar-Container"]');
    if (avatarContainer) {
      const imgEl = avatarContainer.querySelector('img[alt="Opens profile photo"]') || avatarContainer.querySelector('img[alt="Image"]');
      if (imgEl) data.photoUrl = imgEl.src;
    }
  }

  return data;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_SCANNED_DATA') {
    // Sometimes DOM takes a bit to load, so we just scrape right when requested
    const data = scrapeProfile();
    sendResponse({ success: true, data });
  }
  return true;
});

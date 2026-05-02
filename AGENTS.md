# Tether Link - Agent Documentation

This repository contains the "Tether Link" Chrome Extension, a tool designed to capture contact information from social media platforms (LinkedIn, X, Instagram, Facebook) and sync it to a central `tether_inbox.json` file stored in the user's Google Drive `appDataFolder`.

## Architecture

- **Manifest V3**: The extension follows the latest Chrome Extension standards.
- **Background Service Worker (`src/background.js`)**:
  - Handles OAuth2 authentication with Google.
  - Manages file operations on Google Drive (searching, creating, updating, downloading).
  - Handles message passing for saving and syncing contacts.
- **Content Script (`src/content.js`)**:
  - Injected into supported social media pages.
  - Scrapes profile information (Name, Photo, Headline, URL) when requested by the popup.
- **Popup UI (`src/popup.html`, `src/popup.js`, `src/popup.css`)**:
  - **Inbox Tab**: Displays pending contacts from the local cache (synced with Drive).
  - **Capture Tab**: Displays the scraped data from the current active tab and allows manual editing before saving.
  - **Settings Tab**: Allows the user to sign out and view raw JSON data for debugging.
- **Styling**: Uses a custom CSS theme (`src/theme.css`) and layout (`src/popup.css`) with "Inter" font and a modern, premium aesthetic.

## Data Schema

The `tether_inbox.json` file contains a single object with a `contacts` array:

```json
{
  "contacts": [
    {
      "id": "uuid",
      "name": "Full Name",
      "profilePhotoUrl": "https://...",
      "headline": "Professional Title / Bio",
      "website": "Profile URL",
      "websiteLabel": "LinkedIn | X | Instagram | Facebook",
      "howWeMet": "Notes on connection",
      "notes": "Additional details",
      "dateCaptured": "ISO Timestamp"
    }
  ]
}
```

## Testing Procedures

### General Testing
1. **Auth Flow**: Open the popup, click "Sign in with Google", verify the user profile picture appears in the header.
2. **Sync Flow**: Go to the Settings tab, view "Raw JSON". Click the sync button in the Inbox tab to refresh from Drive.

### Scraper Testing - LinkedIn (Public Profile)
A reliable test for the LinkedIn scraper is checking a high-profile public page like **Bill Gates**:
1. Navigate to [https://www.linkedin.com/in/williamhgates](https://www.linkedin.com/in/williamhgates).
2. Open the extension popup.
3. Switch to the **Capture** tab.
4. Verify:
   - **Name**: Should show "Bill Gates".
   - **Headline**: Should show "Chair, Gates Foundation and Founder, Breakthrough Energy".
   - **Photo**: Should show his profile picture.
   - **Platform**: Should be "LinkedIn".

> [!NOTE]
> LinkedIn has different DOM structures for "Public" (logged out) and "Private" (logged in) profile views. The scraper handles both by using multiple fallback selectors.

### Scraper Testing - X (Twitter)
1. Navigate to a profile on X (e.g., `https://x.com/billgates`).
2. Verify the name and bio are captured correctly in the Capture tab.

## Known Issues / Gotchas
- **LinkedIn DOM Changes**: LinkedIn frequently changes class names. Scrapers use multiple fallback selectors to maintain stability.
- **`chrome-extension://invalid/` Error**: This error often appears in the console if a `fetch` or `img.src` is set to an empty or malformed string. Always validate URLs before use.
- **CORS/CSP**: The extension uses `host_permissions` to bypass CORS for Google APIs. Content scripts are limited by the host page's CSP for some operations, but `chrome.runtime.sendMessage` to the background script bypasses this.

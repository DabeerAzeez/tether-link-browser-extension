# Tether Link - Universal Contact Capture

Tether Link is a standalone Chrome Extension designed to act as a universal contact capture tool for the Tether app. It allows users to capture profile information from social media platforms and save it directly to a hidden folder in their Google Drive, from where the Tether app can access it.

## Supported Platforms
- **LinkedIn**: Extract full name, profile URL, and profile image.
- **X (Twitter)**: Extract display name, profile URL, and profile image.
- **Instagram**: Extract name, profile URL, and profile image.
- **Facebook**: Extract name, profile URL, and profile image.

## Key Features
- **Intelligent Background Scanning**: Quietly scans the DOM of supported websites to extract contact details without injecting any UI elements into the host page.
- **Popup Capture Form**: A clean, pre-filled form in the extension popup for reviewing and editing captured data before saving.
- **Secure Google Drive Integration**: Uses `chrome.identity` to authenticate and save data into the hidden `appDataFolder`, keeping the main drive clean.
- **Manual Fallback**: Support for manual entry when on unsupported websites or if scanning fails.

## Data Schema
Contacts are saved as JSON objects in an array with the following structure:

```json
{
  "id": "uuid-v4-string",
  "name": "String (e.g., 'Melissa Tran')",
  "profilePhotoUrl": "String (e.g., 'https://...')",
  "website": "String (e.g., '[https://linkedin.com/in/meltran](https://linkedin.com/in/meltran)')",
  "websiteLabel": "String (e.g., 'LinkedIn', 'X', 'Instagram')",
  "howWeMet": "String",
  "notes": "String",
  "dateCaptured": "ISO-8601 Timestamp"
}
```
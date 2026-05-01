# Tether CRM - LinkedIn Connector

A Chrome extension designed to scrape LinkedIn profile data and save it securely directly into the user's Google Drive `appDataFolder` as `tether_inbox.json`.

## Features
- **One-Click Scraping**: Injects a native-looking "Save to Tether" button on LinkedIn profiles.
- **Drive Integration**: Uses OAuth2 to save data into the hidden `appDataFolder`, keeping the user's main Google Drive clean.
- **Deduplication**: Prevents saving the same profile URL multiple times.
- **Tether Theming**: Uses the identical "Warm Earthy" and "Sage" CSS variables as the main Tether CRM app, supporting both Light and Dark modes.
- **Options Page**: Allows developers and users to view the raw JSON data saved in Google Drive directly from the extension settings.

## Installation for Development
1. Open Chrome and navigate to `chrome://extensions`.
2. Enable **Developer mode** in the top right corner.
3. Click **Load unpacked** and select the `TetherCRM-browser-extension` folder.

## Extension ID Locking
The Extension ID is hardcoded to `fomadmlljiokbbjlhecoohanoboohalp`. This is necessary to ensure OAuth flows using Google Cloud work flawlessly. 

This ID is locked by the `key` field inside `manifest.json`. The key was generated from the `.pem` file associated with this project.

### How to generate a key (if you need a new ID in the future):
1. Pack the extension for the very first time via `chrome://extensions` -> "Pack extension".
2. Chrome will generate a `.crx` file and a `.pem` private key file.
3. To extract the public key string for `manifest.json`, run the following command against your `.pem` file:
   ```bash
   openssl rsa -in "your-extension.pem" -pubout -outform DER | openssl base64 -A
   ```
4. Copy the output and place it in the `"key": "..."` field of your `manifest.json`. 
5. Delete the `.pem` file to keep it secure, as you no longer need it once the key is in the manifest.

# **Product Requirements Document: "Tether Link" Chrome Extension**

## **1\. Overview**

**Tether Link** is a standalone Chrome Extension designed to act as a universal contact capture tool for the Tether CRM. It allows users to capture profile information from social media platforms (LinkedIn, X, Instagram, Facebook) and save it directly to a hidden Google Drive folder as a JSON file.

**Crucial Architecture Note:** This extension operates completely independently of the Tether Web App. It does not communicate with the web app. Its sole job is to capture data, authenticate with Google, and write to a specific JSON file in the user's Google Drive appDataFolder. The Tether web app will handle reading and triaging this data later.

## **2\. Authentication & Storage**

* **Authentication:** Use Chrome's native chrome.identity.getAuthToken({interactive: true}) to authenticate the user with their Google Account.  
* **Storage Location:** Google Drive API. Specifically, the hidden appDataFolder space.  
* **File:** The extension should read/write to a file named tether\_inbox.json.  
* **Initialization:** If tether\_inbox.json does not exist in the appDataFolder, the extension must create it with an empty array: \[\].

## **3\. Data Schema**

Whenever a contact is saved, the extension should append an object to the tether\_inbox.json array using this exact schema:

{  
  "id": "uuid-v4-string",  
  "name": "String (e.g., 'Melissa Tran')",  
  "profilePhotoUrl": "String (e.g., 'https://...')",  
  "website": "String (e.g., '\[https://linkedin.com/in/meltran\](https://linkedin.com/in/meltran)')",  
  "websiteLabel": "String (e.g., 'LinkedIn', 'X', 'Instagram')",  
  "howWeMet": "String",  
  "notes": "String",  
  "dateCaptured": "ISO-8601 Timestamp"  
}

## **4\. User Experience & Core Workflows**

### **4.1 Background Scanning**

* The extension should use content\_scripts to quietly scan the DOM of supported websites in the background when the page loads.  
* The scan should extract the Name, Profile Photo URL, and Profile Website URL.  
* This scan must be lightweight to avoid hogging browser resources.

### **4.2 The Popup UI (Extension Click)**

When the user clicks the extension icon in the toolbar, a Popup UI opens.

* **Auth Check:** If not signed in, show a "Sign in with Google" button.  
* **Scanning State:** If the background scan is still running, show a subtle loading indicator (e.g., "Scanning page...").  
* **Success State (Pre-filled Form):** If the scan succeeds, present a form pre-populated with the extracted data.  
* **Fail / Unsupported State (Manual Entry):** If the scan fails, or the user is on an unsupported website, present the same form but completely blank. Include a "Retry Scan" button in case the page hadn't fully loaded initially.

### **4.3 The Capture Form (Manual Fallback / Edit Mode)**

Regardless of whether data was scanned or manually entered, the user must always see and interact with this form before saving:

1. **Name** (Text input)  
2. **Profile Photo** (A small image preview if the URL exists, plus a hidden/readonly text field containing the URL).  
3. **Website** (Text input for the URL)  
4. **Website Label** (Text input or dropdown, e.g., "LinkedIn", "X". Auto-populated if scanned).  
5. **How we met** (Text input)  
6. **Notes** (Textarea)  
7. **"Save to Tether Inbox" Button** (Executes the Drive API push).

## **5\. Platform Adapters (V1 Scope)**

The extension must include modular extraction logic (adapters) for the following four platforms. For each, extract the Name, Profile URL, and the src of the Profile Picture.

1. **LinkedIn:** Extract full name, profile URL, and profile image.  
2. **X (Twitter):** Extract display name, profile URL, and profile image.  
3. **Instagram:** Extract name, profile URL, and profile image.  
4. **Facebook:** Extract name, profile URL, and profile image.

*Note on Images: Grab the raw src URL of the images. Do not attempt to download or convert them to base64 within the extension to avoid complexity.*

## **6\. Technical Constraints & Manifest Requirements**

* **Manifest V3:** Must use Manifest V3 standards.  
* **Permissions Needed:** \* identity (for Google Auth)  
  * activeTab or scripting (to execute retry scans or grab URL)  
  * Host permissions for the 4 social sites (for content scripts)  
  * https://www.googleapis.com/\* (for Drive API requests)  
* **No Injected Buttons:** The extension should NOT inject any HTML/CSS (like an "Add to Tether" button) directly into the host web pages (e.g., no buttons on the actual LinkedIn UI). The entire interface lives exclusively inside the Extension Popup.
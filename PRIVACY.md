# Privacy Notice

Intake Bridge is designed around **data minimization and zero persistence**:

- **No Database, No Analytics, No Third-Party Scripts**: Nothing you type, dictate, upload, or view is saved to disk, databases, or cookies.
- **Explicit Session Consent**: Before sending anything to the server, a modal asks whether to use AI + safety rules or **Offline checks only** (which never makes server API calls). The preference lasts only for your current browser tab session (`sessionStorage`).
- **Gemini API Processing**: When AI mode is selected, sanitized message text, medical notes, and resized JPEG photos are sent over HTTPS to Google's Gemini API solely to extract structured facts for the current request.
- **EXIF & GPS Stripping**: Photos uploaded in the browser are resized and re-encoded to JPEG before upload, stripping camera EXIF and GPS tags.
- **Client-Only Location & Voice**: Optional browser voice dictation and approximate location (when enabled) are processed client-side; coordinates are never sent to the server or Gemini.

> **Demo Notice**: Do not enter real personal health information unless you are experiencing a real emergency.

import * as admin from 'firebase-admin';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

function parsePrivateKey(raw: string | undefined): string | undefined {
  if (!raw || !raw.trim()) return undefined;
  // Handle escaped newlines (from JSON or .env): \\n -> real newline
  let key = raw.replace(/\\n/g, '\n');
  // If still no newlines, key may be single-line; PEM needs BEGIN/END lines
  if (!key.includes('-----BEGIN')) return undefined;
  return key;
}

const serviceAccountPath =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ||
  process.env.FIREBASE_SERVICE_ACCOUNT_PATH;

let credential: admin.credential.Credential;

if (serviceAccountPath) {
  const resolved = path.isAbsolute(serviceAccountPath)
    ? serviceAccountPath
    : path.resolve(process.cwd(), serviceAccountPath);
  credential = admin.credential.cert(resolved);
} else {
  const privateKey = parsePrivateKey(process.env.FIREBASE_PRIVATE_KEY);
  if (!privateKey || !process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_CLIENT_EMAIL) {
    throw new Error(
      'Firebase credentials missing. Set either GOOGLE_APPLICATION_CREDENTIALS (path to service account JSON) or FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY in server/.env. For the private key, use the value from the JSON file with \\n for newlines.'
    );
  }
  credential = admin.credential.cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey,
  });
}

admin.initializeApp({
  credential,
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
});

export const firestore = admin.firestore();
export const authAdmin = admin.auth();
export const storageBucket = admin.storage().bucket();
export default admin;

# DentalAI Setup Guide

## Firebase Console Setup

1. **Enable Email/Password Authentication**
   - Go to [Firebase Console](https://console.firebase.google.com) → Your Project → Authentication → Sign-in method
   - Enable **Email/Password** provider

2. **Firestore Indexes** (optional)
   - The app works without indexes; queries are simplified for dev.
   - For production scale, deploy: `firebase deploy --only firestore:indexes`

## Running the App

```bash
npm run install:all   # Install all dependencies
npm run dev           # Start client, server, and AI service
```

- Client: http://localhost:5173 (or 5174 if 5173 is in use)
- Server: http://localhost:4000
- AI Service: http://localhost:8000

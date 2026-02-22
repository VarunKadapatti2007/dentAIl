import { Router, Response } from 'express';
import { firestore } from '../services/firebase';
import { AuthenticatedRequest } from '../types';
import admin from 'firebase-admin';

const router = Router();

// POST /api/doctors/register — create doctor profile (after Firebase Auth signup)
router.post('/register', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const { name, clinic, specialty } = req.body;

    if (!name || !clinic || !specialty) {
      res.status(400).json({ error: 'Missing required fields: name, clinic, specialty' });
      return;
    }

    const docRef = firestore.collection('doctors').doc(doctorId);
    const existing = await docRef.get();
    if (existing.exists) {
      res.status(400).json({ error: 'Doctor profile already exists' });
      return;
    }

    const doctorDoc = {
      uid: doctorId,
      name: String(name).trim(),
      email: req.user!.email || null,
      clinic: String(clinic).trim(),
      specialty: String(specialty).trim(),
      createdAt: admin.firestore.Timestamp.now(),
    };
    await docRef.set(doctorDoc);
    res.status(201).json(doctorDoc);
  } catch (err) {
    console.error('Error creating doctor:', err);
    res.status(500).json({ error: 'Failed to create profile' });
  }
});

// GET /api/doctors/me — get current doctor profile (auto-creates if missing)
router.get('/me', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const docRef = firestore.collection('doctors').doc(doctorId);
    const doc = await docRef.get();

    if (!doc.exists) {
      // Auto-create minimal profile for users who registered before server-side flow
      const doctorDoc = {
        uid: doctorId,
        name: req.user!.email?.split('@')[0] || 'Doctor',
        email: req.user!.email || null,
        clinic: 'My Clinic',
        specialty: 'General Dentistry',
        createdAt: admin.firestore.Timestamp.now(),
      };
      await docRef.set(doctorDoc);
      res.json(doctorDoc);
      return;
    }

    res.json(doc.data());
  } catch (err) {
    console.error('Error getting doctor:', err);
    res.status(500).json({ error: 'Failed to get profile' });
  }
});

// PUT /api/doctors/me — update doctor profile
router.put('/me', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const { name, clinic, specialty } = req.body;

    const docRef = firestore.collection('doctors').doc(doctorId);
    const doc = await docRef.get();

    if (!doc.exists) {
      res.status(404).json({ error: 'Doctor profile not found' });
      return;
    }

    const updates: Record<string, unknown> = {
      updatedAt: admin.firestore.Timestamp.now(),
    };

    if (typeof name === 'string' && name.trim().length >= 2) {
      updates.name = name.trim();
    }
    if (typeof clinic === 'string' && clinic.trim().length >= 2) {
      updates.clinic = clinic.trim();
    }
    if (typeof specialty === 'string' && specialty.trim().length >= 1) {
      updates.specialty = specialty.trim();
    }

    if (Object.keys(updates).length <= 1) {
      res.status(400).json({ error: 'No valid fields to update (name, clinic, specialty)' });
      return;
    }

    await docRef.update(updates);
    const updated = await docRef.get();
    res.json(updated.data());
  } catch (err) {
    console.error('Error updating doctor:', err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

export default router;

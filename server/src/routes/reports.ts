import { Router, Response } from 'express';
import { firestore } from '../services/firebase';
import { AuthenticatedRequest } from '../types';

const router = Router();

// GET /api/reports/summary — aggregated stats for dashboard/reports
router.get('/summary', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;

    const [patientsSnap, casesSnap, xraysSnap, annotationsSnap] = await Promise.all([
      firestore.collection('patients').where('doctorId', '==', doctorId).get(),
      firestore.collection('cases').where('doctorId', '==', doctorId).get(),
      firestore.collection('xrays').where('doctorId', '==', doctorId).get(),
      firestore.collection('annotations').where('doctorId', '==', doctorId).get(),
    ]);

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthStartTs = { _seconds: Math.floor(monthStart.getTime() / 1000), _nanoseconds: 0 };

    const totalPatients = patientsSnap.docs.filter(
      (d) => !(d.data().deleted === true)
    ).length;

    const casesThisMonth = casesSnap.docs.filter((d) => {
      const createdAt = d.data().createdAt;
      if (!createdAt) return false;
      const sec = (createdAt as { _seconds?: number })._seconds ?? 0;
      return sec >= monthStart.getTime() / 1000;
    }).length;

    const xraysAnalyzed = xraysSnap.docs.filter(
      (d) => d.data().status === 'analyzed'
    ).length;

    let findingsFlagged = 0;
    annotationsSnap.docs.forEach((d) => {
      const findings = d.data().findings || [];
      findingsFlagged += findings.length;
    });

    const exportedCases = casesSnap.docs.filter(
      (d) => d.data().status === 'exported'
    ).length;

    res.json({
      totalPatients,
      casesThisMonth,
      findingsFlagged,
      exportedCases,
      totalCases: casesSnap.size,
    });
  } catch (err) {
    console.error('Error getting report summary:', err);
    res.status(500).json({ error: 'Failed to get report summary' });
  }
});

// GET /api/reports/model-status — when the model was last queued for training (doctor-approved case)
router.get('/model-status', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const snap = await firestore
      .collection('training_queue')
      .where('doctorId', '==', doctorId)
      .limit(100)
      .get();

    const sorted = snap.docs.sort((a, b) => {
      const aT = (a.data().createdAt as { _seconds?: number })?._seconds ?? 0;
      const bT = (b.data().createdAt as { _seconds?: number })?._seconds ?? 0;
      return bT - aT;
    });
    const doc = sorted[0];
    const createdAt = doc?.data()?.createdAt;
    let lastTrainedAt: string | null = null;
    if (createdAt && typeof (createdAt as { toDate?: () => Date }).toDate === 'function') {
      lastTrainedAt = (createdAt as { toDate: () => Date }).toDate().toISOString();
    } else if (createdAt && (createdAt as { _seconds?: number })._seconds != null) {
      lastTrainedAt = new Date((createdAt as { _seconds: number })._seconds * 1000).toISOString();
    }

    res.json({ lastTrainedAt });
  } catch (err) {
    console.error('Error getting model status:', err);
    res.status(500).json({ error: 'Failed to get model status' });
  }
});

// GET /api/reports/exports — list of exported cases with patient info
router.get('/exports', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;

    const casesSnap = await firestore.collection('cases').where('doctorId', '==', doctorId).get();

    const exportedDocs = casesSnap.docs
      .filter((d) => d.data().status === 'exported')
      .sort((a, b) => {
        const aT = (a.data().updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        const bT = (b.data().updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        return bT - aT;
      })
      .slice(0, 50);

    const exports: Array<{
      id: string;
      title: string;
      patientId: string;
      patientName: string;
      updatedAt: unknown;
    }> = [];

    for (const doc of exportedDocs) {
      const data = doc.data();
      const patientDoc = await firestore.collection('patients').doc(data.patientId).get();
      const patientData = patientDoc.exists ? patientDoc.data() : null;

      exports.push({
        id: data.id,
        title: data.title,
        patientId: data.patientId,
        patientName: (patientData?.name as string) || 'Unknown',
        updatedAt: data.updatedAt,
      });
    }

    res.json(exports);
  } catch (err) {
    console.error('Error getting exports:', err);
    res.status(500).json({ error: 'Failed to get exports' });
  }
});

export default router;

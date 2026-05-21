import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { verifyFirebaseToken } from './middleware/auth';
import { useLocalStorage } from './services/localStorage';
import patientRoutes from './routes/patients';
import caseRoutes from './routes/cases';
import xrayRoutes from './routes/xrays';
import doctorRoutes from './routes/doctors';
import reportRoutes from './routes/reports';
import internalRoutes from './routes/internal';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

// Middleware
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:3000'],
  credentials: true,
}));
app.use(express.json());

if (useLocalStorage()) {
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));
  console.log('Local file storage enabled at /uploads');
}

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'dentalai-server' });
});

// Protected API routes
app.use('/api/patients', verifyFirebaseToken, patientRoutes);
app.use('/api/cases', verifyFirebaseToken, caseRoutes);
app.use('/api/xrays', verifyFirebaseToken, xrayRoutes);
app.use('/api/doctors', verifyFirebaseToken, doctorRoutes);
app.use('/api/reports', verifyFirebaseToken, reportRoutes);
app.use('/api/internal', internalRoutes);

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

export default app;

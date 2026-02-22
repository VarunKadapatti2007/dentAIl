import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Phone,
  Mail,
  Calendar,
  User,
  FolderPlus,
  Edit2,
  Save,
  X,
  Trash2,
  FolderOpen,
  Image,
} from 'lucide-react';
import { usePatientStore } from '../store/patientStore';
import { useCaseStore } from '../store/caseStore';
import api from '../lib/axios';
import { CreateCaseModal } from '../components/patients/CreateCaseModal';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { toast } from '../components/ui/Toast';
import { cn } from '../lib/utils';

type TabId = 'cases' | 'xrays';

interface PatientXRay {
  id: string;
  caseId: string;
  imageUrl: string;
  xrayType: string;
  status: string;
  caseTitle?: string;
}

const statusColors: Record<string, string> = {
  pending: 'bg-text-muted/20 text-text-muted',
  analyzed: 'bg-accent-blue/20 text-accent-blue',
  reviewed: 'bg-accent-teal/20 text-accent-teal',
  exported: 'bg-accent-teal/20 text-accent-teal',
};

export function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { selectedPatient, loading, fetchPatient, updatePatient, deletePatient } = usePatientStore();
  const { cases, fetchCases } = useCaseStore();
  const [activeTab, setActiveTab] = useState<TabId>('cases');
  const [showCaseModal, setShowCaseModal] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editData, setEditData] = useState({ name: '', phone: '', email: '', medicalHistory: '' });
  const [patientXrays, setPatientXrays] = useState<PatientXRay[]>([]);
  const [xraysLoading, setXraysLoading] = useState(false);

  const fetchPatientXrays = useCallback(async () => {
    if (!id) return;
    setXraysLoading(true);
    try {
      const res = await api.get<PatientXRay[]>(`/api/patients/${id}/xrays`);
      setPatientXrays(res.data);
    } catch {
      setPatientXrays([]);
    } finally {
      setXraysLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (activeTab === 'xrays' && id) {
      fetchPatientXrays();
    }
  }, [activeTab, id, fetchPatientXrays]);

  useEffect(() => {
    if (id) {
      fetchPatient(id);
      fetchCases(id);
    }
  }, [id, fetchPatient, fetchCases]);

  useEffect(() => {
    if (selectedPatient) {
      setEditData({
        name: selectedPatient.name,
        phone: selectedPatient.phone,
        email: selectedPatient.email || '',
        medicalHistory: selectedPatient.medicalHistory || '',
      });
    }
  }, [selectedPatient]);

  const handleSave = async () => {
    if (!id) return;
    try {
      await updatePatient(id, editData);
      setEditing(false);
      toast({ title: 'Patient updated', variant: 'success' });
    } catch {
      toast({ title: 'Update failed', variant: 'error' });
    }
  };

  const handleDelete = async () => {
    if (!id || !confirm('Are you sure you want to delete this patient?')) return;
    try {
      await deletePatient(id);
      toast({ title: 'Patient deleted', variant: 'success' });
      navigate('/patients');
    } catch {
      toast({ title: 'Delete failed', variant: 'error' });
    }
  };

  if (loading || !selectedPatient) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const patientCases = cases.filter((c) => c.patientId === id);

  return (
    <div className="max-w-4xl mx-auto w-full">
      {/* Back button */}
      <button
        onClick={() => navigate('/patients')}
        className="flex items-center gap-2 text-text-secondary hover:text-text-primary text-sm mb-8 transition-colors duration-150"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Patients
      </button>

      {/* Patient Info Card */}
      <div className="bg-bg-card border border-gray-600/50 rounded-xl p-8 mb-8 min-h-[180px]">
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-accent-teal/20 flex items-center justify-center">
              <User className="w-6 h-6 text-accent-teal" />
            </div>
            <div>
              {editing ? (
                <input
                  value={editData.name}
                  onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                  className="bg-bg-secondary border border-gray-600/50 rounded-xl px-2 py-1 text-text-primary text-lg font-heading font-bold focus:outline-none focus:border-accent-teal"
                />
              ) : (
                <h2 className="font-heading text-xl font-bold text-text-primary">{selectedPatient.name}</h2>
              )}
              <p className="text-text-secondary text-sm">
                {selectedPatient.age} yrs · <span className="capitalize">{selectedPatient.gender}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {editing ? (
              <>
                <button
                  onClick={() => setEditing(false)}
                  className="p-2 text-text-muted hover:text-text-primary transition-colors duration-150"
                  aria-label="Cancel editing"
                >
                  <X className="w-4 h-4" />
                </button>
                <button
                  onClick={handleSave}
                  className="p-2 text-accent-teal hover:opacity-80 transition-opacity duration-150"
                  aria-label="Save changes"
                >
                  <Save className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => setEditing(true)}
                  className="p-2 text-text-muted hover:text-text-primary transition-colors duration-150"
                  aria-label="Edit patient"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={handleDelete}
                  className="p-2 text-text-muted hover:text-accent-red transition-colors duration-150"
                  aria-label="Delete patient"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex items-center gap-2 text-sm">
            <Calendar className="w-4 h-4 text-text-muted" />
            <span className="text-text-secondary">DOB:</span>
            <span className="text-text-primary">{selectedPatient.dob}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Phone className="w-4 h-4 text-text-muted" />
            {editing ? (
              <input
                value={editData.phone}
                onChange={(e) => setEditData({ ...editData, phone: e.target.value })}
                className="bg-bg-secondary border border-gray-600/50 rounded-xl px-2 py-0.5 text-text-primary text-sm focus:outline-none focus:border-accent-teal flex-1"
              />
            ) : (
              <span className="text-text-primary">{selectedPatient.phone}</span>
            )}
          </div>
          {(selectedPatient.email || editing) && (
            <div className="flex items-center gap-2 text-sm">
              <Mail className="w-4 h-4 text-text-muted" />
              {editing ? (
                <input
                  value={editData.email}
                  onChange={(e) => setEditData({ ...editData, email: e.target.value })}
                  className="bg-bg-secondary border border-gray-600/50 rounded-xl px-2 py-0.5 text-text-primary text-sm focus:outline-none focus:border-accent-teal flex-1"
                />
              ) : (
                <span className="text-text-primary">{selectedPatient.email}</span>
              )}
            </div>
          )}
        </div>

        {(selectedPatient.medicalHistory || editing) && (
          <div className="mt-4 pt-4 border-t border-gray-600/50">
            <p className="text-xs text-text-muted mb-1">Medical History</p>
            {editing ? (
              <textarea
                value={editData.medicalHistory}
                onChange={(e) => setEditData({ ...editData, medicalHistory: e.target.value })}
                rows={2}
                className="w-full bg-bg-secondary border border-gray-600/50 rounded-xl px-2 py-1 text-text-primary text-sm focus:outline-none focus:border-accent-teal resize-none"
              />
            ) : (
              <p className="text-text-secondary text-sm">{selectedPatient.medicalHistory}</p>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-600/50 mb-8">
        <button
          onClick={() => setActiveTab('cases')}
          className={cn(
            'px-4 py-2.5 text-sm font-medium border-b-2 transition-colors duration-150 -mb-px',
            activeTab === 'cases'
              ? 'border-accent-teal text-accent-teal'
              : 'border-transparent text-text-secondary hover:text-text-primary'
          )}
        >
          Cases ({patientCases.length})
        </button>
        <button
          onClick={() => setActiveTab('xrays')}
          className={cn(
            'px-4 py-2.5 text-sm font-medium border-b-2 transition-colors duration-150 -mb-px',
            activeTab === 'xrays'
              ? 'border-accent-teal text-accent-teal'
              : 'border-transparent text-text-secondary hover:text-text-primary'
          )}
        >
          X-Rays
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'cases' && (
        <div>
          <div className="flex justify-end mb-4">
            <button
              onClick={() => setShowCaseModal(true)}
              className="flex items-center justify-center gap-2 px-5 py-3 bg-accent-teal text-black font-bold text-sm rounded-xl hover:opacity-90 transition-opacity duration-150"
            >
              <FolderPlus className="w-4 h-4" />
              New Case
            </button>
          </div>

          {patientCases.length === 0 ? (
            <div className="bg-bg-card border border-gray-600/50 border-dashed rounded-xl p-10 flex flex-col items-center justify-center text-center min-h-[180px]">
              <FolderOpen className="w-10 h-10 text-text-muted mb-3" />
              <p className="text-text-secondary text-sm">No cases yet for this patient</p>
            </div>
          ) : (
            <div className="space-y-4">
              {patientCases.map((c) => (
                <button
                  key={c.id}
                  onClick={() => navigate(`/cases/${c.id}`)}
                  className="w-full bg-bg-card border border-gray-600/50 rounded-xl p-6 min-h-[80px] hover:border-accent-teal/30 transition-colors duration-150 text-left flex items-center justify-between"
                >
                  <div>
                    <h4 className="text-sm font-semibold text-text-primary">{c.title}</h4>
                    {c.notes && <p className="text-xs text-text-secondary mt-1 truncate max-w-md">{c.notes}</p>}
                  </div>
                  <span
                    className={cn(
                      'text-xs px-2 py-1 rounded-full font-medium capitalize',
                      statusColors[c.status] || 'bg-border text-text-muted'
                    )}
                  >
                    {c.status}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'xrays' && (
        <div>
          {xraysLoading ? (
            <div className="flex items-center justify-center py-16">
              <LoadingSpinner size="lg" />
            </div>
          ) : patientXrays.length === 0 ? (
            <div className="bg-bg-card border border-gray-600/50 border-dashed rounded-xl p-10 flex flex-col items-center justify-center text-center min-h-[180px]">
              <Image className="w-10 h-10 text-text-muted mb-3" />
              <p className="text-text-secondary text-sm">No X-rays for this patient yet</p>
              <p className="text-text-muted text-xs mt-1">
                Add a case and upload X-rays from the case detail page
              </p>
              <button
                onClick={() => setActiveTab('cases')}
                className="mt-4 text-accent-teal text-sm font-medium hover:underline"
              >
                View cases
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6">
              {patientXrays.map((xr) => (
                <button
                  key={xr.id}
                  onClick={() => navigate(`/viewer/${xr.id}`)}
                  className="bg-bg-card border border-gray-600/50 rounded-xl overflow-hidden hover:border-accent-teal/50 transition-colors duration-150 text-left group"
                >
                  <div className="aspect-[4/3] bg-bg-secondary relative overflow-hidden">
                    <img
                      src={xr.imageUrl}
                      alt="X-ray"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                    <span
                      className={cn(
                        'absolute top-2 right-2 text-[10px] px-2 py-0.5 rounded-full font-medium capitalize',
                        xr.status === 'analyzed'
                          ? 'bg-accent-teal/90 text-bg-primary'
                          : xr.status === 'failed'
                            ? 'bg-accent-red/90 text-bg-primary'
                            : 'bg-text-muted/80 text-bg-primary'
                      )}
                    >
                      {xr.status}
                    </span>
                  </div>
                  <div className="p-2">
                    <p className="text-xs font-medium text-text-primary truncate">
                      {xr.caseTitle || 'Case'}
                    </p>
                    <p className="text-[10px] text-text-muted capitalize">{xr.xrayType}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {selectedPatient && (
        <CreateCaseModal
          open={showCaseModal}
          onOpenChange={setShowCaseModal}
          patientId={selectedPatient.id}
          patientName={selectedPatient.name}
        />
      )}
    </div>
  );
}

import { useEffect, useState, useMemo } from 'react';
import { Plus, Search, Users, RefreshCw } from 'lucide-react';
import { usePatientStore } from '../store/patientStore';
import { PatientCard } from '../components/patients/PatientCard';
import { AddPatientModal } from '../components/patients/AddPatientModal';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';

export function PatientsPage() {
  const { patients, loading, error, searchQuery, setSearchQuery, fetchPatients } = usePatientStore();
  const [showAddModal, setShowAddModal] = useState(false);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  const filteredPatients = useMemo(() => {
    if (!searchQuery.trim()) return patients;
    const q = searchQuery.toLowerCase();
    return patients.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.phone.includes(q) ||
        (p.email && p.email.toLowerCase().includes(q))
    );
  }, [patients, searchQuery]);

  return (
    <div className="max-w-6xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-8">
        <div className="text-center">
          <h1 className="font-heading text-2xl font-bold text-text-primary">My Patients</h1>
          <p className="text-text-secondary text-sm mt-1 font-medium">
            {patients.length} patient{patients.length !== 1 ? 's' : ''} in your roster
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center justify-center gap-2 px-5 py-3 bg-accent-teal text-black font-bold text-sm rounded-xl hover:opacity-90 transition-opacity duration-150"
        >
          <Plus className="w-4 h-4" />
          Add Patient
        </button>
      </div>

      {/* Search bar */}
      <div className="relative mb-8">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search patients by name, phone, or email..."
          className="w-full pl-10 pr-5 py-3 bg-bg-card border border-gray-600/50 rounded-xl text-text-primary text-sm placeholder:text-text-muted focus:outline-none focus:border-accent-teal focus:ring-1 focus:ring-accent-teal/30 transition-colors duration-150"
        />
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <LoadingSpinner size="lg" />
        </div>
      ) : error ? (
        <div className="bg-bg-card border border-gray-600/50 rounded-xl p-12 flex flex-col items-center justify-center text-center min-h-[200px]">
          <p className="text-accent-red text-sm mb-4">{error}</p>
          <button
            onClick={() => fetchPatients()}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-bg-secondary border border-gray-600/50 rounded-xl text-text-secondary text-sm font-medium hover:text-text-primary transition-colors duration-150"
          >
            <RefreshCw className="w-4 h-4" />
            Retry
          </button>
        </div>
      ) : filteredPatients.length === 0 ? (
        <div className="bg-bg-card border border-gray-600/50 border-dashed rounded-xl p-12 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 rounded-full bg-bg-secondary flex items-center justify-center mb-4">
            <Users className="w-8 h-8 text-text-muted" />
          </div>
          <h3 className="font-heading text-lg font-bold text-text-primary mb-2">
            {searchQuery ? 'No patients found' : 'No patients yet'}
          </h3>
          <p className="text-text-secondary text-sm max-w-md mb-4 font-medium text-center">
            {searchQuery
              ? 'Try a different search term'
              : 'Add your first patient to get started with dental case management.'}
          </p>
          {!searchQuery && (
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center justify-center gap-2 px-5 py-3 bg-accent-teal text-black font-bold text-sm rounded-xl hover:opacity-90 transition-opacity duration-150"
            >
              <Plus className="w-4 h-4" />
              Add Patient
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPatients.map((patient) => (
            <PatientCard key={patient.id} patient={patient} />
          ))}
        </div>
      )}

      <AddPatientModal open={showAddModal} onOpenChange={setShowAddModal} />
    </div>
  );
}

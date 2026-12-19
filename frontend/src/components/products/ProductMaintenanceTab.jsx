import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, Wrench } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  createMaintenance,
  deleteMaintenance,
  getMaintenanceByProduct,
  updateMaintenance,
} from '../../services/maintenanceService';
import { getErrorMessage } from '../../services/api';
import { formatDateOnly, formatDaysUntil, formatINR } from '../../utils/formatters';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { ErrorState } from '../common/ErrorState';
import { Spinner } from '../common/Loader';
import { MaintenanceFormModal } from '../maintenance/MaintenanceFormModal';

export function ProductMaintenanceTab({ productId, productName }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [recordToDelete, setRecordToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getMaintenanceByProduct(productId)
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Could not load maintenance history.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [productId, refreshKey]);

  const reloadRecords = useCallback(() => {
    setLoading(true);
    setError('');
    setRefreshKey((k) => k + 1);
  }, []);

  const openAdd = () => {
    setEditingRecord(null);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (record) => {
    setEditingRecord(record);
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (payload) => {
    setIsSaving(true);
    setFormError('');
    try {
      if (editingRecord) {
        await updateMaintenance(editingRecord._id, payload);
        toast.success('Maintenance record updated.');
      } else {
        await createMaintenance(payload);
        toast.success('Maintenance record added.');
      }
      setModalOpen(false);
      reloadRecords();
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not save maintenance record.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!recordToDelete) return;
    setIsDeleting(true);
    try {
      await deleteMaintenance(recordToDelete._id);
      toast.success('Maintenance record deleted.');
      setRecordToDelete(null);
      reloadRecords();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete maintenance record.'));
    } finally {
      setIsDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-surface border border-border rounded-xl py-12 flex flex-col items-center justify-center">
        <Spinner size="md" />
        <p className="mt-2.5 text-xs text-muted">Loading maintenance history...</p>
      </div>
    );
  }

  if (error) {
    return <ErrorState title="Could not load maintenance history" message={error} onRetry={reloadRecords} />;
  }

  const records = data?.records || [];
  const summary = data?.summary;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <p className="text-xs text-muted">
          {summary
            ? `${summary.completedCount} completed (${formatINR(summary.totalCompletedExpense)}) · ${summary.upcomingCount} upcoming · ${summary.overdueCount} overdue`
            : 'Service history for this product.'}
        </p>
        <Button size="sm" leftIcon={Plus} onClick={openAdd}>
          Add Maintenance
        </Button>
      </div>

      {records.length === 0 ? (
        <EmptyState
          icon={Wrench}
          title="No maintenance records yet"
          description="Log past services or schedule upcoming maintenance for this product."
          action={
            <Button size="sm" leftIcon={Plus} onClick={openAdd}>
              Add Maintenance Record
            </Button>
          }
        />
      ) : (
        <div className="bg-surface border border-border rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-page/70 border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <th className="py-3 pl-4 pr-3">Service Date</th>
                  <th className="py-3 px-3">Description</th>
                  <th className="py-3 px-3">Next Service</th>
                  <th className="py-3 px-3 text-right">Cost</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 text-sm">
                {records.map((record) => {
                  const statusKey = record.isOverdue ? 'overdue' : record.status;
                  return (
                    <tr key={record._id} className="hover:bg-page/50 transition-colors">
                      <td className="py-3 pl-4 pr-3 text-xs text-ink whitespace-nowrap tabular-nums">
                        <p>{formatDateOnly(record.serviceDate)}</p>
                        {record.status === 'upcoming' && (
                          <p className={`text-[11px] ${record.isOverdue ? 'text-error' : 'text-muted'}`}>
                            {formatDaysUntil(record.daysUntilService)}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs text-ink max-w-sm">
                        {record.description}
                      </td>
                      <td className="py-3 px-3 text-xs text-muted whitespace-nowrap tabular-nums">
                        {formatDateOnly(record.nextServiceDate)}
                      </td>
                      <td className="py-3 px-3 text-xs font-medium text-ink text-right whitespace-nowrap tabular-nums">
                        {formatINR(record.serviceCost)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <Badge status={statusKey} />
                      </td>
                      <td className="py-3 pl-3 pr-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(record)}
                            aria-label="Edit maintenance record"
                            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-page transition-colors"
                          >
                            <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRecordToDelete(record)}
                            aria-label="Delete maintenance record"
                            className="p-1.5 rounded-lg text-muted hover:text-error hover:bg-[#FEF2F2] transition-colors"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <MaintenanceFormModal
        isOpen={modalOpen}
        mode={editingRecord ? 'edit' : 'add'}
        initialRecord={editingRecord}
        lockedProduct={{ id: productId, name: productName || 'Selected Product' }}
        isSubmitting={isSaving}
        serverError={formError}
        onSubmit={handleSubmit}
        onClose={() => setModalOpen(false)}
      />

      <ConfirmDialog
        isOpen={Boolean(recordToDelete)}
        title="Delete maintenance record?"
        description="This permanently removes this maintenance entry from your service history and recalculates your expenses."
        confirmLabel="Delete Record"
        cancelLabel="Cancel"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setRecordToDelete(null)}
      />
    </div>
  );
}

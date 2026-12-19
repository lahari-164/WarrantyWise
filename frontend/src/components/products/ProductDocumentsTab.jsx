import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Download,
  Eye,
  FileCheck2,
  FileText,
  RefreshCw,
  ShieldPlus,
  Trash2,
  Upload,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  deleteProductDocument,
  fetchDocumentBlob,
  uploadProductDocument,
} from '../../services/documentService';
import { getErrorMessage } from '../../services/api';
import {
  ALLOWED_DOCUMENT_ACCEPT,
  DEFAULT_MAX_FILE_SIZE_BYTES,
} from '../../utils/constants';
import { formatDateOnly, formatFileSize } from '../../utils/formatters';
import { validateDocumentFile } from '../../utils/validators';
import { Button } from '../common/Button';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { DocumentPreviewModal } from '../documents/DocumentPreviewModal';

const DOC_TYPES = [
  {
    type: 'invoice',
    label: 'Invoice / Bill',
    description: 'Purchase receipt or invoice used to verify warranty claims.',
    icon: FileText,
    getDoc: (product) => product.invoiceDocument || null,
    applyDoc: (product, doc) => ({ ...product, invoiceDocument: doc }),
  },
  {
    type: 'warranty',
    label: 'Original Warranty Certificate',
    description: 'Manufacturer warranty card or coverage document.',
    icon: FileCheck2,
    getDoc: (product) => product.warrantyDocument || null,
    applyDoc: (product, doc) => ({ ...product, warrantyDocument: doc }),
  },
  {
    type: 'extended-warranty',
    label: 'Extended Warranty Certificate',
    description: 'Certificate or policy for your separately purchased extended coverage.',
    icon: ShieldPlus,
    requiresExtendedWarranty: true,
    getDoc: (product) => product.extendedWarranty?.document || null,
    applyDoc: (product, doc) =>
      product.extendedWarranty
        ? { ...product, extendedWarranty: { ...product.extendedWarranty, document: doc } }
        : product,
  },
];

export function ProductDocumentsTab({
  product,
  storageInfo,
  onProductChange,
  onAddExtendedWarranty,
}) {
  const inputRefs = useRef({});
  const [busyState, setBusyState] = useState({});
  const [uploadProgress, setUploadProgress] = useState({});
  const [docToDelete, setDocToDelete] = useState(null);
  const [preview, setPreview] = useState(null);
  const previewUrlRef = useRef(null);

  useEffect(() => {
    previewUrlRef.current = preview?.blobUrl || null;
  }, [preview]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const maxFileSizeBytes = storageInfo?.maxFileSizeBytes || DEFAULT_MAX_FILE_SIZE_BYTES;

  const closePreview = () => {
    if (preview?.blobUrl) {
      URL.revokeObjectURL(preview.blobUrl);
    }
    setPreview(null);
  };

  const handleUpload = async (item, file) => {
    const validationError = validateDocumentFile(file, maxFileSizeBytes);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    const oldDoc = item.getDoc(product);
    if (storageInfo) {
      const projected = storageInfo.usedBytes - (oldDoc?.size || 0) + file.size;
      if (projected > storageInfo.quotaBytes) {
        toast.error(
          `Exceeds your ${formatFileSize(storageInfo.quotaBytes)} storage quota. Delete a document to free space.`
        );
        return;
      }
    }

    setBusyState((prev) => ({ ...prev, [item.type]: 'upload' }));
    setUploadProgress((prev) => ({ ...prev, [item.type]: 0 }));

    try {
      const result = await uploadProductDocument(product._id, item.type, file, (percent) => {
        setUploadProgress((prev) => ({ ...prev, [item.type]: percent }));
      });
      toast.success(
        oldDoc ? `${item.label} replaced successfully.` : `${item.label} uploaded successfully.`
      );
      if (onProductChange) {
        onProductChange(item.applyDoc(product, result.document), result.storage || storageInfo);
      }
    } catch (error) {
      toast.error(getErrorMessage(error, `Could not upload ${item.label.toLowerCase()}.`));
    } finally {
      setBusyState((prev) => ({ ...prev, [item.type]: '' }));
      setUploadProgress((prev) => ({ ...prev, [item.type]: null }));
    }
  };

  const handleDelete = async () => {
    if (!docToDelete) return;
    setBusyState((prev) => ({ ...prev, [docToDelete.type]: 'delete' }));
    try {
      const result = await deleteProductDocument(product._id, docToDelete.type);
      toast.success(`${docToDelete.label} deleted successfully.`);
      if (onProductChange) {
        onProductChange(
          docToDelete.applyDoc(product, null),
          result.storage || storageInfo
        );
      }
      setDocToDelete(null);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not delete document.'));
    } finally {
      setBusyState((prev) => ({ ...prev, [docToDelete.type]: '' }));
    }
  };

  const handleViewOrDownload = async (item, doc, isDownload) => {
    setBusyState((prev) => ({ ...prev, [item.type]: isDownload ? 'download' : 'view' }));
    try {
      const response = await fetchDocumentBlob(product._id, item.type, isDownload);
      const blobUrl = URL.createObjectURL(
        new Blob([response.data], { type: doc.contentType || response.headers['content-type'] })
      );

      if (isDownload) {
        const anchor = document.createElement('a');
        anchor.href = blobUrl;
        anchor.download = doc.fileName || `${item.type}.pdf`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
      } else {
        setPreview({
          blobUrl,
          fileName: doc.fileName,
          contentType: doc.contentType,
          size: doc.size,
          productName: product.productName,
          typeLabel: item.label,
          item,
          doc,
        });
      }
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not open document.'));
    } finally {
      setBusyState((prev) => ({ ...prev, [item.type]: '' }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <p className="text-xs text-muted">
          Allowed: PDF, JPG, JPEG, PNG · Max {formatFileSize(maxFileSizeBytes)} per file
          {storageInfo ? ` · ${formatFileSize(storageInfo.remainingBytes)} storage remaining` : ''}
        </p>
        <Link to="/documents" className="text-xs font-medium text-primary hover:text-primary-hover">
          View All Documents
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {DOC_TYPES.map((item) => {
          const Icon = item.icon;
          const doc = item.getDoc(product);
          const action = busyState[item.type];
          const progress = uploadProgress[item.type];
          const isBusy = Boolean(action);
          const missingExt = item.requiresExtendedWarranty && !product.extendedWarranty;

          return (
            <section
              key={item.type}
              className="bg-surface border border-border rounded-xl p-5 shadow-[var(--shadow-card)] flex flex-col justify-between gap-4"
            >
              <input
                ref={(el) => {
                  inputRefs.current[item.type] = el;
                }}
                type="file"
                accept={ALLOWED_DOCUMENT_ACCEPT}
                className="sr-only"
                disabled={isBusy || missingExt}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) handleUpload(item, file);
                  event.target.value = '';
                }}
              />

              <div className="flex items-start gap-3">
                <span className="h-10 w-10 rounded-lg bg-mint-pale border border-mint-soft text-primary inline-flex items-center justify-center shrink-0">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-ink">{item.label}</h3>
                  <p className="text-xs text-muted mt-0.5">{item.description}</p>
                </div>
              </div>

              {action === 'upload' && typeof progress === 'number' && (
                <div>
                  <div className="flex justify-between text-[11px] text-muted mb-1 tabular-nums">
                    <span>Uploading...</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-page border border-border overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all duration-150"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}

              {missingExt ? (
                <div className="rounded-lg border border-dashed border-border bg-page/50 px-4 py-5 text-center space-y-2.5">
                  <p className="text-xs text-muted">
                    Add extended warranty details first to upload its certificate.
                  </p>
                  {onAddExtendedWarranty && (
                    <Button variant="outline" size="sm" onClick={onAddExtendedWarranty}>
                      Add Extended Warranty
                    </Button>
                  )}
                </div>
              ) : doc ? (
                <div className="space-y-3">
                  <div className="rounded-lg bg-page border border-border/80 px-3.5 py-2.5">
                    <p className="text-xs font-medium text-ink truncate" title={doc.fileName}>
                      {doc.fileName}
                    </p>
                    <p className="text-[11px] text-muted mt-0.5 tabular-nums">
                      {doc.contentType === 'application/pdf' ? 'PDF' : doc.contentType.replace('image/', '').toUpperCase()}{' '}
                      · {formatFileSize(doc.size)} · {formatDateOnly(doc.uploadedAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={Eye}
                      isLoading={action === 'view'}
                      disabled={isBusy && action !== 'view'}
                      onClick={() => handleViewOrDownload(item, doc, false)}
                    >
                      Preview
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={Download}
                      isLoading={action === 'download'}
                      disabled={isBusy && action !== 'download'}
                      onClick={() => handleViewOrDownload(item, doc, true)}
                    >
                      Download
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={RefreshCw}
                      isLoading={action === 'upload'}
                      disabled={isBusy && action !== 'upload'}
                      onClick={() => inputRefs.current[item.type]?.click()}
                    >
                      Replace
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={Trash2}
                      disabled={isBusy}
                      onClick={() => setDocToDelete(item)}
                      className="text-error hover:bg-[#FEF2F2] hover:text-error"
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => inputRefs.current[item.type]?.click()}
                  className="rounded-lg border border-dashed border-[#cbd5d0] bg-page/50 px-4 py-6 flex flex-col items-center justify-center text-center hover:border-primary hover:bg-mint-pale/40 transition-colors disabled:opacity-60"
                >
                  <Upload className="h-5 w-5 text-primary mb-1.5" strokeWidth={1.75} aria-hidden="true" />
                  <span className="text-xs font-medium text-ink">
                    {action === 'upload' ? 'Uploading...' : `Upload ${item.label}`}
                  </span>
                  <span className="text-[11px] text-muted mt-0.5">
                    PDF, JPG, JPEG, or PNG
                  </span>
                </button>
              )}
            </section>
          );
        })}
      </div>

      <ConfirmDialog
        isOpen={Boolean(docToDelete)}
        title={`Delete ${docToDelete?.label?.toLowerCase() || 'document'}?`}
        description="This permanently removes the file from storage. The product record will remain unchanged."
        confirmLabel="Delete Document"
        cancelLabel="Cancel"
        variant="danger"
        isLoading={Boolean(docToDelete && busyState[docToDelete.type] === 'delete')}
        onConfirm={handleDelete}
        onCancel={() => setDocToDelete(null)}
      />

      <DocumentPreviewModal
        preview={preview}
        onClose={closePreview}
        onDownload={
          preview ? () => handleViewOrDownload(preview.item, preview.doc, true) : undefined
        }
      />
    </div>
  );
}

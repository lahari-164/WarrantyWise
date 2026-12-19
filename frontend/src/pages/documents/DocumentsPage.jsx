import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Download,
  Eye,
  FileCheck2,
  FileText,
  Plus,
  RefreshCw,
  Search,
  ShieldPlus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getProducts } from '../../services/productService';
import { getDashboard } from '../../services/dashboardService';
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
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { Spinner } from '../../components/common/Loader';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { StorageUsageCard } from '../../components/documents/StorageUsageCard';
import { DocumentPreviewModal } from '../../components/documents/DocumentPreviewModal';

function formatDocType(contentType) {
  if (contentType === 'application/pdf') return 'PDF';
  if (contentType === 'image/jpeg') return 'JPG';
  if (contentType === 'image/png') return 'PNG';
  return 'File';
}

function getDocFromProduct(product, docType) {
  if (!product) return null;
  if (docType === 'invoice') return product.invoiceDocument || null;
  if (docType === 'warranty') return product.warrantyDocument || null;
  if (docType === 'extended-warranty') return product.extendedWarranty?.document || null;
  return null;
}

function UploadDocumentModal({ isOpen, products, storageInfo, onClose, onUploaded }) {
  const fileInputRef = useRef(null);
  const [productId, setProductId] = useState('');
  const [docType, setDocType] = useState('invoice');
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const maxFileSizeBytes = storageInfo?.maxFileSizeBytes || DEFAULT_MAX_FILE_SIZE_BYTES;

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event) => {
      if (event.key === 'Escape' && !isUploading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, isUploading, onClose]);

  if (!isOpen) return null;

  const selectedProduct = products.find((p) => p._id === productId);
  const needsExtInfo = docType === 'extended-warranty' && selectedProduct && !selectedProduct.extendedWarranty;
  const existingDoc = getDocFromProduct(selectedProduct, docType);

  const resetAndClose = () => {
    if (isUploading) return;
    setProductId('');
    setDocType('invoice');
    setFile(null);
    setError('');
    setProgress(0);
    onClose();
  };

  const handleFileChange = (event) => {
    const chosen = event.target.files?.[0];
    event.target.value = '';
    if (!chosen) return;
    const validationError = validateDocumentFile(chosen, maxFileSizeBytes);
    if (validationError) {
      setError(validationError);
      setFile(null);
      return;
    }
    setError('');
    setFile(chosen);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!productId) {
      setError('Please select a product.');
      return;
    }
    if (needsExtInfo) {
      setError('Add extended warranty information to this product before uploading its certificate.');
      return;
    }
    if (!file) {
      setError('Please choose a file to upload.');
      return;
    }
    if (storageInfo) {
      const projected = storageInfo.usedBytes - (existingDoc?.size || 0) + file.size;
      if (projected > storageInfo.quotaBytes) {
        setError(
          `Exceeds your ${formatFileSize(storageInfo.quotaBytes)} storage quota. Delete a document to free space.`
        );
        return;
      }
    }

    setIsUploading(true);
    setError('');
    setProgress(0);
    try {
      await uploadProductDocument(productId, docType, file, setProgress);
      toast.success(
        existingDoc ? 'Document replaced successfully.' : 'Document uploaded successfully.'
      );
      setProductId('');
      setDocType('invoice');
      setFile(null);
      setProgress(0);
      onUploaded();
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not upload document.'));
    } finally {
      setIsUploading(false);
    }
  };

  // Only allow selecting products that have extendedWarranty when uploading an extended warranty certificate
  const productOptions =
    docType === 'extended-warranty'
      ? products.filter((p) => Boolean(p.extendedWarranty))
      : products;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/35"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-doc-title"
      onClick={resetAndClose}
    >
      <div
        className="w-full max-w-md bg-surface border border-border rounded-xl p-6 shadow-[var(--shadow-dropdown)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-5">
          <div>
            <h2 id="upload-doc-title" className="text-base font-semibold text-ink">
              Upload Document
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Attach or replace an invoice, original warranty, or extended warranty certificate.
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            disabled={isUploading}
            aria-label="Close modal"
            className="p-1 rounded-md text-muted hover:text-ink hover:bg-page"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Select
            label="Document Type *"
            options={[
              { value: 'invoice', label: 'Invoice / Bill' },
              { value: 'warranty', label: 'Original Warranty Certificate' },
              { value: 'extended-warranty', label: 'Extended Warranty Certificate' },
            ]}
            value={docType}
            onChange={(e) => {
              const nextType = e.target.value;
              setDocType(nextType);
              setError('');
              if (nextType === 'extended-warranty') {
                const current = products.find((p) => p._id === productId);
                if (current && !current.extendedWarranty) {
                  setProductId('');
                }
              }
            }}
            disabled={isUploading}
          />

          <Select
            label="Product *"
            placeholder={
              productOptions.length === 0
                ? 'No products with extended warranty yet'
                : 'Select a product'
            }
            options={productOptions.map((p) => ({
              value: p._id,
              label: `${p.productName} (${p.brand})`,
            }))}
            value={productId}
            onChange={(e) => {
              setProductId(e.target.value);
              setError('');
            }}
            disabled={isUploading || productOptions.length === 0}
          />

          {docType === 'extended-warranty' && productOptions.length === 0 && (
            <p className="text-xs text-warning bg-[#FEF6E7] border border-[#F3DFB5] rounded-lg px-3 py-2">
              Only products with saved extended warranty information can hold an extended warranty certificate. Add extended warranty details to a product first.
            </p>
          )}

          {existingDoc && (
            <p className="text-xs text-warning bg-[#FEF6E7] border border-[#F3DFB5] rounded-lg px-3 py-2">
              This product already has a file ({existingDoc.fileName}). Uploading will replace it.
            </p>
          )}

          <div>
            <label className="block text-sm font-medium text-ink mb-1.5">File *</label>
            <input
              ref={fileInputRef}
              type="file"
              accept={ALLOWED_DOCUMENT_ACCEPT}
              onChange={handleFileChange}
              className="sr-only"
              disabled={isUploading || productOptions.length === 0}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading || productOptions.length === 0}
              className="w-full rounded-lg border border-dashed border-[#cbd5d0] bg-page/50 px-4 py-4 flex items-center justify-center gap-2 text-xs font-medium text-ink hover:border-primary hover:bg-mint-pale/40 transition-colors disabled:opacity-60"
            >
              <Upload className="h-4 w-4 text-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="truncate">
                {file
                  ? `${file.name} (${formatFileSize(file.size)})`
                  : `Choose PDF, JPG, or PNG (max ${formatFileSize(maxFileSizeBytes)})`}
              </span>
            </button>
          </div>

          {isUploading && (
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

          {error && (
            <p className="text-xs text-error" role="alert">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" size="sm" onClick={resetAndClose} disabled={isUploading}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              isLoading={isUploading}
              disabled={productOptions.length === 0}
            >
              {existingDoc ? 'Replace Document' : 'Upload Document'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

const DOC_BADGE_VARIANT = {
  invoice: 'primary',
  warranty: 'neutral',
  'extended-warranty': 'info',
};

function renderDocIcon(docType) {
  if (docType === 'extended-warranty') {
    return <ShieldPlus className="h-4 w-4 text-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />;
  }
  if (docType === 'warranty') {
    return <FileCheck2 className="h-4 w-4 text-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />;
  }
  return <FileText className="h-4 w-4 text-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />;
}

export function DocumentsPage() {
  const replaceInputRef = useRef(null);
  const [products, setProducts] = useState([]);
  const [storageInfo, setStorageInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [replaceTarget, setReplaceTarget] = useState(null);
  const [busyKey, setBusyKey] = useState('');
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

  useEffect(() => {
    let cancelled = false;

    Promise.all([getProducts({ sort: 'newest' }), getDashboard().catch(() => null)])
      .then(([productsRes, dashboardRes]) => {
        if (cancelled) return;
        setProducts(productsRes.products || []);
        if (dashboardRes?.stats?.storage) {
          setStorageInfo(dashboardRes.stats.storage);
        }
        setError('');
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Could not load documents.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const reloadAll = useCallback(() => {
    setLoading(true);
    setError('');
    setRefreshKey((k) => k + 1);
  }, []);

  // Flatten invoice, original warranty, and extended warranty certificates
  const allDocuments = useMemo(() => {
    const rows = [];
    products.forEach((product) => {
      if (product.invoiceDocument) {
        rows.push({
          key: `${product._id}-invoice`,
          productId: product._id,
          productName: product.productName,
          brand: product.brand,
          docType: 'invoice',
          typeLabel: 'Invoice',
          ...product.invoiceDocument,
        });
      }
      if (product.warrantyDocument) {
        rows.push({
          key: `${product._id}-warranty`,
          productId: product._id,
          productName: product.productName,
          brand: product.brand,
          docType: 'warranty',
          typeLabel: 'Original Warranty',
          ...product.warrantyDocument,
        });
      }
      if (product.extendedWarranty?.document) {
        rows.push({
          key: `${product._id}-extended-warranty`,
          productId: product._id,
          productName: product.productName,
          brand: product.brand,
          docType: 'extended-warranty',
          typeLabel: 'Extended Warranty',
          ...product.extendedWarranty.document,
        });
      }
    });
    return rows.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  }, [products]);

  const filteredDocuments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allDocuments.filter((doc) => {
      if (typeFilter !== 'all' && doc.docType !== typeFilter) return false;
      if (!q) return true;
      return (
        doc.fileName.toLowerCase().includes(q) ||
        doc.productName.toLowerCase().includes(q) ||
        doc.brand.toLowerCase().includes(q)
      );
    });
  }, [allDocuments, search, typeFilter]);

  const closePreview = () => {
    if (preview?.blobUrl) URL.revokeObjectURL(preview.blobUrl);
    setPreview(null);
  };

  const handleViewOrDownload = async (doc, isDownload) => {
    const key = `${doc.key}-${isDownload ? 'download' : 'view'}`;
    setBusyKey(key);
    try {
      const response = await fetchDocumentBlob(doc.productId, doc.docType, isDownload);
      const blobUrl = URL.createObjectURL(
        new Blob([response.data], { type: doc.contentType || response.headers['content-type'] })
      );

      if (isDownload) {
        const anchor = document.createElement('a');
        anchor.href = blobUrl;
        anchor.download = doc.fileName;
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
          productName: doc.productName,
          typeLabel: doc.typeLabel,
          doc,
        });
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not open document.'));
    } finally {
      setBusyKey('');
    }
  };

  const handleReplaceFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    const target = replaceTarget;
    setReplaceTarget(null);
    if (!file || !target) return;

    const maxBytes = storageInfo?.maxFileSizeBytes || DEFAULT_MAX_FILE_SIZE_BYTES;
    const validationError = validateDocumentFile(file, maxBytes);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    if (storageInfo) {
      const projected = storageInfo.usedBytes - (target.size || 0) + file.size;
      if (projected > storageInfo.quotaBytes) {
        toast.error(
          `Exceeds your ${formatFileSize(storageInfo.quotaBytes)} storage quota. Delete a document to free space.`
        );
        return;
      }
    }

    setBusyKey(`${target.key}-replace`);
    try {
      await uploadProductDocument(target.productId, target.docType, file);
      toast.success('Document replaced successfully.');
      reloadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not replace document.'));
    } finally {
      setBusyKey('');
    }
  };

  const handleConfirmDelete = async () => {
    if (!docToDelete) return;
    setBusyKey(`${docToDelete.key}-delete`);
    try {
      await deleteProductDocument(docToDelete.productId, docToDelete.docType);
      toast.success('Document deleted successfully.');
      setDocToDelete(null);
      reloadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete document.'));
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="space-y-5">
      <input
        ref={replaceInputRef}
        type="file"
        accept={ALLOWED_DOCUMENT_ACCEPT}
        onChange={handleReplaceFile}
        className="sr-only"
      />

      <PageHeader
        title="Documents"
        description="Manage purchase invoices, original warranty certificates, and extended warranty certificates."
        actions={
          <Button
            leftIcon={Plus}
            disabled={products.length === 0}
            title={products.length === 0 ? 'Add a product first to upload documents' : undefined}
            onClick={() => setUploadModalOpen(true)}
          >
            Upload Document
          </Button>
        }
      />

      {storageInfo && <StorageUsageCard storage={storageInfo} />}

      <div className="bg-surface border border-border rounded-xl p-4 shadow-[var(--shadow-card)] flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <Input
            aria-label="Search documents"
            placeholder="Search by file name, product, or brand..."
            icon={Search}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="sm:w-56">
          <Select
            aria-label="Filter by document type"
            options={[
              { value: 'all', label: `All Types (${allDocuments.length})` },
              {
                value: 'invoice',
                label: `Invoices (${allDocuments.filter((d) => d.docType === 'invoice').length})`,
              },
              {
                value: 'warranty',
                label: `Original Warranty (${allDocuments.filter((d) => d.docType === 'warranty').length})`,
              },
              {
                value: 'extended-warranty',
                label: `Extended Warranty (${allDocuments.filter((d) => d.docType === 'extended-warranty').length})`,
              },
            ]}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="bg-surface border border-border rounded-xl py-16 flex flex-col items-center justify-center">
          <Spinner size="lg" />
          <p className="mt-3 text-sm text-muted">Loading documents...</p>
        </div>
      ) : error ? (
        <ErrorState title="Unable to load documents" message={error} onRetry={reloadAll} />
      ) : allDocuments.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No documents uploaded yet"
          description={
            products.length === 0
              ? 'Add a product first to upload invoices or warranty certificates.'
              : 'Upload purchase invoices, original warranty cards, or extended warranty certificates.'
          }
          action={
            products.length === 0 ? (
              <Link to="/products/new">
                <Button leftIcon={Plus}>Add Product</Button>
              </Link>
            ) : (
              <Button leftIcon={Plus} onClick={() => setUploadModalOpen(true)}>
                Upload Document
              </Button>
            )
          }
        />
      ) : filteredDocuments.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No matching documents"
          description="Try clearing your search text or choosing a different document type."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearch('');
                setTypeFilter('all');
              }}
            >
              Clear Filters
            </Button>
          }
        />
      ) : (
        <div className="bg-surface border border-border rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-page/70 border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <th className="py-3 pl-4 pr-3">File Name</th>
                  <th className="py-3 px-3">Product</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Format</th>
                  <th className="py-3 px-3">Size</th>
                  <th className="py-3 px-3">Uploaded</th>
                  <th className="py-3 pl-3 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 text-sm">
                {filteredDocuments.map((doc) => (
                  <tr key={doc.key} className="hover:bg-page/50 transition-colors">
                    <td className="py-3.5 pl-4 pr-3 max-w-[240px]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {renderDocIcon(doc.docType)}
                        <span className="text-xs font-medium text-ink truncate" title={doc.fileName}>
                          {doc.fileName}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <Link
                        to={`/products/${doc.productId}`}
                        className="text-xs font-medium text-ink hover:text-primary transition-colors"
                      >
                        {doc.productName}
                      </Link>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <Badge variant={DOC_BADGE_VARIANT[doc.docType] || 'neutral'}>
                        {doc.typeLabel}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-muted whitespace-nowrap">
                      {formatDocType(doc.contentType)}
                    </td>
                    <td className="py-3.5 px-3 text-xs text-muted whitespace-nowrap tabular-nums">
                      {formatFileSize(doc.size)}
                    </td>
                    <td className="py-3.5 px-3 text-xs text-muted whitespace-nowrap tabular-nums">
                      {formatDateOnly(doc.uploadedAt)}
                    </td>
                    <td className="py-3.5 pl-3 pr-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleViewOrDownload(doc, false)}
                          disabled={busyKey === `${doc.key}-view`}
                          title="Preview"
                          aria-label={`Preview ${doc.fileName}`}
                          className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-mint-pale transition-colors"
                        >
                          <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleViewOrDownload(doc, true)}
                          disabled={busyKey === `${doc.key}-download`}
                          title="Download"
                          aria-label={`Download ${doc.fileName}`}
                          className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-page transition-colors"
                        >
                          <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReplaceTarget(doc);
                            replaceInputRef.current?.click();
                          }}
                          disabled={busyKey === `${doc.key}-replace`}
                          title="Replace"
                          aria-label={`Replace ${doc.fileName}`}
                          className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-page transition-colors"
                        >
                          <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDocToDelete(doc)}
                          title="Delete"
                          aria-label={`Delete ${doc.fileName}`}
                          className="p-1.5 rounded-lg text-muted hover:text-error hover:bg-[#FEF2F2] transition-colors"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="md:hidden divide-y divide-border/70">
            {filteredDocuments.map((doc) => (
              <li key={doc.key} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{doc.fileName}</p>
                    <Link
                      to={`/products/${doc.productId}`}
                      className="text-xs text-primary hover:underline"
                    >
                      {doc.productName}
                    </Link>
                  </div>
                  <Badge variant={DOC_BADGE_VARIANT[doc.docType] || 'neutral'}>
                    {doc.typeLabel}
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-xs text-muted tabular-nums">
                  <span>
                    {formatDocType(doc.contentType)} · {formatFileSize(doc.size)} ·{' '}
                    {formatDateOnly(doc.uploadedAt)}
                  </span>
                </div>
                <div className="flex items-center gap-1 pt-1">
                  <Button variant="secondary" size="sm" leftIcon={Eye} onClick={() => handleViewOrDownload(doc, false)}>
                    Preview
                  </Button>
                  <Button variant="outline" size="sm" leftIcon={Download} onClick={() => handleViewOrDownload(doc, true)}>
                    Download
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setReplaceTarget(doc);
                      replaceInputRef.current?.click();
                    }}
                    aria-label={`Replace ${doc.fileName}`}
                    className="p-2 rounded-lg text-muted hover:text-ink hover:bg-page"
                  >
                    <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDocToDelete(doc)}
                    aria-label={`Delete ${doc.fileName}`}
                    className="p-2 rounded-lg text-muted hover:text-error hover:bg-[#FEF2F2]"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <UploadDocumentModal
        isOpen={uploadModalOpen}
        products={products}
        storageInfo={storageInfo}
        onClose={() => setUploadModalOpen(false)}
        onUploaded={reloadAll}
      />

      <ConfirmDialog
        isOpen={Boolean(docToDelete)}
        title="Delete document?"
        description={`This will permanently remove "${docToDelete?.fileName || ''}" from storage. Your product record will remain unchanged.`}
        confirmLabel="Delete Document"
        cancelLabel="Cancel"
        variant="danger"
        isLoading={Boolean(docToDelete && busyKey === `${docToDelete.key}-delete`)}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDocToDelete(null)}
      />

      <DocumentPreviewModal
        preview={preview}
        onClose={closePreview}
        onDownload={preview ? () => handleViewOrDownload(preview.doc, true) : undefined}
      />
    </div>
  );
}

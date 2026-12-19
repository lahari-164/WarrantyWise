import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '../../components/common/PageHeader';
import { ErrorState } from '../../components/common/ErrorState';
import { Spinner } from '../../components/common/Loader';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { ProductForm } from '../../components/products/ProductForm';
import {
  getProductById,
  removeExtendedWarranty,
  updateProduct,
} from '../../services/productService';
import { deleteProductDocument, uploadProductDocument } from '../../services/documentService';
import { getDashboard } from '../../services/dashboardService';
import { getErrorMessage } from '../../services/api';

const DOC_LABELS = {
  invoice: 'Invoice',
  warranty: 'Original warranty certificate',
  'extended-warranty': 'Extended warranty certificate',
};

export function EditProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [storageInfo, setStorageInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [documentBusy, setDocumentBusy] = useState({});
  const [docToRemove, setDocToRemove] = useState(null);
  const [removeExtOpen, setRemoveExtOpen] = useState(false);
  const [isRemovingExt, setIsRemovingExt] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getProductById(id), getDashboard().catch(() => null)])
      .then(([productResult, dashboardResult]) => {
        if (cancelled) return;
        setProduct(productResult.product);
        setLoadError('');
        if (dashboardResult?.stats?.storage) {
          setStorageInfo(dashboardResult.stats.storage);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setLoadError(getErrorMessage(error, 'Product could not be loaded.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, refreshKey]);

  const reloadProduct = useCallback(() => {
    setLoading(true);
    setLoadError('');
    setRefreshKey((k) => k + 1);
  }, []);

  const handleSubmit = async (payload, selectedFiles) => {
    setIsSubmitting(true);
    setServerError('');
    try {
      // Backend updateProduct preserves existing documents (including extendedWarranty.document)
      await updateProduct(id, payload);

      // If extended warranty was just added for the first time with a certificate selected, upload it now
      if (payload.extendedWarranty && selectedFiles?.['extended-warranty']) {
        try {
          await uploadProductDocument(id, 'extended-warranty', selectedFiles['extended-warranty']);
        } catch (uploadErr) {
          toast.success('Product updated successfully.');
          toast.error(
            `Extended warranty saved, but certificate upload failed: ${getErrorMessage(uploadErr)}`
          );
          reloadProduct();
          setIsSubmitting(false);
          return;
        }
      }

      toast.success('Product updated successfully.');
      navigate(`/products/${id}`, { replace: true });
    } catch (error) {
      setServerError(getErrorMessage(error, 'Failed to update product. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const applyDocUpdate = (prev, type, docValue) => {
    if (type === 'invoice') return { ...prev, invoiceDocument: docValue };
    if (type === 'warranty') return { ...prev, warrantyDocument: docValue };
    if (type === 'extended-warranty' && prev.extendedWarranty) {
      return { ...prev, extendedWarranty: { ...prev.extendedWarranty, document: docValue } };
    }
    return prev;
  };

  const handleReplaceDocument = async (type, file) => {
    setDocumentBusy((prev) => ({ ...prev, [type]: true }));
    try {
      const result = await uploadProductDocument(id, type, file);
      setProduct((prev) => applyDocUpdate(prev, type, result.document));
      if (result.storage) setStorageInfo(result.storage);
      toast.success(`${DOC_LABELS[type]} saved.`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not upload document.'));
    } finally {
      setDocumentBusy((prev) => ({ ...prev, [type]: false }));
    }
  };

  const handleConfirmRemoveDocument = async () => {
    if (!docToRemove) return;
    const type = docToRemove;
    setDocumentBusy((prev) => ({ ...prev, [type]: true }));
    try {
      const result = await deleteProductDocument(id, type);
      setProduct((prev) => applyDocUpdate(prev, type, null));
      if (result.storage) setStorageInfo(result.storage);
      toast.success(`${DOC_LABELS[type]} removed.`);
      setDocToRemove(null);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not remove document.'));
    } finally {
      setDocumentBusy((prev) => ({ ...prev, [type]: false }));
    }
  };

  const handleConfirmRemoveExtended = async () => {
    setIsRemovingExt(true);
    try {
      const result = await removeExtendedWarranty(id);
      setProduct(result.product);
      if (result.storage) setStorageInfo(result.storage);
      toast.success(
        result.deletedCertificate
          ? 'Extended warranty and its certificate removed.'
          : 'Extended warranty removed.'
      );
      setRemoveExtOpen(false);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not remove extended warranty.'));
    } finally {
      setIsRemovingExt(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-surface border border-border rounded-xl py-20 flex flex-col items-center justify-center">
        <Spinner size="lg" />
        <p className="mt-3 text-sm text-muted">Loading product details...</p>
      </div>
    );
  }

  if (loadError || !product) {
    return (
      <div>
        <Link
          to="/products"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink mb-4 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to My Products
        </Link>
        <ErrorState
          title="Product not available"
          message={loadError || 'This product does not exist or you do not have access to it.'}
          onRetry={reloadProduct}
        />
      </div>
    );
  }

  const initialValues = {
    productName: product.productName || '',
    brand: product.brand || '',
    category: product.category || '',
    modelNumber: product.modelNumber || '',
    serialNumber: product.serialNumber || '',
    purchaseDate: product.purchaseDate || '',
    purchasePrice: product.purchasePrice ?? '',
    warrantyDuration: String(product.warrantyDuration ?? 0),
    notes: product.notes || '',
  };

  const initialExtendedWarranty = product.extendedWarranty
    ? {
        provider: product.extendedWarranty.provider || '',
        planName: product.extendedWarranty.planName || '',
        purchaseDate: product.extendedWarranty.purchaseDate || '',
        cost: String(product.extendedWarranty.cost ?? 0),
        coverageStartDate: product.extendedWarranty.coverageStartDate || '',
        coverageEndDate: product.extendedWarranty.coverageEndDate || '',
        policyNumber: product.extendedWarranty.policyNumber || '',
        notes: product.extendedWarranty.notes || '',
      }
    : null;

  return (
    <div>
      <Link
        to={`/products/${id}`}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink mb-3 transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to Product Details
      </Link>

      <PageHeader
        title="Edit Product"
        description={`Update details, extended warranty, and documents for ${product.productName}.`}
      />

      <ProductForm
        key={`${product._id}-${product.extendedWarranty ? 'has-ext' : 'no-ext'}`}
        mode="edit"
        initialValues={initialValues}
        initialExtendedWarranty={initialExtendedWarranty}
        hasSavedExtendedWarranty={Boolean(product.extendedWarranty)}
        existingDocuments={{
          invoice: product.invoiceDocument,
          warranty: product.warrantyDocument,
          'extended-warranty': product.extendedWarranty?.document || null,
        }}
        storageInfo={storageInfo}
        isSubmitting={isSubmitting}
        serverError={serverError}
        documentBusy={documentBusy}
        submitLabel="Save Changes"
        onSubmit={handleSubmit}
        onCancel={() => navigate(`/products/${id}`)}
        onReplaceDocument={handleReplaceDocument}
        onRequestRemoveDocument={(type) => setDocToRemove(type)}
        onRequestRemoveExtendedWarranty={() => setRemoveExtOpen(true)}
      />

      <ConfirmDialog
        isOpen={Boolean(docToRemove)}
        title={`Remove ${DOC_LABELS[docToRemove]?.toLowerCase() || 'document'}?`}
        description="This permanently deletes the file from storage. Your product record and other details will remain unchanged."
        confirmLabel="Remove Document"
        cancelLabel="Cancel"
        variant="danger"
        isLoading={Boolean(docToRemove && documentBusy[docToRemove])}
        onConfirm={handleConfirmRemoveDocument}
        onCancel={() => setDocToRemove(null)}
      />

      <ConfirmDialog
        isOpen={removeExtOpen}
        title="Remove extended warranty?"
        description="This will remove the saved extended warranty details and permanently delete any attached extended warranty certificate from storage. Your product and original manufacturer warranty will not be affected."
        confirmLabel="Remove Extended Warranty"
        cancelLabel="Cancel"
        variant="danger"
        isLoading={isRemovingExt}
        onConfirm={handleConfirmRemoveExtended}
        onCancel={() => setRemoveExtOpen(false)}
      />
    </div>
  );
}

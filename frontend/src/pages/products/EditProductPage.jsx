import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '../../components/common/PageHeader';
import { ErrorState } from '../../components/common/ErrorState';
import { Spinner } from '../../components/common/Loader';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { ProductForm } from '../../components/products/ProductForm';
import { getProductById, updateProduct } from '../../services/productService';
import { deleteProductDocument, uploadProductDocument } from '../../services/documentService';
import { getDashboard } from '../../services/dashboardService';
import { getErrorMessage } from '../../services/api';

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

  const handleSubmit = async (payload) => {
    setIsSubmitting(true);
    setServerError('');
    try {
      // Backend updateProduct only modifies allowlisted fields and preserves existing documents
      await updateProduct(id, payload);
      toast.success('Product updated successfully.');
      navigate(`/products/${id}`, { replace: true });
    } catch (error) {
      setServerError(getErrorMessage(error, 'Failed to update product. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReplaceDocument = async (type, file) => {
    setDocumentBusy((prev) => ({ ...prev, [type]: true }));
    try {
      const result = await uploadProductDocument(id, type, file);
      const field = type === 'invoice' ? 'invoiceDocument' : 'warrantyDocument';
      setProduct((prev) => ({ ...prev, [field]: result.document }));
      if (result.storage) setStorageInfo(result.storage);
      toast.success(
        type === 'invoice' ? 'Invoice document saved.' : 'Warranty certificate saved.'
      );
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
      const field = type === 'invoice' ? 'invoiceDocument' : 'warrantyDocument';
      setProduct((prev) => ({ ...prev, [field]: null }));
      if (result.storage) setStorageInfo(result.storage);
      toast.success(
        type === 'invoice' ? 'Invoice removed.' : 'Warranty certificate removed.'
      );
      setDocToRemove(null);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not remove document.'));
    } finally {
      setDocumentBusy((prev) => ({ ...prev, [type]: false }));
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
        description={`Update details and manage documents for ${product.productName}.`}
      />

      <ProductForm
        mode="edit"
        initialValues={initialValues}
        existingDocuments={{
          invoice: product.invoiceDocument,
          warranty: product.warrantyDocument,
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
      />

      <ConfirmDialog
        isOpen={Boolean(docToRemove)}
        title={`Remove ${docToRemove === 'invoice' ? 'invoice' : 'warranty certificate'}?`}
        description="This permanently deletes the file from storage. Your product record and other details will remain unchanged."
        confirmLabel="Remove Document"
        cancelLabel="Cancel"
        variant="danger"
        isLoading={Boolean(docToRemove && documentBusy[docToRemove])}
        onConfirm={handleConfirmRemoveDocument}
        onCancel={() => setDocToRemove(null)}
      />
    </div>
  );
}

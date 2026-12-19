import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '../../components/common/PageHeader';
import { ProductForm } from '../../components/products/ProductForm';
import { createProduct } from '../../services/productService';
import { uploadProductDocument } from '../../services/documentService';
import { getDashboard } from '../../services/dashboardService';
import { getErrorMessage } from '../../services/api';

export function AddProductPage() {
  const navigate = useNavigate();
  const [storageInfo, setStorageInfo] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getDashboard()
      .then((data) => {
        if (!cancelled && data?.stats?.storage) {
          setStorageInfo(data.stats.storage);
        }
      })
      .catch(() => {
        // Non-blocking: backend still enforces exact limits on upload
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (payload, selectedFiles) => {
    setIsSubmitting(true);
    setServerError('');

    let createdProduct;
    try {
      const result = await createProduct(payload);
      createdProduct = result.product;
    } catch (error) {
      setServerError(getErrorMessage(error, 'Could not add product. Please check your entries.'));
      setIsSubmitting(false);
      return;
    }

    // Upload selected documents after product creation so we have the real product _id
    const uploadQueue = [
      { type: 'invoice', label: 'invoice', file: selectedFiles.invoice },
      { type: 'warranty', label: 'original warranty certificate', file: selectedFiles.warranty },
      {
        type: 'extended-warranty',
        label: 'extended warranty certificate',
        file: payload.extendedWarranty ? selectedFiles['extended-warranty'] : null,
      },
    ].filter((item) => Boolean(item.file));

    const failedUploads = [];
    for (const item of uploadQueue) {
      try {
        await uploadProductDocument(createdProduct._id, item.type, item.file);
      } catch (error) {
        failedUploads.push(`${item.label} (${getErrorMessage(error, 'upload failed')})`);
      }
    }

    setIsSubmitting(false);

    if (failedUploads.length > 0) {
      // Navigate to Edit so the user does not accidentally submit the Add form again and create a duplicate
      toast.success('Product added successfully.');
      toast.error(
        `Some documents could not be uploaded: ${failedUploads.join('; ')}. You can retry below.`,
        { duration: 6000 }
      );
      navigate(`/products/${createdProduct._id}/edit`, { replace: true });
      return;
    }

    toast.success('Product added successfully.');
    navigate(`/products/${createdProduct._id}`, { replace: true });
  };

  return (
    <div>
      <Link
        to="/products"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink mb-3 transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to My Products
      </Link>

      <PageHeader
        title="Add Product"
        description="Register a product to track its warranty coverage, documents, and maintenance."
      />

      <ProductForm
        mode="add"
        storageInfo={storageInfo}
        isSubmitting={isSubmitting}
        serverError={serverError}
        submitLabel="Save Product"
        onSubmit={handleSubmit}
        onCancel={() => navigate('/products')}
      />
    </div>
  );
}

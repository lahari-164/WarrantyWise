import {
  ALLOWED_DOCUMENT_EXTENSIONS,
  DEFAULT_MAX_FILE_SIZE_BYTES,
  MAX_WARRANTY_MONTHS,
  MIN_SUPPORTED_DATE,
  PRODUCT_CATEGORIES,
} from './constants';
import { formatFileSize, parseDateOnlyUTC, todayDateOnlyUTC } from './formatters';

// Mirrors validation rules in backend/utils/validationUtils.js
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HAS_LETTER_AND_NUMBER = /^(?=.*[A-Za-z])(?=.*\d)/;
const UTF8_ENCODER = new TextEncoder();

export function validateName(value) {
  const name = (value || '').trim();
  if (!name) return 'Full name is required';
  if (name.length < 2) return 'Name must be at least 2 characters';
  if (name.length > 60) return 'Name must be at most 60 characters';
  return '';
}

export function validateEmail(value) {
  const email = (value || '').trim().toLowerCase();
  if (!email) return 'Email is required';
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return 'Please enter a valid email address';
  }
  return '';
}

export function validatePassword(value) {
  if (!value) return 'Password is required';
  if (value.length < 8) return 'Password must be at least 8 characters long';
  if (UTF8_ENCODER.encode(value).length > 72) {
    return 'Password must be at most 72 bytes long';
  }
  if (!HAS_LETTER_AND_NUMBER.test(value)) {
    return 'Password must contain at least one letter and one number';
  }
  return '';
}

export function validateConfirmPassword(password, confirmPassword) {
  if (!confirmPassword) return 'Please confirm your password';
  if (password !== confirmPassword) return 'Passwords do not match';
  return '';
}

export function validateProductForm(values) {
  const errors = {};

  const name = (values.productName || '').trim();
  if (!name) errors.productName = 'Product name is required';
  else if (name.length > 100) errors.productName = 'Product name must be at most 100 characters';

  const brand = (values.brand || '').trim();
  if (!brand) errors.brand = 'Brand is required';
  else if (brand.length > 60) errors.brand = 'Brand must be at most 60 characters';

  if (!PRODUCT_CATEGORIES.includes(values.category)) {
    errors.category = 'Please select a valid category';
  }

  if ((values.modelNumber || '').trim().length > 60) {
    errors.modelNumber = 'Model number must be at most 60 characters';
  }

  if ((values.serialNumber || '').trim().length > 60) {
    errors.serialNumber = 'Serial number must be at most 60 characters';
  }

  if (!values.purchaseDate) {
    errors.purchaseDate = 'Purchase date is required';
  } else if (!parseDateOnlyUTC(values.purchaseDate)) {
    errors.purchaseDate = `Enter a valid date on or after ${MIN_SUPPORTED_DATE}`;
  } else if (values.purchaseDate > todayDateOnlyUTC()) {
    errors.purchaseDate = 'Purchase date cannot be in the future';
  }

  const priceRaw =
    values.purchasePrice === null || values.purchasePrice === undefined
      ? ''
      : String(values.purchasePrice).trim();
  if (priceRaw === '') {
    errors.purchasePrice = 'Purchase price is required';
  } else {
    const price = Number(priceRaw);
    if (!Number.isFinite(price) || price < 0 || price > 1_000_000_000) {
      errors.purchasePrice = 'Enter a valid non-negative price';
    }
  }

  const durationRaw =
    values.warrantyDuration === null || values.warrantyDuration === undefined
      ? ''
      : String(values.warrantyDuration).trim();
  if (durationRaw === '') {
    errors.warrantyDuration = 'Warranty duration is required (enter 0 for no warranty)';
  } else {
    const duration = Number(durationRaw);
    if (!Number.isInteger(duration) || duration < 0 || duration > MAX_WARRANTY_MONTHS) {
      errors.warrantyDuration = `Enter a whole number between 0 and ${MAX_WARRANTY_MONTHS} months`;
    }
  }

  if ((values.notes || '').trim().length > 1000) {
    errors.notes = 'Notes must be at most 1000 characters';
  }

  return errors;
}

export function validateDocumentFile(file, maxSizeBytes = DEFAULT_MAX_FILE_SIZE_BYTES) {
  if (!file) return '';
  const name = file.name || '';
  const dotIndex = name.lastIndexOf('.');
  const ext = dotIndex >= 0 ? name.slice(dotIndex).toLowerCase() : '';

  if (!ALLOWED_DOCUMENT_EXTENSIONS.includes(ext)) {
    return 'Unsupported file type. Allowed formats: PDF, JPG, JPEG, PNG.';
  }
  if (file.size === 0) {
    return 'Selected file is empty.';
  }
  if (file.size > maxSizeBytes) {
    return `File is too large. Maximum allowed size is ${formatFileSize(maxSizeBytes)}.`;
  }
  return '';
}

// Mirrors backend/controllers/maintenanceController.js buildMaintenanceData rules
export function validateMaintenanceForm(values, { requireProduct = true } = {}) {
  const errors = {};

  if (requireProduct && !values.productId) {
    errors.productId = 'Please select a product';
  }

  const description = (values.description || '').trim();
  if (!description) {
    errors.description = 'Description is required';
  } else if (description.length > 500) {
    errors.description = 'Description must be at most 500 characters';
  }

  if (!['upcoming', 'completed'].includes(values.status)) {
    errors.status = 'Please select a valid status';
  }

  if (!values.serviceDate) {
    errors.serviceDate = 'Service date is required';
  } else if (!parseDateOnlyUTC(values.serviceDate)) {
    errors.serviceDate = `Enter a valid date on or after ${MIN_SUPPORTED_DATE}`;
  } else if (values.status === 'completed' && values.serviceDate > todayDateOnlyUTC()) {
    errors.serviceDate = 'Completed service cannot have a future date';
  }

  const costRaw =
    values.serviceCost === null || values.serviceCost === undefined
      ? ''
      : String(values.serviceCost).trim();
  if (costRaw !== '') {
    const cost = Number(costRaw);
    if (!Number.isFinite(cost) || cost < 0 || cost > 1_000_000_000) {
      errors.serviceCost = 'Enter a valid non-negative service cost';
    }
  }

  if (values.nextServiceDate) {
    if (!parseDateOnlyUTC(values.nextServiceDate)) {
      errors.nextServiceDate = `Enter a valid date on or after ${MIN_SUPPORTED_DATE}`;
    } else if (values.serviceDate && values.nextServiceDate <= values.serviceDate) {
      errors.nextServiceDate = 'Next service date must be later than the service date';
    }
  }

  return errors;
}

// Mirrors backend/controllers/productController.js buildExtendedWarrantyData rules
export function validateExtendedWarrantyForm(values) {
  const errors = {};

  const provider = (values.provider || '').trim();
  if (!provider) errors.provider = 'Warranty provider is required';
  else if (provider.length > 100) errors.provider = 'Provider must be at most 100 characters';

  if ((values.planName || '').trim().length > 100) {
    errors.planName = 'Plan name must be at most 100 characters';
  }

  if (!values.purchaseDate) {
    errors.purchaseDate = 'Extended warranty purchase date is required';
  } else if (!parseDateOnlyUTC(values.purchaseDate)) {
    errors.purchaseDate = `Enter a valid date on or after ${MIN_SUPPORTED_DATE}`;
  } else if (values.purchaseDate > todayDateOnlyUTC()) {
    errors.purchaseDate = 'Purchase date cannot be in the future';
  }

  const costRaw =
    values.cost === null || values.cost === undefined ? '' : String(values.cost).trim();
  if (costRaw === '') {
    errors.cost = 'Cost is required (enter 0 if free)';
  } else {
    const cost = Number(costRaw);
    if (!Number.isFinite(cost) || cost < 0 || cost > 1_000_000_000) {
      errors.cost = 'Enter a valid non-negative cost';
    }
  }

  if (!values.coverageStartDate) {
    errors.coverageStartDate = 'Coverage start date is required';
  } else if (!parseDateOnlyUTC(values.coverageStartDate)) {
    errors.coverageStartDate = `Enter a valid date on or after ${MIN_SUPPORTED_DATE}`;
  }

  if (!values.coverageEndDate) {
    errors.coverageEndDate = 'Coverage end date is required';
  } else if (!parseDateOnlyUTC(values.coverageEndDate)) {
    errors.coverageEndDate = `Enter a valid date on or after ${MIN_SUPPORTED_DATE}`;
  } else if (values.coverageStartDate && values.coverageEndDate < values.coverageStartDate) {
    errors.coverageEndDate = 'Coverage end date cannot be before the start date';
  }

  if ((values.policyNumber || '').trim().length > 80) {
    errors.policyNumber = 'Policy number must be at most 80 characters';
  }

  if ((values.notes || '').trim().length > 1000) {
    errors.notes = 'Notes must be at most 1000 characters';
  }

  return errors;
}

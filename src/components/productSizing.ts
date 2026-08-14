import { Product } from './store/useStore';

export const standardSizeOptions = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'XXXXL', 'XXXXXL'];

export const kidsAgeOptions = [
  '0-1 year',
  '1-2 years',
  '2-3 years',
  '3-4 years',
  '4-5 years',
  '5-6 years',
  '6-7 years',
  '7-8 years',
  '8-9 years',
  '9-10 years',
  '10-12 years',
  '12-14 years',
];

export function isKidsCategory(category?: string) {
  return category?.toLowerCase() === 'kids';
}

export function getSizeOptions(category?: string) {
  return isKidsCategory(category) ? kidsAgeOptions : standardSizeOptions;
}

export function getSizeLabel(productOrCategory?: Product | string) {
  const category = typeof productOrCategory === 'string' ? productOrCategory : productOrCategory?.category;
  return isKidsCategory(category) ? 'Age' : 'Size';
}

export function getSizeSelectionTitle(productOrCategory?: Product | string) {
  return isKidsCategory(typeof productOrCategory === 'string' ? productOrCategory : productOrCategory?.category)
    ? 'Select Age'
    : 'Select Size';
}

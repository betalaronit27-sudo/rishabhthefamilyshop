import { Product } from './store/useStore';

const apparelWords = [
  'shirt',
  't-shirt',
  'tshirt',
  'jeans',
  'trouser',
  'trousers',
  'pant',
  'pants',
  'shorts',
  'kurta',
  'kurti',
  'dress',
  'frock',
  'top',
  'saree',
  'lehenga',
  'suit',
  'jacket',
  'hoodie',
  'set',
  'skirt',
  'ethnic',
  'chudi',
  'chudidar',
  'nightgown',
];

const categoryWords = ['men', 'mens', 'women', 'womens', 'kids', 'boys', 'girls'];

function titleCase(value: string) {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function getProductType(product: Product) {
  const name = product.name.toLowerCase().replace(/[^a-z0-9-\s]+/g, ' ');
  const words = name.split(/\s+/).filter((word) => word && !categoryWords.includes(word));
  const matchedIndex = words.findIndex((word) => apparelWords.includes(word));

  if (matchedIndex >= 0) {
    const startIndex = Math.max(0, matchedIndex - 2);
    const productTypeWords = words.slice(startIndex, matchedIndex + 1);
    return titleCase(productTypeWords.join(' ').replace('tshirt', 't-shirt'));
  }

  return titleCase(words.slice(0, 3).join(' '));
}

export function getProductTypeKey(type: string) {
  return type
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function productMatchesType(product: Product, type: string) {
  const typeKey = getProductTypeKey(type);
  return !typeKey || getProductTypeKey(getProductType(product)) === typeKey;
}

export function getUniqueProductTypes(products: Product[]) {
  const productTypeMap = new Map<string, string>();

  products.forEach((product) => {
    const type = getProductType(product);
    const key = getProductTypeKey(type);

    if (key && !productTypeMap.has(key)) {
      productTypeMap.set(key, type);
    }
  });

  return Array.from(productTypeMap.values()).slice(0, 12);
}

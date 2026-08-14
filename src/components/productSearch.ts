import { Product } from './store/useStore';

function normalizeSearchText(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function hasSimilarWordMatch(words: string[], query: string) {
  return words.some((word) => {
    if (word.includes(query)) {
      return true;
    }

    if (word.length >= 3 && query.length >= 3 && query.includes(word)) {
      return true;
    }

    return query.length >= 4 && word.length >= 4 && word.slice(0, 4) === query.slice(0, 4);
  });
}

export function productMatchesSearch(product: Product, rawQuery: string) {
  const query = normalizeSearchText(rawQuery);

  if (!query) {
    return true;
  }

  const searchableText = normalizeSearchText([
    product.name,
    product.category,
    product.kidsGender,
    product.description,
    product.material,
    product.color,
    product.fit,
    product.care,
    product.occasion,
    product.sizes?.join(' '),
  ].filter((value): value is string => typeof value === 'string').join(' '));
  const queryParts = query.split(/\s+/).filter(Boolean);
  const productWords = searchableText.split(/\s+/).filter(Boolean);

  return queryParts.every((part) => searchableText.includes(part) || hasSimilarWordMatch(productWords, part));
}

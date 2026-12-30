type ListingSeoInput = {
  title: string;
  description: string;
  price: number | null;
  city: string;
  district: string;
  categoryId: string | number;
  subcategoryId: string | number;
  imageCount: number;
  missingAltCount: number;
  attributes: unknown;
};

export function calculateListingSeoScore(input: ListingSeoInput) {
  let score = 0;
  const titleLength = input.title.trim().length;
  if (titleLength >= 30 && titleLength <= 70) score += 15;
  else if (titleLength >= 10) score += 8;
  const descriptionLength = input.description.trim().length;
  if (descriptionLength >= 180) score += 20;
  else if (descriptionLength >= 80) score += 12;
  if (input.imageCount >= 3) score += 20;
  else if (input.imageCount >= 1) score += 12;
  if (input.categoryId && input.subcategoryId) score += 15;
  if (input.city.trim() && input.district.trim()) score += 10;
  if (input.price !== null) score += 10;
  let attributeCount = 0;
  if (typeof input.attributes === 'object' && input.attributes !== null && !Array.isArray(input.attributes)) {
    attributeCount = Object.values(input.attributes).filter((value) => value !== '' && value != null).length;
  }
  if (attributeCount >= 3) score += 7;
  else if (attributeCount >= 1) score += 4;
  if (input.imageCount > 0 && input.missingAltCount === 0) score += 3;
  score = Math.min(100, score);
  const suggestions: string[] = [];
  if (titleLength < 30) suggestions.push('Add a more descriptive listing title.');
  if (descriptionLength < 180) suggestions.push('Write a fuller description with useful details.');
  if (input.imageCount < 3) suggestions.push('Add at least three clear photos.');
  if (input.missingAltCount > 0) suggestions.push('Add descriptive ALT text to listing photos.');
  if (!input.city.trim() || !input.district.trim()) suggestions.push('Complete the location information.');
  if (input.price === null) suggestions.push('Add an asking price where applicable.');
  if (attributeCount < 3) suggestions.push('Complete category-specific specifications.');
  return { score, suggestions };
}

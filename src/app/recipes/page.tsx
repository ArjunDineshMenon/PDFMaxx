import type { Metadata } from 'next';
import { RecipeBuilder } from '@/components/RecipeBuilder';

export const metadata: Metadata = {
  title: 'Workflow Recipes — PDFMaxx',
  description:
    'Chain multiple PDF, compression, Bates numbering, watermark, OCR, and encryption tools into 1-click offline automation recipes.',
};

export default function RecipesPage() {
  return <RecipeBuilder />;
}

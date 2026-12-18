import type { Metadata } from 'next';
import { ToolDirectory } from '@/components/ToolDirectory';

export const metadata: Metadata = {
  title: 'PDFMaxx Studio — 33 Private PDF & Document Tools',
  description: 'Run all 33 PDF, Office, OCR, Visual Studio, and Workflow Recipe tools locally on your device.',
};

export default function AppStudioPage() {
  return <ToolDirectory />;
}

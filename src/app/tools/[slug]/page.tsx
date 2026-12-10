import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ToolWorkspace } from '@/components/ToolWorkspace';
import { getToolById, TOOLS } from '@/lib/tools-config';

export function generateStaticParams() {
  return TOOLS.map((tool) => ({ slug: tool.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tool = getToolById(slug);
  if (!tool) {
    return { title: 'Tool Not Found — PDFMaxx' };
  }
  return {
    title: `${tool.title} — PDFMaxx`,
    description: tool.desc,
  };
}

export default async function ToolPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tool = getToolById(slug);
  if (!tool) {
    notFound();
  }
  return <ToolWorkspace toolId={tool.id} />;
}

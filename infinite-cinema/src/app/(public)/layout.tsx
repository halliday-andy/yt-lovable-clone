import type { Metadata } from 'next';
import { BRAND } from '@/lib/constants/brand';

export const metadata: Metadata = {
  title: `${BRAND.fullName} - ${BRAND.tagline}`,
  description: BRAND.description,
};

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

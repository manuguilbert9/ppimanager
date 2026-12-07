import type { Metadata } from 'next';
import '@fontsource/pt-sans/400.css';
import '@fontsource/pt-sans/700.css';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { AuthProvider } from '@/hooks/use-auth';

export const metadata: Metadata = {
  title: 'PPIManager',
  description: 'Gérez efficacement les PPI des élèves.',
  icons: {
    icon: '/logo_ppimanager.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body className="font-body antialiased">
        <AuthProvider>
          {children}
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}

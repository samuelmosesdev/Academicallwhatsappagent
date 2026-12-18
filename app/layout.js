import './globals.css';

export const metadata = {
  title: 'Academical WhatsApp Agent',
  description: 'Answer student and aspirant questions on WhatsApp, fast.',
  robots: { index: false, follow: false },
};

export const viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

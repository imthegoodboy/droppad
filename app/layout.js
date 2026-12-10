import { Analytics } from '@vercel/analytics/next';
import { Fredoka, Nunito } from 'next/font/google';
import { DESCRIPTION, HOME, TITLE } from './site';
import './globals.css';

const fredoka = Fredoka({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-title' });
const nunito = Nunito({ subsets: ['latin'], weight: ['400', '600', '700'], variable: '--font-body' });

export const metadata = {
  metadataBase: new URL(HOME),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: 'DropPad',
};

export const viewport = {
  themeColor: '#ffd6e8',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${fredoka.variable} ${nunito.variable}`}>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}

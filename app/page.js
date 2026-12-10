import Home from './home';
import { DESCRIPTION, HOME, TITLE, pageMetadata } from './site';

export const metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, url: `${HOME}/` });

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': `${HOME}/#website`, name: 'DropPad', url: `${HOME}/` },
    {
      '@type': 'WebApplication', '@id': `${HOME}/#app`, name: 'DropPad', url: `${HOME}/`,
      applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', description: DESCRIPTION,
      isPartOf: { '@id': `${HOME}/#website` },
    },
  ],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <Home />
    </>
  );
}

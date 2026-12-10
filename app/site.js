export const HOME = 'https://droppad.space';
export const INFO = 'https://info.droppad.space';
export const TITLE = 'DropPad — Share Text and Files Between Devices';
export const DESCRIPTION = 'DropPad is a public scratchpad for sending text, screenshots, and files between devices in real time. Open it in your browser and send instantly, with no account.';

export const infoPages = {
  about: {
    label: 'About',
    path: '/',
    title: 'About DropPad',
    description: 'DropPad is a shared browser scratchpad for passing text, links, screenshots, and files between devices without signing in.',
    sections: [
      ['A shared scratchpad', 'Open DropPad on your phone and laptop to move a link, a note, or a file between them. Messages on the board appear as they are saved.'],
      ['One public board', 'Everyone who opens DropPad can see the same board. It works best for things you are comfortable sharing publicly.'],
    ],
  },
  'how-to-use': {
    label: 'How to use',
    path: '/how-to-use',
    title: 'How to Send Text and Files with DropPad',
    description: 'Learn how to send messages, drag in files, paste screenshots, and download attachments with DropPad.',
    sections: [
      ['Send a message', 'Open DropPad on both devices. Type into the message box and press Enter or tap Send. Use Shift + Enter to add a line break.'],
      ['Send a file', 'Use the paperclip, drop a file onto the page, or paste a screenshot. You can select several files and send text while they upload. A file appears after its upload finishes.'],
      ['Pick it up on another device', 'Open the same site on your other device. Hover over a message or tap it to see its actions. Use Copy for text or Download to save a file.'],
    ],
  },
  faq: {
    label: 'FAQ',
    path: '/faq',
    title: 'DropPad FAQ',
    description: 'Find answers about accounts, live updates, file uploads, and who can see messages on DropPad.',
    sections: [
      ['Do I need an account?', 'Open DropPad in a browser and you can start sending right away.'],
      ['When will my message appear?', 'Open boards receive saved messages over a live connection. An attachment appears once its upload and registration finish.'],
      ['Which files can I send?', 'DropPad accepts files such as images, videos, PDFs, and ZIP archives. Large uploads depend on the storage provider’s limits and available capacity.'],
      ['Who can see my messages?', 'DropPad is a public board. Anyone who visits can read messages and open or download attachments. Share only items you are comfortable making public.'],
    ],
  },
  privacy: {
    label: 'Privacy',
    path: '/privacy',
    title: 'DropPad Privacy and Public Sharing',
    description: 'See what DropPad stores, how its public board works, and what Vercel Web Analytics measures.',
    sections: [
      ['What you share is public', 'Messages and attachments appear on one shared board. Anyone with the site or file link can access the content. Keep passwords, private documents, and other sensitive information off the board.'],
      ['How content is stored', 'DropPad stores messages, attachment references, and timestamps in Neon Postgres. Vercel Blob stores the files. Messages and attachments remain available until removed.'],
      ['Website analytics', 'DropPad uses Vercel Web Analytics to count page views and understand site usage. The app sends page views without including the contents of your messages or files.'],
    ],
  },
};

export function siteHost(request) {
  const host = request.headers.get('host') || new URL(request.url).host;
  return host.split(':')[0].toLowerCase();
}

export function pageMetadata({ title, description, url }) {
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website', siteName: 'DropPad', locale: 'en_US', title, description, url,
      images: [{ url: `${HOME}/opengraph-image`, width: 1200, height: 630, alt: 'DropPad' }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [`${HOME}/opengraph-image`] },
  };
}

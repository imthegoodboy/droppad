import { notFound } from 'next/navigation';
import Stickers, { MiniHeart } from '../stickers';
import { HOME, INFO, infoPages, pageMetadata } from '../site';
import styles from './info.module.css';

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(infoPages).map((infoPage) => ({ infoPage }));
}

export async function generateMetadata({ params }) {
  const page = infoPages[(await params).infoPage];
  if (!page) notFound();
  return pageMetadata({ ...page, url: `${INFO}${page.path}` });
}

export default async function InfoPage({ params }) {
  const page = infoPages[(await params).infoPage];
  if (!page) notFound();

  return (
    <div className={styles.shell}>
      <Stickers />
      <main className={styles.content}>
        <a className={styles.brand} href={HOME}>droppad <MiniHeart /></a>
        <nav aria-label="Information pages" className={styles.nav}>
          {Object.values(infoPages).map(({ path, label }) => (
            <a key={path} href={`${INFO}${path}`} aria-current={path === page.path ? 'page' : undefined}>{label}</a>
          ))}
        </nav>
        <article className={styles.card}>
          <h1>{page.title}</h1>
          <p>{page.description}</p>
          {page.sections.map(([heading, content]) => (
            <section key={heading}>
              <h2>{heading}</h2>
              <p>{content}</p>
            </section>
          ))}
          <a className={styles.open} href={HOME}>Open DropPad <MiniHeart /></a>
        </article>
      </main>
    </div>
  );
}

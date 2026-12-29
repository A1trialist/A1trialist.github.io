import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { parseBibTeX } from '@/lib/bibtexParser';
import { getBibtexContent } from '@/lib/content';

const SITE_URL = 'https://wang.ly';

function getPapers() {
    return parseBibTeX(getBibtexContent('publications.bib'))
        .filter(publication => publication.paperSlug);
}

function getPaper(slug: string) {
    const publication = getPapers().find(paper => paper.paperSlug === slug);
    if (!publication) notFound();
    return publication;
}

type Props = { params: Promise<{ paper: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
    return getPapers().map(publication => ({ paper: publication.paperSlug! }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { paper } = await params;
    const publication = getPaper(paper);
    const canonical = `${SITE_URL}/papers/${paper}/`;
    const [firstPage, lastPage] = publication.pages?.split(/--|–|-/).map(page => page.trim()) ?? [];
    const other: Record<string, string | string[]> = {};
    // Only advertise verified, published papers with a public abstract to Scholar.
    if (publication.status === 'published' && publication.abstract) {
        other.citation_title = publication.title;
        other.citation_author = publication.authors.map(author => author.name);
        other.citation_publication_date = String(publication.year);
        if (publication.conference) other.citation_conference_title = publication.conference;
        if (publication.publisher) other.citation_publisher = publication.publisher;
        if (firstPage) other.citation_firstpage = firstPage;
        if (lastPage) other.citation_lastpage = lastPage;
        if (publication.isbn) other.citation_isbn = publication.isbn;
        if (publication.doi) other.citation_doi = publication.doi;
        // Scholar requires the PDF to be in the same directory as the abstract.
        if (publication.pdfUrl) {
            const pdf = new URL(publication.pdfUrl, SITE_URL);
            if (pdf.origin === SITE_URL && pdf.pathname.startsWith(`/papers/${paper}/`)) {
                other.citation_pdf_url = pdf.href;
            }
        }
    }

    return {
        title: { absolute: publication.title },
        description: publication.abstract,
        authors: publication.authors.map(author => ({ name: author.name })),
        alternates: { canonical },
        robots: { index: true, follow: true },
        openGraph: {
            type: 'article',
            title: publication.title,
            description: publication.abstract,
            url: canonical,
        },
        other,
    };
}

export default async function PaperPage({ params }: Props) {
    const { paper } = await params;
    const publication = getPaper(paper);
    const authors = publication.authors.map(author => author.name).join(', ');
    const venue = publication.conference || publication.journal;
    const pages = publication.pages?.replace('--', '–');
    const pdf = publication.pdfUrl || publication.url;
    const linkClass = 'inline-flex items-center px-4 py-2 rounded-md text-sm font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-700 hover:bg-accent hover:text-white transition-colors';

    return (
        <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <Link href="/publications/" className="text-sm text-neutral-600 hover:text-accent">
                ← All publications
            </Link>
            <header className="mt-7 border-b border-neutral-200 pb-6">
                <h1 className="text-3xl sm:text-4xl font-serif font-bold text-primary leading-tight mb-4">
                    {publication.title}
                </h1>
                <h3 className="citation_author text-lg font-medium text-neutral-700 leading-relaxed">
                    {authors}
                </h3>
                <p className="mt-3 text-base text-neutral-600">
                    {publication.publisherUrl ? (
                        <a href={publication.publisherUrl} className="hover:text-accent underline decoration-neutral-300 underline-offset-4">
                            {venue}
                        </a>
                    ) : venue}{`, ${publication.year}`}{pages && `, pp. ${pages}`}.
                </p>
                {publication.description && (
                    <p className="mt-2 text-sm font-medium text-accent">{publication.description}</p>
                )}
                {publication.statusNote && (
                    <p className="mt-3 text-sm text-neutral-600">{publication.statusNote}</p>
                )}
                {(pdf || publication.preprint || publication.code) && (
                    <div className="flex flex-wrap gap-3 mt-5">
                        {pdf && <a href={pdf} className={linkClass}>PDF</a>}
                        {publication.preprint && <a href={publication.preprint} className={linkClass}>Preprint</a>}
                        {publication.code && <a href={publication.code} className={linkClass}>Code</a>}
                    </div>
                )}
            </header>
            {publication.abstract && (
                <section className="mt-7" aria-labelledby="abstract-heading">
                    <h2 id="abstract-heading" className="text-xl font-serif font-bold text-primary mb-3">Abstract</h2>
                    <p className="text-base leading-relaxed text-neutral-700">{publication.abstract}</p>
                </section>
            )}
            <section className="mt-8" aria-labelledby="citation-heading">
                <h2 id="citation-heading" className="text-xl font-serif font-bold text-primary mb-3">BibTeX</h2>
                <pre className="text-sm overflow-x-auto whitespace-pre-wrap break-words bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 rounded-lg p-4">
                    {publication.bibtex}
                </pre>
            </section>
        </article>
    );
}

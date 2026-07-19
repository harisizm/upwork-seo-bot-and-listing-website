import Link from 'next/link';
import { notFound } from 'next/navigation';
import { query } from '@/lib/db';
import MarkdownIt from 'markdown-it';
import { restoreNewlines, stripBranding } from '@/lib/utils';

export default async function IndividualProductPage({ id }) {
  let product = null;
  let errorMsg = null;

  try {
    const res = await query(`
      SELECT p.id, p.content, p.created_at, j.job_title, j.niche, j.budget, j.id as job_id
      FROM product p
      JOIN jobs_selected j ON p.job_id = j.id
      WHERE p.id = $1
    `, [id]);

    if (res.rows.length === 0) {
      notFound();
    }
    product = res.rows[0];
  } catch (err) {
    console.error('Failed to load product details:', err);
    errorMsg = err.message;
  }

  if (errorMsg) {
    return (
      <div className="container" style={{ padding: '2rem', textAlign: 'center' }}>
        <h2>⚠️ Failed to retrieve product details</h2>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>{errorMsg}</p>
        <Link href="/products" className="btn btn-secondary" style={{ marginTop: '1.5rem' }}>
          Back to Products
        </Link>
      </div>
    );
  }

  // Compile markdown to safe HTML, stripping branding and restoring newlines first
  const md = new MarkdownIt({ html: true, linkify: true, breaks: true });
  const cleanedContent = restoreNewlines(stripBranding(product.content || ''));
  const htmlContent = md.render(cleanedContent);

  return (
    <div>
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-content">
          <h1 className="hero-title">{product.job_title}</h1>
          <p className="hero-subtitle">Product specifications and codebase blueprints.</p>
        </div>
      </section>

      <div className="container" style={{ paddingTop: '0' }}>
        <Link href="/products" style={{ fontSize: '0.9rem', color: 'var(--accent-primary)', fontWeight: '600', display: 'inline-block', marginBottom: '1.5rem' }}>
          &larr; Back to Products
        </Link>

        <div className="detail-layout">
          {/* Main Content Area */}
          <div className="detail-main">
            <article className="card-content" style={{ padding: '2.5rem' }}>
              <div 
                className="markdown-body" 
                dangerouslySetInnerHTML={{ __html: htmlContent }} 
              />
            </article>
          </div>

          {/* Sidebar Metadata */}
          <aside className="detail-sidebar">
            <div className="sidebar-widget">
              <h3 style={{ marginBottom: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.4rem', fontWeight: '800' }}>
                Product Info
              </h3>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', fontSize: '0.95rem' }}>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Associated Niche</span>
                  <strong>{product.niche || 'Technology'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Lead Budget Value</span>
                  <strong style={{ color: 'var(--accent-primary)' }}>{product.budget || 'Hourly/Contract'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Original Job Lead</span>
                  <Link href={`/jobs?id=${product.job_id}`} style={{ color: 'var(--accent-primary)', fontWeight: '600', textDecoration: 'underline' }}>
                    View Job Lead &rarr;
                  </Link>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Posted On</span>
                  <span>{new Date(product.created_at).toLocaleString()}</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

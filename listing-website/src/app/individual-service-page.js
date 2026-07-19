import Link from 'next/link';
import { notFound } from 'next/navigation';
import { query } from '@/lib/db';
import MarkdownIt from 'markdown-it';
import { restoreNewlines } from '@/lib/utils';

export default async function IndividualServicePage({ id }) {
  let service = null;
  let errorMsg = null;

  try {
    const res = await query(`
      SELECT s.id, s.content, s.created_at, j.job_title, j.niche, j.id as job_id
      FROM services s
      JOIN jobs_selected j ON s.job_id = j.id
      WHERE s.id = $1
    `, [id]);

    if (res.rows.length === 0) {
      notFound();
    }
    service = res.rows[0];
  } catch (err) {
    console.error('Failed to load service details page:', err);
    errorMsg = err.message;
  }

  if (errorMsg) {
    return (
      <div className="container" style={{ padding: '2rem', textAlign: 'center' }}>
        <h2>⚠️ Failed to retrieve service package</h2>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>{errorMsg}</p>
        <Link href="/services" className="btn btn-secondary" style={{ marginTop: '1.5rem' }}>
          Back to Services
        </Link>
      </div>
    );
  }

  // Compile markdown
  const md = new MarkdownIt({ html: true, linkify: true, breaks: true });
  const htmlContent = md.render(restoreNewlines(service.content || ''));

  return (
    <div>
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-content">
          <h1 className="hero-title">{service.job_title}</h1>
          <p className="hero-subtitle">Custom scope of work, pricing tiers, and project milestones.</p>
        </div>
      </section>

      <div className="container" style={{ paddingTop: '0' }}>
        <Link href="/services" style={{ fontSize: '0.9rem', color: 'var(--accent-primary)', fontWeight: '600', display: 'inline-block', marginBottom: '1.5rem' }}>
          &larr; Back to Services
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
                Service Structure
              </h3>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', fontSize: '0.95rem' }}>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Service Category</span>
                  <strong>{service.niche || 'Consulting'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Associated Lead Link</span>
                  <Link href={`/jobs?id=${service.job_id}`} style={{ color: 'var(--accent-primary)', fontWeight: '600', textDecoration: 'underline' }}>
                    View Original Lead &rarr;
                  </Link>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Posted On</span>
                  <span>{new Date(service.created_at).toLocaleString()}</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

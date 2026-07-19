import Link from 'next/link';
import { notFound } from 'next/navigation';
import { query } from '@/lib/db';
import MarkdownIt from 'markdown-it';
import { restoreNewlines } from '@/lib/utils';

export default async function IndividualBlogPage({ id }) {
  let blog = null;
  let errorMsg = null;

  try {
    const res = await query(`
      SELECT b.id, b.content, b.created_at, j.job_title, j.niche, j.id as job_id
      FROM blog b
      JOIN jobs_selected j ON b.job_id = j.id
      WHERE b.id = $1
    `, [id]);

    if (res.rows.length === 0) {
      notFound();
    }
    blog = res.rows[0];
  } catch (err) {
    console.error('Failed to load blog page:', err);
    errorMsg = err.message;
  }

  if (errorMsg) {
    return (
      <div className="container" style={{ padding: '2rem', textAlign: 'center' }}>
        <h2>⚠️ Failed to retrieve blog article</h2>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>{errorMsg}</p>
        <Link href="/blogs" className="btn btn-secondary" style={{ marginTop: '1.5rem' }}>
          Back to Blogs
        </Link>
      </div>
    );
  }

  // Compile markdown
  const md = new MarkdownIt({ html: true, linkify: true, breaks: true });
  const htmlContent = md.render(restoreNewlines(blog.content || ''));

  // Calculate reading time
  const wordCount = blog.content ? blog.content.split(/\s+/).length : 0;
  const readTime = Math.max(1, Math.ceil(wordCount / 200));

  return (
    <div>
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-content">
          <h1 className="hero-title">{blog.job_title}</h1>
          <p className="hero-subtitle">Expert perspectives, niche breakdowns, and technical solutions.</p>
        </div>
      </section>

      <div className="container" style={{ paddingTop: '0' }}>
        <Link href="/blogs" style={{ fontSize: '0.9rem', color: 'var(--accent-primary)', fontWeight: '600', display: 'inline-block', marginBottom: '1.5rem' }}>
          &larr; Back to Blogs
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
                Article Details
              </h3>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', fontSize: '0.95rem' }}>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Target Niche</span>
                  <strong>{blog.niche || 'SEO Copywriting'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Est. Reading Time</span>
                  <strong>⏱️ {readTime} min read</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Original Job Post</span>
                  <Link href={`/jobs?id=${blog.job_id}`} style={{ color: 'var(--accent-primary)', fontWeight: '600', textDecoration: 'underline' }}>
                    View Job Lead &rarr;
                  </Link>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Posted On</span>
                  <span>{new Date(blog.created_at).toLocaleString()}</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

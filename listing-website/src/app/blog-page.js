import Link from 'next/link';
import { query } from '@/lib/db';
import { getSnippet } from '@/lib/utils';

export default async function BlogPageContent({ searchQuery }) {
  let blogs = [];
  let errorMsg = null;

  try {
    let sql = `
      SELECT b.id, b.content, b.created_at, j.job_title, j.niche, j.id as job_id
      FROM blog b
      JOIN jobs_selected j ON b.job_id = j.id
    `;
    let values = [];
    
    if (searchQuery) {
      sql += ` WHERE j.job_title ILIKE $1 OR b.content ILIKE $1`;
      values = [`%${searchQuery}%`];
    }
    
    sql += ` ORDER BY b.created_at DESC`;
    const res = await query(sql, values);
    blogs = res.rows;
  } catch (err) {
    console.error('Failed to load blogs list:', err);
    errorMsg = err.message;
  }

  return (
    <div>
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-content">
          <h1 className="hero-title">BitBash Blog</h1>
          <p className="hero-subtitle">Latest news, tutorials, and insights about automation, web scraping, and development
Stay updated with the latest trends and best practices from our team of experts.</p>
        </div>
      </section>

      <div className="container" style={{ paddingTop: '0' }}>
        {/* Search controls */}
        <section className="card-content" style={{ padding: '1.25rem', marginBottom: '2rem' }}>
          <form method="GET" action="/blogs" style={{ display: 'flex', gap: '0.5rem', width: '100%' }}>
            <input 
              type="text" 
              name="search" 
              placeholder="Search blog posts..." 
              defaultValue={searchQuery}
              className="search-input"
            />
            <button type="submit" className="btn btn-primary" style={{ padding: '0.6rem 1.25rem' }}>
              Search
            </button>
            {searchQuery && (
              <Link href="/blogs" className="btn btn-secondary" style={{ padding: '0.6rem 1.25rem' }}>
                Clear
              </Link>
            )}
          </form>
        </section>

        {errorMsg && (
          <div style={{ padding: '1.5rem', background: 'rgba(239, 68, 68, 0.05)', color: '#b91c1c', borderRadius: '8px', marginBottom: '2rem', border: '1px solid rgba(239, 68, 68, 0.15)' }}>
            <strong>Error querying blog articles:</strong> {errorMsg}
          </div>
        )}

        {blogs.length === 0 ? (
          <div className="card-content" style={{ padding: '3.5rem 2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            <span style={{ fontSize: '3rem', display: 'block', marginBottom: '1rem' }}>✍️</span>
            <h3>No blog posts found.</h3>
            <p style={{ marginTop: '0.5rem' }}>Make sure your campaigns have run successfully and generated blog assets, or seed the database.</p>
          </div>
        ) : (
          <div className="grid-cols-2">
            {blogs.map(blog => (
              <article key={blog.id} className="card-content">
                <span className="card-tag tag-success">{blog.niche || 'SEO Copywriting'}</span>
                <h3 className="card-title">{blog.job_title}</h3>
                <p className="card-description">
                  {getSnippet(blog.content)}
                </p>
                
                <div className="card-footer">
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    posted on: {new Date(blog.created_at).toLocaleDateString()} {new Date(blog.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <Link href={`/blogs?id=${blog.id}`} className="btn btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}>
                    Read Article &rarr;
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

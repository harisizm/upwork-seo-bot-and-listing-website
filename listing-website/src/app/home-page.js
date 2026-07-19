import Link from 'next/link';
import { query } from '@/lib/db';
import { getSnippet } from '@/lib/utils';

export default async function HomePageContent() {
  let stats = { jobs: 0, products: 0, blogs: 0, services: 0 };
  let recentProducts = [];
  let recentBlogs = [];
  let errorMsg = null;

  try {
    // 1. Fetch counts
    const jobsCount = await query('SELECT COUNT(*) FROM jobs_selected');
    const productsCount = await query('SELECT COUNT(*) FROM product');
    const blogsCount = await query('SELECT COUNT(*) FROM blog');
    const servicesCount = await query('SELECT COUNT(*) FROM services');

    stats = {
      jobs: parseInt(jobsCount.rows[0]?.count || '0'),
      products: parseInt(productsCount.rows[0]?.count || '0'),
      blogs: parseInt(blogsCount.rows[0]?.count || '0'),
      services: parseInt(servicesCount.rows[0]?.count || '0'),
    };

    // 2. Fetch 3 latest products
    const productsRes = await query(`
      SELECT p.id, p.content, p.created_at, j.job_title, j.niche
      FROM product p
      JOIN jobs_selected j ON p.job_id = j.id
      ORDER BY p.created_at DESC
      LIMIT 3
    `);
    recentProducts = productsRes.rows;

    // 3. Fetch 3 latest blogs
    const blogsRes = await query(`
      SELECT b.id, b.content, b.created_at, j.job_title, j.niche
      FROM blog b
      JOIN jobs_selected j ON b.job_id = j.id
      ORDER BY b.created_at DESC
      LIMIT 3
    `);
    recentBlogs = blogsRes.rows;

  } catch (err) {
    console.error('Failed to load database stats for dashboard:', err);
    errorMsg = err.message;
  }

  return (
    <div>
      {/* Centered Hero welcome banner with Search Bar */}
      <section className="hero-section">
        <div className="hero-glow-left"></div>
        <div className="hero-glow-right"></div>
        <div className="hero-content">
          <h1 className="hero-title">
            <span style={{ color: 'var(--accent-primary)' }}>Automation</span> & Data <span style={{ color: 'var(--accent-primary)' }}>Scraping</span> Systems — Built Custom or Ready-Made for Real Businesses
          </h1>
          <p className="hero-subtitle" style={{ marginBottom: '1.5rem' }}>
            Explore our product blueprints, SEO blogs, services and active jobs.
          </p>
          <form method="GET" action="/jobs" style={{ display: 'flex', gap: '0.5rem', maxWidth: '600px', margin: '0 auto' }}>
            <input 
              type="text" 
              name="search" 
              placeholder="Search active client job leads..." 
              className="search-input"
              style={{
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
                fontSize: '1rem',
                padding: '0.75rem 1.25rem'
              }}
            />
            <button type="submit" className="btn btn-primary" style={{ padding: '0.75rem 1.5rem', borderRadius: 'var(--radius-sm)' }}>
              Search Jobs
            </button>
          </form>
        </div>
      </section>

      <div className="container" style={{ paddingTop: '0' }}>
        {errorMsg && (
          <div style={{ padding: '1.5rem', background: 'rgba(239, 68, 68, 0.05)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: '8px', color: '#b91c1c', marginBottom: '2rem' }}>
            <h3>⚠️ Database Connection Error</h3>
            <p style={{ marginTop: '0.5rem', fontSize: '0.9rem' }}>
              Could not query database tables. Make sure your database named <strong>listing_website</strong> is running and run the seeding script:
            </p>
            <code style={{ display: 'block', background: 'rgba(0,0,0,0.05)', padding: '0.75rem', borderRadius: '4px', marginTop: '0.75rem', fontSize: '0.85rem', color: '#b91c1c', fontFamily: 'monospace' }}>
              node scripts/seed.js
            </code>
            <p style={{ marginTop: '0.5rem', fontSize: '0.8rem', opacity: 0.8 }}>Error: {errorMsg}</p>
          </div>
        )}

        {/* Stats Counter Bar */}
        <section className="stats-bar">
          <div className="stat-card">
            <div className="stat-icon-wrapper">📊</div>
            <div>
              <div className="stat-number">{stats.jobs}</div>
              <div className="stat-label">Jobs Posted</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon-wrapper">💻</div>
            <div>
              <div className="stat-number">{stats.products}</div>
              <div className="stat-label">Products</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon-wrapper">✍️</div>
            <div>
              <div className="stat-number">{stats.blogs}</div>
              <div className="stat-label">SEO Blogs</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon-wrapper">🛠️</div>
            <div>
              <div className="stat-number">{stats.services}</div>
              <div className="stat-label">Services</div>
            </div>
          </div>
        </section>

        {/* Stacked Recent Products & Recent Blogs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4rem', marginTop: '2rem' }}>

          {/* Recent Products */}
          <section>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2>Latest Products</h2>
              <Link href="/products" className="btn btn-secondary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}>
                View All &rarr;
              </Link>
            </div>
            <div className="grid-cols-3">
              {recentProducts.length === 0 ? (
                <div className="card-content" style={{ gridColumn: 'span 3', padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  No products generated yet.
                </div>
              ) : (
                recentProducts.map(p => (
                  <div key={p.id} className="card-content">
                    <span className="card-tag tag-primary">{p.niche || 'Development'}</span>
                    <h3 className="card-title">{p.job_title}</h3>
                    <p className="card-description">{getSnippet(p.content)}</p>
                    <div className="card-footer">
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        posted on: {new Date(p.created_at).toLocaleDateString()} {new Date(p.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <Link href={`/products?id=${p.id}`} className="btn btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem' }}>
                        Read Spec &rarr;
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Recent Blogs */}
          <section>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2>Recent Blogs</h2>
              <Link href="/blogs" className="btn btn-secondary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}>
                View All &rarr;
              </Link>
            </div>
            <div className="grid-cols-3">
              {recentBlogs.length === 0 ? (
                <div className="card-content" style={{ gridColumn: 'span 3', padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  No blog posts generated yet.
                </div>
              ) : (
                recentBlogs.map(b => (
                  <div key={b.id} className="card-content">
                    <span className="card-tag tag-success">SEO Article</span>
                    <h3 className="card-title">{b.job_title}</h3>
                    <p className="card-description">{getSnippet(b.content)}</p>
                    <div className="card-footer">
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        posted on: {new Date(b.created_at).toLocaleDateString()} {new Date(b.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <Link href={`/blogs?id=${b.id}`} className="btn btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem' }}>
                        Read Post &rarr;
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

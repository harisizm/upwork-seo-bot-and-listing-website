import Link from 'next/link';
import { query } from '@/lib/db';
import { getSnippet } from '@/lib/utils';

export default async function ProductsPageContent() {
  let products = [];
  let errorMsg = null;

  try {
    const res = await query(`
      SELECT p.id, p.content, p.created_at, j.job_title, j.niche, j.id as job_id
      FROM product p
      JOIN jobs_selected j ON p.job_id = j.id
      ORDER BY p.created_at DESC
    `);
    products = res.rows;
  } catch (err) {
    console.error('Failed to load products list:', err);
    errorMsg = err.message;
  }

  return (
    <div>
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-content">
          <h1 className="hero-title"><span style={{ color: 'var(--accent-primary)' }}>Automation</span> & Data <span style={{ color: 'var(--accent-primary)' }}>Products</span> — Built, Deployed, and Proven at Scale</h1>
          <p className="hero-subtitle">Every system below is a real automation or data extraction platform — designed, engineered, and delivered by our in-house team.</p>
        </div>
      </section>

      <div className="container" style={{ paddingTop: '0' }}>
        {errorMsg && (
          <div style={{ padding: '1.5rem', background: 'rgba(239, 68, 68, 0.05)', color: '#b91c1c', borderRadius: '8px', marginBottom: '2rem', border: '1px solid rgba(239, 68, 68, 0.15)' }}>
            <strong>Error querying products:</strong> {errorMsg}
          </div>
        )}

        {products.length === 0 ? (
          <div className="card-content" style={{ padding: '3.5rem 2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            <span style={{ fontSize: '3rem', display: 'block', marginBottom: '1rem' }}>💻</span>
            <h3>No products found.</h3>
            <p style={{ marginTop: '0.5rem' }}>Make sure your scraping campaigns have run successfully and generated content, or seed the database.</p>
          </div>
        ) : (
          <div className="grid-cols-3">
            {products.map(prod => (
              <article key={prod.id} className="card-content">
                <span className="card-tag tag-primary">{prod.niche || 'AI Solution'}</span>
                <h3 className="card-title">{prod.job_title}</h3>
                <p className="card-description">
                  {getSnippet(prod.content)}
                </p>
                
                <div className="card-footer">
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    posted on: {new Date(prod.created_at).toLocaleDateString()} {new Date(prod.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <Link href={`/products?id=${prod.id}`} className="btn btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}>
                    View Details &rarr;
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

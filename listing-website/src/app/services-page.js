import Link from 'next/link';
import { query } from '@/lib/db';
import { getSnippet } from '@/lib/utils';

export default async function ServicesPageContent() {
  let servicesList = [];
  let errorMsg = null;

  try {
    const res = await query(`
      SELECT s.id, s.content, s.created_at, j.job_title, j.niche, j.id as job_id
      FROM services s
      JOIN jobs_selected j ON s.job_id = j.id
      ORDER BY s.created_at DESC
    `);
    servicesList = res.rows;
  } catch (err) {
    console.error('Failed to load services list:', err);
    errorMsg = err.message;
  }

  return (
    <div>
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-content">
          <h1 className="hero-title">All <span style={{ color: 'var(--accent-primary)' }}>Services</span></h1>
          <p className="hero-subtitle">Explore everything we offer — automation systems, data scraping & extraction, bots & integrations, automation infrastructure, and custom requests.</p>
        </div>
      </section>

      <div className="container" style={{ paddingTop: '0' }}>
        {errorMsg && (
          <div style={{ padding: '1.5rem', background: 'rgba(239, 68, 68, 0.05)', color: '#b91c1c', borderRadius: '8px', marginBottom: '2rem', border: '1px solid rgba(239, 68, 68, 0.15)' }}>
            <strong>Error querying service packages:</strong> {errorMsg}
          </div>
        )}

        {servicesList.length === 0 ? (
          <div className="card-content" style={{ padding: '3.5rem 2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            <span style={{ fontSize: '3rem', display: 'block', marginBottom: '1rem' }}>🛠️</span>
            <h3>No service packages found.</h3>
            <p style={{ marginTop: '0.5rem' }}>Make sure your campaigns have run successfully and generated service pages, or seed the database.</p>
          </div>
        ) : (
          <div className="grid-cols-3">
            {servicesList.map(item => (
              <article key={item.id} className="card-content">
                <span className="card-tag tag-primary">{item.niche || 'Professional Services'}</span>
                <h3 className="card-title">{item.job_title}</h3>
                <p className="card-description">
                  {getSnippet(item.content)}
                </p>
                
                <div className="card-footer">
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    posted on: {new Date(item.created_at).toLocaleDateString()} {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <Link href={`/services?id=${item.id}`} className="btn btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}>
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

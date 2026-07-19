import Link from 'next/link';
import { notFound } from 'next/navigation';
import { query } from '@/lib/db';

export default async function IndividualJobPage({ id }) {
  let job = null;
  let linkedAssets = { productId: null, blogId: null, serviceId: null };
  let errorMsg = null;

  try {
    // Fetch job details
    const jobRes = await query('SELECT * FROM jobs_selected WHERE id = $1', [id]);
    if (jobRes.rows.length === 0) {
      notFound();
    }
    job = jobRes.rows[0];

    // Fetch generated assets linked to this job
    const productRes = await query('SELECT id FROM product WHERE job_id = $1', [id]);
    const blogRes = await query('SELECT id FROM blog WHERE job_id = $1', [id]);
    const serviceRes = await query('SELECT id FROM services WHERE job_id = $1', [id]);

    linkedAssets = {
      productId: productRes.rows[0]?.id || null,
      blogId: blogRes.rows[0]?.id || null,
      serviceId: serviceRes.rows[0]?.id || null,
    };

  } catch (err) {
    console.error('Failed to load job details page:', err);
    errorMsg = err.message;
  }

  if (errorMsg) {
    return (
      <div className="container" style={{ padding: '2rem', textAlign: 'center' }}>
        <h2>⚠️ Failed to retrieve job details</h2>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>{errorMsg}</p>
        <Link href="/jobs" className="btn btn-secondary" style={{ marginTop: '1.5rem' }}>
          Back to Job Board
        </Link>
      </div>
    );
  }

  return (
    <div>
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-content">
          <h1 className="hero-title">{job.job_title}</h1>
          <p className="hero-subtitle">Lead details and generated asset associations.</p>
        </div>
      </section>

      <div className="container" style={{ paddingTop: '0' }}>
        <Link href="/jobs" style={{ fontSize: '0.9rem', color: 'var(--accent-primary)', fontWeight: '600', display: 'inline-block', marginBottom: '1.5rem' }}>
          &larr; Back to Job Board
        </Link>

        <div className="detail-layout">
          {/* Main Details Panel */}
          <div className="detail-main">
            <section className="card-content" style={{ padding: '2.5rem', marginBottom: '1.5rem' }}>
              <h2 style={{ marginBottom: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', fontWeight: '800' }}>
                Full Job Description
              </h2>
              <p style={{ whiteSpace: 'pre-wrap', color: 'var(--text-primary)', fontSize: '1.05rem', lineHeight: '1.7' }}>
                {job.job_description}
              </p>
            </section>

            {/* Generated Contents Link Box */}
            <section className="card-content" style={{ padding: '2.5rem' }}>
              <h2 style={{ marginBottom: '0.5rem', fontWeight: '800' }}>Explore more for this job.</h2>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', fontSize: '0.95rem' }}>
                A product that could come alive, A service that we can deliver,a blog post that could go viral based on this client specification:
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1.5rem' }}>

                {/* Product asset */}
                <div className="card-content" style={{ padding: '1.5rem', textAlign: 'center', background: 'var(--bg-secondary)', minHeight: '180px' }}>
                  <span style={{ fontSize: '2.2rem', display: 'block', marginBottom: '0.5rem' }}>💻</span>
                  <strong style={{ display: 'block', marginBottom: '0.75rem' }}>Product Page</strong>
                  {linkedAssets.productId ? (
                    <Link href={`/products?id=${linkedAssets.productId}`} className="btn btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', width: '100%' }}>
                      View Product
                    </Link>
                  ) : (
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Not Available</span>
                  )}
                </div>

                {/* Blog asset */}
                <div className="card-content" style={{ padding: '1.5rem', textAlign: 'center', background: 'var(--bg-secondary)', minHeight: '180px' }}>
                  <span style={{ fontSize: '2.2rem', display: 'block', marginBottom: '0.5rem' }}>✍️</span>
                  <strong style={{ display: 'block', marginBottom: '0.75rem' }}>SEO Blog Post</strong>
                  {linkedAssets.blogId ? (
                    <Link href={`/blogs?id=${linkedAssets.blogId}`} className="btn btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', width: '100%' }}>
                      Read Blog
                    </Link>
                  ) : (
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Not Available</span>
                  )}
                </div>

                {/* Service asset */}
                <div className="card-content" style={{ padding: '1.5rem', textAlign: 'center', background: 'var(--bg-secondary)', minHeight: '180px' }}>
                  <span style={{ fontSize: '2.2rem', display: 'block', marginBottom: '0.5rem' }}>🛠️</span>
                  <strong style={{ display: 'block', marginBottom: '0.75rem' }}>Service Package</strong>
                  {linkedAssets.serviceId ? (
                    <Link href={`/services?id=${linkedAssets.serviceId}`} className="btn btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', width: '100%' }}>
                      View Package
                    </Link>
                  ) : (
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Not Available</span>
                  )}
                </div>

              </div>
            </section>
          </div>

          {/* Sidebar Metadata panel */}
          <aside className="detail-sidebar">
            <div className="sidebar-widget">
              <h3 style={{ marginBottom: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.4rem', fontWeight: '800' }}>
                Lead Information
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', fontSize: '0.95rem' }}>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Target Niche</span>
                  <strong>{job.niche || 'General'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Budget</span>
                  <strong style={{ color: 'var(--accent-primary)' }}>{job.budget || 'Hourly/Contract'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Matching Platform</span>
                  <strong>{job.platform || 'Unknown'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Tool Mapping</span>
                  <strong>{job.tool || 'None'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Campaign Source</span>
                  <code style={{ fontSize: '0.8rem', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', padding: '0.1rem 0.4rem', borderRadius: '4px', fontFamily: 'monospace' }}>{job.campaign_id}</code>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Lead Sync Date</span>
                  <span>{new Date(job.created_at).toLocaleString()}</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

import Link from 'next/link';
import { query } from '@/lib/db';

export default async function JobsPageContent({ filterNiche, searchQuery }) {
  let jobs = [];
  let errorMsg = null;

  try {
    let sql = 'SELECT * FROM jobs_selected';
    let values = [];
    let conditions = [];

    if (filterNiche) {
      conditions.push('niche = $' + (conditions.length + 1));
      values.push(filterNiche);
    }

    if (searchQuery) {
      conditions.push(`(job_title ILIKE $${conditions.length + 1} OR job_description ILIKE $${conditions.length + 1})`);
      values.push(`%${searchQuery}%`);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }
    sql += ' ORDER BY created_at DESC';

    const res = await query(sql, values);
    jobs = res.rows;
  } catch (err) {
    console.error('Failed to load selected jobs list:', err);
    errorMsg = err.message;
  }

  // Get unique niches for filtering dropdown
  let niches = [];
  try {
    const nicheRes = await query("SELECT DISTINCT niche FROM jobs_selected WHERE niche IS NOT NULL AND niche != ''");
     niches = nicheRes.rows.map(r => r.niche);
  } catch (e) {
    console.error('Failed to query distinct niches:', e);
  }

  return (
    <div>
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-content">
          <h1 className="hero-title">Selected Leads & <span style={{ color: 'var(--accent-primary)' }}>Jobs</span> Board</h1>
          <p className="hero-subtitle">A live feed of client request postings flagged as highly viable leads.</p>
        </div>
      </section>

      <div className="container" style={{ paddingTop: '0' }}>
        {/* Filter and Search controls */}
        <section className="card-content" style={{ padding: '1.25rem', marginBottom: '2rem' }}>
          <form method="GET" action="/jobs" className="filters-row" style={{ width: '100%', marginBottom: 0, display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <input 
              type="text" 
              name="search" 
              placeholder="Search jobs..." 
              defaultValue={searchQuery}
              className="search-input"
              style={{ flex: 2, minWidth: '200px' }}
            />
            <select 
              name="niche" 
              className="select-filter" 
              defaultValue={filterNiche}
              style={{ flex: 1, minWidth: '150px' }}
            >
              <option value="">All Niches</option>
              {niches.map(n => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
            <button type="submit" className="btn btn-primary" style={{ padding: '0.6rem 1.25rem' }}>
              Search & Filter
            </button>
            {(filterNiche || searchQuery) && (
              <Link href="/jobs" className="btn btn-secondary" style={{ padding: '0.6rem 1.25rem' }}>
                Clear
              </Link>
            )}
          </form>
        </section>

        {errorMsg && (
          <div style={{ padding: '1.5rem', background: 'rgba(239, 68, 68, 0.05)', color: '#b91c1c', borderRadius: '8px', marginBottom: '2rem', border: '1px solid rgba(239, 68, 68, 0.15)' }}>
            <strong>Error querying selected jobs:</strong> {errorMsg}
          </div>
        )}

        {jobs.length === 0 ? (
          <div className="card-content" style={{ padding: '3.5rem 2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            <span style={{ fontSize: '3rem', display: 'block', marginBottom: '1rem' }}>📋</span>
            <h3>No selected jobs matched your criteria.</h3>
            <p style={{ marginTop: '0.5rem' }}>Verify that you have run the database seed script or synced new campaigns.</p>
          </div>
        ) : (
          <div className="grid-cols-2">
            {jobs.map(job => (
              <article key={job.id} className="card-content">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <span className="card-tag tag-primary">{job.niche || 'Upwork Lead'}</span>
                </div>
                <h3 className="card-title">{job.job_title}</h3>
                <p className="card-description">
                  {job.job_description}
                </p>
                
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
                  <span style={{ fontSize: '0.75rem', background: 'var(--bg-secondary)', padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid var(--border-color)', fontWeight: '600' }}>
                    Platform: <strong style={{ color: 'var(--text-primary)' }}>{job.platform || 'Unknown'}</strong>
                  </span>
                  <span style={{ fontSize: '0.75rem', background: 'var(--bg-secondary)', padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid var(--border-color)', fontWeight: '600' }}>
                    Tool: <strong style={{ color: 'var(--text-primary)' }}>{job.tool || 'None'}</strong>
                  </span>
                  <span style={{ fontSize: '0.75rem', background: 'var(--bg-secondary)', padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid var(--border-color)', fontWeight: '600' }}>
                    Budget: <strong style={{ color: 'var(--accent-primary)' }}>{job.budget || 'N/A'}</strong>
                  </span>
                </div>

                <div className="card-footer">
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    posted on: {new Date(job.created_at).toLocaleDateString()} {new Date(job.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <Link href={`/jobs?id=${job.id}`} className="btn btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}>
                    Open Details &rarr;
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

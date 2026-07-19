import "./globals.css";
import Link from 'next/link';

export const metadata = {
  title: "BitBash | Digital Agency & AI Showcase",
  description: "Explore AI-generated products, blog posts, freelance services, and active job listings.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <header className="navbar">
          <div className="nav-container">
            <Link href="/" className="logo">
              B<span className="logo-dot-i-container">ı<span className="logo-dot-pulse"></span></span>tBash
            </Link>
            <nav className="nav-links">
              <Link href="/products" className="nav-link">
                Products
              </Link>
              <Link href="/services" className="nav-link">
                Services
              </Link>
              <Link href="/blogs" className="nav-link">
                Blogs
              </Link>
              <Link href="/jobs" className="nav-link">
                Jobs
              </Link>
            </nav>
          </div>
        </header>

        <main style={{ flex: 1 }}>
          {children}
        </main>

        <footer className="site-footer">
          <div className="container">
            <div className="footer-top">
              {/* Left Side: Call to Action */}
              <div>
                <h2 className="footer-cta-title">
                  READY TO WORK TOGETHER?<br />
                  {"LET'S MAKE IT HAPPEN."}
                </h2>
                <div className="footer-cta-buttons">
                  <a href="https://wa.me/yournumber" target="_blank" rel="noopener noreferrer" className="footer-btn footer-btn-whatsapp">
                    <span>WHATSAPP</span>
                    <span>&rarr;</span>
                  </a>
                  <a href="https://t.me/yourusername" target="_blank" rel="noopener noreferrer" className="footer-btn footer-btn-telegram">
                    <span>TELEGRAM</span>
                    <span>&rarr;</span>
                  </a>
                  <a href="mailto:info@bitbash.dev" className="footer-btn footer-btn-message">
                    <span>SEND A MESSAGE</span>
                    <span>&rarr;</span>
                  </a>
                </div>
              </div>

              {/* Right Side: Navigation Grid */}
              <div className="footer-links-grid">
                <div>
                  <h3 className="footer-column-title">Services</h3>
                  <ul className="footer-link-list">
                    <li><Link href="/services">SEO Optimization</Link></li>
                    <li><Link href="/services">Web Scraping</Link></li>
                    <li><Link href="/services">SaaS Development</Link></li>
                    <li><Link href="/services">Custom Integration</Link></li>
                  </ul>
                </div>
                <div>
                  <h3 className="footer-column-title">Resources</h3>
                  <ul className="footer-link-list">
                    <li><Link href="/blogs">Blog Posts</Link></li>
                    <li><Link href="/products">Software Products</Link></li>
                    <li><Link href="/jobs">Viable Jobs</Link></li>
                    <li><Link href="/">Overview</Link></li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Bottom Row */}
            <div className="footer-bottom">
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
                <span className="logo" style={{ color: '#ffffff', fontSize: '1.3rem' }}>
                  B<span className="logo-dot-i-container" style={{ color: '#ffffff' }}>ı<span className="logo-dot-pulse"></span></span>tBash
                </span>
                <span>&copy; {new Date().getFullYear()} BitBash. All rights reserved. Developed by Haris Iftikhar.</span>
              </div>

              <div className="footer-bottom-links">
                <Link href="#">Privacy Policy</Link>
                <Link href="#">Terms of Service</Link>
              </div>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}


import React, { useContext, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { categories, freelancers, gigs } from '../../data/sampleMarketplaceData';
import './Home.css';

const Home = () => {
  const { user } = useContext(AuthContext);

  const gigsWithSeller = useMemo(
    () =>
      gigs.map((gig) => ({
        ...gig,
        seller: freelancers.find((f) => f.id === gig.sellerId),
      })),
    []
  );

  return (
    <div className="home-page">
      <section className="hero-section">
        <div className="hero-content">
          <h1 className="hero-title">
            Find the perfect <span className="hero-highlight">freelancer</span> for your business
          </h1>
          <p className="hero-subtitle">
            FreelanceFlow connects you with top talent for design, development, marketing, and more.
          </p>
          <div className="hero-search">
            <input
              type="text"
              className="hero-search-input"
              placeholder="Try &quot;logo design&quot; or &quot;website development&quot;"
            />
            <button className="hero-search-button">Search</button>
          </div>
          <div className="hero-tags">
            <span className="hero-tags-label">Popular:</span>
            {['Logo Design', 'WordPress', 'SEO', 'Social Media'].map((tag) => (
              <button key={tag} className="hero-tag-pill">
                {tag}
              </button>
            ))}
          </div>
          <div className="hero-cta">
            {user ? (
              <Link to="/dashboard" className="hero-primary-btn">
                Go to your dashboard
              </Link>
            ) : (
              <>
                <Link to="/register" className="hero-primary-btn">
                  Join as a freelancer
                </Link>
                <Link to="/login" className="hero-secondary-btn">
                  Sign in
                </Link>
              </>
            )}
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-card">
            <span className="hero-card-label">Top Rated Seller</span>
            <h3>Launch your next project with confidence</h3>
            <p>Verified freelancers, transparent pricing, and built‑in tools to keep you on track.</p>
            <ul>
              <li>Safe payments & invoices</li>
              <li>Time tracking & reports</li>
              <li>Messaging & file sharing</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="categories-section">
        <div className="section-header">
          <h2>Explore popular categories</h2>
          <p>Everything you need to grow your business, in one place.</p>
        </div>
        <div className="categories-grid">
          {categories.map((cat) => (
            <button key={cat} className="category-pill">
              <span className="category-icon">★</span>
              <span>{cat}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="gigs-section">
        <div className="section-header">
          <h2>Popular services</h2>
          <p>Handpicked work from top freelancers on FreelanceFlow.</p>
        </div>
        <div className="gigs-grid">
          {gigsWithSeller.map((gig) => (
            <article
              key={gig.id}
              className="gig-card"
              style={{ background: gig.thumbnailColor || '#f7f7f7' }}
            >
              <div className="gig-card-header">
                <div
                  className="gig-avatar"
                  style={{ background: gig.seller?.avatarColor || '#ccc' }}
                >
                  {gig.seller?.name
                    ?.split(' ')
                    .map((n) => n[0])
                    .join('')
                    .toUpperCase()}
                </div>
                <div className="gig-seller-info">
                  <span className="gig-seller-name">{gig.seller?.name}</span>
                  <span className="gig-seller-meta">
                    {gig.seller?.level} • {gig.seller?.country}
                  </span>
                </div>
              </div>
              <h3 className="gig-title">{gig.title}</h3>
              <div className="gig-meta-row">
                <span className="gig-rating">
                  ★ {gig.rating}{' '}
                  <span className="gig-reviews">({gig.reviews} reviews)</span>
                </span>
                <span className="gig-delivery">{gig.deliveryTime}</span>
              </div>
              <div className="gig-footer">
                <span className="gig-starting-at">Starting at</span>
                <span className="gig-price">${gig.price}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="freelancers-section">
        <div className="section-header">
          <h2>Top freelancers on FreelanceFlow</h2>
          <p>Browse a curated list of high‑performing talent ready to join your team.</p>
        </div>
        <div className="freelancers-grid">
          {freelancers.map((freelancer) => (
            <div key={freelancer.id} className="freelancer-card">
              <div
                className="freelancer-avatar"
                style={{ background: freelancer.avatarColor }}
              >
                {freelancer.name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()}
              </div>
              <div className="freelancer-info">
                <div className="freelancer-name-row">
                  <span className="freelancer-name">{freelancer.name}</span>
                  <span className="freelancer-level">{freelancer.level}</span>
                </div>
                <span className="freelancer-username">@{freelancer.username}</span>
                <span className="freelancer-skill">{freelancer.skill}</span>
                <div className="freelancer-meta-row">
                  <span className="freelancer-rating">
                    ★ {freelancer.rating}{' '}
                    <span className="freelancer-reviews">
                      ({freelancer.reviews} reviews)
                    </span>
                  </span>
                  <span className="freelancer-country">{freelancer.country}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default Home;


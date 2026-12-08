
import React, { useContext, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { categories, freelancers, gigs } from '../../data/sampleMarketplaceData';
import './Home.css';

const Home = () => {
  const { user } = useContext(AuthContext);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedGig, setSelectedGig] = useState(null);
  const servicesSectionRef = useRef(null);

  const gigsWithSeller = useMemo(
    () =>
      gigs.map((gig) => ({
        ...gig,
        seller: freelancers.find((f) => f.id === gig.sellerId),
      })),
    []
  );

  const filteredGigs = useMemo(() => {
    const query = appliedSearch.trim().toLowerCase();
    return gigsWithSeller.filter((gig) => {
      const matchesCategory = !selectedCategory || gig.category === selectedCategory;
      const matchesQuery =
        !query ||
        gig.title.toLowerCase().includes(query) ||
        gig.category.toLowerCase().includes(query) ||
        (gig.seller?.name || '').toLowerCase().includes(query) ||
        (gig.seller?.skill || '').toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });
  }, [gigsWithSeller, appliedSearch, selectedCategory]);

  const filteredFreelancers = useMemo(() => {
    const query = appliedSearch.trim().toLowerCase();
    if (!query && !selectedCategory) return freelancers;
    const cat = selectedCategory.toLowerCase();
    return freelancers.filter((f) => {
      const matchesQuery =
        !query ||
        f.name.toLowerCase().includes(query) ||
        f.skill.toLowerCase().includes(query) ||
        f.username.toLowerCase().includes(query) ||
        gigsWithSeller.some(
          (g) =>
            g.sellerId === f.id &&
            (g.title.toLowerCase().includes(query) || g.category.toLowerCase().includes(query))
        );
      const matchesCategory =
        !cat ||
        f.skill.toLowerCase().includes(cat) ||
        gigsWithSeller.some((g) => g.sellerId === f.id && g.category.toLowerCase() === cat);
      return matchesQuery && matchesCategory;
    });
  }, [appliedSearch, selectedCategory, gigsWithSeller]);

  const scrollToServices = () => {
    servicesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setAppliedSearch(searchInput);
    scrollToServices();
  };

  const handleTagClick = (tag) => {
    setSearchInput(tag);
    setAppliedSearch(tag);
    setSelectedCategory(categories.includes(tag) ? tag : '');
    scrollToServices();
  };

  const handleCategoryClick = (category) => {
    setSelectedCategory((prev) => (prev === category ? '' : category));
    scrollToServices();
  };

  const clearFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setSelectedCategory('');
  };

  const hasActiveFilters = Boolean(appliedSearch.trim() || selectedCategory);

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
          <form className="hero-search" onSubmit={handleSearchSubmit}>
            <input
              type="text"
              className="hero-search-input"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setAppliedSearch(e.target.value);
              }}
              placeholder="Try &quot;logo design&quot; or &quot;website development&quot;"
            />
            <button type="submit" className="hero-search-button">Search</button>
          </form>
          <div className="hero-tags">
            <span className="hero-tags-label">Popular:</span>
            {['Logo Design', 'WordPress', 'SEO', 'Social Media'].map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => handleTagClick(tag)}
                className={`hero-tag-pill ${appliedSearch.toLowerCase() === tag.toLowerCase() ? 'active' : ''}`}
              >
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
            <button
              key={cat}
              type="button"
              onClick={() => handleCategoryClick(cat)}
              className={`category-pill ${selectedCategory === cat ? 'active' : ''}`}
            >
              <span className="category-icon">★</span>
              <span>{cat}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="gigs-section" ref={servicesSectionRef}>
        <div className="section-header section-header-row">
          <div>
            <h2>Popular services</h2>
            <p>Handpicked work from top freelancers on FreelanceFlow.</p>
          </div>
          {hasActiveFilters && (
            <button type="button" onClick={clearFilters} className="clear-filters-btn">
              Clear filters
            </button>
          )}
        </div>
        {filteredGigs.length === 0 ? (
          <div className="empty-filter-state">
            <p>No services matched your filter. Try another keyword or clear filters.</p>
            <button type="button" onClick={clearFilters} className="btn btn-secondary btn-sm">
              Show all services
            </button>
          </div>
        ) : (
          <div className="gigs-grid">
            {filteredGigs.map((gig) => (
              <article
                key={gig.id}
                className="gig-card"
                onClick={() => setSelectedGig(gig)}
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
        )}
      </section>

      <section className="freelancers-section">
        <div className="section-header">
          <h2>Top freelancers on FreelanceFlow</h2>
          <p>Browse a curated list of high‑performing talent ready to join your team.</p>
        </div>
        {filteredFreelancers.length === 0 ? (
          <p className="empty-filter-text">No freelancers matched your filter.</p>
        ) : (
          <div className="freelancers-grid">
            {filteredFreelancers.map((freelancer) => (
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
        )}
      </section>

      {selectedGig && (
        <div className="gig-modal-backdrop" onClick={() => setSelectedGig(null)}>
          <div className="gig-modal" onClick={(e) => e.stopPropagation()}>
            <div className="gig-modal-header">
              <span className="gig-modal-category">{selectedGig.category}</span>
              <button
                type="button"
                className="gig-modal-close"
                onClick={() => setSelectedGig(null)}
                aria-label="Close service preview"
              >
                ×
              </button>
            </div>
            <h3>{selectedGig.title}</h3>
            <p className="gig-modal-seller">
              Offered by <strong>{selectedGig.seller?.name}</strong> ({selectedGig.seller?.level} • {selectedGig.seller?.country})
            </p>
            <div className="gig-modal-stats">
              <span>★ {selectedGig.rating} ({selectedGig.reviews} reviews)</span>
              <span>{selectedGig.deliveryTime}</span>
              <span>Starting at <strong>${selectedGig.price}</strong></span>
            </div>
            <div className="gig-modal-actions">
              <Link to={user ? '/projects' : '/register'} className="hero-primary-btn">
                {user ? 'Manage in Projects' : 'Get Started'}
              </Link>
              <button type="button" className="btn btn-secondary" onClick={() => setSelectedGig(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Home;


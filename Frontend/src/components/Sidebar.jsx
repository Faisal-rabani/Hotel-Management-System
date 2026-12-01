import { Nav } from 'react-bootstrap';
import { NavLink, useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faRightFromBracket, faXmark } from '@fortawesome/free-solid-svg-icons';
import { sidebarItems } from '../data/sidebarItems.js';
import { clearAuthSession } from '../services/auth.js';

function Sidebar({ isOpen, isCollapsed, onClose }) {
  const navigate = useNavigate();

  const handleLogout = () => {
    clearAuthSession('dashboard');
    navigate('/dashboard/login', { replace: true });
  };

  return (
    <aside className={`app-sidebar text-white d-flex flex-column ${isOpen ? 'show' : ''} ${isCollapsed ? 'collapsed' : ''}`}>
      <div
        className="px-4 py-4 border-bottom border-secondary-subtle d-flex align-items-center justify-content-between brand-header-wrapper"
        style={{ height: '93px', boxSizing: 'border-box' }}
      >
        <div className="d-flex align-items-center gap-3">
          <span className="brand-icon d-inline-flex align-items-center justify-content-center rounded-3" style={{ flexShrink: 0 }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </span>
          <div className="brand-text-container">
            <h1 className="h5 mb-0 fw-bold">Hotel Admin</h1>
            <small className="text-white-50">Control Panel</small>
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="btn d-lg-none border-0 p-1 rounded-circle d-flex align-items-center justify-content-center"
            style={{
              color: 'inherit',
              opacity: 0.8,
              width: '32px',
              height: '32px',
              transition: 'all 0.2s ease'
            }}
            aria-label="Close sidebar"
            id="mobile-sidebar-close"
          >
            <FontAwesomeIcon icon={faXmark} style={{ fontSize: '1.2rem' }} />
          </button>
        )}
      </div>

      <Nav className="flex-column gap-1 p-3 sidebar-nav flex-grow-1">
        {sidebarItems.map((item) => (
          <Nav.Link
            key={item.id}
            as={NavLink}
            to={item.path}
            end={item.path === '/dashboard'}
            className="sidebar-link d-flex align-items-center gap-3 rounded-3 px-3 py-2"
          >
            <FontAwesomeIcon icon={item.icon} className="sidebar-icon" />
            <span className="flex-grow-1">{item.label}</span>
          </Nav.Link>
        ))}
      </Nav>

      <div className="p-3 border-top border-secondary-subtle mt-auto">
        <button
          type="button"
          onClick={handleLogout}
          className="sidebar-link btn btn-link text-start w-100 d-flex align-items-center gap-3 rounded-3 px-3 py-2 text-danger text-decoration-none"
        >
          <FontAwesomeIcon icon={faRightFromBracket} className="sidebar-icon" />
          <span className="flex-grow-1">Logout</span>
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;

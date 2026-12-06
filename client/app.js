/**
 * DevCollab Client SPA Framework
 * Pure Vanilla HTML, CSS, & JS Architecture
 * No React/Next.js dependencies. Built for zero compile-time overhead.
 */

// --- Global Application State ---
const state = {
  currentUser: null,
  projects: [],
  exploreProjects: [],
  myProjects: [],
  accessibleProjects: [],
  myApplications: [],
  receivedApplications: [],
  activeProjectDetail: null,
  tasks: [],
  projectTasks: {},
  tasksBoardProjectFilter: 'All',
  activeView: 'landing', // landing, dashboard, explore, projects, project-details, applications, tasks, profile, settings, signin, signup
  activeProjectId: null,
  applicationsTab: 'mine', // mine | received
  applicationsStatusFilter: 'All', // All | Pending | Accepted | Rejected
  isApiAvailable: true,
  notifications: [],
  unreadNotificationCount: 0,
  profileData: null,
  teammates: []
};

const API_BASE_URL = 'http://localhost:4000/api';
const AUTH_SESSION_MARKER_KEY = 'devcollab_session_active';

// --- Shared Helpers ---
function escapeHtml(value) {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getEntityId(entity) {
  if (!entity) return '';
  if (typeof entity === 'string') return entity;
  return String(entity._id || entity.id || '');
}

function isProjectOwner(proj, user = state.currentUser) {
  if (!proj || !user) return false;
  const ownerId = getEntityId(proj.ownerId);
  const userId = getEntityId(user);
  if (ownerId && userId) return ownerId === userId;
  const ownerEmail = typeof proj.ownerId === 'object' ? proj.ownerId?.email : null;
  return Boolean(ownerEmail && user.email && ownerEmail === user.email);
}

function isProjectMember(proj, user = state.currentUser) {
  if (!proj || !user) return false;
  if (isProjectOwner(proj, user)) return true;
  const userId = getEntityId(user);
  return (proj.collaborators || []).some((collab) => getEntityId(collab) === userId);
}

function canDeleteTask(task, proj) {
  if (!task || !state.currentUser) return false;
  const userId = getEntityId(state.currentUser);
  const targetProj = proj || (typeof task.projectId === 'object' ? task.projectId : null);
  if (targetProj && isProjectOwner(targetProj)) return true;
  return getEntityId(task.createdBy) === userId;
}

function getUserApplicationForProject(projectId) {
  const targetId = String(projectId || '');
  if (!targetId) return null;
  return (state.myApplications || []).find((app) => getEntityId(app.projectId) === targetId) || null;
}

function renderApplicationStatusBadge(status) {
  const styles = {
    Pending: 'bg-gold-light text-gold',
    Accepted: 'bg-sage-light text-sage',
    Rejected: 'bg-coral-light text-coral'
  };
  const cls = styles[status] || 'bg-paper text-muted';
  return `<span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full ${cls}">${escapeHtml(status || 'Unknown')}</span>`;
}

function renderTaskPriorityBadge(priority) {
  const cls = priority === 'High'
    ? 'bg-coral-light text-coral'
    : priority === 'Medium'
    ? 'bg-gold-light text-gold'
    : 'bg-sage-light text-sage';
  return `<span class="text-[9px] font-bold px-2 py-0.5 rounded shrink-0 ${cls}">${escapeHtml(priority || 'Medium')}</span>`;
}

function formatTaskDueDate(dueDate, status) {
  if (!dueDate) return null;
  const parsed = new Date(dueDate);
  if (Number.isNaN(parsed.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(parsed);
  due.setHours(0, 0, 0, 0);
  const isOverdue = status !== 'Done' && due < today;
  return {
    label: parsed.toLocaleDateString(),
    isOverdue
  };
}

function groupTasksByStatus(tasksList) {
  const grouped = {
    'To Do': [],
    'In Progress': [],
    'Done': []
  };
  (tasksList || []).forEach((task) => {
    const key = grouped[task.status] ? task.status : 'To Do';
    grouped[key].push(task);
  });
  return grouped;
}

function renderProjectSubNav(activeSection) {
  const tabClass = (key) =>
    activeSection === key
      ? 'px-4 py-1.5 rounded-lg text-xs font-semibold bg-ink text-white shadow-sm'
      : 'px-4 py-1.5 rounded-lg text-xs font-semibold text-muted hover:text-ink transition-colors';

  return `
    <div class="inline-flex flex-wrap items-center gap-1.5 border border-black/[0.06] bg-paper-strong p-1 rounded-xl shadow-premium">
      <a href="#/explore" class="${tabClass('explore')}">Explore Projects</a>
      <a href="#/projects" class="${tabClass('projects')}">My Projects</a>
      <a href="#/applications" class="${tabClass('applications')}">Applications</a>
    </div>
  `;
}

// --- Auth Session Helpers ---
function clearAuthSession() {
  localStorage.removeItem('devcollab_auth_token');
  localStorage.removeItem(AUTH_SESSION_MARKER_KEY);
  sessionStorage.removeItem('devcollab_user');
  sessionStorage.removeItem('devcollab_session_time');
  state.currentUser = null;
  state.projects = [];
  state.exploreProjects = [];
  state.myProjects = [];
  state.accessibleProjects = [];
  state.myApplications = [];
  state.receivedApplications = [];
  state.activeProjectDetail = null;
  state.tasks = [];
  state.projectTasks = {};
  state.tasksBoardProjectFilter = 'All';
  state.isApiAvailable = false;
  if (typeof closeModal === 'function') {
    try {
      closeModal();
    } catch (e) {
      console.warn('closeModal error in clearAuthSession:', e);
    }
  }
}

// --- Safe function call helpers (defined early to avoid scope issues) ---
function safeShowToast(message, type = 'info') {
  try {
    if (typeof showToast === 'function') {
      showToast(message, type);
    } else {
      console.log(`[${type.toUpperCase()}] ${message}`);
    }
  } catch (e) {
    console.warn('Toast error:', e);
  }
}

function safeCloseModal() {
  try {
    if (typeof closeModal === 'function') {
      closeModal();
    }
  } catch (e) {
    console.warn('CloseModal error:', e);
  }
}

function safeNavigate(hash) {
  try {
    if (typeof navigate === 'function') {
      navigate(hash);
    } else {
      window.location.hash = hash;
    }
  } catch (e) {
    console.warn('Navigate error:', e);
  }
}

function safeHandleLogout() {
  try {
    if (typeof handleLogout === 'function') {
      handleLogout();
    } else {
      // Fallback logout
      state.currentUser = null;
      state.isApiAvailable = false;
      window.location.hash = '#/';
    }
  } catch (e) {
    console.warn('Logout error:', e);
  }
}

function safeOpenMobileNavModal() {
  try {
    if (typeof openMobileNavModal === 'function') {
      openMobileNavModal();
    } else {
      console.warn('openMobileNavModal not yet defined');
    }
  } catch (e) {
    console.warn('Mobile nav error:', e);
  }
}

function safeOpenCreateProjectModal() {
  try {
    if (typeof openCreateProjectModal === 'function') {
      openCreateProjectModal();
    } else {
      console.warn('openCreateProjectModal not yet defined');
    }
  } catch (e) {
    console.warn('Create project modal error:', e);
  }
}


// --- Initialization ---
document.addEventListener('DOMContentLoaded', async () => {
  // Routing must be ready before any asynchronous startup work. In particular,
  // an unavailable API must not leave otherwise-valid auth links inert.
  setupGlobalEvents();
  window.addEventListener('hashchange', router);

  // Try to load auth session on startup
  await fetchSession();
  
  // Initialize app state - remove loading screen
  const rootEl = document.getElementById('app-root');
  if (rootEl) rootEl.innerHTML = '';
  
  // Run router initially - use try-catch to handle any startup errors
  try {
    router();
  } catch (err) {
    console.error('Router initialization failed:', err);
    // Fallback: render landing view
    state.activeView = 'landing';
    renderApp();
  }
  
});

// --- API Client helpers ---
async function apiCall(endpoint, options = {}) {
  const { handleUnauthorized = true, headers: requestHeaders = {}, ...fetchOptions } = options;
  try {
    const res = await fetch(`${API_BASE_URL}${endpoint}`, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...requestHeaders
      },
      ...fetchOptions
    });
    
    if (res.status === 401) {
      // Token expired or invalid — clear session and redirect to signin
      clearAuthSession();
      if (typeof safeShowToast === 'function') {
        safeShowToast('Session expired. Please sign in again.', 'warning');
      }
      if (handleUnauthorized) window.location.hash = '#/signin';
      return null;
    }
    
    if (!res.ok) {
      const errorText = await res.text();
      let errorData;
      try {
        errorData = JSON.parse(errorText);
      } catch {
        errorData = { message: errorText || `HTTP error ${res.status}` };
      }
      throw new Error(errorData.message || errorData.error || `HTTP error ${res.status}`);
    }
    
    return await res.json();
  } catch (err) {
    if (err.name === 'TypeError' && err.message.includes('fetch')) {
      // Network error - backend is likely down
      state.isApiAvailable = false;
      console.warn(`Network error reaching API at ${endpoint}`);
    } else {
      console.warn(`API error at ${endpoint}:`, err.message);
    }
    throw err;
  }
}

async function fetchSession() {
  if (!localStorage.getItem(AUTH_SESSION_MARKER_KEY)) {
    state.currentUser = null;
    return;
  }

  try {
    const data = await apiCall('/auth/me');
    if (data && data.success && data.data) {
      state.currentUser = data.data;
      state.isApiAvailable = true;
      try {
        const profileResult = await apiCall('/users/me');
        if (profileResult?.success) {
          state.profileData = profileResult.data;
          state.currentUser = { ...state.currentUser, ...profileResult.data.user };
        }
        const unreadResult = await apiCall('/notifications/unread-count');
        if (unreadResult?.success) state.unreadNotificationCount = Number(unreadResult.data?.count || 0);
      } catch (err) {
        console.warn('Unable to hydrate profile or notification state:', err);
      }
    } else {
      clearAuthSession();
      navigate('#/signin');
    }
  } catch (err) {
    state.currentUser = null;
    state.isApiAvailable = false;
  }
}

// --- Routing Engine ---
function router() {
  try {
    return routeCurrentHash();
  } catch (err) {
    // A rendering error must not break later navigation attempts.
    console.error('Router execution failed:', err);
    return false;
  }
}

function routeCurrentHash() {
  const hash = window.location.hash || '#/';
  
  // Close open modal on page change - use defensive check
  if (typeof closeModal === 'function') {
    try {
      closeModal();
    } catch (e) {
      console.warn('closeModal error:', e);
    }
  }

  // Public / Auth views route check
  if (hash === '#/' || hash === '#') {
    if (state.currentUser) {
      return navigate('#/dashboard');
    }
    state.activeView = 'landing';
  } else if (hash === '#/signin') {
    // Redirect authenticated users away from signin
    if (state.currentUser) {
      return navigate('#/dashboard');
    }
    state.activeView = 'signin';
  } else if (hash === '#/signup') {
    // Redirect authenticated users away from signup
    if (state.currentUser) {
      return navigate('#/dashboard');
    }
    state.activeView = 'signup';
  }
  // Dashboard routes
  else if (hash === '#/dashboard') {
    if (!state.currentUser) return navigate('#/signin');
    state.activeView = 'dashboard';
  } else if (hash === '#/explore') {
    if (!state.currentUser) return navigate('#/signin');
    state.activeView = 'explore';
  } else if (hash === '#/projects') {
    if (!state.currentUser) return navigate('#/signin');
    state.activeView = 'projects';
  } else if (hash.startsWith('#/projects/')) {
    if (!state.currentUser) return navigate('#/signin');
    const parts = hash.split('/');
    const nextProjectId = parts[2];
    if (getEntityId(state.activeProjectDetail) !== String(nextProjectId)) {
      state.activeProjectDetail = null;
    }
    state.activeProjectId = nextProjectId;
    state.activeView = 'project-details';
  } else if (hash === '#/applications') {
    if (!state.currentUser) return navigate('#/signin');
    state.activeView = 'applications';
  } else if (hash === '#/tasks') {
    if (!state.currentUser) return navigate('#/signin');
    state.activeView = 'tasks';
  } else if (hash === '#/team') {
    if (!state.currentUser) return navigate('#/signin');
    state.activeView = 'team';
  } else if (hash === '#/profile') {
    if (!state.currentUser) return navigate('#/signin');
    state.activeView = 'profile';
  } else if (hash === '#/settings') {
    if (!state.currentUser) return navigate('#/signin');
    state.activeView = 'settings';
  } else if (hash === '#/notifications') {
    if (!state.currentUser) return navigate('#/signin');
    state.activeView = 'notifications';
  } else {
    // Keep unknown hashes under normal browser control. This prevents the SPA
    // from claiming links it does not know how to render.
    return false;
  }

  renderApp();
  return true;
}

function navigate(hash) {
  if (!isClientRoute(hash)) return false;
  if (window.location.hash === hash) {
    return router();
  } else {
    window.location.hash = hash;
  }
  // Handle the route immediately as well as through hashchange. This makes
  // navigation reliable even when a browser does not emit hashchange for an
  // equivalent history update.
  return router();
}

function isClientRoute(hash) {
  return hash === '#/' || hash === '#/signin' || hash === '#/signup' ||
    hash === '#/dashboard' || hash === '#/explore' || hash === '#/projects' ||
    hash.startsWith('#/projects/') || hash === '#/applications' ||
    hash === '#/tasks' || hash === '#/team' || hash === '#/profile' ||
    hash === '#/settings' || hash === '#/notifications';
}

// --- Global Click Delegation ---
function setupGlobalEvents() {
  // This is called during startup, but remain idempotent for future boot flows.
  if (document.documentElement.dataset.routerEventsBound === 'true') return;
  document.documentElement.dataset.routerEventsBound = 'true';

  document.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return;
    const targetLink = e.target.closest('a');
    if (!targetLink || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (targetLink.target && targetLink.target !== '_self') return;
    if (targetLink.hasAttribute('download')) return;

    const href = targetLink.getAttribute('href');
    if (!href || !isClientRoute(href)) return;

    // Intercept only after the client router has successfully handled it.
    if (navigate(href)) e.preventDefault();
  });
}

// --- Dynamic Rendering Shell ---
function renderApp() {
  const root = document.getElementById('app-root');
  if (!root) return;

  // Clean root shell
  root.innerHTML = '';

  // Determine Layout wrapper: Public/Landing vs Dashboard
  if (state.activeView === 'landing' || state.activeView === 'signin' || state.activeView === 'signup') {
    // Render Public Layout
    root.appendChild(createPublicHeader());
    
    const main = document.createElement('main');
    main.id = 'app-content';
    main.className = 'flex-1 animate-view-enter';
    main.appendChild(renderActiveView());
    root.appendChild(main);
    
    root.appendChild(createPublicFooter());
  } else {
    // Render Authenticated Dashboard Layout (Sidebar + Main panel with header)
    const dashboardLayout = document.createElement('div');
    dashboardLayout.className = 'flex min-h-screen bg-paper';
    
    // Sidebar
    dashboardLayout.appendChild(createSideNavigation());
    
    // Content Wrapper
    const contentWrapper = document.createElement('div');
    contentWrapper.className = 'flex-1 flex flex-col min-w-0';
    
    // Top Dashboard Header
    contentWrapper.appendChild(createDashboardHeader());
    
    // Active Page Content
    const main = document.createElement('main');
    main.id = 'app-content';
    main.className = 'flex-1 p-6 sm:p-8 md:p-10 animate-view-enter overflow-y-auto max-w-7xl w-full mx-auto';
    main.appendChild(renderActiveView());
    
    contentWrapper.appendChild(main);
    dashboardLayout.appendChild(contentWrapper);
    root.appendChild(dashboardLayout);
  }
}

// --- Layout Creator Functions ---

function createPublicHeader() {
  const header = document.createElement('header');
  header.className = 'sticky top-0 z-40 w-full border-b border-black/[0.04] bg-paper-strong/80 backdrop-blur-md transition-all duration-200';
  header.innerHTML = `
    <div class="mx-auto max-w-6xl h-16 flex items-center justify-between px-6">
      <a href="#/" class="flex items-center gap-2 group">
        <span class="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-ink text-white font-display font-bold text-base transition-transform group-hover:scale-105">D</span>
        <span class="font-display font-bold tracking-tight text-lg text-ink">DevCollab</span>
      </a>
      <nav class="hidden items-center gap-8 text-sm font-medium md:flex">
        <a class="text-muted hover:text-ink transition-colors" href="#workflow">How it works</a>
        <a class="text-muted hover:text-ink transition-colors" href="#/explore">Explore Projects</a>
      </nav>
      <div class="flex items-center gap-3">
        ${state.currentUser ? `
          <a href="#/dashboard" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-all duration-200 hover-lift">Go to Workspace</a>
        ` : `
          <a href="#/signin" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold text-muted hover:text-ink transition-colors">Sign in</a>
          <a href="#/signup" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-all duration-200 hover-lift">Get started</a>
        `}
      </div>
    </div>
  `;
  return header;
}

function createPublicFooter() {
  const footer = document.createElement('footer');
  footer.className = 'bg-paper-strong px-6 py-12 md:py-16 border-t border-black/[0.04] mt-auto';
  footer.innerHTML = `
    <div class="mx-auto max-w-6xl">
      <div class="grid gap-10 sm:grid-cols-2 md:grid-cols-4 lg:gap-12">
        <div class="space-y-4">
          <div class="flex items-center gap-2">
            <span class="inline-flex items-center justify-center w-6.5 h-6.5 rounded bg-ink text-white font-display font-bold text-xs">D</span>
            <span class="font-display font-bold text-sm tracking-tight text-ink">DevCollab</span>
          </div>
          <p class="text-xs leading-5 text-muted max-w-xs">
            A premium network workspace for makers, developers, and designers to discover teams, detail briefs, and ship software.
          </p>
        </div>
        <div>
          <h4 class="text-xs font-bold uppercase tracking-wider text-ink/80 font-display">Product</h4>
          <nav class="mt-4 space-y-2.5 text-xs font-medium">
            <p><a href="#/" class="text-muted hover:text-ink transition-colors">Featured project listings</a></p>
            <p><a href="#/" class="text-muted hover:text-ink transition-colors">Workflow system</a></p>
          </nav>
        </div>
        <div>
          <h4 class="text-xs font-bold uppercase tracking-wider text-ink/80 font-display">Resources</h4>
          <nav class="mt-4 space-y-2.5 text-xs font-medium">
            <p><a href="#" class="text-muted hover:text-ink transition-colors">Documentation</a></p>
            <p><a href="#" class="text-muted hover:text-ink transition-colors">Security protocol</a></p>
          </nav>
        </div>
        <div>
          <h4 class="text-xs font-bold uppercase tracking-wider text-ink/80 font-display">Status</h4>
          <div class="mt-4 flex items-center gap-2">
            <span class="relative flex h-2 w-2">
              <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-sage opacity-75"></span>
              <span class="relative inline-flex rounded-full h-2 w-2 bg-sage"></span>
            </span>
            <span class="text-xs font-medium text-muted">All systems operational</span>
          </div>
        </div>
      </div>
      <div class="border-t border-black/[0.04] pt-6 mt-10 flex flex-col sm:flex-row items-center justify-between gap-4">
        <p class="text-xs text-muted/70">&copy; ${new Date().getFullYear()} DevCollab Inc. Built with craftsmanship.</p>
        <div class="flex gap-4 text-xs font-medium text-muted/70">
          <a href="#" class="hover:text-ink transition-colors">Terms of service</a>
          <span>&middot;</span>
          <a href="#" class="hover:text-ink transition-colors">Privacy policy</a>
        </div>
      </div>
    </div>
  `;
  return footer;
}

function createSideNavigation() {
  const sidebar = document.createElement('aside');
  sidebar.className = 'hidden md:flex md:w-60 md:flex-col border-r border-black/[0.04] bg-paper-strong min-h-screen relative';
  
  const pathname = window.location.hash;
  const isActive = (hashPart) => pathname === hashPart || (hashPart !== '#/dashboard' && pathname.startsWith(hashPart));

  sidebar.innerHTML = `
    <div class="h-16 flex items-center px-6 border-b border-black/[0.04]">
      <a href="#/dashboard" class="flex items-center gap-2.5">
        <span class="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-ink text-white font-display font-bold text-base">D</span>
        <span class="font-display font-bold tracking-tight text-base text-ink">DevCollab</span>
      </a>
    </div>
    
    <div class="flex-1 flex flex-col justify-between py-6 px-4">
      <div class="space-y-6">
        <div>
          <h4 class="mb-3 px-3 text-[10px] font-bold uppercase tracking-widest text-muted/80 font-display">Workspace</h4>
          <nav class="space-y-1">
            <a href="#/dashboard" class="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-150 ${
              isActive('#/dashboard') 
                ? 'bg-paper text-ink shadow-sm' 
                : 'text-muted hover:text-ink hover:bg-paper/40'
            }">
              <span class="w-4 h-4 flex items-center justify-center text-xs opacity-75">${isActive('#/dashboard') ? '📊' : '📈'}</span>
              Dashboard
            </a>
            <a href="#/explore" class="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-150 ${
              isActive('#/explore') 
                ? 'bg-paper text-ink shadow-sm' 
                : 'text-muted hover:text-ink hover:bg-paper/40'
            }">
              <span class="w-4 h-4 flex items-center justify-center text-xs opacity-75">🧭</span>
              Explore Projects
            </a>
            <a href="#/projects" class="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-150 ${
              isActive('#/projects') 
                ? 'bg-paper text-ink shadow-sm' 
                : 'text-muted hover:text-ink hover:bg-paper/40'
            }">
              <span class="w-4 h-4 flex items-center justify-center text-xs opacity-75">${isActive('#/projects') ? '📁' : '📂'}</span>
              My Projects
            </a>
            <a href="#/applications" class="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-150 ${
              isActive('#/applications') 
                ? 'bg-paper text-ink shadow-sm' 
                : 'text-muted hover:text-ink hover:bg-paper/40'
            }">
              <span class="w-4 h-4 flex items-center justify-center text-xs opacity-75">📨</span>
              Applications
            </a>
            <a href="#/tasks" class="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-150 ${
              isActive('#/tasks') 
                ? 'bg-paper text-ink shadow-sm' 
                : 'text-muted hover:text-ink hover:bg-paper/40'
            }">
              <span class="w-4 h-4 flex items-center justify-center text-xs opacity-75">${isActive('#/tasks') ? '✓' : '☐'}</span>
              Tasks Board
            </a>
            <a href="#/team" class="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-150 ${
              isActive('#/team') 
                ? 'bg-paper text-ink shadow-sm' 
                : 'text-muted hover:text-ink hover:bg-paper/40'
            }">
              <span class="w-4 h-4 flex items-center justify-center text-xs opacity-75">👥</span>
              Team
            </a>
          </nav>
        </div>
        
        <div>
          <h4 class="mb-3 px-3 text-[10px] font-bold uppercase tracking-widest text-muted/80 font-display">Account</h4>
          <nav class="space-y-1">
            <a href="#/profile" class="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-150 ${
              isActive('#/profile') 
                ? 'bg-paper text-ink shadow-sm' 
                : 'text-muted hover:text-ink hover:bg-paper/40'
            }">
              <span class="w-4 h-4 flex items-center justify-center text-xs opacity-75">👤</span>
              My Profile
            </a>
            <a href="#/settings" class="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-150 ${
              isActive('#/settings') 
                ? 'bg-paper text-ink shadow-sm' 
                : 'text-muted hover:text-ink hover:bg-paper/40'
            }">
              <span class="w-4 h-4 flex items-center justify-center text-xs opacity-75">⚙️</span>
              Settings
            </a>
            <a href="#/notifications" class="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-150 ${
              isActive('#/notifications') 
                ? 'bg-paper text-ink shadow-sm' 
                : 'text-muted hover:text-ink hover:bg-paper/40'
            }">
              <span class="w-4 h-4 flex items-center justify-center text-xs opacity-75">🔔</span>
              Notifications
              <span id="nav-notification-badge" class="ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded bg-coral-light text-coral ${state.unreadNotificationCount ? '' : 'hidden'}">${state.unreadNotificationCount}</span>
            </a>
          </nav>
        </div>
      </div>
      
      <div class="space-y-3 border-t border-black/[0.04] pt-4">
        <div class="flex items-center justify-between px-3">
          <div class="flex items-center gap-2">
            <div class="w-7 h-7 rounded-full bg-sage-light flex items-center justify-center text-[10px] font-semibold text-sage">
              ${state.currentUser.name ? state.currentUser.name.split(' ').map(n=>n[0]).join('') : 'U'}
            </div>
            <div class="text-left min-w-0">
              <p class="text-[11px] font-semibold text-ink truncate w-24">${escapeHtml(state.currentUser.name || 'User')}</p>
              <p class="text-[9px] text-muted truncate w-24">${escapeHtml(state.currentUser.email || '')}</p>
            </div>
          </div>
          <button id="logout-btn" class="w-6 h-6 flex items-center justify-center rounded hover:bg-paper text-muted hover:text-coral transition-colors" title="Log out">
            <span class="text-xs">🚪</span>
          </button>
        </div>
      </div>
    </div>
  `;
  
  // Attach logout handler
  const logoutBtn = sidebar.querySelector('#logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', safeHandleLogout);
  }

  return sidebar;
}

function createDashboardHeader() {
  const header = document.createElement('header');
  header.className = 'h-16 border-b border-black/[0.04] bg-paper-strong/80 backdrop-blur-md flex items-center justify-between px-6 sticky top-0 z-30';
  header.innerHTML = `
    <div class="flex items-center gap-3 md:gap-0">
      <!-- Mobile Nav Toggle button -->
      <button id="mobile-nav-toggle" class="md:hidden w-8 h-8 flex items-center justify-center rounded border border-black/[0.06] hover:bg-paper">
        <span class="text-xs">☰</span>
      </button>
      
      <div class="relative hidden sm:block">
        <span class="absolute inset-y-0 left-3 flex items-center pointer-events-none opacity-40 text-xs">🔍</span>
        <input 
          type="search" 
          placeholder="Quick search workspace..." 
          class="w-64 pl-8 pr-4 py-1.5 bg-paper/50 border border-black/[0.06] rounded-lg text-xs text-ink placeholder-muted/60 transition-all duration-200 focus:outline-none focus:bg-paper-strong focus:border-ink/20"
        />
      </div>
    </div>
    
    <div class="flex items-center gap-4">
      <div class="flex items-center gap-2">
        <span class="w-1.5 h-1.5 rounded-full bg-sage animate-pulse"></span>
        <span class="text-[10px] font-semibold text-muted/80 tracking-wider uppercase font-display">${state.isApiAvailable ? 'Cloud Connected' : 'Client Sandbox'}</span>
      </div>
    </div>
  `;
  
  const mobToggle = header.querySelector('#mobile-nav-toggle');
  if (mobToggle) {
    mobToggle.addEventListener('click', safeOpenMobileNavModal);
  }
  
  return header;
}

// --- Active View Renderer ---
function renderActiveView() {
  const container = document.createElement('div');
  container.className = 'w-full h-full';

  try {
    switch (state.activeView) {
      case 'landing':
        if (typeof renderLandingView === 'function') container.appendChild(renderLandingView());
        break;
      case 'signin':
        if (typeof renderSigninView === 'function') container.appendChild(renderSigninView());
        break;
      case 'signup':
        if (typeof renderSignupView === 'function') container.appendChild(renderSignupView());
        break;
      case 'dashboard':
        if (typeof renderDashboardView === 'function') container.appendChild(renderDashboardView());
        break;
      case 'explore':
        if (typeof renderExploreProjectsView === 'function') container.appendChild(renderExploreProjectsView());
        break;
      case 'projects':
        if (typeof renderProjectsListView === 'function') container.appendChild(renderProjectsListView());
        break;
      case 'project-details':
        if (typeof renderProjectDetailView === 'function') container.appendChild(renderProjectDetailView());
        break;
      case 'applications':
        if (typeof renderApplicationsView === 'function') container.appendChild(renderApplicationsView());
        break;
      case 'tasks':
        if (typeof renderTasksView === 'function') container.appendChild(renderTasksView());
        break;
      case 'team':
        if (typeof renderTeamView === 'function') container.appendChild(renderTeamView());
        break;
      case 'profile':
        if (typeof renderProfileView === 'function') container.appendChild(renderProfileView());
        break;
      case 'settings':
        if (typeof renderSettingsView === 'function') container.appendChild(renderSettingsView());
        break;
      case 'notifications':
        if (typeof renderNotificationsView === 'function') container.appendChild(renderNotificationsView());
        break;
      default:
        if (typeof renderLandingView === 'function') container.appendChild(renderLandingView());
    }
  } catch (err) {
    console.error('Error rendering view:', err);
    // Fallback: show error message
    const errorDiv = document.createElement('div');
    errorDiv.innerHTML = '<div style="padding: 20px; text-align: center;"><p>Error loading view. Please try again.</p></div>';
    container.appendChild(errorDiv);
  }

  return container;
}

// --- Page Views Implementation ---

function renderLandingView() {
  const div = document.createElement('div');
  div.className = 'relative grid-bg min-h-screen flex flex-col justify-between';
  div.innerHTML = `
    <!-- Hero Banner -->
    <section class="relative px-6 pt-24 pb-16 sm:pt-32 sm:pb-20 lg:pt-36 lg:pb-24">
      <div class="mx-auto max-w-6xl">
        <div class="grid gap-12 lg:grid-cols-[55%_45%] lg:gap-8">
          <div class="flex flex-col justify-center space-y-6">
            <div class="inline-flex self-start items-center gap-2 px-3 py-1 rounded-full border border-black/[0.05] bg-paper-strong/60 backdrop-blur">
              <span class="w-1.5 h-1.5 rounded-full bg-sage animate-pulse"></span>
              <span class="text-[10px] font-bold uppercase tracking-wider text-muted font-display">Now in public beta</span>
            </div>
            
            <h1 class="text-4xl sm:text-5xl lg:text-6xl font-bold font-display leading-[1.1] tracking-tight text-ink">
              Where serious builders find their teams.
            </h1>
            
            <p class="text-base sm:text-lg leading-relaxed text-muted max-w-xl">
              DevCollab transitions you from solo ideation to highly-aligned teams. Draft crystal clear briefs, review verified developer credentials, and construct outstanding software.
            </p>
            
            <div class="flex flex-col sm:flex-row gap-3.5 pt-4">
              <a href="#/signup" class="inline-flex h-11 items-center justify-center rounded-lg px-6 text-sm font-semibold bg-ink text-white hover:bg-black/90 transition-all duration-200 hover-lift">Get Started Now</a>
              <a href="#workflow" class="inline-flex h-11 items-center justify-center rounded-lg px-6 text-sm font-semibold border border-black/[0.06] bg-paper-strong text-ink hover:bg-paper/40 transition-all duration-200">How it works</a>
            </div>
          </div>
          
          <div class="hidden lg:flex items-center justify-end relative">
            <!-- Mock Project Card Preview -->
            <div class="w-full max-w-sm border border-black/[0.04] bg-paper-strong shadow-glow rounded-xl p-6 space-y-6 hover-lift">
              <div class="space-y-1">
                <p class="text-[10px] font-bold uppercase tracking-wider text-gold font-display">Active Brief</p>
                <h3 class="text-lg font-bold font-display text-ink leading-tight">Design system component toolkit</h3>
              </div>
              
              <p class="text-xs leading-relaxed text-muted">
                Constructing a polished component library with design tokens, accessible components, and comprehensive documentation for independent developer teams.
              </p>
              
              <div class="flex flex-wrap gap-1.5">
                <span class="text-[10px] font-semibold px-2 py-1 bg-paper text-ink rounded-md">React</span>
                <span class="text-[10px] font-semibold px-2 py-1 bg-paper text-ink rounded-md">Tailwind</span>
                <span class="text-[10px] font-semibold px-2 py-1 bg-paper text-ink rounded-md">Storybook</span>
              </div>
              
              <div class="border-t border-black/[0.04] pt-4 flex items-center justify-between text-[11px] font-semibold">
                <span class="text-sage flex items-center gap-1.5">
                  <span class="w-1.5 h-1.5 rounded-full bg-sage"></span>
                  Reviewing Applications
                </span>
                <span class="text-muted">3 members</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
    
    <!-- Steps Section -->
    <section id="workflow" class="px-6 py-20 bg-paper-strong border-t border-black/[0.04]">
      <div class="mx-auto max-w-6xl">
        <div class="grid gap-12 lg:grid-cols-[35%_65%] lg:gap-16">
          <div class="space-y-4">
            <p class="text-[10px] font-bold uppercase tracking-widest text-muted font-display">The framework</p>
            <h2 class="text-3xl font-bold font-display text-ink leading-tight">
              Three steps to dynamic collaboration
            </h2>
            <p class="text-sm leading-relaxed text-muted">
              We skip the fluff. DevCollab is optimized for fast alignment, structured scoping, and prompt code deployment.
            </p>
          </div>
          
          <div class="grid gap-8 sm:grid-cols-3">
            <div class="space-y-3.5">
              <div class="w-10 h-10 rounded-lg bg-sage-light flex items-center justify-center text-sage font-display font-bold text-sm">1</div>
              <h3 class="text-base font-bold text-ink font-display">Scope Brief</h3>
              <p class="text-xs leading-relaxed text-muted">
                Create a defined brief stating the technology stack, project parameters, and developer skill requirements.
              </p>
            </div>
            
            <div class="space-y-3.5">
              <div class="w-10 h-10 rounded-lg bg-blue-light flex items-center justify-center text-blue font-display font-bold text-sm">2</div>
              <h3 class="text-base font-bold text-ink font-display">Match & Align</h3>
              <p class="text-xs leading-relaxed text-muted">
                Examine credentials of developers who fit your brief. Align on collaboration guidelines instantly.
              </p>
            </div>
            
            <div class="space-y-3.5">
              <div class="w-10 h-10 rounded-lg bg-coral-light flex items-center justify-center text-coral font-display font-bold text-sm">3</div>
              <h3 class="text-base font-bold text-ink font-display">Ship Product</h3>
              <p class="text-xs leading-relaxed text-muted">
                Approve your team, assign milestones, and initiate coding tasks. Maximize momentum.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Preview Section -->
    <section id="preview-list" class="px-6 py-20 border-t border-black/[0.04]">
      <div class="mx-auto max-w-6xl">
        <div class="mb-12 space-y-3 text-center md:text-left">
          <p class="text-[10px] font-bold uppercase tracking-widest text-muted font-display">Featured Projects</p>
          <h2 class="text-3xl font-bold font-display text-ink leading-tight">Explore active briefs</h2>
          <p class="text-sm leading-relaxed text-muted max-w-xl">
            Thoughtful specifications drawn up by actual creators. Find one aligned with your skillset.
          </p>
        </div>
        
        <div class="grid gap-6 md:grid-cols-3" id="landing-projects-grid">
          <!-- Render dynamic projects previews -->
        </div>
      </div>
    </section>
  `;

  // Fetch / Populate projects to display
  void loadLandingProjects(div).catch((error) => {
    console.error('Unable to render project listings:', error);
    safeShowToast('Unable to load project listings.', 'error');
  });

  return div;
}

async function loadLandingProjects(container) {
  const grid = container.querySelector('#landing-projects-grid');
  if (!grid) return;
  
  let projectsList = [];
  try {
    const res = await apiCall('/projects');
    if (res && res.success) {
      projectsList = res.data.slice(0, 3);
    }
  } catch (err) {
    console.warn('Unable to load project listings:', err);
  }
  
  grid.innerHTML = projectsList.map(proj => {
    const ownerName = proj.ownerId?.name || proj.creator?.name || 'Maker';
    const dateLabel = proj.createdAt ? new Date(proj.createdAt).toLocaleDateString() : 'Recently';
    return `
    <div class="border border-black/[0.04] bg-paper-strong shadow-card rounded-xl p-6 space-y-4 flex flex-col justify-between hover-lift">
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${
            proj.status === 'Open' ? 'bg-sage-light text-sage' : 'bg-gold-light text-gold'
          }">${escapeHtml(proj.status)}</span>
          <span class="text-[10px] text-muted font-medium">${escapeHtml(dateLabel)}</span>
        </div>
        <h3 class="text-base font-bold font-display text-ink tracking-tight">${escapeHtml(proj.title)}</h3>
        <p class="text-xs leading-relaxed text-muted line-clamp-3">${escapeHtml(proj.description)}</p>
      </div>
      
      <div class="space-y-3.5 pt-3 border-t border-black/[0.04]">
        <div class="flex flex-wrap gap-1">
          ${(proj.techStack || []).map(tag => `<span class="text-[9px] font-bold px-2 py-0.5 bg-paper text-ink rounded">${escapeHtml(tag)}</span>`).join('')}
        </div>
        <div class="flex items-center justify-between text-[10px] font-semibold text-muted">
          <span>By ${escapeHtml(ownerName)}</span>
          <a href="#/projects/${proj._id}" class="text-ink hover:underline">Apply ↗</a>
        </div>
      </div>
    </div>
  `;
  }).join('');
}

// --- Sign In Page View ---
function renderSigninView() {
  const div = document.createElement('div');
  div.className = 'min-h-[85vh] flex items-center justify-center px-6 py-12';
  div.innerHTML = `
    <div class="w-full max-w-md border border-black/[0.04] bg-paper-strong shadow-glow rounded-xl p-8 space-y-6">
      <div class="text-center space-y-2">
        <h2 class="text-2xl font-bold font-display text-ink tracking-tight">Welcome back</h2>
        <p class="text-xs text-muted">Enter credentials to access your DevCollab workspace</p>
      </div>
      
      <form id="signin-form" class="space-y-4">
        <div class="space-y-1">
          <label class="block text-xs font-semibold text-ink" for="signin-email">Email Address</label>
          <input 
            type="email" 
            id="signin-email" 
            placeholder="you@domain.com" 
            required 
            class="w-full px-4 py-2.5 bg-paper/30 border border-black/[0.06] rounded-lg text-xs text-ink placeholder-muted/50 transition-all duration-200 focus:outline-none input-premium"
          />
        </div>
        
        <div class="space-y-1">
          <div class="flex items-center justify-between">
            <label class="block text-xs font-semibold text-ink" for="signin-password">Password</label>
            <a href="#" class="text-[10px] font-semibold text-muted hover:text-ink transition-colors">Forgot?</a>
          </div>
          <input 
            type="password" 
            id="signin-password" 
            placeholder="••••••••" 
            required 
            class="w-full px-4 py-2.5 bg-paper/30 border border-black/[0.06] rounded-lg text-xs text-ink placeholder-muted/50 transition-all duration-200 focus:outline-none input-premium"
          />
        </div>
        
        <button type="submit" class="w-full inline-flex h-10 items-center justify-center rounded-lg px-6 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-all duration-200 hover-lift mt-2">
          Sign In
        </button>
      </form>
      
      <p class="text-center text-xs text-muted">
        New to the workspace? <a href="#/signup" class="font-semibold text-ink hover:underline">Create an account</a>
      </p>
    </div>
  `;

  const form = div.querySelector('#signin-form');
  const submitBtn = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const email = div.querySelector('#signin-email').value.trim();
    const password = div.querySelector('#signin-password').value;

    // Validate fields
    if (!email || !password) {
      safeShowToast('Please fill in all required fields', 'error');
      return;
    }

    // Prevent duplicate submission
    if (submitBtn.disabled) return;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in...';
    submitBtn.classList.add('opacity-60', 'cursor-not-allowed');

    try {
      const data = await apiCall('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      
      if (data && data.success && data.data) {
        const { user } = data.data;
        state.currentUser = user;
        state.isApiAvailable = true;
        localStorage.setItem(AUTH_SESSION_MARKER_KEY, 'true');
        safeShowToast('Welcome back! Signed in successfully.', 'success');
        safeNavigate('#/dashboard');
      } else {
        safeShowToast(data?.message || 'Login failed. Please try again.', 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Sign In';
        submitBtn.classList.remove('opacity-60', 'cursor-not-allowed');
      }
    } catch (err) {
      safeShowToast(err.message || 'Could not connect to server. Check your connection.', 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In';
      submitBtn.classList.remove('opacity-60', 'cursor-not-allowed');
    }
  });

  return div;
}

// --- Sign Up Page View ---
function renderSignupView() {
  const div = document.createElement('div');
  div.className = 'min-h-[90vh] flex items-center justify-center px-6 py-12';
  div.innerHTML = `
    <div class="w-full max-w-md border border-black/[0.04] bg-paper-strong shadow-glow rounded-xl p-8 space-y-6">
      <div class="text-center space-y-2">
        <h2 class="text-2xl font-bold font-display text-ink tracking-tight">Create workspace account</h2>
        <p class="text-xs text-muted">Register to search developers and publish briefs</p>
      </div>
      
      <form id="signup-form" class="space-y-4">
        <div class="space-y-1">
          <label class="block text-xs font-semibold text-ink" for="signup-name">Full Name</label>
          <input 
            type="text" 
            id="signup-name" 
            placeholder="John Doe" 
            required 
            class="w-full px-4 py-2.5 bg-paper/30 border border-black/[0.06] rounded-lg text-xs text-ink placeholder-muted/50 transition-all duration-200 focus:outline-none input-premium"
          />
        </div>
        
        <div class="space-y-1">
          <label class="block text-xs font-semibold text-ink" for="signup-email">Email Address</label>
          <input 
            type="email" 
            id="signup-email" 
            placeholder="john@example.com" 
            required 
            class="w-full px-4 py-2.5 bg-paper/30 border border-black/[0.06] rounded-lg text-xs text-ink placeholder-muted/50 transition-all duration-200 focus:outline-none input-premium"
          />
        </div>
        
        <div class="space-y-1">
          <label class="block text-xs font-semibold text-ink" for="signup-password">Password</label>
          <input 
            type="password" 
            id="signup-password" 
            placeholder="Minimum 8 characters" 
            required 
            class="w-full px-4 py-2.5 bg-paper/30 border border-black/[0.06] rounded-lg text-xs text-ink placeholder-muted/50 transition-all duration-200 focus:outline-none input-premium"
          />
        </div>

        <div class="space-y-1">
          <label class="block text-xs font-semibold text-ink" for="signup-bio">Short Bio (Optional)</label>
          <input 
            type="text" 
            id="signup-bio" 
            placeholder="Full-stack engineer, building habit dashboard" 
            class="w-full px-4 py-2.5 bg-paper/30 border border-black/[0.06] rounded-lg text-xs text-ink placeholder-muted/50 transition-all duration-200 focus:outline-none input-premium"
          />
        </div>
        
        <div class="flex items-start gap-2.5 pt-2">
          <input type="checkbox" id="signup-agree" required class="mt-0.5 rounded border-black/[0.1] bg-white cursor-pointer" />
          <label for="signup-agree" class="text-[11px] leading-4 text-muted cursor-pointer">
            I agree to the <a href="#" class="font-semibold text-ink hover:underline">Terms of Service</a> and <a href="#" class="font-semibold text-ink hover:underline">Privacy Policy</a>
          </label>
        </div>
        
        <button type="submit" class="w-full inline-flex h-10 items-center justify-center rounded-lg px-6 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-all duration-200 hover-lift mt-2">
          Create Account
        </button>
      </form>
      
      <p class="text-center text-xs text-muted">
        Already have a profile? <a href="#/signin" class="font-semibold text-ink hover:underline">Sign in</a>
      </p>
    </div>
  `;

  const form = div.querySelector('#signup-form');
  const submitBtn = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = div.querySelector('#signup-name').value.trim();
    const email = div.querySelector('#signup-email').value.trim();
    const password = div.querySelector('#signup-password').value;
    const bio = div.querySelector('#signup-bio').value.trim();

    // Validate required fields
    if (!name || !email || !password) {
      return safeShowToast('Please fill in all required fields (name, email, password)', 'error');
    }

    if (password.length < 8) {
      return safeShowToast('Password must be at least 8 characters long', 'error');
    }

    // Basic email format check
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return safeShowToast('Please enter a valid email address', 'error');
    }

    // Prevent duplicate submission
    if (submitBtn.disabled) return;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating account...';
    submitBtn.classList.add('opacity-60', 'cursor-not-allowed');

    try {
      const data = await apiCall('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, bio })
      });
      
      if (data && data.success && data.data) {
        const { user } = data.data;
        state.currentUser = user;
        state.isApiAvailable = true;
        localStorage.setItem(AUTH_SESSION_MARKER_KEY, 'true');
        safeShowToast('Account created successfully! Welcome to DevCollab.', 'success');
        safeNavigate('#/dashboard');
      } else {
        safeShowToast(data?.message || 'Registration failed. Please try again.', 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create Account';
        submitBtn.classList.remove('opacity-60', 'cursor-not-allowed');
      }
    } catch (err) {
      safeShowToast(err.message || 'Could not connect to server. Check your connection.', 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Create Account';
      submitBtn.classList.remove('opacity-60', 'cursor-not-allowed');
    }
  });

  return div;
}

// --- Authenticated Dashboard View ---
function renderDashboardView() {
  const div = document.createElement('div');
  div.className = 'space-y-8 pb-12';
  
  // Get current hour for context greeting
  const hour = new Date().getHours();
  let greeting = 'Good morning';
  if (hour >= 12 && hour < 17) greeting = 'Good afternoon';
  if (hour >= 17) greeting = 'Good evening';

  div.innerHTML = `
    <!-- Top Welcome & Time Section -->
    <div class="border border-black/[0.04] bg-gradient-to-r from-paper-strong to-paper/30 shadow-card rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
      <div class="space-y-1.5">
        <div class="flex items-center gap-2">
          <span class="text-xl">🌿</span>
          <h1 class="text-2xl font-bold font-display text-ink tracking-tight">${greeting}, ${state.currentUser.name.split(' ')[0]}</h1>
        </div>
        <p class="text-xs text-muted max-w-xl">
          Your DevCollab dashboard is loaded. You are currently connected to the <span class="font-bold text-ink">${state.isApiAvailable ? 'Cloud Database' : 'Client Sandbox'}</span> workspace.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <div class="px-3.5 py-1.5 rounded-lg border border-black/[0.04] bg-white text-xs font-semibold text-ink flex items-center gap-2 shadow-premium">
          <span class="w-1.5 h-1.5 rounded-full bg-sage"></span>
          Workspace Healthy
        </div>
        <div class="px-3.5 py-1.5 rounded-lg border border-black/[0.04] bg-white text-xs font-semibold text-muted shadow-premium">
          ⏰ Local Time: ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>
    </div>

    <!-- Main Grid Layout -->
    <div class="grid gap-8 lg:grid-cols-[65%_35%]">
      
      <!-- LEFT COLUMN: Projects & Activities -->
      <div class="space-y-8">
        
        <!-- Project Summary Cards -->
        <div class="space-y-4">
          <div class="flex items-center justify-between gap-4 flex-wrap">
            <h2 class="text-sm font-bold text-ink uppercase tracking-wider font-display">Active Brief Summaries</h2>
            <div class="flex items-center gap-4">
              <a href="#/explore" class="text-xs font-bold text-muted hover:text-ink transition-colors flex items-center gap-1">
                Explore Projects <span class="text-xxs">↗</span>
              </a>
              <a href="#/projects" class="text-xs font-bold text-muted hover:text-ink transition-colors flex items-center gap-1">
                My Projects <span class="text-xxs">↗</span>
              </a>
            </div>
          </div>
          
          <div class="grid gap-4 sm:grid-cols-2" id="dash-projects-grid">
            <!-- Dynamically populated projects summary cards -->
            <div class="col-span-full py-8 text-center text-xs text-muted animate-pulse border border-black/[0.04] bg-white rounded-xl">
              Loading active project briefs...
            </div>
          </div>
        </div>

        <!-- Unified Logs Section (Tab switcher) -->
        <div class="border border-black/[0.04] bg-paper-strong shadow-card rounded-2xl overflow-hidden">
          <!-- Tab Headers -->
          <div class="flex items-center justify-between border-b border-black/[0.04] px-6 bg-paper/20">
            <div class="flex">
              <button id="tab-activity-btn" class="px-5 py-4 border-b-2 border-ink text-xs font-bold text-ink font-display uppercase tracking-wide focus:outline-none transition-all duration-200">
                Workspace Activity
              </button>
              <button id="tab-commits-btn" class="px-5 py-4 border-b-2 border-transparent text-xs font-bold text-muted hover:text-ink font-display uppercase tracking-wide focus:outline-none transition-all duration-200">
                Git Commits
              </button>
            </div>
            <div class="px-4">
              <span class="w-2 h-2 inline-block rounded-full bg-sage animate-ping"></span>
            </div>
          </div>

          <!-- Tab Contents -->
          <div class="p-6">
            <!-- Activity Timeline View -->
            <div id="tab-activity-content" class="space-y-6">
              <div class="relative pl-6 border-l border-black/[0.06] space-y-6" id="dashboard-activity-timeline">
                <!-- Populated dynamically -->
              </div>
            </div>

            <!-- Git Commits View -->
            <div id="tab-commits-content" class="hidden space-y-4">
              <div class="divide-y divide-black/[0.03]" id="dashboard-git-commits">
                <!-- Populated dynamically -->
              </div>
            </div>
          </div>
        </div>

      </div>

      <!-- RIGHT COLUMN: Actions, Members, Deadlines -->
      <div class="space-y-8">
        
        <!-- Quick Actions Hub -->
        <div class="border border-black/[0.04] bg-paper-strong shadow-card rounded-2xl p-6 space-y-4">
          <h3 class="text-xs font-bold text-ink font-display uppercase tracking-wider">Quick Actions</h3>
          <div class="grid gap-3 grid-cols-2">
            <button id="dash-publish-btn" class="flex flex-col items-center justify-center p-4 border border-black/[0.04] bg-paper/20 hover:bg-paper/55 rounded-xl hover-lift text-center space-y-2">
              <span class="text-lg">📁</span>
              <span class="text-xs font-bold text-ink">Publish Brief</span>
            </button>
            <button id="dash-newtask-btn" class="flex flex-col items-center justify-center p-4 border border-black/[0.04] bg-paper/20 hover:bg-paper/55 rounded-xl hover-lift text-center space-y-2">
              <span class="text-lg">✓</span>
              <span class="text-xs font-bold text-ink">Add Task</span>
            </button>
            <a href="#/explore" class="flex flex-col items-center justify-center p-4 border border-black/[0.04] bg-paper/20 hover:bg-paper/55 rounded-xl hover-lift text-center space-y-2">
              <span class="text-lg">🧭</span>
              <span class="text-xs font-bold text-ink">Explore Briefs</span>
            </a>
            <a href="#/applications" class="flex flex-col items-center justify-center p-4 border border-black/[0.04] bg-paper/20 hover:bg-paper/55 rounded-xl hover-lift text-center space-y-2">
              <span class="text-lg">📨</span>
              <span class="text-xs font-bold text-ink">Applications</span>
            </a>
          </div>
        </div>

        <!-- Workspace Notifications Alerts -->
        <div id="dash-notifications-panel" class="border border-black/[0.04] bg-paper-strong shadow-card rounded-2xl p-6 space-y-4">
          <div class="flex items-center justify-between border-b border-black/[0.04] pb-3">
            <h3 class="text-xs font-bold text-ink font-display uppercase tracking-wider">Workspace Alerts</h3>
            <span id="notif-badge" class="px-1.5 py-0.5 text-[9px] font-bold bg-coral-light text-coral rounded-md">0 New</span>
          </div>
          <div class="space-y-3" id="dashboard-notifications-list">
            <div class="py-4 text-center text-[10px] text-muted animate-pulse">Loading workspace alerts...</div>
          </div>
        </div>

        <!-- Active Team Members -->
        <div class="border border-black/[0.04] bg-paper-strong shadow-card rounded-2xl p-6 space-y-4">
          <h3 class="text-xs font-bold text-ink font-display uppercase tracking-wider">Project Collaborators</h3>
          <div class="space-y-3.5" id="dashboard-members-list">
            <div class="py-4 text-center text-[10px] text-muted animate-pulse">Loading collaborators...</div>
          </div>
        </div>

        <!-- Upcoming Deadlines -->
        <div class="border border-black/[0.04] bg-paper-strong shadow-card rounded-2xl p-6 space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="text-xs font-bold text-ink font-display uppercase tracking-wider">Upcoming Deadlines</h3>
            <a href="#/tasks" class="text-[10px] font-bold text-muted hover:text-ink">Tasks Board</a>
          </div>
          <div class="space-y-3" id="dashboard-deadlines-list">
            <div class="py-4 text-center text-[10px] text-muted animate-pulse">Loading deadlines...</div>
          </div>
        </div>

      </div>

    </div>
  `;

  // Hydrate dashboard components dynamically
  void hydrateDashboard(div).catch((error) => {
    console.error('Unable to load dashboard data:', error);
    safeShowToast('Unable to load dashboard data.', 'error');
  });

  // Wire up tabs switcher
  const tabActivityBtn = div.querySelector('#tab-activity-btn');
  const tabCommitsBtn = div.querySelector('#tab-commits-btn');
  const tabActivityContent = div.querySelector('#tab-activity-content');
  const tabCommitsContent = div.querySelector('#tab-commits-content');

  tabActivityBtn.addEventListener('click', () => {
    tabActivityBtn.className = 'px-5 py-4 border-b-2 border-ink text-xs font-bold text-ink font-display uppercase tracking-wide focus:outline-none transition-all duration-200';
    tabCommitsBtn.className = 'px-5 py-4 border-b-2 border-transparent text-xs font-bold text-muted hover:text-ink font-display uppercase tracking-wide focus:outline-none transition-all duration-200';
    tabActivityContent.classList.remove('hidden');
    tabCommitsContent.classList.add('hidden');
  });

  tabCommitsBtn.addEventListener('click', () => {
    tabCommitsBtn.className = 'px-5 py-4 border-b-2 border-ink text-xs font-bold text-ink font-display uppercase tracking-wide focus:outline-none transition-all duration-200';
    tabActivityBtn.className = 'px-5 py-4 border-b-2 border-transparent text-xs font-bold text-muted hover:text-ink font-display uppercase tracking-wide focus:outline-none transition-all duration-200';
    tabCommitsContent.classList.remove('hidden');
    tabActivityContent.classList.add('hidden');
  });

  // Action listeners
  div.querySelector('#dash-publish-btn').addEventListener('click', safeOpenCreateProjectModal);
  div.querySelector('#dash-newtask-btn').addEventListener('click', () => {
    try {
      if (typeof openCreateTaskModal === 'function') {
        openCreateTaskModal();
      }
    } catch (e) {
      console.warn('Create task modal error:', e);
    }
  });

  return div;
}

async function hydrateDashboard(container) {
  const projectsGrid = container.querySelector('#dash-projects-grid');
  const timelineNode = container.querySelector('#dashboard-activity-timeline');
  if (projectsGrid) projectsGrid.innerHTML = '<div class="col-span-full py-8 text-center text-xs text-muted animate-pulse border border-black/[0.04] bg-white rounded-xl">Loading active project briefs...</div>';
  if (timelineNode) timelineNode.innerHTML = '<div class="py-6 text-center text-xs text-muted animate-pulse">Loading workspace activity...</div>';

  let projectsList = [];
  let receivedApplications = [];
  let myApplications = [];
  let tasksList = [];
  const [projectsResult, receivedResult, mineResult, tasksResult] = await Promise.allSettled([
    apiCall('/projects/mine'),
    apiCall('/applications/received'),
    apiCall('/applications/mine'),
    apiCall('/tasks')
  ]);

  if (projectsResult.status === 'fulfilled' && projectsResult.value?.success) {
    projectsList = Array.isArray(projectsResult.value.data) ? projectsResult.value.data : [];
  } else if (projectsResult.status === 'rejected') {
    safeShowToast('Unable to load projects. Please try again.', 'error');
  }

  if (receivedResult.status === 'fulfilled' && receivedResult.value?.success) {
    receivedApplications = Array.isArray(receivedResult.value.data) ? receivedResult.value.data : [];
  } else if (receivedResult.status === 'rejected') {
    safeShowToast('Unable to load received applications.', 'error');
  }

  if (mineResult.status === 'fulfilled' && mineResult.value?.success) {
    myApplications = Array.isArray(mineResult.value.data) ? mineResult.value.data : [];
  }

  if (tasksResult.status === 'fulfilled' && tasksResult.value?.success) {
    tasksList = Array.isArray(tasksResult.value.data) ? tasksResult.value.data : [];
  }

  state.myProjects = projectsList;
  state.projects = projectsList;
  state.receivedApplications = receivedApplications;
  state.myApplications = myApplications;
  state.tasks = tasksList;

  // Render Projects Summaries
  if (projectsGrid) {
    if (projectsList.length === 0) {
      projectsGrid.innerHTML = `
        <div class="col-span-full border border-dashed border-black/[0.08] p-8 text-center rounded-xl bg-white space-y-2">
          <p class="text-xs font-bold text-ink">No active project briefs</p>
          <p class="text-[11px] text-muted">Publish a brief to recruit developer collaborators, or explore open projects.</p>
        </div>
      `;
    } else {
      projectsGrid.innerHTML = projectsList.slice(0, 4).map(proj => {
        const projectTasks = tasksList.filter((task) => getEntityId(task.projectId) === String(proj._id));
        const completedTasks = projectTasks.filter((task) => task.status === 'Done').length;
        const progressPercent = projectTasks.length === 0 ? 0 : Math.floor((completedTasks / projectTasks.length) * 100);
        const collaboratorCount = Array.isArray(proj.collaborators)
          ? proj.collaborators.length
          : receivedApplications.filter((application) =>
              getEntityId(application.projectId) === String(proj._id) && application.status === 'Accepted'
            ).length;
        const memberCount = collaboratorCount + 1;

        return `
          <div class="border border-black/[0.04] bg-paper-strong shadow-card rounded-xl p-5 hover-lift space-y-4">
            <div class="space-y-1.5">
              <div class="flex items-center justify-between">
                <span class="text-[9px] font-bold px-2 py-0.5 bg-paper rounded-full text-muted">${escapeHtml(proj.status)}</span>
                <span class="text-[10px] text-muted font-medium">${memberCount} member${memberCount === 1 ? '' : 's'}</span>
              </div>
              <h3 class="text-sm font-bold font-display text-ink leading-snug">
                <a href="#/projects/${proj._id}" class="hover:underline">${escapeHtml(proj.title)}</a>
              </h3>
            </div>
            
            <!-- Progress Bar -->
            <div class="space-y-1">
              <div class="flex items-center justify-between text-[9px] font-bold text-muted">
                <span>Progress (${completedTasks}/${projectTasks.length} tasks)</span>
                <span>${progressPercent}%</span>
              </div>
              <div class="w-full h-1.5 bg-paper rounded-full overflow-hidden">
                <div class="h-full bg-sage transition-all duration-500" style="width: ${progressPercent}%"></div>
              </div>
            </div>

            <!-- Tech stack tags -->
            <div class="flex flex-wrap gap-1 pt-1">
              ${(proj.techStack || []).slice(0, 3).map(tag => `<span class="text-[8px] font-bold px-1.5 py-0.5 bg-paper text-muted rounded">${escapeHtml(tag)}</span>`).join('')}
            </div>
          </div>
        `;
      }).join('');
    }
  }

  // 2. Load Timeline Activity logs
  if (timelineNode) {
    const relativeTime = (dateValue) => {
      if (!dateValue) return 'Recently';
      const elapsed = Math.max(0, Date.now() - new Date(dateValue).getTime());
      const minutes = Math.floor(elapsed / 60000);
      if (minutes < 60) return `${minutes}m ago`;
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return `${hours}h ago`;
      return `${Math.floor(hours / 24)}d ago`;
    };
    const activities = [
      ...receivedApplications.slice(0, 4).map((application) => ({
        icon: '👤',
        title: `${escapeHtml(application.applicantId?.name || 'A developer')} applied to collaborate`,
        detail: `${escapeHtml(application.projectId?.title || 'Your project')}${application.status !== 'Pending' ? ` · ${escapeHtml(application.status)}` : ''}`,
        time: relativeTime(application.appliedAt || application.createdAt),
        action: application.status === 'Pending',
        id: application._id,
        application
      })),
      ...myApplications.slice(0, 3).map((application) => ({
        icon: '📨',
        title: `You applied to ${escapeHtml(application.projectId?.title || 'a project')}`,
        detail: `Status: ${escapeHtml(application.status)}`,
        time: relativeTime(application.appliedAt || application.createdAt)
      })),
      ...projectsList.slice(0, 3).map((project) => ({
        icon: '📁',
        title: 'You published a new project brief',
        detail: escapeHtml(project.title),
        time: relativeTime(project.createdAt)
      }))
    ];

    if (activities.length === 0) {
      timelineNode.innerHTML = '<div class="py-6 text-center text-xs text-muted">No workspace activity yet.</div>';
    } else {
      timelineNode.innerHTML = activities.map(act => `
      <div class="relative space-y-1">
        <!-- Node Dot Icon -->
        <span class="absolute -left-9.5 top-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-paper border border-black/[0.04] shadow-premium text-xs">${act.icon}</span>
        
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p class="text-xs font-bold text-ink">${act.title}</p>
            <p class="text-[10px] text-muted">${act.detail}</p>
          </div>
          <span class="text-[10px] text-muted/80 shrink-0 font-medium">${act.time}</span>
        </div>
        
        ${act.action ? `
          <div class="flex items-center gap-2 pt-2" id="action-cell-${act.id.replace(/\s+/g, '')}">
            <button class="accept-action-btn inline-flex h-7 items-center justify-center rounded-md px-3 text-[10px] font-bold bg-ink text-white hover:bg-black/90 transition-colors" data-id="${act.id}">Accept</button>
            <button class="reject-action-btn inline-flex h-7 items-center justify-center rounded-md px-3 text-[10px] font-bold border border-black/[0.06] hover:bg-paper/40 text-muted hover:text-ink transition-colors" data-id="${act.id}">Decline</button>
          </div>
        ` : ''}
      </div>
      `).join('');

      container.querySelectorAll('.accept-action-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const id = e.currentTarget.getAttribute('data-id');
          try {
            await apiCall(`/applications/${id}/accept`, { method: 'PATCH' });
            safeShowToast('Application accepted and collaborator added!', 'success');
            await hydrateDashboard(container);
          } catch (error) {
            safeShowToast(error.message || 'Unable to approve the application.', 'error');
          }
        });
      });

      container.querySelectorAll('.reject-action-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const id = e.currentTarget.getAttribute('data-id');
          try {
            await apiCall(`/applications/${id}/reject`, { method: 'PATCH' });
            safeShowToast('Application declined.', 'info');
            await hydrateDashboard(container);
          } catch (error) {
            safeShowToast(error.message || 'Unable to decline the application.', 'error');
          }
        });
      });
    }
  }

  // 3. Load Git Commits logs
  const commitsNode = container.querySelector('#dashboard-git-commits');
  if (commitsNode) {
    commitsNode.innerHTML = '<div class="py-4 text-center text-[10px] text-muted">Git commit data is not available yet.</div>';
  }

  // 4. Load Notifications list (pending received + sent application updates)
  const notifList = container.querySelector('#dashboard-notifications-list');
  const badge = container.querySelector('#notif-badge');
  if (notifList) {
    const pendingReceived = receivedApplications.filter((app) => app.status === 'Pending');
    const resolvedSent = myApplications.filter((app) => app.status === 'Accepted' || app.status === 'Rejected');
    const alerts = [
      ...pendingReceived.slice(0, 3).map((app) => ({
        title: `${app.applicantId?.name || 'Applicant'} applied`,
        desc: `Pending review for ${app.projectId?.title || 'your project'}`,
        href: `#/projects/${getEntityId(app.projectId)}`
      })),
      ...resolvedSent.slice(0, 3).map((app) => ({
        title: `Application ${app.status}`,
        desc: `${app.projectId?.title || 'Project'}`,
        href: '#/applications'
      }))
    ];

    void (async () => {
      try {
        const [notificationResult, unreadResult] = await Promise.all([
          apiCall('/notifications'),
          apiCall('/notifications/unread-count'),
        ]);
        const persistentNotifications = notificationResult?.success ? (notificationResult.data || []) : [];
        state.notifications = persistentNotifications;
        state.unreadNotificationCount = unreadResult?.success ? Number(unreadResult.data?.count || 0) : 0;
        if (badge) {
          badge.textContent = state.unreadNotificationCount ? `${state.unreadNotificationCount} New` : '0 New';
        }
        if (persistentNotifications.length > 0) {
          notifList.innerHTML = persistentNotifications.slice(0, 5).map((item) => `
            <a href="${notificationLink(item)}" class="block p-2.5 rounded-lg border border-black/[0.03] ${item.isRead ? 'bg-paper/30' : 'bg-white'} hover:bg-paper/60 transition-colors">
              <p class="text-[11px] font-bold text-ink">${escapeHtml(item.title)}</p>
              <p class="text-[10px] text-muted truncate">${escapeHtml(item.message)}</p>
            </a>
          `).join('');
        }
      } catch (err) {
        console.warn('Unable to load dashboard notifications:', err);
      }
    })();

    if (alerts.length === 0 && (state.notifications || []).length === 0) {
      notifList.innerHTML = '<div class="py-4 text-center text-[10px] text-muted">No workspace alerts.</div>';
    } else {
      notifList.innerHTML = alerts.map((a) => `
        <a href="${a.href}" class="block p-2.5 rounded-lg border border-black/[0.03] bg-paper/30 hover:bg-paper/60 transition-colors">
          <p class="text-[11px] font-bold text-ink">${escapeHtml(a.title)}</p>
          <p class="text-[10px] text-muted truncate">${escapeHtml(a.desc)}</p>
        </a>
      `).join('');
    }
  }

  // 5. Load Active Team members (accepted collaborators across owned projects)
  const membersList = container.querySelector('#dashboard-members-list');
  if (membersList) {
    const collabMap = new Map();
    projectsList.forEach((proj) => {
      (proj.collaborators || []).forEach((member) => {
        if (!member || typeof member !== 'object') return;
        const memberId = getEntityId(member);
        if (!memberId || collabMap.has(memberId)) return;
        collabMap.set(memberId, {
          name: member.name || 'Collaborator',
          projectTitle: proj.title
        });
      });
    });

    if (collabMap.size === 0) {
      membersList.innerHTML = '<div class="py-4 text-center text-[10px] text-muted">No accepted collaborators yet.</div>';
    } else {
      membersList.innerHTML = Array.from(collabMap.values()).slice(0, 5).map((m) => {
        const initials = m.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase();
        return `
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-7 h-7 rounded-full bg-sage-light flex items-center justify-center text-[10px] font-bold text-sage shrink-0">${escapeHtml(initials)}</div>
              <div class="min-w-0">
                <p class="text-xs font-bold text-ink truncate">${escapeHtml(m.name)}</p>
                <p class="text-[10px] text-muted truncate">${escapeHtml(m.projectTitle)}</p>
              </div>
            </div>
            <span class="text-[9px] font-bold px-2 py-0.5 rounded-full bg-sage-light text-sage shrink-0">Collaborator</span>
          </div>
        `;
      }).join('');
    }
  }

  // 6. Load Upcoming Deadlines from persisted tasks
  const deadlinesList = container.querySelector('#dashboard-deadlines-list');
  if (deadlinesList) {
    const upcoming = tasksList
      .filter((t) => t.dueDate && t.status !== 'Done')
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
      .slice(0, 4);

    if (upcoming.length === 0) {
      deadlinesList.innerHTML = '<div class="py-4 text-center text-[10px] text-muted">No upcoming deadlines.</div>';
    } else {
      deadlinesList.innerHTML = upcoming.map((t) => {
        const dueInfo = formatTaskDueDate(t.dueDate, t.status);
        const projTitle = typeof t.projectId === 'object' ? (t.projectId?.title || 'Project') : 'Project';
        return `
          <a href="#/projects/${getEntityId(t.projectId)}" class="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-black/[0.03] bg-paper/30 hover:bg-paper/60 transition-colors">
            <div class="min-w-0">
              <p class="text-[11px] font-bold text-ink truncate">${escapeHtml(t.title)}</p>
              <p class="text-[10px] text-muted truncate">${escapeHtml(projTitle)}</p>
            </div>
            <span class="text-[10px] font-bold shrink-0 ${dueInfo?.isOverdue ? 'text-coral' : 'text-muted'}">${escapeHtml(dueInfo?.label || '')}</span>
          </a>
        `;
      }).join('');
    }
  }
}


// --- Explore Projects View ---
function renderExploreProjectsView() {
  if (!state.exploreFilters) {
    state.exploreFilters = {
      searchQuery: '',
      statusFilter: 'All', // All | Open | Closed
      techFilter: 'All',
      sortBy: 'newest'
    };
  }

  const div = document.createElement('div');
  div.className = 'space-y-6 pb-12';

  div.innerHTML = `
    <!-- Page Title Header -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div class="space-y-1">
        <h1 class="text-2xl font-bold font-display text-ink tracking-tight">Explore Projects</h1>
        <p class="text-xs text-muted">Discover project briefs created by other developers, review stack requirements, and apply to collaborate.</p>
      </div>
      <div class="flex flex-wrap items-center gap-3 self-start sm:self-auto">
        ${renderProjectSubNav('explore')}
        <button id="explore-create-btn" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-all duration-200 hover-lift">
          Publish Brief
        </button>
      </div>
    </div>

    <!-- Filters & Search toolbar -->
    <div class="border border-black/[0.04] bg-paper-strong p-4 rounded-xl shadow-premium space-y-4">
      <div class="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
        <div class="relative flex-1">
          <span class="absolute inset-y-0 left-3 flex items-center pointer-events-none opacity-40 text-xs">🔍</span>
          <input
            type="search"
            id="explore-search-input"
            placeholder="Search by project title, description, tech stack, or creator..."
            value="${escapeHtml(state.exploreFilters.searchQuery)}"
            class="w-full pl-8 pr-4 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs text-ink placeholder-muted/50 transition-all duration-200 focus:outline-none focus:bg-paper-strong focus:border-ink/20"
          />
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <div class="flex items-center gap-1.5">
            <span class="text-[10px] font-bold text-muted uppercase tracking-wider font-display">Stack</span>
            <select id="explore-tech-filter" class="bg-paper border border-black/[0.06] rounded-lg text-xs px-2.5 py-1.5 font-semibold text-muted outline-none focus:border-ink/20">
              <option value="All">All Tech Stack</option>
            </select>
          </div>

          <div class="flex items-center gap-1.5">
            <span class="text-[10px] font-bold text-muted uppercase tracking-wider font-display">Sort</span>
            <select id="explore-sort-select" class="bg-paper border border-black/[0.06] rounded-lg text-xs px-2.5 py-1.5 font-semibold text-muted outline-none focus:border-ink/20">
              <option value="newest" ${state.exploreFilters.sortBy === 'newest' ? 'selected' : ''}>Newest Briefs</option>
              <option value="title-asc" ${state.exploreFilters.sortBy === 'title-asc' ? 'selected' : ''}>Title: A-Z</option>
              <option value="title-desc" ${state.exploreFilters.sortBy === 'title-desc' ? 'selected' : ''}>Title: Z-A</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Status filter tabs -->
      <div class="flex items-center gap-2 border-t border-black/[0.03] pt-3">
        ${['All', 'Open', 'Closed'].map((status) => `
          <button data-explore-status="${status}" class="explore-status-tab px-4 py-1.5 rounded-lg text-xs font-semibold ${state.exploreFilters.statusFilter === status ? 'bg-ink text-white shadow-sm' : 'text-muted hover:text-ink transition-colors'}">
            ${status === 'All' ? 'All briefs' : status === 'Open' ? 'Open to apply' : 'Closed'}
          </button>
        `).join('')}
      </div>
    </div>

    <!-- Explore Projects Grid -->
    <div id="explore-projects-container">
      <div class="border border-black/[0.04] bg-white rounded-xl p-12 text-center text-xs text-muted animate-pulse">
        Discovering project briefs...
      </div>
    </div>
  `;

  void hydrateExplorePage(div).catch((error) => {
    console.error('Unable to load explore projects:', error);
    safeShowToast('Unable to load projects.', 'error');
  });

  div.querySelector('#explore-create-btn').addEventListener('click', safeOpenCreateProjectModal);

  div.querySelector('#explore-search-input').addEventListener('input', (e) => {
    state.exploreFilters.searchQuery = e.target.value;
    updateExploreProjectsList(div);
  });

  div.querySelector('#explore-tech-filter').addEventListener('change', (e) => {
    state.exploreFilters.techFilter = e.target.value;
    updateExploreProjectsList(div);
  });

  div.querySelector('#explore-sort-select').addEventListener('change', (e) => {
    state.exploreFilters.sortBy = e.target.value;
    updateExploreProjectsList(div);
  });

  div.querySelectorAll('.explore-status-tab').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      state.exploreFilters.statusFilter = tabBtn.getAttribute('data-explore-status');
      div.querySelectorAll('.explore-status-tab').forEach((btn) => {
        const active = btn.getAttribute('data-explore-status') === state.exploreFilters.statusFilter;
        btn.className = `explore-status-tab px-4 py-1.5 rounded-lg text-xs font-semibold ${active ? 'bg-ink text-white shadow-sm' : 'text-muted hover:text-ink transition-colors'}`;
      });
      updateExploreProjectsList(div);
    });
  });

  return div;
}

async function hydrateExplorePage(container) {
  const listContainer = container.querySelector('#explore-projects-container');
  const [projectsResult, myAppsResult] = await Promise.allSettled([
    apiCall('/projects'),
    apiCall('/applications/mine')
  ]);

  if (projectsResult.status === 'fulfilled' && projectsResult.value?.success) {
    const allProjects = Array.isArray(projectsResult.value.data) ? projectsResult.value.data : [];
    state.exploreProjects = allProjects.filter((proj) => !isProjectOwner(proj));
  } else {
    const errMsg = projectsResult.reason?.message || 'Please try again.';
    if (listContainer) {
      listContainer.innerHTML = `
        <div class="border border-dashed border-black/[0.08] bg-white rounded-xl p-12 text-center space-y-2">
          <p class="text-sm font-bold text-ink">Unable to discover projects</p>
          <p class="text-xs text-muted">${escapeHtml(errMsg)}</p>
        </div>
      `;
    }
    safeShowToast('Unable to load project listings.', 'error');
    state.exploreProjects = [];
    return;
  }

  if (myAppsResult.status === 'fulfilled' && myAppsResult.value?.success) {
    state.myApplications = Array.isArray(myAppsResult.value.data) ? myAppsResult.value.data : [];
  }

  const techSelect = container.querySelector('#explore-tech-filter');
  if (techSelect) {
    const allTags = new Set();
    state.exploreProjects.forEach((p) => (p.techStack || []).forEach((t) => allTags.add(t)));
    techSelect.innerHTML = '<option value="All">All Tech Stack</option>';
    Array.from(allTags).sort().forEach((tag) => {
      const selected = state.exploreFilters.techFilter === tag ? 'selected' : '';
      techSelect.innerHTML += `<option value="${escapeHtml(tag)}" ${selected}>${escapeHtml(tag)}</option>`;
    });
  }

  updateExploreProjectsList(container);
}

function updateExploreProjectsList(container) {
  const listContainer = container.querySelector('#explore-projects-container');
  if (!listContainer) return;

  const filters = state.exploreFilters;
  const filtered = (state.exploreProjects || []).filter((proj) => {
    const statusMatch = filters.statusFilter === 'All' || proj.status === filters.statusFilter;
    const techStack = proj.techStack || [];
    const techMatch = filters.techFilter === 'All' || techStack.includes(filters.techFilter);
    const ownerName = typeof proj.ownerId === 'object' ? (proj.ownerId?.name || '') : '';
    const s = filters.searchQuery.toLowerCase().trim();
    const searchMatch = !s ||
      proj.title.toLowerCase().includes(s) ||
      proj.description.toLowerCase().includes(s) ||
      ownerName.toLowerCase().includes(s) ||
      techStack.some((t) => t.toLowerCase().includes(s));
    return statusMatch && techMatch && searchMatch;
  });

  filtered.sort((a, b) => {
    if (filters.sortBy === 'title-asc') return a.title.localeCompare(b.title);
    if (filters.sortBy === 'title-desc') return b.title.localeCompare(a.title);
    return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
  });

  if (filtered.length === 0) {
    const hasProjects = (state.exploreProjects || []).length > 0;
    listContainer.innerHTML = `
      <div class="border border-dashed border-black/[0.08] bg-white rounded-xl p-12 text-center space-y-4">
        <span class="text-3xl block">🧭</span>
        <div class="space-y-1">
          <p class="text-sm font-bold text-ink">${hasProjects ? 'No matching briefs found' : 'No projects from other builders yet'}</p>
          <p class="text-xs text-muted">${hasProjects ? 'Try resetting your filters or search query.' : 'When other developers publish briefs, they will appear here for you to explore and apply.'}</p>
        </div>
        ${hasProjects ? `
          <button id="explore-reset-filters-btn" class="inline-flex h-8 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-colors">
            Reset Filters
          </button>
        ` : ''}
      </div>
    `;

    const resetBtn = listContainer.querySelector('#explore-reset-filters-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        filters.searchQuery = '';
        filters.techFilter = 'All';
        filters.statusFilter = 'All';
        filters.sortBy = 'newest';
        const sInput = container.querySelector('#explore-search-input');
        if (sInput) sInput.value = '';
        const tFilter = container.querySelector('#explore-tech-filter');
        if (tFilter) tFilter.value = 'All';
        const sSelect = container.querySelector('#explore-sort-select');
        if (sSelect) sSelect.value = 'newest';
        container.querySelectorAll('.explore-status-tab').forEach((btn) => {
          const active = btn.getAttribute('data-explore-status') === 'All';
          btn.className = `explore-status-tab px-4 py-1.5 rounded-lg text-xs font-semibold ${active ? 'bg-ink text-white shadow-sm' : 'text-muted hover:text-ink transition-colors'}`;
        });
        updateExploreProjectsList(container);
      });
    }
    return;
  }

  listContainer.className = 'grid gap-5 md:grid-cols-2 lg:grid-cols-3';
  listContainer.innerHTML = filtered.map((proj) => {
    const owner = typeof proj.ownerId === 'object' ? proj.ownerId : null;
    const ownerName = owner?.name || 'Project Owner';
    const ownerInitials = ownerName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase();
    const myApp = getUserApplicationForProject(proj._id);
    const collaboratorCount = Array.isArray(proj.collaborators) ? proj.collaborators.length : 0;
    const memberCount = collaboratorCount + 1;

    let actionArea = '';
    if (myApp) {
      actionArea = `
        <div class="flex items-center gap-2">
          ${renderApplicationStatusBadge(myApp.status)}
          <a href="#/projects/${proj._id}" class="text-xs font-bold text-ink hover:underline">Details ↗</a>
        </div>
      `;
    } else if (proj.status === 'Closed') {
      actionArea = `
        <div class="flex items-center gap-2">
          <span class="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-paper text-muted">Closed</span>
          <a href="#/projects/${proj._id}" class="text-xs font-bold text-ink hover:underline">Details ↗</a>
        </div>
      `;
    } else {
      actionArea = `
        <div class="flex items-center gap-2">
          <a href="#/projects/${proj._id}" class="inline-flex h-8 items-center justify-center rounded-lg px-3 text-xs font-semibold border border-black/[0.06] hover:bg-paper/40 transition-colors">Details</a>
          <button class="explore-apply-btn inline-flex h-8 items-center justify-center rounded-lg px-3.5 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-colors" data-project-id="${proj._id}">
            Apply
          </button>
        </div>
      `;
    }

    return `
      <article class="border border-black/[0.04] bg-paper-strong shadow-card rounded-xl p-5 flex flex-col justify-between gap-4 hover-lift">
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full ${proj.status === 'Open' ? 'bg-sage-light text-sage' : 'bg-gold-light text-gold'}">${escapeHtml(proj.status)}</span>
            <span class="text-[10px] text-muted font-medium">${memberCount} member${memberCount === 1 ? '' : 's'} &middot; ${new Date(proj.createdAt || Date.now()).toLocaleDateString()}</span>
          </div>

          <div class="space-y-1.5">
            <h3 class="text-base font-bold font-display text-ink leading-snug">
              <a class="hover:underline" href="#/projects/${proj._id}">${escapeHtml(proj.title)}</a>
            </h3>
            <p class="text-xs text-muted leading-relaxed line-clamp-3">${escapeHtml(proj.description)}</p>
          </div>

          <div class="flex flex-wrap gap-1.5">
            ${(proj.techStack || []).slice(0, 4).map((tag) => `<span class="text-[10px] font-semibold px-2 py-0.5 bg-paper text-ink rounded">${escapeHtml(tag)}</span>`).join('')}
          </div>
        </div>

        <div class="pt-3 border-t border-black/[0.04] space-y-3">
          <div class="flex items-center gap-2.5">
            <div class="w-7 h-7 rounded-full bg-sage-light flex items-center justify-center text-[10px] font-bold text-sage shrink-0">${escapeHtml(ownerInitials)}</div>
            <div class="min-w-0">
              <p class="text-[11px] font-bold text-ink truncate">${escapeHtml(ownerName)}</p>
              <p class="text-[10px] text-muted truncate">${escapeHtml(owner?.email || '')}</p>
            </div>
          </div>

          <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] text-muted font-medium">${myApp ? 'Applied' : proj.status === 'Closed' ? 'Not accepting' : 'Recruiting'}</span>
            ${actionArea}
          </div>
        </div>
      </article>
    `;
  }).join('');

  listContainer.querySelectorAll('.explore-apply-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const projId = btn.getAttribute('data-project-id');
      const targetProj = (state.exploreProjects || []).find((p) => String(p._id) === String(projId));
      if (targetProj) openApplyModal(targetProj);
    });
  });
}

// --- My Projects List View ---
function renderProjectsListView() {
  // Initialize project filters in state if not present
  if (!state.projectFilters) {
    state.projectFilters = {
      searchQuery: '',
      statusFilter: 'Open',
      techFilter: 'All',
      sortBy: 'newest',
      layoutMode: 'grid', // grid | list
      currentPage: 1,
      pageSize: 6
    };
  }

  const div = document.createElement('div');
  div.className = 'space-y-6 pb-12';
  
  // Render structure
  div.innerHTML = `
    <!-- Page Title Header -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div class="space-y-1">
        <h1 class="text-2xl font-bold font-display text-ink tracking-tight">My Projects</h1>
        <p class="text-xs text-muted">Manage project briefs you own, review incoming applications, and track collaborators.</p>
      </div>
      <div class="flex flex-wrap items-center gap-3 self-start sm:self-auto">
        ${renderProjectSubNav('projects')}
        <button id="project-create-btn" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-all duration-200 hover-lift">
          Publish Brief
        </button>
      </div>
    </div>

    <!-- Filters, Search & Layout controls toolbar -->
    <div class="border border-black/[0.04] bg-paper-strong p-4 rounded-xl shadow-premium space-y-4">
      <div class="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
        
        <!-- Search bar -->
        <div class="relative flex-1">
          <span class="absolute inset-y-0 left-3 flex items-center pointer-events-none opacity-40 text-xs">🔍</span>
          <input 
            type="search" 
            id="proj-search-input" 
            placeholder="Search projects by name, description, tags..." 
            value="${escapeHtml(state.projectFilters.searchQuery)}"
            class="w-full pl-8 pr-4 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs text-ink placeholder-muted/50 transition-all duration-200 focus:outline-none focus:bg-paper-strong focus:border-ink/20"
          />
        </div>

        <!-- Toolbar options -->
        <div class="flex flex-wrap items-center gap-3">
          
          <!-- Tech Tag Filter -->
          <div class="flex items-center gap-1.5">
            <span class="text-[10px] font-bold text-muted uppercase tracking-wider font-display">Stack</span>
            <select id="proj-tech-filter" class="bg-paper border border-black/[0.06] rounded-lg text-xs px-2.5 py-1.5 font-semibold text-muted outline-none focus:border-ink/20">
              <option value="All">All Tech Stack</option>
              <!-- Populated dynamically -->
            </select>
          </div>

          <!-- Sort menu -->
          <div class="flex items-center gap-1.5">
            <span class="text-[10px] font-bold text-muted uppercase tracking-wider font-display">Sort</span>
            <select id="proj-sort-select" class="bg-paper border border-black/[0.06] rounded-lg text-xs px-2.5 py-1.5 font-semibold text-muted outline-none focus:border-ink/20">
              <option value="newest" ${state.projectFilters.sortBy === 'newest' ? 'selected' : ''}>Newest Briefs</option>
              <option value="title-asc" ${state.projectFilters.sortBy === 'title-asc' ? 'selected' : ''}>Title: A-Z</option>
              <option value="title-desc" ${state.projectFilters.sortBy === 'title-desc' ? 'selected' : ''}>Title: Z-A</option>
            </select>
          </div>

          <!-- Grid/List toggle -->
          <div class="flex items-center border border-black/[0.06] bg-paper rounded-lg p-0.5">
            <button id="layout-grid-btn" class="p-1 rounded-md transition-all duration-200 ${state.projectFilters.layoutMode === 'grid' ? 'bg-white shadow-sm text-ink' : 'text-muted'}" title="Grid View">
              <span class="text-xs block px-1">田</span>
            </button>
            <button id="layout-list-btn" class="p-1 rounded-md transition-all duration-200 ${state.projectFilters.layoutMode === 'list' ? 'bg-white shadow-sm text-ink' : 'text-muted'}" title="List View">
              <span class="text-xs block px-1">☰</span>
            </button>
          </div>

        </div>

      </div>

      <!-- Filter tabs for Active/Closed status -->
      <div class="flex items-center gap-2 border-t border-black/[0.03] pt-3">
        <button id="status-open-tab" class="px-4 py-1.5 rounded-lg text-xs font-semibold ${state.projectFilters.statusFilter === 'Open' ? 'bg-ink text-white shadow-sm' : 'text-muted hover:text-ink transition-colors'}">
          Active briefs
        </button>
        <button id="status-closed-tab" class="px-4 py-1.5 rounded-lg text-xs font-semibold ${state.projectFilters.statusFilter === 'Closed' ? 'bg-ink text-white shadow-sm' : 'text-muted hover:text-ink transition-colors'}">
          Closed listings
        </button>
      </div>

    </div>

    <!-- Active Projects List Container -->
    <div id="projects-container">
      <div class="border border-black/[0.04] bg-white rounded-xl p-12 text-center text-xs text-muted animate-pulse">
        Loading your projects...
      </div>
    </div>

    <!-- Pagination Controls -->
    <div id="projects-pagination" class="flex items-center justify-between border-t border-black/[0.04] pt-4">
      <!-- Injected dynamically -->
    </div>
  `;

  // Hydrate lists, filters and events
  void hydrateProjectsPage(div).catch((error) => {
    console.error('Unable to load projects:', error);
    safeShowToast('Unable to load projects.', 'error');
  });

  // Wire up Actions
  div.querySelector('#project-create-btn').addEventListener('click', safeOpenCreateProjectModal);
  
  // Wire up Search Input
  const searchInput = div.querySelector('#proj-search-input');
  searchInput.addEventListener('input', (e) => {
    state.projectFilters.searchQuery = e.target.value;
    state.projectFilters.currentPage = 1; // reset page on search
    updateProjectsList(div);
  });

  // Wire up Tech Filter
  const techFilter = div.querySelector('#proj-tech-filter');
  techFilter.addEventListener('change', (e) => {
    state.projectFilters.techFilter = e.target.value;
    state.projectFilters.currentPage = 1;
    updateProjectsList(div);
  });

  // Wire up Sort
  const sortSelect = div.querySelector('#proj-sort-select');
  sortSelect.addEventListener('change', (e) => {
    state.projectFilters.sortBy = e.target.value;
    state.projectFilters.currentPage = 1;
    updateProjectsList(div);
  });

  // Wire up Layout toggles
  const gridBtn = div.querySelector('#layout-grid-btn');
  const listBtn = div.querySelector('#layout-list-btn');

  gridBtn.addEventListener('click', () => {
    state.projectFilters.layoutMode = 'grid';
    gridBtn.className = 'p-1 rounded-md bg-white shadow-sm text-ink';
    listBtn.className = 'p-1 rounded-md text-muted';
    updateProjectsList(div);
  });

  listBtn.addEventListener('click', () => {
    state.projectFilters.layoutMode = 'list';
    listBtn.className = 'p-1 rounded-md bg-white shadow-sm text-ink';
    gridBtn.className = 'p-1 rounded-md text-muted';
    updateProjectsList(div);
  });

  // Status Filter tabs
  const openTab = div.querySelector('#status-open-tab');
  const closedTab = div.querySelector('#status-closed-tab');

  openTab.addEventListener('click', () => {
    state.projectFilters.statusFilter = 'Open';
    openTab.className = 'px-4 py-1.5 rounded-lg text-xs font-semibold bg-ink text-white shadow-sm';
    closedTab.className = 'px-4 py-1.5 rounded-lg text-xs font-semibold text-muted hover:text-ink transition-colors';
    state.projectFilters.currentPage = 1;
    updateProjectsList(div);
  });

  closedTab.addEventListener('click', () => {
    state.projectFilters.statusFilter = 'Closed';
    closedTab.className = 'px-4 py-1.5 rounded-lg text-xs font-semibold bg-ink text-white shadow-sm';
    openTab.className = 'px-4 py-1.5 rounded-lg text-xs font-semibold text-muted hover:text-ink transition-colors';
    state.projectFilters.currentPage = 1;
    updateProjectsList(div);
  });

  return div;
}

async function hydrateProjectsPage(container) {
  let list = [];
  const [projectsResult, receivedResult] = await Promise.allSettled([
    apiCall('/projects/mine'),
    apiCall('/applications/received')
  ]);

  if (projectsResult.status === 'fulfilled' && projectsResult.value?.success) {
    list = Array.isArray(projectsResult.value.data) ? projectsResult.value.data : [];
  } else {
    const errMsg = projectsResult.reason?.message || projectsResult.value?.message || 'Please try again.';
    const listContainer = container.querySelector('#projects-container');
    if (listContainer) {
      listContainer.innerHTML = `
        <div class="border border-dashed border-black/[0.08] bg-white rounded-xl p-12 text-center space-y-2">
          <p class="text-sm font-bold text-ink">Projects could not be loaded</p>
          <p class="text-xs text-muted">${escapeHtml(errMsg)}</p>
        </div>
      `;
    }
    safeShowToast('Unable to load projects. Please try again.', 'error');
    state.myProjects = [];
    state.projects = [];
    return;
  }

  if (receivedResult.status === 'fulfilled' && receivedResult.value?.success) {
    state.receivedApplications = Array.isArray(receivedResult.value.data) ? receivedResult.value.data : [];
  }

  state.myProjects = list;
  state.projects = list;

  // Hydrate Tech Stack Filter Options dropdown
  const techSelect = container.querySelector('#proj-tech-filter');
  if (techSelect) {
    const allTags = new Set();
    list.forEach(p => (p.techStack || []).forEach(t => allTags.add(t)));
    
    // Clear and rebuild options
    techSelect.innerHTML = '<option value="All">All Tech Stack</option>';
    Array.from(allTags).sort().forEach(tag => {
      const selected = state.projectFilters.techFilter === tag ? 'selected' : '';
      techSelect.innerHTML += `<option value="${escapeHtml(tag)}" ${selected}>${escapeHtml(tag)}</option>`;
    });
  }

  updateProjectsList(container);
}

function updateProjectsList(container) {
  const listContainer = container.querySelector('#projects-container');
  const paginationContainer = container.querySelector('#projects-pagination');
  if (!listContainer) return;

  const filters = state.projectFilters;

  // 1. Apply status, search query and tech filters
  let filtered = (state.myProjects || []).filter(proj => {
    const statusMatch = proj.status === filters.statusFilter;
    const techStack = proj.techStack || [];
    const techMatch = filters.techFilter === 'All' || techStack.includes(filters.techFilter);
    const s = filters.searchQuery.toLowerCase().trim();
    const searchMatch = !s || 
      proj.title.toLowerCase().includes(s) || 
      proj.description.toLowerCase().includes(s) || 
      techStack.some(t => t.toLowerCase().includes(s));
      
    return statusMatch && techMatch && searchMatch;
  });

  // 2. Apply Sorting
  filtered.sort((a, b) => {
    if (filters.sortBy === 'title-asc') {
      return a.title.localeCompare(b.title);
    }
    if (filters.sortBy === 'title-desc') {
      return b.title.localeCompare(a.title);
    }
    const dateA = new Date(a.createdAt || 0);
    const dateB = new Date(b.createdAt || 0);
    return dateB - dateA;
  });

  // 3. Render Empty State if no results
  if (filtered.length === 0) {
    const hasOwned = (state.myProjects || []).length > 0;
    listContainer.className = '';
    listContainer.innerHTML = `
      <div class="border border-dashed border-black/[0.08] bg-white rounded-xl p-12 text-center space-y-4">
        <span class="text-3xl block">${hasOwned ? '🔍' : '📁'}</span>
        <div class="space-y-1">
          <p class="text-sm font-bold text-ink">${hasOwned ? 'No matching briefs found' : 'You have not published any projects yet'}</p>
          <p class="text-xs text-muted">${hasOwned ? 'Try resetting search parameters or select a different category tab.' : 'Publish your own project brief or browse Explore Projects to join another team.'}</p>
        </div>
        ${hasOwned ? `
          <button id="reset-filters-btn" class="inline-flex h-8 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-colors">
            Reset Filters
          </button>
        ` : `
          <div class="flex items-center justify-center gap-3">
            <a href="#/explore" class="inline-flex h-8 items-center justify-center rounded-lg px-4 text-xs font-semibold border border-black/[0.06] hover:bg-paper/40 transition-colors">Explore Projects</a>
          </div>
        `}
      </div>
    `;

    if (paginationContainer) paginationContainer.innerHTML = '';
    
    const resetBtn = listContainer.querySelector('#reset-filters-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        filters.searchQuery = '';
        filters.techFilter = 'All';
        filters.sortBy = 'newest';
        
        const sInput = container.querySelector('#proj-search-input');
        if (sInput) sInput.value = '';
        const tFilter = container.querySelector('#proj-tech-filter');
        if (tFilter) tFilter.value = 'All';
        const sSelect = container.querySelector('#proj-sort-select');
        if (sSelect) sSelect.value = 'newest';
        
        updateProjectsList(container);
      });
    }
    return;
  }

  listContainer.className = filters.layoutMode === 'list' ? 'space-y-4' : 'grid gap-5 md:grid-cols-2';
  listContainer.innerHTML = filtered.map((proj) => {
    const collaboratorCount = Array.isArray(proj.collaborators) ? proj.collaborators.length : 0;
    const memberCount = collaboratorCount + 1;
    const pendingCount = (state.receivedApplications || []).filter(
      (app) => getEntityId(app.projectId) === String(proj._id) && app.status === 'Pending'
    ).length;

    return `
      <article class="border border-black/[0.04] bg-paper-strong shadow-card rounded-xl p-5 flex flex-col justify-between gap-4 hover-lift">
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-3 flex-wrap">
            <div class="flex items-center gap-2">
              <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full ${proj.status === 'Open' ? 'bg-sage-light text-sage' : 'bg-gold-light text-gold'}">${escapeHtml(proj.status)}</span>
              ${pendingCount > 0 ? `<span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-coral-light text-coral">${pendingCount} pending</span>` : ''}
            </div>
            <span class="text-[10px] text-muted font-medium">${memberCount} member${memberCount === 1 ? '' : 's'}</span>
          </div>
          <h3 class="text-base font-bold font-display text-ink"><a class="hover:underline" href="#/projects/${proj._id}">${escapeHtml(proj.title)}</a></h3>
          <p class="text-xs text-muted leading-relaxed line-clamp-3">${escapeHtml(proj.description)}</p>
        </div>
        <div class="pt-3 border-t border-black/[0.04] flex items-center justify-between gap-3 flex-wrap">
          <div class="flex flex-wrap gap-1.5">
            ${(proj.techStack || []).slice(0, 4).map((tag) => `<span class="text-[10px] font-semibold px-2 py-0.5 bg-paper text-ink rounded">${escapeHtml(tag)}</span>`).join('')}
          </div>
          <a href="#/projects/${proj._id}" class="text-xs font-bold text-ink hover:underline shrink-0">Manage ↗</a>
        </div>
      </article>
    `;
  }).join('');
  if (paginationContainer) paginationContainer.innerHTML = '';
}

// --- Applications Tracking View ---
function renderApplicationsView() {
  const div = document.createElement('div');
  div.className = 'space-y-6 pb-12';

  div.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div class="space-y-1">
        <h1 class="text-2xl font-bold font-display text-ink tracking-tight">Applications</h1>
        <p class="text-xs text-muted">Track your submitted collaboration requests and review applicants for your projects.</p>
      </div>
      ${renderProjectSubNav('applications')}
    </div>

    <div class="border border-black/[0.04] bg-paper-strong p-4 rounded-xl shadow-premium flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div class="flex items-center gap-2">
        <button id="apps-tab-mine" class="px-4 py-1.5 rounded-lg text-xs font-semibold ${state.applicationsTab === 'mine' ? 'bg-ink text-white shadow-sm' : 'text-muted hover:text-ink transition-colors'}">
          My Applications
        </button>
        <button id="apps-tab-received" class="px-4 py-1.5 rounded-lg text-xs font-semibold ${state.applicationsTab === 'received' ? 'bg-ink text-white shadow-sm' : 'text-muted hover:text-ink transition-colors'}">
          Received for My Projects
        </button>
      </div>

      <div class="flex items-center gap-1.5 flex-wrap">
        ${['All', 'Pending', 'Accepted', 'Rejected'].map((status) => `
          <button data-app-status="${status}" class="apps-status-pill px-3 py-1 rounded-lg text-[11px] font-semibold ${state.applicationsStatusFilter === status ? 'bg-paper text-ink border border-black/[0.08]' : 'text-muted hover:text-ink transition-colors'}">
            ${status}
          </button>
        `).join('')}
      </div>
    </div>

    <div id="applications-list-container" class="space-y-4">
      <div class="border border-black/[0.04] bg-white rounded-xl p-12 text-center text-xs text-muted animate-pulse">
        Loading applications...
      </div>
    </div>
  `;

  void hydrateApplicationsPage(div).catch((error) => {
    console.error('Unable to load applications:', error);
    safeShowToast('Unable to load applications.', 'error');
  });

  div.querySelector('#apps-tab-mine').addEventListener('click', () => {
    state.applicationsTab = 'mine';
    div.querySelector('#apps-tab-mine').className = 'px-4 py-1.5 rounded-lg text-xs font-semibold bg-ink text-white shadow-sm';
    div.querySelector('#apps-tab-received').className = 'px-4 py-1.5 rounded-lg text-xs font-semibold text-muted hover:text-ink transition-colors';
    renderApplicationsList(div);
  });

  div.querySelector('#apps-tab-received').addEventListener('click', () => {
    state.applicationsTab = 'received';
    div.querySelector('#apps-tab-received').className = 'px-4 py-1.5 rounded-lg text-xs font-semibold bg-ink text-white shadow-sm';
    div.querySelector('#apps-tab-mine').className = 'px-4 py-1.5 rounded-lg text-xs font-semibold text-muted hover:text-ink transition-colors';
    renderApplicationsList(div);
  });

  div.querySelectorAll('.apps-status-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.applicationsStatusFilter = btn.getAttribute('data-app-status');
      div.querySelectorAll('.apps-status-pill').forEach((pill) => {
        const active = pill.getAttribute('data-app-status') === state.applicationsStatusFilter;
        pill.className = `apps-status-pill px-3 py-1 rounded-lg text-[11px] font-semibold ${active ? 'bg-paper text-ink border border-black/[0.08]' : 'text-muted hover:text-ink transition-colors'}`;
      });
      renderApplicationsList(div);
    });
  });

  return div;
}

async function hydrateApplicationsPage(container) {
  const [mineRes, receivedRes] = await Promise.allSettled([
    apiCall('/applications/mine'),
    apiCall('/applications/received')
  ]);

  if (mineRes.status === 'fulfilled' && mineRes.value?.success) {
    state.myApplications = Array.isArray(mineRes.value.data) ? mineRes.value.data : [];
  } else if (mineRes.status === 'rejected') {
    safeShowToast('Unable to load your submitted applications.', 'error');
  }

  if (receivedRes.status === 'fulfilled' && receivedRes.value?.success) {
    state.receivedApplications = Array.isArray(receivedRes.value.data) ? receivedRes.value.data : [];
  } else if (receivedRes.status === 'rejected') {
    safeShowToast('Unable to load received applications.', 'error');
  }

  const mineBtn = container.querySelector('#apps-tab-mine');
  const receivedBtn = container.querySelector('#apps-tab-received');
  if (mineBtn) mineBtn.textContent = `My Applications (${state.myApplications.length})`;
  if (receivedBtn) {
    const pendingCount = state.receivedApplications.filter((a) => a.status === 'Pending').length;
    receivedBtn.textContent = pendingCount > 0
      ? `Received (${pendingCount} Pending)`
      : `Received (${state.receivedApplications.length})`;
  }

  renderApplicationsList(container);
}

function renderApplicationsList(container) {
  const listContainer = container.querySelector('#applications-list-container');
  if (!listContainer) return;

  const isMineTab = state.applicationsTab === 'mine';
  const source = isMineTab ? (state.myApplications || []) : (state.receivedApplications || []);
  const filtered = source.filter((app) =>
    state.applicationsStatusFilter === 'All' || app.status === state.applicationsStatusFilter
  );

  if (filtered.length === 0) {
    listContainer.innerHTML = `
      <div class="border border-dashed border-black/[0.08] bg-white rounded-xl p-12 text-center space-y-3">
        <span class="text-3xl block">📨</span>
        <p class="text-sm font-bold text-ink">${isMineTab ? 'No matching applications sent' : 'No matching received applications'}</p>
        <p class="text-xs text-muted">${isMineTab ? 'Explore open project briefs and submit an application to join a team.' : 'Applications from developers interested in your projects will appear here.'}</p>
        ${isMineTab ? `<a href="#/explore" class="inline-flex h-8 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-colors">Explore Projects</a>` : ''}
      </div>
    `;
    return;
  }

  if (isMineTab) {
    listContainer.innerHTML = filtered.map((app) => {
      const proj = app.projectId && typeof app.projectId === 'object' ? app.projectId : null;
      const projId = getEntityId(app.projectId);
      const owner = proj?.ownerId && typeof proj.ownerId === 'object' ? proj.ownerId : null;

      return `
        <article class="border border-black/[0.04] bg-paper-strong shadow-card rounded-xl p-5 space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="space-y-1">
              <div class="flex items-center gap-2 flex-wrap">
                ${renderApplicationStatusBadge(app.status)}
                ${proj ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-paper text-muted">${escapeHtml(proj.status)}</span>` : ''}
                <span class="text-[10px] text-muted">Applied ${new Date(app.appliedAt || app.createdAt || Date.now()).toLocaleDateString()}</span>
              </div>
              <h3 class="text-base font-bold font-display text-ink">
                ${proj ? `<a href="#/projects/${projId}" class="hover:underline">${escapeHtml(proj.title)}</a>` : 'Project unavailable'}
              </h3>
              ${owner ? `<p class="text-[11px] text-muted">Owner: <span class="font-semibold text-ink">${escapeHtml(owner.name)}</span> (${escapeHtml(owner.email)})</p>` : ''}
            </div>
            ${proj ? `<a href="#/projects/${projId}" class="inline-flex h-8 self-start items-center justify-center rounded-lg px-3.5 text-xs font-semibold border border-black/[0.06] hover:bg-paper/40 transition-colors shrink-0">View Project</a>` : ''}
          </div>

          ${app.message ? `
            <div class="bg-paper/40 border border-black/[0.03] rounded-lg p-3 text-xs text-muted">
              <span class="font-bold text-ink">Your note:</span> ${escapeHtml(app.message)}
            </div>
          ` : ''}

          ${app.status === 'Accepted' ? `
            <p class="text-[11px] font-semibold text-sage">✓ You were accepted and added as a collaborator on this project.</p>
          ` : ''}
        </article>
      `;
    }).join('');
    return;
  }

  listContainer.innerHTML = filtered.map((app) => {
    const applicant = app.applicantId && typeof app.applicantId === 'object' ? app.applicantId : null;
    const proj = app.projectId && typeof app.projectId === 'object' ? app.projectId : null;
    const projId = getEntityId(app.projectId);
    const applicantName = applicant?.name || 'Developer';
    const initials = applicantName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase();

    return `
      <article class="border border-black/[0.04] bg-paper-strong shadow-card rounded-xl p-5 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div class="flex items-start gap-3">
            <div class="w-9 h-9 rounded-full bg-sage-light flex items-center justify-center text-xs font-bold text-sage shrink-0">${escapeHtml(initials)}</div>
            <div class="space-y-1">
              <div class="flex items-center gap-2 flex-wrap">
                <h3 class="text-sm font-bold text-ink">${escapeHtml(applicantName)}</h3>
                ${renderApplicationStatusBadge(app.status)}
              </div>
              <p class="text-[11px] text-muted">${escapeHtml(applicant?.email || '')}</p>
              ${proj ? `<p class="text-[11px] text-muted">For project: <a href="#/projects/${projId}" class="font-semibold text-ink hover:underline">${escapeHtml(proj.title)}</a></p>` : ''}
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            ${app.status === 'Pending' ? `
              <button class="app-accept-btn inline-flex h-8 items-center justify-center rounded-lg px-3.5 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-colors" data-id="${app._id}">Accept</button>
              <button class="app-reject-btn inline-flex h-8 items-center justify-center rounded-lg px-3.5 text-xs font-semibold border border-black/[0.06] hover:bg-paper/40 text-muted hover:text-ink transition-colors" data-id="${app._id}">Reject</button>
            ` : `
              <span class="text-[10px] font-semibold text-muted">Reviewed ${new Date(app.updatedAt || app.appliedAt || Date.now()).toLocaleDateString()}</span>
            `}
          </div>
        </div>

        ${app.message ? `
          <div class="bg-paper/40 border border-black/[0.03] rounded-lg p-3 text-xs text-ink">
            ${escapeHtml(app.message)}
          </div>
        ` : ''}

        ${(applicant?.skills || []).length > 0 ? `
          <div class="flex flex-wrap gap-1.5">
            ${applicant.skills.map((skill) => `<span class="text-[10px] font-semibold px-2 py-0.5 bg-paper text-muted rounded">${escapeHtml(skill)}</span>`).join('')}
          </div>
        ` : ''}
      </article>
    `;
  }).join('');

  listContainer.querySelectorAll('.app-accept-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      btn.disabled = true;
      btn.textContent = 'Accepting...';
      try {
        await apiCall(`/applications/${id}/accept`, { method: 'PATCH' });
        safeShowToast('Application accepted and collaborator added to project!', 'success');
        await hydrateApplicationsPage(container);
      } catch (err) {
        safeShowToast(err.message || 'Unable to accept application.', 'error');
        btn.disabled = false;
        btn.textContent = 'Accept';
      }
    });
  });

  listContainer.querySelectorAll('.app-reject-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      btn.disabled = true;
      btn.textContent = 'Rejecting...';
      try {
        await apiCall(`/applications/${id}/reject`, { method: 'PATCH' });
        safeShowToast('Application rejected.', 'info');
        await hydrateApplicationsPage(container);
      } catch (err) {
        safeShowToast(err.message || 'Unable to reject application.', 'error');
        btn.disabled = false;
        btn.textContent = 'Reject';
      }
    });
  });
}

// --- Project Details View ---
function renderProjectDetailView() {
  const div = document.createElement('div');
  div.className = 'space-y-8 pb-12';

  const cachedProj =
    (getEntityId(state.activeProjectDetail) === String(state.activeProjectId) ? state.activeProjectDetail : null) ||
    (state.myProjects || []).find((p) => String(p._id) === String(state.activeProjectId)) ||
    (state.exploreProjects || []).find((p) => String(p._id) === String(state.activeProjectId)) ||
    (state.projects || []).find((p) => String(p._id) === String(state.activeProjectId));

  if (cachedProj) {
    renderProjectDetailContent(div, cachedProj);
  } else {
    div.innerHTML = `
      <div class="border border-black/[0.04] bg-white rounded-xl p-12 text-center text-xs text-muted animate-pulse">
        Loading project brief...
      </div>
    `;
  }

  void hydrateProjectDetailView(div, state.activeProjectId);
  return div;
}

async function hydrateProjectDetailView(container, projectId) {
  if (!projectId) return;

  try {
    const res = await apiCall(`/projects/${projectId}`);
    if (!res || !res.success || !res.data) {
      throw new Error('Project brief not found');
    }

    const proj = res.data;
    state.activeProjectDetail = proj;

    if (isProjectOwner(proj)) {
      try {
        const recRes = await apiCall('/applications/received');
        if (recRes && recRes.success) {
          state.receivedApplications = Array.isArray(recRes.data) ? recRes.data : [];
        }
      } catch (err) {
        console.warn('Unable to load received applications for project:', err);
      }
    } else {
      try {
        const mineRes = await apiCall('/applications/mine');
        if (mineRes && mineRes.success) {
          state.myApplications = Array.isArray(mineRes.data) ? mineRes.data : [];
        }
      } catch (err) {
        console.warn('Unable to load user application status:', err);
      }
    }

    if (isProjectMember(proj)) {
      try {
        const tasksRes = await apiCall(`/tasks?projectId=${projectId}`);
        if (tasksRes && tasksRes.success) {
          state.projectTasks[projectId] = Array.isArray(tasksRes.data) ? tasksRes.data : [];
        }
      } catch (err) {
        console.warn('Unable to load project tasks:', err);
        state.projectTasks[projectId] = [];
      }
    } else {
      delete state.projectTasks[projectId];
    }

    if (state.activeView === 'project-details' && String(state.activeProjectId) === String(projectId)) {
      renderProjectDetailContent(container, proj);
    }
  } catch (err) {
    if (state.activeView === 'project-details' && String(state.activeProjectId) === String(projectId)) {
      container.innerHTML = `
        <div class="py-12 text-center space-y-3">
          <h2 class="text-lg font-bold text-ink">Project brief not found</h2>
          <p class="text-xs text-muted">${escapeHtml(err.message || 'This listing may have been archived or removed.')}</p>
          <div class="flex items-center justify-center gap-3 pt-2">
            <a href="#/explore" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold border border-black/[0.06] hover:bg-paper/40 transition-colors">Explore Projects</a>
            <a href="#/projects" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-all duration-200">My Projects</a>
          </div>
        </div>
      `;
    }
  }
}

function renderProjectDetailContent(div, proj) {
  if (!state.projectTabStates) {
    state.projectTabStates = {};
  }
  if (!state.projectTabStates[proj._id]) {
    state.projectTabStates[proj._id] = 'overview';
  }

  if (!state.projectDiscussions) {
    state.projectDiscussions = {};
  }
  if (!state.projectDiscussions[proj._id]) {
    state.projectDiscussions[proj._id] = [];
  }

  if (!state.projectFiles) {
    state.projectFiles = {};
  }
  if (!state.projectFiles[proj._id]) {
    state.projectFiles[proj._id] = [];
  }

  const owner = proj.ownerId && typeof proj.ownerId === 'object' ? proj.ownerId : null;
  const isOwner = isProjectOwner(proj);
  const myApp = !isOwner ? getUserApplicationForProject(proj._id) : null;
  const projectReceivedApps = isOwner
    ? (state.receivedApplications || []).filter((a) => getEntityId(a.projectId) === String(proj._id))
    : [];
  const pendingCount = projectReceivedApps.filter((a) => a.status === 'Pending').length;
  const collaborators = Array.isArray(proj.collaborators) ? proj.collaborators : [];
  const teamCount = collaborators.length + 1;
  const currentTab = (!isOwner && state.projectTabStates[proj._id] === 'applications')
    ? 'overview'
    : state.projectTabStates[proj._id];
  const backHash = isOwner ? '#/projects' : '#/explore';
  const backLabel = isOwner ? 'My Projects' : 'Explore Projects';

  let headerActionHtml = '';
  if (isOwner) {
    headerActionHtml = `
      <button id="detail-edit-btn" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold border border-black/[0.06] bg-paper-strong hover:bg-paper/40 transition-all duration-200">
        Edit Brief
      </button>
      <button id="detail-delete-btn" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold border border-coral text-coral hover:bg-coral-light/20 transition-all duration-200">
        Delete
      </button>
    `;
  } else if (myApp) {
    headerActionHtml = `
      <div class="flex items-center gap-2">
        ${renderApplicationStatusBadge(myApp.status)}
        <a href="#/applications" class="inline-flex h-9 items-center justify-center rounded-lg px-3.5 text-xs font-semibold border border-black/[0.06] hover:bg-paper/40 transition-colors">
          Track Application
        </a>
      </div>
    `;
  } else if (proj.status === 'Closed') {
    headerActionHtml = `
      <span class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-paper text-muted border border-black/[0.06]">
        Applications Closed
      </span>
    `;
  } else {
    headerActionHtml = `
      <button id="detail-apply-btn" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-all duration-200 hover-lift">
        Apply to project
      </button>
    `;
  }

  div.innerHTML = `
    <!-- Top breadcrumb and page back -->
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2 text-xs font-semibold text-muted">
        <a href="${backHash}" class="hover:text-ink transition-colors">${backLabel}</a>
        <span>/</span>
        <span class="text-ink truncate max-w-[120px] sm:max-w-xs">${escapeHtml(proj.title)}</span>
      </div>
      <a href="${backHash}" class="text-xs font-bold text-muted hover:text-ink transition-colors">&larr; Back to ${backLabel}</a>
    </div>

    <!-- Project Identity Header Banner -->
    <div class="border border-black/[0.04] bg-paper-strong p-6 sm:p-8 rounded-2xl shadow-card space-y-6">
      <div class="flex flex-col md:flex-row md:items-start justify-between gap-6">
        <div class="space-y-3">
          <div class="flex items-center gap-3 flex-wrap">
            <h1 class="text-2xl font-bold font-display text-ink tracking-tight">${escapeHtml(proj.title)}</h1>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${
              proj.status === 'Open' ? 'bg-sage-light text-sage' : 'bg-gold-light text-gold'
            }">${escapeHtml(proj.status)}</span>
          </div>
          <p class="text-xs leading-relaxed text-muted max-w-3xl">${escapeHtml(proj.description)}</p>
        </div>
        
        <div class="flex items-center gap-2 shrink-0 self-start">
          ${headerActionHtml}
        </div>
      </div>

      <!-- Quick Metrics Grid -->
      <div class="grid gap-4 grid-cols-2 md:grid-cols-4 border-t border-black/[0.04] pt-6">
        <div class="space-y-0.5">
          <p class="text-[9px] font-bold uppercase tracking-wider text-muted font-display">Creator</p>
          <p class="text-xs font-bold text-ink truncate">${escapeHtml(owner ? owner.name : 'Originator')}</p>
        </div>
        <div class="space-y-0.5">
          <p class="text-[9px] font-bold uppercase tracking-wider text-muted font-display">Active Team</p>
          <p class="text-xs font-bold text-ink">${teamCount} member${teamCount === 1 ? '' : 's'}</p>
        </div>
        <div class="space-y-0.5">
          <p class="text-[9px] font-bold uppercase tracking-wider text-muted font-display">Tech Stack</p>
          <p class="text-xs font-bold text-ink truncate">${escapeHtml((proj.techStack || []).slice(0, 2).join(', '))} ${(proj.techStack || []).length > 2 ? '...' : ''}</p>
        </div>
        <div class="space-y-0.5">
          <p class="text-[9px] font-bold uppercase tracking-wider text-muted font-display">Date Listed</p>
          <p class="text-xs font-bold text-ink">${new Date(proj.createdAt || Date.now()).toLocaleDateString()}</p>
        </div>
      </div>
    </div>

    <!-- Navigation Tabs -->
    <div class="flex items-center gap-1 border-b border-black/[0.04] overflow-x-auto">
      <button id="tab-overview" class="px-5 py-3.5 border-b-2 text-xs font-bold font-display uppercase tracking-wider focus:outline-none shrink-0 ${currentTab === 'overview' ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'}">
        📁 Overview
      </button>
      ${isOwner ? `
        <button id="tab-applications" class="px-5 py-3.5 border-b-2 text-xs font-bold font-display uppercase tracking-wider focus:outline-none shrink-0 ${currentTab === 'applications' ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'}">
          📨 Applications (${pendingCount > 0 ? `${pendingCount} Pending` : projectReceivedApps.length})
        </button>
      ` : ''}
      <button id="tab-tasks" class="px-5 py-3.5 border-b-2 text-xs font-bold font-display uppercase tracking-wider focus:outline-none shrink-0 ${currentTab === 'tasks' ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'}">
        ✓ Tasks & Kanban
      </button>
      <button id="tab-discussion" class="px-5 py-3.5 border-b-2 text-xs font-bold font-display uppercase tracking-wider focus:outline-none shrink-0 ${currentTab === 'discussion' ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'}">
        💬 Discussion
      </button>
      <button id="tab-progress" class="px-5 py-3.5 border-b-2 text-xs font-bold font-display uppercase tracking-wider focus:outline-none shrink-0 ${currentTab === 'progress' ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'}">
        📈 Progress Tracker
      </button>
    </div>

    <!-- Tab View Contents -->
    <div class="mt-4" id="project-details-tab-content">
      <!-- Hydrated dynamically -->
    </div>
  `;

  // Hydrate Tab View
  hydrateProjectTabContent(div, proj);

  // Wire Tab Switches
  const tabs = isOwner ? ['overview', 'applications', 'tasks', 'discussion', 'progress'] : ['overview', 'tasks', 'discussion', 'progress'];
  tabs.forEach(tabName => {
    const tabBtn = div.querySelector(`#tab-${tabName}`);
    if (tabBtn) {
      tabBtn.addEventListener('click', () => {
        state.projectTabStates[proj._id] = tabName;
        renderProjectDetailContent(div, proj);
      });
    }
  });

  // Action button list wires
  const applyBtn = div.querySelector('#detail-apply-btn');
  if (applyBtn) {
    applyBtn.addEventListener('click', () => {
      try {
        if (typeof openApplyModal === 'function') {
          openApplyModal(proj);
        }
      } catch (e) {
        console.warn('Apply modal error:', e);
      }
    });
  }

  const deleteBtn = div.querySelector('#detail-delete-btn');
  if (deleteBtn) {
    deleteBtn.addEventListener('click', () => {
      try {
        if (typeof handleDeleteProject === 'function') {
          handleDeleteProject(proj._id);
        }
      } catch (e) {
        console.warn('Delete project error:', e);
      }
    });
  }

  const editBtn = div.querySelector('#detail-edit-btn');
  if (editBtn) {
    editBtn.addEventListener('click', () => {
      try {
        if (typeof openEditProjectModal === 'function') {
          openEditProjectModal(proj);
        }
      } catch (e) {
        console.warn('Edit project modal error:', e);
      }
    });
  }
}

function hydrateProjectTabContent(container, proj) {
  const contentNode = container.querySelector('#project-details-tab-content');
  if (!contentNode) return;

  const owner = proj.ownerId && typeof proj.ownerId === 'object' ? proj.ownerId : null;
  const isOwner = isProjectOwner(proj);
  const collaborators = Array.isArray(proj.collaborators) ? proj.collaborators : [];
  const myApp = !isOwner ? getUserApplicationForProject(proj._id) : null;
  const currentTab = state.projectTabStates[proj._id];

  if (currentTab === 'overview') {
    const ownerInitials = owner?.name ? owner.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : 'M';
    contentNode.innerHTML = `
      <div class="grid gap-6 lg:grid-cols-[65%_35%]">
        
        <!-- Left: Stack, application status, and attachments -->
        <div class="space-y-6">
          
          <!-- Stack requirements -->
          <div class="border border-black/[0.04] bg-paper-strong shadow-card rounded-2xl p-6 space-y-4">
            <h3 class="text-xs font-bold text-ink font-display uppercase tracking-wider">Required Technology Stack</h3>
            <div class="flex flex-wrap gap-2">
              ${(proj.techStack || []).map(tag => `
                <span class="px-3.5 py-1.5 bg-paper text-ink border border-black/[0.03] text-xs font-semibold rounded-lg hover:border-black/[0.08] transition-all duration-200">${escapeHtml(tag)}</span>
              `).join('') || '<p class="text-xs text-muted">No technology stack tags specified.</p>'}
            </div>
          </div>

          ${myApp ? `
            <div class="border border-black/[0.04] bg-paper-strong shadow-card rounded-2xl p-6 space-y-3">
              <div class="flex items-center justify-between">
                <h3 class="text-xs font-bold text-ink font-display uppercase tracking-wider">Your Application</h3>
                ${renderApplicationStatusBadge(myApp.status)}
              </div>
              ${myApp.message ? `<p class="text-xs text-muted bg-paper/40 border border-black/[0.03] rounded-xl p-3">${escapeHtml(myApp.message)}</p>` : ''}
              <p class="text-[11px] text-muted">
                ${myApp.status === 'Accepted'
                  ? 'You have been accepted and listed in the Team Directory below.'
                  : myApp.status === 'Rejected'
                  ? 'This application was declined by the project owner.'
                  : 'Your application is pending review by the project owner.'}
              </p>
            </div>
          ` : ''}

          <!-- Shared Files -->
          <div class="border border-black/[0.04] bg-paper-strong shadow-card rounded-2xl p-6 space-y-4">
            <div class="flex items-center justify-between border-b border-black/[0.03] pb-3.5">
              <h3 class="text-xs font-bold text-ink font-display uppercase tracking-wider">Shared Attachments</h3>
              <button id="add-file-btn" class="inline-flex h-7 items-center justify-center rounded-lg border border-black/[0.06] hover:bg-paper/40 px-2.5 text-[10px] font-bold text-ink">
                Upload File
              </button>
            </div>
            
            <div class="space-y-3" id="shared-files-list">
              <!-- dynamic files -->
            </div>
          </div>

        </div>

        <!-- Right: Team & Creator details -->
        <div class="space-y-6">
          <div class="border border-black/[0.04] bg-paper-strong shadow-card rounded-2xl p-6 space-y-4">
            <h3 class="text-xs font-bold text-ink font-display uppercase tracking-wider">Brief Originator</h3>
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-full bg-sage-light flex items-center justify-center text-xs font-bold text-sage shrink-0">
                ${escapeHtml(ownerInitials)}
              </div>
              <div class="min-w-0">
                <h4 class="text-xs font-bold text-ink truncate">${escapeHtml(owner ? owner.name : 'Maker Partner')}</h4>
                <p class="text-[10px] text-muted truncate">${escapeHtml(owner ? owner.email : '')}</p>
              </div>
            </div>
            ${owner?.bio ? `<p class="text-[11px] text-muted leading-relaxed">${escapeHtml(owner.bio)}</p>` : ''}
            ${(owner?.skills || []).length > 0 ? `
              <div class="flex flex-wrap gap-1">
                ${owner.skills.map(s => `<span class="text-[9px] font-semibold px-2 py-0.5 bg-paper text-muted rounded">${escapeHtml(s)}</span>`).join('')}
              </div>
            ` : ''}
            <div class="pt-3 border-t border-black/[0.03] flex items-center gap-2">
              <span class="w-1.5 h-1.5 rounded-full bg-sage"></span>
              <span class="text-[10px] font-semibold text-muted">Project owner</span>
            </div>
          </div>

          <div class="border border-black/[0.04] bg-paper-strong shadow-card rounded-2xl p-6 space-y-4">
            <h3 class="text-xs font-bold text-ink font-display uppercase tracking-wider">Team Directory (${collaborators.length + 1})</h3>
            <div class="space-y-3.5">
              <div class="flex items-center justify-between text-xs font-semibold">
                <div class="flex items-center gap-3 min-w-0">
                  <div class="w-7 h-7 rounded-full bg-paper border border-black/[0.04] shadow-premium flex items-center justify-center text-[9px] shrink-0">${escapeHtml(ownerInitials)}</div>
                  <div class="min-w-0">
                    <span class="text-ink block truncate">${escapeHtml(owner ? owner.name : 'Maker Partner')}</span>
                  </div>
                </div>
                <span class="text-[9px] bg-gold-light text-gold font-bold px-2 py-0.5 rounded-full shrink-0">Owner</span>
              </div>
              ${collaborators.length === 0
                ? `<p class="text-[10px] text-muted pt-1">No accepted collaborators yet.</p>`
                : collaborators.map((collab) => {
                    const collabObj = typeof collab === 'object' ? collab : null;
                    const collabName = collabObj?.name || 'Collaborator';
                    const collabInitials = collabName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
                    return `
                      <div class="flex items-center justify-between text-xs font-semibold pt-2 border-t border-black/[0.03]">
                        <div class="flex items-center gap-3 min-w-0">
                          <div class="w-7 h-7 rounded-full bg-sage-light flex items-center justify-center text-[9px] font-bold text-sage shrink-0">${escapeHtml(collabInitials)}</div>
                          <div class="min-w-0">
                            <span class="text-ink block truncate">${escapeHtml(collabName)}</span>
                            ${collabObj?.email ? `<span class="text-[10px] text-muted font-normal block truncate">${escapeHtml(collabObj.email)}</span>` : ''}
                          </div>
                        </div>
                        <span class="text-[9px] bg-sage-light text-sage font-bold px-2 py-0.5 rounded-full shrink-0">Collaborator</span>
                      </div>
                    `;
                  }).join('')}
            </div>
          </div>
        </div>

      </div>
    `;

    // Hydrate Files
    const filesList = contentNode.querySelector('#shared-files-list');
    const files = state.projectFiles[proj._id] || [];
    if (files.length === 0) {
      filesList.innerHTML = `<p class="text-xs text-muted py-2">No attachments shared yet.</p>`;
    } else {
      filesList.innerHTML = files.map((f, index) => `
        <div class="flex items-center justify-between p-3 border border-black/[0.02] bg-paper/20 rounded-xl text-xs">
          <div class="flex items-center gap-3 min-w-0">
            <span class="text-lg">📄</span>
            <div class="min-w-0">
              <p class="font-bold text-ink truncate">${f.name}</p>
              <p class="text-[9px] text-muted">Uploaded by ${f.uploader} &middot; ${f.size}</p>
            </div>
          </div>
          <button class="delete-file-btn text-muted hover:text-coral font-bold text-xs" data-idx="${index}">&times;</button>
        </div>
      `).join('');

      // File deletes
      contentNode.querySelectorAll('.delete-file-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const idx = parseInt(e.target.getAttribute('data-idx'));
          state.projectFiles[proj._id].splice(idx, 1);
          showToast('Attachment deleted successfully', 'success');
          renderApp();
        });
      });
    }

    // Attach File Upload triggers
    contentNode.querySelector('#add-file-btn').addEventListener('click', () => {
      const modalContent = `
        <form id="upload-file-form" class="space-y-4">
          <div class="space-y-1">
            <label class="block text-xs font-semibold text-ink">Attachment Name</label>
            <input type="text" id="file-name" placeholder="e.g. database-specs.pdf" required class="w-full px-3 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs focus:outline-none input-premium" />
          </div>
          
          <div class="space-y-1">
            <label class="block text-xs font-semibold text-ink">File Size Estimate</label>
            <input type="text" id="file-size" placeholder="e.g. 350 KB" required class="w-full px-3 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs focus:outline-none input-premium" />
          </div>
          
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" id="modal-cancel-btn" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold border border-black/[0.06] hover:bg-paper/40 transition-colors">Cancel</button>
            <button type="submit" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-colors">Upload</button>
          </div>
        </form>
      `;
      openModal('Upload Attachment File', modalContent);
      document.getElementById('modal-cancel-btn').addEventListener('click', closeModal);
      document.getElementById('upload-file-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('file-name').value;
        const size = document.getElementById('file-size').value;
        
        state.projectFiles[proj._id].push({
          name,
          size,
          uploader: state.currentUser.name,
          initials: state.currentUser.name.split(' ').map(n=>n[0]).join('')
        });
        
        showToast('File uploaded successfully', 'success');
        closeModal();
        renderApp();
      });
    });

  } else if (currentTab === 'applications' && isOwner) {
    const projectApps = (state.receivedApplications || []).filter(
      (app) => getEntityId(app.projectId) === String(proj._id)
    );

    contentNode.innerHTML = `
      <div class="border border-black/[0.04] bg-paper-strong shadow-card rounded-2xl p-6 space-y-5">
        <div class="flex items-center justify-between border-b border-black/[0.03] pb-3">
          <div>
            <h3 class="text-xs font-bold text-ink font-display uppercase tracking-wider">Applications Received</h3>
            <p class="text-[11px] text-muted mt-0.5">Accepting an applicant adds them to this project's collaborators.</p>
          </div>
          <span class="text-[10px] font-bold px-2.5 py-1 rounded-full bg-paper text-muted">${projectApps.length} total</span>
        </div>

        <div class="space-y-4">
          ${projectApps.length === 0
            ? `<p class="text-xs text-muted py-6 text-center">No applications have been submitted to this project yet.</p>`
            : projectApps.map((app) => {
                const applicant = app.applicantId && typeof app.applicantId === 'object' ? app.applicantId : null;
                const applicantName = applicant?.name || 'Developer';
                const initials = applicantName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase();
                return `
                  <div class="border border-black/[0.04] bg-paper/20 rounded-xl p-4 space-y-3">
                    <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div class="flex items-start gap-3">
                        <div class="w-8 h-8 rounded-full bg-sage-light flex items-center justify-center text-[10px] font-bold text-sage shrink-0">${escapeHtml(initials)}</div>
                        <div>
                          <div class="flex items-center gap-2 flex-wrap">
                            <span class="text-xs font-bold text-ink">${escapeHtml(applicantName)}</span>
                            ${renderApplicationStatusBadge(app.status)}
                          </div>
                          <p class="text-[10px] text-muted">${escapeHtml(applicant?.email || '')}</p>
                        </div>
                      </div>
                      <div class="flex items-center gap-2 shrink-0">
                        ${app.status === 'Pending' ? `
                          <button class="proj-app-accept-btn inline-flex h-8 items-center justify-center rounded-lg px-3 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-colors" data-id="${app._id}">Accept</button>
                          <button class="proj-app-reject-btn inline-flex h-8 items-center justify-center rounded-lg px-3 text-xs font-semibold border border-black/[0.06] hover:bg-paper/40 text-muted hover:text-ink transition-colors" data-id="${app._id}">Reject</button>
                        ` : `
                          <span class="text-[10px] font-semibold text-muted">Applied ${new Date(app.appliedAt || app.createdAt || Date.now()).toLocaleDateString()}</span>
                        `}
                      </div>
                    </div>
                    ${app.message ? `<p class="text-xs text-ink bg-white border border-black/[0.03] rounded-lg p-3">${escapeHtml(app.message)}</p>` : ''}
                    ${(applicant?.skills || []).length > 0 ? `
                      <div class="flex flex-wrap gap-1.5">
                        ${applicant.skills.map((skill) => `<span class="text-[9px] font-semibold px-2 py-0.5 bg-white text-muted rounded border border-black/[0.04]">${escapeHtml(skill)}</span>`).join('')}
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
        </div>
      </div>
    `;

    contentNode.querySelectorAll('.proj-app-accept-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        btn.disabled = true;
        btn.textContent = 'Accepting...';
        try {
          await apiCall(`/applications/${id}/accept`, { method: 'PATCH' });
          safeShowToast('Application accepted and collaborator added!', 'success');
          await hydrateProjectDetailView(container, proj._id);
        } catch (err) {
          safeShowToast(err.message || 'Unable to accept application.', 'error');
          btn.disabled = false;
          btn.textContent = 'Accept';
        }
      });
    });

    contentNode.querySelectorAll('.proj-app-reject-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        btn.disabled = true;
        btn.textContent = 'Rejecting...';
        try {
          await apiCall(`/applications/${id}/reject`, { method: 'PATCH' });
          safeShowToast('Application rejected.', 'info');
          await hydrateProjectDetailView(container, proj._id);
        } catch (err) {
          safeShowToast(err.message || 'Unable to reject application.', 'error');
          btn.disabled = false;
          btn.textContent = 'Reject';
        }
      });
    });

  } else if (currentTab === 'tasks') {
    if (!isProjectMember(proj)) {
      contentNode.innerHTML = `
        <div class="border border-dashed border-black/[0.08] bg-white rounded-xl p-10 text-center space-y-2">
          <p class="text-sm font-bold text-ink">Project Task Board Restricted</p>
          <p class="text-xs text-muted">Only the project owner and accepted collaborators can view or manage tasks for this project.</p>
        </div>
      `;
      return;
    }

    const projectTasks = state.projectTasks[proj._id] || [];
    contentNode.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h2 class="text-sm font-bold text-ink uppercase tracking-wider font-display">Task Board for "${escapeHtml(proj.title)}"</h2>
          <p class="text-[11px] text-muted mt-0.5">${projectTasks.length} total task${projectTasks.length === 1 ? '' : 's'} &middot; Collaborators can create, assign, and update progress.</p>
        </div>
        <button id="add-proj-task-btn" class="inline-flex h-8 self-start sm:self-auto items-center justify-center rounded-lg bg-ink text-white hover:bg-black/90 px-3.5 text-xs font-bold hover-lift">
          New Task
        </button>
      </div>
      <div id="project-kanban-root"></div>
    `;

    const kanbanRoot = contentNode.querySelector('#project-kanban-root');
    const reloadProjectTasks = async () => {
      await hydrateProjectDetailView(container, proj._id);
    };

    renderKanbanColumns(kanbanRoot, {
      tasks: projectTasks,
      projContext: proj,
      showProjectBadge: false,
      onReload: reloadProjectTasks
    });

    contentNode.querySelector('#add-proj-task-btn').addEventListener('click', () => {
      openTaskFormModal({
        mode: 'create',
        projectId: proj._id,
        projectObj: proj,
        onSaved: reloadProjectTasks
      });
    });

  } else if (currentTab === 'discussion') {
    // Discussion Board View
    const comments = state.projectDiscussions[proj._id] || [];

    contentNode.innerHTML = `
      <div class="border border-black/[0.04] bg-paper-strong shadow-card rounded-2xl p-6 space-y-6">
        <h3 class="text-xs font-bold text-ink font-display uppercase tracking-wider pb-2 border-b border-black/[0.03]">Team Discussions</h3>
        
        <!-- List existing comments -->
        <div class="space-y-4" id="project-discussion-comments">
          ${comments.map(c => `
            <div class="flex items-start gap-3.5 text-xs">
              <div class="w-8 h-8 rounded-full bg-paper border border-black/[0.04] shadow-premium flex items-center justify-center font-bold text-[10px] text-ink shrink-0">${escapeHtml(c.initials)}</div>
              <div class="space-y-1 leading-relaxed">
                <div class="flex items-baseline gap-2">
                  <span class="font-bold text-ink">${escapeHtml(c.author)}</span>
                  <span class="text-[9px] text-muted">${escapeHtml(c.time)}</span>
                </div>
                <p class="text-muted/95 bg-paper/20 px-3 py-2 border border-black/[0.02] rounded-xl">${escapeHtml(c.content)}</p>
              </div>
            </div>
          `).join('')}
          ${comments.length === 0 ? `<p class="text-xs text-muted text-center py-4">No comments shared yet. Start the conversation!</p>` : ''}
        </div>

        <!-- Add comments form -->
        <form id="add-comment-form" class="space-y-3 pt-4 border-t border-black/[0.03]">
          <div class="space-y-1">
            <label class="block text-[10px] font-bold uppercase tracking-wider text-muted font-display" for="comment-textarea">Post message</label>
            <textarea id="comment-textarea" placeholder="Type a comment or status update..." required rows="3" class="w-full px-4 py-2.5 bg-paper/30 border border-black/[0.06] rounded-lg text-xs text-ink placeholder-muted/50 transition-all duration-200 focus:outline-none input-premium"></textarea>
          </div>
          <button type="submit" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-all duration-200 hover-lift">
            Submit Message
          </button>
        </form>
      </div>
    `;

    // Wire Comment Submissions
    contentNode.querySelector('#add-comment-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const content = document.getElementById('comment-textarea').value;
      const initials = state.currentUser.name ? state.currentUser.name.split(' ').map(n=>n[0]).join('') : 'U';
      
      state.projectDiscussions[proj._id].push({
        author: state.currentUser.name || 'User',
        initials,
        content,
        time: 'Just now'
      });

      showToast('Comment posted successfully', 'success');
      renderApp();
    });

  } else if (currentTab === 'progress') {
    if (!isProjectMember(proj)) {
      contentNode.innerHTML = `
        <div class="border border-dashed border-black/[0.08] bg-white rounded-xl p-10 text-center space-y-2">
          <p class="text-sm font-bold text-ink">Progress Tracker Restricted</p>
          <p class="text-xs text-muted">Project progress metrics are visible to the project owner and accepted collaborators.</p>
        </div>
      `;
      return;
    }

    const grouped = groupTasksByStatus(state.projectTasks[proj._id] || []);
    const ptodo = grouped['To Do'];
    const pinprog = grouped['In Progress'];
    const pdone = grouped['Done'];
    const total = ptodo.length + pinprog.length + pdone.length;
    const progressPercent = total === 0 ? 0 : Math.floor((pdone.length / total) * 100);

    contentNode.innerHTML = `
      <div class="grid gap-6 md:grid-cols-3">
        
        <!-- Progress percentage banner card -->
        <div class="border border-black/[0.04] bg-paper-strong shadow-card rounded-2xl p-6 text-center space-y-3 flex flex-col items-center justify-center">
          <p class="text-[10px] font-bold uppercase tracking-wider text-muted font-display">Completed Tasks</p>
          <div class="text-4xl font-bold font-display text-ink">${progressPercent}%</div>
          <div class="w-full h-2 bg-paper rounded-full overflow-hidden max-w-[120px]">
            <div class="h-full bg-sage" style="width: ${progressPercent}%"></div>
          </div>
        </div>

        <!-- Task metrics grid -->
        <div class="border border-black/[0.04] bg-paper-strong shadow-card rounded-2xl p-6 md:col-span-2 space-y-4">
          <h3 class="text-xs font-bold text-ink font-display uppercase tracking-wider border-b border-black/[0.03] pb-3">Tasks metrics overview</h3>
          
          <div class="grid gap-4 grid-cols-3 text-center text-xs">
            <div class="bg-paper/30 p-3 border border-black/[0.02] rounded-xl">
              <span class="text-base">📁</span>
              <p class="font-bold text-ink mt-1">${ptodo.length}</p>
              <p class="text-[9px] text-muted">To Do</p>
            </div>
            <div class="bg-paper/30 p-3 border border-black/[0.02] rounded-xl">
              <span class="text-base">⚙️</span>
              <p class="font-bold text-ink mt-1">${pinprog.length}</p>
              <p class="text-[9px] text-muted">In Progress</p>
            </div>
            <div class="bg-paper/30 p-3 border border-black/[0.02] rounded-xl">
              <span class="text-base">✓</span>
              <p class="font-bold text-ink mt-1">${pdone.length}</p>
              <p class="text-[9px] text-muted">Done</p>
            </div>
          </div>

          <div class="pt-2 text-[10px] text-muted font-semibold">
            Total tasks defined: <span class="text-ink">${total}</span>
          </div>
        </div>

      </div>
    `;
  }
}

// --- Shared Kanban Rendering & API Actions ---
function renderKanbanColumns(targetNode, { tasks, projContext = null, showProjectBadge = true, onReload }) {
  if (!targetNode) return;

  const grouped = groupTasksByStatus(tasks);
  const columnsMeta = [
    { key: 'To Do', dot: 'bg-blue', label: 'To Do', listId: 'kanban-col-todo', countId: 'kanban-count-todo' },
    { key: 'In Progress', dot: 'bg-gold', label: 'In Progress', listId: 'kanban-col-inprogress', countId: 'kanban-count-inprogress' },
    { key: 'Done', dot: 'bg-sage', label: 'Done', listId: 'kanban-col-done', countId: 'kanban-count-done' }
  ];

  targetNode.innerHTML = `
    <div class="grid gap-6 lg:grid-cols-3">
      ${columnsMeta.map((col) => `
        <div class="space-y-4">
          <div class="flex items-center justify-between border-b border-black/[0.04] pb-2">
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full ${col.dot}"></span>
              <h3 class="text-xs font-bold text-ink uppercase tracking-wide font-display">${col.label}</h3>
            </div>
            <span class="text-[10px] font-semibold bg-paper px-2 py-0.5 rounded text-muted" id="${col.countId}">${grouped[col.key].length}</span>
          </div>
          <div class="space-y-3 min-h-[260px] rounded-xl border border-dashed border-black/[0.04] p-2.5 bg-paper/20" id="${col.listId}">
            ${grouped[col.key].length === 0
              ? `<div class="py-10 text-center text-[10px] text-muted">No tasks in ${col.label}.</div>`
              : grouped[col.key].map((task) => renderKanbanTaskCard(task, projContext, showProjectBadge)).join('')}
          </div>
        </div>
      `).join('')}
    </div>
  `;

  wireKanbanCardActions(targetNode, { tasks, projContext, onReload });
}

function renderKanbanTaskCard(task, projContext = null, showProjectBadge = true) {
  const taskProj = projContext || (typeof task.projectId === 'object' ? task.projectId : null) ||
    (state.accessibleProjects || []).find((p) => String(p._id) === getEntityId(task.projectId)) || null;
  const collaborators = Array.isArray(taskProj?.collaborators) ? taskProj.collaborators : [];
  const assignee = task.assignedTo && typeof task.assignedTo === 'object' ? task.assignedTo : null;
  const assigneeId = getEntityId(task.assignedTo);
  const dueInfo = formatTaskDueDate(task.dueDate, task.status);
  const allowDelete = canDeleteTask(task, taskProj);
  const projTitle = taskProj?.title || (typeof task.projectId === 'object' ? task.projectId?.title : '') || 'Project';

  return `
    <div class="border border-black/[0.04] bg-paper-strong p-4 rounded-xl shadow-premium hover:shadow-card hover:-translate-y-0.5 transition-all duration-200 space-y-3 flex flex-col justify-between" data-task-id="${task._id}">
      <div class="space-y-2">
        <div class="flex items-start justify-between gap-2">
          <h4 class="text-xs font-bold text-ink font-display leading-snug ${task.status === 'Done' ? 'line-through opacity-55' : ''}">${escapeHtml(task.title)}</h4>
          ${renderTaskPriorityBadge(task.priority)}
        </div>

        ${task.description ? `<p class="text-[11px] text-muted leading-relaxed line-clamp-2">${escapeHtml(task.description)}</p>` : ''}

        <div class="flex items-center flex-wrap gap-1.5">
          ${showProjectBadge ? `<a href="#/projects/${getEntityId(task.projectId)}" class="text-[9px] font-bold px-2 py-0.5 bg-paper text-muted hover:text-ink rounded uppercase tracking-wider">${escapeHtml(projTitle)}</a>` : ''}
          ${dueInfo ? `<span class="text-[9px] font-bold px-2 py-0.5 rounded ${dueInfo.isOverdue ? 'bg-coral-light text-coral' : 'bg-paper text-muted'}">📅 ${escapeHtml(dueInfo.label)}</span>` : ''}
        </div>
      </div>

      <div class="space-y-2 pt-2.5 border-t border-black/[0.03]">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 min-w-0">
            ${assignee ? `
              <span class="w-5 h-5 rounded-full bg-sage-light text-sage text-[8px] font-bold flex items-center justify-center shrink-0">
                ${escapeHtml((assignee.name || 'C').split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase())}
              </span>
              <span class="text-[10px] font-semibold text-ink truncate">${escapeHtml(assignee.name)}</span>
            ` : `
              <span class="text-[10px] text-muted">Unassigned</span>
            `}
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button class="edit-task-btn text-[10px] font-semibold text-muted hover:text-ink transition-colors" data-id="${task._id}">Edit</button>
            ${allowDelete ? `<button class="delete-task-btn text-[10px] font-semibold text-muted hover:text-coral transition-colors" data-id="${task._id}">Delete</button>` : ''}
          </div>
        </div>

        <div class="grid grid-cols-2 gap-1.5">
          <select class="task-status-select bg-paper border border-black/[0.05] rounded text-[10px] px-1.5 py-1 font-semibold text-ink outline-none" data-id="${task._id}" aria-label="Task status">
            <option value="To Do" ${task.status === 'To Do' ? 'selected' : ''}>To Do</option>
            <option value="In Progress" ${task.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
            <option value="Done" ${task.status === 'Done' ? 'selected' : ''}>Done</option>
          </select>

          <select class="task-assign-select bg-paper border border-black/[0.05] rounded text-[10px] px-1.5 py-1 font-semibold text-muted outline-none" data-id="${task._id}" aria-label="Assign collaborator" ${collaborators.length === 0 && !assigneeId ? 'disabled title="No accepted collaborators on this project yet"' : ''}>
            <option value="">Unassigned</option>
            ${collaborators.map((c) => {
              const cid = getEntityId(c);
              const cname = typeof c === 'object' ? (c.name || 'Collaborator') : 'Collaborator';
              return `<option value="${escapeHtml(cid)}" ${cid === assigneeId ? 'selected' : ''}>${escapeHtml(cname)}</option>`;
            }).join('')}
          </select>
        </div>
      </div>
    </div>
  `;
}

function wireKanbanCardActions(rootNode, { tasks, projContext, onReload }) {
  rootNode.querySelectorAll('.task-status-select').forEach((select) => {
    select.addEventListener('change', async (e) => {
      const taskId = select.getAttribute('data-id');
      const nextStatus = e.target.value;
      select.disabled = true;
      try {
        await apiCall(`/tasks/${taskId}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus })
        });
        safeShowToast(`Task moved to ${nextStatus}`, 'success');
        if (onReload) await onReload();
      } catch (err) {
        safeShowToast(err.message || 'Unable to update task status.', 'error');
        if (onReload) await onReload();
      }
    });
  });

  rootNode.querySelectorAll('.task-assign-select').forEach((select) => {
    select.addEventListener('change', async (e) => {
      const taskId = select.getAttribute('data-id');
      const assignedTo = e.target.value || null;
      select.disabled = true;
      try {
        await apiCall(`/tasks/${taskId}/assign`, {
          method: 'PATCH',
          body: JSON.stringify({ assignedTo })
        });
        safeShowToast(assignedTo ? 'Task assigned to collaborator.' : 'Task unassigned.', 'success');
        if (onReload) await onReload();
      } catch (err) {
        safeShowToast(err.message || 'Unable to assign task.', 'error');
        if (onReload) await onReload();
      }
    });
  });

  rootNode.querySelectorAll('.edit-task-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const taskId = btn.getAttribute('data-id');
      const task = (tasks || []).find((t) => String(t._id) === String(taskId));
      if (task) {
        openTaskFormModal({
          mode: 'edit',
          projectId: getEntityId(task.projectId),
          projectObj: projContext || (typeof task.projectId === 'object' ? task.projectId : null),
          task,
          onSaved: onReload
        });
      }
    });
  });

  rootNode.querySelectorAll('.delete-task-btn').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const taskId = btn.getAttribute('data-id');
      if (!confirm('Are you sure you want to delete this task?')) return;
      btn.disabled = true;
      try {
        await apiCall(`/tasks/${taskId}`, { method: 'DELETE' });
        safeShowToast('Task deleted successfully', 'success');
        if (onReload) await onReload();
      } catch (err) {
        safeShowToast(err.message || 'Unable to delete task.', 'error');
        btn.disabled = false;
      }
    });
  });
}

// --- Tasks Kanban View ---
function renderTasksView() {
  const div = document.createElement('div');
  div.className = 'space-y-8 pb-12';
  div.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div class="space-y-1">
        <h1 class="text-2xl font-bold font-display text-ink tracking-tight">Tasks Board</h1>
        <p class="text-xs text-muted">Manage persistent tasks across projects you own or collaborate on.</p>
      </div>
      <div class="flex flex-wrap items-center gap-3 self-start sm:self-auto">
        <select id="tasks-project-filter" class="bg-paper-strong border border-black/[0.06] rounded-lg text-xs px-3 py-2 font-semibold text-ink outline-none focus:border-ink/20">
          <option value="All">All Accessible Projects</option>
        </select>
        <button id="task-create-btn" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-all duration-200 hover-lift">
          New Task
        </button>
      </div>
    </div>

    <div id="tasks-board-root">
      <div class="border border-black/[0.04] bg-white rounded-xl p-12 text-center text-xs text-muted animate-pulse">
        Loading workspace tasks...
      </div>
    </div>
  `;

  void hydrateTasksBoard(div).catch((err) => {
    console.error('Unable to load tasks board:', err);
    safeShowToast('Unable to load tasks.', 'error');
  });

  div.querySelector('#tasks-project-filter').addEventListener('change', (e) => {
    state.tasksBoardProjectFilter = e.target.value;
    renderFilteredTasksBoard(div);
  });

  div.querySelector('#task-create-btn').addEventListener('click', () => {
    const preselectedProjId = state.tasksBoardProjectFilter !== 'All' ? state.tasksBoardProjectFilter : null;
    openTaskFormModal({
      mode: 'create',
      projectId: preselectedProjId,
      onSaved: () => hydrateTasksBoard(div)
    });
  });

  return div;
}

async function hydrateTasksBoard(container) {
  const boardRoot = container.querySelector('#tasks-board-root');
  if (boardRoot) {
    boardRoot.innerHTML = '<div class="border border-black/[0.04] bg-white rounded-xl p-12 text-center text-xs text-muted animate-pulse">Loading workspace tasks...</div>';
  }

  const [tasksRes, projectsRes] = await Promise.allSettled([
    apiCall('/tasks'),
    apiCall('/projects')
  ]);

  if (projectsRes.status === 'fulfilled' && projectsRes.value?.success) {
    const allProjects = Array.isArray(projectsRes.value.data) ? projectsRes.value.data : [];
    state.accessibleProjects = allProjects.filter((proj) => isProjectMember(proj));
  }

  if (tasksRes.status === 'fulfilled' && tasksRes.value?.success) {
    state.tasks = Array.isArray(tasksRes.value.data) ? tasksRes.value.data : [];
  } else {
    const errMsg = tasksRes.reason?.message || 'Unable to load tasks.';
    if (boardRoot) {
      boardRoot.innerHTML = `
        <div class="border border-dashed border-black/[0.08] bg-white rounded-xl p-12 text-center space-y-2">
          <p class="text-sm font-bold text-ink">Tasks could not be loaded</p>
          <p class="text-xs text-muted">${escapeHtml(errMsg)}</p>
        </div>
      `;
    }
    safeShowToast(errMsg, 'error');
    return;
  }

  const projectFilter = container.querySelector('#tasks-project-filter');
  if (projectFilter) {
    const accessible = state.accessibleProjects || [];
    if (state.tasksBoardProjectFilter !== 'All' && !accessible.some((p) => String(p._id) === String(state.tasksBoardProjectFilter))) {
      state.tasksBoardProjectFilter = 'All';
    }
    projectFilter.innerHTML = '<option value="All">All Accessible Projects</option>';
    accessible.forEach((p) => {
      const selected = String(state.tasksBoardProjectFilter) === String(p._id) ? 'selected' : '';
      projectFilter.innerHTML += `<option value="${escapeHtml(p._id)}" ${selected}>${escapeHtml(p.title)}</option>`;
    });
  }

  renderFilteredTasksBoard(container);
}

function renderFilteredTasksBoard(container) {
  const boardRoot = container.querySelector('#tasks-board-root');
  if (!boardRoot) return;

  const accessible = state.accessibleProjects || [];
  if (accessible.length === 0 && (state.tasks || []).length === 0) {
    boardRoot.innerHTML = `
      <div class="border border-dashed border-black/[0.08] bg-white rounded-xl p-12 text-center space-y-3">
        <span class="text-3xl block">✓</span>
        <p class="text-sm font-bold text-ink">No accessible project tasks yet</p>
        <p class="text-xs text-muted">Publish a project brief or join a team as an accepted collaborator to start creating and tracking tasks.</p>
        <div class="flex items-center justify-center gap-3 pt-1">
          <a href="#/explore" class="inline-flex h-8 items-center justify-center rounded-lg px-4 text-xs font-semibold border border-black/[0.06] hover:bg-paper/40 transition-colors">Explore Projects</a>
          <a href="#/projects" class="inline-flex h-8 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-colors">My Projects</a>
        </div>
      </div>
    `;
    return;
  }

  const filterId = state.tasksBoardProjectFilter;
  const visibleTasks = filterId === 'All'
    ? (state.tasks || [])
    : (state.tasks || []).filter((t) => getEntityId(t.projectId) === String(filterId));

  renderKanbanColumns(boardRoot, {
    tasks: visibleTasks,
    projContext: null,
    showProjectBadge: filterId === 'All',
    onReload: () => hydrateTasksBoard(container)
  });
}

// --- Team Page ---
function renderTeamView() {
  const div = document.createElement('div');
  div.className = 'space-y-8 pb-12';
  const teammates = state.teammates || [];
  div.innerHTML = `
    <div class="space-y-1"><h1 class="text-2xl font-bold font-display text-ink tracking-tight">Team</h1><p class="text-xs text-muted">People collaborating in your workspace.</p></div>
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      ${teammates.map((member) => `<div class="border border-black/[0.04] bg-paper-strong shadow-card rounded-xl p-5 flex items-center gap-3"><div class="w-10 h-10 rounded-full bg-sage-light flex items-center justify-center text-xs font-bold text-sage">${member.avatar}</div><div><p class="text-sm font-bold text-ink">${member.name}</p><p class="text-xs text-muted">${member.role}</p><p class="text-[10px] mt-1 text-sage capitalize">${member.status}</p></div></div>`).join('') || '<p class="text-xs text-muted">No teammates yet.</p>'}
    </div>`;
  return div;
}

// --- Notifications Page ---
async function hydrateNotifications(container) {
  const root = container.querySelector('#notifications-list');
  if (root) root.innerHTML = '<div class="border border-black/[0.04] bg-paper-strong rounded-xl p-8 text-center text-xs text-muted animate-pulse">Loading notifications...</div>';

  try {
    const [notificationsResult, countResult] = await Promise.all([
      apiCall('/notifications'),
      apiCall('/notifications/unread-count'),
    ]);
    state.notifications = notificationsResult?.success ? (notificationsResult.data || []) : [];
    state.unreadNotificationCount = countResult?.success ? Number(countResult.data?.count || 0) : 0;
    renderNotificationsList(container);
  } catch (err) {
    if (root) root.innerHTML = `<div class="border border-dashed border-coral/20 rounded-xl p-8 text-center text-xs text-coral">${escapeHtml(err.message || 'Unable to load notifications.')}</div>`;
  }
}

function notificationLink(notification) {
  if (notification.relatedTaskId) {
    const projectId = getEntityId(notification.relatedProjectId);
    return projectId ? `#/projects/${projectId}` : '#/tasks';
  }
  if (notification.relatedProjectId) return `#/projects/${getEntityId(notification.relatedProjectId)}`;
  if (notification.relatedApplicationId) return '#/applications';
  return '#/notifications';
}

function renderNotificationsList(container) {
  const root = container.querySelector('#notifications-list');
  if (!root) return;
  const notifications = state.notifications || [];
  root.innerHTML = notifications.length
    ? notifications.map((notification) => `
      <a href="${notificationLink(notification)}" data-notification-id="${escapeHtml(getEntityId(notification))}" class="notification-item block border rounded-xl p-5 flex gap-3 transition-colors ${notification.isRead ? 'border-black/[0.04] bg-paper-strong' : 'border-ink/10 bg-white'}">
        <span class="w-2 h-2 rounded-full mt-1.5 shrink-0 ${notification.isRead ? 'bg-transparent border border-black/[0.12]' : 'bg-coral'}"></span>
        <div class="min-w-0 flex-1">
          <p class="text-sm font-bold text-ink">${escapeHtml(notification.title)}</p>
          <p class="text-xs text-muted mt-1">${escapeHtml(notification.message)}</p>
          <p class="text-[9px] text-muted mt-2">${escapeHtml(notification.createdAt ? new Date(notification.createdAt).toLocaleString() : '')}</p>
        </div>
      </a>
    `).join('')
    : '<div class="border border-dashed border-black/[0.08] rounded-xl p-10 text-center text-xs text-muted">You have no notifications.</div>';

  root.querySelectorAll('.notification-item').forEach((item) => {
    item.addEventListener('click', async () => {
      const id = item.getAttribute('data-notification-id');
      if (!id) return;
      try {
        await apiCall(`/notifications/${id}/read`, { method: 'PATCH' });
        await hydrateNotifications(container);
      } catch (err) {
        safeShowToast(err.message || 'Unable to mark notification as read.', 'error');
      }
    });
  });
}

function renderNotificationsView() {
  const div = document.createElement('div');
  div.className = 'space-y-8 pb-12';
  div.innerHTML = `
    <div class="flex items-center justify-between gap-4">
      <div class="space-y-1"><h1 class="text-2xl font-bold font-display text-ink tracking-tight">Notifications</h1><p class="text-xs text-muted">Recent activity from your workspace.</p></div>
      <button id="mark-all-read-btn" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold border border-black/[0.06] hover:bg-paper/40">Mark all read</button>
    </div>
    <div id="notifications-list" class="space-y-3"></div>`;

  div.querySelector('#mark-all-read-btn').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await apiCall('/notifications/read-all', { method: 'PATCH' });
      await hydrateNotifications(div);
      safeShowToast('All notifications marked as read.', 'success');
    } catch (err) {
      safeShowToast(err.message || 'Unable to update notifications.', 'error');
      button.disabled = false;
    }
  });
  void hydrateNotifications(div);
  return div;
}

// --- My Profile Page ---
function renderProfileView() {
  const div = document.createElement('div');
  div.className = 'space-y-8';
  div.innerHTML = `
    <div class="flex items-center justify-between">
      <div class="space-y-1"><h1 class="text-2xl font-bold font-display text-ink tracking-tight">Public Profile</h1><p class="text-xs text-muted">Manage the public identity visible to potential collaborators.</p></div>
      <a href="#/settings" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold border border-black/[0.06] bg-paper-strong hover:bg-paper/40">Settings</a>
    </div>
    <div id="profile-content" class="border border-black/[0.04] bg-paper-strong shadow-card rounded-xl p-8 text-center text-xs text-muted animate-pulse">Loading profile...</div>`;

  void hydrateProfileView(div);
  return div;
}

async function hydrateProfileView(container) {
  const root = container.querySelector('#profile-content');
  try {
    const result = await apiCall('/users/me');
    if (!result?.success) throw new Error(result?.message || 'Unable to load profile.');
    state.profileData = result.data;
    state.currentUser = { ...state.currentUser, ...result.data.user };
    const user = result.data.user;
    const stats = result.data.statistics;
    const skills = Array.isArray(user.skills) ? user.skills : [];
    root.innerHTML = `
      <div class="space-y-6 text-left">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div class="flex items-center gap-4">
            <div class="w-14 h-14 rounded-xl bg-sage-light flex items-center justify-center text-2xl">${escapeHtml((user.name || 'U').slice(0, 1).toUpperCase())}</div>
            <div><h2 class="text-lg font-bold font-display text-ink leading-tight">${escapeHtml(user.name)}</h2><p class="text-xs text-muted">${escapeHtml(user.email)}</p></div>
          </div>
          ${user.github ? `<a href="${escapeHtml(user.github)}" target="_blank" rel="noopener noreferrer" class="text-xs font-bold text-ink underline">GitHub Profile</a>` : ''}
        </div>
        <div class="border-t border-black/[0.04] pt-6 grid gap-6 md:grid-cols-2">
          <div class="space-y-2"><h4 class="text-[10px] font-bold uppercase tracking-widest text-muted/80">Biography</h4><p class="text-xs leading-relaxed text-ink">${escapeHtml(user.bio || 'No biography provided.')}</p></div>
          <div class="space-y-2"><h4 class="text-[10px] font-bold uppercase tracking-widest text-muted/80">Skills</h4><p class="text-xs leading-relaxed text-ink">${skills.length ? escapeHtml(skills.join(', ')) : 'No skills listed.'}</p></div>
        </div>
        <div class="border-t border-black/[0.04] pt-6 space-y-4">
          <h4 class="text-[10px] font-bold uppercase tracking-widest text-muted/80">Account Metrics</h4>
          <div class="grid gap-4 grid-cols-3 text-center">
            <div class="bg-paper p-4 rounded-xl"><p class="text-xl font-bold font-display text-ink">${stats.projectsCreated}</p><p class="text-[9px] font-bold uppercase text-muted">Projects Created</p></div>
            <div class="bg-paper p-4 rounded-xl"><p class="text-xl font-bold font-display text-ink">${stats.acceptedCollaborations}</p><p class="text-[9px] font-bold uppercase text-muted">Accepted Collaborations</p></div>
            <div class="bg-paper p-4 rounded-xl"><p class="text-xl font-bold font-display text-ink">${stats.completedTasks}</p><p class="text-[9px] font-bold uppercase text-muted">Completed Tasks</p></div>
          </div>
        </div>
      </div>`;
  } catch (err) {
    root.innerHTML = `<p class="text-xs text-coral">${escapeHtml(err.message || 'Unable to load profile.')}</p>`;
  }
}

// --- Settings Page ---
function renderSettingsView() {
  const div = document.createElement('div');
  div.className = 'space-y-8 max-w-2xl';
  div.innerHTML = `
    <div class="space-y-1">
      <h1 class="text-2xl font-bold font-display text-ink tracking-tight">Workspace Settings</h1>
      <p class="text-xs text-muted">Manage profile details, system preferences, and notification defaults.</p>
    </div>
    
    <div class="space-y-6">
      <form id="settings-form" class="space-y-6">
        <!-- Account Card -->
        <div class="border border-black/[0.04] bg-paper-strong shadow-card rounded-xl p-6 space-y-4">
          <h3 class="text-sm font-bold text-ink font-display uppercase tracking-wide pb-2 border-b border-black/[0.03]">Account details</h3>
          
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="space-y-1">
              <label class="block text-xs font-semibold text-ink">Display Name</label>
              <input 
                type="text" 
                id="settings-name" 
                value="${state.currentUser.name || ''}" 
                required 
  
                class="w-full px-4 py-2.5 bg-paper/30 border border-black/[0.06] rounded-lg text-xs text-ink placeholder-muted/50 transition-all duration-200 focus:outline-none input-premium"
              />
            </div>
            
            <div class="space-y-1">
              <label class="block text-xs font-semibold text-ink">Email Address</label>
              <input 
                type="email" 
                id="settings-email" 
                value="${state.currentUser.email || ''}" 
                required 
                class="w-full px-4 py-2.5 bg-paper/30 border border-black/[0.06] rounded-lg text-xs text-ink placeholder-muted/50 transition-all duration-200 focus:outline-none input-premium"
              />
            </div>
          </div>
          
          <div class="space-y-1">
            <label class="block text-xs font-semibold text-ink">Biography</label>
            <textarea id="settings-bio" rows="3" maxlength="500" class="w-full px-4 py-2.5 bg-paper/30 border border-black/[0.06] rounded-lg text-xs text-ink placeholder-muted/50 focus:outline-none input-premium">${escapeHtml(state.currentUser.bio || '')}</textarea>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="space-y-1">
              <label class="block text-xs font-semibold text-ink">GitHub Profile URL</label>
              <input type="url" id="settings-github" value="${escapeHtml(state.currentUser.github || '')}" maxlength="200" placeholder="https://github.com/username" class="w-full px-4 py-2.5 bg-paper/30 border border-black/[0.06] rounded-lg text-xs text-ink focus:outline-none input-premium" />
            </div>
            <div class="space-y-1">
              <label class="block text-xs font-semibold text-ink">Skills</label>
              <input type="text" id="settings-skills" value="${escapeHtml(Array.isArray(state.currentUser.skills) ? state.currentUser.skills.join(', ') : '')}" maxlength="500" placeholder="TypeScript, React, MongoDB" class="w-full px-4 py-2.5 bg-paper/30 border border-black/[0.06] rounded-lg text-xs text-ink focus:outline-none input-premium" />
            </div>
          </div>
        </div>

        <!-- Preferences Checkbox Cards -->
        <div class="border border-black/[0.04] bg-paper-strong shadow-card rounded-xl p-6 space-y-4">
          <h3 class="text-sm font-bold text-ink font-display uppercase tracking-wide pb-2 border-b border-black/[0.03]">Preferences</h3>
          
          <div class="space-y-3">
            <div class="flex items-center gap-3">
              <input type="checkbox" id="pref-email" defaultChecked class="rounded border-black/[0.1] bg-white cursor-pointer" />
              <label for="pref-email" class="text-xs text-ink font-medium cursor-pointer">Receive weekly summary reports by email</label>
            </div>
            
            <div class="flex items-center gap-3">
              <input type="checkbox" id="pref-activity" defaultChecked class="rounded border-black/[0.1] bg-white cursor-pointer" />
              <label for="pref-activity" class="text-xs text-ink font-medium cursor-pointer">Notify when collaborator applies to my projects</label>
            </div>
          </div>
        </div>

        <div class="flex gap-3">
          <button type="submit" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-all duration-200 hover-lift">
            Save Changes
          </button>
          <a href="#/profile" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold border border-black/[0.06] hover:bg-paper/40 transition-all duration-200">
            Cancel
          </a>
        </div>
      </form>
      
      <!-- Danger Zone Card -->
      <div class="border border-coral/[0.2] bg-coral-light/20 rounded-xl p-6 space-y-3">
        <h3 class="text-sm font-bold text-coral font-display uppercase tracking-wide">Danger Zone</h3>
        <p class="text-xs text-muted">Removing your profile is permanent and will delete all your hosted briefs.</p>
        <button id="delete-profile-btn" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-coral text-white hover:bg-coral/90 transition-all duration-200">
          Delete Profile Account
        </button>
      </div>
    </div>
  `;

  const form = div.querySelector('#settings-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitButton = e.currentTarget.querySelector('button[type="submit"]');
    if (submitButton.disabled) return;

    const name = div.querySelector('#settings-name').value.trim();
    const bio = div.querySelector('#settings-bio').value.trim();
    const github = div.querySelector('#settings-github').value.trim();
    const skills = div.querySelector('#settings-skills').value.split(',').map((skill) => skill.trim()).filter(Boolean);

    if (name.length < 2) {
      showToast('Name must be at least 2 characters.', 'error');
      return;
    }
    if (github && !/^https?:\/\/[^\s]+$/i.test(github)) {
      showToast('GitHub profile must be a valid URL.', 'error');
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = 'Saving...';
    try {
      const result = await apiCall('/users/me', { method: 'PUT', body: JSON.stringify({ name, bio, github, skills }) });
      if (result?.success) {
        state.currentUser = { ...state.currentUser, ...result.data };
        showToast('Settings saved successfully', 'success');
        renderApp();
      }
    } catch (err) {
      showToast(err.message || 'Unable to save settings.', 'error');
      submitButton.disabled = false;
      submitButton.textContent = 'Save Changes';
    }
  });

  const deleteBtn = div.querySelector('#delete-profile-btn');
  deleteBtn.addEventListener('click', () => {
    showToast('Profile deletion is not available in this workspace.', 'warning');
  });

  return div;
}

// --- Auth Operations Handlers ---
async function handleLogout() {
  try {
    await apiCall('/auth/logout', { method: 'POST' });
  } catch (error) {
    console.warn('Unable to notify the server about logout:', error);
  }

  // Clear all stored auth data and reset in-memory state
  clearAuthSession();

  // Show logout confirmation
  if (typeof showToast === 'function') {
    showToast('Logged out successfully.', 'success');
  }

  // Navigate to landing page
  navigate('#/');
}

// --- Action handlers ---
async function handleDeleteProject(id) {
  if (!confirm('Are you sure you want to delete this project brief?')) return;
  
  try {
    await apiCall(`/projects/${id}`, { method: 'DELETE' });
  } catch (err) {
    showToast(err.message || 'Unable to delete the project.', 'error');
    return;
  }

  state.projects = (state.projects || []).filter(p => String(p._id) !== String(id));
  state.myProjects = (state.myProjects || []).filter(p => String(p._id) !== String(id));
  state.exploreProjects = (state.exploreProjects || []).filter(p => String(p._id) !== String(id));
  if (getEntityId(state.activeProjectDetail) === String(id)) {
    state.activeProjectDetail = null;
  }

  showToast('Project brief deleted successfully', 'success');
  navigate('#/projects');
}

// --- Modal System implementation ---

function openModal(title, contentHtml) {
  const modalContainer = document.getElementById('modal-container');
  if (!modalContainer) return;
  
  modalContainer.className = 'fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm transition-opacity duration-300';
  modalContainer.innerHTML = `
    <div class="bg-paper-strong w-full max-w-md border border-black/[0.04] shadow-popover rounded-xl overflow-hidden p-6 space-y-4 animate-view-enter pointer-events-auto">
      <div class="flex items-center justify-between border-b border-black/[0.04] pb-3">
        <h3 class="text-sm font-bold font-display text-ink uppercase tracking-wide">${title}</h3>
        <button id="modal-close-btn" class="w-6 h-6 flex items-center justify-center rounded hover:bg-paper text-muted">&times;</button>
      </div>
      <div>
        ${contentHtml}
      </div>
    </div>
  `;
  
  modalContainer.querySelector('#modal-close-btn').addEventListener('click', closeModal);
}

function closeModal() {
  const modalContainer = document.getElementById('modal-container');
  if (!modalContainer) return;
  
  modalContainer.className = 'fixed inset-0 z-50 pointer-events-none flex items-center justify-center';
  modalContainer.innerHTML = '';
}

function openCreateProjectModal() {
  const content = `
    <form id="create-project-form" class="space-y-4">
      <div class="space-y-1">
        <label class="block text-xs font-semibold text-ink">Project Title</label>
        <input type="text" id="p-title" placeholder="e.g. Design-system toolkit" required minlength="2" class="w-full px-3 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs focus:outline-none input-premium" />
      </div>
      
      <div class="space-y-1">
        <label class="block text-xs font-semibold text-ink">Description Brief</label>
        <textarea id="p-desc" placeholder="Provide detailed scoping parameters (at least 10 characters)..." required minlength="10" rows="4" class="w-full px-3 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs focus:outline-none input-premium"></textarea>
      </div>
      
      <div class="space-y-1">
        <label class="block text-xs font-semibold text-ink">Tech Stack (comma separated)</label>
        <input type="text" id="p-stack" placeholder="React, Tailwind, MDX" required class="w-full px-3 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs focus:outline-none input-premium" />
      </div>
      
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" id="modal-cancel-btn" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold border border-black/[0.06] hover:bg-paper/40 transition-colors">Cancel</button>
        <button type="submit" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-colors">Publish Brief</button>
      </div>
    </form>
  `;
  
  openModal('Publish Project Brief', content);
  
  document.getElementById('modal-cancel-btn').addEventListener('click', closeModal);
  document.getElementById('create-project-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitButton = e.currentTarget.querySelector('button[type="submit"]');
    if (submitButton.disabled) return;

    const title = document.getElementById('p-title').value.trim();
    const description = document.getElementById('p-desc').value.trim();
    const techStackStr = document.getElementById('p-stack').value;
    const techStack = techStackStr.split(',').map(s => s.trim()).filter(Boolean);

    if (title.length < 2) {
      showToast('Project title must be at least 2 characters.', 'error');
      return;
    }
    if (description.length < 10) {
      showToast('Description must be at least 10 characters.', 'error');
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = 'Publishing...';

    const newProj = {
      title,
      description,
      techStack,
      status: 'Open'
    };

    try {
      const res = await apiCall('/projects', {
        method: 'POST',
        body: JSON.stringify(newProj)
      });
      if (res && res.success && res.data) {
        state.myProjects = [res.data, ...(state.myProjects || [])];
        state.projects = state.myProjects;
        showToast('Project brief published successfully', 'success');
      }
    } catch (err) {
      showToast(err.message || 'Unable to publish the project.', 'error');
      submitButton.disabled = false;
      submitButton.textContent = 'Publish Brief';
      return;
    }
    
    closeModal();
    if (state.activeView === 'explore') {
      navigate('#/projects');
    } else {
      renderApp();
    }
  });
}

function openEditProjectModal(proj) {
  const content = `
    <form id="edit-project-form" class="space-y-4">
      <div class="space-y-1">
        <label class="block text-xs font-semibold text-ink">Project Title</label>
        <input type="text" id="edit-p-title" value="${escapeHtml(proj.title)}" required minlength="2" class="w-full px-3 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs focus:outline-none input-premium" />
      </div>
      
      <div class="space-y-1">
        <label class="block text-xs font-semibold text-ink">Description Brief</label>
        <textarea id="edit-p-desc" required minlength="10" rows="4" class="w-full px-3 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs focus:outline-none input-premium">${escapeHtml(proj.description)}</textarea>
      </div>
      
      <div class="space-y-1">
        <label class="block text-xs font-semibold text-ink">Tech Stack (comma separated)</label>
        <input type="text" id="edit-p-stack" value="${escapeHtml((proj.techStack || []).join(', '))}" required class="w-full px-3 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs focus:outline-none input-premium" />
      </div>

      <div class="space-y-1">
        <label class="block text-xs font-semibold text-ink">Status</label>
        <select id="edit-p-status" class="w-full px-3 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs focus:outline-none input-premium">
          <option value="Open" ${proj.status === 'Open' ? 'selected' : ''}>Open</option>
          <option value="Closed" ${proj.status === 'Closed' ? 'selected' : ''}>Closed</option>
        </select>
      </div>
      
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" id="modal-cancel-btn" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold border border-black/[0.06] hover:bg-paper/40 transition-colors">Cancel</button>
        <button type="submit" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-colors">Update Brief</button>
      </div>
    </form>
  `;
  
  openModal('Edit Project Brief', content);
  
  document.getElementById('modal-cancel-btn').addEventListener('click', closeModal);
  document.getElementById('edit-project-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitButton = e.currentTarget.querySelector('button[type="submit"]');
    if (submitButton.disabled) return;

    const title = document.getElementById('edit-p-title').value.trim();
    const description = document.getElementById('edit-p-desc').value.trim();
    const techStackStr = document.getElementById('edit-p-stack').value;
    const techStack = techStackStr.split(',').map(s => s.trim()).filter(Boolean);
    const status = document.getElementById('edit-p-status').value;

    if (title.length < 2) {
      showToast('Project title must be at least 2 characters.', 'error');
      return;
    }
    if (description.length < 10) {
      showToast('Description must be at least 10 characters.', 'error');
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = 'Updating...';
    
    const updatedFields = { title, description, techStack, status };

    try {
      const res = await apiCall(`/projects/${proj._id}`, {
        method: 'PUT',
        body: JSON.stringify(updatedFields)
      });
      if (res && res.success && res.data) {
        Object.assign(proj, res.data);
        if (getEntityId(state.activeProjectDetail) === String(proj._id)) {
          state.activeProjectDetail = res.data;
        }
        showToast('Project brief updated successfully', 'success');
      }
    } catch (err) {
      showToast(err.message || 'Unable to update the project.', 'error');
      submitButton.disabled = false;
      submitButton.textContent = 'Update Brief';
      return;
    }
    
    closeModal();
    renderApp();
  });
}

function openApplyModal(proj) {
  if (proj.status === 'Closed') {
    showToast('This project is closed and no longer accepting applications.', 'warning');
    return;
  }

  const existing = getUserApplicationForProject(proj._id);
  if (existing) {
    showToast(`You have already applied to this project (${existing.status}).`, 'info');
    return;
  }

  const content = `
    <div class="space-y-3 mb-4">
      <p class="text-xs text-muted leading-relaxed">Submit a message indicating your interest and key skill alignments to collaborate on <strong class="text-ink">${escapeHtml(proj.title)}</strong>.</p>
    </div>
    <form id="apply-project-form" class="space-y-4">
      <div class="space-y-1">
        <label class="block text-xs font-semibold text-ink">Introduction Message</label>
        <textarea id="app-msg" placeholder="Tell the creator why you are a fit..." required rows="3" class="w-full px-3 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs focus:outline-none input-premium"></textarea>
      </div>
      
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" id="modal-cancel-btn" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold border border-black/[0.06] hover:bg-paper/40 transition-colors">Cancel</button>
        <button type="submit" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-colors">Submit Application</button>
      </div>
    </form>
  `;
  
  openModal(`Apply to Team`, content);
  
  document.getElementById('modal-cancel-btn').addEventListener('click', closeModal);
  document.getElementById('apply-project-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitButton = e.currentTarget.querySelector('button[type="submit"]');
    if (submitButton.disabled) return;
    submitButton.disabled = true;
    submitButton.textContent = 'Submitting...';

    const message = document.getElementById('app-msg').value.trim();

    try {
      const res = await apiCall('/applications', {
        method: 'POST',
        body: JSON.stringify({ projectId: proj._id, message })
      });
      if (res && res.success && res.data) {
        state.myApplications = [
          res.data,
          ...(state.myApplications || []).filter((a) => String(a._id) !== String(res.data._id))
        ];
        showToast('Application submitted successfully', 'success');
      }
    } catch (err) {
      showToast(err.message || 'Unable to submit the application.', 'error');
      submitButton.disabled = false;
      submitButton.textContent = 'Submit Application';
      return;
    }
    
    closeModal();
    renderApp();
  });
}

async function ensureAccessibleProjects() {
  if ((state.accessibleProjects || []).length > 0) {
    return state.accessibleProjects;
  }
  try {
    const res = await apiCall('/projects');
    if (res && res.success) {
      const allProjects = Array.isArray(res.data) ? res.data : [];
      state.accessibleProjects = allProjects.filter((proj) => isProjectMember(proj));
      return state.accessibleProjects;
    }
  } catch (err) {
    console.warn('Unable to load accessible projects for task modal:', err);
  }
  return state.myProjects || state.projects || [];
}

async function openTaskFormModal({ mode = 'create', projectId = null, projectObj = null, task = null, onSaved = null } = {}) {
  const isEdit = mode === 'edit' && Boolean(task);
  let projectsList = await ensureAccessibleProjects();

  if (projectObj && !projectsList.some((p) => String(p._id) === String(projectObj._id))) {
    projectsList = [projectObj, ...projectsList];
  }

  if (!isEdit && projectsList.length === 0) {
    showToast('Create a project or join a project as an accepted collaborator before adding tasks.', 'warning');
    return;
  }

  const initialProjectId = isEdit
    ? getEntityId(task.projectId)
    : (projectId || getEntityId(projectObj) || String(projectsList[0]?._id || ''));

  const getCollaboratorsForProject = (pid) => {
    const match = (projectObj && String(projectObj._id) === String(pid) ? projectObj : null) ||
      projectsList.find((p) => String(p._id) === String(pid));
    return Array.isArray(match?.collaborators) ? match.collaborators : [];
  };

  const formatDateInput = (dateVal) => {
    if (!dateVal) return '';
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return '';
    return d.toISOString().split('T')[0];
  };

  const initialCollaborators = getCollaboratorsForProject(initialProjectId);
  const initialAssigneeId = isEdit ? getEntityId(task.assignedTo) : '';

  const buildAssigneeOptions = (collaborators, selectedId) => `
    <option value="">Unassigned</option>
    ${collaborators.map((c) => {
      const cid = getEntityId(c);
      const cname = typeof c === 'object' ? (c.name || c.email || 'Collaborator') : 'Collaborator';
      return `<option value="${escapeHtml(cid)}" ${cid === selectedId ? 'selected' : ''}>${escapeHtml(cname)}</option>`;
    }).join('')}
  `;

  const content = `
    <form id="task-modal-form" class="space-y-4">
      <div class="space-y-1">
        <label class="block text-xs font-semibold text-ink">Task Title</label>
        <input type="text" id="t-title" value="${isEdit ? escapeHtml(task.title) : ''}" placeholder="e.g. Design components API" required minlength="2" class="w-full px-3 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs focus:outline-none input-premium" />
      </div>

      <div class="space-y-1">
        <label class="block text-xs font-semibold text-ink">Description</label>
        <textarea id="t-description" rows="3" placeholder="Optional scope, acceptance notes, or context..." class="w-full px-3 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs focus:outline-none input-premium">${isEdit ? escapeHtml(task.description || '') : ''}</textarea>
      </div>
      
      <div class="space-y-1">
        <label class="block text-xs font-semibold text-ink">Project</label>
        <select id="t-project" class="w-full px-3 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs focus:outline-none input-premium" ${isEdit || projectId ? 'disabled' : ''}>
          ${projectsList.map((p) => `<option value="${escapeHtml(p._id)}" ${String(p._id) === String(initialProjectId) ? 'selected' : ''}>${escapeHtml(p.title)}</option>`).join('')}
        </select>
      </div>
      
      <div class="grid grid-cols-2 gap-4">
        <div class="space-y-1">
          <label class="block text-xs font-semibold text-ink">Priority</label>
          <select id="t-priority" class="w-full px-3 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs focus:outline-none input-premium">
            <option value="High" ${(isEdit ? task.priority : 'Medium') === 'High' ? 'selected' : ''}>High</option>
            <option value="Medium" ${(isEdit ? task.priority : 'Medium') === 'Medium' ? 'selected' : ''}>Medium</option>
            <option value="Low" ${(isEdit ? task.priority : 'Medium') === 'Low' ? 'selected' : ''}>Low</option>
          </select>
        </div>
        
        <div class="space-y-1">
          <label class="block text-xs font-semibold text-ink">Status</label>
          <select id="t-status" class="w-full px-3 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs focus:outline-none input-premium">
            <option value="To Do" ${(isEdit ? task.status : 'To Do') === 'To Do' ? 'selected' : ''}>To Do</option>
            <option value="In Progress" ${(isEdit ? task.status : 'To Do') === 'In Progress' ? 'selected' : ''}>In Progress</option>
            <option value="Done" ${(isEdit ? task.status : 'To Do') === 'Done' ? 'selected' : ''}>Done</option>
          </select>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <div class="space-y-1">
          <label class="block text-xs font-semibold text-ink">Assign To Collaborator</label>
          <select id="t-assignee" class="w-full px-3 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs focus:outline-none input-premium">
            ${buildAssigneeOptions(initialCollaborators, initialAssigneeId)}
          </select>
        </div>

        <div class="space-y-1">
          <label class="block text-xs font-semibold text-ink">Due Date (Optional)</label>
          <input type="date" id="t-duedate" value="${isEdit ? escapeHtml(formatDateInput(task.dueDate)) : ''}" class="w-full px-3 py-2 bg-paper/50 border border-black/[0.06] rounded-lg text-xs focus:outline-none input-premium" />
        </div>
      </div>
      
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" id="modal-cancel-btn" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold border border-black/[0.06] hover:bg-paper/40 transition-colors">Cancel</button>
        <button type="submit" class="inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold bg-ink text-white hover:bg-black/90 transition-colors">${isEdit ? 'Save Task' : 'Create Task'}</button>
      </div>
    </form>
  `;
  
  openModal(isEdit ? 'Edit Task' : 'Create Workspace Task', content);
  
  const projectSelect = document.getElementById('t-project');
  const assigneeSelect = document.getElementById('t-assignee');
  if (projectSelect && assigneeSelect && !isEdit) {
    projectSelect.addEventListener('change', () => {
      const nextCollabs = getCollaboratorsForProject(projectSelect.value);
      assigneeSelect.innerHTML = buildAssigneeOptions(nextCollabs, '');
    });
  }

  document.getElementById('modal-cancel-btn').addEventListener('click', closeModal);
  document.getElementById('task-modal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitButton = e.currentTarget.querySelector('button[type="submit"]');
    if (submitButton.disabled) return;

    const title = document.getElementById('t-title').value.trim();
    const description = document.getElementById('t-description').value.trim();
    const selectedProjectId = projectSelect ? projectSelect.value : initialProjectId;
    const priority = document.getElementById('t-priority').value;
    const status = document.getElementById('t-status').value;
    const assignedTo = assigneeSelect ? (assigneeSelect.value || null) : null;
    const dueDateVal = document.getElementById('t-duedate').value;
    const dueDate = dueDateVal ? dueDateVal : null;

    if (title.length < 2) {
      showToast('Task title must be at least 2 characters.', 'error');
      return;
    }
    if (!selectedProjectId) {
      showToast('Please select a project for this task.', 'error');
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = isEdit ? 'Saving...' : 'Creating...';

    try {
      const res = isEdit
        ? await apiCall(`/tasks/${task._id}`, {
            method: 'PUT',
            body: JSON.stringify({ title, description, priority, status, assignedTo, dueDate })
          })
        : await apiCall('/tasks', {
            method: 'POST',
            body: JSON.stringify({ title, description, projectId: selectedProjectId, priority, status, assignedTo, dueDate })
          });

      if (res && res.success) {
        showToast(isEdit ? 'Task updated successfully' : 'Task created successfully', 'success');
      }
    } catch (err) {
      showToast(err.message || (isEdit ? 'Unable to update task.' : 'Unable to create task.'), 'error');
      submitButton.disabled = false;
      submitButton.textContent = isEdit ? 'Save Task' : 'Create Task';
      return;
    }
    
    closeModal();
    if (onSaved) {
      await onSaved();
    } else {
      renderApp();
    }
  });
}

function openCreateTaskModal(options = {}) {
  return openTaskFormModal({ mode: 'create', ...options });
}

function openMobileNavModal() {
  const content = `
    <nav class="space-y-2 py-4">
      <a href="#/dashboard" class="block rounded-lg px-4 py-3 text-sm font-semibold hover:bg-paper text-ink transition-colors">📊 Dashboard</a>
      <a href="#/explore" class="block rounded-lg px-4 py-3 text-sm font-semibold hover:bg-paper text-ink transition-colors">🧭 Explore Projects</a>
      <a href="#/projects" class="block rounded-lg px-4 py-3 text-sm font-semibold hover:bg-paper text-ink transition-colors">📁 My Projects</a>
      <a href="#/applications" class="block rounded-lg px-4 py-3 text-sm font-semibold hover:bg-paper text-ink transition-colors">📨 Applications</a>
      <a href="#/tasks" class="block rounded-lg px-4 py-3 text-sm font-semibold hover:bg-paper text-ink transition-colors">✓ Tasks Board</a>
      <a href="#/team" class="block rounded-lg px-4 py-3 text-sm font-semibold hover:bg-paper text-ink transition-colors">👥 Team</a>
      <a href="#/profile" class="block rounded-lg px-4 py-3 text-sm font-semibold hover:bg-paper text-ink transition-colors">👤 My Profile</a>
      <a href="#/settings" class="block rounded-lg px-4 py-3 text-sm font-semibold hover:bg-paper text-ink transition-colors">⚙️ Settings</a>
      <a href="#/notifications" class="block rounded-lg px-4 py-3 text-sm font-semibold hover:bg-paper text-ink transition-colors">🔔 Notifications</a>
      <button id="mob-logout" class="w-full text-left rounded-lg px-4 py-3 text-sm font-semibold hover:bg-coral-light/20 text-coral transition-colors mt-4 border-t border-black/[0.04] pt-4">🚪 Log out</button>
    </nav>
  `;
  
  openModal('Workspace Navigation', content);
  
  const mobLogout = document.getElementById('mob-logout');
  if (mobLogout) {
    mobLogout.addEventListener('click', () => {
      closeModal();
      handleLogout();
    });
  }
}

// --- Toast Notification System ---
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'w-full max-w-sm rounded-xl border p-4 shadow-popover pointer-events-auto flex items-start gap-3 border-black/[0.06] bg-white animate-view-enter';
  
  const icons = {
    info: '💡',
    success: '🌿',
    error: '🚨',
    warning: '⚠️'
  };

  toast.innerHTML = `
    <span class="text-sm shrink-0">${icons[type] || '💡'}</span>
    <div class="flex-1 text-xs font-semibold leading-normal text-ink">
      ${message}
    </div>
  `;

  container.appendChild(toast);

  // Auto remove after 4 seconds
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-10px)';
    toast.style.transition = 'opacity 300ms, transform 300ms';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

const VIEW_ORDER = ['my-tasks', 'team', 'completed'];

const VIEW_META = {
  'my-tasks': { path: '/my-tasks', title: 'My Learning Sheet — Learning Progress Tracker' },
  team: { path: '/team', title: 'Team Coverage — Learning Progress Tracker' },
  completed: { path: '/completed', title: 'Covered Log — Learning Progress Tracker' }
};

const AUTH_META = {
  login: { path: '/login', title: 'Sign In — Learning Progress Tracker' },
  register: { path: '/signup', title: 'Join as Learner — Learning Progress Tracker' },
  setup: { path: '/setup', title: 'Initial Setup — Learning Progress Tracker' }
};

const state = {
  user: null,
  needsSetup: false,
  activeView: 'my-tasks',
  authTab: 'login',
  intendedView: null,
  myAssignments: [],
  teamTasks: [],
  members: [],
  teamSummary: {
    member_count: 0,
    total_assignments: 0,
    total_completed: 0,
    team_completion_rate: 0
  },
  collapsedMyTechs: new Set(),
  collapsedTeamTechs: new Set(),
  editingAssignmentId: null,
  editingTaskId: null,
  deletingTask: null
};

const els = {
  bootLoader: document.getElementById('boot-loader'),
  liveStatus: document.getElementById('live-status'),
  fieldAnnouncer: document.getElementById('field-announcer'),
  authView: document.getElementById('auth-view'),
  authTitle: document.getElementById('auth-title'),
  workspaceView: document.getElementById('workspace-view'),
  workspaceMain: document.getElementById('workspace-main'),
  dbErrorBanner: document.getElementById('db-error-banner'),
  setupPanel: document.getElementById('setup-panel'),
  setupHeading: document.getElementById('setup-heading'),
  standardAuthPanel: document.getElementById('standard-auth-panel'),
  setupForm: document.getElementById('setup-form'),
  setupError: document.getElementById('setup-error'),
  tabLogin: document.getElementById('tab-login'),
  tabRegister: document.getElementById('tab-register'),
  panelLogin: document.getElementById('panel-login'),
  panelRegister: document.getElementById('panel-register'),
  switchToRegister: document.getElementById('switch-to-register'),
  switchToLogin: document.getElementById('switch-to-login'),
  loginForm: document.getElementById('login-form'),
  registerForm: document.getElementById('register-form'),
  loginEmailInput: document.getElementById('login-email'),
  loginPasswordInput: document.getElementById('login-password'),
  regNameInput: document.getElementById('reg-name'),
  regEmailInput: document.getElementById('reg-email'),
  loginError: document.getElementById('login-error'),
  registerError: document.getElementById('register-error'),
  currentUserAvatar: document.getElementById('current-user-avatar'),
  currentUserName: document.getElementById('current-user-name'),
  currentUserRole: document.getElementById('current-user-role'),
  headerSubtitle: document.getElementById('header-subtitle'),
  openAssignBtn: document.getElementById('open-assign-btn'),
  openAddMemberBtn: document.getElementById('open-add-member-btn'),
  logoutBtn: document.getElementById('logout-btn'),
  brandLink: document.querySelector('.brand-link'),
  navTabs: document.querySelectorAll('.nav-tab'),
  views: {
    'my-tasks': document.getElementById('view-my-tasks'),
    team: document.getElementById('view-team'),
    completed: document.getElementById('view-completed')
  },
  viewHeadings: {
    'my-tasks': document.getElementById('my-tasks-heading'),
    team: document.getElementById('team-heading'),
    completed: document.getElementById('completed-heading')
  },
  myCompletionPct: document.getElementById('my-completion-pct'),
  myProgressBar: document.getElementById('my-progress-bar'),
  myProgressCaption: document.getElementById('my-progress-caption'),
  myPendingCount: document.getElementById('my-pending-count'),
  myTechCount: document.getElementById('my-tech-count'),
  myCompletedCount: document.getElementById('my-completed-count'),
  toggleAllSheetsBtn: document.getElementById('toggle-all-sheets-btn'),
  myFilterForm: document.getElementById('my-filter-form'),
  mySearchInput: document.getElementById('my-search-input'),
  myPhaseFilter: document.getElementById('my-phase-filter'),
  myTechFilter: document.getElementById('my-tech-filter'),
  myStatusFilter: document.getElementById('my-status-filter'),
  myTypeFilter: document.getElementById('my-type-filter'),
  myTasksList: document.getElementById('my-tasks-list'),
  teamCompletionPct: document.getElementById('team-completion-pct'),
  teamProgressBar: document.getElementById('team-progress-bar'),
  teamProgressCaption: document.getElementById('team-progress-caption'),
  teamMemberCount: document.getElementById('team-member-count'),
  teamTaskCount: document.getElementById('team-task-count'),
  teamMembersGrid: document.getElementById('team-members-grid'),
  teamFilterForm: document.getElementById('team-filter-form'),
  teamPhaseFilter: document.getElementById('team-phase-filter'),
  teamTechFilter: document.getElementById('team-tech-filter'),
  teamTypeFilter: document.getElementById('team-type-filter'),
  teamTasksList: document.getElementById('team-tasks-list'),
  completedTasksList: document.getElementById('completed-tasks-list'),
  phaseSuggestions: document.getElementById('phase-suggestions'),
  technologySuggestions: document.getElementById('technology-suggestions'),
  assignDialog: document.getElementById('assign-task-dialog'),
  assignForm: document.getElementById('assign-task-form'),
  taskPhase: document.getElementById('task-phase'),
  taskTechnology: document.getElementById('task-technology'),
  topicRows: document.getElementById('topic-rows'),
  addTopicRowBtn: document.getElementById('add-topic-row-btn'),
  toggleBulkTopicsBtn: document.getElementById('toggle-bulk-topics-btn'),
  bulkTopicsPanel: document.getElementById('bulk-topics-panel'),
  bulkTopicsInput: document.getElementById('bulk-topics-input'),
  applyBulkTopicsBtn: document.getElementById('apply-bulk-topics-btn'),
  assignError: document.getElementById('assign-error'),
  assigneePicker: document.getElementById('assignee-picker'),
  assigneeCheckboxes: document.getElementById('assignee-checkboxes'),
  editTaskDialog: document.getElementById('edit-task-dialog'),
  editTaskForm: document.getElementById('edit-task-form'),
  editTaskPhase: document.getElementById('edit-task-phase'),
  editTaskTechnology: document.getElementById('edit-task-technology'),
  editTaskTitle: document.getElementById('edit-task-title'),
  editTaskDescription: document.getElementById('edit-task-description'),
  editTaskDueDate: document.getElementById('edit-task-due-date'),
  editTaskError: document.getElementById('edit-task-error'),
  progressDialog: document.getElementById('progress-dialog'),
  progressForm: document.getElementById('progress-form'),
  progressPhaseBadge: document.getElementById('progress-phase-badge'),
  progressTechBadge: document.getElementById('progress-tech-badge'),
  progressTaskName: document.getElementById('progress-task-name'),
  progressCoveredCheckbox: document.getElementById('progress-covered-checkbox'),
  progressNote: document.getElementById('progress-note'),
  progressError: document.getElementById('progress-error'),
  addMemberDialog: document.getElementById('add-member-dialog'),
  addMemberForm: document.getElementById('add-member-form'),
  addMemberError: document.getElementById('add-member-error'),
  confirmDeleteDialog: document.getElementById('confirm-delete-dialog'),
  confirmDeleteMessage: document.getElementById('confirm-delete-message'),
  confirmDeleteBtn: document.getElementById('confirm-delete-btn')
};

let activeViewTransition = null;
let supportsDisplayTransition;
let announceTimer = null;
let announcedField = null;
const dirtyFields = new WeakSet();
const flaggedFields = new WeakSet();
const announcedFields = new WeakSet();

function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.setProperty('transition', 'display 1s allow-discrete', 'important');
  probe.style.setProperty('display', 'block');
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.setProperty('display', 'none');
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

async function closeDialogSmoothly(dialog) {
  if (!dialog || !dialog.open || dialog.hasAttribute('data-closing')) return;
  if (!supportsTopLayerExit() && !prefersReducedMotion()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 400))
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  if (dialog.open) {
    dialog.close();
  }
}

function closeAllDialogsImmediately() {
  for (const dialog of document.querySelectorAll('dialog[open]')) {
    dialog.removeAttribute('data-closing');
    dialog.close();
  }
}

async function runViewTransition(updateDom, { targetEl = null, transitionName = '', navDir = '', isolatePanel = false, onFinish } = {}) {
  if (activeViewTransition) {
    activeViewTransition.skipTransition?.();
    activeViewTransition = null;
  }

  const canAnimate =
    typeof document.startViewTransition === 'function' && !prefersReducedMotion();

  if (!canAnimate) {
    updateDom();
    onFinish?.();
    return;
  }

  if (isolatePanel) {
    document.documentElement.classList.add('is-panel-transitioning');
  }
  if (navDir) {
    document.documentElement.dataset.navDir = navDir;
  }
  if (targetEl && transitionName) {
    targetEl.style.viewTransitionName = transitionName;
  }

  const transition = document.startViewTransition(() => {
    updateDom();
  });
  activeViewTransition = transition;

  try {
    await transition.finished;
  } catch {
    // Transition skipped or aborted; DOM already updated.
  } finally {
    if (activeViewTransition === transition) {
      activeViewTransition = null;
    }
    if (targetEl && transitionName) {
      targetEl.style.viewTransitionName = '';
    }
    if (isolatePanel) {
      document.documentElement.classList.remove('is-panel-transitioning');
    }
    delete document.documentElement.dataset.navDir;
    onFinish?.();
  }
}

function parseRoute(pathname) {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/login') return { area: 'auth', authMode: 'login' };
  if (clean === '/signup' || clean === '/register') return { area: 'auth', authMode: 'register' };
  if (clean === '/setup') return { area: 'auth', authMode: 'setup' };
  if (clean === '/team') return { area: 'workspace', view: 'team' };
  if (clean === '/completed') return { area: 'workspace', view: 'completed' };
  return { area: 'workspace', view: 'my-tasks' };
}

function updateUrl(path, title, { push = true } = {}) {
  if (title) document.title = title;
  if (window.location.pathname === path) return;
  const method = push ? 'pushState' : 'replaceState';
  window.history[method]({}, '', path);
}

function isLeaderOrAdmin(user = state.user) {
  return Boolean(user && (user.role === 'leader' || user.role === 'admin'));
}

function formatRole(role) {
  if (role === 'leader') return 'Leader / Mentor';
  if (role === 'admin') return 'Admin';
  return 'Member';
}

function formatStatus(status) {
  if (status === 'completed') return 'Covered';
  if (status === 'in_progress') return 'In Progress';
  return 'Remaining';
}

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

function notify(message, isError = false) {
  const toast = document.createElement('div');
  toast.className = isError ? 'toast is-error' : 'toast';
  toast.textContent = message;
  els.liveStatus.append(toast);

  setTimeout(async () => {
    toast.setAttribute('data-closing', '');
    const animations = toast.getAnimations();
    if (animations.length > 0 && !prefersReducedMotion()) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 400))
      ]);
    }
    toast.remove();
  }, 3500);
}

async function handleSessionExpired() {
  if (!state.user) return;
  closeAllDialogsImmediately();
  resetWorkspaceState();
  state.needsSetup = false;

  await runViewTransition(
    () => {
      renderAuthMode('login', { pushHistory: false });
      els.workspaceView.hidden = true;
      els.authView.hidden = false;
    },
    {
      onFinish: () => {
        showError(els.loginError, 'Your session expired. Please sign in again.');
        els.loginEmailInput.focus();
      }
    }
  );
  updateUrl(AUTH_META.login.path, AUTH_META.login.title, { push: false });
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/api/auth/') && state.user) {
      await handleSessionExpired();
    }
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function withSubmitting(form, fn) {
  const submitBtn = form.querySelector('button[type="submit"]');
  const originalText = submitBtn?.textContent;
  const busyText = submitBtn?.dataset.busyLabel;
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.setAttribute('aria-busy', 'true');
    if (busyText) submitBtn.textContent = busyText;
  }
  try {
    await fn();
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.removeAttribute('aria-busy');
      if (originalText !== undefined) submitBtn.textContent = originalText;
    }
  }
}

async function withButtonBusy(button, busyText, fn) {
  if (!button) return fn();
  const labelTarget = button.querySelector('.btn-label') || button;
  const originalText = labelTarget.textContent;
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  if (busyText) labelTarget.textContent = busyText;
  try {
    await fn();
  } finally {
    if (button.isConnected) {
      button.disabled = false;
      button.removeAttribute('aria-busy');
      labelTarget.textContent = originalText;
    }
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function showError(element, msg) {
  element.textContent = msg;
  element.hidden = false;
}

function clearError(element) {
  element.textContent = '';
  element.hidden = true;
}

/* Field-level accessible validation (after interaction) */
function linkErrorToField(field, errorId, shown) {
  if (!errorId) return;
  const ids = (field.getAttribute('aria-describedby') || '')
    .split(/\s+/)
    .filter((id) => id && id !== errorId);
  if (shown) ids.push(errorId);
  if (ids.length > 0) field.setAttribute('aria-describedby', ids.join(' '));
  else field.removeAttribute('aria-describedby');
}

function getFriendlyValidationMessage(field, forceValueMissing = false) {
  const v = field.validity;
  if (forceValueMissing || v.valueMissing) {
    if (field.type === 'email') return 'Please enter your email address.';
    if (field.type === 'password') return 'Please enter a password.';
    if (field.name === 'name') return 'Please enter your full name.';
    if (field.name === 'technology') return 'Please enter a technology name.';
    if (field.name === 'title' || field.dataset.topicField === 'title') {
      return 'Please enter a topic name.';
    }
    return 'This field is required.';
  }
  if (v.typeMismatch && field.type === 'email') {
    return 'Enter an email address in the format name@example.com.';
  }
  if (v.tooShort) {
    return `Must be at least ${field.minLength} characters.`;
  }
  if (v.tooLong) {
    return `Cannot exceed ${field.maxLength} characters.`;
  }
  return field.validationMessage || 'Please check this field.';
}

function announceFieldError(field, message) {
  if (!els.fieldAnnouncer) return;
  const label = field.labels?.[0]?.textContent?.replace(/\*/g, '').trim();
  const text = label ? `${label}: ${message}` : message;
  clearTimeout(announceTimer);
  els.fieldAnnouncer.textContent = '';
  announcedField = field;
  announceTimer = setTimeout(() => {
    els.fieldAnnouncer.textContent = text;
  }, 450);
}

function syncFieldValidation(field, { forceShow = false, announce = false } = {}) {
  if (!field.matches?.('input, select, textarea') || field.type === 'hidden' || field.type === 'radio' || field.type === 'checkbox') {
    return true;
  }
  const errorId = field.dataset.error;
  const errorEl = errorId ? document.getElementById(errorId) : null;
  const trimmedCheck =
    field.required && field.type !== 'password' && field.value.trim().length === 0;
  const isValid = field.validity.valid && !trimmedCheck;
  const shouldShow = !isValid && (forceShow || dirtyFields.has(field));

  if (shouldShow) {
    const msg = getFriendlyValidationMessage(field, trimmedCheck);
    field.classList.add('is-invalid-field');
    field.classList.remove('user-valid-fallback');
    field.setAttribute('aria-invalid', 'true');
    if (errorEl) {
      errorEl.textContent = msg;
      errorEl.hidden = false;
    }
    linkErrorToField(field, errorId, true);
    flaggedFields.add(field);
    if (announce && !announcedFields.has(field)) {
      announceFieldError(field, msg);
      announcedFields.add(field);
    }
  } else {
    field.classList.remove('is-invalid-field');
    if (isValid && dirtyFields.has(field) && field.value.length > 0) {
      field.classList.add('user-valid-fallback');
    } else {
      field.classList.remove('user-valid-fallback');
    }
    if (flaggedFields.has(field) || field.getAttribute('aria-invalid') !== 'true') {
      field.setAttribute('aria-invalid', 'false');
      if (errorEl) {
        errorEl.textContent = '';
        errorEl.hidden = true;
      }
      linkErrorToField(field, errorId, false);
      flaggedFields.delete(field);
      announcedFields.delete(field);
      if (announcedField === field) {
        clearTimeout(announceTimer);
        els.fieldAnnouncer.textContent = '';
      }
    }
  }

  return isValid;
}

function resetFormValidation(form) {
  for (const field of form.querySelectorAll('input, select, textarea')) {
    dirtyFields.delete(field);
    flaggedFields.delete(field);
    announcedFields.delete(field);
    field.classList.remove('is-invalid-field', 'user-valid-fallback');
    field.setAttribute('aria-invalid', 'false');
    const errorId = field.dataset.error;
    if (errorId) {
      const errorEl = document.getElementById(errorId);
      if (errorEl) {
        errorEl.textContent = '';
        errorEl.hidden = true;
      }
      linkErrorToField(field, errorId, false);
    }
  }
}

function validateFormBeforeSubmit(form) {
  let firstInvalid = null;
  for (const field of form.querySelectorAll('input, select, textarea')) {
    if (field.closest('[hidden]')) continue;
    dirtyFields.add(field);
    const ok = syncFieldValidation(field, { forceShow: true, announce: false });
    if (!ok && !firstInvalid) {
      firstInvalid = field;
    }
  }
  if (firstInvalid) {
    firstInvalid.focus();
    return false;
  }
  return true;
}

function wireFormValidation(form) {
  for (const field of form.querySelectorAll('input, select, textarea')) {
    if (!field.hasAttribute('aria-invalid')) {
      field.setAttribute('aria-invalid', 'false');
    }
  }

  form.addEventListener(
    'blur',
    (e) => {
      const target = e.target;
      if (!target.matches?.('input, select, textarea')) return;
      if (target.value.length > 0 || dirtyFields.has(target)) {
        dirtyFields.add(target);
        syncFieldValidation(target, { forceShow: true, announce: true });
      }
    },
    true
  );

  form.addEventListener('input', (e) => {
    const target = e.target;
    if (!target.matches?.('input, select, textarea')) return;
    if (target.value.length > 0) dirtyFields.add(target);
    if (flaggedFields.has(target) || target.validity.valid) {
      syncFieldValidation(target, { forceShow: flaggedFields.has(target), announce: false });
    }
  });

  form.addEventListener('reset', () => {
    queueMicrotask(() => {
      resetFormValidation(form);
      resetPasswordToggles(form);
    });
  });
}

function wirePasswordToggles() {
  for (const btn of document.querySelectorAll('[data-toggle-password]')) {
    const inputId = btn.dataset.togglePassword;
    const input = document.getElementById(inputId);
    if (!input) continue;
    btn.addEventListener('click', () => {
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      btn.setAttribute('aria-pressed', String(reveal));
      btn.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
      btn.textContent = reveal ? 'Hide' : 'Show';
    });
  }
}

function resetPasswordToggles(root = document) {
  for (const btn of root.querySelectorAll('[data-toggle-password]')) {
    const input = document.getElementById(btn.dataset.togglePassword);
    if (input) input.type = 'password';
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', 'Show password');
    btn.textContent = 'Show';
  }
}

/* Auth & Workspace Views */
function applyAuthModeDom(mode = state.authTab) {
  els.setupPanel.hidden = !state.needsSetup;
  els.standardAuthPanel.hidden = state.needsSetup;

  if (state.needsSetup) {
    updateUrl(AUTH_META.setup.path, AUTH_META.setup.title, { push: false });
    return;
  }

  const nextTab = mode === 'register' ? 'register' : 'login';
  state.authTab = nextTab;
  const isLogin = nextTab === 'login';

  els.tabLogin.setAttribute('aria-selected', String(isLogin));
  els.tabLogin.tabIndex = isLogin ? 0 : -1;
  els.tabRegister.setAttribute('aria-selected', String(!isLogin));
  els.tabRegister.tabIndex = isLogin ? -1 : 0;

  els.panelLogin.hidden = !isLogin;
  els.panelRegister.hidden = isLogin;

  clearError(els.loginError);
  clearError(els.registerError);
  resetPasswordToggles(els.standardAuthPanel);
}

function renderAuthMode(mode = state.authTab, { pushHistory = false } = {}) {
  applyAuthModeDom(mode);
  if (!state.needsSetup) {
    const meta = AUTH_META[state.authTab];
    updateUrl(meta.path, meta.title, { push: pushHistory });
  }
}

async function switchAuthTab(mode, { pushHistory = true, focus = true } = {}) {
  if (state.needsSetup) return;
  const nextTab = mode === 'register' ? 'register' : 'login';
  if (state.authTab === nextTab && !els.authView.hidden) {
    if (focus) {
      const target = nextTab === 'login' ? els.loginEmailInput : els.regNameInput;
      target?.focus();
    }
    return;
  }

  // Carry over typed email if target email input is empty for seamless switching
  if (nextTab === 'register' && !els.regEmailInput.value && els.loginEmailInput.value) {
    els.regEmailInput.value = els.loginEmailInput.value.trim();
  } else if (nextTab === 'login' && !els.loginEmailInput.value && els.regEmailInput.value) {
    els.loginEmailInput.value = els.regEmailInput.value.trim();
  }

  const meta = AUTH_META[nextTab];
  updateUrl(meta.path, meta.title, { push: pushHistory });

  await runViewTransition(
    () => {
      applyAuthModeDom(nextTab);
    },
    {
      targetEl: els.standardAuthPanel,
      transitionName: 'auth-panel',
      isolatePanel: true,
      onFinish: () => {
        if (focus) {
          const target =
            nextTab === 'login'
              ? els.loginEmailInput
              : els.regNameInput.value
                ? els.regEmailInput
                : els.regNameInput;
          target?.focus();
        }
      }
    }
  );
}

function applyWorkspaceViewDom(viewName) {
  const safeView = VIEW_META[viewName] ? viewName : 'my-tasks';
  state.activeView = safeView;
  for (const tab of els.navTabs) {
    const active = tab.dataset.view === safeView;
    tab.classList.toggle('is-active', active);
    if (active) {
      tab.setAttribute('aria-current', 'page');
      tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } else {
      tab.removeAttribute('aria-current');
    }
  }
  for (const [name, section] of Object.entries(els.views)) {
    section.hidden = name !== safeView;
  }
}

async function switchWorkspaceView(viewName, { pushHistory = true, focus = true } = {}) {
  const safeView = VIEW_META[viewName] ? viewName : 'my-tasks';
  const prevIdx = VIEW_ORDER.indexOf(state.activeView);
  const nextIdx = VIEW_ORDER.indexOf(safeView);
  const navDir = nextIdx > prevIdx ? 'forward' : nextIdx < prevIdx ? 'backward' : '';

  if (state.activeView === safeView && !els.workspaceView.hidden) {
    updateUrl(VIEW_META[safeView].path, VIEW_META[safeView].title, { push: false });
    if (focus) els.viewHeadings[safeView]?.focus();
    return;
  }

  updateUrl(VIEW_META[safeView].path, VIEW_META[safeView].title, { push: pushHistory });

  await runViewTransition(
    () => {
      applyWorkspaceViewDom(safeView);
    },
    {
      targetEl: els.workspaceMain,
      transitionName: 'workspace-panel',
      navDir,
      isolatePanel: true,
      onFinish: () => {
        if (focus) els.viewHeadings[safeView]?.focus();
      }
    }
  );
}

function resetWorkspaceState() {
  state.user = null;
  state.myAssignments = [];
  state.teamTasks = [];
  state.members = [];
  state.teamSummary = {
    member_count: 0,
    total_assignments: 0,
    total_completed: 0,
    team_completion_rate: 0
  };
  state.collapsedMyTechs.clear();
  state.collapsedTeamTechs.clear();
  state.editingAssignmentId = null;
  state.editingTaskId = null;
  state.deletingTask = null;
  state.intendedView = null;
  els.myFilterForm?.reset();
  els.teamFilterForm?.reset();
  els.loginForm?.reset();
  els.registerForm?.reset();
  els.setupForm?.reset();
}

async function loadWorkspaceData() {
  const [tasksData, teamData] = await Promise.all([api('/api/tasks'), api('/api/team')]);
  state.myAssignments = tasksData.myAssignments || [];
  state.teamTasks = tasksData.teamTasks || [];
  state.members = teamData.members || [];
  state.teamSummary = teamData.summary || state.teamSummary;
  renderAll();
}

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const SVG_ICONS = {
  check: ['M20 6 9 17l-5-5'],
  'check-circle': ['M22 11.08V12a10 10 0 1 1-5.93-9.14', 'm9 11 3 3L22 4'],
  play: ['M6 4l14 8-14 8z'],
  clock: ['M12 6v6l4 2', 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z'],
  reopen: ['M3 12a9 9 0 1 0 3-6.7L3 8', 'M3 3v5h5'],
  note: ['M12 20h9', 'M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z'],
  edit: ['M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z'],
  trash: ['M3 6h18', 'M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6', 'M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2']
};

function createSvgIcon(name, size = 14) {
  const paths = SVG_ICONS[name];
  if (!paths) return null;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of paths) {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  return svg;
}

function createActionButton(className, iconName, label) {
  const btn = el('button', className);
  btn.type = 'button';
  const icon = createSvgIcon(iconName, 14);
  if (icon) btn.append(icon);
  btn.append(el('span', 'btn-label', label));
  return btn;
}

function createStatusBadge(status, labelOverride) {
  const badge = el('span', `badge badge-status-${status}`);
  const iconName =
    status === 'completed' ? 'check' : status === 'in_progress' ? 'play' : 'clock';
  const icon = createSvgIcon(iconName, 12);
  if (icon) badge.append(icon);
  badge.append(document.createTextNode(labelOverride || formatStatus(status)));
  return badge;
}

function syncProgressRing(progressEl, pct, hasItems, valueText) {
  if (!progressEl) return;
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  progressEl.value = clamped;
  progressEl.setAttribute('value', String(clamped));
  progressEl.style.setProperty('--value', String(clamped));
  if (valueText) progressEl.setAttribute('aria-valuetext', valueText);
  progressEl.classList.toggle('is-complete', hasItems && clamped === 100);
}

function renderHeader() {
  if (!state.user) return;
  const manager = isLeaderOrAdmin(state.user);
  if (els.currentUserAvatar) {
    els.currentUserAvatar.textContent = getInitials(state.user.name);
  }
  els.currentUserName.textContent = state.user.name;
  els.currentUserRole.textContent = formatRole(state.user.role);
  els.currentUserRole.className = `role-badge is-${state.user.role}`;
  els.headerSubtitle.textContent = manager
    ? 'Leader / Admin Controls Enabled'
    : 'Learner Coverage Sheet';
  els.openAssignBtn.hidden = !manager;
  els.openAddMemberBtn.hidden = !manager;
}

function normalizePhaseName(name) {
  const clean = typeof name === 'string' ? name.trim() : '';
  return clean || 'General';
}

function comparePhaseNames(a, b) {
  const normA = normalizePhaseName(a);
  const normB = normalizePhaseName(b);
  const aIsGeneral = normA.toLowerCase() === 'general';
  const bIsGeneral = normB.toLowerCase() === 'general';
  if (aIsGeneral !== bIsGeneral) return aIsGeneral ? 1 : -1;
  return normA.localeCompare(normB, undefined, { numeric: true, sensitivity: 'base' });
}

function normalizeTechName(name) {
  const clean = typeof name === 'string' ? name.trim() : '';
  return clean || 'General';
}

function groupItemsByTechnology(items) {
  const groups = [];
  const byKey = new Map();
  for (const item of items) {
    const label = normalizeTechName(item.technology);
    const key = label.toLowerCase();
    let group = byKey.get(key);
    if (!group) {
      group = { key, label, items: [] };
      byKey.set(key, group);
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups;
}

function groupItemsByPhaseAndTech(items) {
  const phases = [];
  const byPhase = new Map();
  for (const item of items) {
    const label = normalizePhaseName(item.phase);
    const key = label.toLowerCase();
    let phaseGroup = byPhase.get(key);
    if (!phaseGroup) {
      phaseGroup = { key, label, items: [] };
      byPhase.set(key, phaseGroup);
      phases.push(phaseGroup);
    }
    phaseGroup.items.push(item);
  }
  phases.sort((a, b) => comparePhaseNames(a.label, b.label));
  return phases.map((phaseGroup) => ({
    ...phaseGroup,
    techGroups: groupItemsByTechnology(phaseGroup.items).map((tg) => ({
      ...tg,
      accordionKey: `${phaseGroup.key}::${tg.key}`
    }))
  }));
}

function getAllPhases(list) {
  const seen = new Map();
  for (const item of list) {
    const label = normalizePhaseName(item.phase);
    const key = label.toLowerCase();
    if (!seen.has(key)) seen.set(key, label);
  }
  return [...seen.values()].sort(comparePhaseNames);
}

function getAllTechnologies(list) {
  const seen = new Map();
  for (const item of list) {
    const label = normalizeTechName(item.technology);
    const key = label.toLowerCase();
    if (!seen.has(key)) seen.set(key, label);
  }
  return [...seen.values()].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: 'base' })
  );
}

function syncSelectOptions(selectEl, options, allLabel) {
  if (!selectEl) return;
  const prev = selectEl.value || 'all';
  selectEl.replaceChildren();
  const allOpt = document.createElement('option');
  allOpt.value = 'all';
  allOpt.textContent = allLabel;
  selectEl.append(allOpt);
  for (const label of options) {
    const opt = document.createElement('option');
    opt.value = label.toLowerCase();
    opt.textContent = label;
    selectEl.append(opt);
  }
  const hasPrev = [...selectEl.options].some((o) => o.value === prev);
  selectEl.value = hasPrev ? prev : 'all';
}

function renderTechnologyFiltersAndSuggestions() {
  const myPhases = getAllPhases(state.myAssignments);
  const allPhases = getAllPhases([...state.teamTasks, ...state.myAssignments]);
  const myTechs = getAllTechnologies(state.myAssignments);
  const allTechs = getAllTechnologies([...state.teamTasks, ...state.myAssignments]);

  syncSelectOptions(els.myPhaseFilter, myPhases, 'All phases');
  syncSelectOptions(els.teamPhaseFilter, allPhases, 'All phases');
  syncSelectOptions(els.myTechFilter, myTechs, 'All technologies');
  syncSelectOptions(els.teamTechFilter, allTechs, 'All technologies');

  if (els.phaseSuggestions) {
    const suggestedPhases = [...new Set(['Phase 1', ...allPhases, 'General'])];
    els.phaseSuggestions.replaceChildren();
    for (const phase of suggestedPhases) {
      const opt = document.createElement('option');
      opt.value = phase;
      els.phaseSuggestions.append(opt);
    }
  }

  if (els.technologySuggestions) {
    els.technologySuggestions.replaceChildren();
    for (const tech of allTechs) {
      const opt = document.createElement('option');
      opt.value = tech;
      els.technologySuggestions.append(opt);
    }
  }
}

function renderMyProgressStats() {
  const total = state.myAssignments.length;
  const completed = state.myAssignments.filter((a) => a.status === 'completed').length;
  const remaining = total - completed;
  const techCount = getAllTechnologies(state.myAssignments).length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const caption = `${completed} of ${total} topics covered`;

  els.myCompletionPct.textContent = `${pct}%`;
  syncProgressRing(els.myProgressBar, pct, total > 0, `${pct}% — ${caption}`);
  els.myProgressCaption.textContent = caption;
  els.myPendingCount.textContent = String(remaining);
  els.myTechCount.textContent = String(techCount);
  els.myCompletedCount.textContent = String(completed);
}

function syncExpandAllButton() {
  const btn = els.toggleAllSheetsBtn;
  if (!btn) return;
  const detailsList = [...els.myTasksList.querySelectorAll('details.tech-sheet')];
  if (detailsList.length === 0) {
    btn.hidden = true;
    return;
  }
  btn.hidden = false;
  const allOpen = detailsList.every((d) => d.open);
  btn.setAttribute('aria-expanded', String(allOpen));
  btn.textContent = allOpen ? 'Collapse all' : 'Expand all';
}

function createTechAccordion({
  techKey,
  techLabel,
  coveredCount,
  totalCount,
  collapsedSet,
  onToggleSync
}) {
  const pct = totalCount > 0 ? Math.round((coveredCount / totalCount) * 100) : 0;
  const isComplete = totalCount > 0 && coveredCount === totalCount;

  const details = el('details', isComplete ? 'tech-sheet is-complete' : 'tech-sheet');
  details.open = !collapsedSet.has(techKey);
  details.addEventListener('toggle', () => {
    if (details.open) {
      collapsedSet.delete(techKey);
    } else {
      collapsedSet.add(techKey);
    }
    onToggleSync?.();
  });

  const summary = document.createElement('summary');
  summary.className = 'tech-sheet-summary';

  const left = el('span', 'tech-summary-left');
  left.append(el('span', 'tech-sheet-title', techLabel));

  const right = el('span', 'tech-summary-right');
  const bar = document.createElement('progress');
  bar.className = 'tech-progress-track';
  bar.max = 100;
  bar.value = pct;
  bar.setAttribute('aria-label', `${techLabel} coverage`);
  right.append(bar);
  right.append(
    el('span', 'tech-progress-count', `${coveredCount} / ${totalCount} covered (${pct}%)`)
  );

  summary.append(left, right);
  details.append(summary);
  return details;
}

function renderMyTasksList() {
  const query = els.mySearchInput.value.trim().toLowerCase();
  const phaseFilter = els.myPhaseFilter?.value || 'all';
  const techFilter = els.myTechFilter.value;
  const statusFilter = els.myStatusFilter.value;
  const typeFilter = els.myTypeFilter.value;

  const fullTotalsByPhase = new Map();
  const fullTotalsByPhaseTech = new Map();
  for (const item of state.myAssignments) {
    const phaseKey = normalizePhaseName(item.phase).toLowerCase();
    const techKey = normalizeTechName(item.technology).toLowerCase();
    const phaseTechKey = `${phaseKey}::${techKey}`;
    if (!fullTotalsByPhase.has(phaseKey)) {
      fullTotalsByPhase.set(phaseKey, { total: 0, completed: 0 });
    }
    const phaseStat = fullTotalsByPhase.get(phaseKey);
    phaseStat.total += 1;
    if (item.status === 'completed') phaseStat.completed += 1;

    if (!fullTotalsByPhaseTech.has(phaseTechKey)) {
      fullTotalsByPhaseTech.set(phaseTechKey, { total: 0, completed: 0 });
    }
    const stat = fullTotalsByPhaseTech.get(phaseTechKey);
    stat.total += 1;
    if (item.status === 'completed') stat.completed += 1;
  }

  const filtered = state.myAssignments.filter((item) => {
    const phaseKey = normalizePhaseName(item.phase).toLowerCase();
    const techKey = normalizeTechName(item.technology).toLowerCase();
    if (phaseFilter !== 'all' && phaseKey !== phaseFilter) return false;
    if (techFilter !== 'all' && techKey !== techFilter) return false;
    if (statusFilter === 'completed' && item.status !== 'completed') return false;
    if (statusFilter === 'remaining' && item.status === 'completed') return false;
    if (typeFilter !== 'all' && item.assignment_type !== typeFilter) return false;
    if (query) {
      const hay = `${item.phase || ''} ${item.technology} ${item.title} ${item.description} ${item.progress_note}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  els.myTasksList.replaceChildren();
  if (filtered.length === 0) {
    const msg =
      state.myAssignments.length === 0
        ? 'No learning topics have been assigned to you yet.'
        : 'No topics match your current filters.';
    els.myTasksList.append(el('div', 'empty-state', msg));
    syncExpandAllButton();
    return;
  }

  const phaseGroups = groupItemsByPhaseAndTech(filtered);
  for (const phaseGroup of phaseGroups) {
    const phaseStat = fullTotalsByPhase.get(phaseGroup.key) || {
      total: phaseGroup.items.length,
      completed: phaseGroup.items.filter((i) => i.status === 'completed').length
    };
    const phasePct =
      phaseStat.total > 0 ? Math.round((phaseStat.completed / phaseStat.total) * 100) : 0;

    const section = el('section', 'phase-section');
    const headingId = `my-phase-heading-${phaseGroup.key.replace(/[^a-z0-9]+/g, '-')}`;
    section.setAttribute('aria-labelledby', headingId);

    const header = el('div', 'phase-section-header');
    const heading = el('h2', 'phase-section-title', phaseGroup.label);
    heading.id = headingId;
    const meta = el('div', 'phase-section-meta');
    const phaseBar = document.createElement('progress');
    phaseBar.className = 'tech-progress-track';
    phaseBar.max = 100;
    phaseBar.value = phasePct;
    phaseBar.setAttribute('aria-label', `${phaseGroup.label} coverage`);
    meta.append(
      phaseBar,
      el(
        'span',
        'tech-progress-count',
        `${phaseStat.completed} / ${phaseStat.total} covered (${phasePct}%)`
      )
    );
    header.append(heading, meta);
    section.append(header);

    const sheetsWrap = el('div', 'phase-sheets');
    for (const group of phaseGroup.techGroups) {
      const stat = fullTotalsByPhaseTech.get(group.accordionKey) || {
        total: group.items.length,
        completed: group.items.filter((i) => i.status === 'completed').length
      };
      const details = createTechAccordion({
        techKey: group.accordionKey,
        techLabel: group.label,
        coveredCount: stat.completed,
        totalCount: stat.total,
        collapsedSet: state.collapsedMyTechs,
        onToggleSync: syncExpandAllButton
      });

      const wrapper = el('div', 'table-wrapper');
      wrapper.tabIndex = 0;
      wrapper.setAttribute('role', 'region');
      wrapper.setAttribute('aria-label', `${group.label} learning topics`);

    const table = el('table', 'sheet-table');
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    const thCheck = el('th', 'sheet-col-check', 'Done');
    thCheck.scope = 'col';
    const thTopic = el('th', null, 'Topic');
    thTopic.scope = 'col';
    const thDetails = el('th', null, 'Details');
    thDetails.scope = 'col';
    const thNotes = el('th', 'sheet-col-actions', 'Notes');
    thNotes.scope = 'col';
    headRow.append(thCheck, thTopic, thDetails, thNotes);
    thead.append(headRow);
    table.append(thead);

    const tbody = document.createElement('tbody');
    for (const item of group.items) {
      const isCovered = item.status === 'completed';
      const tr = document.createElement('tr');
      if (isCovered) tr.className = 'is-completed';

      // Column 1: Check / Uncheck box
      const tdCheck = el('td', 'sheet-col-check');
      const checkLabel = el('label', 'sheet-check-label');
      checkLabel.htmlFor = `topic-check-${item.assignment_id}`;
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.id = `topic-check-${item.assignment_id}`;
      cb.className = 'sheet-checkbox';
      cb.checked = isCovered;
      cb.setAttribute(
        'aria-label',
        `Mark "${item.title}" under ${group.label} as ${isCovered ? 'remaining' : 'covered'}`
      );
      cb.addEventListener('change', async () => {
        const nextChecked = cb.checked;
        const nextStatus = nextChecked ? 'completed' : 'pending';
        cb.disabled = true;
        const ok = await updateAssignment(
          item.assignment_id,
          { status: nextStatus },
          nextChecked
            ? `Covered "${item.title}" (${group.label}).`
            : `Unchecked "${item.title}" (${group.label}).`
        );
        if (!ok && cb.isConnected) {
          cb.checked = !nextChecked;
          cb.disabled = false;
        }
      });
      checkLabel.append(cb);
      tdCheck.append(checkLabel);

      // Column 2: Topic title, description, personal note
      const thTopicCell = el('th', 'sheet-topic-cell');
      thTopicCell.scope = 'row';
      thTopicCell.append(el('div', 'sheet-topic-name', item.title));
      if (item.description) {
        thTopicCell.append(el('p', 'sheet-topic-desc', item.description));
      }
      if (item.progress_note) {
        thTopicCell.append(el('p', 'sheet-topic-note', `Note: ${item.progress_note}`));
      }

      // Column 3: Details (scope, priority, target/covered date)
      const tdDetails = document.createElement('td');
      const pills = el('div', 'sheet-meta-pills');
      pills.append(
        el(
          'span',
          `badge ${item.assignment_type === 'general' ? 'badge-general' : 'badge-individual'}`,
          item.assignment_type === 'general' ? 'General' : 'Individual'
        )
      );
      pills.append(el('span', `badge badge-priority-${item.priority}`, item.priority));
      if (item.due_date) {
        pills.append(el('span', 'sheet-date-hint', `Target: ${formatDate(item.due_date)}`));
      }
      if (item.completed_at) {
        pills.append(el('span', 'sheet-date-hint', `Covered: ${formatDate(item.completed_at)}`));
      }
      tdDetails.append(pills);

      // Column 4: Personal note action
      const tdActions = el('td', 'sheet-col-actions');
      const rowActions = el('div', 'sheet-row-actions');
      const noteBtn = createActionButton(
        'btn-ghost btn-compact',
        'note',
        item.progress_note ? 'Edit Note' : 'Add Note'
      );
      noteBtn.addEventListener('click', () => openProgressDialog(item));
      rowActions.append(noteBtn);
      tdActions.append(rowActions);

      tr.append(tdCheck, thTopicCell, tdDetails, tdActions);
      tbody.append(tr);
    }

      table.append(tbody);
      wrapper.append(table);
      details.append(wrapper);
      sheetsWrap.append(details);
    }

    section.append(sheetsWrap);
    els.myTasksList.append(section);
  }

  syncExpandAllButton();
}

function buildCoveredLogCard(item) {
  const card = el('article', 'task-card is-completed');

  const top = el('div', 'task-top');
  const titleWrap = el('div', 'task-title-wrap');
  const titleRow = el('div', 'task-title-row');
  const doneMark = el('span', 'task-done-icon');
  doneMark.setAttribute('aria-hidden', 'true');
  const icon = createSvgIcon('check', 14);
  if (icon) doneMark.append(icon);
  titleRow.append(doneMark);
  titleRow.append(el('h2', 'task-title', item.title));
  titleWrap.append(titleRow);
  if (item.description) {
    titleWrap.append(el('p', 'task-desc muted small', item.description));
  }
  top.append(titleWrap);

  const badges = el('div', 'badge-row');
  const phaseLabel = normalizePhaseName(item.phase);
  if (phaseLabel.toLowerCase() !== 'general') {
    badges.append(el('span', 'badge badge-phase', phaseLabel));
  }
  badges.append(el('span', 'badge badge-tech', normalizeTechName(item.technology)));
  badges.append(
    el(
      'span',
      `badge ${item.assignment_type === 'general' ? 'badge-general' : 'badge-individual'}`,
      item.assignment_type === 'general' ? 'General (Everyone)' : 'Individual'
    )
  );
  badges.append(createStatusBadge('completed'));
  top.append(badges);
  card.append(top);

  const meta = el('div', 'task-meta');
  meta.append(el('span', null, `Assigned by: ${item.created_by_name}`));
  if (item.completed_at) {
    meta.append(el('span', null, `Covered: ${formatDate(item.completed_at)}`));
  }
  card.append(meta);

  if (item.progress_note) {
    card.append(el('p', 'task-note', `Study note: ${item.progress_note}`));
  }

  const actions = el('div', 'task-actions');
  const uncheckBtn = createActionButton('btn-secondary btn-compact', 'reopen', 'Uncheck Topic');
  uncheckBtn.addEventListener('click', () =>
    withButtonBusy(uncheckBtn, 'Updating…', () =>
      updateAssignment(
        item.assignment_id,
        { status: 'pending' },
        `Unchecked "${item.title}".`
      )
    )
  );
  const noteBtn = createActionButton('btn-ghost btn-compact', 'note', 'Edit Note');
  noteBtn.addEventListener('click', () => openProgressDialog(item));
  actions.append(uncheckBtn, noteBtn);

  card.append(actions);
  return card;
}

function renderCompletedLog() {
  const completed = state.myAssignments
    .filter((a) => a.status === 'completed')
    .sort((a, b) => new Date(b.completed_at || 0) - new Date(a.completed_at || 0));

  els.completedTasksList.replaceChildren();
  if (completed.length === 0) {
    els.completedTasksList.append(
      el('div', 'empty-state', 'You have not covered any topics yet. Checked-off topics will appear here.')
    );
    return;
  }

  for (const item of completed) {
    els.completedTasksList.append(buildCoveredLogCard(item));
  }
}

function renderTeamView() {
  const manager = isLeaderOrAdmin();
  const summary = state.teamSummary;
  const teamCaption = `${summary.total_completed} of ${summary.total_assignments} learner topic assignments covered`;
  els.teamCompletionPct.textContent = `${summary.team_completion_rate}%`;
  syncProgressRing(
    els.teamProgressBar,
    summary.team_completion_rate,
    summary.total_assignments > 0,
    `${summary.team_completion_rate}% — ${teamCaption}`
  );
  els.teamProgressCaption.textContent = teamCaption;
  els.teamMemberCount.textContent = String(summary.member_count);
  els.teamTaskCount.textContent = String(state.teamTasks.length);

  els.teamMembersGrid.replaceChildren();
  for (const member of state.members) {
    const isMemberDone = member.total_assigned > 0 && member.completion_rate === 100;
    const card = el('article', isMemberDone ? 'member-card is-complete' : 'member-card');
    const head = el('div', 'member-head');
    const info = el('div');
    info.append(el('h3', 'member-name', member.name));
    info.append(el('p', 'member-email', member.email));
    head.append(info);
    head.append(el('span', `role-badge is-${member.role}`, formatRole(member.role)));
    card.append(head);

    const bar = document.createElement('progress');
    bar.className = isMemberDone ? 'progress-bar is-complete' : 'progress-bar';
    bar.max = 100;
    bar.value = member.completion_rate;
    card.append(bar);

    const metrics = el('div', 'member-metrics');
    metrics.append(el('span', null, `${member.completion_rate}% covered`));
    metrics.append(el('span', null, `${member.completed_count}/${member.total_assigned} topics`));
    card.append(metrics);

    if (Array.isArray(member.technology_progress) && member.technology_progress.length > 0) {
      const techList = el('div', 'member-tech-list');
      for (const tp of member.technology_progress) {
        const row = el('div', 'member-tech-row');
        row.append(el('span', 'member-tech-name', tp.technology));
        row.append(
          el('span', 'member-tech-stat', `${tp.completed}/${tp.total} (${tp.completion_rate}%)`)
        );
        const techBar = document.createElement('progress');
        techBar.className =
          tp.total > 0 && tp.completed === tp.total
            ? 'member-tech-bar is-complete'
            : 'member-tech-bar';
        techBar.max = 100;
        techBar.value = tp.completion_rate;
        row.append(techBar);
        techList.append(row);
      }
      card.append(techList);
    }

    if (manager && member.id !== state.user.id) {
      const roleWrap = el('div', 'field');
      const selectId = `role-select-${member.id}`;
      const label = el('label', 'small muted', 'Change role');
      label.htmlFor = selectId;
      const select = document.createElement('select');
      select.id = selectId;
      for (const optVal of ['member', 'leader', 'admin']) {
        const opt = document.createElement('option');
        opt.value = optVal;
        opt.textContent = formatRole(optVal);
        opt.selected = member.role === optVal;
        select.append(opt);
      }
      select.addEventListener('change', async () => {
        select.disabled = true;
        try {
          await api(`/api/team/${member.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ role: select.value })
          });
          notify(`Updated ${member.name}'s role to ${formatRole(select.value)}.`);
          await loadWorkspaceData();
        } catch (err) {
          notify(err.message, true);
          select.value = member.role;
        } finally {
          select.disabled = false;
        }
      });
      roleWrap.append(label, select);
      card.append(roleWrap);
    }

    els.teamMembersGrid.append(card);
  }

  const phaseFilter = els.teamPhaseFilter?.value || 'all';
  const techFilter = els.teamTechFilter.value;
  const typeFilter = els.teamTypeFilter.value;
  const visibleTasks = state.teamTasks.filter((t) => {
    const phaseKey = normalizePhaseName(t.phase).toLowerCase();
    const techKey = normalizeTechName(t.technology).toLowerCase();
    if (phaseFilter !== 'all' && phaseKey !== phaseFilter) return false;
    if (techFilter !== 'all' && techKey !== techFilter) return false;
    if (typeFilter !== 'all' && t.assignment_type !== typeFilter) return false;
    return true;
  });

  els.teamTasksList.replaceChildren();
  if (visibleTasks.length === 0) {
    els.teamTasksList.append(el('div', 'empty-state', 'No learning topics assigned yet.'));
    return;
  }

  const phaseGroups = groupItemsByPhaseAndTech(visibleTasks);
  for (const phaseGroup of phaseGroups) {
    const phaseAssigns = phaseGroup.items.reduce((sum, t) => sum + (t.total_assignees || 0), 0);
    const phaseCovered = phaseGroup.items.reduce(
      (sum, t) => sum + (t.completed_assignees || 0),
      0
    );
    const phasePct = phaseAssigns > 0 ? Math.round((phaseCovered / phaseAssigns) * 100) : 0;

    const section = el('section', 'phase-section');
    const headingId = `team-phase-heading-${phaseGroup.key.replace(/[^a-z0-9]+/g, '-')}`;
    section.setAttribute('aria-labelledby', headingId);

    const header = el('div', 'phase-section-header');
    const heading = el('h3', 'phase-section-title', phaseGroup.label);
    heading.id = headingId;
    const phaseMeta = el('div', 'phase-section-meta');
    const phaseBar = document.createElement('progress');
    phaseBar.className = 'tech-progress-track';
    phaseBar.max = 100;
    phaseBar.value = phasePct;
    phaseBar.setAttribute('aria-label', `${phaseGroup.label} team coverage`);
    phaseMeta.append(
      phaseBar,
      el(
        'span',
        'tech-progress-count',
        `${phaseGroup.items.length} ${phaseGroup.items.length === 1 ? 'topic' : 'topics'} · ${phasePct}%`
      )
    );
    header.append(heading, phaseMeta);
    section.append(header);

    const sheetsWrap = el('div', 'phase-sheets');
    for (const group of phaseGroup.techGroups) {
      const totalTopicAssigns = group.items.reduce((sum, t) => sum + (t.total_assignees || 0), 0);
      const totalTopicCovered = group.items.reduce(
        (sum, t) => sum + (t.completed_assignees || 0),
        0
      );

      const details = createTechAccordion({
        techKey: group.accordionKey,
        techLabel: `${group.label} (${group.items.length} ${group.items.length === 1 ? 'topic' : 'topics'})`,
        coveredCount: totalTopicCovered,
        totalCount: totalTopicAssigns,
        collapsedSet: state.collapsedTeamTechs
      });

      if (manager) {
        const toolbar = el('div', 'tech-sheet-toolbar');
        toolbar.append(
          el(
            'span',
            'small muted',
            `${group.items.length} topic(s) under ${group.label} · ${phaseGroup.label}`
          )
        );
        const addUnderTechBtn = el('button', 'btn-secondary btn-compact', `+ Add Topics to ${group.label}`);
        addUnderTechBtn.type = 'button';
        addUnderTechBtn.addEventListener('click', () =>
          openAssignDialog(group.label, phaseGroup.label)
        );
        toolbar.append(addUnderTechBtn);
        details.append(toolbar);
      }

      const listWrap = el('div', 'team-topic-list');
      for (const task of group.items) {
        const allCompleted =
          task.total_assignees > 0 && task.completed_assignees === task.total_assignees;
        const hasProgress = !allCompleted && task.completed_assignees > 0;
        const statusClass = allCompleted
          ? 'is-completed'
          : hasProgress
            ? 'is-in_progress'
            : 'is-pending';
        const card = el('article', `task-card ${statusClass}`);

        const top = el('div', 'task-top');
        const info = el('div', 'task-title-wrap');
        const titleRow = el('div', 'task-title-row');
        if (allCompleted) {
          const doneMark = el('span', 'task-done-icon');
          doneMark.setAttribute('aria-hidden', 'true');
          const icon = createSvgIcon('check', 14);
          if (icon) doneMark.append(icon);
          titleRow.append(doneMark);
        }
        titleRow.append(el('h4', 'task-title', task.title));
        info.append(titleRow);
        if (task.description) {
          info.append(el('p', 'task-desc muted small', task.description));
        }
        top.append(info);

        const badges = el('div', 'badge-row');
        badges.append(
          el(
            'span',
            `badge ${task.assignment_type === 'general' ? 'badge-general' : 'badge-individual'}`,
            task.assignment_type === 'general' ? 'General (Everyone)' : 'Individual'
          )
        );
        badges.append(el('span', `badge badge-priority-${task.priority}`, `Priority: ${task.priority}`));
        badges.append(
          createStatusBadge(
            allCompleted ? 'completed' : hasProgress ? 'in_progress' : 'pending',
            `${task.completed_assignees}/${task.total_assignees} covered (${task.completion_rate}%)`
          )
        );
        top.append(badges);
        card.append(top);

        const meta = el('div', 'task-meta');
        meta.append(el('span', null, `Assigned by: ${task.created_by_name}`));
        if (task.due_date) {
          meta.append(el('span', null, `Target: ${formatDate(task.due_date)}`));
        }
        card.append(meta);

        if (task.assignees && task.assignees.length > 0) {
          const table = el('div', 'assignee-table');
          for (const a of task.assignees) {
            const row = el(
              'div',
              a.status === 'completed' ? 'assignee-row is-completed' : 'assignee-row'
            );
            const left = el('span', null, a.user_name);
            if (a.progress_note) {
              left.textContent = `${a.user_name} — "${a.progress_note}"`;
            }
            const right = createStatusBadge(
              a.status === 'completed' ? 'completed' : 'pending',
              a.status === 'completed' ? 'Covered' : 'Remaining'
            );
            row.append(left, right);
            table.append(row);
          }
          card.append(table);
        }

        if (manager) {
          const actions = el('div', 'task-actions');
          const editBtn = createActionButton('btn-secondary btn-compact', 'edit', 'Edit Topic');
          editBtn.addEventListener('click', () => openEditTaskDialog(task));

          const delBtn = createActionButton('btn-danger btn-compact', 'trash', 'Delete Topic');
          delBtn.addEventListener('click', () => openConfirmDeleteDialog(task));
          actions.append(editBtn, delBtn);
          card.append(actions);
        }

        listWrap.append(card);
      }

      details.append(listWrap);
      sheetsWrap.append(details);
    }

    section.append(sheetsWrap);
    els.teamTasksList.append(section);
  }
}

function renderAssigneeCheckboxes() {
  els.assigneeCheckboxes.replaceChildren();
  const candidates = state.members.filter((m) => m.role === 'member');
  const list = candidates.length > 0 ? candidates : state.members;
  for (const m of list) {
    const wrap = el('div', 'checkbox-item');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.id = `assignee-${m.id}`;
    cb.name = 'assigneeIds';
    cb.value = String(m.id);
    const label = document.createElement('label');
    label.htmlFor = cb.id;
    label.textContent = m.role === 'member' ? m.name : `${m.name} (${formatRole(m.role)})`;
    wrap.append(cb, label);
    els.assigneeCheckboxes.append(wrap);
  }
}

function renderAll() {
  renderHeader();
  renderTechnologyFiltersAndSuggestions();
  renderMyProgressStats();
  renderMyTasksList();
  renderCompletedLog();
  renderTeamView();
  renderAssigneeCheckboxes();
}

async function updateAssignment(assignmentId, payload, toastMessage = 'Learning progress updated.') {
  try {
    await api(`/api/assignments/${assignmentId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    notify(toastMessage);
    await loadWorkspaceData();
    return true;
  } catch (err) {
    notify(err.message, true);
    return false;
  }
}

let topicRowCounter = 0;

function syncTopicRemoveButtons() {
  const rows = [...els.topicRows.querySelectorAll('.topic-row-card')];
  for (const row of rows) {
    const btn = row.querySelector('.topic-remove-btn');
    if (btn) {
      btn.disabled = rows.length <= 1;
      btn.hidden = rows.length <= 1;
    }
  }
}

function addTopicRow({ title = '', description = '', focus = false } = {}) {
  topicRowCounter += 1;
  const rowId = topicRowCounter;
  const row = el('div', 'topic-row-card');

  const titleField = el('div', 'field');
  const titleLabel = el('label', null, 'Topic name *');
  titleLabel.htmlFor = `topic-title-${rowId}`;
  const titleInput = document.createElement('input');
  titleInput.type = 'text';
  titleInput.id = `topic-title-${rowId}`;
  titleInput.dataset.topicField = 'title';
  titleInput.dataset.error = `topic-title-err-${rowId}`;
  titleInput.minLength = 2;
  titleInput.maxLength = 140;
  titleInput.required = true;
  titleInput.placeholder = 'e.g., Hooks & State';
  titleInput.value = title;
  titleInput.setAttribute('aria-invalid', 'false');
  const titleErr = el('p', 'field-error');
  titleErr.id = `topic-title-err-${rowId}`;
  titleErr.hidden = true;
  titleField.append(titleLabel, titleInput, titleErr);

  const descField = el('div', 'field');
  const descLabel = el('label', null, 'Resource / notes (optional)');
  descLabel.htmlFor = `topic-desc-${rowId}`;
  const descInput = document.createElement('input');
  descInput.type = 'text';
  descInput.id = `topic-desc-${rowId}`;
  descInput.dataset.topicField = 'description';
  descInput.maxLength = 2000;
  descInput.placeholder = 'Optional reference link or subtopics';
  descInput.value = description;
  descInput.setAttribute('aria-invalid', 'false');
  descField.append(descLabel, descInput);

  const removeBtn = el('button', 'btn-ghost btn-compact topic-remove-btn', 'Remove');
  removeBtn.type = 'button';
  removeBtn.setAttribute('aria-label', 'Remove topic row');
  removeBtn.addEventListener('click', () => {
    row.remove();
    syncTopicRemoveButtons();
  });

  row.append(titleField, descField, removeBtn);
  els.topicRows.append(row);
  syncTopicRemoveButtons();

  if (focus) {
    titleInput.focus();
  }
  return row;
}

function openAssignDialog(prefillTech = '', prefillPhase = '') {
  els.assignForm.reset();
  els.assigneePicker.hidden = true;
  els.bulkTopicsPanel.hidden = true;
  els.toggleBulkTopicsBtn.setAttribute('aria-expanded', 'false');
  els.bulkTopicsInput.value = '';
  clearError(els.assignError);
  els.topicRows.replaceChildren();
  addTopicRow();
  renderAssigneeCheckboxes();
  if (prefillPhase && els.taskPhase) {
    els.taskPhase.value = prefillPhase;
  }
  if (prefillTech) {
    els.taskTechnology.value = prefillTech;
  }
  els.assignDialog.showModal();
  if (prefillTech) {
    els.topicRows.querySelector('[data-topic-field="title"]')?.focus();
  } else {
    els.taskTechnology.focus();
  }
}

function openProgressDialog(item) {
  state.editingAssignmentId = item.assignment_id;
  const phaseLabel = normalizePhaseName(item.phase);
  if (els.progressPhaseBadge) {
    els.progressPhaseBadge.textContent = phaseLabel;
    els.progressPhaseBadge.hidden = phaseLabel.toLowerCase() === 'general';
  }
  els.progressTechBadge.textContent = normalizeTechName(item.technology);
  els.progressTaskName.textContent = item.title;
  els.progressCoveredCheckbox.checked = item.status === 'completed';
  els.progressNote.value = item.progress_note || '';
  clearError(els.progressError);
  els.progressDialog.showModal();
}

function openEditTaskDialog(task) {
  state.editingTaskId = task.id;
  els.editTaskForm.reset();
  if (els.editTaskPhase) {
    els.editTaskPhase.value = normalizePhaseName(task.phase);
  }
  els.editTaskTechnology.value = normalizeTechName(task.technology);
  els.editTaskTitle.value = task.title || '';
  els.editTaskDescription.value = task.description || '';
  els.editTaskDueDate.value = task.due_date || '';
  const radio = els.editTaskForm.querySelector(`input[name="priority"][value="${task.priority}"]`);
  if (radio) radio.checked = true;
  clearError(els.editTaskError);
  els.editTaskDialog.showModal();
}

function openConfirmDeleteDialog(task) {
  state.deletingTask = task;
  els.confirmDeleteMessage.textContent = `Are you sure you want to delete "${task.title}" under ${normalizeTechName(task.technology)}? This will remove all learner progress for it.`;
  els.confirmDeleteDialog.showModal();
}

function setupDialogLightDismissFallback() {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) {
        closeDialogSmoothly(dialog);
      }
    });
  }
}

async function enterWorkspace({ initialView = 'my-tasks', focusHeading = false, pushHistory = false } = {}) {
  const targetView = VIEW_META[initialView] ? initialView : 'my-tasks';
  await loadWorkspaceData();

  await runViewTransition(
    () => {
      applyWorkspaceViewDom(targetView);
      els.bootLoader.hidden = true;
      els.authView.hidden = true;
      els.workspaceView.hidden = false;
    },
    {
      onFinish: () => {
        if (focusHeading) {
          els.viewHeadings[targetView]?.focus();
        }
      }
    }
  );

  updateUrl(VIEW_META[targetView].path, VIEW_META[targetView].title, { push: pushHistory });
}

const THEME_STORAGE_KEY = 'theme-scheme';

function getCurrentTheme() {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const value = meta?.getAttribute('content') || document.documentElement.dataset.theme;
  return value === 'light' ? 'light' : 'dark';
}

function syncThemeToggleButtons(theme) {
  const isDark = theme === 'dark';
  for (const btn of document.querySelectorAll('[data-theme-toggle]')) {
    btn.setAttribute('aria-pressed', String(isDark));
    btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
  }
}

function applyTheme(theme, { persist = true } = {}) {
  const next = theme === 'light' ? 'light' : 'dark';
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', next);
  }
  document.documentElement.dataset.theme = next;
  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage failures in restricted contexts.
    }
  }
  syncThemeToggleButtons(next);
}

function wireThemeToggles() {
  syncThemeToggleButtons(getCurrentTheme());

  for (const btn of document.querySelectorAll('[data-theme-toggle]')) {
    btn.addEventListener('click', () => {
      const next = getCurrentTheme() === 'dark' ? 'light' : 'dark';
      applyTheme(next);
    });
  }

  window.addEventListener('storage', (e) => {
    if (e.key !== THEME_STORAGE_KEY) return;
    applyTheme(e.newValue === 'light' ? 'light' : 'dark', { persist: false });
  });
}

function wireEvents() {
  wireThemeToggles();
  wirePasswordToggles();
  wireFormValidation(els.setupForm);
  wireFormValidation(els.loginForm);
  wireFormValidation(els.registerForm);
  wireFormValidation(els.assignForm);
  wireFormValidation(els.editTaskForm);
  wireFormValidation(els.addMemberForm);

  setupDialogLightDismissFallback();

  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      closeDialogSmoothly(dialog);
    });
    dialog.addEventListener('close', () => {
      dialog.returnValue = '';
      dialog.removeAttribute('data-closing');
    });
  }

  for (const btn of document.querySelectorAll('[data-close-dialog]')) {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.closeDialog);
      if (target) closeDialogSmoothly(target);
    });
  }

  // Auth tabs (click, helper links, and accessible roving keyboard arrow navigation)
  els.tabLogin.addEventListener('click', () => switchAuthTab('login'));
  els.tabRegister.addEventListener('click', () => switchAuthTab('register'));
  els.switchToRegister?.addEventListener('click', () => switchAuthTab('register'));
  els.switchToLogin?.addEventListener('click', () => switchAuthTab('login'));

  const authTablist = els.standardAuthPanel.querySelector('[role="tablist"]');
  const authTabs = [els.tabLogin, els.tabRegister];
  authTablist?.addEventListener('keydown', (e) => {
    const idx = authTabs.indexOf(document.activeElement);
    if (idx === -1) return;
    let nextIdx = idx;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % authTabs.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (idx - 1 + authTabs.length) % authTabs.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = authTabs.length - 1;
    } else {
      return;
    }
    e.preventDefault();
    const nextTabEl = authTabs[nextIdx];
    nextTabEl.focus();
    switchAuthTab(nextTabEl === els.tabRegister ? 'register' : 'login', { focus: false });
  });

  els.setupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError(els.setupError);
    if (!validateFormBeforeSubmit(els.setupForm)) return;

    await withSubmitting(els.setupForm, async () => {
      const data = Object.fromEntries(new FormData(els.setupForm));
      try {
        const result = await api('/api/auth/setup', {
          method: 'POST',
          body: JSON.stringify(data)
        });
        state.needsSetup = false;
        state.user = result.user;
        const dest = state.intendedView || 'my-tasks';
        state.intendedView = null;
        await enterWorkspace({ initialView: dest, focusHeading: true, pushHistory: true });
        els.setupForm.reset();
        notify('Workspace initialized.');
      } catch (err) {
        showError(els.setupError, err.message);
      }
    });
  });

  els.loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError(els.loginError);
    if (!validateFormBeforeSubmit(els.loginForm)) return;

    await withSubmitting(els.loginForm, async () => {
      const data = Object.fromEntries(new FormData(els.loginForm));
      try {
        const result = await api('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify(data)
        });
        state.user = result.user;
        const dest = state.intendedView || 'my-tasks';
        state.intendedView = null;
        await enterWorkspace({ initialView: dest, focusHeading: true, pushHistory: true });
        els.loginForm.reset();
        notify(`Welcome back, ${result.user.name}.`);
      } catch (err) {
        showError(els.loginError, err.message);
      }
    });
  });

  els.registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError(els.registerError);
    if (!validateFormBeforeSubmit(els.registerForm)) return;

    await withSubmitting(els.registerForm, async () => {
      const data = Object.fromEntries(new FormData(els.registerForm));
      try {
        const result = await api('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify(data)
        });
        state.user = result.user;
        const dest = state.intendedView || 'my-tasks';
        state.intendedView = null;
        await enterWorkspace({ initialView: dest, focusHeading: true, pushHistory: true });
        els.registerForm.reset();
        notify('Account created! Welcome to the team.');
      } catch (err) {
        showError(els.registerError, err.message);
        if (err.status === 409) {
          els.regEmailInput.focus();
        }
      }
    });
  });

  els.logoutBtn.addEventListener('click', () =>
    withButtonBusy(els.logoutBtn, 'Signing out…', async () => {
      await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
      closeAllDialogsImmediately();
      resetWorkspaceState();
      state.needsSetup = false;

      await runViewTransition(
        () => {
          applyAuthModeDom('login');
          els.workspaceView.hidden = true;
          els.authView.hidden = false;
        },
        {
          onFinish: () => {
            els.loginEmailInput.focus();
          }
        }
      );

      updateUrl(AUTH_META.login.path, AUTH_META.login.title, { push: true });
      notify('Signed out.');
    })
  );

  // Workspace navigation links (intercept left clicks for seamless SPA routing, keep middle/ctrl click native)
  const handleNavClick = (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }
    const targetView = e.currentTarget.dataset.view;
    if (!targetView) return;
    e.preventDefault();
    switchWorkspaceView(targetView);
  };

  for (const tab of els.navTabs) {
    tab.addEventListener('click', handleNavClick);
  }
  els.brandLink?.addEventListener('click', handleNavClick);

  window.addEventListener('popstate', () => {
    const route = parseRoute(window.location.pathname);
    if (state.user) {
      const targetView = route.area === 'workspace' ? route.view : 'my-tasks';
      switchWorkspaceView(targetView, { pushHistory: false, focus: true });
    } else if (!state.needsSetup) {
      const targetTab = route.area === 'auth' && route.authMode === 'register' ? 'register' : 'login';
      switchAuthTab(targetTab, { pushHistory: false, focus: true });
    }
  });

  els.mySearchInput.addEventListener('input', renderMyTasksList);
  els.myPhaseFilter?.addEventListener('change', renderMyTasksList);
  els.myTechFilter.addEventListener('change', renderMyTasksList);
  els.myStatusFilter.addEventListener('change', renderMyTasksList);
  els.myTypeFilter.addEventListener('change', renderMyTasksList);
  els.teamPhaseFilter?.addEventListener('change', renderTeamView);
  els.teamTechFilter.addEventListener('change', renderTeamView);
  els.teamTypeFilter.addEventListener('change', renderTeamView);

  els.toggleAllSheetsBtn?.addEventListener('click', () => {
    const detailsList = [...els.myTasksList.querySelectorAll('details.tech-sheet')];
    if (detailsList.length === 0) return;
    const shouldExpand = els.toggleAllSheetsBtn.getAttribute('aria-expanded') !== 'true';
    for (const details of detailsList) {
      details.open = shouldExpand;
    }
    syncExpandAllButton();
  });

  els.openAssignBtn.addEventListener('click', () => openAssignDialog());

  els.addTopicRowBtn.addEventListener('click', () => {
    addTopicRow({ focus: true });
  });

  els.toggleBulkTopicsBtn.addEventListener('click', () => {
    const nextShow = els.bulkTopicsPanel.hidden;
    els.bulkTopicsPanel.hidden = !nextShow;
    els.toggleBulkTopicsBtn.setAttribute('aria-expanded', String(nextShow));
    if (nextShow) {
      els.bulkTopicsInput.focus();
    }
  });

  els.applyBulkTopicsBtn.addEventListener('click', () => {
    const lines = els.bulkTopicsInput.value
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*(?:[-*]|\d+[.)])\s+/, '').trim())
      .filter(Boolean);

    if (lines.length === 0) {
      els.bulkTopicsInput.focus();
      return;
    }

    const existingRows = [...els.topicRows.querySelectorAll('.topic-row-card')];
    if (existingRows.length === 1) {
      const firstTitle = existingRows[0].querySelector('[data-topic-field="title"]')?.value.trim();
      const firstDesc = existingRows[0].querySelector('[data-topic-field="description"]')?.value.trim();
      if (!firstTitle && !firstDesc) {
        existingRows[0].remove();
      }
    }

    for (const line of lines) {
      addTopicRow({ title: line.slice(0, 140) });
    }
    els.bulkTopicsInput.value = '';
    els.bulkTopicsPanel.hidden = true;
    els.toggleBulkTopicsBtn.setAttribute('aria-expanded', 'false');
    clearError(els.assignError);
  });

  for (const radio of els.assignForm.querySelectorAll('input[name="assignmentType"]')) {
    radio.addEventListener('change', () => {
      els.assigneePicker.hidden = radio.value !== 'individual';
    });
  }

  els.assignForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError(els.assignError);
    if (!validateFormBeforeSubmit(els.assignForm)) return;

    const formData = new FormData(els.assignForm);
    const rawPhase = String(formData.get('phase') || '').trim();
    const phase = rawPhase || 'General';
    const technology = String(formData.get('technology') || '').trim();
    const assignmentType = formData.get('assignmentType');
    const assigneeIds = formData.getAll('assigneeIds').map(Number);

    if (rawPhase && rawPhase.length < 2) {
      showError(els.assignError, 'Phase name must be at least 2 characters (or leave blank for General).');
      els.taskPhase?.focus();
      return;
    }

    const topics = [...els.topicRows.querySelectorAll('.topic-row-card')].map((row) => ({
      title: row.querySelector('[data-topic-field="title"]')?.value.trim() || '',
      description: row.querySelector('[data-topic-field="description"]')?.value.trim() || ''
    }));

    if (topics.length === 0 || topics.some((t) => t.title.length < 2)) {
      showError(els.assignError, 'Enter at least one topic (minimum 2 characters per topic).');
      els.topicRows.querySelector('[data-topic-field="title"]')?.focus();
      return;
    }

    if (assignmentType === 'individual' && assigneeIds.length === 0) {
      showError(els.assignError, 'Select at least one learner for an individual assignment.');
      els.assigneeCheckboxes.querySelector('input[type="checkbox"]')?.focus();
      return;
    }

    await withSubmitting(els.assignForm, async () => {
      try {
        const result = await api('/api/tasks', {
          method: 'POST',
          body: JSON.stringify({
            phase,
            technology,
            topics,
            assignmentType,
            priority: formData.get('priority'),
            dueDate: formData.get('dueDate'),
            assigneeIds
          })
        });
        await closeDialogSmoothly(els.assignDialog);
        notify(
          `Assigned ${result.createdCount} topic(s) under "${result.technology}" (${result.phase || phase}) to ${result.assignedCount} learner(s).`
        );
        await loadWorkspaceData();
      } catch (err) {
        showError(els.assignError, err.message);
      }
    });
  });

  els.editTaskForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError(els.editTaskError);
    if (!validateFormBeforeSubmit(els.editTaskForm)) return;

    await withSubmitting(els.editTaskForm, async () => {
      const formData = new FormData(els.editTaskForm);
      const rawPhase = String(formData.get('phase') || '').trim();
      if (rawPhase && rawPhase.length < 2) {
        showError(els.editTaskError, 'Phase name must be at least 2 characters (or leave blank for General).');
        els.editTaskPhase?.focus();
        return;
      }
      try {
        await api(`/api/tasks/${state.editingTaskId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            phase: rawPhase || 'General',
            technology: formData.get('technology'),
            title: formData.get('title'),
            description: formData.get('description'),
            priority: formData.get('priority'),
            dueDate: formData.get('dueDate')
          })
        });
        await closeDialogSmoothly(els.editTaskDialog);
        notify('Topic updated.');
        await loadWorkspaceData();
      } catch (err) {
        showError(els.editTaskError, err.message);
      }
    });
  });

  els.progressForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError(els.progressError);
    await withSubmitting(els.progressForm, async () => {
      const status = els.progressCoveredCheckbox.checked ? 'completed' : 'pending';
      try {
        await api(`/api/assignments/${state.editingAssignmentId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            status,
            progressNote: els.progressNote.value
          })
        });
        await closeDialogSmoothly(els.progressDialog);
        notify('Topic notes and coverage saved.');
        await loadWorkspaceData();
      } catch (err) {
        showError(els.progressError, err.message);
      }
    });
  });

  els.openAddMemberBtn.addEventListener('click', () => {
    els.addMemberForm.reset();
    clearError(els.addMemberError);
    els.addMemberDialog.showModal();
  });

  els.addMemberForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError(els.addMemberError);
    if (!validateFormBeforeSubmit(els.addMemberForm)) return;

    await withSubmitting(els.addMemberForm, async () => {
      const data = Object.fromEntries(new FormData(els.addMemberForm));
      try {
        const result = await api('/api/team', {
          method: 'POST',
          body: JSON.stringify(data)
        });
        await closeDialogSmoothly(els.addMemberDialog);
        notify(`Added ${result.member.name} (${formatRole(result.member.role)}).`);
        await loadWorkspaceData();
      } catch (err) {
        showError(els.addMemberError, err.message);
      }
    });
  });

  els.confirmDeleteBtn.addEventListener('click', () =>
    withButtonBusy(els.confirmDeleteBtn, els.confirmDeleteBtn.dataset.busyLabel, async () => {
      const task = state.deletingTask;
      if (!task) return;
      try {
        await api(`/api/tasks/${task.id}`, { method: 'DELETE' });
        state.deletingTask = null;
        await closeDialogSmoothly(els.confirmDeleteDialog);
        notify(`Deleted "${task.title}".`);
        await loadWorkspaceData();
      } catch (err) {
        notify(err.message, true);
      }
    })
  );
}

async function init() {
  wireEvents();
  clearError(els.dbErrorBanner);

  const initialRoute = parseRoute(window.location.pathname);

  let meData = null;
  let authErr = null;
  try {
    meData = await api('/api/auth/me');
  } catch (err) {
    authErr = err;
  }

  if (meData?.user) {
    state.user = meData.user;
    const initialView = initialRoute.area === 'workspace' ? initialRoute.view : 'my-tasks';
    try {
      await enterWorkspace({ initialView, focusHeading: false, pushHistory: false });
    } catch (loadErr) {
      renderHeader();
      applyWorkspaceViewDom(initialView);
      els.bootLoader.hidden = true;
      els.authView.hidden = true;
      els.workspaceView.hidden = false;
      notify(loadErr.message || 'Unable to load workspace data.', true);
    }
    return;
  }

  if (initialRoute.area === 'workspace' && initialRoute.view !== 'my-tasks') {
    state.intendedView = initialRoute.view;
  }

  try {
    const setup = await api('/api/auth/setup-status');
    state.needsSetup = Boolean(setup.needsSetup);
  } catch (setupErr) {
    state.needsSetup = false;
    showError(
      els.dbErrorBanner,
      setupErr.message || authErr?.message || 'Unable to connect to the database.'
    );
  }

  const initialTab =
    initialRoute.area === 'auth' && initialRoute.authMode === 'register' ? 'register' : 'login';

  await runViewTransition(() => {
    renderAuthMode(initialTab, { pushHistory: false });
    els.bootLoader.hidden = true;
    els.authView.hidden = false;
    els.workspaceView.hidden = true;
  });
}

init();

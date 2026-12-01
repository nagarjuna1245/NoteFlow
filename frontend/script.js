/**
 * NoteFlow — Frontend Application Logic
 * Handles REST API sync, real-time SSE updates, filtering, modals,
 * live auto-save, keyboard shortcuts, and responsive drawer navigation.
 */

(() => {
  'use strict';

  const CATEGORY_COLORS = {
    Personal: '#6366f1',
    Work: '#0ea5e9',
    Study: '#10b981',
    Ideas: '#f59e0b',
    Projects: '#ec4899',
    Other: '#8b5cf6',
  };

  const VIEW_META = {
    all: {
      title: 'All Notes',
      subtitle: 'Everything in your knowledge stream',
    },
    pinned: {
      title: 'Pinned Notes',
      subtitle: 'High-priority thoughts kept at the top',
    },
    favorites: {
      title: 'Favorites',
      subtitle: 'Your starred notes for rapid access',
    },
    archived: {
      title: 'Archive',
      subtitle: 'Completed or reference notes tucked away safely',
    },
    trash: {
      title: 'Trash',
      subtitle: 'Deleted notes you can restore or remove permanently',
    },
  };

  const DRAFT_STORAGE_KEY = 'noteflow_new_note_draft';
  const THEME_STORAGE_KEY = 'noteflow_theme';

  const state = {
    view: 'all',
    category: '',
    tag: '',
    sort: 'newest',
    query: '',
    notes: [],
    categories: [],
    stats: { total: 0, pinned: 0, favorites: 0, archived: 0, trash: 0 },
    formTags: [],
    detailNote: null,
    isSaving: false,
    autosaveTimer: null,
    searchTimer: null,
    sseRefreshTimer: null,
    confirmCallback: null,
    eventSource: null,
  };

  // DOM References
  const el = {
    splashScreen: document.getElementById('splashScreen'),
    sidebar: document.getElementById('sidebar'),
    sidebarBackdrop: document.getElementById('sidebarBackdrop'),
    sidebarCloseBtn: document.getElementById('sidebarCloseBtn'),
    headerBrandMobile: document.querySelector('.header-brand-mobile'),
    workspaceDot: document.querySelector('.workspace-badge-dot'),
    workspaceText: document.querySelector('.workspace-badge-text'),

    navItems: document.querySelectorAll('.nav-item[data-view]'),
    shortcutTiles: document.querySelectorAll('.shortcut-tile[data-view]'),
    categoryNavList: document.getElementById('categoryNavList'),
    horizontalCategoryChips: document.getElementById('horizontalCategoryChips'),
    clearCategoryFilterBtn: document.getElementById('clearCategoryFilterBtn'),

    badgeAllCount: document.getElementById('badgeAllCount'),
    badgePinnedCount: document.getElementById('badgePinnedCount'),
    badgeFavCount: document.getElementById('badgeFavCount'),
    badgeArchiveCount: document.getElementById('badgeArchiveCount'),
    badgeTrashCount: document.getElementById('badgeTrashCount'),
    shortcutPinnedCount: document.getElementById('shortcutPinnedCount'),
    shortcutFavCount: document.getElementById('shortcutFavCount'),
    shortcutArchiveCount: document.getElementById('shortcutArchiveCount'),
    shortcutTrashCount: document.getElementById('shortcutTrashCount'),
    statTotalVal: document.getElementById('statTotalVal'),

    sortSelect: document.getElementById('sortSelect'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    addNoteBtn: document.getElementById('addNoteBtn'),
    fabAddBtn: document.getElementById('fabAddBtn'),

    searchInput: document.getElementById('searchInput'),
    searchKbdHint: document.getElementById('searchKbdHint'),
    searchClearBtn: document.getElementById('searchClearBtn'),

    viewTitle: document.getElementById('viewTitle'),
    viewSubtitle: document.getElementById('viewSubtitle'),
    emptyTrashBtn: document.getElementById('emptyTrashBtn'),
    activeFiltersBar: document.getElementById('activeFiltersBar'),
    filterChipsList: document.getElementById('filterChipsList'),
    clearAllFiltersBtn: document.getElementById('clearAllFiltersBtn'),

    notesGrid: document.getElementById('notesGrid'),
    emptyState: document.getElementById('emptyState'),
    emptyIconWrap: document.getElementById('emptyIconWrap'),
    emptyTitle: document.getElementById('emptyTitle'),
    emptyDescription: document.getElementById('emptyDescription'),
    emptyActionBtn: document.getElementById('emptyActionBtn'),

    // Create/Edit Modal
    noteModalOverlay: document.getElementById('noteModalOverlay'),
    modalTitle: document.getElementById('modalTitle'),
    noteModalCloseBtn: document.getElementById('noteModalCloseBtn'),
    noteForm: document.getElementById('noteForm'),
    editNoteId: document.getElementById('editNoteId'),
    noteTitleInput: document.getElementById('noteTitleInput'),
    titleError: document.getElementById('titleError'),
    noteCategorySelect: document.getElementById('noteCategorySelect'),
    colorPalette: document.getElementById('colorPalette'),
    noteSelectedColor: document.getElementById('noteSelectedColor'),
    tagsContainer: document.getElementById('tagsContainer'),
    tagChipsWrapper: document.getElementById('tagChipsWrapper'),
    tagInputField: document.getElementById('tagInputField'),
    noteContentInput: document.getElementById('noteContentInput'),
    contentError: document.getElementById('contentError'),
    notePinCheckbox: document.getElementById('notePinCheckbox'),
    noteFavoriteCheckbox: document.getElementById('noteFavoriteCheckbox'),
    autosaveStatus: document.getElementById('autosaveStatus'),
    autosaveText: document.getElementById('autosaveText'),
    charCountText: document.getElementById('charCountText'),
    cancelNoteBtn: document.getElementById('cancelNoteBtn'),
    saveNoteBtn: document.getElementById('saveNoteBtn'),
    saveSpinner: document.getElementById('saveSpinner'),
    saveBtnText: document.getElementById('saveBtnText'),

    // Detail Modal
    detailModalOverlay: document.getElementById('detailModalOverlay'),
    detailCategory: document.getElementById('detailCategory'),
    detailTimestamp: document.getElementById('detailTimestamp'),
    detailPinBtn: document.getElementById('detailPinBtn'),
    detailFavBtn: document.getElementById('detailFavBtn'),
    detailEditBtn: document.getElementById('detailEditBtn'),
    detailCloseBtn: document.getElementById('detailCloseBtn'),
    detailTitle: document.getElementById('detailTitle'),
    detailTags: document.getElementById('detailTags'),
    detailContent: document.getElementById('detailContent'),
    detailCreatedAt: document.getElementById('detailCreatedAt'),
    detailArchiveBtn: document.getElementById('detailArchiveBtn'),
    detailArchiveBtnText: document.getElementById('detailArchiveBtnText'),
    detailDeleteBtn: document.getElementById('detailDeleteBtn'),

    // Confirm Modal
    confirmModalOverlay: document.getElementById('confirmModalOverlay'),
    confirmTitle: document.getElementById('confirmTitle'),
    confirmMessage: document.getElementById('confirmMessage'),
    confirmCancelBtn: document.getElementById('confirmCancelBtn'),
    confirmProceedBtn: document.getElementById('confirmProceedBtn'),

    toastContainer: document.getElementById('toastContainer'),
  };

  /* ========================================================================
     Utilities
     ======================================================================== */

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function countWords(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }

  function formatRelativeTime(isoString) {
    if (!isoString) return 'Just now';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'Recently';
    const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
    if (diffSec < 45) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatFullDate(isoString) {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  function getCategoryColor(name) {
    return CATEGORY_COLORS[name] || '#64748b';
  }

  async function apiRequest(url, options = {}) {
    const config = {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    };
    const response = await fetch(url, config);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.success === false) {
      throw new Error(payload.error || `Request failed (${response.status})`);
    }
    return payload;
  }

  /* ========================================================================
     Toast Notifications
     ======================================================================== */

  function showToast(message, type = 'info', action = null) {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    const dot = document.createElement('span');
    dot.className = 'toast-dot';

    const msg = document.createElement('span');
    msg.className = 'toast-message';
    msg.textContent = message;

    toast.appendChild(dot);
    toast.appendChild(msg);

    if (action && action.label && typeof action.onClick === 'function') {
      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = 'toast-action-btn';
      actionBtn.textContent = action.label;
      actionBtn.addEventListener('click', () => {
        action.onClick();
        dismissToast(toast);
      });
      toast.appendChild(actionBtn);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close-btn';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => dismissToast(toast));
    toast.appendChild(closeBtn);

    el.toastContainer.appendChild(toast);

    const duration = action ? 5000 : 3400;
    const timer = setTimeout(() => dismissToast(toast), duration);
    toast.dataset.timerId = String(timer);
  }

  function dismissToast(toast) {
    if (!toast || toast.classList.contains('removing')) return;
    if (toast.dataset.timerId) {
      clearTimeout(Number(toast.dataset.timerId));
    }
    toast.classList.add('removing');
    setTimeout(() => toast.remove(), 220);
  }

  /* ========================================================================
     Theme & Responsive Sidebar
     ======================================================================== */

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch (_) {
      // Ignore storage errors
    }
  }

  function openSidebar() {
    el.sidebar.classList.add('open');
    el.sidebarBackdrop.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeSidebar() {
    el.sidebar.classList.remove('open');
    el.sidebarBackdrop.classList.remove('active');
    if (!isAnyModalOpen()) {
      document.body.style.overflow = '';
    }
  }

  function isAnyModalOpen() {
    return (
      el.noteModalOverlay.classList.contains('open') ||
      el.detailModalOverlay.classList.contains('open') ||
      el.confirmModalOverlay.classList.contains('open')
    );
  }

  /* ========================================================================
     Data Fetching & Real-time SSE
     ======================================================================== */

  async function fetchNotes() {
    const params = new URLSearchParams();
    params.set('view', state.view);
    params.set('sort', state.sort);
    if (state.category) params.set('category', state.category);
    if (state.tag) params.set('tag', state.tag);
    if (state.query) params.set('q', state.query);

    const res = await apiRequest(`/api/notes?${params.toString()}`);
    state.notes = res.data || [];
    renderNotes();
  }

  async function fetchStats() {
    const res = await apiRequest('/api/stats');
    state.stats = res.data || state.stats;
    renderStats();
  }

  async function fetchCategories() {
    const res = await apiRequest('/api/categories');
    state.categories = res.data || [];
    renderCategories();
    syncCategorySelectOptions();
  }

  async function refreshAll() {
    try {
      await Promise.all([fetchNotes(), fetchStats(), fetchCategories()]);
    } catch (err) {
      showToast(err.message || 'Failed to sync notes.', 'error');
    }
  }

  function scheduleSseRefresh() {
    clearTimeout(state.sseRefreshTimer);
    state.sseRefreshTimer = setTimeout(() => {
      refreshAll().then(() => {
        if (state.detailNote && el.detailModalOverlay.classList.contains('open')) {
          const updated = state.notes.find((n) => n.id === state.detailNote.id);
          if (updated) {
            state.detailNote = updated;
            populateDetailModal(updated);
          }
        }
      });
    }, 120);
  }

  function connectSSE() {
    if (state.eventSource) {
      state.eventSource.close();
    }
    try {
      const es = new EventSource('/api/stream');
      state.eventSource = es;

      es.onopen = () => {
        if (el.workspaceDot) el.workspaceDot.classList.remove('offline');
        if (el.workspaceText) el.workspaceText.textContent = 'Personal Workspace · Live';
      };

      es.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed.type && parsed.type !== 'connected') {
            scheduleSseRefresh();
          }
        } catch (_) {
          // Ignore malformed keepalives
        }
      };

      es.onerror = () => {
        if (el.workspaceDot) el.workspaceDot.classList.add('offline');
        if (el.workspaceText) el.workspaceText.textContent = 'Personal Workspace · Reconnecting';
      };
    } catch (_) {
      // EventSource unsupported
    }
  }

  /* ========================================================================
     Rendering Functions
     ======================================================================== */

  function renderStats() {
    const { total, pinned, favorites, archived, trash } = state.stats;
    el.badgeAllCount.textContent = total;
    el.badgePinnedCount.textContent = pinned;
    el.badgeFavCount.textContent = favorites;
    el.badgeArchiveCount.textContent = archived;
    el.badgeTrashCount.textContent = trash;

    el.shortcutPinnedCount.textContent = `${pinned} ${pinned === 1 ? 'note' : 'notes'}`;
    el.shortcutFavCount.textContent = `${favorites} ${favorites === 1 ? 'note' : 'notes'}`;
    el.shortcutArchiveCount.textContent = `${archived} ${archived === 1 ? 'note' : 'notes'}`;
    el.shortcutTrashCount.textContent = `${trash} ${trash === 1 ? 'note' : 'notes'}`;

    if (el.statTotalVal) el.statTotalVal.textContent = total;

    el.emptyTrashBtn.style.display = state.view === 'trash' && trash > 0 ? 'inline-flex' : 'none';
  }

  function renderViewHeader() {
    const meta = VIEW_META[state.view] || VIEW_META.all;
    el.viewTitle.textContent = state.category ? `${meta.title} · ${state.category}` : meta.title;
    el.viewSubtitle.textContent = meta.subtitle;

    el.navItems.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === state.view && !state.category);
    });

    el.shortcutTiles.forEach((tile) => {
      tile.classList.toggle('active', tile.dataset.view === state.view);
    });

    renderActiveFilters();
  }

  function renderActiveFilters() {
    const chips = [];
    if (state.category) {
      chips.push({
        label: `Category: ${state.category}`,
        onRemove: () => {
          state.category = '';
          refreshViewAndNotes();
        },
      });
    }
    if (state.tag) {
      chips.push({
        label: `Tag: #${state.tag}`,
        onRemove: () => {
          state.tag = '';
          refreshViewAndNotes();
        },
      });
    }
    if (state.query) {
      chips.push({
        label: `Search: "${state.query}"`,
        onRemove: () => {
          state.query = '';
          el.searchInput.value = '';
          updateSearchClearVisibility();
          refreshViewAndNotes();
        },
      });
    }

    el.filterChipsList.innerHTML = '';
    if (chips.length === 0) {
      el.activeFiltersBar.style.display = 'none';
      return;
    }

    el.activeFiltersBar.style.display = 'flex';
    chips.forEach((chip) => {
      const chipEl = document.createElement('span');
      chipEl.className = 'active-filter-chip';
      const labelSpan = document.createElement('span');
      labelSpan.textContent = chip.label;
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.setAttribute('aria-label', `Remove ${chip.label}`);
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', chip.onRemove);
      chipEl.appendChild(labelSpan);
      chipEl.appendChild(removeBtn);
      el.filterChipsList.appendChild(chipEl);
    });
  }

  function renderCategories() {
    el.clearCategoryFilterBtn.style.display = state.category ? 'inline-block' : 'none';

    // Sidebar list
    el.categoryNavList.innerHTML = '';
    state.categories.forEach((cat) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `nav-item${state.category.toLowerCase() === cat.name.toLowerCase() ? ' active' : ''}`;

      const dot = document.createElement('span');
      dot.className = 'category-dot';
      dot.style.backgroundColor = getCategoryColor(cat.name);

      const label = document.createElement('span');
      label.textContent = cat.name;

      const badge = document.createElement('span');
      badge.className = 'nav-badge';
      badge.textContent = cat.count;

      btn.appendChild(dot);
      btn.appendChild(label);
      btn.appendChild(badge);
      btn.addEventListener('click', () => {
        if (state.view === 'archived' || state.view === 'trash') {
          state.view = 'all';
        }
        state.category = state.category.toLowerCase() === cat.name.toLowerCase() ? '' : cat.name;
        closeSidebar();
        refreshViewAndNotes();
      });

      li.appendChild(btn);
      el.categoryNavList.appendChild(li);
    });

    // Horizontal chips
    el.horizontalCategoryChips.innerHTML = '';
    const totalActive = state.stats.total || 0;
    const allChip = createCategoryChip('All', totalActive, !state.category);
    allChip.addEventListener('click', () => {
      state.category = '';
      refreshViewAndNotes();
    });
    el.horizontalCategoryChips.appendChild(allChip);

    state.categories.forEach((cat) => {
      const isActive = state.category.toLowerCase() === cat.name.toLowerCase();
      const chip = createCategoryChip(cat.name, cat.count, isActive);
      chip.addEventListener('click', () => {
        if (state.view === 'archived' || state.view === 'trash') {
          state.view = 'all';
        }
        state.category = isActive ? '' : cat.name;
        refreshViewAndNotes();
      });
      el.horizontalCategoryChips.appendChild(chip);
    });
  }

  function createCategoryChip(name, count, isActive) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `category-chip${isActive ? ' active' : ''}`;

    if (name !== 'All') {
      const dot = document.createElement('span');
      dot.className = 'category-dot';
      dot.style.backgroundColor = isActive ? '#ffffff' : getCategoryColor(name);
      btn.appendChild(dot);
    }

    const label = document.createElement('span');
    label.textContent = name;
    btn.appendChild(label);

    const countSpan = document.createElement('span');
    countSpan.className = 'category-chip-count';
    countSpan.textContent = count;
    btn.appendChild(countSpan);

    return btn;
  }

  function syncCategorySelectOptions() {
    const existingValues = new Set(Array.from(el.noteCategorySelect.options).map((o) => o.value));
    state.categories.forEach((cat) => {
      if (!existingValues.has(cat.name)) {
        const opt = document.createElement('option');
        opt.value = cat.name;
        opt.textContent = cat.name;
        el.noteCategorySelect.appendChild(opt);
      }
    });
  }

  function renderNotes() {
    el.notesGrid.innerHTML = '';

    if (state.notes.length === 0) {
      el.notesGrid.style.display = 'none';
      renderEmptyState();
      el.emptyState.style.display = 'flex';
      return;
    }

    el.emptyState.style.display = 'none';
    el.notesGrid.style.display = 'grid';

    const fragment = document.createDocumentFragment();
    state.notes.forEach((note, index) => {
      const card = buildNoteCard(note, index);
      fragment.appendChild(card);
    });
    el.notesGrid.appendChild(fragment);
  }

  function buildNoteCard(note, index) {
    const card = document.createElement('article');
    card.className = `note-card${note.is_pinned ? ' is-pinned' : ''}`;
    card.style.animationDelay = `${Math.min(index * 28, 220)}ms`;
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', `Open note ${note.title}`);

    if (note.color) {
      card.dataset.hasColor = 'true';
      card.style.setProperty('--note-accent', note.color);
    }

    const isTrash = state.view === 'trash' || note.is_deleted;
    const words = countWords(note.content);

    const pinSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="${note.is_pinned ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/></svg>`;
    const favSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="${note.is_favorite ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
    const editSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>`;
    const archiveSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>`;
    const trashSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`;
    const restoreSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>`;

    const actionsHtml = isTrash
      ? `
        <button type="button" class="card-action-btn restore" data-action="restore" title="Restore note" aria-label="Restore note">${restoreSvg}</button>
        <button type="button" class="card-action-btn danger" data-action="permanent" title="Delete permanently" aria-label="Delete permanently">${trashSvg}</button>
      `
      : `
        <button type="button" class="card-action-btn${note.is_pinned ? ' active-pin' : ''}" data-action="pin" title="${note.is_pinned ? 'Unpin' : 'Pin'}" aria-label="Toggle pin">${pinSvg}</button>
        <button type="button" class="card-action-btn${note.is_favorite ? ' active-fav' : ''}" data-action="favorite" title="${note.is_favorite ? 'Remove favorite' : 'Favorite'}" aria-label="Toggle favorite">${favSvg}</button>
        <button type="button" class="card-action-btn" data-action="edit" title="Edit note" aria-label="Edit note">${editSvg}</button>
        <button type="button" class="card-action-btn" data-action="archive" title="${note.is_archived ? 'Unarchive' : 'Archive'}" aria-label="Toggle archive">${archiveSvg}</button>
        <button type="button" class="card-action-btn danger" data-action="delete" title="Move to trash" aria-label="Move to trash">${trashSvg}</button>
      `;

    const tagsHtml = (note.tags || []).length
      ? `<div class="note-card-tags">${note.tags
          .slice(0, 5)
          .map((t) => `<button type="button" class="note-tag" data-tag="${escapeHtml(t)}">#${escapeHtml(t)}</button>`)
          .join('')}${note.tags.length > 5 ? `<span class="note-tag">+${note.tags.length - 5}</span>` : ''}</div>`
      : '';

    card.innerHTML = `
      <div class="note-card-header">
        <div class="note-card-badges">
          <span class="category-badge">${escapeHtml(note.category || 'Other')}</span>
        </div>
        <div class="note-card-actions">${actionsHtml}</div>
      </div>
      <h3 class="note-card-title">${escapeHtml(note.title)}</h3>
      <p class="note-card-content">${escapeHtml(note.content)}</p>
      ${tagsHtml}
      <div class="note-card-footer">
        <span class="note-card-time" title="${escapeHtml(formatFullDate(note.updated_at))}">${escapeHtml(formatRelativeTime(note.updated_at))}</span>
        <span class="note-card-words">${words} ${words === 1 ? 'word' : 'words'}</span>
      </div>
    `;

    card.addEventListener('click', (e) => {
      const actionBtn = e.target.closest('[data-action]');
      if (actionBtn) {
        e.stopPropagation();
        handleCardAction(actionBtn.dataset.action, note);
        return;
      }
      const tagBtn = e.target.closest('.note-tag[data-tag]');
      if (tagBtn) {
        e.stopPropagation();
        state.tag = tagBtn.dataset.tag;
        refreshViewAndNotes();
        return;
      }
      openDetailModal(note);
    });

    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        if (e.target === card) {
          e.preventDefault();
          openDetailModal(note);
        }
      }
    });

    return card;
  }

  function renderEmptyState() {
    const hasFilters = Boolean(state.query || state.category || state.tag);

    el.emptyIconWrap.innerHTML = `
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
        <polyline points="14 2 14 8 20 8"/>
        <line x1="16" y1="13" x2="8" y2="13"/>
        <line x1="16" y1="17" x2="8" y2="17"/>
      </svg>
    `;

    if (hasFilters) {
      el.emptyTitle.textContent = 'No matching notes found';
      el.emptyDescription.textContent = 'Try adjusting your search keywords, category, or tag filters.';
      el.emptyActionBtn.style.display = 'inline-flex';
      el.emptyActionBtn.querySelector('span:last-child').textContent = 'Clear All Filters';
      el.emptyActionBtn.onclick = clearAllFilters;
      return;
    }

    if (state.view === 'trash') {
      el.emptyTitle.textContent = 'Trash is empty';
      el.emptyDescription.textContent = 'Notes you move to Trash will appear here until you restore or permanently delete them.';
      el.emptyActionBtn.style.display = 'none';
      return;
    }

    if (state.view === 'archived') {
      el.emptyTitle.textContent = 'No archived notes';
      el.emptyDescription.textContent = 'Archive notes you want to keep for reference without cluttering your main workspace.';
      el.emptyActionBtn.style.display = 'none';
      return;
    }

    if (state.view === 'pinned') {
      el.emptyTitle.textContent = 'No pinned notes yet';
      el.emptyDescription.textContent = 'Pin important notes to keep them quickly accessible at the top.';
      el.emptyActionBtn.style.display = 'none';
      return;
    }

    if (state.view === 'favorites') {
      el.emptyTitle.textContent = 'No favorite notes yet';
      el.emptyDescription.textContent = 'Star your go-to notes to collect them here.';
      el.emptyActionBtn.style.display = 'none';
      return;
    }

    el.emptyTitle.textContent = 'Your notes will appear here.';
    el.emptyDescription.textContent = 'Start capturing ideas, tasks, and meeting notes effortlessly.';
    el.emptyActionBtn.style.display = 'inline-flex';
    el.emptyActionBtn.querySelector('span:last-child').textContent = 'Create Your First Note';
    el.emptyActionBtn.onclick = () => openNoteModal();
  }

  /* ========================================================================
     Note Actions
     ======================================================================== */

  async function handleCardAction(action, note) {
    try {
      if (action === 'edit') {
        openNoteModal(note);
        return;
      }
      if (action === 'pin') {
        const res = await apiRequest(`/api/notes/${note.id}/pin`, { method: 'POST' });
        showToast(res.message || 'Pin updated.', 'success');
      } else if (action === 'favorite') {
        const res = await apiRequest(`/api/notes/${note.id}/favorite`, { method: 'POST' });
        showToast(res.message || 'Favorite updated.', 'success');
      } else if (action === 'archive') {
        const res = await apiRequest(`/api/notes/${note.id}/archive`, { method: 'POST' });
        showToast(res.message || 'Archive updated.', 'info');
      } else if (action === 'delete') {
        await softDeleteNote(note.id);
        return;
      } else if (action === 'restore') {
        const res = await apiRequest(`/api/notes/${note.id}/restore`, { method: 'POST' });
        showToast(res.message || 'Note restored.', 'success');
      } else if (action === 'permanent') {
        confirmPermanentDelete(note.id);
        return;
      }
      await refreshAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function softDeleteNote(noteId) {
    const res = await apiRequest(`/api/notes/${noteId}`, { method: 'DELETE' });
    await refreshAll();
    showToast(res.message || 'Note moved to trash.', 'info', {
      label: 'Undo',
      onClick: async () => {
        try {
          await apiRequest(`/api/notes/${noteId}/restore`, { method: 'POST' });
          await refreshAll();
          showToast('Note restored.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      },
    });
  }

  function confirmPermanentDelete(noteId) {
    openConfirmModal({
      title: 'Delete permanently?',
      message: 'This note will be permanently removed and cannot be recovered.',
      confirmLabel: 'Delete Forever',
      onConfirm: async () => {
        try {
          await apiRequest(`/api/notes/${noteId}/permanent`, { method: 'DELETE' });
          closeDetailModal();
          await refreshAll();
          showToast('Note permanently deleted.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      },
    });
  }

  function confirmEmptyTrash() {
    openConfirmModal({
      title: 'Empty Trash?',
      message: `Permanently delete all ${state.stats.trash} note(s) in Trash? This cannot be undone.`,
      confirmLabel: 'Empty Trash',
      onConfirm: async () => {
        try {
          const res = await apiRequest('/api/trash/empty', { method: 'DELETE' });
          await refreshAll();
          showToast(res.message || 'Trash emptied.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      },
    });
  }

  /* ========================================================================
     Create / Edit Note Modal & Auto-Save
     ======================================================================== */

  function openNoteModal(note = null) {
    clearFormErrors();
    clearTimeout(state.autosaveTimer);

    if (note) {
      el.modalTitle.textContent = 'Edit Note';
      el.saveBtnText.textContent = 'Save Changes';
      el.editNoteId.value = String(note.id);
      el.noteTitleInput.value = note.title || '';
      el.noteContentInput.value = note.content || '';
      el.noteCategorySelect.value = note.category || 'Personal';
      setSelectedColor(note.color || '');
      state.formTags = [...(note.tags || [])];
      el.notePinCheckbox.checked = Boolean(note.is_pinned);
      el.noteFavoriteCheckbox.checked = Boolean(note.is_favorite);
      setAutosaveState('saved', 'Synced');
    } else {
      el.modalTitle.textContent = 'Create New Note';
      el.saveBtnText.textContent = 'Save Note';
      el.editNoteId.value = '';
      const draft = loadDraft();
      el.noteTitleInput.value = draft.title || '';
      el.noteContentInput.value = draft.content || '';
      el.noteCategorySelect.value = draft.category || state.category || 'Personal';
      setSelectedColor(draft.color || '');
      state.formTags = Array.isArray(draft.tags) ? [...draft.tags] : [];
      el.notePinCheckbox.checked = Boolean(draft.is_pinned);
      el.noteFavoriteCheckbox.checked = Boolean(draft.is_favorite);
      setAutosaveState('', draft.title || draft.content ? 'Draft restored' : 'Draft');
    }

    el.tagInputField.value = '';
    renderFormTags();
    updateWordCount();

    el.noteModalOverlay.classList.add('open');
    el.noteModalOverlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    setTimeout(() => el.noteTitleInput.focus(), 60);
  }

  function closeNoteModal(discardNewDraft = false) {
    clearTimeout(state.autosaveTimer);
    if (discardNewDraft && !el.editNoteId.value) {
      clearDraft();
    }
    el.noteModalOverlay.classList.remove('open');
    el.noteModalOverlay.setAttribute('aria-hidden', 'true');
    if (!isAnyModalOpen()) {
      document.body.style.overflow = '';
    }
  }

  function setSelectedColor(color) {
    el.noteSelectedColor.value = color || '';
    el.colorPalette.querySelectorAll('.color-swatch').forEach((swatch) => {
      swatch.classList.toggle('active', (swatch.dataset.color || '') === (color || ''));
    });
  }

  function renderFormTags() {
    el.tagChipsWrapper.innerHTML = '';
    state.formTags.forEach((tag, idx) => {
      const chip = document.createElement('span');
      chip.className = 'tag-chip-edit';

      const text = document.createElement('span');
      text.textContent = `#${tag}`;

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'tag-chip-remove';
      removeBtn.setAttribute('aria-label', `Remove tag ${tag}`);
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', () => {
        state.formTags.splice(idx, 1);
        renderFormTags();
        handleFormInputChange();
      });

      chip.appendChild(text);
      chip.appendChild(removeBtn);
      el.tagChipsWrapper.appendChild(chip);
    });
  }

  function addTagFromInput() {
    const raw = el.tagInputField.value.replace(/,/g, '').trim();
    el.tagInputField.value = '';
    if (!raw) return;
    const clean = raw.replace(/^#/, '').slice(0, 32);
    if (clean && !state.formTags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      state.formTags.push(clean);
      renderFormTags();
      handleFormInputChange();
    }
  }

  function updateWordCount() {
    const words = countWords(el.noteContentInput.value);
    el.charCountText.textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
  }

  function setAutosaveState(statusClass, text) {
    el.autosaveStatus.className = `autosave-status${statusClass ? ` ${statusClass}` : ''}`;
    el.autosaveText.textContent = text;
  }

  function clearFormErrors() {
    el.titleError.textContent = '';
    el.contentError.textContent = '';
    el.noteTitleInput.classList.remove('is-invalid');
    el.noteContentInput.classList.remove('is-invalid');
  }

  function collectFormData() {
    return {
      title: el.noteTitleInput.value.trim(),
      content: el.noteContentInput.value.trim(),
      category: el.noteCategorySelect.value || 'Personal',
      tags: [...state.formTags],
      color: el.noteSelectedColor.value || null,
      is_pinned: el.notePinCheckbox.checked,
      is_favorite: el.noteFavoriteCheckbox.checked,
    };
  }

  function saveDraft() {
    try {
      const payload = collectFormData();
      if (!payload.title && !payload.content && payload.tags.length === 0) {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
        return;
      }
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
      setAutosaveState('saved', 'Draft saved');
    } catch (_) {
      // Ignore storage errors
    }
  }

  function loadDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function clearDraft() {
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch (_) {
      // Ignore storage errors
    }
  }

  function handleFormInputChange() {
    updateWordCount();
    clearFormErrors();
    clearTimeout(state.autosaveTimer);

    const noteId = el.editNoteId.value;
    if (!noteId) {
      setAutosaveState('saving', 'Saving draft...');
      state.autosaveTimer = setTimeout(saveDraft, 450);
      return;
    }

    const payload = collectFormData();
    if (!payload.title || !payload.content) {
      setAutosaveState('', 'Waiting for required fields');
      return;
    }

    setAutosaveState('saving', 'Auto-saving...');
    state.autosaveTimer = setTimeout(async () => {
      try {
        await apiRequest(`/api/notes/${noteId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setAutosaveState('saved', 'Auto-saved');
        await refreshAll();
      } catch (_) {
        setAutosaveState('error', 'Auto-save failed');
      }
    }, 900);
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    if (state.isSaving) return;

    addTagFromInput();
    clearFormErrors();

    const payload = collectFormData();
    let valid = true;

    if (!payload.title) {
      el.titleError.textContent = 'Please enter a note title.';
      el.noteTitleInput.classList.add('is-invalid');
      valid = false;
    }
    if (!payload.content) {
      el.contentError.textContent = 'Please enter note content.';
      el.noteContentInput.classList.add('is-invalid');
      valid = false;
    }
    if (!valid) return;

    state.isSaving = true;
    el.saveSpinner.style.display = 'inline-block';
    el.saveNoteBtn.disabled = true;

    try {
      const noteId = el.editNoteId.value;
      if (noteId) {
        await apiRequest(`/api/notes/${noteId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('Note updated.', 'success');
      } else {
        await apiRequest('/api/notes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        clearDraft();
        showToast('Note created.', 'success');
      }

      closeNoteModal(false);
      await refreshAll();
    } catch (err) {
      showToast(err.message || 'Could not save note.', 'error');
    } finally {
      state.isSaving = false;
      el.saveSpinner.style.display = 'none';
      el.saveNoteBtn.disabled = false;
    }
  }

  /* ========================================================================
     Detail Modal
     ======================================================================== */

  function openDetailModal(note) {
    state.detailNote = note;
    populateDetailModal(note);
    el.detailModalOverlay.classList.add('open');
    el.detailModalOverlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function populateDetailModal(note) {
    el.detailCategory.textContent = note.category || 'Other';
    el.detailTimestamp.textContent = `Updated ${formatRelativeTime(note.updated_at)}`;
    el.detailTitle.textContent = note.title;
    el.detailContent.textContent = note.content;
    el.detailCreatedAt.textContent = formatFullDate(note.created_at);

    el.detailTags.innerHTML = '';
    if (note.tags && note.tags.length) {
      el.detailTags.style.display = 'flex';
      note.tags.forEach((tag) => {
        const span = document.createElement('button');
        span.type = 'button';
        span.className = 'note-tag';
        span.textContent = `#${tag}`;
        span.addEventListener('click', () => {
          state.tag = tag;
          closeDetailModal();
          refreshViewAndNotes();
        });
        el.detailTags.appendChild(span);
      });
    } else {
      el.detailTags.style.display = 'none';
    }

    const isTrash = Boolean(note.is_deleted) || state.view === 'trash';
    el.detailPinBtn.style.display = isTrash ? 'none' : 'inline-flex';
    el.detailFavBtn.style.display = isTrash ? 'none' : 'inline-flex';
    el.detailEditBtn.style.display = isTrash ? 'none' : 'inline-flex';

    el.detailPinBtn.classList.toggle('active', Boolean(note.is_pinned));
    el.detailFavBtn.classList.toggle('active', Boolean(note.is_favorite));

    if (isTrash) {
      el.detailArchiveBtnText.textContent = 'Restore';
      el.detailDeleteBtn.querySelector('span').textContent = 'Delete Permanently';
    } else {
      el.detailArchiveBtnText.textContent = note.is_archived ? 'Unarchive' : 'Archive';
      el.detailDeleteBtn.querySelector('span').textContent = 'Move to Trash';
    }
  }

  function closeDetailModal() {
    state.detailNote = null;
    el.detailModalOverlay.classList.remove('open');
    el.detailModalOverlay.setAttribute('aria-hidden', 'true');
    if (!isAnyModalOpen()) {
      document.body.style.overflow = '';
    }
  }

  /* ========================================================================
     Confirm Modal
     ======================================================================== */

  function openConfirmModal({ title, message, confirmLabel = 'Confirm', onConfirm }) {
    el.confirmTitle.textContent = title;
    el.confirmMessage.textContent = message;
    el.confirmProceedBtn.textContent = confirmLabel;
    state.confirmCallback = onConfirm;

    el.confirmModalOverlay.classList.add('open');
    el.confirmModalOverlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeConfirmModal() {
    state.confirmCallback = null;
    el.confirmModalOverlay.classList.remove('open');
    el.confirmModalOverlay.setAttribute('aria-hidden', 'true');
    if (!isAnyModalOpen()) {
      document.body.style.overflow = '';
    }
  }

  /* ========================================================================
     View & Filter Transitions
     ======================================================================== */

  async function refreshViewAndNotes() {
    renderViewHeader();
    renderCategories();
    renderStats();
    try {
      await fetchNotes();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function clearAllFilters() {
    state.category = '';
    state.tag = '';
    state.query = '';
    el.searchInput.value = '';
    updateSearchClearVisibility();
    refreshViewAndNotes();
  }

  function updateSearchClearVisibility() {
    const hasQuery = el.searchInput.value.length > 0;
    el.searchClearBtn.style.display = hasQuery ? 'inline-flex' : 'none';
    if (el.searchKbdHint) {
      el.searchKbdHint.style.display = hasQuery ? 'none' : '';
    }
  }

  /* ========================================================================
     Event Binding & Initialization
     ======================================================================== */

  function bindEvents() {
    el.themeToggleBtn.addEventListener('click', toggleTheme);
    el.addNoteBtn.addEventListener('click', () => openNoteModal());
    el.fabAddBtn.addEventListener('click', () => openNoteModal());

    if (el.headerBrandMobile) {
      el.headerBrandMobile.addEventListener('click', openSidebar);
    }
    el.sidebarCloseBtn.addEventListener('click', closeSidebar);
    el.sidebarBackdrop.addEventListener('click', closeSidebar);

    el.navItems.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.view = btn.dataset.view;
        state.category = '';
        closeSidebar();
        refreshViewAndNotes();
      });
    });

    el.shortcutTiles.forEach((tile) => {
      tile.addEventListener('click', () => {
        const targetView = tile.dataset.view;
        state.view = state.view === targetView ? 'all' : targetView;
        state.category = '';
        refreshViewAndNotes();
      });
    });

    el.clearCategoryFilterBtn.addEventListener('click', () => {
      state.category = '';
      refreshViewAndNotes();
    });

    el.clearAllFiltersBtn.addEventListener('click', clearAllFilters);
    el.emptyTrashBtn.addEventListener('click', confirmEmptyTrash);

    el.sortSelect.addEventListener('change', () => {
      state.sort = el.sortSelect.value;
      fetchNotes().catch((err) => showToast(err.message, 'error'));
    });

    el.searchInput.addEventListener('input', () => {
      updateSearchClearVisibility();
      clearTimeout(state.searchTimer);
      state.searchTimer = setTimeout(() => {
        state.query = el.searchInput.value.trim();
        refreshViewAndNotes();
      }, 200);
    });

    el.searchClearBtn.addEventListener('click', () => {
      el.searchInput.value = '';
      state.query = '';
      updateSearchClearVisibility();
      refreshViewAndNotes();
      el.searchInput.focus();
    });

    // Note Modal
    el.noteModalCloseBtn.addEventListener('click', () => closeNoteModal(false));
    el.cancelNoteBtn.addEventListener('click', () => closeNoteModal(true));
    el.noteModalOverlay.addEventListener('click', (e) => {
      if (e.target === el.noteModalOverlay) closeNoteModal(false);
    });

    el.colorPalette.addEventListener('click', (e) => {
      const swatch = e.target.closest('.color-swatch');
      if (!swatch) return;
      setSelectedColor(swatch.dataset.color || '');
      handleFormInputChange();
    });

    el.tagsContainer.addEventListener('click', () => el.tagInputField.focus());
    el.tagInputField.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        addTagFromInput();
      } else if (e.key === 'Backspace' && !el.tagInputField.value && state.formTags.length > 0) {
        state.formTags.pop();
        renderFormTags();
        handleFormInputChange();
      }
    });
    el.tagInputField.addEventListener('blur', addTagFromInput);

    [el.noteTitleInput, el.noteContentInput].forEach((input) => {
      input.addEventListener('input', handleFormInputChange);
    });
    [el.noteCategorySelect, el.notePinCheckbox, el.noteFavoriteCheckbox].forEach((input) => {
      input.addEventListener('change', handleFormInputChange);
    });

    el.noteForm.addEventListener('submit', handleFormSubmit);
    el.noteForm.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        el.noteForm.requestSubmit();
      }
    });

    // Detail Modal
    el.detailCloseBtn.addEventListener('click', closeDetailModal);
    el.detailModalOverlay.addEventListener('click', (e) => {
      if (e.target === el.detailModalOverlay) closeDetailModal();
    });

    el.detailPinBtn.addEventListener('click', async () => {
      if (!state.detailNote) return;
      try {
        const res = await apiRequest(`/api/notes/${state.detailNote.id}/pin`, { method: 'POST' });
        state.detailNote = res.data;
        populateDetailModal(res.data);
        await refreshAll();
        showToast(res.message || 'Pin updated.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    el.detailFavBtn.addEventListener('click', async () => {
      if (!state.detailNote) return;
      try {
        const res = await apiRequest(`/api/notes/${state.detailNote.id}/favorite`, { method: 'POST' });
        state.detailNote = res.data;
        populateDetailModal(res.data);
        await refreshAll();
        showToast(res.message || 'Favorite updated.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    el.detailEditBtn.addEventListener('click', () => {
      if (!state.detailNote) return;
      const note = state.detailNote;
      closeDetailModal();
      openNoteModal(note);
    });

    el.detailArchiveBtn.addEventListener('click', async () => {
      if (!state.detailNote) return;
      const note = state.detailNote;
      const isTrash = Boolean(note.is_deleted) || state.view === 'trash';
      try {
        if (isTrash) {
          const res = await apiRequest(`/api/notes/${note.id}/restore`, { method: 'POST' });
          closeDetailModal();
          await refreshAll();
          showToast(res.message || 'Note restored.', 'success');
        } else {
          const res = await apiRequest(`/api/notes/${note.id}/archive`, { method: 'POST' });
          closeDetailModal();
          await refreshAll();
          showToast(res.message || 'Archive updated.', 'info');
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    el.detailDeleteBtn.addEventListener('click', async () => {
      if (!state.detailNote) return;
      const note = state.detailNote;
      const isTrash = Boolean(note.is_deleted) || state.view === 'trash';
      if (isTrash) {
        confirmPermanentDelete(note.id);
      } else {
        closeDetailModal();
        try {
          await softDeleteNote(note.id);
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });

    // Confirm Modal
    el.confirmCancelBtn.addEventListener('click', closeConfirmModal);
    el.confirmModalOverlay.addEventListener('click', (e) => {
      if (e.target === el.confirmModalOverlay) closeConfirmModal();
    });
    el.confirmProceedBtn.addEventListener('click', async () => {
      const cb = state.confirmCallback;
      closeConfirmModal();
      if (typeof cb === 'function') {
        await cb();
      }
    });

    // Global Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (el.confirmModalOverlay.classList.contains('open')) {
          closeConfirmModal();
        } else if (el.noteModalOverlay.classList.contains('open')) {
          closeNoteModal(false);
        } else if (el.detailModalOverlay.classList.contains('open')) {
          closeDetailModal();
        } else if (el.sidebar.classList.contains('open')) {
          closeSidebar();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        if (!isAnyModalOpen()) {
          openNoteModal();
        }
        return;
      }

      const tag = document.activeElement?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (e.key === '/' && !isTyping && !isAnyModalOpen()) {
        e.preventDefault();
        el.searchInput.focus();
      }
    });
  }

  function hideSplashScreen() {
    if (!el.splashScreen) return;
    el.splashScreen.classList.add('is-hidden');
    el.splashScreen.setAttribute('aria-hidden', 'true');
  }

  async function init() {
    bindEvents();
    renderViewHeader();
    await refreshAll();
    connectSSE();
    setTimeout(hideSplashScreen, 260);
  }

  document.addEventListener('DOMContentLoaded', init);
})();

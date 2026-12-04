(function () {
  "use strict";

  // Application state and DOM references.
  const state = {
    view: "all",
    category: "",
    tag: "",
    search: "",
    sort: "newest",
    notes: [],
    stats: { total: 0, pinned: 0, favorites: 0, archived: 0, trash: 0 },
    categories: [],
    activeNote: null,
    isSubmitting: false,
    isAutoSaving: false,
    tempTags: [],
  };
  let eventSource = null;
  let realtimeChannel = null;
  const elements = {
    html: document.documentElement,
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    mobileMenuBtn: document.getElementById("mobileMenuBtn"),
    sidebar: document.getElementById("sidebar"),
    sidebarBackdrop: document.getElementById("sidebarBackdrop"),
    sidebarCloseBtn: document.getElementById("sidebarCloseBtn"),
    splashScreen: document.getElementById("splashScreen"),
    liveSyncIndicator: document.getElementById("liveSyncIndicator"),
    liveSyncText: document.getElementById("liveSyncText"),
    navAllNotes: document.getElementById("navAllNotes"),
    navPinned: document.getElementById("navPinned"),
    navFavorites: document.getElementById("navFavorites"),
    navArchived: document.getElementById("navArchived"),
    navTrash: document.getElementById("navTrash"),
    categoryNavList: document.getElementById("categoryNavList"),
    clearCategoryFilterBtn: document.getElementById("clearCategoryFilterBtn"),
    badgeAllCount: document.getElementById("badgeAllCount"),
    badgePinnedCount: document.getElementById("badgePinnedCount"),
    badgeFavCount: document.getElementById("badgeFavCount"),
    badgeArchiveCount: document.getElementById("badgeArchiveCount"),
    badgeTrashCount: document.getElementById("badgeTrashCount"),
    searchInput: document.getElementById("searchInput"),
    searchClearBtn: document.getElementById("searchClearBtn"),
    horizontalCategoryChips: document.getElementById("horizontalCategoryChips"),
    quickShortcutsGrid: document.getElementById("quickShortcutsGrid"),
    shortcutPinned: document.getElementById("shortcutPinned"),
    shortcutFavorites: document.getElementById("shortcutFavorites"),
    shortcutArchived: document.getElementById("shortcutArchived"),
    shortcutTrash: document.getElementById("shortcutTrash"),
    shortcutPinnedCount: document.getElementById("shortcutPinnedCount"),
    shortcutFavCount: document.getElementById("shortcutFavCount"),
    shortcutArchiveCount: document.getElementById("shortcutArchiveCount"),
    shortcutTrashCount: document.getElementById("shortcutTrashCount"),
    fabAddBtn: document.getElementById("fabAddBtn"),
    sortSelect: document.getElementById("sortSelect"),
    addNoteBtn: document.getElementById("addNoteBtn"),
    viewTitle: document.getElementById("viewTitle"),
    viewSubtitle: document.getElementById("viewSubtitle"),
    emptyTrashBtn: document.getElementById("emptyTrashBtn"),
    activeFiltersBar: document.getElementById("activeFiltersBar"),
    filterChipsList: document.getElementById("filterChipsList"),
    clearAllFiltersBtn: document.getElementById("clearAllFiltersBtn"),
    statsRow: document.getElementById("statsRow"),
    statTotalVal: document.getElementById("statTotalVal"),
    statPinnedVal: document.getElementById("statPinnedVal"),
    statFavoritesVal: document.getElementById("statFavoritesVal"),
    statArchivedVal: document.getElementById("statArchivedVal"),
    notesGrid: document.getElementById("notesGrid"),
    emptyState: document.getElementById("emptyState"),
    emptyIconWrap: document.getElementById("emptyIconWrap"),
    emptyTitle: document.getElementById("emptyTitle"),
    emptyDescription: document.getElementById("emptyDescription"),
    emptyActionBtn: document.getElementById("emptyActionBtn"),
    noteModalOverlay: document.getElementById("noteModalOverlay"),
    noteModalCloseBtn: document.getElementById("noteModalCloseBtn"),
    cancelNoteBtn: document.getElementById("cancelNoteBtn"),
    modalTitle: document.getElementById("modalTitle"),
    noteForm: document.getElementById("noteForm"),
    editNoteId: document.getElementById("editNoteId"),
    noteTitleInput: document.getElementById("noteTitleInput"),
    noteCategorySelect: document.getElementById("noteCategorySelect"),
    noteContentInput: document.getElementById("noteContentInput"),
    notePinCheckbox: document.getElementById("notePinCheckbox"),
    noteFavoriteCheckbox: document.getElementById("noteFavoriteCheckbox"),
    colorPalette: document.getElementById("colorPalette"),
    noteSelectedColor: document.getElementById("noteSelectedColor"),
    tagChipsWrapper: document.getElementById("tagChipsWrapper"),
    tagInputField: document.getElementById("tagInputField"),
    titleError: document.getElementById("titleError"),
    contentError: document.getElementById("contentError"),
    saveNoteBtn: document.getElementById("saveNoteBtn"),
    saveSpinner: document.getElementById("saveSpinner"),
    saveBtnText: document.getElementById("saveBtnText"),
    autosaveStatus: document.getElementById("autosaveStatus"),
    autosaveText: document.getElementById("autosaveText"),
    charCountText: document.getElementById("charCountText"),
    detailModalOverlay: document.getElementById("detailModalOverlay"),
    detailCloseBtn: document.getElementById("detailCloseBtn"),
    detailTitle: document.getElementById("detailTitle"),
    detailCategory: document.getElementById("detailCategory"),
    detailTimestamp: document.getElementById("detailTimestamp"),
    detailTags: document.getElementById("detailTags"),
    detailContent: document.getElementById("detailContent"),
    detailCreatedAt: document.getElementById("detailCreatedAt"),
    detailPinBtn: document.getElementById("detailPinBtn"),
    detailFavBtn: document.getElementById("detailFavBtn"),
    detailEditBtn: document.getElementById("detailEditBtn"),
    detailArchiveBtn: document.getElementById("detailArchiveBtn"),
    detailArchiveBtnText: document.getElementById("detailArchiveBtnText"),
    detailDeleteBtn: document.getElementById("detailDeleteBtn"),
    confirmModalOverlay: document.getElementById("confirmModalOverlay"),
    confirmTitle: document.getElementById("confirmTitle"),
    confirmMessage: document.getElementById("confirmMessage"),
    confirmCancelBtn: document.getElementById("confirmCancelBtn"),
    confirmProceedBtn: document.getElementById("confirmProceedBtn"),
    confirmIconBox: document.getElementById("confirmIconBox"),
    toastContainer: document.getElementById("toastContainer"),
  };
  const API = {
    async request(endpoint, options = {}) {
      const defaultHeaders = { "Content-Type": "application/json" };
      const config = {
        ...options,
        headers: { ...defaultHeaders, ...(options.headers || {}) },
      };

      try {
        const res = await fetch(endpoint, config);
        const data = await res.json();
        if (!res.ok || data.success === false) {
          throw new Error(data.error || `HTTP error ${res.status}`);
        }
        return data;
      } catch (err) {
        console.error(`API Error [${endpoint}]:`, err);
        throw err;
      }
    },

    getNotes(params = {}) {
      const query = new URLSearchParams(params).toString();
      return this.request(`/api/notes?${query}`);
    },

    getNote(id) {
      return this.request(`/api/notes/${id}`);
    },

    createNote(payload) {
      return this.request("/api/notes", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },

    updateNote(id, payload) {
      return this.request(`/api/notes/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    },

    deleteNote(id) {
      return this.request(`/api/notes/${id}`, { method: "DELETE" });
    },

    restoreNote(id) {
      return this.request(`/api/notes/${id}/restore`, { method: "POST" });
    },

    permanentDelete(id) {
      return this.request(`/api/notes/${id}/permanent`, { method: "DELETE" });
    },

    emptyTrash() {
      return this.request("/api/trash/empty", { method: "DELETE" });
    },

    togglePin(id) {
      return this.request(`/api/notes/${id}/pin`, { method: "POST" });
    },

    toggleFavorite(id) {
      return this.request(`/api/notes/${id}/favorite`, { method: "POST" });
    },

    toggleArchive(id) {
      return this.request(`/api/notes/${id}/archive`, { method: "POST" });
    },

    getCategories() {
      return this.request("/api/categories");
    },

    getStats() {
      return this.request("/api/stats");
    },
  };

  // Small formatters used by the rendering layer.
  function escapeHTML(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function formatRelativeDate(isoString) {
    if (!isoString) return "";
    try {
      const date = new Date(isoString);
      const now = new Date();
      const diffMs = now - date;
      const diffSec = Math.floor(diffMs / 1000);
      const diffMin = Math.floor(diffSec / 60);
      const diffHour = Math.floor(diffMin / 60);
      const diffDay = Math.floor(diffHour / 24);

      if (diffSec < 60) return "Just now";
      if (diffMin < 60) return `${diffMin}m ago`;
      if (diffHour < 24) return `${diffHour}h ago`;
      if (diffDay === 1) return "Yesterday";
      if (diffDay < 7) return `${diffDay}d ago`;

      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
      });
    } catch {
      return isoString;
    }
  }

  function debounce(func, delay = 150) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => func.apply(this, args), delay);
    };
  }

  // Real-time updates refresh the current view without a full page reload.
  function initSplashScreen() {
    if (!elements.splashScreen) return;
    if (window.innerWidth > 768) {
      elements.splashScreen.style.display = "none";
      return;
    }
    setTimeout(() => {
      elements.splashScreen.classList.add("splash-fade-out");
      setTimeout(() => {
        elements.splashScreen.style.display = "none";
      }, 450);
    }, 1100);
  }
  function showToast(message, type = "info") {
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;

    let iconSVG = "";
    if (type === "success") {
      iconSVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="color: var(--success-primary); flex-shrink: 0;"><polyline points="20 6 9 17 4 12"/></svg>`;
    } else if (type === "error") {
      iconSVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="color: var(--danger-primary); flex-shrink: 0;"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`;
    } else {
      iconSVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="color: var(--accent-primary); flex-shrink: 0;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
    }

    toast.innerHTML = `
      ${iconSVG}
      <span class="toast-message">${escapeHTML(message)}</span>
      <button class="toast-close-btn" aria-label="Close notification">&times;</button>
    `;

    elements.toastContainer.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add("show");
    });

    const removeToast = () => {
      toast.classList.remove("show");
      setTimeout(() => toast.remove(), 250);
    };

    toast
      .querySelector(".toast-close-btn")
      .addEventListener("click", removeToast);
    setTimeout(removeToast, 3500);
  }
  let confirmResolve = null;

  function showConfirmDialog({
    title,
    message,
    confirmText = "Confirm",
    isDanger = true,
  }) {
    elements.confirmTitle.textContent = title;
    elements.confirmMessage.textContent = message;
    elements.confirmProceedBtn.textContent = confirmText;

    if (isDanger) {
      elements.confirmProceedBtn.className = "btn btn-danger";
      elements.confirmIconBox.style.backgroundColor = "var(--danger-subtle)";
      elements.confirmIconBox.style.color = "var(--danger-primary)";
    } else {
      elements.confirmProceedBtn.className = "btn btn-primary";
      elements.confirmIconBox.style.backgroundColor = "var(--accent-subtle)";
      elements.confirmIconBox.style.color = "var(--accent-primary)";
    }

    elements.confirmModalOverlay.classList.add("is-open");
    elements.confirmModalOverlay.setAttribute("aria-hidden", "false");
    elements.confirmProceedBtn.focus();

    return new Promise((resolve) => {
      confirmResolve = resolve;
    });
  }

  function closeConfirmDialog(result) {
    elements.confirmModalOverlay.classList.remove("is-open");
    elements.confirmModalOverlay.setAttribute("aria-hidden", "true");
    if (confirmResolve) {
      confirmResolve(result);
      confirmResolve = null;
    }
  }

  function initRealtimeSync() {
    if ("BroadcastChannel" in window) {
      realtimeChannel = new BroadcastChannel("noteflow_realtime");
      realtimeChannel.onmessage = (e) => {
        if (e.data) {
          handleRealtimeEvent(e.data, true);
        }
      };
    }

    connectSSE();
  }

  function connectSSE() {
    if (eventSource) {
      eventSource.close();
    }

    try {
      eventSource = new EventSource("/api/stream");

      eventSource.onopen = () => {
        setSyncStatus(true, "Live Sync Connected");
      };

      eventSource.onmessage = (e) => {
        try {
          const payload = JSON.parse(e.data);
          handleRealtimeEvent(payload, false);
        } catch {}
      };

      eventSource.onerror = () => {
        setSyncStatus(false, "Sync Reconnecting...");
      };
    } catch {
      setSyncStatus(false, "Sync Offline");
    }
  }

  function setSyncStatus(connected, text) {
    if (!elements.liveSyncIndicator) return;
    elements.liveSyncIndicator.classList.toggle("is-connected", connected);
    elements.liveSyncIndicator.classList.toggle("is-disconnected", !connected);
    if (elements.liveSyncText) {
      elements.liveSyncText.textContent = text;
    }
  }

  function broadcastLocalEvent(type, data) {
    if (realtimeChannel) {
      try {
        realtimeChannel.postMessage({
          type,
          data,
          timestamp: new Date().toISOString(),
        });
      } catch {}
    }
  }

  async function handleRealtimeEvent(event, fromLocalBroadcast = false) {
    if (!event || !event.type) return;

    if (event.type === "connected") {
      setSyncStatus(true, "Live Sync Connected");
      return;
    }
    await loadData(false);

    if (event.data && event.data.id) {
      const card = elements.notesGrid.querySelector(
        `[data-id="${event.data.id}"]`,
      );
      if (card) {
        card.classList.remove("card-pulse-update");
        void card.offsetWidth;
        card.classList.add("card-pulse-update");
      }

      if (
        state.activeNote &&
        state.activeNote.id === event.data.id &&
        elements.detailModalOverlay.classList.contains("is-open")
      ) {
        if (
          event.type === "note_deleted" ||
          event.type === "note_permanent_deleted"
        ) {
          closeModal(elements.detailModalOverlay);
          showToast("The note you were viewing was moved or deleted.", "info");
        } else if (
          event.type === "note_updated" ||
          event.type === "note_pinned" ||
          event.type === "note_favorited" ||
          event.type === "note_archived"
        ) {
          openDetailModal(event.data);
        }
      }
    }
  }

  async function loadData(showSkeleton = false) {
    try {
      if (showSkeleton) {
        elements.notesGrid.style.opacity = "0.5";
      }

      const [notesRes, statsRes, catsRes] = await Promise.all([
        API.getNotes({
          view: state.view,
          category: state.category,
          tag: state.tag,
          sort: state.sort,
          q: state.search,
        }),
        API.getStats(),
        API.getCategories(),
      ]);

      state.notes = notesRes.data || [];
      state.stats = statsRes.data || {
        total: 0,
        pinned: 0,
        favorites: 0,
        archived: 0,
        trash: 0,
      };
      state.categories = catsRes.data || [];

      renderUI();
    } catch (err) {
      console.error("Data load error:", err);
    } finally {
      if (showSkeleton) {
        elements.notesGrid.style.opacity = "1";
      }
    }
  }

  function renderUI() {
    renderViewHeader();
    renderStats();
    renderHorizontalCategoryChips();
    renderCategoriesNav();
    renderActiveFilters();
    renderNotesGrid();
  }

  function renderViewHeader() {
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle(
        "active",
        btn.getAttribute("data-view") === state.view && !state.category,
      );
    });

    const titles = {
      all: {
        title: "All Notes",
        subtitle: "Everything in your knowledge stream",
      },
      pinned: {
        title: "Pinned Notes",
        subtitle: "Prioritized ideas and quick references",
      },
      favorites: {
        title: "Favorites",
        subtitle: "Your starred thoughts and inspirations",
      },
      archived: { title: "Archive", subtitle: "Past notes safely filed away" },
      trash: {
        title: "Trash",
        subtitle:
          "Soft-deleted notes. You can restore or permanently delete them.",
      },
    };

    let headerInfo = titles[state.view] || titles.all;
    if (state.category) {
      elements.viewTitle.textContent = `Category: ${state.category}`;
      elements.viewSubtitle.textContent = `Notes filed under ${state.category}`;
    } else if (state.tag) {
      elements.viewTitle.textContent = `Tag: #${state.tag}`;
      elements.viewSubtitle.textContent = `Notes tagged with #${state.tag}`;
    } else {
      elements.viewTitle.textContent = headerInfo.title;
      elements.viewSubtitle.textContent = headerInfo.subtitle;
    }

    elements.emptyTrashBtn.style.display =
      state.view === "trash" && state.notes.length > 0 ? "inline-flex" : "none";
  }

  function renderStats() {
    if (elements.statTotalVal)
      elements.statTotalVal.textContent = state.stats.total || 0;
    if (elements.statPinnedVal)
      elements.statPinnedVal.textContent = state.stats.pinned || 0;
    if (elements.statFavoritesVal)
      elements.statFavoritesVal.textContent = state.stats.favorites || 0;
    if (elements.statArchivedVal)
      elements.statArchivedVal.textContent = state.stats.archived || 0;
    if (elements.shortcutPinnedCount)
      elements.shortcutPinnedCount.textContent = state.stats.pinned || 0;
    if (elements.shortcutFavCount)
      elements.shortcutFavCount.textContent = state.stats.favorites || 0;
    if (elements.shortcutArchiveCount)
      elements.shortcutArchiveCount.textContent = state.stats.archived || 0;
    if (elements.shortcutTrashCount)
      elements.shortcutTrashCount.textContent = state.stats.trash || 0;
    const shortcuts = [
      { el: elements.shortcutPinned, view: "pinned" },
      { el: elements.shortcutFavorites, view: "favorites" },
      { el: elements.shortcutArchived, view: "archived" },
      { el: elements.shortcutTrash, view: "trash" },
    ];
    shortcuts.forEach(({ el, view }) => {
      if (el) {
        el.classList.toggle(
          "active",
          state.view === view && !state.category && !state.tag,
        );
      }
    });
    elements.badgeAllCount.textContent = state.stats.total || 0;
    elements.badgePinnedCount.textContent = state.stats.pinned || 0;
    elements.badgeFavCount.textContent = state.stats.favorites || 0;
    elements.badgeArchiveCount.textContent = state.stats.archived || 0;
    elements.badgeTrashCount.textContent = state.stats.trash || 0;
  }
  function renderHorizontalCategoryChips() {
    if (!elements.horizontalCategoryChips) return;
    elements.horizontalCategoryChips.innerHTML = "";
    const allChip = document.createElement("button");
    allChip.type = "button";
    allChip.className = `cat-pill-chip ${!state.category ? "active" : ""}`;
    allChip.innerHTML = `
      <span>✨ All</span>
      <span class="cat-pill-chip-count">${state.stats.total || 0}</span>
    `;
    allChip.addEventListener("click", () => {
      state.category = "";
      loadData();
    });
    elements.horizontalCategoryChips.appendChild(allChip);
    state.categories.forEach((cat) => {
      const chip = document.createElement("button");
      chip.type = "button";
      const isActive = state.category.toLowerCase() === cat.name.toLowerCase();
      chip.className = `cat-pill-chip ${isActive ? "active" : ""}`;
      chip.innerHTML = `
        <span class="cat-pill-chip-dot" style="background-color: ${getCategoryColor(cat.name)};"></span>
        <span>${escapeHTML(cat.name)}</span>
        <span class="cat-pill-chip-count">${cat.count}</span>
      `;

      chip.addEventListener("click", () => {
        if (state.category.toLowerCase() === cat.name.toLowerCase()) {
          state.category = "";
        } else {
          state.category = cat.name;
          state.view = "all";
        }
        state.tag = "";
        loadData();
      });

      elements.horizontalCategoryChips.appendChild(chip);
    });
  }

  function renderCategoriesNav() {
    elements.categoryNavList.innerHTML = "";
    elements.clearCategoryFilterBtn.style.display = state.category
      ? "inline-block"
      : "none";

    state.categories.forEach((cat) => {
      const li = document.createElement("li");
      const isActive = state.category.toLowerCase() === cat.name.toLowerCase();
      li.innerHTML = `
        <button class="nav-item ${isActive ? "active" : ""}" data-category="${escapeHTML(cat.name)}">
          <span class="category-color-dot" style="background-color: ${getCategoryColor(cat.name)};"></span>
          <span>${escapeHTML(cat.name)}</span>
          <span class="nav-badge">${cat.count}</span>
        </button>
      `;

      li.querySelector("button").addEventListener("click", () => {
        if (state.category.toLowerCase() === cat.name.toLowerCase()) {
          state.category = "";
        } else {
          state.category = cat.name;
          state.view = "all";
        }
        state.tag = "";
        loadData();
        closeSidebar();
      });

      elements.categoryNavList.appendChild(li);
    });
  }

  function getCategoryColor(name) {
    const colors = {
      Personal: "#3b82f6",
      Work: "#10b981",
      Study: "#f59e0b",
      Ideas: "#8b5cf6",
      Projects: "#ec4899",
      Other: "#64748b",
    };
    return colors[name] || "#64748b";
  }

  function renderActiveFilters() {
    const chips = [];

    if (state.category) {
      chips.push({
        label: `Category: ${state.category}`,
        clear: () => {
          state.category = "";
          loadData();
        },
      });
    }

    if (state.tag) {
      chips.push({
        label: `Tag: #${state.tag}`,
        clear: () => {
          state.tag = "";
          loadData();
        },
      });
    }

    if (state.search) {
      chips.push({
        label: `Search: "${state.search}"`,
        clear: () => {
          state.search = "";
          elements.searchInput.value = "";
          elements.searchClearBtn.style.display = "none";
          loadData();
        },
      });
    }

    if (chips.length > 0) {
      elements.activeFiltersBar.style.display = "flex";
      elements.filterChipsList.innerHTML = "";
      chips.forEach((chip) => {
        const span = document.createElement("span");
        span.className = "filter-chip";
        span.innerHTML = `
          <span>${escapeHTML(chip.label)}</span>
          <button aria-label="Remove filter">&times;</button>
        `;
        span.querySelector("button").addEventListener("click", chip.clear);
        elements.filterChipsList.appendChild(span);
      });
    } else {
      elements.activeFiltersBar.style.display = "none";
    }
  }

  function renderNotesGrid() {
    elements.notesGrid.innerHTML = "";

    if (state.notes.length === 0) {
      renderEmptyState();
      elements.notesGrid.style.display = "none";
      elements.emptyState.style.display = "flex";
      return;
    }

    elements.notesGrid.style.display = "grid";
    elements.emptyState.style.display = "none";

    state.notes.forEach((note, index) => {
      const card = createNoteCard(note, index);
      elements.notesGrid.appendChild(card);
    });
  }

  function renderEmptyState() {
    elements.emptyActionBtn.style.display = "none";

    if (state.search) {
      elements.emptyTitle.textContent = "No notes found.";
      elements.emptyDescription.textContent = `No notes match your search query "${state.search}".`;
      elements.emptyIconWrap.innerHTML = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;
    } else if (state.category) {
      elements.emptyTitle.textContent = `No notes in "${state.category}".`;
      elements.emptyDescription.textContent =
        "There are no active notes filed under this category.";
      elements.emptyIconWrap.innerHTML = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`;
      elements.emptyActionBtn.style.display = "inline-flex";
      elements.emptyActionBtn.onclick = () =>
        openCreateNoteModal(state.category);
    } else if (state.tag) {
      elements.emptyTitle.textContent = `No notes tagged #${state.tag}.`;
      elements.emptyDescription.textContent =
        "Try clicking another tag or clearing your active filter.";
      elements.emptyIconWrap.innerHTML = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>`;
    } else if (state.view === "favorites") {
      elements.emptyTitle.textContent =
        "You haven't added any favorite notes yet.";
      elements.emptyDescription.textContent =
        "Star your most important notes to access them quickly here.";
      elements.emptyIconWrap.innerHTML = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
    } else if (state.view === "pinned") {
      elements.emptyTitle.textContent = "No pinned notes.";
      elements.emptyDescription.textContent =
        "Pin notes from the dashboard to keep them at the top of your workspace.";
      elements.emptyIconWrap.innerHTML = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/></svg>`;
    } else if (state.view === "archived") {
      elements.emptyTitle.textContent = "No archived notes.";
      elements.emptyDescription.textContent =
        "Archive completed tasks or reference material to declutter your main view.";
      elements.emptyIconWrap.innerHTML = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>`;
    } else if (state.view === "trash") {
      elements.emptyTitle.textContent = "Trash is empty.";
      elements.emptyDescription.textContent =
        "Deleted notes will appear here. They can be restored anytime or deleted permanently.";
      elements.emptyIconWrap.innerHTML = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`;
    } else {
      elements.emptyTitle.textContent = "Your notes will appear here.";
      elements.emptyDescription.textContent =
        "Start capturing ideas, projects, study notes, or meeting takeaways.";
      elements.emptyIconWrap.innerHTML = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`;
      elements.emptyActionBtn.style.display = "inline-flex";
      elements.emptyActionBtn.onclick = () => openCreateNoteModal();
    }
  }

  function createNoteCard(note, index = 0) {
    const card = document.createElement("article");
    card.className = "note-card";
    card.setAttribute("data-id", note.id);
    card.setAttribute("tabindex", "0");
    card.style.animationDelay = `${Math.min(index * 35, 350)}ms`;

    if (note.color) {
      const accent = document.createElement("div");
      accent.className = "note-card-accent";
      accent.style.backgroundColor = note.color;
      card.appendChild(accent);
      card.style.borderLeftColor = note.color;
    }

    const isTrash = state.view === "trash" || note.is_deleted;

    let actionButtonsHTML = "";
    if (isTrash) {
      actionButtonsHTML = `
        <div class="trash-card-actions">
          <button class="trash-btn trash-restore-btn" data-action="restore" title="Restore note">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
            <span>Restore</span>
          </button>
          <button class="trash-btn trash-perm-btn" data-action="permanent" title="Permanently delete">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            <span>Delete</span>
          </button>
        </div>
      `;
    } else {
      actionButtonsHTML = `
        <div class="note-card-actions">
          <button class="action-icon-btn ${note.is_pinned ? "is-active-pin" : ""}" data-action="pin" title="${note.is_pinned ? "Unpin" : "Pin to top"}">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/></svg>
          </button>
          <button class="action-icon-btn ${note.is_favorite ? "is-active-fav" : ""}" data-action="favorite" title="${note.is_favorite ? "Remove favorite" : "Add to favorites"}">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          </button>
          <button class="action-icon-btn" data-action="edit" title="Edit Note">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>
          </button>
          <button class="action-icon-btn" data-action="archive" title="${note.is_archived ? "Unarchive" : "Archive"}">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>
          </button>
          <button class="action-icon-btn danger-action" data-action="trash" title="Move to Trash">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      `;
    }

    let tagsHTML = "";
    if (note.tags && note.tags.length > 0) {
      tagsHTML =
        '<div class="note-card-tags">' +
        note.tags
          .map(
            (tag) =>
              `<span class="tag-pill" data-tag="${escapeHTML(tag)}">#${escapeHTML(tag)}</span>`,
          )
          .join("") +
        "</div>";
    }

    let indicatorsHTML = "";
    if (note.is_pinned && !isTrash) {
      indicatorsHTML += `<span class="indicator-badge pin-badge" title="Pinned to top"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/></svg></span>`;
    }
    if (note.is_favorite && !isTrash) {
      indicatorsHTML += `<span class="indicator-badge fav-badge" title="Favorited"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></span>`;
    }

    card.innerHTML = `
      <div class="note-card-header">
        <div class="note-badge-row">
          <span class="category-badge">${escapeHTML(note.category || "Other")}</span>
          ${indicatorsHTML}
        </div>
        ${actionButtonsHTML}
      </div>

      <h3 class="note-card-title">${escapeHTML(note.title)}</h3>
      <div class="note-card-content">${escapeHTML(note.content)}</div>
      
      ${tagsHTML}

      <div class="note-card-footer">
        <span>${formatRelativeDate(note.updated_at || note.created_at)}</span>
      </div>
    `;

    card.addEventListener("click", async (e) => {
      const tagPill = e.target.closest(".tag-pill");
      if (tagPill) {
        e.stopPropagation();
        state.tag = tagPill.getAttribute("data-tag");
        loadData();
        return;
      }

      const actionBtn = e.target.closest("[data-action]");
      if (actionBtn) {
        e.stopPropagation();
        const action = actionBtn.getAttribute("data-action");
        handleCardAction(note, action);
        return;
      }

      openDetailModal(note);
    });

    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.target.closest("[data-action]")) {
        openDetailModal(note);
      }
    });

    return card;
  }

  async function handleCardAction(note, action) {
    try {
      if (action === "pin") {
        const res = await API.togglePin(note.id);
        broadcastLocalEvent("note_pinned", res.data);
        showToast(res.message || "Pin status updated", "success");
        loadData();
      } else if (action === "favorite") {
        const res = await API.toggleFavorite(note.id);
        broadcastLocalEvent("note_favorited", res.data);
        showToast(res.message || "Favorite status updated", "success");
        loadData();
      } else if (action === "archive") {
        const res = await API.toggleArchive(note.id);
        broadcastLocalEvent("note_archived", res.data);
        showToast(res.message || "Archive status updated", "success");
        loadData();
      } else if (action === "trash") {
        const confirmed = await showConfirmDialog({
          title: "Move this note to trash?",
          message: `"${note.title}" will be moved to Trash. You can restore it anytime.`,
          confirmText: "Move to Trash",
          isDanger: true,
        });
        if (!confirmed) return;

        const res = await API.deleteNote(note.id);
        broadcastLocalEvent("note_deleted", res.data);
        showToast("Note moved to trash.", "info");
        loadData();
      } else if (action === "restore") {
        const res = await API.restoreNote(note.id);
        broadcastLocalEvent("note_restored", res.data);
        showToast("Note restored from trash.", "success");
        loadData();
      } else if (action === "permanent") {
        const confirmed = await showConfirmDialog({
          title: "Permanently delete this note?",
          message:
            "This note will be permanently removed from the database. This action cannot be undone.",
          confirmText: "Delete Permanently",
          isDanger: true,
        });
        if (!confirmed) return;

        await API.permanentDelete(note.id);
        broadcastLocalEvent("note_permanent_deleted", { id: note.id });
        showToast("Note permanently deleted.", "info");
        loadData();
      } else if (action === "edit") {
        openEditNoteModal(note);
      }
    } catch (err) {
      showToast(err.message || "Action failed.", "error");
    }
  }

  function openCreateNoteModal(presetCategory = "") {
    state.activeNote = null;
    elements.editNoteId.value = "";
    elements.modalTitle.textContent = "Create New Note";
    elements.saveBtnText.textContent = "Create Note";
    elements.noteForm.reset();

    elements.noteCategorySelect.value =
      presetCategory || state.category || "Personal";

    selectColorSwatch("");
    state.tempTags = [];
    renderTagChips();
    clearFormErrors();
    setAutosaveState("idle", "Draft");
    updateWordCharCount();

    openModal(elements.noteModalOverlay);
    setTimeout(() => elements.noteTitleInput.focus(), 80);
  }

  function openEditNoteModal(note) {
    state.activeNote = note;
    elements.editNoteId.value = note.id;
    elements.modalTitle.textContent = "Edit Note";
    elements.saveBtnText.textContent = "Save Changes";

    elements.noteTitleInput.value = note.title || "";
    elements.noteContentInput.value = note.content || "";
    elements.noteCategorySelect.value = note.category || "Other";
    elements.notePinCheckbox.checked = !!note.is_pinned;
    elements.noteFavoriteCheckbox.checked = !!note.is_favorite;

    selectColorSwatch(note.color || "");

    state.tempTags = Array.isArray(note.tags) ? [...note.tags] : [];
    renderTagChips();

    clearFormErrors();
    setAutosaveState("saved", "Synced");
    updateWordCharCount();

    closeModal(elements.detailModalOverlay);
    openModal(elements.noteModalOverlay);
    setTimeout(() => elements.noteTitleInput.focus(), 80);
  }

  function selectColorSwatch(colorHex) {
    elements.noteSelectedColor.value = colorHex;
    elements.colorPalette
      .querySelectorAll(".color-swatch")
      .forEach((swatch) => {
        const match = swatch.getAttribute("data-color") === colorHex;
        swatch.classList.toggle("active", match);
      });
  }

  function clearFormErrors() {
    elements.titleError.textContent = "";
    elements.titleError.classList.remove("show");
    elements.contentError.textContent = "";
    elements.contentError.classList.remove("show");
    elements.noteTitleInput.style.borderColor = "";
    elements.noteContentInput.style.borderColor = "";
  }

  function renderTagChips() {
    elements.tagChipsWrapper.innerHTML = "";
    state.tempTags.forEach((tag, idx) => {
      const chip = document.createElement("span");
      chip.className = "tag-chip";
      chip.innerHTML = `
        <span>#${escapeHTML(tag)}</span>
        <span class="tag-chip-remove" data-index="${idx}" title="Remove tag">&times;</span>
      `;
      chip.querySelector(".tag-chip-remove").addEventListener("click", () => {
        state.tempTags.splice(idx, 1);
        renderTagChips();
        triggerAutoSave();
      });
      elements.tagChipsWrapper.appendChild(chip);
    });
  }

  function handleTagInputKeydown(e) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      const val = elements.tagInputField.value
        .trim()
        .replace(/^#+/, "")
        .replace(/,/g, "");
      if (val && !state.tempTags.includes(val)) {
        state.tempTags.push(val);
        renderTagChips();
        triggerAutoSave();
      }
      elements.tagInputField.value = "";
    } else if (
      e.key === "Backspace" &&
      elements.tagInputField.value === "" &&
      state.tempTags.length > 0
    ) {
      state.tempTags.pop();
      renderTagChips();
      triggerAutoSave();
    }
  }

  function updateWordCharCount() {
    const text =
      (elements.noteContentInput.value || "") +
      " " +
      (elements.noteTitleInput.value || "");
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const chars = (elements.noteContentInput.value || "").length;
    if (elements.charCountText) {
      elements.charCountText.textContent = `${words} ${words === 1 ? "word" : "words"} • ${chars} chars`;
    }
  }

  function setAutosaveState(status, text) {
    if (!elements.autosaveStatus || !elements.autosaveText) return;
    elements.autosaveStatus.className = `autosave-status ${status}`;
    elements.autosaveText.textContent = text;
  }

  const debouncedAutoSaveHandler = debounce(async () => {
    if (state.isSubmitting) return;

    const title = elements.noteTitleInput.value.trim();
    const content = elements.noteContentInput.value.trim();
    if (!title || !content) return;

    const noteId = elements.editNoteId.value;
    const payload = {
      title,
      content,
      category: elements.noteCategorySelect.value || "Other",
      tags: state.tempTags,
      color: elements.noteSelectedColor.value || null,
      is_pinned: elements.notePinCheckbox.checked,
      is_favorite: elements.noteFavoriteCheckbox.checked,
    };

    setAutosaveState("saving", "Saving in real-time...");

    try {
      if (noteId) {
        const res = await API.updateNote(noteId, payload);
        state.activeNote = res.data;
        const timeStr = new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        });
        setAutosaveState("saved", `Auto-saved at ${timeStr}`);
        broadcastLocalEvent("note_updated", res.data);
      } else {
        const res = await API.createNote(payload);
        elements.editNoteId.value = res.data.id;
        state.activeNote = res.data;
        elements.modalTitle.textContent = "Edit Note";
        elements.saveBtnText.textContent = "Save Changes";
        const timeStr = new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        });
        setAutosaveState("saved", `Auto-saved at ${timeStr}`);
        broadcastLocalEvent("note_created", res.data);
      }
    } catch {
      setAutosaveState("idle", "Draft");
    }
  }, 750);

  function triggerAutoSave() {
    updateWordCharCount();
    setAutosaveState("saving", "Changes detected...");
    debouncedAutoSaveHandler();
  }

  async function handleNoteFormSubmit(e) {
    e.preventDefault();
    if (state.isSubmitting) return;

    const pendingTag = elements.tagInputField.value
      .trim()
      .replace(/^#+/, "")
      .replace(/,/g, "");
    if (pendingTag && !state.tempTags.includes(pendingTag)) {
      state.tempTags.push(pendingTag);
      elements.tagInputField.value = "";
      renderTagChips();
    }

    const title = elements.noteTitleInput.value.trim();
    const content = elements.noteContentInput.value.trim();

    let hasError = false;
    clearFormErrors();

    if (!title) {
      elements.titleError.textContent = "Please enter a title for your note.";
      elements.titleError.classList.add("show");
      elements.noteTitleInput.style.borderColor = "var(--danger-primary)";
      hasError = true;
    }

    if (!content) {
      elements.contentError.textContent = "Please enter note content.";
      elements.contentError.classList.add("show");
      elements.noteContentInput.style.borderColor = "var(--danger-primary)";
      hasError = true;
    }

    if (hasError) return;

    const payload = {
      title,
      content,
      category: elements.noteCategorySelect.value || "Other",
      tags: state.tempTags,
      color: elements.noteSelectedColor.value || null,
      is_pinned: elements.notePinCheckbox.checked,
      is_favorite: elements.noteFavoriteCheckbox.checked,
    };

    const isEdit = !!elements.editNoteId.value;
    const noteId = elements.editNoteId.value;

    try {
      setSubmitLoading(true);

      if (isEdit) {
        const res = await API.updateNote(noteId, payload);
        broadcastLocalEvent("note_updated", res.data);
        showToast("Note saved.", "success");
      } else {
        const res = await API.createNote(payload);
        broadcastLocalEvent("note_created", res.data);
        showToast("Note created.", "success");
      }

      closeModal(elements.noteModalOverlay);
      await loadData();
    } catch (err) {
      showToast(err.message || "Failed to save note.", "error");
    } finally {
      setSubmitLoading(false);
    }
  }

  function setSubmitLoading(loading) {
    state.isSubmitting = loading;
    elements.saveNoteBtn.disabled = loading;
    elements.saveSpinner.style.display = loading ? "inline-block" : "none";
    elements.saveBtnText.style.display = loading ? "none" : "inline";
  }

  function openDetailModal(note) {
    state.activeNote = note;

    elements.detailTitle.textContent = note.title;
    elements.detailCategory.textContent = note.category || "Other";
    elements.detailTimestamp.textContent = `Updated ${formatRelativeDate(note.updated_at || note.created_at)}`;
    elements.detailCreatedAt.textContent = new Date(
      note.created_at,
    ).toLocaleString();
    elements.detailContent.textContent = note.content;

    elements.detailTags.innerHTML = "";
    if (note.tags && note.tags.length > 0) {
      note.tags.forEach((tag) => {
        const pill = document.createElement("span");
        pill.className = "tag-pill";
        pill.textContent = `#${tag}`;
        elements.detailTags.appendChild(pill);
      });
    }

    elements.detailPinBtn.classList.toggle("is-active-pin", !!note.is_pinned);
    elements.detailFavBtn.classList.toggle("is-active-fav", !!note.is_favorite);
    elements.detailArchiveBtnText.textContent = note.is_archived
      ? "Unarchive"
      : "Archive";

    if (note.is_deleted) {
      elements.detailArchiveBtn.style.display = "none";
      elements.detailDeleteBtn.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
        <span>Restore Note</span>
      `;
      elements.detailDeleteBtn.className = "btn btn-primary";
      elements.detailDeleteBtn.onclick = async () => {
        const res = await API.restoreNote(note.id);
        broadcastLocalEvent("note_restored", res.data);
        showToast("Note restored from trash.", "success");
        closeModal(elements.detailModalOverlay);
        loadData();
      };
    } else {
      elements.detailArchiveBtn.style.display = "inline-flex";
      elements.detailDeleteBtn.className = "btn btn-danger-outline";
      elements.detailDeleteBtn.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        <span>Move to Trash</span>
      `;
      elements.detailDeleteBtn.onclick = async () => {
        closeModal(elements.detailModalOverlay);
        handleCardAction(note, "trash");
      };
    }

    elements.detailPinBtn.onclick = async () => {
      const res = await API.togglePin(note.id);
      note.is_pinned = res.data.is_pinned;
      elements.detailPinBtn.classList.toggle("is-active-pin", !!note.is_pinned);
      broadcastLocalEvent("note_pinned", res.data);
      showToast(res.message, "success");
      loadData();
    };

    elements.detailFavBtn.onclick = async () => {
      const res = await API.toggleFavorite(note.id);
      note.is_favorite = res.data.is_favorite;
      elements.detailFavBtn.classList.toggle(
        "is-active-fav",
        !!note.is_favorite,
      );
      broadcastLocalEvent("note_favorited", res.data);
      showToast(res.message, "success");
      loadData();
    };

    elements.detailArchiveBtn.onclick = async () => {
      const res = await API.toggleArchive(note.id);
      note.is_archived = res.data.is_archived;
      elements.detailArchiveBtnText.textContent = note.is_archived
        ? "Unarchive"
        : "Archive";
      broadcastLocalEvent("note_archived", res.data);
      showToast(res.message, "success");
      closeModal(elements.detailModalOverlay);
      loadData();
    };

    elements.detailEditBtn.onclick = () => {
      openEditNoteModal(note);
    };

    openModal(elements.detailModalOverlay);
  }

  function openModal(modalEl) {
    modalEl.classList.add("is-open");
    modalEl.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeModal(modalEl) {
    modalEl.classList.remove("is-open");
    modalEl.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function toggleSidebar() {
    const isOpen = elements.sidebar.classList.contains("is-open");
    if (isOpen) {
      closeSidebar();
    } else {
      elements.sidebar.classList.add("is-open");
      elements.sidebarBackdrop.classList.add("is-visible");
    }
  }

  function closeSidebar() {
    elements.sidebar.classList.remove("is-open");
    elements.sidebarBackdrop.classList.remove("is-visible");
  }

  function initTheme() {
    const currentTheme = elements.html.getAttribute("data-theme") || "light";
    updateThemeUI(currentTheme);

    elements.themeToggleBtn.addEventListener("click", () => {
      const active = elements.html.getAttribute("data-theme");
      const next = active === "dark" ? "light" : "dark";
      elements.html.setAttribute("data-theme", next);
      localStorage.setItem("noteflow_theme", next);
      updateThemeUI(next);
      showToast(`Switched to ${next} theme`, "info");
    });
  }

  function updateThemeUI(theme) {
    elements.themeToggleBtn.setAttribute(
      "aria-label",
      `Switch to ${theme === "dark" ? "light" : "dark"} mode`,
    );
  }

  function setupEventListeners() {
    if (elements.mobileMenuBtn) {
      elements.mobileMenuBtn.addEventListener("click", toggleSidebar);
    }
    if (elements.sidebarBackdrop) {
      elements.sidebarBackdrop.addEventListener("click", closeSidebar);
    }
    if (elements.sidebarCloseBtn) {
      elements.sidebarCloseBtn.addEventListener("click", closeSidebar);
    }
    const navItems = [
      { el: elements.navAllNotes, view: "all" },
      { el: elements.navPinned, view: "pinned" },
      { el: elements.navFavorites, view: "favorites" },
      { el: elements.navArchived, view: "archived" },
      { el: elements.navTrash, view: "trash" },
    ];

    navItems.forEach(({ el, view }) => {
      el.addEventListener("click", () => {
        state.view = view;
        state.category = "";
        state.tag = "";
        loadData();
        closeSidebar();
      });
    });
    if (elements.shortcutPinned) {
      elements.shortcutPinned.addEventListener("click", () => {
        state.view = "pinned";
        state.category = "";
        state.tag = "";
        loadData();
      });
    }

    if (elements.shortcutFavorites) {
      elements.shortcutFavorites.addEventListener("click", () => {
        state.view = "favorites";
        state.category = "";
        state.tag = "";
        loadData();
      });
    }

    if (elements.shortcutArchived) {
      elements.shortcutArchived.addEventListener("click", () => {
        state.view = "archived";
        state.category = "";
        state.tag = "";
        loadData();
      });
    }

    if (elements.shortcutTrash) {
      elements.shortcutTrash.addEventListener("click", () => {
        state.view = "trash";
        state.category = "";
        state.tag = "";
        loadData();
      });
    }
    if (elements.fabAddBtn) {
      elements.fabAddBtn.addEventListener("click", () => openCreateNoteModal());
    }
    elements.clearCategoryFilterBtn.addEventListener("click", () => {
      state.category = "";
      loadData();
    });
    elements.clearAllFiltersBtn.addEventListener("click", () => {
      state.category = "";
      state.tag = "";
      state.search = "";
      elements.searchInput.value = "";
      elements.searchClearBtn.style.display = "none";
      loadData();
    });
    const debouncedSearch = debounce(() => {
      state.search = elements.searchInput.value.trim();
      elements.searchClearBtn.style.display = state.search ? "flex" : "none";
      loadData();
    }, 150);

    elements.searchInput.addEventListener("input", debouncedSearch);

    elements.searchClearBtn.addEventListener("click", () => {
      elements.searchInput.value = "";
      elements.searchClearBtn.style.display = "none";
      state.search = "";
      loadData();
      elements.searchInput.focus();
    });
    elements.sortSelect.addEventListener("change", (e) => {
      state.sort = e.target.value;
      loadData();
    });
    elements.addNoteBtn.addEventListener("click", () => openCreateNoteModal());
    elements.emptyActionBtn.addEventListener("click", () =>
      openCreateNoteModal(),
    );
    elements.emptyTrashBtn.addEventListener("click", async () => {
      const confirmed = await showConfirmDialog({
        title: "Empty Trash?",
        message:
          "This will permanently delete all notes currently in Trash. This action is completely irreversible.",
        confirmText: "Empty Trash",
        isDanger: true,
      });
      if (!confirmed) return;

      try {
        const res = await API.emptyTrash();
        broadcastLocalEvent("trash_emptied", res.data);
        showToast(res.message || "Trash emptied.", "info");
        loadData();
      } catch (err) {
        showToast(err.message || "Failed to empty trash.", "error");
      }
    });
    elements.noteModalCloseBtn.addEventListener("click", () =>
      closeModal(elements.noteModalOverlay),
    );
    elements.cancelNoteBtn.addEventListener("click", () =>
      closeModal(elements.noteModalOverlay),
    );
    elements.noteForm.addEventListener("submit", handleNoteFormSubmit);
    elements.tagInputField.addEventListener("keydown", handleTagInputKeydown);

    elements.noteTitleInput.addEventListener("input", triggerAutoSave);
    elements.noteContentInput.addEventListener("input", triggerAutoSave);
    elements.noteCategorySelect.addEventListener("change", triggerAutoSave);
    elements.notePinCheckbox.addEventListener("change", triggerAutoSave);
    elements.noteFavoriteCheckbox.addEventListener("change", triggerAutoSave);

    elements.colorPalette.addEventListener("click", (e) => {
      const swatch = e.target.closest(".color-swatch");
      if (swatch) {
        selectColorSwatch(swatch.getAttribute("data-color"));
        triggerAutoSave();
      }
    });
    elements.detailCloseBtn.addEventListener("click", () =>
      closeModal(elements.detailModalOverlay),
    );
    elements.confirmCancelBtn.addEventListener("click", () =>
      closeConfirmDialog(false),
    );
    elements.confirmProceedBtn.addEventListener("click", () =>
      closeConfirmDialog(true),
    );
    [
      elements.noteModalOverlay,
      elements.detailModalOverlay,
      elements.confirmModalOverlay,
    ].forEach((overlay) => {
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) {
          if (overlay === elements.confirmModalOverlay) {
            closeConfirmDialog(false);
          } else {
            closeModal(overlay);
          }
        }
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (elements.confirmModalOverlay.classList.contains("is-open")) {
          closeConfirmDialog(false);
        } else if (elements.noteModalOverlay.classList.contains("is-open")) {
          closeModal(elements.noteModalOverlay);
        } else if (elements.detailModalOverlay.classList.contains("is-open")) {
          closeModal(elements.detailModalOverlay);
        } else if (elements.sidebar.classList.contains("is-open")) {
          closeSidebar();
        }
      }
      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(
          document.activeElement?.tagName,
        ) &&
        !document.activeElement?.isContentEditable
      ) {
        if (
          !elements.noteModalOverlay.classList.contains("is-open") &&
          !elements.detailModalOverlay.classList.contains("is-open") &&
          !elements.confirmModalOverlay.classList.contains("is-open")
        ) {
          e.preventDefault();
          if (elements.searchInput) {
            elements.searchInput.focus();
            elements.searchInput.select();
          }
        }
      }

      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "n" &&
        !elements.noteModalOverlay.classList.contains("is-open")
      ) {
        e.preventDefault();
        openCreateNoteModal();
      }
    });
  }
  function init() {
    initSplashScreen();
    initTheme();
    setupEventListeners();
    initRealtimeSync();
    loadData();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

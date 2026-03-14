const DATA_PATH = 'data/vishnu-sahasranama.json';
const SIDEBAR_STATE_KEY = 'vishnu-sahasranama-sidebar-collapsed';

async function initReader() {
  if (document.body.dataset.page !== 'reader') return;

  const sidebarEl = document.getElementById('sidebar');
  const sidebarToggleEl = document.getElementById('sidebarToggle');
  const pageShellEl = document.querySelector('.page-shell');
  const sectionEyebrowEl = document.getElementById('sectionEyebrow');
  const entryTitleEl = document.getElementById('entryTitle');
  const sectionSummaryEl = document.getElementById('sectionSummary');
  const entryMetaEl = document.getElementById('entryMeta');
  const sectionSelectEl = document.getElementById('sectionSelect');
  const entrySelectEl = document.getElementById('entrySelect');
  const entryNavEl = document.getElementById('entryNav');
  const sanskritTextEl = document.getElementById('sanskritText');
  const transliterationTextEl = document.getElementById('transliterationText');
  const meaningTextEl = document.getElementById('meaningText');
  const namesListEl = document.getElementById('namesList');
  const namesEmptyEl = document.getElementById('namesEmpty');
  const jumpHeadingEl = document.getElementById('jumpHeading');
  const jumpGridEl = document.getElementById('jumpGrid');

  const response = await fetch(DATA_PATH);
  const data = await response.json();
  const entriesBySequence = new Map(data.entries.map((entry) => [entry.sequence, entry]));
  const sectionsBySlug = new Map(data.sections.map((section) => [section.slug, section]));
  const entriesBySection = new Map();

  data.sections.forEach((section) => {
    entriesBySection.set(
      section.slug,
      data.entries.filter((entry) => entry.sectionSlug === section.slug)
    );
  });

  let sidebarCollapsed = false;

  try {
    sidebarCollapsed = window.localStorage.getItem(SIDEBAR_STATE_KEY) === 'true';
  } catch (error) {
    sidebarCollapsed = false;
  }

  function syncSidebarState() {
    pageShellEl.classList.toggle('sidebar-collapsed', sidebarCollapsed);
    sidebarToggleEl.textContent = sidebarCollapsed ? 'Show Sections' : 'Hide Sections';

    try {
      window.localStorage.setItem(SIDEBAR_STATE_KEY, String(sidebarCollapsed));
    } catch (error) {
      // Ignore localStorage failures.
    }
  }

  function parseHash() {
    const value = window.location.hash.replace(/^#\/?/, '');
    const sequence = Number.parseInt(value, 10);
    return Number.isFinite(sequence) && entriesBySequence.has(sequence) ? sequence : 1;
  }

  function setHash(sequence) {
    window.location.hash = `/${sequence}`;
  }

  function renderSidebar(activeEntry) {
    sidebarEl.innerHTML = `
      <div class="sidebar-portrait">
        <div class="sidebar-portrait-ring">
          <img src="assets/images/vishnu.jpg" alt="Lord Vishnu" />
        </div>
      </div>
      <h2 class="sidebar-title">Vishnu Sahasranama</h2>
      <p class="sidebar-subtitle">Browse by traditional section.</p>
      <div class="chapter-list">
        ${data.sections
          .map((section) => {
            const isActive = section.slug === activeEntry.sectionSlug;
            return `
              <button
                class="chapter-button ${isActive ? 'active' : ''}"
                data-section="${section.slug}"
                type="button"
              >
                <strong>${section.title}</strong>
                <span>${section.verseCount} entries</span>
              </button>
            `;
          })
          .join('')}
      </div>
    `;

    sidebarEl.querySelectorAll('[data-section]').forEach((button) => {
      button.addEventListener('click', () => {
        const sectionEntries = entriesBySection.get(button.dataset.section);
        if (sectionEntries?.length) setHash(sectionEntries[0].sequence);
      });
    });
  }

  function renderDropdowns(activeEntry) {
    sectionSelectEl.innerHTML = data.sections
      .map(
        (section) => `
          <option value="${section.slug}" ${section.slug === activeEntry.sectionSlug ? 'selected' : ''}>
            ${section.title}
          </option>
        `
      )
      .join('');

    entrySelectEl.innerHTML = (entriesBySection.get(activeEntry.sectionSlug) || [])
      .map(
        (entry) => `
          <option value="${entry.sequence}" ${entry.sequence === activeEntry.sequence ? 'selected' : ''}>
            ${entry.groupTitle} • ${entry.localNumber}
          </option>
        `
      )
      .join('');
  }

  function renderNav(activeEntry) {
    const prevSequence = activeEntry.sequence > 1 ? activeEntry.sequence - 1 : data.totalEntries;
    const nextSequence = activeEntry.sequence < data.totalEntries ? activeEntry.sequence + 1 : 1;

    entryNavEl.innerHTML = `
      <a class="rail-link" href="#/${prevSequence}">Previous</a>
      <span class="chapter-chip">Entry ${activeEntry.sequence} / ${data.totalEntries}</span>
      <a class="rail-link" href="#/${nextSequence}">Next</a>
    `;
  }

  function renderJumpGrid(activeEntry) {
    const sectionEntries = entriesBySection.get(activeEntry.sectionSlug) || [];
    jumpHeadingEl.textContent = `Jump Within ${activeEntry.sectionTitle}`;
    jumpGridEl.innerHTML = sectionEntries
      .map(
        (entry) => `
          <a
            class="jump-link ${entry.sequence === activeEntry.sequence ? 'active' : ''}"
            href="#/${entry.sequence}"
            title="${entry.groupTitle} ${entry.localNumber}"
          >
            ${entry.localNumber}
          </a>
        `
      )
      .join('');
  }

  function renderEntry(activeEntry) {
    const section = sectionsBySlug.get(activeEntry.sectionSlug);
    sectionEyebrowEl.textContent = `${activeEntry.sectionTitle} • ${activeEntry.groupTitle}`;
    entryTitleEl.textContent = `${activeEntry.pageTitle} (${activeEntry.localNumber})`;
    sectionSummaryEl.textContent = section?.summary || '';
    entryMetaEl.innerHTML = `
      <span>${activeEntry.sectionTitle}</span>
      <span>${activeEntry.groupTitle}</span>
      <span>Entry ${activeEntry.sequence}</span>
    `;
    sanskritTextEl.textContent = activeEntry.sanskrit;
    transliterationTextEl.textContent = activeEntry.transliteration;
    meaningTextEl.textContent = activeEntry.meaning || 'Name-by-name meanings are shown on the right.';

    namesListEl.innerHTML = activeEntry.names
      .map((nameMeaning) => `<li>${nameMeaning}</li>`)
      .join('');
    namesListEl.hidden = activeEntry.names.length === 0;
    namesEmptyEl.hidden = activeEntry.names.length > 0;
  }

  function render(sequence) {
    const activeEntry = entriesBySequence.get(sequence) || data.entries[0];
    renderSidebar(activeEntry);
    renderDropdowns(activeEntry);
    renderNav(activeEntry);
    renderEntry(activeEntry);
    renderJumpGrid(activeEntry);
  }

  sidebarToggleEl.addEventListener('click', () => {
    sidebarCollapsed = !sidebarCollapsed;
    syncSidebarState();
  });

  sectionSelectEl.addEventListener('change', () => {
    const sectionEntries = entriesBySection.get(sectionSelectEl.value) || [];
    if (sectionEntries.length) setHash(sectionEntries[0].sequence);
  });

  entrySelectEl.addEventListener('change', () => {
    setHash(Number.parseInt(entrySelectEl.value, 10));
  });

  window.addEventListener('hashchange', () => render(parseHash()));

  syncSidebarState();
  render(parseHash());
}

initReader().catch((error) => {
  console.error(error);
});

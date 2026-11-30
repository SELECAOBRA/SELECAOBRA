// Exact 46 players dataset from 'Painel_Jogadores'
    let PLAYERS_DATA = [];

    let COMPETITIONS = [];

    // Application State
    let state = {
      search: '',
      comp: 'all',
      onlyChampions: false,
      sortBy: 'p1',
      viewMode: 'table', // 'table' | 'cards'
      activeTag: null
    };

    // Helper: Extract clan tag from player name e.g. "(BRA)" -> "BRA"
    function extractClanTag(name) {
      const match = name.match(/\(([^)]+)\)/);
      return match ? match[1].trim() : '';
    }

    // Helper: Escape HTML safely
    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    }

    // Helper: Render competition cell lines according to strict visual rule:
    // - If cell contains 🏆: subtle translucent gold background + gold trophy badge on 1º lines
    // - Lines with 2º, 3º, 4º inside the SAME cell keep neutral readable light/slate text (NEVER painted gold)
    // - Cells with '—' stay discreet in muted slate/gray
    function renderCompLines(rawText, compact = false) {
      if (!rawText || rawText.trim() === '—') {
        return `<span class="text-slate-600 font-medium select-none">—</span>`;
      }

      const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
      return `<div class="space-y-1">${lines.map(line => {
        const isChampion = line.includes('🏆');
        if (isChampion) {
          const monthText = line.replace('🏆', '').trim();
          return `
            <div class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-gold-500/20 border border-gold-400/40 text-gold-300 font-bold text-xs shadow-sm">
              <span>🏆</span>
              <span>${escapeHtml(monthText)}</span>
            </div>
          `;
        } else {
          // 2º, 3º or 4º: explicitly neutral light text, never gold
          const posMatch = line.match(/^([234]º)\s*(.*)$/);
          if (posMatch) {
            const pos = posMatch[1];
            const rest = posMatch[2];
            const posBadgeClass = pos === '2º'
              ? 'bg-slate-700/80 text-slate-200 border-slate-600/70'
              : pos === '3º'
              ? 'bg-slate-800/90 text-slate-300 border-slate-700/70'
              : 'bg-slate-800/60 text-slate-400 border-slate-700/50';
            return `
              <div class="flex items-center gap-1.5 text-xs text-slate-200 font-medium">
                <span class="inline-block px-1.5 py-0.2 rounded border text-[11px] font-semibold ${posBadgeClass}">${escapeHtml(pos)}</span>
                <span class="text-slate-300">${escapeHtml(rest)}</span>
              </div>
            `;
          }
          return `<div class="text-xs text-slate-200 font-medium">${escapeHtml(line)}</div>`;
        }
      }).join('')}</div>`;
    }

    // Filter and sort players based on state
    function getFilteredPlayers() {
      const searchNorm = state.search.trim().toLowerCase();

      let filtered = PLAYERS_DATA.filter(player => {
        // Search filter (name or clan tag)
        if (searchNorm) {
          const nameMatch = player.name.toLowerCase().includes(searchNorm);
          if (!nameMatch) return false;
        }

        // Tag chip filter
        if (state.activeTag) {
          const tag = extractClanTag(player.name).toUpperCase();
          if (tag !== state.activeTag.toUpperCase()) return false;
        }

        // Championship filter
        if (state.comp !== 'all') {
          const val = player.comps[state.comp];
          if (!val || val.trim() === '—') return false;
          if (state.onlyChampions && !val.includes('🏆')) return false;
        } else {
          // Only Champions toggle across all comps
          if (state.onlyChampions && player.p1 <= 0) return false;
        }

        return true;
      });

      // Sorting
      filtered.sort((a, b) => {
        if (state.sortBy === 'default') {
          return a.originalIndex - b.originalIndex;
        }
        if (state.sortBy === 'p1') {
          return (b.p1 - a.p1) || (b.p2 - a.p2) || (b.p3 - a.p3) || (b.p4 - a.p4) || (a.originalIndex - b.originalIndex);
        }
        if (state.sortBy === 'total') {
          return (b.total - a.total) || (b.p1 - a.p1) || (b.p2 - a.p2) || (a.originalIndex - b.originalIndex);
        }
        if (state.sortBy === 'p2') {
          return (b.p2 - a.p2) || (b.p1 - a.p1) || (a.originalIndex - b.originalIndex);
        }
        if (state.sortBy === 'p3') {
          return (b.p3 - a.p3) || (b.p1 - a.p1) || (a.originalIndex - b.originalIndex);
        }
        if (state.sortBy === 'p4') {
          return (b.p4 - a.p4) || (b.p1 - a.p1) || (a.originalIndex - b.originalIndex);
        }
        return a.originalIndex - b.originalIndex;
      });

      return filtered;
    }

    // Update UI indicators for sorting, tags, and filter state
    function syncControlsUI(filteredCount) {
      // Results counter
      const resultsEl = document.getElementById('resultsCount');
      resultsEl.innerHTML = `Exibindo <strong class="text-white">${filteredCount}</strong> de ${PLAYERS_DATA.length} jogadores`;

      // Show/hide clear search button
      const clearSearchBtn = document.getElementById('clearSearchBtn');
      if (state.search.trim().length > 0) {
        clearSearchBtn.classList.remove('hidden');
      } else {
        clearSearchBtn.classList.add('hidden');
      }

      // Show/hide reset filters button
      const isDirty = state.search.trim() !== '' || state.comp !== 'all' || state.onlyChampions || state.sortBy !== 'default' || state.activeTag !== null;
      const resetBtn = document.getElementById('resetFiltersBtn');
      if (isDirty) {
        resetBtn.classList.remove('hidden');
      } else {
        resetBtn.classList.add('hidden');
      }

      // Update sort icons in table header
      ['default', 'p1', 'p2', 'p3', 'p4', 'total'].forEach(key => {
        const icon = document.getElementById(`sortIcon-${key}`);
        if (!icon) return;
        if (state.sortBy === key) {
          icon.textContent = key === 'default' ? 'A-Z' : '▼';
          icon.classList.remove('opacity-60');
          icon.classList.add('text-gold-400', 'font-black');
        } else {
          icon.textContent = '↕';
          icon.classList.add('opacity-60');
          icon.classList.remove('text-gold-400', 'font-black');
        }
      });

      // Sync sortSelect dropdown
      document.getElementById('sortSelect').value = state.sortBy;
      const compSelectEl = document.getElementById('compFilter');
      compSelectEl.value = state.comp;
      const activeCompObj = COMPETITIONS.find(c => c.key === state.comp);
      compSelectEl.className = `w-full rounded-xl bg-navy-950 border border-slate-700/80 px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-gold-400 focus:ring-1 focus:ring-gold-400 transition ${activeCompObj ? activeCompObj.titleColor : 'text-slate-100'}`;

      // Sync tag chips
      document.querySelectorAll('.tag-chip').forEach(btn => {
        const tag = btn.getAttribute('data-tag');
        if (state.activeTag === tag) {
          btn.classList.remove('bg-navy-950', 'text-slate-300', 'border-slate-800');
          btn.classList.add('bg-gold-500', 'text-navy-950', 'border-gold-400');
        } else {
          btn.classList.add('bg-navy-950', 'text-slate-300', 'border-slate-800');
          btn.classList.remove('bg-gold-500', 'text-navy-950', 'border-gold-400');
        }
      });

      // Sync top championship stat cards highlight
      document.querySelectorAll('.comp-stat-card').forEach(card => {
        const key = card.getAttribute('data-comp-card');
        if (state.comp === key) {
          card.classList.remove('border-slate-800', 'bg-navy-950/70');
          card.classList.add('border-gold-400', 'bg-navy-800', 'ring-1', 'ring-gold-400/40');
        } else {
          card.classList.add('border-slate-800', 'bg-navy-950/70');
          card.classList.remove('border-gold-400', 'bg-navy-800', 'ring-1', 'ring-gold-400/40');
        }
      });

      // Sync Champions vs All G4 toggle
      const allBtn = document.getElementById('filterAllG4Btn');
      const champBtn = document.getElementById('filterChampionsBtn');
      if (state.onlyChampions) {
        champBtn.classList.add('bg-gold-500', 'text-navy-950');
        champBtn.classList.remove('text-slate-400', 'hover:text-gold-300');
        allBtn.classList.remove('bg-slate-800', 'text-white');
        allBtn.classList.add('text-slate-400', 'hover:text-white');
      } else {
        allBtn.classList.add('bg-slate-800', 'text-white');
        allBtn.classList.remove('text-slate-400', 'hover:text-white');
        champBtn.classList.remove('bg-gold-500', 'text-navy-950');
        champBtn.classList.add('text-slate-400', 'hover:text-gold-300');
      }

      // Highlight selected column in table header
      document.querySelectorAll('th[data-col]').forEach(th => {
        const col = th.getAttribute('data-col');
        if (state.comp !== 'all' && state.comp === col) {
          th.classList.add('bg-gold-500/10');
        } else {
          th.classList.remove('bg-gold-500/10');
        }
      });
    }

    // Main Render Function
    function render() {
      const players = getFilteredPlayers();
      syncControlsUI(players.length);

      const tableSection = document.getElementById('tableViewSection');
      const cardsSection = document.getElementById('cardsViewSection');
      const emptyState = document.getElementById('emptyState');

      if (players.length === 0) {
        tableSection.classList.add('hidden');
        cardsSection.classList.add('hidden');
        emptyState.classList.remove('hidden');
        return;
      }

      emptyState.classList.add('hidden');

      if (state.viewMode === 'table') {
        tableSection.classList.remove('hidden');
        cardsSection.classList.add('hidden');
        renderTable(players);
      } else {
        tableSection.classList.add('hidden');
        cardsSection.classList.remove('hidden');
        renderCards(players);
      }
    }

    // Render Matrix Table Rows
    function renderTable(players) {
      const tbody = document.getElementById('playersTableBody');
      tbody.innerHTML = players.map((player, idx) => {
        const tag = extractClanTag(player.name);
        const isChamp = player.p1 > 0;

        // Build each of the 6 competition cells
        const compCells = COMPETITIONS.map(c => {
          const val = player.comps[c.key];
          const hasTrophy = val && val.includes('🏆');
          const isSelectedCol = state.comp !== 'all' && state.comp === c.key;

          // Rule: Cells containing '🏆' get subtle translucent gold background
          const cellBg = hasTrophy
            ? 'bg-gold-500/[0.08]'
            : isSelectedCol
            ? 'bg-slate-800/40'
            : '';

          return `
            <td class="px-3.5 py-3 align-top border-r last:border-r-0 border-slate-800/70 ${cellBg}">
              ${renderCompLines(val)}
            </td>
          `;
        }).join('');

        return `
          <tr onclick="openPlayerModal(${player.originalIndex})"
            class="group cursor-pointer hover:bg-navy-800/75 transition-colors">
            <!-- Sticky Player Name Column -->
            <td class="sticky left-0 z-10 bg-navy-900 group-hover:bg-navy-800 px-4 py-3 align-top border-r border-slate-800 transition-colors">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <div class="font-bold text-slate-100 group-hover:text-gold-300 transition-colors flex items-center gap-1.5">
                    <span>${escapeHtml(player.name)}</span>
                  </div>
                  <div class="mt-1 flex items-center gap-1.5">
                    ${tag ? `<span class="inline-block px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px] font-bold tracking-wider">${escapeHtml(tag)}</span>` : ''}
                    ${isChamp ? `<span class="inline-block px-1.5 py-0.5 rounded bg-gold-500/15 text-gold-400 text-[10px] font-bold">Campeão</span>` : `<span class="text-[10px] text-slate-500">Top 4</span>`}
                  </div>
                </div>
                <span class="opacity-0 group-hover:opacity-100 text-slate-400 text-xs mt-0.5 transition-opacity" title="Ver detalhes">↗</span>
              </div>
            </td>

            <!-- 1º Lugar -->
            <td class="px-2.5 py-3 text-center align-top bg-gold-500/[0.04]">
              <span class="inline-flex items-center justify-center min-w-[28px] h-7 px-1.5 rounded-lg font-extrabold text-xs ${player.p1 > 0 ? 'bg-gold-500/20 text-gold-300 border border-gold-400/40' : 'text-slate-600'}">
                ${player.p1}
              </span>
            </td>

            <!-- 2º Lugar -->
            <td class="px-2.5 py-3 text-center align-top">
              <span class="inline-flex items-center justify-center min-w-[28px] h-7 px-1.5 rounded-lg font-bold text-xs ${player.p2 > 0 ? 'bg-slate-700/70 text-slate-200 border border-slate-600/60' : 'text-slate-600'}">
                ${player.p2}
              </span>
            </td>

            <!-- 3º Lugar -->
            <td class="px-2.5 py-3 text-center align-top">
              <span class="inline-flex items-center justify-center min-w-[28px] h-7 px-1.5 rounded-lg font-bold text-xs ${player.p3 > 0 ? 'bg-slate-800/90 text-slate-200 border border-slate-700/70' : 'text-slate-600'}">
                ${player.p3}
              </span>
            </td>

            <!-- 4º Lugar -->
            <td class="px-2.5 py-3 text-center align-top">
              <span class="inline-flex items-center justify-center min-w-[28px] h-7 px-1.5 rounded-lg font-bold text-xs ${player.p4 > 0 ? 'bg-slate-800/90 text-slate-300 border border-slate-700/70' : 'text-slate-600'}">
                ${player.p4}
              </span>
            </td>

            <!-- Total G4 -->
            <td class="px-3 py-3 text-center align-top border-r border-slate-800 bg-rose-500/[0.06]">
              <span class="inline-flex items-center justify-center min-w-[32px] h-7 px-2 rounded-lg font-black text-xs bg-rose-500/15 text-rose-300 border border-rose-500/35">
                ${player.total}
              </span>
            </td>

            <!-- 6 Competition Columns -->
            ${compCells}
          </tr>
        `;
      }).join('');
    }

    // Render Player Cards Grid
    function renderCards(players) {
      const container = document.getElementById('cardsViewSection');
      container.innerHTML = players.map(player => {
        const tag = extractClanTag(player.name);
        const isChamp = player.p1 > 0;

        // Only show competitions where player has records (or selected filter)
        const activeComps = COMPETITIONS.filter(c => {
          const val = player.comps[c.key];
          return val && val.trim() !== '—';
        });

        return `
          <article onclick="openPlayerModal(${player.originalIndex})"
            class="group cursor-pointer flex flex-col justify-between rounded-2xl bg-navy-900 hover:bg-navy-850 border ${isChamp ? 'border-gold-500/30 hover:border-gold-400/60' : 'border-slate-800 hover:border-slate-700'} p-5 shadow-lg transition-all">
            <div>
              <!-- Card Header -->
              <div class="flex items-start justify-between gap-3">
                <div>
                  <div class="flex items-center gap-2">
                    ${tag ? `<span class="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 text-[10px] font-extrabold tracking-wider">${escapeHtml(tag)}</span>` : ''}
                    ${isChamp ? `<span class="px-2 py-0.5 rounded-md bg-gold-500/15 text-gold-400 border border-gold-500/30 text-[10px] font-bold">🏆 Campeão</span>` : `<span class="px-2 py-0.5 rounded-md bg-slate-800/60 text-slate-400 text-[10px] font-semibold">Pódio G4</span>`}
                  </div>
                  <h3 class="text-base sm:text-lg font-extrabold text-white group-hover:text-gold-300 transition-colors mt-1.5">
                    ${escapeHtml(player.name)}
                  </h3>
                </div>
                <div class="text-right shrink-0">
                  <div class="text-[10px] font-bold uppercase tracking-wider text-rose-400">Total G4</div>
                  <div class="text-xl font-black text-white">${player.total}</div>
                </div>
              </div>

              <!-- Podium Mini Counters -->
              <div class="grid grid-cols-4 gap-2 my-4 p-2.5 rounded-xl bg-navy-950/80 border border-slate-800/80">
                <div class="text-center">
                  <div class="text-[11px] font-bold text-gold-400">🥇 1º</div>
                  <div class="text-sm font-black ${player.p1 > 0 ? 'text-gold-300' : 'text-slate-600'}">${player.p1}</div>
                </div>
                <div class="text-center border-l border-slate-800">
                  <div class="text-[11px] font-bold text-slate-300">🥈 2º</div>
                  <div class="text-sm font-extrabold ${player.p2 > 0 ? 'text-slate-200' : 'text-slate-600'}">${player.p2}</div>
                </div>
                <div class="text-center border-l border-slate-800">
                  <div class="text-[11px] font-bold text-slate-300">🥉 3º</div>
                  <div class="text-sm font-extrabold ${player.p3 > 0 ? 'text-slate-200' : 'text-slate-600'}">${player.p3}</div>
                </div>
                <div class="text-center border-l border-slate-800">
                  <div class="text-[11px] font-bold text-slate-400">🏅 4º</div>
                  <div class="text-sm font-extrabold ${player.p4 > 0 ? 'text-slate-300' : 'text-slate-600'}">${player.p4}</div>
                </div>
              </div>

              <!-- Active Competitions Breakdown -->
              <div class="space-y-2.5">
                ${activeComps.map(c => {
                  const val = player.comps[c.key];
                  const hasTrophy = val.includes('🏆');
                  return `
                    <div class="rounded-xl p-3 border ${hasTrophy ? 'bg-gold-500/[0.08] border-gold-500/30' : 'bg-navy-950/60 border-slate-800/80'}">
                      <div class="text-[11px] font-extrabold uppercase tracking-wide ${c.titleColor} mb-1.5">
                        ${escapeHtml(c.label)}
                      </div>
                      ${renderCompLines(val)}
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="mt-4 pt-3 border-t border-slate-800/70 flex items-center justify-between text-[11px] text-slate-400 group-hover:text-slate-200">
              <span>${activeComps.length} ${activeComps.length === 1 ? 'competição pontuada' : 'competições pontuadas'}</span>
              <span class="font-semibold text-gold-400">Ver linha do tempo →</span>
            </div>
          </article>
        `;
      }).join('');
    }

    // Open Player Detail Modal
    function openPlayerModal(originalIndex) {
      const player = PLAYERS_DATA[originalIndex];
      if (!player) return;

      const tag = extractClanTag(player.name);
      document.getElementById('modalPlayerTag').textContent = tag ? `CLÃ / TAG: ${tag}` : 'SELEÇÃO BRA';
      document.getElementById('modalPlayerName').textContent = player.name;
      document.getElementById('modalPlayerSubtitle').textContent =
        `${player.p1} ${player.p1 === 1 ? 'título conquistado' : 'títulos conquistados'} • ${player.total} ${player.total === 1 ? 'aparição no Top 4' : 'aparições no Top 4'} até Novembro/2026`;

      // Summary Row
      document.getElementById('modalStatsRow').innerHTML = `
        <div class="rounded-xl bg-gold-500/10 border border-gold-500/30 p-2.5 text-center">
          <div class="text-[11px] font-bold text-gold-400">🥇 1º Lugar</div>
          <div class="text-lg sm:text-xl font-black text-gold-300 mt-0.5">${player.p1}</div>
        </div>
        <div class="rounded-xl bg-slate-800/70 border border-slate-700/70 p-2.5 text-center">
          <div class="text-[11px] font-bold text-slate-300">🥈 2º Lugar</div>
          <div class="text-lg sm:text-xl font-black text-white mt-0.5">${player.p2}</div>
        </div>
        <div class="rounded-xl bg-slate-800/70 border border-slate-700/70 p-2.5 text-center">
          <div class="text-[11px] font-bold text-slate-300">🥉 3º Lugar</div>
          <div class="text-lg sm:text-xl font-black text-white mt-0.5">${player.p3}</div>
        </div>
        <div class="rounded-xl bg-slate-900 border border-slate-800 p-2.5 text-center">
          <div class="text-[11px] font-bold text-slate-400">🏅 4º Lugar</div>
          <div class="text-lg sm:text-xl font-black text-slate-300 mt-0.5">${player.p4}</div>
        </div>
        <div class="rounded-xl bg-rose-500/10 border border-rose-500/35 p-2.5 text-center">
          <div class="text-[11px] font-bold text-rose-400">Total G4</div>
          <div class="text-lg sm:text-xl font-black text-rose-300 mt-0.5">${player.total}</div>
        </div>
      `;

      // Body: All 6 competitions organized clearly
      document.getElementById('modalBody').innerHTML = COMPETITIONS.map(c => {
        const val = player.comps[c.key];
        const isEmpty = !val || val.trim() === '—';
        const hasTrophy = !isEmpty && val.includes('🏆');
        const count = isEmpty ? 0 : val.split('\n').filter(Boolean).length;

        return `
          <div class="rounded-xl p-4 border ${hasTrophy ? 'bg-gold-500/[0.08] border-gold-500/35' : isEmpty ? 'bg-navy-950/40 border-slate-800/60 opacity-70' : 'bg-navy-950/80 border-slate-800'}">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div>
                <h4 class="text-sm font-extrabold uppercase tracking-wide ${c.titleColor}">${escapeHtml(c.label)}</h4>
                <span class="text-[11px] text-slate-400">${escapeHtml(c.editions)} • Critério: ${escapeHtml(c.rule)}</span>
              </div>
              <span class="px-2.5 py-1 rounded-lg text-xs font-bold ${count > 0 ? 'bg-slate-800 text-slate-200' : 'bg-slate-900 text-slate-500'}">
                ${count} ${count === 1 ? 'registro' : 'registros'}
              </span>
            </div>
            <div>
              ${isEmpty ? '<span class="text-xs text-slate-500 italic">Sem pódios registrados nesta competição.</span>' : renderCompLines(val)}
            </div>
          </div>
        `;
      }).join('');

      const modal = document.getElementById('playerModal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      document.body.style.overflow = 'hidden';
    }

    function closePlayerModal() {
      const modal = document.getElementById('playerModal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      document.body.style.overflow = '';
    }

    // State Mutators
    function setSort(sortKey) {
      state.sortBy = sortKey;
      render();
    }

    function quickFilterComp(compKey) {
      state.comp = (state.comp === compKey) ? 'all' : compKey;
      render();
    }

    function resetAllFilters() {
      state.search = '';
      state.comp = 'all';
      state.onlyChampions = false;
      state.sortBy = 'p1';
      state.activeTag = null;
      document.getElementById('searchInput').value = '';
      render();
    }

    // Event Listeners Setup
    function setupApp() {
      const searchInput = document.getElementById('searchInput');
      const clearSearchBtn = document.getElementById('clearSearchBtn');
      const compFilter = document.getElementById('compFilter');
      const sortSelect = document.getElementById('sortSelect');
      const viewTableBtn = document.getElementById('viewTableBtn');
      const viewCardsBtn = document.getElementById('viewCardsBtn');
      const filterAllG4Btn = document.getElementById('filterAllG4Btn');
      const filterChampionsBtn = document.getElementById('filterChampionsBtn');
      const resetFiltersBtn = document.getElementById('resetFiltersBtn');
      const closeModalBtn = document.getElementById('closeModalBtn');
      const playerModal = document.getElementById('playerModal');

      searchInput.addEventListener('input', (e) => {
        state.search = e.target.value;
        render();
      });

      clearSearchBtn.addEventListener('click', () => {
        state.search = '';
        searchInput.value = '';
        searchInput.focus();
        render();
      });

      compFilter.addEventListener('change', (e) => {
        state.comp = e.target.value;
        render();
      });

      sortSelect.addEventListener('change', (e) => {
        state.sortBy = e.target.value;
        render();
      });

      viewTableBtn.addEventListener('click', () => {
        state.viewMode = 'table';
        viewTableBtn.classList.add('bg-gold-500', 'text-navy-950', 'shadow');
        viewTableBtn.classList.remove('text-slate-400', 'hover:text-white');
        viewCardsBtn.classList.remove('bg-gold-500', 'text-navy-950', 'shadow');
        viewCardsBtn.classList.add('text-slate-400', 'hover:text-white');
        render();
      });

      viewCardsBtn.addEventListener('click', () => {
        state.viewMode = 'cards';
        viewCardsBtn.classList.add('bg-gold-500', 'text-navy-950', 'shadow');
        viewCardsBtn.classList.remove('text-slate-400', 'hover:text-white');
        viewTableBtn.classList.remove('bg-gold-500', 'text-navy-950', 'shadow');
        viewTableBtn.classList.add('text-slate-400', 'hover:text-white');
        render();
      });

      filterAllG4Btn.addEventListener('click', () => {
        state.onlyChampions = false;
        render();
      });

      filterChampionsBtn.addEventListener('click', () => {
        state.onlyChampions = true;
        render();
      });

      document.querySelectorAll('.tag-chip').forEach(btn => {
        btn.addEventListener('click', () => {
          const tag = btn.getAttribute('data-tag');
          state.activeTag = (state.activeTag === tag) ? null : tag;
          render();
        });
      });

      resetFiltersBtn.addEventListener('click', resetAllFilters);
      closeModalBtn.addEventListener('click', closePlayerModal);

      playerModal.addEventListener('click', (e) => {
        if (e.target === playerModal) {
          closePlayerModal();
        }
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !playerModal.classList.contains('hidden')) {
          closePlayerModal();
        }
      });

      // Initial render
      render();
    }

async function loadHistoricoData() {
  try {
    const response = await fetch(`config/historico.json?v=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data.players) || !Array.isArray(data.competitions)) throw new Error('Formato inválido');
    PLAYERS_DATA = data.players.map((player, idx) => ({ ...player, originalIndex: idx }));
    COMPETITIONS = data.competitions;
    const updateEl = document.getElementById('historicoUpdateLabel');
    if (updateEl && data.updateLabel) updateEl.textContent = data.updateLabel;
    const totalEl = document.getElementById('historicoTotalEditions');
    if (totalEl && Number.isFinite(data.summary?.totalEditions)) totalEl.textContent = data.summary.totalEditions;
    const g4El = document.getElementById('historicoG4Records');
    if (g4El && Number.isFinite(data.summary?.g4Records)) g4El.textContent = data.summary.g4Records;
    setupApp();
  } catch (error) {
    console.error(error);
    const host = document.querySelector('.max-w-\\[1600px\\]');
    if (host) host.insertAdjacentHTML('afterbegin', '<div class="mb-4 rounded-xl border border-rose-500/50 bg-rose-500/10 p-4 text-sm text-rose-300">Não foi possível carregar config/historico.json.</div>');
  }
}
document.addEventListener('DOMContentLoaded', loadHistoricoData);

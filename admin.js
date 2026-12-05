(function () {
  let state = {
    brands: [],
    links: [],
    logs: [],
    settings: {}
  };

  const loginView = document.getElementById('loginView');
  const appView = document.getElementById('appView');
  const toastEl = document.getElementById('toast');

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.style.display = 'block';
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => {
      toastEl.style.display = 'none';
    }, 3000);
  }

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || ('HTTP ' + res.status));
    }
    return data;
  }

  async function loadDashboard() {
    try {
      const data = await api('/api/admin/dashboard');
      state = data;
      loginView.style.display = 'none';
      appView.style.display = 'block';
      renderAll();
    } catch (e) {
      loginView.style.display = 'block';
      appView.style.display = 'none';
    }
  }

  function renderAll() {
    document.getElementById('statBrands').textContent = state.brands.length;
    document.getElementById('statLinks').textContent = state.links.length;
    const totalClicks = state.links.reduce((sum, l) => sum + (l.clicks || 0), 0);
    document.getElementById('statClicks').textContent = totalClicks;
    document.getElementById('statSearches').textContent = state.logs.length;

    renderBrands();
    renderBulkSelect();
    renderLogs();
    renderSettings();
  }

  function renderBrands() {
    const filter = (document.getElementById('filterBrandsInput').value || '').trim().toLowerCase();
    const container = document.getElementById('brandsContainer');
    const filtered = state.brands.filter(b => {
      if (!filter) return true;
      return b.name.toLowerCase().includes(filter) ||
        (b.keywords || []).some(k => k.toLowerCase().includes(filter));
    });

    if (filtered.length === 0) {
      container.innerHTML = '<p style="color:#666;">Belum ada brand atau keyword yang sesuai filter.</p>';
      return;
    }

    container.innerHTML = filtered.map(b => {
      const brandLinks = state.links
        .filter(l => l.brandId === b.id)
        .sort((a, c) => (a.sortOrder || 0) - (c.sortOrder || 0));

      const kwBadges = (b.keywords || []).map(k =>
        `<a class="badge keyword" href="/?k=${encodeURIComponent(k)}" target="_blank" title="Tes hasil pencarian">${esc(k)}</a>`
      ).join(' ');

      const rows = brandLinks.length === 0
        ? `<tr><td colspan="6" style="color:#777; text-align:center;">Belum ada link yang ditanam untuk brand ini.</td></tr>`
        : brandLinks.map((l, idx) => `
          <tr>
            <td><strong>#${l.sortOrder || (idx + 1)}</strong></td>
            <td>
              <div><strong>${esc(l.displayDomain)}</strong></div>
              <div class="url-cell"><a href="${esc(l.url)}" target="_blank" rel="noopener" style="color:#5989f5;text-decoration:none;">${esc(l.url)}</a></div>
            </td>
            <td>
              <div style="font-weight:bold; color:#222;">${esc(l.title)}</div>
              <div style="font-size:0.8rem; color:#555; margin-top:3px;">${esc(l.description)}</div>
            </td>
            <td>${l.active ? '<span class="badge active">Aktif</span>' : '<span class="badge inactive">Nonaktif</span>'}</td>
            <td><strong>${l.clicks || 0}</strong></td>
            <td style="white-space:nowrap;">
              <button class="soft-btn sm blue" onclick="openEditLink('${esc(l.id)}')">Ganti / Edit</button>
              <button class="soft-btn sm danger" onclick="deleteLink('${esc(l.id)}')">Hapus</button>
            </td>
          </tr>
        `).join('');

      return `
        <div class="brand-card">
          <div class="brand-header">
            <div class="brand-title-group">
              <strong style="font-size:1.05rem;">${esc(b.name)}</strong>
              ${b.active ? '<span class="badge active">Aktif</span>' : '<span class="badge inactive">Nonaktif</span>'}
              <span>Keyword:</span> ${kwBadges}
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button class="soft-btn sm primary" onclick="openAddLink('${esc(b.id)}')">+ Tanam Link</button>
              <button class="soft-btn sm" onclick="openEditBrand('${esc(b.id)}')">Edit Brand</button>
              <button class="soft-btn sm danger" onclick="deleteBrand('${esc(b.id)}')">Hapus Brand</button>
            </div>
          </div>
          <table class="links-table">
            <thead>
              <tr>
                <th>Urutan</th>
                <th>Link yang Ditanam</th>
                <th>Judul &amp; Deskripsi</th>
                <th>Status</th>
                <th>Klik</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    }).join('');
  }

  function renderBulkSelect() {
    const sel = document.getElementById('bulkBrandFilter');
    const prev = sel.value;
    sel.innerHTML = '<option value="">Semua Brand</option>' +
      state.brands.map(b => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('');
    sel.value = prev;
  }

  function renderLogs() {
    const body = document.getElementById('logsTableBody');
    const logs = [...state.logs].reverse().slice(0, 100);
    if (logs.length === 0) {
      body.innerHTML = '<tr><td colspan="4" style="color:#777; text-align:center;">Belum ada riwayat pencarian.</td></tr>';
      return;
    }
    body.innerHTML = logs.map(log => `
      <tr>
        <td style="white-space:nowrap; font-size:0.8rem; color:#666;">${esc(log.timestamp)}</td>
        <td><strong>${esc(log.keyword)}</strong></td>
        <td>${log.matched ? '<span class="badge active">Ditemukan</span>' : '<span class="badge inactive">Tidak Ada</span>'}</td>
        <td>
          <a class="soft-btn sm" href="/?k=${encodeURIComponent(log.keyword)}" target="_blank">Cek</a>
          ${!log.matched ? `<button class="soft-btn sm primary" onclick="quickCreateFromLog('${esc(log.keyword)}')">+ Tanam Link</button>` : ''}
        </td>
      </tr>
    `).join('');
  }

  function renderSettings() {
    const s = state.settings || {};
    document.getElementById('setSiteTitle').value = s.siteTitle || 'PintuLink.id';
    document.getElementById('setShowWarning').value = String(s.showWarning !== false);
    document.getElementById('setWarningText').value = s.warningText || '';
    document.getElementById('setNotFoundMode').value = s.notFoundMode || 'empty';
    document.getElementById('setFallbackKeyword').value = s.fallbackKeyword || '';
    document.getElementById('accUsername').value = s.adminUsername || 'admin';
  }

  // Tab switching
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach(p => p.style.display = 'none');
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).style.display = 'block';
    });
  });

  document.getElementById('filterBrandsInput').addEventListener('input', renderBrands);

  // Login / Logout
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('loginError');
    errEl.style.display = 'none';
    try {
      await api('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({
          username: document.getElementById('loginUser').value.trim(),
          password: document.getElementById('loginPass').value
        })
      });
      await loadDashboard();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.style.display = 'block';
    }
  });

  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await api('/api/admin/logout', { method: 'POST' });
    loginView.style.display = 'block';
    appView.style.display = 'none';
  });

  // Add Brand
  document.getElementById('addBrandForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/admin/brands', {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('newBrandName').value.trim(),
          keywords: document.getElementById('newBrandKeywords').value.split(',').map(x => x.trim()).filter(Boolean),
          active: document.getElementById('newBrandActive').value === 'true'
        })
      });
      e.target.reset();
      showToast('Brand & keyword berhasil ditambahkan!');
      await loadDashboard();
    } catch (err) {
      showToast('Error: ' + err.message);
    }
  });

  // Modals
  const linkModal = document.getElementById('linkModal');
  const brandModal = document.getElementById('brandModal');

  window.openAddLink = function (brandId) {
    const count = state.links.filter(l => l.brandId === brandId).length;
    document.getElementById('linkModalTitle').textContent = 'Tanam Link Brand Baru';
    document.getElementById('linkId').value = '';
    document.getElementById('linkBrandId').value = brandId;
    document.getElementById('linkUrl').value = '';
    document.getElementById('linkDisplayDomain').value = '';
    document.getElementById('linkSortOrder').value = count + 1;
    document.getElementById('linkTitle').value = '';
    document.getElementById('linkDescription').value = '';
    document.getElementById('linkActive').value = 'true';
    linkModal.classList.add('open');
  };

  window.openEditLink = function (linkId) {
    const l = state.links.find(x => x.id === linkId);
    if (!l) return;
    document.getElementById('linkModalTitle').textContent = 'Ganti / Edit Link Tertanam';
    document.getElementById('linkId').value = l.id;
    document.getElementById('linkBrandId').value = l.brandId;
    document.getElementById('linkUrl').value = l.url;
    document.getElementById('linkDisplayDomain').value = l.displayDomain;
    document.getElementById('linkSortOrder').value = l.sortOrder || 1;
    document.getElementById('linkTitle').value = l.title;
    document.getElementById('linkDescription').value = l.description;
    document.getElementById('linkActive').value = String(l.active);
    linkModal.classList.add('open');
  };

  document.getElementById('closeLinkModalBtn').addEventListener('click', () => linkModal.classList.remove('open'));
  document.getElementById('closeBrandModalBtn').addEventListener('click', () => brandModal.classList.remove('open'));

  document.getElementById('linkForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('linkId').value;
    const payload = {
      brandId: document.getElementById('linkBrandId').value,
      url: document.getElementById('linkUrl').value.trim(),
      displayDomain: document.getElementById('linkDisplayDomain').value.trim(),
      sortOrder: parseInt(document.getElementById('linkSortOrder').value, 10) || 1,
      title: document.getElementById('linkTitle').value.trim(),
      description: document.getElementById('linkDescription').value.trim(),
      active: document.getElementById('linkActive').value === 'true'
    };
    try {
      if (id) {
        await api('/api/admin/links/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(payload) });
        showToast('Link berhasil diperbarui!');
      } else {
        await api('/api/admin/links', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Link berhasil ditanam!');
      }
      linkModal.classList.remove('open');
      await loadDashboard();
    } catch (err) {
      showToast('Error: ' + err.message);
    }
  });

  window.deleteLink = async function (linkId) {
    if (!confirm('Hapus link yang ditanam ini?')) return;
    try {
      await api('/api/admin/links/' + encodeURIComponent(linkId), { method: 'DELETE' });
      showToast('Link dihapus.');
      await loadDashboard();
    } catch (err) {
      showToast('Error: ' + err.message);
    }
  };

  window.openEditBrand = function (brandId) {
    const b = state.brands.find(x => x.id === brandId);
    if (!b) return;
    document.getElementById('editBrandId').value = b.id;
    document.getElementById('editBrandName').value = b.name;
    document.getElementById('editBrandKeywords').value = (b.keywords || []).join(', ');
    document.getElementById('editBrandActive').value = String(b.active);
    brandModal.classList.add('open');
  };

  document.getElementById('editBrandForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('editBrandId').value;
    try {
      await api('/api/admin/brands/' + encodeURIComponent(id), {
        method: 'PUT',
        body: JSON.stringify({
          name: document.getElementById('editBrandName').value.trim(),
          keywords: document.getElementById('editBrandKeywords').value.split(',').map(x => x.trim()).filter(Boolean),
          active: document.getElementById('editBrandActive').value === 'true'
        })
      });
      brandModal.classList.remove('open');
      showToast('Brand diperbarui!');
      await loadDashboard();
    } catch (err) {
      showToast('Error: ' + err.message);
    }
  });

  window.deleteBrand = async function (brandId) {
    if (!confirm('Hapus brand beserta semua link yang ditanam di dalamnya?')) return;
    try {
      await api('/api/admin/brands/' + encodeURIComponent(brandId), { method: 'DELETE' });
      showToast('Brand dihapus.');
      await loadDashboard();
    } catch (err) {
      showToast('Error: ' + err.message);
    }
  };

  window.quickCreateFromLog = function (kw) {
    document.querySelector('[data-tab="tab-brands"]').click();
    document.getElementById('newBrandName').value = kw;
    document.getElementById('newBrandKeywords').value = kw;
    document.getElementById('newBrandName').focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Bulk Replace
  document.getElementById('bulkReplaceForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await api('/api/admin/bulk-replace', {
        method: 'POST',
        body: JSON.stringify({
          oldText: document.getElementById('bulkOldText').value.trim(),
          newText: document.getElementById('bulkNewText').value.trim(),
          brandId: document.getElementById('bulkBrandFilter').value
        })
      });
      showToast('Berhasil mengganti ' + (res.updatedCount || 0) + ' link!');
      await loadDashboard();
    } catch (err) {
      showToast('Error: ' + err.message);
    }
  });

  // Clear logs
  document.getElementById('clearLogsBtn').addEventListener('click', async () => {
    await api('/api/admin/logs', { method: 'DELETE' });
    showToast('Log pencarian dibersihkan.');
    await loadDashboard();
  });

  // Save Settings
  document.getElementById('settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          siteTitle: document.getElementById('setSiteTitle').value.trim(),
          showWarning: document.getElementById('setShowWarning').value === 'true',
          warningText: document.getElementById('setWarningText').value.trim(),
          notFoundMode: document.getElementById('setNotFoundMode').value,
          fallbackKeyword: document.getElementById('setFallbackKeyword').value.trim()
        })
      });
      showToast('Pengaturan server disimpan!');
      await loadDashboard();
    } catch (err) {
      showToast('Error: ' + err.message);
    }
  });

  // Update Account
  document.getElementById('accountForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/admin/account', {
        method: 'PUT',
        body: JSON.stringify({
          username: document.getElementById('accUsername').value.trim(),
          password: document.getElementById('accPassword').value
        })
      });
      document.getElementById('accPassword').value = '';
      showToast('Akun admin diperbarui!');
    } catch (err) {
      showToast('Error: ' + err.message);
    }
  });

  loadDashboard();
})();

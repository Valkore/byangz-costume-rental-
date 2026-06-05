/* ══════════════════════════════════════════════
   BYANGZ COSTUME RENTAL — app.js
   Pure vanilla JS. No frameworks.
   ══════════════════════════════════════════════ */
 
"use strict";
 
// ── Constants ────────────────────────────────────────────────────────────
const ADMIN_CODE = "BYANGZ2026";
const SIZES      = ["XS", "S", "M", "L", "XL", "XXL"];
const CATEGORIES = ["Halloween", "Fantasy", "Cultural", "Historical", "Superhero", "Anime", "Other"];
 
const NAV_ITEMS = [
  { key: "dashboard",      label: "Dashboard",      icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" },
  { key: "costume-list",   label: "Costume List",   icon: "M4 6h16M4 10h16M4 14h16M4 18h16" },
  { key: "add-costume",    label: "Add Costume",    icon: "M12 4v16m8-8H4" },
  { key: "borrow-rent",    label: "Borrow / Rent",  icon: "M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" },
  { key: "return-costume", label: "Return Costume", icon: "M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" },
  { key: "availability",   label: "Availability",   icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" },
];
 
// ── Store (fully API-backed) ───────────────────────────────────────────────
const store = {
  costumes: [],
  rented:   [],
  history:  [],

  // ── Costumes ──────────────────────────────────────────────────────────────

  async fetchCostumes() {
    try {
      const res = await fetch('/api/costumes');
      if (!res.ok) throw new Error("Failed to fetch costumes");
      this.costumes = await res.json();
    } catch (err) {
      console.error(err);
      showToast("Could not load costumes from database.", "error");
    }
  },

  async addCostume(data) {
    try {
      const res = await fetch('/api/costumes', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to add costume");
      const created = await res.json();
      this.costumes.push(created);
      return created;
    } catch (err) {
      console.error(err);
      showToast("Failed to add costume.", "error");
    }
  },

  async updateCostume(id, updates) {
    try {
      const res = await fetch(`/api/costumes/${id}`, {
        method:  'PUT',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(updates),
      });
      if (!res.ok) throw new Error("Failed to update costume");
      const updated = await res.json();
      const idx = this.costumes.findIndex(c => c._id === id);
      if (idx !== -1) this.costumes[idx] = updated;
    } catch (err) {
      console.error(err);
      showToast("Failed to update costume.", "error");
    }
  },

  async deleteCostume(id) {
    try {
      const res = await fetch(`/api/costumes/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error("Failed to delete costume");
      this.costumes = this.costumes.filter(c => c._id !== id);
    } catch (err) {
      console.error(err);
      showToast("Failed to delete costume.", "error");
    }
  },

  // ── Rentals ───────────────────────────────────────────────────────────────

  async fetchRentals() {
    try {
      const res = await fetch('/api/rentals');
      if (!res.ok) throw new Error("Failed to fetch rentals");
      this.rented = await res.json();
    } catch (err) {
      console.error(err);
      showToast("Could not load rentals from database.", "error");
    }
  },

  async fetchHistory() {
    try {
      const res = await fetch('/api/rentals/history');
      if (!res.ok) throw new Error("Failed to fetch history");
      this.history = await res.json();
    } catch (err) {
      console.error(err);
      showToast("Could not load return history.", "error");
    }
  },

  async addRental(data) {
    try {
      const res = await fetch('/api/rentals', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create rental");
      const rental = await res.json();
      this.rented.push(rental);
      // Sync costume status in local array
      const ci = this.costumes.findIndex(c => c.costume_name === data.costume_name);
      if (ci !== -1) this.costumes[ci].status = "Rented";
      return rental;
    } catch (err) {
      console.error(err);
      showToast("Failed to save rental.", "error");
    }
  },

  async returnCostume(rentalId) {
    try {
      const res = await fetch(`/api/rentals/${rentalId}/return`, { method: 'PUT' });
      if (!res.ok) throw new Error("Failed to process return");
      const returned = await res.json();
      // Move from rented → history in local arrays
      this.rented  = this.rented.filter(r => r._id !== rentalId);
      this.history.push(returned);
      // Sync costume status in local array
      const ci = this.costumes.findIndex(c => c.costume_name === returned.costume_name);
      if (ci !== -1) this.costumes[ci].status = "Available";
    } catch (err) {
      console.error(err);
      showToast("Failed to process return.", "error");
    }
  },

  async clearHistory() {
    try {
      const res = await fetch('/api/rentals/history', { method: 'DELETE' });
      if (!res.ok) throw new Error("Failed to clear history");
      this.history = [];
    } catch (err) {
      console.error(err);
      showToast("Failed to clear history.", "error");
    }
  },
};
 
// ── App State ─────────────────────────────────────────────────────────────
let currentPage    = "dashboard";
let authMode       = "login";   // "login" | "register" | "app"
let toastTimer     = null;
 
// Page-local state (reset on each render)
let costumeListState = { search: "", filter: "All", editRow: null, editData: {} };
let returnState      = { selectedId: null };
 
// ── Helpers ──────────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);
 
function svgIcon(path, size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="${path}"/>
  </svg>`;
}
 
function badge(text, color = "blue") {
  const map = { Available: "green", Rented: "amber", Paid: "green", "Not Paid": "red" };
  const cls = map[text] || color;
  return `<span class="badge badge--${cls}">${text}</span>`;
}
 
function today() {
  return new Date().toISOString().split("T")[0];
}
 
// ── Toast ─────────────────────────────────────────────────────────────────
function showToast(message, type = "success") {
  const el = $("toast");
  el.className = `toast toast--${type}`;
  $("toast-icon").textContent  = type === "success" ? "✓" : type === "error" ? "✕" : "ℹ";
  $("toast-message").textContent = message;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 3000);
}
 
// ── Modal ─────────────────────────────────────────────────────────────────
function openModal(title, bodyHTML, wide = false) {
  $("modal-title").textContent = title;
  $("modal-body").innerHTML    = bodyHTML;
  $("modal-box").className     = wide ? "modal modal--wide" : "modal";
  $("modal-overlay").classList.remove("hidden");
}
function closeModal() {
  $("modal-overlay").classList.add("hidden");
  $("modal-body").innerHTML = "";
}
$("modal-close").addEventListener("click", closeModal);
$("modal-overlay").addEventListener("click", e => { if (e.target === $("modal-overlay")) closeModal(); });
 
// ── Auth Helpers ──────────────────────────────────────────────────────────
function getUsers() {
  return JSON.parse(localStorage.getItem("byangz_users") || '[{"email":"admin@byangz.com","password":"admin123"}]');
}
function saveUsers(users) {
  localStorage.setItem("byangz_users", JSON.stringify(users));
}
 
// ── Auth Screen ───────────────────────────────────────────────────────────
function renderAuth(mode) {
  authMode = mode;
 
  $("auth-form-title").textContent    = mode === "login" ? "Welcome back" : "Create Account";
  $("auth-form-subtitle").textContent = mode === "login" ? "Sign in to your admin account" : "Register a new admin account";
  $("auth-error").classList.add("hidden");
  $("auth-error").textContent = "";
 
  // Toggle register-only fields
  ["field-reg-code", "field-confirm-pass"].forEach(id => {
    $(id).classList.toggle("hidden", mode !== "register");
  });
 
  $("auth-demo").classList.toggle("hidden", mode !== "login");
  $("auth-submit-btn").textContent = mode === "login" ? "Sign In" : "Create Account";
  $("auth-toggle-text").textContent = mode === "login" ? "Don't have an account?" : "Already have an account?";
  $("auth-toggle-link").textContent  = mode === "login" ? "Register" : "Sign In";
 
  // Clear inputs
  ["input-email", "input-pass", "input-confirm-pass", "input-reg-code"].forEach(id => {
    $(id).value = "";
  });
}
 
function showAuthError(msg) {
  const el = $("auth-error");
  el.textContent = msg;
  el.classList.remove("hidden");
}
 
$("auth-submit-btn").addEventListener("click", () => {
  if (authMode === "login") handleLogin();
  else handleRegister();
});
 
// Allow Enter key on inputs
["input-email", "input-pass"].forEach(id => {
  $(id).addEventListener("keydown", e => {
    if (e.key === "Enter") authMode === "login" ? handleLogin() : handleRegister();
  });
});
["input-confirm-pass", "input-reg-code"].forEach(id => {
  $(id).addEventListener("keydown", e => {
    if (e.key === "Enter" && authMode === "register") handleRegister();
  });
});
 
$("auth-toggle-link").addEventListener("click", () => {
  renderAuth(authMode === "login" ? "register" : "login");
});
 
async function handleLogin() { // <-- Notice the added 'async'
  const email = $("input-email").value.trim();
  const pass  = $("input-pass").value;
  if (!email || !pass) { showToast("Please enter both email and password."); return; }
  const users = getUsers();
  const found = users.find(u => u.email === email && u.password === pass);
  if (found) {
    $("auth-screen").classList.add("hidden");
    $("app-screen").classList.remove("hidden");
    authMode = "app";
    
    // Load all data from MongoDB before rendering
    await Promise.all([
      store.fetchCostumes(),
      store.fetchRentals(),
      store.fetchHistory(),
    ]);

    buildSidebar();
    navigateTo("dashboard");
  } else {
    showAuthError("Invalid email or password.");
  }
}
 
function handleRegister() {
  const email       = $("input-email").value.trim();
  const pass        = $("input-pass").value;
  const confirmPass = $("input-confirm-pass").value;
  const regCode     = $("input-reg-code").value.trim();
 
  if (!email || !pass || !confirmPass) { showAuthError("Please fill in all fields."); return; }
  if (regCode !== ADMIN_CODE) { showAuthError("Invalid admin code! Access denied."); return; }
  if (pass !== confirmPass)   { showAuthError("Passwords do not match."); return; }
 
  const users = getUsers();
  if (users.find(u => u.email === email)) { showAuthError("Email already registered."); return; }
  saveUsers([...users, { email, password: pass }]);
  renderAuth("login");
  showToast("Registration successful! Please log in.", "success");
}
 
// ── Sidebar ───────────────────────────────────────────────────────────────
function buildSidebar() {
  const nav = $("sidebar-nav");
  nav.innerHTML = NAV_ITEMS.map(item => `
    <button class="nav-btn" data-page="${item.key}" id="nav-${item.key}">
      ${svgIcon(item.icon)}
      ${item.label}
    </button>
  `).join("");
 
  nav.addEventListener("click", e => {
    const btn = e.target.closest(".nav-btn");
    if (btn) navigateTo(btn.dataset.page);
  });
}
 
function updateSidebarActive() {
  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.page === currentPage);
  });
}
 
$("logout-btn").addEventListener("click", () => {
  $("app-screen").classList.add("hidden");
  $("auth-screen").classList.remove("hidden");
  renderAuth("login");
});
 
// ── Navigation ────────────────────────────────────────────────────────────
function navigateTo(page) {
  currentPage = page;
  updateSidebarActive();
 
  // Reset page-local state when switching away
  if (page !== "costume-list") {
    costumeListState = { search: "", filter: "All", editRow: null, editData: {} };
  }
  if (page !== "return-costume") {
    returnState = { selectedId: null };
  }
 
  const content = $("main-content");
  content.innerHTML = "";
 
  const renderers = {
    "dashboard":      renderDashboard,
    "costume-list":   renderCostumeList,
    "add-costume":    renderAddCostume,
    "borrow-rent":    renderBorrowRent,
    "return-costume": renderReturnCostume,
    "availability":   renderAvailability,
  };
  (renderers[page] || renderDashboard)();
}
 
// ════════════════════════════════════════════════
// PAGE: DASHBOARD
// ════════════════════════════════════════════════
function renderDashboard() {
  const total     = store.costumes.length;
  const available = store.costumes.filter(c => c.status === "Available").length;
  const rented    = store.costumes.filter(c => c.status === "Rented").length;
  const returned  = store.history.length;
 
  const rentedHTML = store.rented.length === 0
    ? `<p class="td-muted" style="font-size:14px">No active rentals.</p>`
    : store.rented.slice(0, 5).map(r => `
        <div class="rental-item">
          <div>
            <div class="rental-item__name">${r.costumer_name}</div>
            <div class="rental-item__sub">${r.costume_name} · Due ${r.return_date}</div>
          </div>
          ${badge(r.paid_status)}
        </div>
      `).join("") + (store.rented.length > 5
        ? `<div class="view-all" data-goto="return-costume">View all ${store.rented.length} rentals →</div>` : "");
 
  const quickActions = [
    { label: "Add New Costume",  page: "add-costume",    cls: "primary", icon: "M12 4v16m8-8H4" },
    { label: "Process a Rental", page: "borrow-rent",    cls: "gold",    icon: "M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" },
    { label: "Return a Costume", page: "return-costume", cls: "success", icon: "M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" },
    { label: "View Availability",page: "availability",   cls: "ghost",   icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" },
  ];
 
  $("main-content").innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Dashboard</h1>
      <p class="page-subtitle">Welcome back, Admin. Here's today's overview.</p>
    </div>
 
    <div class="stat-grid">
      <div class="stat-card stat-card--blue">
        <div class="stat-card__label">Total Costumes</div>
        <div class="stat-card__value">${total}</div>
      </div>
      <div class="stat-card stat-card--green">
        <div class="stat-card__label">Available</div>
        <div class="stat-card__value">${available}</div>
      </div>
      <div class="stat-card stat-card--gold">
        <div class="stat-card__label">Currently Rented</div>
        <div class="stat-card__value">${rented}</div>
      </div>
      <div class="stat-card stat-card--purple">
        <div class="stat-card__label">Total Returned</div>
        <div class="stat-card__value">${returned}</div>
      </div>
    </div>
 
    <div class="two-col">
      <div class="card card--pad">
        <h3 style="font-family:'Playfair Display',serif;font-size:18px;color:#0a1628;margin:0 0 18px;font-weight:700">Active Rentals</h3>
        ${rentedHTML}
      </div>
      <div class="card card--pad">
        <h3 style="font-family:'Playfair Display',serif;font-size:18px;color:#0a1628;margin:0 0 18px;font-weight:700">Quick Actions</h3>
        <div class="flex-col">
          ${quickActions.map(a => `
            <button class="quick-action-btn quick-action-btn--${a.cls}" data-goto="${a.page}">
              ${svgIcon(a.icon)}
              ${a.label}
            </button>
          `).join("")}
        </div>
      </div>
    </div>
  `;
 
  // Event delegation for navigation links
  $("main-content").addEventListener("click", e => {
    const el = e.target.closest("[data-goto]");
    if (el) navigateTo(el.dataset.goto);
  });
}
 
// ════════════════════════════════════════════════
// PAGE: COSTUME LIST
// ════════════════════════════════════════════════
function renderCostumeList(isSearching = false) {
  const { search, filter } = costumeListState;
 
  // 1. If we are NOT in the middle of typing a search, force-render the entire layout structure.
  // This completely eliminates your application navigation login/tab lock bugs.
  if (!isSearching) {
    $("main-content").innerHTML = `
      <div class="page-header--row">
        <div>
          <h1 class="page-title">Costume List</h1>
          <p class="page-subtitle">${store.costumes.length} costumes in inventory</p>
        </div>
      </div>
   
      <div class="filter-bar">
        <input class="filter-bar__search" id="list-search" placeholder="Search costumes..." value="${search}"/>
        ${["All", "Available", "Rented"].map(f =>
          `<button class="filter-btn ${filter === f ? "active" : ""}" data-filter="${f}">${f}</button>`
        ).join("")}
      </div>
   
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              ${["Costume Name","Category","Size","Color","Qty","Price (₱)","Status","Actions"]
                .map(h => `<th>${h}</th>`).join("")}
            </tr>
          </thead>
          <tbody id="costume-tbody"></tbody>
        </table>
      </div>
    `;

    // Re-bind fresh event listeners to the structural elements
    
    // Search input listener: Passes true to skip breaking your input element focus state
    $("list-search").addEventListener("input", e => {
      costumeListState.search = e.target.value;
      renderCostumeList(true); // <--- Triggers ONLY row updates, preventing the 1-letter bug!
    });
   
    // Filter buttons execution handlers
    $("main-content").querySelectorAll(".filter-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        costumeListState.filter = btn.dataset.filter;
        renderCostumeList(); // Complete layout refresh to update button active classes cleanly
      });
    });
   
    // Table Action Delegations
    $("costume-tbody").addEventListener("click", async e =>  {
      const editBtn   = e.target.closest("[data-edit-id]");
      const deleteBtn = e.target.closest("[data-delete-id]");
      const saveBtn   = e.target.closest("#save-edit-btn");
      const cancelBtn = e.target.closest("#cancel-edit-btn");
   
      if (editBtn) {
        const c = store.costumes.find(x => x._id === editBtn.dataset.editId);
        costumeListState.editRow = c._id;
        costumeListState.editData = { ...c };
        renderCostumeList();
      }
      if (deleteBtn) {
        const id = deleteBtn.dataset.deleteId;
        const c  = store.costumes.find(x => x._id === id);
        if (c.status === "Rented") { showToast("Cannot delete a currently rented costume.", "error"); return; }
        openModal("Confirm Delete", `
          <p class="modal__text">Are you sure you want to delete this costume? This cannot be undone.</p>
          <div class="modal__actions">
            <button class="btn btn--ghost" id="modal-cancel">Cancel</button>
            <button class="btn btn--danger" id="modal-confirm">Delete</button>
          </div>
        `);
        $("modal-cancel").addEventListener("click", closeModal);
        $("modal-confirm").addEventListener("click", async () => { // <-- added async
            await store.deleteCostume(id); // <-- added await
            closeModal();
            showToast("Costume deleted.", "success");
            renderCostumeList();
          });
      }
      if (saveBtn) {
        const inputs = document.querySelectorAll("[data-field]");
        inputs.forEach(inp => {
          costumeListState.editData[inp.dataset.field] = inp.value;
        });
        const d = costumeListState.editData;
        await store.updateCostume(costumeListState.editRow, {
            ...d,
            rental_price: Number(d.rental_price),
            quantity: Number(d.quantity),
          });
        costumeListState.editRow = null;
        showToast("Costume updated successfully!", "success");
        renderCostumeList();
      }
      if (cancelBtn) {
        costumeListState.editRow = null;
        renderCostumeList();
      }
    });
   
    // Input syncing for table rows
    $("costume-tbody").addEventListener("input", e => {
      const inp = e.target.closest("[data-field]");
      if (inp) costumeListState.editData[inp.dataset.field] = inp.value;
    });
  }

  // 2. Perform table matching logic evaluations
  const filtered = store.costumes.filter(c => {
    const matchSearch = c.costume_name.toLowerCase().includes(search.toLowerCase())
                     || c.category.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === "All" || c.status === filter;
    return matchSearch && matchFilter;
  });

  // 3. Assemble dynamic structural dataset rows markup
  const rowsHTML = filtered.length === 0
    ? `<tr><td colspan="8" class="td-empty">No costumes found.</td></tr>`
    : filtered.map(c => {
        if (costumeListState.editRow === c._id)  {
          const d = costumeListState.editData;
          return `
            <tr>
              <td class="td-edit"><input class="table-input" data-field="costume_name" value="${d.costume_name}"/></td>
              <td class="td-edit"><input class="table-input" data-field="category" value="${d.category}"/></td>
              <td class="td-edit"><input class="table-input table-input--sm" data-field="size" value="${d.size}"/></td>
              <td class="td-edit"><input class="table-input" data-field="color" value="${d.color}"/></td>
              <td class="td-edit"><input class="table-input table-input--sm" type="number" data-field="quantity" value="${d.quantity}"/></td>
              <td class="td-edit"><input class="table-input table-input--md" type="number" data-field="rental_price" value="${d.rental_price}"/></td>
              <td>${badge(c.status)}</td>
              <td class="td-edit">
                <div class="td-actions">
                  <button class="btn btn--success btn--small" id="save-edit-btn">Save</button>
                  <button class="btn btn--ghost btn--small" id="cancel-edit-btn">Cancel</button>
                </div>
              </td>
            </tr>`;
        }
        return `
          <tr>
            <td class="td-name">${c.costume_name}</td>
            <td class="td-muted">${c.category}</td>
            <td class="td-muted">${c.size}</td>
            <td class="td-muted">${c.color}</td>
            <td class="td-muted">${c.quantity}</td>
            <td class="td-price">₱${c.rental_price.toLocaleString()}</td>
            <td>${badge(c.status)}</td>
            <td>
              <div class="td-actions">
                <button class="tbl-btn tbl-btn--edit" data-edit-id="${c._id}">Edit</button>
                <button class="tbl-btn tbl-btn--delete" data-delete-id="${c._id}">Delete</button>
              </div>
            </td>
          </tr>`;
      }).join("");

  // 4. Safely inject rows directly into our tbody container context
  $("costume-tbody").innerHTML = rowsHTML;
}
 
// ════════════════════════════════════════════════
// PAGE: ADD COSTUME
// ════════════════════════════════════════════════
function renderAddCostume() {
  $("main-content").innerHTML = `
    <div style="max-width:540px">
      <div class="page-header">
        <h1 class="page-title">Add Costume</h1>
        <p class="page-subtitle">Add a new costume to the inventory.</p>
      </div>
      <div class="card card--form">
        <div class="form-group">
          <label class="form-label">Costume Name <span class="required">*</span></label>
          <input type="text" id="ac-name" class="form-input" placeholder="e.g. Witch Ensemble"/>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label">Category <span class="required">*</span></label>
            <select id="ac-category" class="form-select">
              <option value="">Select category</option>
              ${CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Size <span class="required">*</span></label>
            <select id="ac-size" class="form-select">
              ${SIZES.map(s => `<option value="${s}" ${s === "M" ? "selected" : ""}>${s}</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Color <span class="required">*</span></label>
          <input type="text" id="ac-color" class="form-input" placeholder="e.g. Black / Gold"/>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label">Quantity <span class="required">*</span></label>
            <input type="number" id="ac-qty" class="form-input" placeholder="0"/>
          </div>
          <div class="form-group">
            <label class="form-label">Rental Price (₱) <span class="required">*</span></label>
            <input type="number" id="ac-price" class="form-input" placeholder="0"/>
          </div>
        </div>
        <div class="flex-row mt-8">
          <button class="btn btn--gold btn--full" id="ac-save">Save Costume</button>
          <button class="btn btn--ghost" id="ac-clear">Clear</button>
        </div>
      </div>
    </div>
  `;
 
  // Change this line inside renderAddCostume:
      $("ac-save").addEventListener("click", async () => { // <-- added async
        const name     = $("ac-name").value.trim();
        const category = $("ac-category").value;
        const size     = $("ac-size").value;
        const color    = $("ac-color").value.trim();
        const qty      = $("ac-qty").value;
        const price    = $("ac-price").value;

        if (!name || !category || !color || !qty || !price) { showToast("Please fill in all fields.", "error"); return; }
        if (isNaN(+qty) || isNaN(+price)) { showToast("Quantity and Price must be numbers.", "error"); return; }

        // NEW: Await backend insertion operation
        await store.addCostume({ costume_name: name, category, size, color, quantity: +qty, rental_price: +price });
        
        showToast("Costume added successfully!", "success");
        navigateTo("costume-list");
      });
 
  $("ac-clear").addEventListener("click", () => {
    ["ac-name","ac-color","ac-qty","ac-price"].forEach(id => { $(id).value = ""; });
    $("ac-category").value = "";
    $("ac-size").value = "M";
  });
}
 
// ════════════════════════════════════════════════
// PAGE: BORROW / RENT
// ════════════════════════════════════════════════
function renderBorrowRent() {
  const available = store.costumes.filter(c => c.status === "Available");
 
  $("main-content").innerHTML = `
    <div style="max-width:560px">
      <div class="page-header">
        <h1 class="page-title">Borrow / Rent</h1>
        <p class="page-subtitle">Process a new rental transaction.</p>
      </div>
      <div class="card card--form">
        <div class="card__divider">
          <p class="card__section-label">Customer Details</p>
          <div class="form-group">
            <label class="form-label">Customer Name <span class="required">*</span></label>
            <input type="text" id="br-name" class="form-input" placeholder="Full name"/>
          </div>
          <div class="form-group">
            <label class="form-label">Cellphone Number <span class="required">*</span></label>
            <input type="text" id="br-phone" class="form-input" placeholder="09xxxxxxxxx"/>
          </div>
        </div>
        <div class="card__divider">
          <p class="card__section-label">Costume & Dates</p>
          <div class="form-group">
            <label class="form-label">Select Costume <span class="required">*</span></label>
            <select id="br-costume" class="form-select">
              <option value="">Choose available costume...</option>
              ${available.map(c => `<option value="${c.costume_name}">${c.costume_name} (${c.size}) — ₱${c.rental_price}</option>`).join("")}
            </select>
          </div>
          <div class="grid-2">
            <div class="form-group">
              <label class="form-label">Borrow Date <span class="required">*</span></label>
              <input type="date" id="br-borrow" class="form-input" value="${today()}"/>
            </div>
            <div class="form-group">
              <label class="form-label">Return Date <span class="required">*</span></label>
              <input type="date" id="br-return" class="form-input"/>
            </div>
          </div>
          <div class="grid-2">
            <div class="form-group">
              <label class="form-label">Rental Price (₱)</label>
              <input type="number" id="br-price" class="form-input"/>
            </div>
            <div class="form-group">
              <label class="form-label">Payment Status</label>
              <select id="br-paid" class="form-select">
                <option value="Paid">Paid</option>
                <option value="Not Paid">Not Paid</option>
              </select>
            </div>
          </div>
        </div>
        ${available.length === 0 ? `<div class="warning-box">⚠ No costumes are currently available for rental.</div>` : ""}
        <div class="flex-row">
          <button class="btn btn--primary btn--full" id="br-confirm" ${available.length === 0 ? "disabled" : ""}>Confirm Rental</button>
          <button class="btn btn--ghost" id="br-clear">Clear</button>
        </div>
      </div>
    </div>
  `;
 
  // Auto-fill price when costume selected
  $("br-costume").addEventListener("change", () => {
    const name = $("br-costume").value;
    const c    = store.costumes.find(x => x.costume_name === name);
    if (c) $("br-price").value = c.rental_price;
  });
 
  $("br-confirm").addEventListener("click", async () => {
    const name    = $("br-name").value.trim();
    const costume = $("br-costume").value;
    const phone   = $("br-phone").value.trim();
    const borrow  = $("br-borrow").value;
    const ret     = $("br-return").value;
    const price   = $("br-price").value;
    const paid    = $("br-paid").value;

    if (!name || !costume || !phone) { showToast("Please fill in all customer details.", "error"); return; }
    if (!ret) { showToast("Please set a return date.", "error"); return; }

    await store.addRental({
      costumer_name:    name,
      costume_name:     costume,
      cellphone_number: phone,
      borrow_date:      borrow,
      return_date:      ret,
      rental_price:     +price,
      paid_status:      paid,
    });
    showToast("Rental confirmed successfully!", "success");
    navigateTo("costume-list");
  });
 
  $("br-clear").addEventListener("click", () => {
    ["br-name","br-phone","br-return","br-price"].forEach(id => $(id).value = "");
    $("br-costume").value = "";
    $("br-borrow").value  = today();
    $("br-paid").value    = "Paid";
  });
}
 
// ════════════════════════════════════════════════
// PAGE: RETURN COSTUME
// ════════════════════════════════════════════════
function renderReturnCostume() {
  const selectedId = returnState.selectedId;
  // MongoDB uses _id strings, not numeric id
  const selected   = store.rented.find(r => r._id === selectedId) || null;

  const rentalListHTML = store.rented.length === 0
    ? `<div style="padding:48px 24px;text-align:center;color:#94a3b8;font-family:'DM Sans',sans-serif;font-size:14px">No active rentals.</div>`
    : store.rented.map(r => `
        <div class="rental-list-item ${selected && selected._id === r._id ? "selected" : ""}" data-select-id="${r._id}">
          <div>
            <div style="font-family:'DM Sans',sans-serif;font-weight:700;font-size:14px;color:#0a1628">${r.costumer_name}</div>
            <div style="font-size:12px;color:#94a3b8;font-family:'DM Sans',sans-serif;margin-top:2px">${r.costume_name} · ₱${Number(r.rental_price).toLocaleString()}</div>
          </div>
          <div style="text-align:right">
            ${badge(r.paid_status)}
            <div style="font-size:11px;color:#94a3b8;margin-top:4px;font-family:'DM Sans',sans-serif">Due ${r.return_date}</div>
          </div>
        </div>
      `).join("");
 
  const summaryHTML = !selected
    ? `<div class="return-empty">
         <div class="return-empty__icon">👈</div>
         Select a rental from the list to process its return.
       </div>`
    : `<h3 style="font-family:'Playfair Display',serif;font-size:20px;color:#0a1628;margin:0 0 24px;font-weight:700">Return Summary</h3>
       ${[
          ["Customer",    selected.costumer_name],
          ["Costume",     selected.costume_name],
          ["Phone",       selected.cellphone_number],
          ["Borrow Date", selected.borrow_date],
          ["Return Date", selected.return_date],
          ["Rental Price",`₱${Number(selected.rental_price).toLocaleString()}`],
          ["Payment",     selected.paid_status],
        ].map(([k,v]) => `
          <div class="return-summary-row">
            <span class="return-summary-key">${k}</span>
            <span class="return-summary-val">${v}</span>
          </div>
        `).join("")}
       <div class="flex-col mt-24">
         <button class="btn btn--success btn--full" id="confirm-return-btn">✓ Confirm Return</button>
         <button class="btn btn--ghost btn--full" id="cancel-return-btn">Cancel</button>
       </div>`;
 
  const historyHTML = store.history.length === 0 ? "" : `
    <div class="card mt-28">
      <div class="history-table-header">Return History</div>
      <table>
        <thead><tr>
          <th>Customer</th><th>Costume</th><th>Return Date</th>
        </tr></thead>
        <tbody>
          ${store.history.map(h => `
            <tr>
              <td>${h.costumer_name}</td>
              <td class="td-muted">${h.costume_name}</td>
              <td class="td-muted">${h.actual_return}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
 
  $("main-content").innerHTML = `
    <div class="page-header--row">
      <div>
        <h1 class="page-title">Return Costume</h1>
        <p class="page-subtitle">${store.rented.length} active rentals · ${store.history.length} returned</p>
      </div>
      <button class="btn btn--danger btn--small" id="clear-history-btn">Clear Return History</button>
    </div>
 
    <div class="two-col two-col--wide">
      <div class="card">
        <div class="history-table-header">Active Rentals — click to select</div>
        ${rentalListHTML}
      </div>
      <div class="card card--pad">
        ${summaryHTML}
      </div>
    </div>
 
    ${historyHTML}
  `;
 
  // Select rental — store string _id
  $("main-content").querySelectorAll("[data-select-id]").forEach(el => {
    el.addEventListener("click", () => {
      returnState.selectedId = el.dataset.selectId; // string _id, no coercion
      renderReturnCostume();
    });
  });

  // Confirm return
  if ($("confirm-return-btn")) {
    $("confirm-return-btn").addEventListener("click", async () => {
      await store.returnCostume(returnState.selectedId);
      returnState.selectedId = null;
      showToast("Return processed successfully! Costume is now available.", "success");
      renderReturnCostume();
    });
  }

  // Cancel
  if ($("cancel-return-btn")) {
    $("cancel-return-btn").addEventListener("click", () => {
      returnState.selectedId = null;
      renderReturnCostume();
    });
  }

  // Clear history
  $("clear-history-btn").addEventListener("click", () => {
    openModal("Clear Return History", `
      <p class="modal__text">This will permanently delete all return history records. Are you sure?</p>
      <div class="modal__actions">
        <button class="btn btn--ghost" id="modal-cancel">Cancel</button>
        <button class="btn btn--danger" id="modal-confirm">Clear All</button>
      </div>
    `);
    $("modal-cancel").addEventListener("click", closeModal);
    $("modal-confirm").addEventListener("click", async () => {
      await store.clearHistory();
      closeModal();
      showToast("Return history cleared.", "success");
      renderReturnCostume();
    });
  });
}
 
// ════════════════════════════════════════════════
// PAGE: AVAILABILITY
// ════════════════════════════════════════════════
function renderAvailability() {
  const available = store.costumes.filter(c => c.status === "Available");
  const rented    = store.costumes.filter(c => c.status === "Rented");
  const total     = store.costumes.length;
 
  const pctAvail  = total > 0 ? Math.round((available.length / total) * 100) : 0;
  const pctRented = total > 0 ? Math.round((rented.length  / total) * 100) : 0;
 
  const availItemsHTML = available.length === 0
    ? `<div class="avail-empty">No costumes available.</div>`
    : available.map(c => `
        <div class="avail-item">
          <div>
            <div class="avail-item__name">${c.costume_name}</div>
            <div class="avail-item__sub">${c.category} · ${c.size} · ${c.color}</div>
          </div>
          <div style="text-align:right">
            <div class="avail-item__price">₱${c.rental_price.toLocaleString()}</div>
            <div class="avail-item__qty">Qty: ${c.quantity}</div>
          </div>
        </div>
      `).join("");
 
  const rentedItemsHTML = rented.length === 0
    ? `<div class="avail-empty">No costumes currently rented.</div>`
    : rented.map(c => {
        const rental = store.rented.find(r => r.costume_name === c.costume_name);
        return `
          <div class="avail-item">
            <div>
              <div class="avail-item__name">${c.costume_name}</div>
              <div class="avail-item__sub">${rental ? `Rented by ${rental.costumer_name}` : c.category}</div>
            </div>
            <div style="text-align:right">
              ${badge("Rented", "amber")}
              ${rental ? `<div class="avail-item__due">Due ${rental.return_date}</div>` : ""}
            </div>
          </div>`;
      }).join("");
 
  $("main-content").innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Availability</h1>
      <p class="page-subtitle">Real-time availability status of all costumes.</p>
    </div>
 
    <div class="three-col mb-32">
      <div class="avail-summary-card avail-summary-card--green">
        <div class="avail-summary__label avail-summary__label--green">Available</div>
        <div class="avail-summary__value avail-summary__value--green">${available.length}</div>
        <div class="avail-summary__sub avail-summary__sub--green">${pctAvail}% of inventory</div>
      </div>
      <div class="avail-summary-card avail-summary-card--amber">
        <div class="avail-summary__label avail-summary__label--amber">Rented Out</div>
        <div class="avail-summary__value avail-summary__value--amber">${rented.length}</div>
        <div class="avail-summary__sub avail-summary__sub--amber">${pctRented}% of inventory</div>
      </div>
      <div class="avail-summary-card avail-summary-card--blue">
        <div class="avail-summary__label avail-summary__label--blue">Total Costumes</div>
        <div class="avail-summary__value avail-summary__value--blue">${total}</div>
        <div class="avail-summary__sub avail-summary__sub--blue">Full inventory count</div>
      </div>
    </div>
 
    <div class="two-col">
      <div class="card">
        <div class="avail-col-header avail-col-header--green">
          <span class="avail-dot avail-dot--green"></span>
          <span class="avail-col-label avail-col-label--green">AVAILABLE (${available.length})</span>
        </div>
        ${availItemsHTML}
      </div>
      <div class="card">
        <div class="avail-col-header avail-col-header--amber">
          <span class="avail-dot avail-dot--amber"></span>
          <span class="avail-col-label avail-col-label--amber">RENTED OUT (${rented.length})</span>
        </div>
        ${rentedItemsHTML}
      </div>
    </div>
  `;
}
 
// ── Boot ──────────────────────────────────────────────────────────────────
(function init() {
  renderAuth("login");
})();
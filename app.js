// =========================================================
// MOCK DATABASE & INITIAL STATE (Persisted in localStorage)
// =========================================================
const MEDICINES_DB = [
  { id: 101, name: "Dolo 650", brand: "Micro Labs", form: "Tablet", price: 32.00, rxRequired: false },
  { id: 102, name: "Augmentin 625 Duo", brand: "GSK", form: "Tablet", price: 223.50, rxRequired: true },
  { id: 103, name: "Pan-D", brand: "Alkem", form: "Capsule", price: 199.00, rxRequired: true },
  { id: 104, name: "Benadryl Cough Formula", brand: "Johnson & Johnson", form: "Syrup", price: 129.00, rxRequired: false },
  { id: 105, name: "Asthalin 100mcg", brand: "Cipla", form: "Inhaler", price: 158.00, rxRequired: true },
  { id: 106, name: "Telma 40", brand: "Glenmark", form: "Tablet", price: 245.00, rxRequired: true }
];

let state = JSON.parse(localStorage.getItem("quickMedsState")) || {
  currentUser: null,
  users: [
    {
      name: "Alex Mercer",
      email: "alex@example.com",
      password: "password123",
      addresses: ["42 MG Road, Indiranagar, Bengaluru", "18 HSR Layout Sector 2, Bengaluru"]
    }
  ],
  prescriptions: [
    {
      id: "RX-901",
      fileName: "dr_sharma_consult.pdf",
      date: "2026-11-10",
      status: "Verified",
      medicines: [102, 103]
    }
  ],
  cart: [],
  orders: [
    {
      id: "ORD-4412",
      date: "2026-11-12",
      items: ["Dolo 650 (x2)", "Pan-D (x1)"],
      total: 263.00,
      address: "42 MG Road, Indiranagar, Bengaluru",
      stageIndex: 1,
      stages: ["Processing at Partner Pharmacy", "Out for Delivery", "Delivered"]
    }
  ],
  adherence: [
    { id: "SCH-1", medId: 102, medName: "Augmentin 625 Duo", schedule: "09:00 AM (After Breakfast)", status: "Pending", remainingDoses: 4 },
    { id: "SCH-2", medId: 103, medName: "Pan-D", schedule: "08:00 AM (Before Breakfast)", status: "Taken", remainingDoses: 2 },
    { id: "SCH-3", medId: 106, medName: "Telma 40", schedule: "09:00 PM (After Dinner)", status: "Pending", remainingDoses: 12 }
  ]
};

let pendingRxDraft = null;

function saveState() {
  localStorage.setItem("quickMedsState", JSON.stringify(state));
}

function showToast(msg) {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.classList.remove("hidden");
  setTimeout(() => toast.classList.add("hidden"), 3200);
}

// =========================================================
// FR01: AUTHENTICATION & PROFILE MANAGEMENT
// =========================================================
function switchAuthTab(tab) {
  document.getElementById("tab-login").classList.toggle("active", tab === "login");
  document.getElementById("tab-register").classList.toggle("active", tab === "register");
  document.getElementById("login-form").classList.toggle("hidden", tab !== "login");
  document.getElementById("register-form").classList.toggle("hidden", tab !== "register");
}

function fillDemoLogin() {
  document.getElementById("login-email").value = "alex@example.com";
  document.getElementById("login-pass").value = "password123";
}

function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById("login-email").value.trim();
  const pass = document.getElementById("login-pass").value;

  const user = state.users.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === pass);
  if (!user) {
    showToast("Invalid credentials. Try Demo Account or Register.");
    return;
  }

  state.currentUser = user;
  saveState();
  initApp();
  showToast(`Welcome back, ${user.name}!`);
}

function handleRegister(e) {
  e.preventDefault();
  const name = document.getElementById("reg-name").value.trim();
  const email = document.getElementById("reg-email").value.trim();
  const password = document.getElementById("reg-pass").value;
  const address = document.getElementById("reg-address").value.trim();

  if (state.users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
    showToast("Email already registered. Please log in.");
    return;
  }

  const newUser = { name, email, password, addresses: [address] };
  state.users.push(newUser);
  state.currentUser = newUser;
  saveState();
  initApp();
  showToast("Account created & logged in securely!");
}

function handleLogout() {
  state.currentUser = null;
  saveState();
  document.getElementById("app-shell").classList.add("hidden");
  document.getElementById("auth-view").classList.remove("hidden");
  showToast("Session terminated securely.");
}

function updateProfile(e) {
  e.preventDefault();
  const newName = document.getElementById("prof-name").value.trim();
  if (!newName) return;
  state.currentUser.name = newName;
  const userIdx = state.users.findIndex(u => u.email === state.currentUser.email);
  if (userIdx > -1) state.users[userIdx].name = newName;
  saveState();
  document.getElementById("sidebar-username").textContent = newName;
  showToast("Profile updated!");
}

function addAddress() {
  const input = document.getElementById("new-address-input");
  const val = input.value.trim();
  if (!val) return;
  state.currentUser.addresses.push(val);
  input.value = "";
  saveState();
  renderProfile();
  showToast("Delivery address added.");
}

function removeAddress(index) {
  if (state.currentUser.addresses.length <= 1) {
    showToast("At least one delivery address is required.");
    return;
  }
  state.currentUser.addresses.splice(index, 1);
  saveState();
  renderProfile();
}

// =========================================================
// FR06: NAVIGATION
// =========================================================
const VIEW_TITLES = {
  home: "Home Overview",
  prescriptions: "Prescriptions & Verification",
  medicines: "Medicine Catalog & Cart",
  orders: "Orders & Live Tracking",
  reminders: "Medication Adherence & Refills",
  profile: "Profile & Delivery Addresses"
};

function navigate(viewKey) {
  document.querySelectorAll(".view-section").forEach(el => el.classList.add("hidden"));
  document.getElementById(`view-${viewKey}`).classList.remove("hidden");

  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.target === viewKey);
  });

  document.getElementById("page-title").textContent = VIEW_TITLES[viewKey];

  if (viewKey === "home") renderDashboard();
  if (viewKey === "prescriptions") renderPrescriptions();
  if (viewKey === "medicines") { renderCatalog(); renderCart(); }
  if (viewKey === "orders") renderOrders();
  if (viewKey === "reminders") renderAdherence();
  if (viewKey === "profile") renderProfile();
}

// =========================================================
// FR02: PRESCRIPTION HANDLING & MANUAL VERIFICATION
// =========================================================
function handleRxUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  triggerVerificationPrompt(file.name);
}

function simulateUnclearRx() {
  triggerVerificationPrompt("handwritten_rx_blurry.jpg");
}

function triggerVerificationPrompt(fileName) {
  // Simulates OCR extraction flagging unclear items for manual confirmation
  pendingRxDraft = {
    id: "RX-" + Math.floor(100 + Math.random() * 900),
    fileName,
    date: new Date().toISOString().split("T")[0],
    medicines: [105, 106]
  };

  document.getElementById("preview-filename").textContent = fileName;
  const list = document.getElementById("extracted-items-list");
  list.innerHTML = MEDICINES_DB.filter(m => m.rxRequired).map(med => `
    <label class="list-item">
      <span><strong>${med.name}</strong> (${med.brand} • ${med.form})</span>
      <input type="checkbox" value="${med.id}" ${pendingRxDraft.medicines.includes(med.id) ? "checked" : ""} />
    </label>
  `).join("");

  document.getElementById("rx-verify-panel").classList.remove("hidden");
  showToast("Unclear handwriting detected — please verify medicines manually.");
}

function confirmRxVerification() {
  const checkedBoxes = document.querySelectorAll("#extracted-items-list input[type='checkbox']:checked");
  const selectedIds = Array.from(checkedBoxes).map(cb => Number(cb.value));

  if (selectedIds.length === 0) {
    showToast("Select at least one verified medicine.");
    return;
  }

  pendingRxDraft.medicines = selectedIds;
  pendingRxDraft.status = "Verified";
  state.prescriptions.unshift(pendingRxDraft);
  pendingRxDraft = null;

  document.getElementById("rx-verify-panel").classList.add("hidden");
  saveState();
  renderPrescriptions();
  renderDashboard();
  showToast("Prescription verified and saved!");
}

function cancelRxVerification() {
  pendingRxDraft = null;
  document.getElementById("rx-verify-panel").classList.add("hidden");
}

function pullRxToCart(rxId) {
  const rx = state.prescriptions.find(r => r.id === rxId);
  if (!rx) return;
  rx.medicines.forEach(medId => addToCart(medId, false));
  saveState();
  updateCartBadges();
  navigate("medicines");
  showToast(`Pulled ${rx.medicines.length} medicines from ${rx.id} into cart!`);
}

function renderPrescriptions() {
  const container = document.getElementById("rx-history-list");
  container.innerHTML = state.prescriptions.map(rx => {
    const medNames = rx.medicines.map(id => MEDICINES_DB.find(m => m.id === id)?.name).join(", ");
    return `
      <div class="list-item">
        <div>
          <strong>${rx.fileName}</strong> <span class="status-pill verified">${rx.status}</span>
          <p class="muted" style="margin:4px 0 0;">ID: ${rx.id} • Date: ${rx.date}<br/>Extracted: ${medNames}</p>
        </div>
        <button class="btn primary small" onclick="pullRxToCart('${rx.id}')">Pull Items to Cart</button>
      </div>
    `;
  }).join("");
}

// =========================================================
// FR03: MEDICINE SEARCH & CART
// =========================================================
function renderCatalog() {
  const query = document.getElementById("med-search-input").value.toLowerCase();
  const formFilter = document.getElementById("med-form-filter").value;

  const filtered = MEDICINES_DB.filter(med => {
    const matchesText = med.name.toLowerCase().includes(query) || med.brand.toLowerCase().includes(query);
    const matchesForm = formFilter === "ALL" || med.form === formFilter;
    return matchesText && matchesForm;
  });

  document.getElementById("catalog-list").innerHTML = filtered.map(med => `
    <div class="med-card">
      <div>
        <span class="med-tag">${med.form}</span>
        ${med.rxRequired ? '<span class="med-tag">Rx Required</span>' : ""}
        <h4 style="margin-top:8px;">${med.name}</h4>
        <small class="muted">${med.brand}</small>
      </div>
      <div>
        <strong style="display:block; margin-bottom:8px;">₹${med.price.toFixed(2)}</strong>
        <button class="btn secondary full-width" onclick="addToCart(${med.id})">+ Add to Cart</button>
      </div>
    </div>
  `).join("");
}

function addToCart(medId, notify = true) {
  const existing = state.cart.find(item => item.medId === medId);
  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({ medId, qty: 1 });
  }
  saveState();
  updateCartBadges();
  renderCart();
  if (notify) {
    const med = MEDICINES_DB.find(m => m.id === medId);
    showToast(`Added ${med.name} to cart.`);
  }
}

function updateCartQty(medId, delta) {
  const idx = state.cart.findIndex(i => i.medId === medId);
  if (idx === -1) return;
  state.cart[idx].qty += delta;
  if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
  saveState();
  updateCartBadges();
  renderCart();
}

function updateCartBadges() {
  const count = state.cart.reduce((sum, item) => sum + item.qty, 0);
  document.getElementById("cart-badge").textContent = count;
  document.getElementById("top-cart-count").textContent = count;
}

function renderCart() {
  const container = document.getElementById("cart-items-list");
  const addrSelect = document.getElementById("checkout-address-select");

  addrSelect.innerHTML = state.currentUser.addresses
    .map(addr => `<option value="${addr}">${addr}</option>`)
    .join("");

  if (state.cart.length === 0) {
    container.innerHTML = `<p class="muted">Your cart is empty. Add medicines from the catalog or a verified prescription.</p>`;
    document.getElementById("cart-total").textContent = "₹0.00";
    return;
  }

  let total = 0;
  container.innerHTML = state.cart.map(item => {
    const med = MEDICINES_DB.find(m => m.id === item.medId);
    const subtotal = med.price * item.qty;
    total += subtotal;
    return `
      <div class="list-item">
        <div>
          <strong>${med.name}</strong>
          <small class="muted" style="display:block;">₹${med.price.toFixed(2)} x ${item.qty} = ₹${subtotal.toFixed(2)}</small>
        </div>
        <div class="action-row" style="margin-top:0;">
          <button class="btn ghost small" onclick="updateCartQty(${med.id}, -1)">-</button>
          <button class="btn ghost small" onclick="updateCartQty(${med.id}, 1)">+</button>
        </div>
      </div>
    `;
  }).join("");

  document.getElementById("cart-total").textContent = `₹${total.toFixed(2)}`;
}

// =========================================================
// FR04: CHECKOUT & FULFILLMENT TRACKING
// =========================================================
function placeOrder() {
  if (state.cart.length === 0) {
    showToast("Your cart is empty.");
    return;
  }

  const address = document.getElementById("checkout-address-select").value;
  let total = 0;
  const itemSummary = state.cart.map(item => {
    const med = MEDICINES_DB.find(m => m.id === item.medId);
    total += med.price * item.qty;
    return `${med.name} (x${item.qty})`;
  });

  const newOrder = {
    id: "ORD-" + Math.floor(1000 + Math.random() * 9000),
    date: new Date().toISOString().split("T")[0],
    items: itemSummary,
    total,
    address,
    stageIndex: 0,
    stages: ["Processing at Partner Pharmacy", "Out for Delivery", "Delivered"]
  };

  state.orders.unshift(newOrder);
  state.cart = [];
  saveState();
  updateCartBadges();
  renderDashboard();
  navigate("orders");
  showToast(`Payment confirmed! Order ${newOrder.id} placed.`);
}

function advanceOrderStage(orderId) {
  const order = state.orders.find(o => o.id === orderId);
  if (!order || order.stageIndex >= order.stages.length - 1) return;
  order.stageIndex += 1;
  saveState();
  renderOrders();
  renderDashboard();
  showToast(`Order ${order.id} updated: ${order.stages[order.stageIndex]}`);
}

function renderOrders() {
  document.getElementById("orders-list").innerHTML = state.orders.map(order => {
    const currentStage = order.stages[order.stageIndex];
    const isDelivered = order.stageIndex === order.stages.length - 1;
    return `
      <div class="list-item">
        <div>
          <strong>${order.id}</strong> • <span>₹${order.total.toFixed(2)}</span>
          <span class="status-pill ${isDelivered ? "delivered" : ""}" style="margin-left:8px;">${currentStage}</span>
          <p class="muted" style="margin:6px 0 0;">
            Items: ${order.items.join(", ")}<br/>
            Deliver to: ${order.address} (${order.date})
          </p>
        </div>
        ${!isDelivered ? `<button class="btn secondary small" onclick="advanceOrderStage('${order.id}')">Simulate Next Delivery Stage</button>` : ""}
      </div>
    `;
  }).join("");
}

// =========================================================
// FR05: ADHERENCE & VERIFIED REFILLS
// =========================================================
function logDose(scheduleId, newStatus) {
  const entry = state.adherence.find(a => a.id === scheduleId);
  if (!entry) return;
  entry.status = newStatus;
  if (newStatus === "Taken" && entry.remainingDoses > 0) {
    entry.remainingDoses -= 1;
  }
  saveState();
  renderAdherence();
  renderDashboard();
  showToast(`Logged ${entry.medName} as ${newStatus}.`);
}

function triggerVerifiedReorder(medId) {
  addToCart(medId, false);
  navigate("medicines");
  showToast("Verified refill added to your cart!");
}

function renderAdherence() {
  document.getElementById("adherence-list").innerHTML = state.adherence.map(item => {
    const lowStock = item.remainingDoses <= 3;
    return `
      <div class="list-item">
        <div>
          <strong>${item.medName}</strong>
          <span class="status-pill ${item.status === "Taken" ? "taken" : ""}" style="margin-left:8px;">${item.status}</span>
          <p class="muted" style="margin:4px 0 0;">
            Schedule: ${item.schedule} • Remaining Supply: <strong>${item.remainingDoses} doses</strong>
            ${lowStock ? '<span style="color:#da1e28; font-weight:600;"> (Refill Recommended!)</span>' : ""}
          </p>
        </div>
        <div class="action-row" style="margin-top:0;">
          <button class="btn secondary small" onclick="logDose('${item.id}', 'Taken')">Taken</button>
          <button class="btn ghost small" onclick="logDose('${item.id}', 'Skipped')">Skip</button>
          <button class="btn ghost small" onclick="logDose('${item.id}', 'Missed')">Missed</button>
          ${lowStock ? `<button class="btn primary small" onclick="triggerVerifiedReorder(${item.medId})">Verified Reorder</button>` : ""}
        </div>
      </div>
    `;
  }).join("");
}

// =========================================================
// PROFILE & DASHBOARD HELPERS
// =========================================================
function renderProfile() {
  document.getElementById("prof-name").value = state.currentUser.name;
  document.getElementById("prof-email").value = state.currentUser.email;

  document.getElementById("address-list").innerHTML = state.currentUser.addresses.map((addr, i) => `
    <div class="list-item">
      <span>${addr}</span>
      <button class="btn danger small" onclick="removeAddress(${i})">Remove</button>
    </div>
  `).join("");
}

function renderDashboard() {
  document.getElementById("stat-rx").textContent = state.prescriptions.length;
  const activeOrders = state.orders.filter(o => o.stageIndex < o.stages.length - 1).length;
  document.getElementById("stat-orders").textContent = activeOrders;

  const takenCount = state.adherence.filter(a => a.status === "Taken").length;
  const pct = Math.round((takenCount / state.adherence.length) * 100);
  document.getElementById("stat-adherence").textContent = `${pct}%`;
}

function initApp() {
  if (!state.currentUser) return;
  document.getElementById("auth-view").classList.add("hidden");
  document.getElementById("app-shell").classList.remove("hidden");
  document.getElementById("sidebar-username").textContent = state.currentUser.name;
  updateCartBadges();
  navigate("home");
}

// Boot on page load
if (state.currentUser) {
  initApp();
}

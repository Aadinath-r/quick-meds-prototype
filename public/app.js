let medicines = [], cart = [], me = null, prescriptions = [], orders = [], schedules = [];
let appConfig = { paymentProvider: "simulator" };
let pendingRx = null, toastTimer = null, pollTimer = null, checkoutKey = null;

const $ = id => document.getElementById(id);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = p => `₹${(p / 100).toFixed(2)}`;
const day = s => new Date(s.replace(" ", "T") + "Z").toLocaleDateString("en-IN");

async function api(path, method = "GET", body, headers = {}) {
  const isFile = body instanceof Blob;
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { "X-Requested-With": "quickmeds", ...(body && !isFile ? { "Content-Type": "application/json" } : {}), ...headers },
      body: isFile ? body : body ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new Error("Cannot reach the server. Check your connection.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && me) showAuth();
    throw new Error(data.error || "Request failed.");
  }
  return data;
}

// Wraps user actions so every failure is shown instead of silently ignored.
const action = fn => async (...args) => {
  try { await fn(...args); } catch (err) { showToast(err.message); }
};

function showToast(msg) {
  const toast = $("toast");
  toast.textContent = msg;
  toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add("hidden"), 4000);
}

// ===== Authentication & profile =====
function switchAuthTab(tab) {
  $("tab-login").classList.toggle("active", tab === "login");
  $("tab-register").classList.toggle("active", tab === "register");
  $("login-form").classList.toggle("hidden", tab !== "login");
  $("register-form").classList.toggle("hidden", tab !== "register");
}

function fillDemoLogin() {
  $("login-email").value = "alex@example.com";
  $("login-pass").value = "password123";
}

const handleLogin = action(async function (e) {
  e.preventDefault();
  me = await api("/auth/login", "POST", { login: $("login-email").value, password: $("login-pass").value });
  e.target.reset();
  await initApp();
  showToast(`Welcome back, ${me.name}!`);
});

const handleRegister = action(async function (e) {
  e.preventDefault();
  me = await api("/auth/register", "POST", {
    name: $("reg-name").value, email: $("reg-email").value, password: $("reg-pass").value,
    address: $("reg-address").value, phone: $("reg-phone").value, consent: $("reg-consent").checked
  });
  e.target.reset();
  await initApp();
  showToast("Account created.");
});

function showAuth() {
  me = null;
  medicines = []; cart = []; prescriptions = []; orders = []; schedules = []; pendingRx = null;
  clearInterval(pollTimer);
  // A full reload guarantees no customer data stays in the page after sign-out.
  location.reload();
}

const handleLogout = action(async () => {
  await api("/auth/logout", "POST");
  showAuth();
});

const updateProfile = action(async function (e) {
  e.preventDefault();
  me = await api("/me", "PATCH", { name: $("prof-name").value, phone: $("prof-phone").value });
  $("sidebar-username").textContent = me.name;
  showToast("Profile updated.");
});

const addAddress = action(async () => {
  me = await api("/addresses", "POST", { line: $("new-address-input").value });
  $("new-address-input").value = "";
  renderProfile();
  showToast("Delivery address added.");
});

const removeAddress = action(async id => {
  me = await api(`/addresses/${id}`, "DELETE");
  renderProfile();
  showToast("Delivery address removed.");
});

const changePassword = action(async function (e) {
  e.preventDefault();
  await api("/me/password", "POST", { current: $("pw-current").value, next: $("pw-next").value });
  e.target.reset();
  showToast("Password changed. Other sessions were signed out.");
});

const exportData = action(async () => {
  const blob = new Blob([JSON.stringify(await api("/me/export"), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "quick-meds-data.json";
  a.click();
  URL.revokeObjectURL(a.href);
});

const deleteAccount = action(async () => {
  const password = prompt("This permanently deletes your account and data. Enter your password to confirm.");
  if (!password) return;
  await api("/me", "DELETE", { password });
  showAuth();
});

// ===== Navigation =====
const VIEW_TITLES = {
  home: "Home Overview",
  prescriptions: "Prescriptions & Verification",
  medicines: "Medicine Catalog & Cart",
  orders: "Orders & Tracking",
  reminders: "Medication Adherence & Refills",
  profile: "Profile & Delivery Addresses"
};

const navigate = action(async viewKey => {
  document.querySelectorAll(".view-section").forEach(el => el.classList.add("hidden"));
  $(`view-${viewKey}`).classList.remove("hidden");
  document.querySelectorAll(".nav-item").forEach(btn => btn.classList.toggle("active", btn.dataset.target === viewKey));
  $("page-title").textContent = VIEW_TITLES[viewKey];

  if (viewKey === "home") {
    [prescriptions, orders, schedules] = await Promise.all([api("/prescriptions"), api("/orders"), api("/schedules")]);
    renderDashboard();
  }
  if (viewKey === "prescriptions") { prescriptions = await api("/prescriptions"); renderPrescriptions(); }
  if (viewKey === "medicines") { [medicines, cart] = await Promise.all([api("/medicines"), api("/cart")]); renderCatalog(); renderCart(); }
  if (viewKey === "orders") { orders = await api("/orders"); renderOrders(); }
  if (viewKey === "reminders") {
    const [s, history] = await Promise.all([api("/schedules"), api("/doses")]);
    schedules = s;
    renderAdherence(history);
  }
  if (viewKey === "profile") { me = await api("/me"); renderProfile(); }
});

// ===== Prescriptions =====
const handleRxUpload = action(async event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) throw new Error("File must be 5 MB or smaller.");
  $("ocr-status").textContent = `Uploading and reading "${file.name}"...`;
  try {
    const draft = await api("/prescriptions/upload", "POST", file, { "Content-Type": "application/octet-stream", "X-File-Name": encodeURIComponent(file.name) });
    $("ocr-status").textContent = draft.text.trim()
      ? `Read "${draft.fileName}". Review the results below.`
      : `Uploaded "${draft.fileName}", but no text could be read. Select the medicines manually.`;
    openReview(draft);
  } catch (err) {
    $("ocr-status").textContent = "";
    throw err;
  }
});

const matchText = action(async text => {
  const result = await api("/prescriptions/match", "POST", { text });
  openReview({ ...result, id: null, fileName: "Pasted text" });
});

function simulateUnclearRx() {
  $("rx-raw-text-input").value = [
    "SAMPLE TEXT - not a real prescription",
    "1. Tab. Augmentin 625 Duo - 1-0-1 x 5 days",
    "2. Cap. Pan-D - 1-0-0 before breakfast",
    "3. Tab. Montair LC - 0-0-1 at night",
    "4. Cap. Uprise-D3 60K - once weekly"
  ].join("\n");
  matchText($("rx-raw-text-input").value);
}

function extractFromPastedText() {
  const text = $("rx-raw-text-input").value.trim();
  if (!text) return showToast("Paste or type prescription text first.");
  matchText(text);
}

const openReview = action(async draft => {
  if (!medicines.length) medicines = await api("/medicines");
  pendingRx = draft;
  $("preview-filename").textContent = draft.fileName;
  $("ocr-raw-preview").textContent = draft.text.trim() || "(No readable text detected — select items below)";
  $("confirm-label").textContent = draft.id ? "Submit for Verification" : "Add Selected to Cart";
  $("extracted-items-list").innerHTML = medicines.map(med => {
    const found = draft.matches.find(m => m.medicineId === med.id);
    return `
      <label class="list-item">
        <span>
          <strong>${esc(med.name)}</strong> <small class="muted">(${esc(med.generic)} • ${esc(med.form)})</small>
          ${found ? `<span class="status-pill verified" style="margin-left:6px;">Detected: ${esc(found.dosage)}</span>` : ""}
        </span>
        <input type="checkbox" value="${med.id}" ${found ? "checked" : ""} />
      </label>`;
  }).join("");
  $("rx-verify-panel").classList.remove("hidden");
});

const confirmRxVerification = action(async () => {
  if (!pendingRx) return;
  const ids = [...document.querySelectorAll("#extracted-items-list input:checked")].map(c => Number(c.value));
  if (!ids.length) throw new Error("Select at least one medicine.");
  const draft = pendingRx;
  if (draft.id) {
    prescriptions = await api(`/prescriptions/${draft.id}/confirm`, "POST", {
      items: ids.map(id => ({ medicineId: id, dosage: draft.matches.find(m => m.medicineId === id)?.dosage }))
    });
  } else {
    for (const id of ids) await changeQty(id, 1);
  }
  cancelRxVerification();
  renderPrescriptions();
  showToast(draft.id ? "Submitted. Awaiting pharmacist verification." : "Added to cart.");
});

function cancelRxVerification() {
  pendingRx = null;
  $("rx-verify-panel").classList.add("hidden");
}

const pullRxToCart = action(async rxId => {
  const rx = prescriptions.find(r => r.id === rxId);
  cart = await api("/cart");
  for (const item of rx.items) if (!cart.some(c => c.medicineId === item.medicineId)) await changeQty(item.medicineId, 1);
  navigate("medicines");
  showToast("Prescription medicines are in your cart.");
});

const deleteRx = action(async id => {
  if (!confirm("Delete this prescription?")) return;
  prescriptions = await api(`/prescriptions/${id}`, "DELETE");
  renderPrescriptions();
});

const RX_STATUS = { pending_verification: "Awaiting pharmacist verification", verified: "Verified", rejected: "Rejected" };

function renderPrescriptions() {
  $("rx-history-list").innerHTML = prescriptions.map(rx => `
    <div class="list-item">
      <div>
        <strong>${esc(rx.fileName)}</strong> <span class="status-pill ${rx.status === "verified" ? "verified" : ""}">${RX_STATUS[rx.status]}</span>
        <p class="muted" style="margin:4px 0 0;">RX-${rx.id} • ${day(rx.createdAt)}<br/>Medicines: ${rx.items.map(i => `${esc(i.name)} (${esc(i.dosage)})`).join(", ")}</p>
      </div>
      <div class="action-row" style="margin-top:0;">
        ${rx.hasFile ? `<a class="btn ghost small" href="/api/prescriptions/${rx.id}/file">Download</a>` : ""}
        <button class="btn ghost small" onclick="deleteRx(${rx.id})">Delete</button>
        ${rx.status !== "rejected" ? `<button class="btn primary small" onclick="pullRxToCart(${rx.id})">Pull Items to Cart</button>` : ""}
      </div>
    </div>`).join("") || `<p class="muted">No prescriptions yet.</p>`;
}

// ===== Catalogue & cart =====
function renderCatalog() {
  $("catalog-count").textContent = medicines.length;
  const query = $("med-search-input").value.toLowerCase();
  const form = $("med-form-filter").value;
  const list = medicines.filter(m => `${m.name} ${m.generic} ${m.brand}`.toLowerCase().includes(query) && (form === "ALL" || m.form === form));
  $("catalog-list").innerHTML = list.map(m => `
    <div class="med-card">
      <div>
        <span class="med-tag">${esc(m.form)}</span>
        <span class="med-tag">${m.rxRequired ? "Rx Required" : "OTC"}</span>
        <h4 style="margin-top:8px;">${esc(m.name)}</h4>
        <small class="muted" style="display:block;">${esc(m.generic)}</small>
        <small class="muted">${esc(m.brand)} • ${m.stock > 0 ? "In stock" : "Out of stock"}</small>
      </div>
      <div>
        <strong style="display:block; margin-bottom:8px;">${money(m.pricePaise)}</strong>
        <button class="btn secondary full-width" onclick="addToCart(${m.id})" ${m.stock > 0 ? "" : "disabled"}>+ Add to Cart</button>
      </div>
    </div>`).join("") || `<p class="muted">No medicines match your search.</p>`;
}

async function changeQty(id, delta) {
  const current = cart.find(c => c.medicineId === id)?.qty || 0;
  cart = await api(`/cart/${id}`, "PUT", { qty: Math.max(0, current + delta) });
  checkoutKey = null;
  updateCartBadges();
}

const addToCart = action(async id => {
  await changeQty(id, 1);
  renderCart();
  showToast("Added to cart.");
});

const updateCartQty = action(async (id, delta) => {
  await changeQty(id, delta);
  renderCart();
});

function updateCartBadges() {
  const count = cart.reduce((sum, c) => sum + c.qty, 0);
  $("cart-badge").textContent = count;
  $("top-cart-count").textContent = count;
}

function renderCart() {
  updateCartBadges();
  $("checkout-address-select").innerHTML = me.addresses.map(a => `<option value="${a.id}">${esc(a.line)}</option>`).join("");
  $("payment-note").textContent = appConfig.paymentProvider === "simulator" ? "Test mode: no real money is charged." : "";
  $("cart-total").textContent = money(cart.reduce((s, c) => s + c.pricePaise * c.qty, 0));
  $("cart-items-list").innerHTML = cart.map(c => `
    <div class="list-item">
      <div>
        <strong>${esc(c.name)}</strong>${c.rxRequired ? ' <span class="med-tag">Rx</span>' : ""}
        <small class="muted" style="display:block;">${money(c.pricePaise)} x ${c.qty} = ${money(c.pricePaise * c.qty)}</small>
      </div>
      <div class="action-row" style="margin-top:0;">
        <button class="btn ghost small" onclick="updateCartQty(${c.medicineId}, -1)">-</button>
        <button class="btn ghost small" onclick="updateCartQty(${c.medicineId}, 1)">+</button>
      </div>
    </div>`).join("") || `<p class="muted">Your cart is empty. Add medicines from the catalog or a prescription.</p>`;
}

// ===== Orders & payment =====
let placing = false;
const placeOrder = action(async () => {
  if (placing) return;
  if (!cart.length) throw new Error("Your cart is empty.");
  placing = true;
  try {
    checkoutKey ||= crypto.randomUUID(); // reused on retry so an order is never duplicated
    const order = await api("/orders", "POST", {
      addressId: Number($("checkout-address-select").value),
      paymentMethod: $("checkout-payment-method").value,
      idempotencyKey: checkoutKey
    });
    checkoutKey = null;
    cart = [];
    updateCartBadges();
    await navigate("orders");
    if (order.status === "awaiting_payment") await payOrder(order.id);
    else showToast(`Order ORD-${order.id} placed. You can pay after the prescription is verified.`);
  } finally {
    placing = false;
  }
});

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src; s.onload = resolve;
    s.onerror = () => reject(new Error("Could not load the payment window."));
    document.head.appendChild(s);
  });
}

async function confirmPayment(id, body) {
  orders = await api(`/orders/${id}/verify`, "POST", body);
  renderOrders();
  showToast(`Payment confirmed for ORD-${id}.`);
}

const payOrder = action(async id => {
  const p = await api(`/orders/${id}/pay`, "POST");
  if (p.provider === "simulator") {
    if (confirm(`TEST PAYMENT of ${money(p.amount)}\nNo real money moves. Simulate a successful payment?`)) await confirmPayment(id, {});
    else showToast("Payment not completed. You can pay from this page.");
    return;
  }
  if (!window.Razorpay) await loadScript("https://checkout.razorpay.com/v1/checkout.js");
  new window.Razorpay({
    key: p.keyId, order_id: p.providerOrderId, amount: p.amount, currency: "INR", name: "Quick Meds",
    prefill: { name: me.name, email: me.email, contact: me.phone || "" },
    handler: action(async result => confirmPayment(id, result))
  }).open();
});

const cancelOrder = action(async id => {
  if (!confirm(`Cancel order ORD-${id}?`)) return;
  orders = await api(`/orders/${id}/cancel`, "POST");
  renderOrders();
});

const ORDER_STATUS = {
  awaiting_verification: "Awaiting prescription verification", awaiting_payment: "Awaiting payment",
  processing: "Processing", out_for_delivery: "Out for Delivery", delivered: "Delivered", cancelled: "Cancelled"
};

function renderOrders() {
  $("orders-list").innerHTML = orders.map(o => `
    <div class="list-item">
      <div>
        <strong>ORD-${o.id}</strong> • <span>${money(o.totalPaise)}</span>
        <span class="status-pill ${o.status === "delivered" ? "delivered" : ""}" style="margin-left:8px;">${ORDER_STATUS[o.status]}</span>
        <p class="muted" style="margin:6px 0 0;">
          Items: ${o.items.map(i => `${esc(i.name)} (x${i.qty})`).join(", ")}<br/>
          Payment: ${esc(o.paymentMethod)} (${esc(o.paymentStatus.replace("_", " "))}) • Deliver to: ${esc(o.address)} (${day(o.createdAt)})
        </p>
        <details class="muted"><summary>Tracking history</summary>
          ${o.events.map(e => `<div>${new Date(e.at.replace(" ", "T") + "Z").toLocaleString("en-IN")}: ${ORDER_STATUS[e.status]}${e.note ? ` — ${esc(e.note)}` : ""}</div>`).join("")}
        </details>
      </div>
      <div class="action-row" style="margin-top:0;">
        ${o.status === "awaiting_payment" ? `<button class="btn primary small" onclick="payOrder(${o.id})">Pay Now</button>` : ""}
        ${["awaiting_verification", "awaiting_payment", "processing"].includes(o.status) ? `<button class="btn ghost small" onclick="cancelOrder(${o.id})">Cancel</button>` : ""}
      </div>
    </div>`).join("") || `<p class="muted">No orders yet.</p>`;
}

// ===== Reminders, doses & refills =====
const addSchedule = action(async function (e) {
  e.preventDefault();
  const form = e.target;
  await api("/schedules", "POST", { medicineId: Number($("sch-med").value), time: $("sch-time").value, note: $("sch-note").value, remaining: Number($("sch-remaining").value) });
  form.reset();
  await navigate("reminders");
  showToast("Schedule saved.");
});

const logDose = action(async (id, status) => {
  await api(`/schedules/${id}/dose`, "POST", { status });
  await navigate("reminders");
  showToast(`Logged as ${status}.`);
});

const addSupply = action(async id => {
  const s = schedules.find(x => x.id === id);
  const extra = prompt(`How many doses of ${s.name} did you add?`);
  if (!extra) return;
  await api(`/schedules/${id}`, "PATCH", { time: s.time, note: s.note, remaining: s.remaining + Number(extra) });
  navigate("reminders");
});

const removeSchedule = action(async id => {
  if (!confirm("Remove this schedule?")) return;
  await api(`/schedules/${id}`, "DELETE");
  navigate("reminders");
});

const triggerVerifiedReorder = action(async medId => {
  cart = await api("/cart");
  await changeQty(medId, 1);
  navigate("medicines");
  showToast("Refill added to your cart. Review and place the order to approve it.");
});

const renderAdherence = action(async history => {
  if (!medicines.length) medicines = await api("/medicines");
  if ($("sch-med").options.length === 0) $("sch-med").innerHTML = medicines.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join("");
  $("adherence-list").innerHTML = schedules.map(s => `
    <div class="list-item">
      <div>
        <strong>${esc(s.name)}</strong>
        <span class="status-pill ${s.today === "Taken" ? "taken" : ""}" style="margin-left:8px;">${s.today || "Pending"}</span>
        <p class="muted" style="margin:4px 0 0;">
          ${s.time}${s.note ? ` (${esc(s.note)})` : ""} • Remaining: <strong>${s.remaining} doses</strong>
          ${s.refillDue ? '<span style="color:#e11d48; font-weight:600;"> (Refill Recommended)</span>' : ""}
        </p>
      </div>
      <div class="action-row" style="margin-top:0;">
        <button class="btn secondary small" onclick="logDose(${s.id}, 'Taken')">Taken</button>
        <button class="btn ghost small" onclick="logDose(${s.id}, 'Skipped')">Skip</button>
        <button class="btn ghost small" onclick="logDose(${s.id}, 'Missed')">Missed</button>
        <button class="btn ghost small" onclick="addSupply(${s.id})">Add Supply</button>
        <button class="btn ghost small" onclick="removeSchedule(${s.id})">Remove</button>
        ${s.refillDue ? `<button class="btn primary small" onclick="triggerVerifiedReorder(${s.medicineId})">Approve Refill</button>` : ""}
      </div>
    </div>`).join("") || `<p class="muted">No schedules yet. Add one above.</p>`;
  $("dose-history").innerHTML = history.map(h => `<div class="list-item"><span>${h.day} • ${h.time} • ${esc(h.name)}</span><span class="status-pill">${h.status}</span></div>`).join("") || `<p class="muted">No doses logged yet.</p>`;
});

function enableAlerts() {
  if (!("Notification" in window)) return showToast("This browser does not support alerts.");
  Notification.requestPermission().then(p => showToast(p === "granted" ? "Alerts enabled." : "Alerts are blocked."));
}

const pollReminders = async () => {
  try {
    for (const n of await api("/notifications/poll", "POST")) {
      showToast(n.message);
      if (window.Notification?.permission === "granted") new Notification("Quick Meds", { body: n.message });
    }
  } catch { /* retried on the next poll */ }
};

// ===== Profile & dashboard =====
function renderProfile() {
  $("prof-name").value = me.name;
  $("prof-email").value = me.email;
  $("prof-phone").value = me.phone || "";
  $("address-list").innerHTML = me.addresses.map(a => `
    <div class="list-item">
      <span>${esc(a.line)}</span>
      <button class="btn danger small" onclick="removeAddress(${a.id})">Remove</button>
    </div>`).join("");
}

function renderDashboard() {
  $("stat-rx").textContent = prescriptions.length;
  $("stat-orders").textContent = orders.filter(o => !["delivered", "cancelled"].includes(o.status)).length;
  const taken = schedules.filter(s => s.today === "Taken").length;
  $("stat-adherence").textContent = schedules.length ? `${Math.round(taken / schedules.length * 100)}%` : "—";
}

async function initApp() {
  $("auth-view").classList.add("hidden");
  $("app-shell").classList.remove("hidden");
  $("sidebar-username").textContent = me.name;
  cart = await api("/cart");
  updateCartBadges();
  await navigate("home");
  clearInterval(pollTimer);
  pollTimer = setInterval(pollReminders, 60000);
  pollReminders();
}

(async () => {
  localStorage.removeItem("quickMedsState"); // the old prototype stored plain-text passwords here
  try {
    appConfig = await api("/config");
    if (appConfig.demo) document.querySelectorAll(".demo-only").forEach(el => el.classList.remove("hidden"));
  } catch (err) {
    showToast(err.message);
    return;
  }
  try { me = await api("/me"); } catch { return; /* not signed in */ }
  initApp();
})();

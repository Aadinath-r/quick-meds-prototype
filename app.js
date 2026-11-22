const MEDICINES_DB = [
  { id: 101, name: "Dolo 650", generic: "Paracetamol 650mg", brand: "Micro Labs", form: "Tablet", price: 32.00, rxRequired: false },
  { id: 102, name: "Augmentin 625 Duo", generic: "Amoxicillin 500mg + Clavulanic Acid 125mg", brand: "GSK", form: "Tablet", price: 223.50, rxRequired: true },
  { id: 103, name: "Pan-D", generic: "Pantoprazole 40mg + Domperidone 30mg", brand: "Alkem", form: "Capsule", price: 199.00, rxRequired: true },
  { id: 104, name: "Benadryl Cough Formula", generic: "Diphenhydramine + Ammonium Chloride", brand: "Johnson & Johnson", form: "Syrup", price: 129.00, rxRequired: false },
  { id: 105, name: "Asthalin 100mcg", generic: "Salbutamol 100mcg", brand: "Cipla", form: "Inhaler", price: 158.00, rxRequired: true },
  { id: 106, name: "Telma 40", generic: "Telmisartan 40mg", brand: "Glenmark", form: "Tablet", price: 245.00, rxRequired: true },
  { id: 107, name: "Azithral 500", generic: "Azithromycin 500mg", brand: "Alembic", form: "Tablet", price: 135.00, rxRequired: true },
  { id: 108, name: "Crocin Advance", generic: "Paracetamol 500mg", brand: "Haleon", form: "Tablet", price: 25.00, rxRequired: false },
  { id: 109, name: "Montair LC", generic: "Montelukast 10mg + Levocetirizine 5mg", brand: "Cipla", form: "Tablet", price: 215.00, rxRequired: true },
  { id: 110, name: "Allegra 120", generic: "Fexofenadine 120mg", brand: "Sanofi", form: "Tablet", price: 230.00, rxRequired: false },
  { id: 111, name: "Ecosprin 75", generic: "Aspirin 75mg", brand: "USV", form: "Tablet", price: 18.00, rxRequired: true },
  { id: 112, name: "Atorva 10", generic: "Atorvastatin 10mg", brand: "Zydus", form: "Tablet", price: 95.00, rxRequired: true },
  { id: 113, name: "Metformin 500 SR", generic: "Metformin Hydrochloride 500mg", brand: "USV", form: "Tablet", price: 48.00, rxRequired: true },
  { id: 114, name: "Glycomet-GP 2", generic: "Glimepiride 2mg + Metformin 500mg", brand: "USV", form: "Tablet", price: 165.00, rxRequired: true },
  { id: 115, name: "Limcee 500", generic: "Ascorbic Acid (Vitamin C) 500mg", brand: "Abbott", form: "Tablet", price: 28.00, rxRequired: false },
  { id: 116, name: "Shelcal 500", generic: "Calcium 500mg + Vitamin D3 250IU", brand: "Torrent", form: "Tablet", price: 132.00, rxRequired: false },
  { id: 117, name: "Uprise-D3 60K", generic: "Cholecalciferol 60,000 IU", brand: "Alkem", form: "Capsule", price: 145.00, rxRequired: false },
  { id: 118, name: "Becosules Z", generic: "B-Complex + Vitamin C + Zinc", brand: "Pfizer", form: "Capsule", price: 54.00, rxRequired: false },
  { id: 119, name: "Omez 20", generic: "Omeprazole 20mg", brand: "Dr. Reddy's", form: "Capsule", price: 62.00, rxRequired: false },
  { id: 120, name: "Rantac 150", generic: "Ranitidine 150mg", brand: "JB Chemicals", "form": "Tablet", price: 36.00, rxRequired: false },
  { id: 121, name: "Cifran 500", generic: "Ciprofloxacin 500mg", brand: "Sun Pharma", form: "Tablet", price: 84.00, rxRequired: true },
  { id: 122, name: "Moxikind-CV 625", generic: "Amoxicillin 500mg + Clavulanic Acid 125mg", brand: "Mankind", form: "Tablet", price: 188.00, rxRequired: true },
  { id: 123, name: "Ascoril D Plus", generic: "Phenylephrine + Chlorpheniramine + Dextromethorphan", brand: "Glenmark", form: "Syrup", price: 138.00, rxRequired: false },
  { id: 124, name: "Serlift 50", generic: "Sertraline 50mg", brand: "Torrent", form: "Tablet", price: 152.00, rxRequired: true },
  { id: 125, name: "Nexpro RD 40", generic: "Esomeprazole 40mg + Domperidone 30mg", brand: "Torrent", form: "Capsule", price: 176.00, rxRequired: true },
  { id: 126, name: "Betadine 10% Ointment", generic: "Povidone-Iodine 10% w/w", brand: "Win-Medicare", form: "Ointment", price: 115.00, rxRequired: false },
  { id: 127, name: "Refresh Tears Drops", generic: "Carboxymethylcellulose 0.5%", brand: "Allergan", form: "Drops", price: 210.00, rxRequired: false }
];

const DEFAULT_STATE = {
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
      medicines: [102, 103],
      extractedNotes: ["Augmentin 625 Duo (1-0-1)", "Pan-D (1-0-0)"]
    }
  ],
  cart: [],
  orders: [
    {
      id: "ORD-4412",
      date: "2026-11-12",
      items: ["Dolo 650 (x2)", "Pan-D (x1)"],
      total: 263.00,
      paymentMethod: "UPI / Instant Pay",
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

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem("quickMedsState"));
    if (!saved || !Array.isArray(saved.users)) {
      return structuredClone(DEFAULT_STATE);
    }
    return {
      ...structuredClone(DEFAULT_STATE),
      ...saved
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

let state = loadState();
let pendingRxDraft = null;
let toastTimer = null;

function saveState() {
  localStorage.setItem("quickMedsState", JSON.stringify(state));
}

function syncCurrentUserToUsersList() {
  if (!state.currentUser) return;
  const idx = state.users.findIndex(u => u.email.toLowerCase() === state.currentUser.email.toLowerCase());
  if (idx > -1) {
    state.users[idx] = {
      ...state.currentUser,
      addresses: [...state.currentUser.addresses]
    };
  }
}

function showToast(msg) {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add("hidden");
  }, 3200);
}

// =========================================================
// AUTHENTICATION & PROFILE MANAGEMENT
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

  state.currentUser = { ...user, addresses: [...user.addresses] };
  saveState();
  initApp();
  showToast(`Welcome back, ${state.currentUser.name}!`);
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
  state.currentUser = { ...newUser, addresses: [...newUser.addresses] };
  saveState();
  initApp();
  showToast("Account created & logged in securely!");
}

function handleLogout() {
  syncCurrentUserToUsersList();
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
  syncCurrentUserToUsersList();
  saveState();
  document.getElementById("sidebar-username").textContent = newName;
  showToast("Profile updated!");
}

function addAddress() {
  const input = document.getElementById("new-address-input");
  const val = input.value.trim();
  if (!val) {
    showToast("Please enter a valid delivery address.");
    return;
  }
  state.currentUser.addresses.push(val);
  input.value = "";
  syncCurrentUserToUsersList();
  saveState();
  renderProfile();
  renderCart();
  showToast("Delivery address added.");
}

function removeAddress(index) {
  if (state.currentUser.addresses.length <= 1) {
    showToast("At least one delivery address is required.");
    return;
  }
  state.currentUser.addresses.splice(index, 1);
  syncCurrentUserToUsersList();
  saveState();
  renderProfile();
  renderCart();
  showToast("Delivery address removed.");
}

// =========================================================
// NAVIGATION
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
// PRESCRIPTION DATA EXTRACTION (OCR + TEXT + CATALOG MATCH)
// =========================================================
function parsePrescriptionText(rawText) {
  const lines = rawText
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  const matchedMap = new Map();
  const dosageRegex = /(\d-\d-\d|\d+\s*(?:mg|mcg|iu|ml|tab|cap)|once\s+\w+|sos)/i;

  for (const line of lines) {
    const low = line.toLowerCase();
    for (const med of MEDICINES_DB) {
      const medNameLow = med.name.toLowerCase();
      const firstWord = medNameLow.split(/\s+/)[0];
      const genericFirstWord = med.generic.toLowerCase().split(/\s+/)[0];

      const isMatch =
        low.includes(medNameLow) ||
        (firstWord.length >= 4 && low.includes(firstWord)) ||
        (genericFirstWord.length >= 6 && low.includes(genericFirstWord));

      if (isMatch) {
        const doseMatch = line.match(dosageRegex);
        matchedMap.set(med.id, {
          medId: med.id,
          dosage: doseMatch ? doseMatch[0] : "As directed",
          line
        });
      }
    }
  }

  return Array.from(matchedMap.values());
}

async function handleRxUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const statusEl = document.getElementById("ocr-status");
  const isImage = file.type.startsWith("image/");
  const isText = file.type.startsWith("text/") || /\.(txt|csv|md)$/i.test(file.name);

  try {
    if (isImage && window.Tesseract) {
      statusEl.textContent = `Scanning photo "${file.name}" with OCR...`;
      const result = await Tesseract.recognize(file, "eng", {
        logger: m => {
          if (m.status === "recognizing text" && typeof m.progress === "number") {
            statusEl.textContent = `Scanning "${file.name}"... ${Math.round(m.progress * 100)}%`;
          }
        }
      });
      const extractedText = result.data.text || "";
      statusEl.textContent = `OCR completed for "${file.name}".`;
      openVerificationFromText(file.name, extractedText);
    } else if (isText) {
      const textContent = await file.text();
      statusEl.textContent = `Loaded document "${file.name}".`;
      openVerificationFromText(file.name, textContent);
    } else {
      statusEl.textContent = `Uploaded "${file.name}". Select or verify prescribed medicines below.`;
      openVerificationFromText(file.name, `Document uploaded: ${file.name}`);
    }
  } catch (err) {
    statusEl.textContent = `Could not auto-read "${file.name}". Please select medicines manually below.`;
    openVerificationFromText(file.name, `Fallback mode for ${file.name}`);
  } finally {
    event.target.value = "";
  }
}

function simulateUnclearRx() {
  const sampleRx = [
    "Dr. R. Sharma, MD | Date: 2026-11-22",
    "1. Tab. Augmentin 625 Duo - 1-0-1 x 5 days",
    "2. Cap. Pan-D - 1-0-0 before breakfast",
    "3. Tab. Montair LC - 0-0-1 at night",
    "4. Cap. Uprise-D3 60K - once weekly"
  ].join("\n");
  document.getElementById("rx-raw-text-input").value = sampleRx;
  openVerificationFromText("sample_prescription_sheet.txt", sampleRx);
}

function extractFromPastedText() {
  const rawText = document.getElementById("rx-raw-text-input").value.trim();
  if (!rawText) {
    showToast("Paste or type prescription text first.");
    return;
  }
  openVerificationFromText("pasted_prescription.txt", rawText);
}

function openVerificationFromText(fileName, rawText) {
  const detected = parsePrescriptionText(rawText);
  const detectedIds = detected.map(d => d.medId);

  pendingRxDraft = {
    id: "RX-" + Math.floor(100 + Math.random() * 900),
    fileName,
    date: new Date().toISOString().split("T")[0],
    medicines: detectedIds,
    detectedDetails: detected,
    rawText
  };

  document.getElementById("preview-filename").textContent = fileName;
  document.getElementById("ocr-raw-preview").textContent =
    rawText.trim() || "(No readable text detected — check items below)";

  const list = document.getElementById("extracted-items-list");
  list.innerHTML = MEDICINES_DB.map(med => {
    const found = detected.find(d => d.medId === med.id);
    const checked = Boolean(found);
    return `
      <label class="list-item">
        <span>
          <strong>${med.name}</strong> <small class="muted">(${med.generic} • ${med.form})</small>
          ${found ? `<span class="status-pill verified" style="margin-left:6px;">Detected: ${found.dosage}</span>` : ""}
        </span>
        <input type="checkbox" value="${med.id}" ${checked ? "checked" : ""} />
      </label>
    `;
  }).join("");

  document.getElementById("rx-verify-panel").classList.remove("hidden");
  showToast(
    detectedIds.length > 0
      ? `Fetched ${detectedIds.length} matching medicine(s) from ${fileName}.`
      : `Opened ${fileName} — select matching medicines to verify.`
  );
}

function confirmRxVerification() {
  if (!pendingRxDraft) return;
  const checkedBoxes = document.querySelectorAll("#extracted-items-list input[type='checkbox']:checked");
  const selectedIds = Array.from(checkedBoxes).map(cb => Number(cb.value));

  if (selectedIds.length === 0) {
    showToast("Select at least one verified medicine.");
    return;
  }

  pendingRxDraft.medicines = selectedIds;
  pendingRxDraft.status = "Verified";
  pendingRxDraft.extractedNotes = selectedIds.map(id => {
    const med = MEDICINES_DB.find(m => m.id === id);
    const det = pendingRxDraft.detectedDetails?.find(d => d.medId === id);
    return `${med ? med.name : id} (${det ? det.dosage : "As directed"})`;
  });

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
    const notes = rx.extractedNotes && rx.extractedNotes.length
      ? rx.extractedNotes.join(", ")
      : rx.medicines.map(id => MEDICINES_DB.find(m => m.id === id)?.name).filter(Boolean).join(", ");
    return `
      <div class="list-item">
        <div>
          <strong>${rx.fileName}</strong> <span class="status-pill verified">${rx.status}</span>
          <p class="muted" style="margin:4px 0 0;">ID: ${rx.id} • Date: ${rx.date}<br/>Medicines: ${notes}</p>
        </div>
        <button class="btn primary small" onclick="pullRxToCart('${rx.id}')">Pull Items to Cart</button>
      </div>
    `;
  }).join("");
}

// =========================================================
// MEDICINE SEARCH & CART
// =========================================================
function renderCatalog() {
  const countEl = document.getElementById("catalog-count");
  if (countEl) countEl.textContent = MEDICINES_DB.length;

  const query = document.getElementById("med-search-input").value.toLowerCase();
  const formFilter = document.getElementById("med-form-filter").value;

  const filtered = MEDICINES_DB.filter(med => {
    const matchesText =
      med.name.toLowerCase().includes(query) ||
      med.generic.toLowerCase().includes(query) ||
      med.brand.toLowerCase().includes(query);
    const matchesForm = formFilter === "ALL" || med.form === formFilter;
    return matchesText && matchesForm;
  });

  document.getElementById("catalog-list").innerHTML = filtered.map(med => `
    <div class="med-card">
      <div>
        <span class="med-tag">${med.form}</span>
        ${med.rxRequired ? '<span class="med-tag">Rx Required</span>' : '<span class="med-tag">OTC</span>'}
        <h4 style="margin-top:8px;">${med.name}</h4>
        <small class="muted" style="display:block;">${med.generic}</small>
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
  const med = MEDICINES_DB.find(m => m.id === medId);
  if (!med) return;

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
    if (!med) return "";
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
// CHECKOUT & FULFILLMENT TRACKING
// =========================================================
function placeOrder() {
  if (state.cart.length === 0) {
    showToast("Your cart is empty.");
    return;
  }

  const address = document.getElementById("checkout-address-select").value;
  const paymentMethod = document.getElementById("checkout-payment-method").value;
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
    paymentMethod,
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
  showToast(`Payment confirmed via ${paymentMethod}! Order ${newOrder.id} placed.`);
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
            Payment: ${order.paymentMethod || "UPI / Instant Pay"} • Deliver to: ${order.address} (${order.date})
          </p>
        </div>
        ${!isDelivered ? `<button class="btn secondary small" onclick="advanceOrderStage('${order.id}')">Simulate Next Delivery Stage</button>` : ""}
      </div>
    `;
  }).join("");
}

// =========================================================
// ADHERENCE & VERIFIED REFILLS
// =========================================================
function logDose(scheduleId, newStatus) {
  const entry = state.adherence.find(a => a.id === scheduleId);
  if (!entry) return;

  if (newStatus === "Taken") {
    if (entry.remainingDoses <= 0) {
      showToast(`${entry.medName} has 0 doses left — use Verified Reorder!`);
      return;
    }
    entry.remainingDoses -= 1;
  }

  entry.status = newStatus;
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
            ${lowStock ? '<span style="color:#e11d48; font-weight:600;"> (Refill Recommended!)</span>' : ""}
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

if (state.currentUser) {
  initApp();
}
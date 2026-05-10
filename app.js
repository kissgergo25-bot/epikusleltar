import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ===== Supabase =====
const SUPABASE_URL = "https://qnpdyhhryptcyujekcqp.supabase.co";
const SUPABASE_KEY = "sb_publishable_JscJ4Mvs8ps7ExBvT7IO8A_XHiXmUAy";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// ===== Állapot =====
let currentUser = null; // {id, username, isAdmin}
let products = [];      // {id, name, qty, critical, fields[6]}
let carts = [];         // {id, owner, recipient, items[{productId, qty}], closed}
let logs = [];          // {id, time, user, type, productName, delta, cartId, message}

// ===== Segédfüggvények =====
function formatDateTime(iso) {
  const d = new Date(iso);
  return d.toLocaleString("hu-HU");
}

async function logEvent(type, productName, delta, cartId, message) {
  const entry = {
    time: new Date().toISOString(),
    user: currentUser ? currentUser.username : "ismeretlen",
    type,
    productName: productName || "",
    delta: delta || 0,
    cartId: cartId || null,
    message: message || ""
  };

  const { data, error } = await supabase.from("logs").insert(entry).select().single();
  if (!error && data) {
    logs.unshift(data);
  }
}

// ===== DOM elemek =====

// Login / main
const loginView = document.getElementById("login-view");
const mainView = document.getElementById("main-view");
const loginUsername = document.getElementById("login-username");
const loginPassword = document.getElementById("login-password");
const loginButton = document.getElementById("login-button");
const loginError = document.getElementById("login-error");

const currentUserLabel = document.getElementById("current-user-label");
const btnLogout = document.getElementById("btn-logout");
const btnAdmin = document.getElementById("btn-admin");

// Felső gombok
const btnCritical = document.getElementById("btn-critical");
const btnLogs = document.getElementById("btn-logs");
const btnExportInventory = document.getElementById("btn-export-inventory");
const btnNewProduct = document.getElementById("btn-new-product");
const btnDeleteAll = document.getElementById("btn-delete-all");
const btnNewCart = document.getElementById("btn-new-cart");

const unclosedCartsWarning = document.getElementById("unclosed-carts-warning");

// Termékek / kosarak
const productListEl = document.getElementById("product-list");
const cartListEl = document.getElementById("cart-list");
const searchInput = document.getElementById("search-input");

// Product modal
const productModal = document.getElementById("product-modal");
const productModalTitle = document.getElementById("product-modal-title");
const productModalClose = document.getElementById("product-modal-close");
const productModalSave = document.getElementById("product-modal-save");
const pmName = document.getElementById("pm-name");
const pmQty = document.getElementById("pm-qty");
const pmCritical = document.getElementById("pm-critical");
const pmF1 = document.getElementById("pm-f1");
const pmF2 = document.getElementById("pm-f2");
const pmF3 = document.getElementById("pm-f3");
const pmF4 = document.getElementById("pm-f4");
const pmF5 = document.getElementById("pm-f5");
const pmF6 = document.getElementById("pm-f6");
let productModalMode = null; // "new" | "edit"
let productModalProductId = null;

// Income modal
const incomeModal = document.getElementById("income-modal");
const incomeModalClose = document.getElementById("income-modal-close");
const incomeModalSave = document.getElementById("income-modal-save");
const incomeProductInfo = document.getElementById("income-product-info");
const incomeAmount = document.getElementById("income-amount");
let incomeProductId = null;

// Cart modal
const cartModal = document.getElementById("cart-modal");
const cartModalClose = document.getElementById("cart-modal-close");
const cartModalSave = document.getElementById("cart-modal-save");
const cartRecipient = document.getElementById("cart-recipient");

// Cart select modal
const cartSelectModal = document.getElementById("cart-select-modal");
const cartSelectList = document.getElementById("cart-select-list");
const cartSelectQty = document.getElementById("cart-select-qty");
const cartSelectProductInfo = document.getElementById("cart-select-product-info");
const cartSelectClose = document.getElementById("cart-select-close");
const cartSelectConfirm = document.getElementById("cart-select-confirm");
let cartSelectProductId = null;

// Wipe modal
const wipeModal = document.getElementById("wipe-modal");
const wipeModalClose = document.getElementById("wipe-modal-close");
const wipeModalConfirm = document.getElementById("wipe-modal-confirm");
const wipeCode = document.getElementById("wipe-code");

// Log view
const logView = document.getElementById("log-view");
const logSearchInput = document.getElementById("log-search-input");
const btnLogFilterIn = document.getElementById("btn-log-filter-in");
const btnLogFilterOut = document.getElementById("btn-log-filter-out");
const btnLogClose = document.getElementById("btn-log-close");
const btnLogExport = document.getElementById("btn-log-export");
const btnLogClear = document.getElementById("btn-log-clear");
const logListEl = document.getElementById("log-list");
let logFilterType = null; // null | "in" | "out"

// ===== Overlay helper =====
function showOverlay(el) {
  el.classList.remove("hidden");
}
function hideOverlay(el) {
  el.classList.add("hidden");
}

// ===== Admin gomb =====
btnAdmin.addEventListener("click", () => {
  window.location.href = "admin.html";
});

// ===== Login =====
loginButton.addEventListener("click", handleLogin);

async function handleLogin() {
  const u = loginUsername.value.trim();
  const p = loginPassword.value;

  if (!u || !p) {
    loginError.textContent = "Add meg a felhasználónevet és jelszót.";
    return;
  }

  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("username", u)
    .eq("password", p)
    .maybeSingle();

  if (error || !data) {
    loginError.textContent = "Hibás felhasználónév vagy jelszó.";
    return;
  }

  currentUser = {
    id: data.id,
    username: data.username,
    isAdmin: !!data.isAdmin
  };

  localStorage.setItem("currentUser", JSON.stringify(currentUser));

  loginError.textContent = "";
  loginView.classList.add("hidden");
  mainView.classList.remove("hidden");

  currentUserLabel.textContent =
    `Bejelentkezve: ${currentUser.username} (${currentUser.isAdmin ? "admin" : "felhasználó"})`;

  await loadAllData();
  applyAdminVisibility();
  renderProducts();
  renderCarts();
  checkUnclosedCartsWarning();
}

// ===== Logout =====
btnLogout.addEventListener("click", handleLogout);

function handleLogout() {
  currentUser = null;
  localStorage.removeItem("currentUser");
  mainView.classList.add("hidden");
  logView.classList.add("hidden");
  loginView.classList.remove("hidden");
  loginUsername.value = "";
  loginPassword.value = "";
}

// ===== Admin-only elemek =====
function applyAdminVisibility() {
  const adminEls = document.querySelectorAll(".admin-only");
  adminEls.forEach(el => {
    if (currentUser && currentUser.isAdmin) {
      el.style.display = "inline-flex";
    } else {
      el.style.display = "none";
    }
  });
}

// ===== Adatok betöltése =====
async function loadAllData() {
  const [prodRes, cartRes, logRes] = await Promise.all([
    supabase.from("product").select("*").order("name", { ascending: true }),
    supabase.from("carts").select("*"),
    supabase.from("logs").select("*").order("time", { ascending: false })
  ]);

  if (!prodRes.error) products = prodRes.data || [];
  if (!cartRes.error) carts = cartRes.data || [];
  if (!logRes.error) logs = logRes.data || [];
}

// ===== Termékek renderelése =====
function renderProducts() {
  const term = (searchInput.value || "").toLowerCase();
  productListEl.innerHTML = "";
  let list = products.slice();

  if (term) {
    list = list.filter(p => {
      const fields = [p.name, ...(p.fields || [])].join(" ").toLowerCase();
      return fields.includes(term);
    });
  }

  const openCartsAll = carts.filter(c => !c.closed);

  list.forEach(p => {
    const card = document.createElement("div");
    card.className = "product-card";
    if (p.critical && p.qty <= p.critical) {
      card.classList.add("critical");
    }

    const header = document.createElement("div");
    header.className = "product-header";

    const nameEl = document.createElement("div");
    nameEl.className = "product-name";
    nameEl.textContent = p.name;

    const qtyEl = document.createElement("div");
    qtyEl.className = "product-qty";

    let reservedQty = 0;
    openCartsAll.forEach(cart => {
      const item = (cart.items || []).find(i => i.productId === p.id);
      if (item) reservedQty += item.qty;
    });

    const available = p.qty - reservedQty;

    qtyEl.innerHTML = `
      <span class="qty-value">Darab: ${p.qty}</span>
      ${p.critical ? ` | <span class="qty-critical-value">Kritikus: ${p.critical}</span>` : ""}
      <br>
      <span class="qty-available">Elérhető darab: ${available}</span>
    `;

    if (p.critical && p.qty <= p.critical) {
      qtyEl.querySelector(".qty-value").classList.add("qty-critical");
      if (p.critical) qtyEl.querySelector(".qty-critical-value").classList.add("qty-critical");
    } else {
      qtyEl.querySelector(".qty-value").classList.add("qty-ok");
      if (p.critical) qtyEl.querySelector(".qty-critical-value").classList.add("qty-ok");
    }

    if (available <= 0) {
      qtyEl.querySelector(".qty-available").style.color = "#d32f2f";
      qtyEl.querySelector(".qty-available").style.fontWeight = "bold";
    } else {
      qtyEl.querySelector(".qty-available").style.color = "#2e7d32";
      qtyEl.querySelector(".qty-available").style.fontWeight = "bold";
    }

    header.appendChild(nameEl);
    header.appendChild(qtyEl);

    const meta = document.createElement("div");
    meta.className = "product-meta";
    const fieldNames = ["Méret", "Irány", "Polc", "Hely", "Megjegyzés", "Egyéb"];

    (p.fields || []).forEach((f, idx) => {
      if (f && f.trim() !== "") {
        const line = document.createElement("span");
        line.textContent = `${fieldNames[idx]}: ${f}`;
        meta.appendChild(line);
      }
    });

    openCartsAll.forEach(cart => {
      const item = (cart.items || []).find(i => i.productId === p.id);
      if (item) {
        const line = document.createElement("span");
        line.style.color = "#f36f21";
        line.style.fontWeight = "bold";
        line.textContent =
          `Kosárban: ${item.qty} db | Létrehozta: ${cart.owner} | Kinek: ${cart.recipient}`;
        meta.appendChild(line);
      }
    });

    const footer = document.createElement("div");
    footer.className = "product-footer";

    const btnIn = document.createElement("button");
    btnIn.className = "btn primary";
    btnIn.textContent = "Bevétel";
    btnIn.addEventListener("click", () => openIncomeModal(p.id));

    const btnOut = document.createElement("button");
    btnOut.className = "btn secondary";
    btnOut.textContent = "Kiadás";
    btnOut.addEventListener("click", () => addProductToCartPrompt(p.id));

    footer.appendChild(btnIn);
    footer.appendChild(btnOut);

    if (currentUser && currentUser.isAdmin) {
      const btnEdit = document.createElement("button");
      btnEdit.className = "btn secondary";
      btnEdit.textContent = "Szerkesztés";
      btnEdit.addEventListener("click", () => openProductModal("edit", p.id));

      const btnDel = document.createElement("button");
      btnDel.className = "btn danger";
      btnDel.textContent = "Törlés";
      btnDel.addEventListener("click", () => deleteProduct(p.id));

      footer.appendChild(btnEdit);
      footer.appendChild(btnDel);
    }

    card.appendChild(header);
    card.appendChild(meta);
    card.appendChild(footer);
    productListEl.appendChild(card);
  });
}

// ===== Kritikus mennyiség lista =====
btnCritical.addEventListener("click", showCriticalProducts);

function showCriticalProducts() {
  const critical = products.filter(p => p.critical && p.qty <= p.critical);
  if (!critical.length) {
    alert("Nincs kritikus mennyiségű termék.");
    return;
  }
  const names = critical
    .map(p => `${p.name} (darab: ${p.qty}, kritikus: ${p.critical})`)
    .join("\n");
  alert("Kritikus termékek:\n\n" + names);
}

// ===== Termék modal =====
btnNewProduct.addEventListener("click", () => openProductModal("new"));

function openProductModal(mode, productId) {
  productModalMode = mode;
  productModalProductId = productId || null;
  if (mode === "new") {
    productModalTitle.textContent = "Új termék felvétele";
    pmName.value = "";
    pmQty.value = "0";
    pmCritical.value = "";
    pmF1.value = pmF2.value = pmF3.value = pmF4.value = pmF5.value = pmF6.value = "";
  } else {
    const p = products.find(x => x.id === productId);
    if (!p) return;
    productModalTitle.textContent = "Termék szerkesztése";
    pmName.value = p.name;
    pmQty.value = p.qty;
    pmCritical.value = p.critical || "";
    const fields = p.fields || [];
    pmF1.value = fields[0] || "";
    pmF2.value = fields[1] || "";
    pmF3.value = fields[2] || "";
    pmF4.value = fields[3] || "";
    pmF5.value = fields[4] || "";
    pmF6.value = fields[5] || "";
  }
  showOverlay(productModal);
}

productModalClose.addEventListener("click", () => hideOverlay(productModal));

productModalSave.addEventListener("click", saveProductFromModal);

async function saveProductFromModal() {
  const name = pmName.value.trim();
  const qty = parseInt(pmQty.value || "0", 10);
  const critical = pmCritical.value ? parseInt(pmCritical.value, 10) : null;
  const fields = [pmF1.value, pmF2.value, pmF3.value, pmF4.value, pmF5.value, pmF6.value];

  if (!name) {
    alert("A név kötelező.");
    return;
  }
  if (qty < 0 || isNaN(qty)) {
    alert("Érvénytelen darabszám.");
    return;
  }

  if (productModalMode === "new") {
    const p = { name, qty, critical, fields };
    const { error } = await supabase.from("product").insert(p);
    if (error) {
      alert("Hiba történt a termék felvételekor.");
      return;
    }
    await logEvent("create", name, qty, null, "Új termék felvétele");
  } else {
    const p = products.find(x => x.id === productModalProductId);
    if (!p) return;
    const oldQty = p.qty;
    const { error } = await supabase
      .from("product")
      .update({ name, qty, critical, fields })
      .eq("id", p.id);
    if (error) {
      alert("Hiba történt a termék módosításakor.");
      return;
    }
    await logEvent("edit", name, qty - oldQty, null, "Termék módosítása");
  }

  await loadAllData();
  renderProducts();
  hideOverlay(productModal);
}

// ===== Termék törlése =====
async function deleteProduct(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  if (!confirm(`Biztosan törli a(z) "${p.name}" terméket?`)) return;

  const { error } = await supabase.from("product").delete().eq("id", id);
  if (error) {
    alert("Hiba történt a törléskor.");
    return;
  }

  await logEvent("delete", p.name, 0, null, "Termék törlése");
  await loadAllData();
  renderProducts();
}

// ===== Bevétel =====
function openIncomeModal(productId) {
  const p = products.find(x => x.id === productId);
  if (!p) return;
  incomeProductId = productId;
  incomeProductInfo.textContent = `${p.name} (jelenlegi darab: ${p.qty})`;
  incomeAmount.value = "";
  showOverlay(incomeModal);
}

incomeModalClose.addEventListener("click", () => hideOverlay(incomeModal));

incomeModalSave.addEventListener("click", saveIncome);

async function saveIncome() {
  const amount = parseInt(incomeAmount.value || "0", 10);
  if (!amount || amount <= 0) {
    alert("Csak pozitív egész szám adható meg.");
    return;
  }
  const p = products.find(x => x.id === incomeProductId);
  if (!p) return;

  const newQty = p.qty + amount;
  const { error } = await supabase
    .from("product")
    .update({ qty: newQty })
    .eq("id", p.id);

  if (error) {
    alert("Hiba történt a bevétel rögzítésekor.");
    return;
  }

  await logEvent("in", p.name, amount, null, "Bevétel");
  await loadAllData();
  renderProducts();
  hideOverlay(incomeModal);
}

// ===== Kosarak =====
btnNewCart.addEventListener("click", async () => {
  cartRecipient.innerHTML = "";

  const { data: recs, error } = await supabase
    .from("recipients")
    .select("*")
    .eq("active", true)
    .order("name", { ascending: true });

  if (error) {
    alert("Hiba történt a címzettek betöltésekor.");
    return;
  }

  recs.forEach(r => {
    const opt = document.createElement("option");
    opt.value = r.name;
    opt.textContent = r.name;
    cartRecipient.appendChild(opt);
  });

  showOverlay(cartModal);
});

cartModalClose.addEventListener("click", () => hideOverlay(cartModal));

cartModalSave.addEventListener("click", createCart);

async function createCart() {
  const recipient = cartRecipient.value.trim();

  if (!recipient) {
    alert("Válassza ki, kinek hozza létre a kosarat.");
    return;
  }

  const { data: existing, error: errCheck } = await supabase
    .from("carts")
    .select("*")
    .eq("recipient", recipient)
    .eq("closed", false);

  if (!errCheck && existing && existing.length > 0) {
    alert("Ennek a személynek már van nyitott kosara. Zárják le a kosarat vagy jelezd egy adminnak.");
    return;
  }

  const cart = {
    owner: currentUser.username,
    recipient,
    items: [],
    closed: false
  };

  const { error } = await supabase.from("carts").insert(cart);
  if (error) {
    alert("Hiba történt a kosár létrehozásakor.");
    return;
  }

  await loadAllData();
  renderCarts();
  hideOverlay(cartModal);
}

function renderCarts() {
  cartListEl.innerHTML = "";

  let openCarts;
  if (currentUser && currentUser.isAdmin) {
    openCarts = carts.filter(c => !c.closed);
  } else if (currentUser) {
    openCarts = carts.filter(c => !c.closed && c.owner === currentUser.username);
  } else {
    openCarts = [];
  }

  openCarts.forEach(c => {
    const card = document.createElement("div");
    card.className = "cart-card";

    const header = document.createElement("div");
    header.className = "cart-header";

    const title = document.createElement("div");
    title.className = "cart-title";
    title.textContent = `Kosár (${c.owner})`;

    const rec = document.createElement("div");
    rec.className = "cart-recipient";
    rec.textContent = `Kinek: ${c.recipient}`;

    header.appendChild(title);
    header.appendChild(rec);

    const actions = document.createElement("div");
    const btnIssue = document.createElement("button");
    btnIssue.className = "btn primary";
    btnIssue.textContent = "Kiadás";
    btnIssue.addEventListener("click", () => finalizeCart(c.id, "issue"));

    const btnClear = document.createElement("button");
    btnClear.className = "btn secondary";
    btnClear.textContent = "Összes törlése";
    btnClear.addEventListener("click", () => finalizeCart(c.id, "clear"));

    const btnCancel = document.createElement("button");
    btnCancel.className = "btn danger";
    btnCancel.textContent = "Mégse";
    btnCancel.addEventListener("click", () => finalizeCart(c.id, "cancel"));

    actions.appendChild(btnIssue);
    actions.appendChild(btnClear);
    actions.appendChild(btnCancel);

    const itemsEl = document.createElement("div");
    itemsEl.className = "cart-items";

    (c.items || []).forEach(item => {
      const row = document.createElement("div");
      row.className = "cart-item-row";
      const p = products.find(x => x.id === item.productId);
      const name = p ? p.name : "Ismeretlen termék";

      const left = document.createElement("span");
      left.textContent = `${name}`;

      const controls = document.createElement("div");
      controls.className = "cart-item-controls";

      const qtyInput = document.createElement("input");
      qtyInput.type = "number";
      qtyInput.min = "1";
      qtyInput.value = item.qty;
      qtyInput.addEventListener("change", async () => {
        const v = parseInt(qtyInput.value || "0", 10);
        if (!v || v <= 0) {
          qtyInput.value = item.qty;
          return;
        }
        item.qty = v;
        const { error } = await supabase
          .from("carts")
          .update({ items: c.items })
          .eq("id", c.id);
        if (error) {
          alert("Hiba történt a mennyiség módosításakor.");
        } else {
          await loadAllData();
          renderCarts();
          renderProducts();
        }
      });

      const btnRemove = document.createElement("button");
      btnRemove.className = "btn danger";
      btnRemove.textContent = "X";
      btnRemove.addEventListener("click", async () => {
        c.items = c.items.filter(i => i !== item);
        const { error } = await supabase
          .from("carts")
          .update({ items: c.items })
          .eq("id", c.id);
        if (error) {
          alert("Hiba történt a tétel törlésekor.");
        } else {
          await loadAllData();
          renderCarts();
          renderProducts();
        }
      });

      controls.appendChild(qtyInput);
      controls.appendChild(btnRemove);

      row.appendChild(left);
      row.appendChild(controls);
      itemsEl.appendChild(row);
    });

    card.appendChild(header);
    card.appendChild(actions);
    card.appendChild(itemsEl);
    cartListEl.appendChild(card);
  });
}

function addProductToCartPrompt(productId) {
  cartSelectProductId = productId;

  const p = products.find(x => x.id === productId);
  if (!p) return;

  const openCartsAll = carts.filter(c => !c.closed);
  const visibleCarts = openCartsAll;

  let reservedQty = 0;
  visibleCarts.forEach(cart => {
    const item = (cart.items || []).find(i => i.productId === productId);
    if (item) reservedQty += item.qty;
  });

  const available = p.qty - reservedQty;

  cartSelectProductInfo.innerHTML = `
    <strong>${p.name}</strong><br>
    Teljes mennyiség: ${p.qty}<br>
    Kosárban: ${reservedQty}<br>
    Elérhető: ${available}
  `;

  cartSelectList.innerHTML = "";
  visibleCarts.forEach(c => {
    const opt = document.createElement("option");
    opt.value = c.id;
    opt.textContent = `${c.owner} → ${c.recipient}`;
    cartSelectList.appendChild(opt);
  });

  cartSelectQty.value = 1;

  showOverlay(cartSelectModal);
}

cartSelectClose.addEventListener("click", () => hideOverlay(cartSelectModal));

cartSelectConfirm.addEventListener("click", confirmCartSelection);

async function confirmCartSelection() {
  const cartId = cartSelectList.value;
  const qty = parseInt(cartSelectQty.value || "0", 10);

  if (!cartId) return;
  if (!qty || qty <= 0) {
    alert("Érvénytelen mennyiség.");
    return;
  }

  const cart = carts.find(c => c.id === cartId);
  if (!cart) return;

  if (!cart.items) cart.items = [];

  let item = cart.items.find(i => i.productId === cartSelectProductId);
  if (!item) {
    item = { productId: cartSelectProductId, qty };
    cart.items.push(item);
  } else {
    item.qty += qty;
  }

  const { error } = await supabase
    .from("carts")
    .update({ items: cart.items })
    .eq("id", cart.id);

  if (error) {
    alert("Hiba történt a kosár frissítésekor.");
    return;
  }

  const pName = getProductName(cartSelectProductId);
  await logEvent("cart", pName, qty, cart.id, "Termék kosárba helyezése");

  await loadAllData();
  renderCarts();
  renderProducts();
  hideOverlay(cartSelectModal);
}

function getProductName(id) {
  const p = products.find(x => x.id === id);
  return p ? p.name : "";
}

async function finalizeCart(cartId, mode) {
  const cart = carts.find(c => c.id === cartId);
  if (!cart) return;

  if (mode === "issue") {
    for (const item of cart.items || []) {
      const p = products.find(x => x.id === item.productId);
      if (!p) continue;
      const newQty = Math.max(0, p.qty - item.qty);
      await supabase.from("product").update({ qty: newQty }).eq("id", p.id);
      await logEvent("out", p.name, -item.qty, cart.id, `Kiadás kosárból (${cart.recipient})`);
    }
    cart.closed = true;
  } else if (mode === "clear") {
    cart.items = [];
    cart.closed = true;
    await logEvent("cart", "", 0, cart.id, "Kosár lezárása (összes tétel törölve)");
  } else if (mode === "cancel") {
    cart.closed = true;
    await logEvent("cart", "", 0, cart.id, "Kosár lezárása (mégse)");
  }

  const { error } = await supabase
    .from("carts")
    .update({ items: cart.items, closed: cart.closed })
    .eq("id", cart.id);

  if (error) {
    alert("Hiba történt a kosár lezárásakor.");
    return;
  }

  await loadAllData();
  renderCarts();
  renderProducts();
  checkUnclosedCartsWarning();
}

// ===== Lezáratlan kosarak figyelmeztetés =====
function checkUnclosedCartsWarning() {
  if (!currentUser) return;
  const openCarts = carts.filter(c => !c.closed);
  if (!openCarts.length) {
    unclosedCartsWarning.classList.add("hidden");
    return;
  }
  const userHasOpen = openCarts.some(c => c.owner === currentUser.username);
  if (userHasOpen || currentUser.isAdmin) {
    unclosedCartsWarning.textContent = "Figyelem: van lezáratlan kosár.";
    unclosedCartsWarning.classList.remove("hidden");
  } else {
    unclosedCartsWarning.classList.add("hidden");
  }
}

// ===== Teljes leltár törlése =====
btnDeleteAll.addEventListener("click", () => {
  wipeCode.value = "";
  showOverlay(wipeModal);
});

wipeModalClose.addEventListener("click", () => hideOverlay(wipeModal));

wipeModalConfirm.addEventListener("click", confirmWipe);

async function confirmWipe() {
  if (wipeCode.value !== "5533") {
    alert("Hibás kód.");
    return;
  }
  if (!confirm("Biztosan törli a teljes leltárt?")) return;

  const { error: errP } = await supabase.from("product").delete().neq("id", null);
  const { error: errC } = await supabase.from("carts").delete().neq("id", null);

  if (errP || errC) {
    alert("Hiba történt a leltár törlésekor.");
    return;
  }

  await logEvent("wipe", "", 0, null, "Teljes leltár törlése");
  await loadAllData();
  renderProducts();
  renderCarts();
  hideOverlay(wipeModal);
}

// ===== Napló =====
btnLogs.addEventListener("click", () => {
  logFilterType = null;
  logSearchInput.value = "";
  renderLogs();
  logView.classList.remove("hidden");
});

btnLogClose.addEventListener("click", () => logView.classList.add("hidden"));

btnLogFilterIn.addEventListener("click", () => {
  logFilterType = "in";
  renderLogs();
});

btnLogFilterOut.addEventListener("click", () => {
  logFilterType = "out";
  renderLogs();
});

logSearchInput.addEventListener("input", renderLogs);

function renderLogs() {
  const term = (logSearchInput.value || "").toLowerCase();
  let list = logs.slice();
  if (logFilterType) {
    list = list.filter(l => l.type === logFilterType);
  }
  if (term) {
    list = list.filter(l =>
      (l.user || "").toLowerCase().includes(term) ||
      (l.productName || "").toLowerCase().includes(term) ||
      (l.message || "").toLowerCase().includes(term)
    );
  }
  logListEl.innerHTML = "";
  list.forEach(l => {
    const row = document.createElement("div");
    row.className = "log-row";
    const line1 = document.createElement("span");
    line1.textContent = `${formatDateTime(l.time)} – ${l.user} – ${l.type}`;
    const line2 = document.createElement("span");
    line2.textContent = `Termék: ${l.productName || "-"}, változás: ${l.delta}`;
    const line3 = document.createElement("span");
    line3.textContent = `Üzenet: ${l.message || "-"}`;
    row.appendChild(line1);
    row.appendChild(line2);
    row.appendChild(line3);
    logListEl.appendChild(row);
  });
}

// ===== PDF export – készlet =====
btnExportInventory.addEventListener("click", exportInventoryPDF);

function exportInventoryPDF() {
  if (!currentUser || !currentUser.isAdmin) return;
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  let y = 10;
  doc.setFontSize(14);
  doc.text("Raktárkészlet", 10, y);
  y += 8;
  doc.setFontSize(10);
  doc.text(
    `Exportálta: ${currentUser.username}  |  ${formatDateTime(new Date().toISOString())}`,
    10,
    y
  );
  y += 8;
  doc.setFontSize(9);
  products.forEach(p => {
    if (y > 280) {
      doc.addPage();
      y = 10;
    }
    const line =
      `${p.name} | darab: ${p.qty}` +
      (p.critical ? ` | kritikus: ${p.critical}` : "");
    doc.text(line, 10, y);
    y += 5;
  });
  doc.save("raktarkeszlet.pdf");
  logEvent("export", "", 0, null, "Készlet PDF export");
}

// ===== PDF export – napló =====
btnLogExport.addEventListener("click", exportLogsPDF);

function exportLogsPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  let y = 10;
  doc.setFontSize(14);
  doc.text("Napló export", 10, y);
  y += 8;
  doc.setFontSize(10);
  doc.text(
    `Exportálta: ${currentUser ? currentUser.username : "ismeretlen"}  |  ${formatDateTime(new Date().toISOString())}`,
    10,
    y
  );
  y += 8;
  doc.setFontSize(9);
  logs.forEach(l => {
    if (y > 280) {
      doc.addPage();
      y = 10;
    }
    const line = `${formatDateTime(l.time)} | ${l.user} | ${l.type} | ${l.productName} | ${l.delta} | ${l.message || ""}`;
    doc.text(line, 10, y);
    y += 5;
  });
  doc.save("naplo.pdf");
  logEvent("export", "", 0, null, "Napló PDF export");
}

// ===== Napló törlése =====
btnLogClear.addEventListener("click", clearLogsWithBackup);

async function clearLogsWithBackup() {
  if (!confirm("Biztosan törli a naplót?")) return;
  const { error } = await supabase.from("logs").delete().neq("id", null);
  if (error) {
    alert("Hiba történt a napló törlésekor.");
    return;
  }
  logs = [];
  renderLogs();
}

// ===== Keresés =====
searchInput.addEventListener("input", renderProducts);

// ===== Inicializálás =====
(async function init() {
  const saved = localStorage.getItem("currentUser");
  if (saved) {
    try {
      currentUser = JSON.parse(saved);
    } catch {
      currentUser = null;
    }
  }

  if (currentUser) {
    loginView.classList.add("hidden");
    mainView.classList.remove("hidden");
    currentUserLabel.textContent =
      `Bejelentkezve: ${currentUser.username} (${currentUser.isAdmin ? "admin" : "felhasználó"})`;
    await loadAllData();
    applyAdminVisibility();
    renderProducts();
    renderCarts();
    checkUnclosedCartsWarning();
  } else {
    loginView.classList.remove("hidden");
    mainView.classList.add("hidden");
  }
})();

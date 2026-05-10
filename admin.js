import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Supabase
const SUPABASE_URL = "https://qnpdyhhryptcyujekcqp.supabase.co";
const SUPABASE_KEY = "sb_publishable_JscJ4Mvs8ps7ExBvT7IO8A_XHiXmUAy";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// ===== Admin jogosultság ellenőrzés =====
const currentUser = JSON.parse(localStorage.getItem("currentUser") || "{}");
if (!currentUser || !currentUser.isAdmin) {
  window.location.href = "index.html";
}

// ===== DOM =====
const adminUserLabel = document.getElementById("admin-user-label");
const btnBack = document.getElementById("btn-back");
const btnLogout = document.getElementById("btn-logout");

const tabButtons = document.querySelectorAll(".tab-button");
const tabContents = document.querySelectorAll(".tab-content");

const userListEl = document.getElementById("user-list");
const statsCardsEl = document.getElementById("stats-cards");
const monthlyTableEl = document.getElementById("monthly-table");
const top10TableEl = document.getElementById("top10-table");
const activityTableEl = document.getElementById("activity-table");

const btnNewUser = document.getElementById("btn-new-user");
const userModal = document.getElementById("user-modal");
const userModalClose = document.getElementById("user-modal-close");
const userModalSave = document.getElementById("user-modal-save");
const userModalTitle = document.getElementById("user-modal-title");

const umUsername = document.getElementById("um-username");
const umPassword = document.getElementById("um-password");
const umAdmin = document.getElementById("um-admin");

const btnStatsExport = document.getElementById("btn-stats-export");

// ===== Címzettek DOM =====
const newRecipientName = document.getElementById("new-recipient-name");
const btnAddRecipient = document.getElementById("btn-add-recipient");
const recipientList = document.getElementById("recipient-list");

// ===== Adatok =====
let USERS = [];
let products = [];
let carts = [];
let logs = [];
let recipients = [];

let editIndex = null;

// ===== UI =====
adminUserLabel.textContent = `Bejelentkezve: ${currentUser.username} (admin)`;

// ===== Navigáció =====
btnBack.addEventListener("click", () => window.location.href = "index.html");
btnLogout.addEventListener("click", () => {
  localStorage.removeItem("currentUser");
  window.location.href = "index.html";
});

// ===== Tab váltás =====
tabButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    tabButtons.forEach(b => b.classList.remove("active"));
    tabContents.forEach(c => c.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.add("active");
  });
});

// ===== Adatok betöltése =====
async function loadAdminData() {
  const [uRes, pRes, cRes, lRes, rRes] = await Promise.all([
    supabase.from("users").select("*").order("username", { ascending: true }),
    supabase.from("product").select("*"),
    supabase.from("carts").select("*"),
    supabase.from("logs").select("*").order("time", { ascending: true }),
    supabase.from("recipients").select("*").order("name", { ascending: true })
  ]);

  if (!uRes.error) USERS = uRes.data || [];
  if (!pRes.error) products = pRes.data || [];
  if (!cRes.error) carts = cRes.data || [];
  if (!lRes.error) logs = lRes.data || [];
  if (!rRes.error) recipients = rRes.data || [];
}

// ===== Felhasználók renderelése =====
function renderUsers() {
  userListEl.innerHTML = "";

  USERS.forEach((u, index) => {
    const card = document.createElement("div");
    card.className = "product-card";

    const header = document.createElement("div");
    header.className = "product-header";

    const name = document.createElement("div");
    name.className = "product-name";
    name.textContent = u.username;

    const role = document.createElement("div");
    role.textContent = u.isAdmin ? "Admin" : "Felhasználó";

    header.appendChild(name);
    header.appendChild(role);

    const footer = document.createElement("div");
    footer.className = "product-footer";

    const btnEdit = document.createElement("button");
    btnEdit.className = "btn secondary";
    btnEdit.textContent = "Módosítás";
    btnEdit.addEventListener("click", () => openEditUser(index));

    const btnDelete = document.createElement("button");
    btnDelete.className = "btn danger";
    btnDelete.textContent = "Törlés";
    btnDelete.addEventListener("click", () => deleteUser(index));

    footer.appendChild(btnEdit);
    footer.appendChild(btnDelete);

    card.appendChild(header);
    card.appendChild(footer);
    userListEl.appendChild(card);
  });
}

// ===== Felhasználó törlése =====
async function deleteUser(index) {
  const u = USERS[index];
  if (!u) return;
  if (!confirm("Biztosan törli a felhasználót?")) return;

  const { error } = await supabase.from("users").delete().eq("id", u.id);
  if (error) {
    alert("Hiba történt a felhasználó törlésekor.");
    return;
  }

  await loadAdminData();
  renderUsers();
}

// ===== Új felhasználó =====
btnNewUser.addEventListener("click", () => {
  editIndex = null;
  userModalTitle.textContent = "Új felhasználó";
  umUsername.value = "";
  umPassword.value = "";
  umAdmin.checked = false;
  userModal.classList.remove("hidden");
});

// ===== Felhasználó módosítás =====
function openEditUser(index) {
  editIndex = index;
  const u = USERS[index];

  userModalTitle.textContent = "Felhasználó módosítása";
  umUsername.value = u.username;
  umPassword.value = u.password;
  umAdmin.checked = u.isAdmin;

  userModal.classList.remove("hidden");
}

userModalClose.addEventListener("click", () => {
  userModal.classList.add("hidden");
});

userModalSave.addEventListener("click", async () => {
  const username = umUsername.value.trim();
  const password = umPassword.value.trim();
  const isAdmin = umAdmin.checked;

  if (!username || !password) {
    alert("Minden mező kötelező!");
    return;
  }

  if (editIndex === null) {
    const { error } = await supabase.from("users").insert({ username, password, isAdmin });
    if (error) {
      alert("Hiba történt a felhasználó létrehozásakor.");
      return;
    }
  } else {
    const u = USERS[editIndex];
    const { error } = await supabase
      .from("users")
      .update({ username, password, isAdmin })
      .eq("id", u.id);
    if (error) {
      alert("Hiba történt a felhasználó módosításakor.");
      return;
    }
  }

  await loadAdminData();
  renderUsers();
  userModal.classList.add("hidden");
});

// ===== CÍMZETTEK KEZELÉSE =====
function renderRecipients() {
  recipientList.innerHTML = "";

  recipients.forEach(r => {
    const row = document.createElement("div");
    row.className = "recipient-row";

    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.value = r.name;

    const controls = document.createElement("div");
    controls.className = "recipient-controls";

    const toggle = document.createElement("button");
    toggle.className = "btn secondary";
    toggle.textContent = r.active ? "Inaktiválás" : "Aktiválás";
    toggle.addEventListener("click", () => toggleRecipient(r));

    const save = document.createElement("button");
    save.className = "btn primary";
    save.textContent = "Mentés";
    save.addEventListener("click", () => renameRecipient(r, nameInput.value));

    const del = document.createElement("button");
    del.className = "btn danger";
    del.textContent = "Törlés";
    del.addEventListener("click", () => deleteRecipient(r.id));

    controls.appendChild(toggle);
    controls.appendChild(save);
    controls.appendChild(del);

    row.appendChild(nameInput);
    row.appendChild(controls);

    recipientList.appendChild(row);
  });
}

btnAddRecipient.addEventListener("click", async () => {
  const name = newRecipientName.value.trim();
  if (!name) {
    alert("Adj meg egy nevet.");
    return;
  }

  const { error } = await supabase.from("recipients").insert({ name, active: true });
  if (error) {
    alert("Hiba történt a hozzáadáskor.");
    return;
  }

  newRecipientName.value = "";
  await loadAdminData();
  renderRecipients();
});

async function renameRecipient(rec, newName) {
  if (!newName.trim()) {
    alert("A név nem lehet üres.");
    return;
  }

  const { error } = await supabase
    .from("recipients")
    .update({ name: newName })
    .eq("id", rec.id);

  if (error) {
    alert("Hiba történt az átnevezéskor.");
    return;
  }

  await loadAdminData();
  renderRecipients();
}

async function toggleRecipient(rec) {
  const { error } = await supabase
    .from("recipients")
    .update({ active: !rec.active })
    .eq("id", rec.id);

  if (error) {
    alert("Hiba történt az állapot módosításakor.");
    return;
  }

  await loadAdminData();
  renderRecipients();
}

async function deleteRecipient(id) {
  if (!confirm("Biztosan törlöd ezt a címzettet?")) return;

  const { error } = await supabase.from("recipients").delete().eq("id", id);
  if (error) {
    alert("Hiba történt a törléskor.");
    return;
  }

  await loadAdminData();
  renderRecipients();
}

// ===== Statisztikák =====
function renderStats() {
  statsCardsEl.innerHTML = "";

  const totalIn = logs.filter(l => l.type === "in").reduce((a, b) => a + (b.delta || 0), 0);
  const totalOut = logs.filter(l => l.type === "out").reduce((a, b) => a + Math.abs(b.delta || 0), 0);

  const stats = [
    { title: "Összes bevétel", value: totalIn },
    { title: "Összes kiadás", value: totalOut },
    { title: "Nyitott kosarak", value: carts.filter(c => !c.closed).length },
    { title: "Lezárt kosarak", value: carts.filter(c => c.closed).length }
  ];

  stats.forEach(s => {
    const card = document.createElement("div");
    card.className = "product-card";

    const header = document.createElement("div");
    header.className = "product-header";

    const name = document.createElement("div");
    name.className = "product-name";
    name.textContent = s.title;

    const value = document.createElement("div");
    value.textContent = s.value;

    header.appendChild(name);
    header.appendChild(value);

    card.appendChild(header);
    statsCardsEl.appendChild(card);
  });

  renderMonthly();
  renderTop10();
  renderActivity();
}

// ===== Inicializálás =====
(async function initAdmin() {
  await loadAdminData();
  renderUsers();
  renderRecipients();
  renderStats();
})();

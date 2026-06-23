const state = {
  items: [],
  users: [],
  leaderboard: [],
  me: null,
  listedItems: [],
  purchasedItems: [],
  notifications: [],
  category: "All"
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

const toast = (message) => {
  const node = $("#toast");
  node.textContent = message;
  node.classList.add("show");
  window.clearTimeout(window.__toastTimer);
  window.__toastTimer = window.setTimeout(() => node.classList.remove("show"), 2800);
};

const api = async (url, options = {}) => {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
};

const itemCard = (item) => `
  <article class="item-card">
    <div class="item-media">
      <img src="${item.image}" alt="${item.title}">
      <span class="status-chip">${item.status === "sold" ? "ReLooped" : item.category}</span>
    </div>
    <div class="item-body">
      <h3>${item.title}</h3>
      <p>${item.description}</p>
      <div class="meta-row">
        <span class="price">${item.price}</span>
        <span class="condition">${item.condition}</span>
      </div>
      <div class="seller-row">
        <div class="seller-id">
          <img src="${item.seller.avatar}" alt="${item.seller.name} avatar">
          <div>
            <strong>${item.seller.name}</strong>
            <span>${item.status === "sold" && item.buyer ? `Reused by ${item.buyer.name}` : "Verified student"}</span>
          </div>
        </div>
        <button class="contact-button" type="button" data-request="${item.id}" ${item.status === "sold" ? "disabled" : ""}>
          ${item.status === "sold" ? "Sold" : "Chat"}
        </button>
      </div>
    </div>
  </article>
`;

const renderMarketplace = () => {
  const filtered = state.category === "All" ? state.items : state.items.filter((item) => item.category === state.category);
  $("#marketGrid").innerHTML = filtered.map(itemCard).join("");
  $("#impactItems").textContent = state.items.length;
  $("#impactUsers").textContent = state.users.length;
};

const renderLeaderboard = () => {
  $("#leaderboardList").innerHTML = state.leaderboard
    .map(
      (user, index) => `
        <div class="leader-row">
          <span class="rank">${index + 1}</span>
          <img src="${user.avatar}" alt="${user.name} avatar">
          <div>
            <strong>${user.name}</strong>
            <p>${user.ecoPoints} eco-points</p>
          </div>
        </div>
      `
    )
    .join("");
};

const miniItems = (items) => {
  if (!items.length) return `<p>No items here yet.</p>`;
  return items
    .map(
      (item) => `
        <div class="mini-item">
          <img src="${item.image}" alt="${item.title}">
          <div>
            <strong>${item.title}</strong>
            <p>${item.price} - ${item.status}</p>
          </div>
        </div>
      `
    )
    .join("");
};

const renderProfile = () => {
  const card = $("#profileCard");
  const user = state.me;
  if (!user) {
    card.innerHTML = `
      <div class="empty-profile">
        <img src="/assets/avatar-tara.svg" alt="Student avatar">
        <div>
          <p class="eyebrow">Your profile</p>
          <h2>Login to see your eco-points, listings, purchases, and notifications.</h2>
          <button class="primary-button" type="button" id="profileLogin">Login or sign up</button>
        </div>
      </div>
    `;
    $("#profileLogin").addEventListener("click", () => openAuth("login"));
    $("#loginOpen").textContent = "Login";
    $("#signupOpen").style.display = "";
    return;
  }

  card.innerHTML = `
    <div class="profile-head">
      <div class="person">
        <img src="${user.avatar}" alt="${user.name} avatar">
        <div>
          <p class="eyebrow">Student profile</p>
          <h2>${user.name}</h2>
          <p>${user.email}</p>
        </div>
      </div>
      <div class="eco-balance">
        <strong>${user.ecoPoints}</strong>
        <span>eco-points</span>
      </div>
    </div>
    <div class="profile-grid">
      <section class="profile-list">
        <h3>Listed items</h3>
        ${miniItems(state.listedItems)}
      </section>
      <section class="profile-list">
        <h3>Purchased items</h3>
        ${miniItems(state.purchasedItems)}
      </section>
      <section class="profile-list wide">
        <h3>Notifications</h3>
        ${
          state.notifications.length
            ? state.notifications
                .map((note) => `<div class="notification-row"><span class="rank">!</span><p>${note.text}</p></div>`)
                .join("")
            : "<p>No notifications yet.</p>"
        }
      </section>
    </div>
  `;
  $("#loginOpen").textContent = "Logout";
  $("#signupOpen").style.display = "none";
};

const refresh = async () => {
  const bootstrap = await api("/api/bootstrap");
  Object.assign(state, bootstrap);
  const me = await api("/api/me");
  state.me = me.user;
  state.listedItems = me.listedItems || [];
  state.purchasedItems = me.purchasedItems || [];
  state.notifications = me.notifications || [];
  renderMarketplace();
  renderLeaderboard();
  renderProfile();
};

const openAuth = (mode = "login") => {
  $("#authModal").classList.add("open");
  $("#authModal").setAttribute("aria-hidden", "false");
  $$(".auth-tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.auth === mode));
  $("#loginForm").classList.toggle("active", mode === "login");
  $("#signupForm").classList.toggle("active", mode === "signup");
};

const closeAuth = () => {
  $("#authModal").classList.remove("open");
  $("#authModal").setAttribute("aria-hidden", "true");
};

document.addEventListener("click", async (event) => {
  const requestButton = event.target.closest("[data-request]");
  if (!requestButton) return;
  if (!state.me) {
    openAuth("login");
    toast("Login to chat with a seller.");
    return;
  }
  try {
    await api(`/api/items/${requestButton.dataset.request}/request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: `${state.me.name} wants to chat about this ReLoop listing.` })
    });
    toast("Request sent. The seller has been notified.");
    await refresh();
  } catch (error) {
    toast(error.message);
  }
});

$("#filters").addEventListener("click", (event) => {
  const button = event.target.closest("[data-category]");
  if (!button) return;
  state.category = button.dataset.category;
  $$(".filter-button").forEach((entry) => entry.classList.toggle("active", entry === button));
  renderMarketplace();
});

$("#themeToggle").addEventListener("click", () => {
  document.body.classList.toggle("dark");
  localStorage.setItem("reloop-theme", document.body.classList.contains("dark") ? "dark" : "light");
});

$("#loginOpen").addEventListener("click", async () => {
  if (state.me) {
    await api("/api/logout", { method: "POST" });
    toast("Logged out.");
    await refresh();
    return;
  }
  openAuth("login");
});

$("#signupOpen").addEventListener("click", () => openAuth("signup"));
$("#closeAuth").addEventListener("click", closeAuth);
$("#authModal").addEventListener("click", (event) => {
  if (event.target.id === "authModal") closeAuth();
});

$$(".auth-tab").forEach((tab) => {
  tab.addEventListener("click", () => openAuth(tab.dataset.auth));
});

$("#loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  try {
    await api("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(form))
    });
    closeAuth();
    toast("Welcome back to ReLoop.");
    await refresh();
  } catch (error) {
    toast(error.message);
  }
});

$("#signupForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  try {
    await api("/api/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(form))
    });
    closeAuth();
    toast("Your ReLoop profile is live.");
    await refresh();
  } catch (error) {
    toast(error.message);
  }
});

$("#addItemForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!state.me) {
    openAuth("login");
    toast("Login before publishing a listing.");
    return;
  }
  try {
    await fetch("/api/items", {
      method: "POST",
      body: new FormData(event.currentTarget)
    }).then(async (response) => {
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Unable to publish listing.");
      return data;
    });
    event.currentTarget.reset();
    toast("Listing published. You earned 80 eco-points.");
    await refresh();
    location.hash = "#marketplace";
  } catch (error) {
    toast(error.message);
  }
});

if (localStorage.getItem("reloop-theme") === "dark") {
  document.body.classList.add("dark");
}

refresh().catch((error) => toast(error.message));

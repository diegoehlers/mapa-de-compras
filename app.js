
const STORAGE_KEY = "mapaDeCompras_v1";

let data = loadData();
let currentMarketId = data.currentMarketId || null;

function createId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function normalize(value) {
  return String(value || "").trim().toLocaleLowerCase("pt-BR");
}

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.markets) && Array.isArray(saved.history)) {
      return saved;
    }
  } catch (error) {
    console.error("Erro ao carregar dados:", error);
  }

  return {
    markets: [],
    history: [],
    currentMarketId: null
  };
}

function saveData() {
  data.currentMarketId = currentMarketId;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function getCurrentMarket() {
  return data.markets.find(market => market.id === currentMarketId) || null;
}

function money(value) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function updateMarketSelects() {
  const selects = [
    document.getElementById("marketSelect"),
    document.getElementById("mapMarketSelect")
  ];

  selects.forEach(select => {
    const previousValue = select.value;

    select.innerHTML = '<option value="">Selecione um mercado</option>';

    data.markets.forEach(market => {
      const option = document.createElement("option");
      option.value = market.id;
      option.textContent = market.name;
      select.appendChild(option);
    });

    if (select.id === "marketSelect") {
      select.value = currentMarketId || "";
    } else if (data.markets.some(market => market.id === previousValue)) {
      select.value = previousValue;
    }
  });
}

function renderAll() {
  updateMarketSelects();
  renderShoppingList();
  renderMarkets();
  renderProductMap();
  renderHistory();
}

function addMarket() {
  const name = prompt("Digite o nome do supermercado:");

  if (!name || !name.trim()) return;

  const cleanName = name.trim();

  if (data.markets.some(market => normalize(market.name) === normalize(cleanName))) {
    alert("Este mercado já está cadastrado.");
    return;
  }

  const market = {
    id: createId(),
    name: cleanName,
    products: [],
    items: []
  };

  data.markets.push(market);
  currentMarketId = market.id;

  saveData();
  renderAll();

  document.getElementById("marketSelect").value = market.id;
  alert("Mercado cadastrado com sucesso!");
}

function addProduct(event) {
  event.preventDefault();

  const market = getCurrentMarket();

  if (!market) {
    alert("Primeiro selecione ou cadastre um supermercado.");
    return;
  }

  const name = document.getElementById("productName").value.trim();
  const aisle = Number(document.getElementById("productAisle").value);
  const quantity = Number(document.getElementById("productQuantity").value);
  const priceInput = document.getElementById("productPrice").value;
  const price = priceInput === "" ? 0 : Number(priceInput);

  if (!name || !Number.isInteger(aisle) || aisle < 1) {
    alert("Informe o produto e um número de corredor válido.");
    return;
  }

  if (!Number.isFinite(quantity) || quantity < 1 || !Number.isFinite(price) || price < 0) {
    alert("Confira a quantidade e o preço informados.");
    return;
  }

  const existingProduct = market.products.find(
    product => normalize(product.name) === normalize(name)
  );

  if (existingProduct) {
    existingProduct.aisle = aisle;
    existingProduct.price = price;
  } else {
    market.products.push({
      id: createId(),
      name,
      aisle,
      price
    });
  }

  market.items.push({
    id: createId(),
    name,
    aisle,
    quantity,
    price,
    checked: false
  });

  document.getElementById("productForm").reset();
  document.getElementById("productQuantity").value = 1;

  saveData();
  renderAll();
}

function renderShoppingList() {
  const market = getCurrentMarket();
  const container = document.getElementById("shoppingList");

  if (!market) {
    container.innerHTML = '<p class="empty-message">Selecione ou cadastre um mercado para começar.</p>';
    updateSummary([]);
    return;
  }

  if (!market.items.length) {
    container.innerHTML = '<p class="empty-message">Sua lista está vazia. Adicione seu primeiro produto!</p>';
    updateSummary([]);
    return;
  }

  const sortedItems = [...market.items].sort((a, b) => {
    return Number(a.aisle) - Number(b.aisle) || a.name.localeCompare(b.name, "pt-BR");
  });

  let html = "";
  let lastAisle = null;

  sortedItems.forEach(item => {
    if (item.aisle !== lastAisle) {
      lastAisle = item.aisle;
      html += `<div class="aisle-heading">📍 Corredor ${escapeHTML(item.aisle)}</div>`;
    }

    const total = item.quantity * item.price;

    html += `
      <div class="shopping-item ${item.checked ? "completed" : ""}">
        <input
          type="checkbox"
          data-check-item="${item.id}"
          ${item.checked ? "checked" : ""}
          aria-label="Marcar ${escapeHTML(item.name)} como comprado"
        >
        <div class="product-info">
          <strong>${escapeHTML(item.name)}</strong>
          <small>Quantidade: ${item.quantity} · Unitário: ${money(item.price)}</small>
        </div>
        <span class="item-price">${money(total)}</span>
        <button class="item-actions-button" data-delete-item="${item.id}" aria-label="Excluir produto">✕</button>
      </div>
    `;
  });

  container.innerHTML = html;
  updateSummary(market.items);
}

function updateSummary(items) {
  const totalItems = items.length;
  const checkedItems = items.filter(item => item.checked).length;
  const total = items.reduce((sum, item) => sum + item.quantity * item.price, 0);
  const progress = totalItems ? (checkedItems / totalItems) * 100 : 0;

  document.getElementById("progressText").textContent =
    `${checkedItems} de ${totalItems} produtos`;

  document.getElementById("progressBar").style.width = `${progress}%`;
  document.getElementById("shoppingTotal").textContent = money(total);
}

function toggleItem(itemId, checked) {
  const market = getCurrentMarket();
  if (!market) return;

  const item = market.items.find(product => product.id === itemId);
  if (!item) return;

  item.checked = checked;
  saveData();
  renderShoppingList();
}

function deleteItem(itemId) {
  const market = getCurrentMarket();
  if (!market) return;

  if (!confirm("Deseja remover este produto da lista?")) return;

  market.items = market.items.filter(item => item.id !== itemId);

  saveData();
  renderShoppingList();
}

function finishShopping() {
  const market = getCurrentMarket();

  if (!market || !market.items.length) {
    alert("Não há produtos na lista para finalizar.");
    return;
  }

  const total = market.items.reduce(
    (sum, item) => sum + item.quantity * item.price,
    0
  );

  if (!confirm(`Finalizar compra no ${market.name}?\nTotal estimado: ${money(total)}`)) {
    return;
  }

  data.history.unshift({
    id: createId(),
    marketName: market.name,
    date: new Date().toISOString(),
    items: market.items.map(item => ({ ...item })),
    total
  });

  market.items = [];

  saveData();
  renderAll();

  alert("Compra finalizada e salva no histórico!");
}

function renderMarkets() {
  const container = document.getElementById("marketsList");

  if (!data.markets.length) {
    container.innerHTML = '<p class="empty-message">Nenhum mercado cadastrado.</p>';
    return;
  }

  container.innerHTML = data.markets.map(market => `
    <div class="market-item">
      <strong>🏪 ${escapeHTML(market.name)}</strong>
      <small>${market.products.length} produtos cadastrados no mapa</small>
      <div class="item-actions">
        <button data-select-market="${market.id}">Usar este mercado</button>
        <button class="delete" data-delete-market="${market.id}">Excluir</button>
      </div>
    </div>
  `).join("");
}

function deleteMarket(marketId) {
  const market = data.markets.find(item => item.id === marketId);
  if (!market) return;

  if (!confirm(`Excluir o mercado "${market.name}" e seus dados?`)) return;

  if (!confirm("Esta ação também apagará a lista atual e o mapa de produtos deste mercado. Deseja continuar?")) {
    return;
  }

  data.markets = data.markets.filter(item => item.id !== marketId);

  if (currentMarketId === marketId) {
    currentMarketId = data.markets[0]?.id || null;
  }

  saveData();
  renderAll();
}

function renderProductMap() {
  const select = document.getElementById("mapMarketSelect");
  const container = document.getElementById("productMap");
  const market = data.markets.find(item => item.id === select.value);

  if (!market) {
    container.innerHTML = '<p class="empty-message">Selecione um mercado para consultar seu mapa.</p>';
    return;
  }

  if (!market.products.length) {
    container.innerHTML = '<p class="empty-message">Nenhum produto cadastrado no mapa deste mercado.</p>';
    return;
  }

  const sortedProducts = [...market.products].sort((a, b) =>
    Number(a.aisle) - Number(b.aisle) || a.name.localeCompare(b.name, "pt-BR")
  );

  container.innerHTML = sortedProducts.map(product => `
    <div class="map-product">
      <strong>${escapeHTML(product.name)}</strong>
      <small>Corredor ${escapeHTML(product.aisle)} · ${money(product.price)}</small>
      <div class="item-actions">
        <button data-edit-product="${product.id}">Editar</button>
        <button class="delete" data-delete-product="${product.id}">Excluir</button>
      </div>
    </div>
  `).join("");
}

function editMapProduct(productId) {
  const select = document.getElementById("mapMarketSelect");
  const market = data.markets.find(item => item.id === select.value);
  if (!market) return;

  const product = market.products.find(item => item.id === productId);
  if (!product) return;

  const oldName = product.name;

  const newName = prompt("Nome do produto:", oldName);
  if (newName === null || !newName.trim()) return;

  const newAisle = prompt("Número do corredor:", product.aisle);
  if (newAisle === null) return;

  const newPrice = prompt("Preço unitário (R$):", product.price.toFixed(2).replace(".", ","));
  if (newPrice === null) return;

  const aisle = Number(newAisle);
  const price = Number(newPrice.trim().replace(",", "."));

  if (!Number.isInteger(aisle) || aisle < 1 || !Number.isFinite(price) || price < 0) {
    alert("Corredor ou preço inválido.");
    return;
  }

  if (market.products.some(item =>
    item.id !== productId && normalize(item.name) === normalize(newName)
  )) {
    alert("Já existe outro produto com esse nome no mapa.");
    return;
  }

  product.name = newName.trim();
  product.aisle = aisle;
  product.price = price;

  market.items.forEach(item => {
    if (normalize(item.name) === normalize(oldName)) {
      item.name = product.name;
      item.aisle = aisle;
      item.price = price;
    }
  });

  saveData();
  renderAll();
  document.getElementById("mapMarketSelect").value = market.id;
  renderProductMap();
}

function deleteMapProduct(productId) {
  const select = document.getElementById("mapMarketSelect");
  const market = data.markets.find(item => item.id === select.value);
  if (!market) return;

  const product = market.products.find(item => item.id === productId);
  if (!product) return;

  if (!confirm(`Excluir "${product.name}" do mapa deste mercado?`)) return;

  market.products = market.products.filter(item => item.id !== productId);

  saveData();
  renderProductMap();
}

function renderHistory() {
  const container = document.getElementById("historyList");

  if (!data.history.length) {
    container.innerHTML = '<p class="empty-message">Nenhuma compra finalizada.</p>';
    return;
  }

  container.innerHTML = data.history.map(entry => {
    const date = new Date(entry.date).toLocaleString("pt-BR");
    const count = entry.items.length;

    return `
      <div class="history-item">
        <strong>🏪 ${escapeHTML(entry.marketName)}</strong>
        <small>${date} · ${count} produtos</small>
        <p><strong>Total: ${money(entry.total)}</strong></p>
        <div class="item-actions">
          <button data-view-history="${entry.id}">Ver detalhes</button>
          <button class="delete" data-delete-history="${entry.id}">Excluir</button>
        </div>
      </div>
    `;
  }).join("");
}

function viewHistory(historyId) {
  const entry = data.history.find(item => item.id === historyId);
  if (!entry) return;

  const lines = entry.items.map(item =>
    `${item.name} | Corredor ${item.aisle} | Quantidade: ${item.quantity} | ${money(item.quantity * item.price)}`
  );

  alert(
    `Compra: ${entry.marketName}\n\n${lines.join("\n")}\n\nTotal: ${money(entry.total)}`
  );
}

function deleteHistory(historyId) {
  if (!confirm("Deseja excluir este registro do histórico?")) return;

  data.history = data.history.filter(item => item.id !== historyId);

  saveData();
  renderHistory();
}

function exportBackup() {
  const backup = {
    ...data,
    currentMarketId,
    exportedAt: new Date().toISOString()
  };

  const blob = new Blob(
    [JSON.stringify(backup, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `backup-mapa-de-compras-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();

  URL.revokeObjectURL(url);
}

function changeScreen(screenId) {
  document.querySelectorAll(".screen").forEach(screen => {
    screen.classList.toggle("active", screen.id === screenId);
  });

  document.querySelectorAll(".nav-button").forEach(button => {
    button.classList.toggle("active", button.dataset.screen === screenId);
  });

  if (screenId === "marketsScreen") {
    renderMarkets();
    renderProductMap();
  }

  if (screenId === "historyScreen") {
    renderHistory();
  }
}

// Eventos dos formulários e botões
document.getElementById("productForm").addEventListener("submit", addProduct);

document.getElementById("newMarketButton").addEventListener("click", addMarket);
document.getElementById("addMarketScreenButton").addEventListener("click", addMarket);

document.getElementById("marketSelect").addEventListener("change", event => {
  currentMarketId = event.target.value || null;
  saveData();
  renderShoppingList();
});

document.getElementById("mapMarketSelect").addEventListener("change", renderProductMap);

document.getElementById("finishShoppingButton").addEventListener("click", finishShopping);
document.getElementById("exportButton").addEventListener("click", exportBackup);

document.querySelectorAll(".nav-button").forEach(button => {
  button.addEventListener("click", () => changeScreen(button.dataset.screen));
});

// Eventos dinâmicos da lista de compras
document.getElementById("shoppingList").addEventListener("change", event => {
  const itemId = event.target.dataset.checkItem;
  if (itemId) toggleItem(itemId, event.target.checked);
});

document.getElementById("shoppingList").addEventListener("click", event => {
  const button = event.target.closest("[data-delete-item]");
  if (button) deleteItem(button.dataset.deleteItem);
});

// Eventos dinâmicos dos mercados
document.getElementById("marketsList").addEventListener("click", event => {
  const selectButton = event.target.closest("[data-select-market]");
  const deleteButton = event.target.closest("[data-delete-market]");

  if (selectButton) {
    currentMarketId = selectButton.dataset.selectMarket;
    saveData();
    renderAll();
    changeScreen("shoppingScreen");
  }

  if (deleteButton) {
    deleteMarket(deleteButton.dataset.deleteMarket);
  }
});

// Eventos dinâmicos do mapa
document.getElementById("productMap").addEventListener("click", event => {
  const editButton = event.target.closest("[data-edit-product]");
  const deleteButton = event.target.closest("[data-delete-product]");

  if (editButton) editMapProduct(editButton.dataset.editProduct);
  if (deleteButton) deleteMapProduct(deleteButton.dataset.deleteProduct);
});

// Eventos dinâmicos do histórico
document.getElementById("historyList").addEventListener("click", event => {
  const viewButton = event.target.closest("[data-view-history]");
  const deleteButton = event.target.closest("[data-delete-history]");

  if (viewButton) viewHistory(viewButton.dataset.viewHistory);
  if (deleteButton) deleteHistory(deleteButton.dataset.deleteHistory);
});

// Inicialização
renderAll();

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js")
      .catch(error => console.error("Não foi possível registrar o modo offline:", error));
  });
}

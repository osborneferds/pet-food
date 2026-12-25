document.addEventListener('DOMContentLoaded', () => {
            const app = (() => {
                // --- STATE ---
                let state = {
                    products: [
                        { id: 1, name: "Premium Kibble - Chicken", category: "dog", price: 24.99, costPrice: 15.00, stock: 15, img: "" },
                        { id: 2, name: "Salmon Delight for Cats", category: "cat", price: 18.50, costPrice: 10.00, stock: 8, img: "" },
                        { id: 3, name: "Tropical Bird Mix", category: "bird", price: 12.00, costPrice: 6.50, stock: 30, img: "" },
                        { id: 4, name: "Beef Jerky Treats", category: "dog", price: 9.99, costPrice: 4.50, stock: 50, img: "" },
                        { id: 5, name: "Indoor Cat Formula", category: "cat", price: 22.00, costPrice: 12.00, stock: 5, img: "" },
                    ],
                    cart: [],
                    invoices: [],
                    currentFilter: 'all',
                    searchQuery: '',
                    isAdminLoggedIn: false,
                    currentUser: null,
                    users: [{ id: 101, username: 'user', password: '123', name: 'John Doe' }],
                    tempInvoiceItems: [],
                    
                    // Settings
                    currency: '$',
                    adminPassword: 'admin123'
                };

                const els = {
                    views: document.querySelectorAll('.view-section'),
                    navBtns: document.querySelectorAll('.nav-btn'),
                    navAccountBtn: document.getElementById('nav-account'),
                    productGrid: document.getElementById('product-grid'),
                    cartCount: document.getElementById('cart-count'),
                    cartContent: document.getElementById('cart-content'),
                    emptyCartMsg: document.getElementById('empty-cart-msg'),
                    stockTable: document.getElementById('stock-table-body'),
                    invoiceTable: document.getElementById('invoice-table-body'),
                    customerInvoiceBody: document.getElementById('customer-invoice-body'),
                    toastContainer: document.getElementById('toast-container'),
                    filterBtns: document.querySelectorAll('.filter-btn'),
                    invoiceProductSelect: document.getElementById('invoice-product-select'),
                    invoicePreviewBody: document.getElementById('invoice-preview-body'),
                    invoiceTotalDisplay: document.getElementById('invoice-total-display'),
                    
                    // Financials
                    finRevenue: document.getElementById('fin-revenue'),
                    finCost: document.getElementById('fin-cost'),
                    finProfit: document.getElementById('fin-profit'),
                    finProductBreakdown: document.getElementById('fin-product-breakdown'),

                    // Payment
                    paymentSummaryItems: document.getElementById('payment-summary-items'),
                    paymentTotalAmount: document.getElementById('payment-total-amount')
                };

                // --- HELPER FUNCTIONS ---
                function formatCurrency(amount) {
                    return state.currency + amount.toFixed(2);
                }

                // --- NAVIGATION ---
                function navigate(viewName) {
                    els.views.forEach(v => v.classList.remove('active'));
                    els.navBtns.forEach(b => b.classList.remove('active'));

                    if (viewName === 'shop') {
                        document.getElementById('view-shop').classList.add('active');
                        document.getElementById('nav-shop').classList.add('active');
                        renderShop();
                    } else if (viewName === 'cart') {
                        document.getElementById('view-cart').classList.add('active');
                        document.getElementById('nav-cart').classList.add('active');
                        renderCart();
                    } else if (viewName === 'payment') {
                        document.getElementById('view-payment').classList.add('active');
                        document.getElementById('nav-cart').classList.add('active');
                        renderPaymentSummary();
                    } else if (viewName === 'admin') {
                        document.getElementById('nav-admin').classList.add('active');
                        if (state.isAdminLoggedIn) {
                            document.getElementById('view-admin').classList.add('active');
                            renderAdmin();
                        } else {
                            document.getElementById('view-admin-login').classList.add('active');
                        }
                    } else if (viewName === 'customer-auth') {
                        document.getElementById('view-customer-auth').classList.add('active');
                        document.getElementById('nav-account').classList.add('active');
                    } else if (viewName === 'customer-account') {
                        document.getElementById('view-customer-account').classList.add('active');
                        document.getElementById('nav-account').classList.add('active');
                        renderCustomerAccount();
                    }
                }

                // --- AUTH & UI ---
                function updateNavUI() { els.navAccountBtn.textContent = state.currentUser ? `My Account` : `Login`; }
                function handleAccountNav() { state.currentUser ? navigate('customer-account') : navigate('customer-auth'); }
                
                function switchAuthTab(tab) {
                    const isLogin = tab === 'login';
                    document.getElementById('form-login').style.display = isLogin ? 'block' : 'none';
                    document.getElementById('form-register').style.display = isLogin ? 'none' : 'block';
                    document.getElementById('tab-login').classList.toggle('active', isLogin);
                    document.getElementById('tab-register').classList.toggle('active', !isLogin);
                }

                function customerLogin(e) {
                    e.preventDefault();
                    const u = document.getElementById('c-username').value;
                    const p = document.getElementById('c-password').value;
                    const user = state.users.find(usr => usr.username === u && usr.password === p);
                    if (user) { state.currentUser = user; updateNavUI(); showToast('Login successful!', 'success'); navigate('shop'); } 
                    else { showToast('Invalid credentials', 'error'); }
                }

                function customerRegister(e) {
                    e.preventDefault();
                    const name = document.getElementById('r-name').value;
                    const username = document.getElementById('r-username').value;
                    const password = document.getElementById('r-password').value;
                    if (state.users.find(u => u.username === username)) return showToast('Username taken', 'error');
                    state.users.push({ id: Date.now(), username, password, name });
                    showToast('Account created!', 'success');
                    switchAuthTab('login');
                    document.getElementById('c-username').value = username;
                }

                function customerLogout() { state.currentUser = null; updateNavUI(); navigate('shop'); }
                
                function handleAdminLogin(e) {
                    e.preventDefault();
                    const u = document.getElementById('admin-username').value;
                    const p = document.getElementById('admin-password').value;
                    if (u === 'admin' && p === state.adminPassword) { 
                        state.isAdminLoggedIn = true; 
                        showToast('Welcome Admin', 'success');
                        navigate('admin'); 
                    } 
                    else { showToast('Invalid Admin', 'error'); }
                }
                function adminLogout() { state.isAdminLoggedIn = false; navigate('shop'); }

                // --- SHOP & CART ---
                function filterProducts(e, category) {
                    state.currentFilter = category;
                    els.filterBtns.forEach(btn => btn.classList.remove('active'));
                    e.target.classList.add('active');
                    renderShop();
                }

                function renderShop() {
                    els.productGrid.innerHTML = '';
                    const query = state.searchQuery.trim().toLowerCase();
                    const filtered = state.products.filter(p => {
                        const matchesCategory = state.currentFilter === 'all' || p.category === state.currentFilter;
                        const matchesSearch = !query || `${p.name} ${p.category}`.toLowerCase().includes(query);
                        return matchesCategory && matchesSearch;
                    });
                    const resultsLabel = document.getElementById('product-results');
                    if (resultsLabel) resultsLabel.textContent = `${filtered.length} product${filtered.length === 1 ? '' : 's'} found`;
                    if (filtered.length === 0) return els.productGrid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-muted);">No products found.</p>';

                    filtered.forEach(p => {
                        const inCart = state.cart.find(c => c.id == p.id);
                        const currentQty = inCart ? inCart.qty : 0;
                        const remainingStock = p.stock - currentQty;
                        const isOutOfStock = remainingStock <= 0;

                        const card = document.createElement('div');
                        card.className = 'product-card';
                        card.innerHTML = `
                            <div class="product-img-container">
                                ${p.img ? `<img src="${p.img}" class="product-img" alt="${p.name}" loading="lazy" decoding="async" onerror="this.remove();this.parentElement.classList.add('image-unavailable')">` : `<div class="product-art product-art-${p.category}" aria-hidden="true"><span>${p.category === 'dog' ? '🐕' : p.category === 'cat' ? '🐈' : '🐦'}</span><small>PAWS & FEASTS</small></div>`}
                            </div>
                            <div class="product-info">
                                <span class="product-cat">${p.category === 'dog' ? 'DOG CARE' : p.category === 'cat' ? 'CAT CARE' : p.category === 'bird' ? 'BIRD CARE' : 'PET ESSENTIALS'}</span>
                                <h3 class="product-title">${p.name}</h3>
                                <p class="product-description">${p.category === 'dog' ? 'Everyday nourishment and treats for your canine companion.' : p.category === 'cat' ? 'A tasty choice for curious cats and their daily routine.' : p.category === 'bird' ? 'A simple staple for your feathered companion.' : 'A useful everyday choice for your pet.'}</p>
                                <div class="product-meta">
                                    <span class="product-price">${formatCurrency(p.price)}</span>
                                    <button class="add-btn" onclick="app.addToCart(${p.id})" ${isOutOfStock ? 'disabled' : ''}>
                                        ${isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
                                    </button>
                                </div>
                                <button class="details-btn" type="button" onclick="app.viewProductDetails(${p.id})">View product details</button>
                                <small class="stock-note ${remainingStock < 5 ? 'stock-note-low' : ''}">${isOutOfStock ? 'Currently unavailable' : remainingStock < 5 ? 'Only ' + remainingStock + ' left' : 'In stock'}</small>
                            </div>`;
                        els.productGrid.appendChild(card);
                    });
                }

                function viewProductDetails(id) {
                    const product = state.products.find(p => p.id == id);
                    if (!product) return;
                    const category = product.category === 'dog' ? 'DOG CARE' : product.category === 'cat' ? 'CAT CARE' : product.category === 'bird' ? 'BIRD CARE' : 'PET ESSENTIALS';
                    const imageHtml = product.img
                        ? `<img class="product-detail-image" src="${product.img}" alt="${product.name}" onerror="this.outerHTML='<div class=&quot;product-detail-art&quot;>🐾</div>'">`
                        : `<div class="product-detail-art">${product.category === 'dog' ? '🐕' : product.category === 'cat' ? '🐈' : product.category === 'bird' ? '🐦' : '🐾'}</div>`;
                    const value = (field) => product[field] && String(product[field]).trim() ? product[field] : 'Not provided by store';
                    document.getElementById('product-detail-content').innerHTML = `
                        <div class="product-detail-hero">
                            ${imageHtml}
                            <div><span class="detail-category">${category}</span><h2 style="margin:6px 0 0;border:0;padding:0">${product.name}</h2>
                            <p class="detail-description">${value('description')}</p><div class="detail-price">${formatCurrency(product.price)}</div>
                            <p class="stock-note">${product.stock > 0 ? (product.stock < 5 ? 'Limited stock: ' + product.stock + ' available' : 'In stock') : 'Currently out of stock'}</p></div>
                        </div>
                        <h3 class="detail-section-title">Product information</h3>
                        <div class="detail-grid">
                            <div class="detail-item"><strong>Pack size / weight</strong><span>${value('size')}</span></div>
                            <div class="detail-item"><strong>Ingredients</strong><span>${value('ingredients')}</span></div>
                            <div class="detail-item"><strong>Nutrition / analysis</strong><span>${value('nutrition')}</span></div>
                            <div class="detail-item"><strong>Feeding guidance</strong><span>${value('feedingGuide')}</span></div>
                        </div>
                        <h3 class="detail-section-title">Delivery information</h3>
                        <div class="detail-item"><span>${value('deliveryInfo')}</span></div>
                        <div class="modal-actions"><button class="btn-cancel" type="button" onclick="app.closeModal('product-detail-modal')">Close</button><button class="pay-btn" style="width:auto;margin:0;padding:10px 22px" type="button" onclick="app.closeModal('product-detail-modal');app.addToCart(${product.id})" ${product.stock <= 0 ? 'disabled' : ''}>Add to Cart</button></div>`;
                    document.getElementById('product-detail-modal').classList.add('open');
                }

                function searchProducts(value) {
                    state.searchQuery = value;
                    renderShop();
                }

                function addToCart(productId) {
                    const product = state.products.find(p => p.id == productId);
                    if (!product) return;

                    const cartItem = state.cart.find(c => c.id == productId);
                    if (cartItem) {
                        if (cartItem.qty < product.stock) { cartItem.qty++; showToast(`Increased: ${product.name}`, 'success'); }
                        else { showToast('Stock limit reached.', 'error'); }
                    } else {
                        state.cart.push({ ...product, qty: 1 });
                        showToast(`Added: ${product.name}`, 'success');
                    }
                    updateCartCount();
                    renderShop();
                }

                function updateCartQty(productId, change) {
                    const cartItem = state.cart.find(c => c.id == productId);
                    const product = state.products.find(p => p.id == productId);
                    if (!cartItem) return;
                    const newQty = cartItem.qty + change;
                    if (newQty > 0 && newQty <= product.stock) { cartItem.qty = newQty; }
                    else if (newQty <= 0) { state.cart = state.cart.filter(c => c.id != productId); }
                    else { showToast('Max stock reached.', 'error'); }
                    renderCart();
                    updateCartCount();
                }

                function updateCartCount() { els.cartCount.textContent = state.cart.reduce((sum, item) => sum + item.qty, 0); }

                function renderCart() {
                    if (state.cart.length === 0) {
                        els.cartContent.style.display = 'none';
                        els.emptyCartMsg.style.display = 'block';
                        return;
                    }
                    els.cartContent.style.display = 'block';
                    els.emptyCartMsg.style.display = 'none';
                    let total = 0;
                    let html = `<table class="cart-table"><thead><tr><th>Product</th><th>Price</th><th>Quantity</th><th>Subtotal</th><th>Action</th></tr></thead><tbody>`;
                    state.cart.forEach(item => {
                        const subtotal = item.price * item.qty;
                        total += subtotal;
                        html += `<tr>
                            <td><div style="display:flex; align-items:center; gap:15px;"><img src="${item.img}" width="50" height="50" style="border-radius:8px; object-fit:cover;"><strong>${item.name}</strong></div></td>
                            <td>${formatCurrency(item.price)}</td>
                            <td><div class="qty-controls"><button class="qty-btn" onclick="app.updateCartQty(${item.id}, -1)">-</button><span>${item.qty}</span><button class="qty-btn" onclick="app.updateCartQty(${item.id}, 1)">+</button></div></td>
                            <td>${formatCurrency(subtotal)}</td>
                            <td><button class="delete-btn" onclick="app.updateCartQty(${item.id}, -999)" style="font-size: 0.8rem;">Remove</button></td>
                        </tr>`;
                    });
                    html += `</tbody></table><div class="cart-summary"><div class="cart-total">${formatCurrency(total)}</div><button class="checkout-btn" onclick="app.startCheckout()">Proceed to Checkout</button></div>`;
                    els.cartContent.innerHTML = html;
                }

                // --- PAYMENT & CHECKOUT ---
                function startCheckout() {
                    if (!state.currentUser) {
                        showToast('Please login to checkout', 'error');
                        navigate('customer-auth');
                        return;
                    }
                    navigate('payment');
                }

                function selectPaymentMethod(method) {
                    document.querySelectorAll('.pm-card').forEach(c => { c.classList.remove('active'); c.setAttribute('aria-pressed', 'false'); });
                    const selectedCard = document.getElementById('pm-card-' + method);
                    selectedCard.classList.add('active');
                    selectedCard.setAttribute('aria-pressed', 'true');
                    document.querySelectorAll('.payment-form').forEach(f => f.classList.remove('active'));
                    document.getElementById(`form-${method}`).classList.add('active');
                }

                function renderPaymentSummary() {
                    let total = 0;
                    let html = '';
                    state.cart.forEach(item => {
                        const lineTotal = item.price * item.qty;
                        total += lineTotal;
                        html += `
                            <div class="summary-row">
                                <span>${item.name} (x${item.qty})</span>
                                <span style="font-weight: 600; color: var(--text-main);">${formatCurrency(lineTotal)}</span>
                            </div>
                        `;
                    });
                    els.paymentSummaryItems.innerHTML = html;
                    els.paymentTotalAmount.textContent = formatCurrency(total);
                }

                function processPayment(e, method) {
                    e.preventDefault();
                    const btn = method === 'visa' ? document.getElementById('btn-pay-visa') : document.getElementById('btn-pay-gcash');
                    const originalText = btn.textContent;

                    if (method === 'visa') {
                        const inputs = e.target.querySelectorAll('input');
                        for (let input of inputs) {
                            if (!input.value) { showToast('Please fill all card details', 'error'); return; }
                        }
                    }

                    btn.textContent = 'Processing...';
                    btn.disabled = true;

                    setTimeout(() => {
                        const total = state.cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
                        const invoice = {
                            id: 'INV-' + Date.now().toString().slice(-6),
                            userId: state.currentUser.id,
                            customerName: state.currentUser.name,
                            date: new Date().toLocaleString(),
                            paymentMethod: method === 'visa' ? 'Demo card (not charged)' : 'Demo GCash (not charged)',
                            items: [...state.cart],
                            total: total
                        };
                        saveInvoice(invoice, state.cart);
                        state.cart = [];
                        updateCartCount();
                        
                        showToast('Demo order created — no payment was taken.', 'success');
                        btn.textContent = originalText;
                        btn.disabled = false;
                        e.target.reset();
                        navigate('customer-account');
                    }, 2000); 
                }

                // --- ADMIN WALK-IN SALE (FIXED SCOPE) ---
                function openCreateInvoiceModal() {
                    state.tempInvoiceItems = [];
                    document.getElementById('invoice-customer-name').value = '';
                    document.getElementById('invoice-qty').value = 1;
                    
                    els.invoiceProductSelect.innerHTML = state.products.map(p => 
                        `<option value="${p.id}" data-price="${p.price}" data-cost="${p.costPrice}" data-stock="${p.stock}">${p.name} (${formatCurrency(p.price)}) - Stock: ${p.stock}</option>`
                    ).join('');

                    renderTempInvoice();
                    document.getElementById('create-invoice-modal').classList.add('open');
                }

                function addLineItemToInvoice() {
                    const select = els.invoiceProductSelect;
                    const prodId = parseInt(select.value);
                    const price = parseFloat(select.options[select.selectedIndex].dataset.price);
                    const cost = parseFloat(select.options[select.selectedIndex].dataset.cost);
                    const maxStock = parseInt(select.options[select.selectedIndex].dataset.stock);
                    const qty = parseInt(document.getElementById('invoice-qty').value);

                    if (qty <= 0) return showToast('Quantity must be > 0', 'error');

                    const existing = state.tempInvoiceItems.find(i => i.id == prodId);
                    if (existing) {
                        if (existing.qty + qty > maxStock) return showToast('Not enough stock', 'error');
                        existing.qty += qty;
                    } else {
                        if (qty > maxStock) return showToast('Not enough stock', 'error');
                        const product = state.products.find(p => p.id == prodId);
                        if(product) state.tempInvoiceItems.push({ ...product, qty, price, costPrice: cost });
                    }
                    renderTempInvoice();
                }

                function removeTempInvoiceItem(index) {
                    state.tempInvoiceItems.splice(index, 1);
                    renderTempInvoice();
                }

                function renderTempInvoice() {
                    let total = 0;
                    els.invoicePreviewBody.innerHTML = state.tempInvoiceItems.map((item, idx) => {
                        const lineTotal = item.price * item.qty;
                        total += lineTotal;
                        return `<tr>
                            <td>${item.name}</td>
                            <td>${item.qty}</td>
                            <td>${formatCurrency(item.price)}</td>
                            <td>${formatCurrency(lineTotal)}</td>
                            <td><button class="delete-btn" onclick="app.removeTempInvoiceItem(${idx})">×</button></td>
                        </tr>`;
                    }).join('');
                    els.invoiceTotalDisplay.textContent = formatCurrency(total);
                }

                function finalizeManualInvoice() {
                    if (state.tempInvoiceItems.length === 0) return showToast('Cart is empty', 'error');
                    const total = state.tempInvoiceItems.reduce((sum, i) => sum + (i.price * i.qty), 0);
                    const customerName = document.getElementById('invoice-customer-name').value || 'Walk-in Customer';
                    const invoice = {
                        id: 'INV-' + Date.now().toString().slice(-6),
                        userId: null,
                        customerName: customerName,
                        date: new Date().toLocaleString(),
                        items: [...state.tempInvoiceItems],
                        total: total
                    };
                    saveInvoice(invoice, state.tempInvoiceItems);
                    closeModal('create-invoice-modal');
                    showToast('Sale completed!', 'success');
                    renderAdmin();
                }

                // --- SHARED INVOICE LOGIC ---
                function saveInvoice(invoice, itemsSold) {
                    state.invoices.unshift(invoice);
                    itemsSold.forEach(soldItem => {
                        const product = state.products.find(p => p.id == soldItem.id);
                        if (product) product.stock -= soldItem.qty;
                    });
                }

                // NEW: Replaces Native Alert with Modal
                function viewInvoiceDetails(id) {
                    const inv = state.invoices.find(i => i.id == id);
                    if (!inv) return;

                    const itemsHtml = inv.items.map(i => `
                        <div style="display: flex; justify-content: space-between; margin-bottom: 10px; border-bottom: 1px dashed #eee; padding-bottom: 5px;">
                            <div>
                                <strong>${i.name}</strong><br>
                                <small style="color:var(--text-muted)">${i.category || 'General'}</small>
                            </div>
                            <div style="text-align: right;">
                                <div>${i.qty} x ${formatCurrency(i.price)}</div>
                                <div style="color: var(--primary); font-weight: 600;">${formatCurrency(i.price * i.qty)}</div>
                            </div>
                        </div>
                    `).join('');

                    const contentHtml = `
                        <div style="background: #f9fafb; padding: 15px; border-radius: 8px; margin-bottom: 20px;">
                            <p><strong>Invoice ID:</strong> ${inv.id}</p>
                            <p><strong>Customer:</strong> ${inv.customerName}</p>
                            <p><strong>Date:</strong> ${inv.date}</p>
                            <p><strong>Method:</strong> ${inv.paymentMethod || 'N/A'}</p>
                        </div>
                        <h4 style="margin-bottom: 15px; color: var(--text-main);">Items</h4>
                        ${itemsHtml}
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 20px; font-size: 1.25rem; font-weight: 700;">
                            <span>Total Paid:</span>
                            <span style="color: var(--primary);">${formatCurrency(inv.total)}</span>
                        </div>
                    `;

                    document.getElementById('view-invoice-content').innerHTML = contentHtml;
                    document.getElementById('view-invoice-modal').classList.add('open');
                }

                function printInvoice(id) {
                    const inv = state.invoices.find(i => i.id == id);
                    if (!inv) return;
                    const itemsHtml = inv.items.map(i => `
                        <tr style="border-bottom: 1px solid #ddd;">
                            <td style="padding: 10px;">${i.name}</td>
                            <td style="padding: 10px; text-align:center;">${i.qty}</td>
                            <td style="padding: 10px; text-align:right;">${formatCurrency(i.price)}</td>
                            <td style="padding: 10px; text-align:right;">${formatCurrency(i.price * i.qty)}</td>
                        </tr>
                    `).join('');
                    const printWindow = window.open('', '', 'height=600,width=600');
                    printWindow.document.write(`
                        <html><head><title>Invoice ${inv.id}</title><style>body{font-family:sans-serif;padding:20px;}h1,h2{color:#059669;text-align:center;}table{width:100%;border-collapse:collapse;margin-top:20px;}th{text-align:left;border-bottom:2px solid #059669;}.total-row{font-weight:bold;font-size:1.2em;text-align:right;margin-top:20px;}.header-info{display:flex;justify-content:space-between;margin-bottom:20px;}
        /* PREMIUM STOREFRONT REFRESH */
        :root {
            --primary: #27664f;
            --primary-hover: #1e513f;
            --primary-light: #e7f0e9;
            --secondary: #d99a58;
            --bg-body: #f5f3ed;
            --bg-card: #fffefa;
            --text-main: #222a25;
            --text-muted: #707970;
            --text-light: #9a9f98;
            --radius: 16px;
            --radius-lg: 26px;
            --shadow-sm: 0 3px 12px rgba(34,42,37,.05);
            --shadow: 0 10px 28px rgba(34,42,37,.07);
            --shadow-md: 0 18px 42px rgba(34,42,37,.12);
            --shadow-lg: 0 24px 55px rgba(34,42,37,.15);
        }
        html { scroll-behavior: smooth; scroll-padding-top: 100px; }
        body { background:var(--bg-body); color:var(--text-main); line-height:1.65; }
        header { background:rgba(255,254,250,.9); border-bottom:1px solid rgba(34,42,37,.08); box-shadow:0 5px 22px rgba(34,42,37,.035); }
        .navbar { max-width:1320px; padding:1rem clamp(1rem,4vw,2.5rem); }
        .logo { gap:12px; color:var(--text-main); font-size:1.28rem; letter-spacing:-.045em; }
        .logo > span:first-child { display:grid; place-items:center; width:42px; height:42px; border-radius:14px; background:var(--primary); color:#fff; font-size:1.45rem!important; box-shadow:0 7px 15px rgba(39,102,79,.2); }
        .logo span:last-child { color:var(--text-main); }
        .nav-links { gap:6px; }
        .nav-btn { padding:10px 16px; font-size:.86rem; font-weight:600; }
        .nav-btn.active { background:var(--primary); box-shadow:0 5px 14px rgba(39,102,79,.17); }
        .cart-badge { background:#e7b477; color:#352b20; }
        .container { max-width:1320px; padding:0 clamp(1rem,4vw,2.5rem); margin:2rem auto 4rem; }
        .hero {
            display:grid; grid-template-columns:minmax(0,1.05fr) minmax(280px,.95fr);
            align-items:center; gap:1.5rem; min-height:420px; margin:0 0 1.5rem;
            padding:clamp(2.1rem,5vw,4.5rem); text-align:left; border-radius:30px;
            background:radial-gradient(circle at 78% 12%,rgba(226,184,128,.18),transparent 27%),linear-gradient(120deg,#1e3028 0%,#294a3a 56%,#526c50 100%);
            box-shadow:0 22px 55px rgba(30,48,40,.16); isolation:isolate;
        }
        .hero::before { width:430px; height:430px; top:auto; right:-110px; bottom:-285px; background:rgba(255,255,255,.055); }
        .hero-copy { position:relative; z-index:2; }
        .hero-eyebrow { display:inline-flex; align-items:center; gap:9px; color:#edc58e; font-size:.7rem; letter-spacing:.2em; }
        .hero-eyebrow::before { content:""; width:24px; height:1px; background:#edc58e; }
        .hero h1 { max-width:620px; margin:.85rem 0 1rem; font-size:clamp(2.7rem,5.4vw,4.7rem); line-height:1.02; letter-spacing:-.065em; font-weight:700; }
        .hero h1 em { color:#f0c58e; font-style:normal; }
        .hero p { max-width:480px; color:rgba(255,255,255,.78); font-size:1rem; line-height:1.8; }
        .hero-cta { margin-top:1.65rem; padding:14px 21px; border-radius:999px; background:#edc58e; color:#2d332d; font-size:.88rem; box-shadow:0 8px 20px rgba(0,0,0,.12); }
        .hero-cta:hover { background:#f8d8aa; transform:translateY(-2px); }
        .hero-note { display:flex; align-items:center; gap:8px; margin-top:1.1rem; color:rgba(255,255,255,.65); font-size:.76rem; letter-spacing:.04em; }
        .hero-note span { color:#edc58e; }
        .hero-visual { position:relative; display:grid; place-items:center; min-height:300px; isolation:isolate; }
        .hero-sun { position:absolute; width:min(310px,78%); aspect-ratio:1; border-radius:50%; background:linear-gradient(145deg,#edc58e,#d8a56d); box-shadow:0 25px 55px rgba(10,25,18,.2); }
        .hero-ring { position:absolute; width:min(360px,94%); aspect-ratio:1; border:1px solid rgba(255,255,255,.2); border-radius:50%; }
        .hero-ring-one { transform:rotate(-24deg) scaleY(.78); }
        .hero-ring-two { transform:rotate(38deg) scaleY(.78); }
        .hero-pet { position:relative; z-index:2; font-size:clamp(8rem,15vw,12rem); line-height:1; filter:drop-shadow(0 20px 15px rgba(29,37,28,.2)); transform:translateY(7px); }
        .hero-sticker { position:absolute; z-index:3; top:8%; right:4%; display:flex; flex-direction:column; align-items:center; justify-content:center; width:86px; height:86px; border:5px solid rgba(255,255,255,.32); border-radius:50%; background:#f8eee0; color:#31503e; transform:rotate(10deg); box-shadow:0 9px 25px rgba(0,0,0,.13); }
        .hero-sticker span { font-size:.43rem; font-weight:800; letter-spacing:.12em; line-height:1.3; }
        .hero-sticker strong { font-size:1.05rem; line-height:1.15; letter-spacing:.06em; }
        .hero-floating-card { position:absolute; z-index:4; left:0; bottom:8%; display:flex; align-items:center; gap:10px; padding:12px 16px; border:1px solid rgba(255,255,255,.65); border-radius:15px; background:rgba(255,254,250,.95); color:#26372d; box-shadow:0 14px 30px rgba(0,0,0,.15); transform:rotate(-3deg); }
        .hero-floating-card>span { display:grid; place-items:center; width:34px; height:34px; border-radius:11px; background:#e8efe7; color:var(--primary); }
        .hero-floating-card strong,.hero-floating-card small { display:block; }
        .hero-floating-card strong { font-size:.75rem; }
        .hero-floating-card small { margin-top:1px; color:#788078; font-size:.62rem; }
        .store-benefits { gap:12px; margin:0 0 4.2rem; }
        .store-benefit { min-height:82px; padding:16px 18px; border-color:#e9e5dc; border-radius:17px; box-shadow:var(--shadow-sm); }
        .store-benefit>span:first-child { width:42px; height:42px; flex-basis:42px; border-radius:14px; background:#e8efe7; color:var(--primary); font-size:1.1rem; }
        .store-benefit strong { font-size:.85rem; }
        .store-benefit small { color:#858b83; font-size:.7rem; }
        .catalog-heading { margin-bottom:1.4rem; }
        .section-kicker { color:var(--primary); font-size:.68rem; letter-spacing:.2em; }
        .catalog-heading h2 { margin:.35rem 0 .4rem; font-size:clamp(1.8rem,3.4vw,2.55rem); letter-spacing:-.055em; }
        .catalog-heading p { font-size:.9rem; }
        .product-search { max-width:100%; margin:0 0 1.15rem; }
        .product-search input { min-height:54px; padding:14px 20px; border:1px solid #e5e2d9; border-radius:14px; box-shadow:var(--shadow-sm); font-size:.9rem; }
        .product-search input:focus { outline:3px solid rgba(39,102,79,.13); border-color:var(--primary); }
        .filters { justify-content:flex-start; gap:8px; margin:0 0 1.4rem; }
        .filter-btn { padding:9px 17px; border:1px solid #e8e4dc; border-radius:999px; box-shadow:none; font-size:.78rem; }
        .filter-btn.active { background:var(--primary); border-color:var(--primary); }
        .product-grid { grid-template-columns:repeat(auto-fill,minmax(235px,1fr)); gap:20px; }
        .product-card { border:1px solid #ebe7de; border-radius:19px; box-shadow:0 5px 18px rgba(34,42,37,.045); }
        .product-card:hover { transform:translateY(-5px); box-shadow:var(--shadow-md); }
        .product-img-container { height:220px; background:#f0eee6; }
        .product-info { padding:1.2rem 1.25rem 1.3rem; }
        .product-title { font-size:1rem; line-height:1.4; }
        .product-description { color:#7a8279; font-size:.76rem; }
        .product-price { color:#26342b; font-size:1.15rem; }
        .add-btn { padding:10px 16px; border-radius:999px; font-size:.8rem; }
        .details-btn { padding:10px 14px; border-radius:999px; }
        .cart-container,.payment-methods,.payment-summary,.auth-card,.settings-card { border:1px solid #e9e5dc; border-radius:20px; box-shadow:var(--shadow); }
        .cart-container { padding:clamp(1rem,3vw,2rem); background:var(--bg-card); }
        .payment-wrapper { gap:20px; }
        .payment-methods,.payment-summary { padding:clamp(1.1rem,3vw,2rem); background:var(--bg-card); }
        .auth-card { padding:clamp(1.4rem,4vw,2.5rem); }
        .demo-checkout-note { max-width:780px; margin:0 auto 1.5rem; padding:13px 16px; border:1px solid #e8d3ae; border-radius:13px; background:#fff7e8; color:#73552e; font-size:.8rem; line-height:1.6; }
        .demo-checkout-note strong { display:block; color:#63451f; }
        .site-footer { margin-top:5rem; background:#1d3329; }
        .footer-inner { max-width:1320px; padding:3.4rem clamp(1rem,4vw,2.5rem) 2rem; }
        .footer-bottom { max-width:1320px; }
        button,input,select,textarea { font:inherit; }
        button { -webkit-tap-highlight-color:transparent; }
        button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible { outline:3px solid rgba(39,102,79,.28); outline-offset:3px; }
        @media(max-width:850px) {
            .hero { grid-template-columns:1fr .8fr; gap:.5rem; padding:2.6rem 2.3rem; }
            .hero-visual { min-height:250px; }
            .hero-floating-card { left:-5%; }
            .store-benefits { margin-bottom:3.2rem; }
        }
        @media(max-width:700px) {
            .navbar { align-items:center; flex-direction:row; gap:10px; }
            .nav-links { gap:2px; }
            .nav-btn { padding:8px 10px; font-size:.78rem; }
            #nav-admin { display:none; }
            .hero { grid-template-columns:1fr; min-height:0; padding:2.5rem 1.5rem 1.2rem; }
            .hero-visual { min-height:235px; margin-top:.3rem; }
            .hero-sun { width:205px; }
            .hero-ring { width:245px; }
            .hero-pet { font-size:8.7rem; }
            .hero-sticker { top:2%; right:12%; width:72px; height:72px; }
            .hero-floating-card { left:2%; bottom:3%; }
            .store-benefits { grid-template-columns:1fr; gap:9px; margin:0 0 3rem; }
            .store-benefit { min-height:68px; }
            .product-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:13px; }
            .product-img-container { height:170px; }
        }
        @media(max-width:480px) {
            .navbar { padding:.7rem .85rem; }
            .logo { gap:8px; font-size:1.02rem; }
            .logo>span:first-child { width:36px; height:36px; border-radius:12px; font-size:1.2rem!important; }
            .nav-links { flex:1; justify-content:flex-end; }
            .nav-btn { padding:7px 8px; font-size:.72rem; }
            #nav-account { font-size:0; }
            #nav-account::after { content:"Account"; font-size:.72rem; }
            .container { margin:1rem auto 3rem; padding:0 .85rem; }
            .hero { padding:2rem 1.2rem 1rem; border-radius:22px; }
            .hero h1 { font-size:clamp(2.45rem,12vw,3.3rem); }
            .hero p { font-size:.9rem; }
            .hero-visual { min-height:215px; }
            .hero-floating-card { padding:9px 11px; }
            .hero-floating-card strong { font-size:.68rem; }
            .hero-floating-card small { font-size:.57rem; }
            .product-grid { gap:10px; }
            .product-img-container { height:145px; }
            .product-info { padding:.85rem; }
            .product-meta { flex-direction:column; align-items:stretch; }
            .add-btn { width:100%; }
            .site-footer { margin-top:3.5rem; }
        }
        @media(prefers-reduced-motion:reduce) {
            *,*::before,*::after { scroll-behavior:auto!important; animation-duration:.01ms!important; animation-iteration-count:1!important; transition-duration:.01ms!important; }
        }

    </style></head>
                        <body><h1>Paws & Feasts</h1><div class="header-info"><div><strong>Invoice ID:</strong> ${inv.id}<br><strong>Date:</strong> ${inv.date}</div><div style="text-align:right;"><strong>Customer:</strong> ${inv.customerName}</div></div>
                        <table><thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Price</th><th style="text-align:right">Total</th></tr></thead><tbody>${itemsHtml}</tbody></table>
                        <div class="total-row">Total: ${formatCurrency(inv.total)}</div><p style="text-align:center;margin-top:50px;color:#777;">Thank you for your business!</p></body></html>`);
                    printWindow.document.close();
                    printWindow.print();
                }

                // --- ADMIN RENDERING & FINANCIALS & SETTINGS ---
                function switchAdminTab(tabName, btnElement) {
                    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                    btnElement.classList.add('active');
                    document.querySelectorAll('.admin-panel').forEach(p => p.classList.remove('active'));
                    document.getElementById(`admin-${tabName}`).classList.add('active');
                    renderAdmin();
                }

                function getUserNameById(id) {
                    if (!id) return 'Walk-in Customer';
                    const user = state.users.find(u => u.id == id);
                    return user ? user.name : 'Unknown';
                }

                function handlePasswordChange(e) {
                    e.preventDefault();
                    const oldPass = document.getElementById('set-old-pass').value;
                    const newPass = document.getElementById('set-new-pass').value;
                    const confirmPass = document.getElementById('set-confirm-pass').value;

                    if (oldPass !== state.adminPassword) { showToast('Current password is incorrect', 'error'); return; }
                    if (newPass.length < 4) { showToast('Password is too short', 'error'); return; }
                    if (newPass !== confirmPass) { showToast('New passwords do not match', 'error'); return; }

                    state.adminPassword = newPass;
                    showToast('Password updated successfully', 'success');
                    document.getElementById('set-old-pass').value = '';
                    document.getElementById('set-new-pass').value = '';
                    document.getElementById('set-confirm-pass').value = '';
                }

                function handleCurrencyChange(e) {
                    e.preventDefault();
                    state.currency = document.getElementById('set-currency').value;
                    showToast(`Currency changed to ${state.currency}`, 'success');
                    renderAdmin(); 
                }

                function renderFinancials() {
                    let totalRevenue = 0;
                    let totalCost = 0;
                    const productStats = {};

                    state.invoices.forEach(inv => {
                        totalRevenue += inv.total;
                        inv.items.forEach(item => {
                            const itemCost = (item.costPrice || 0) * item.qty;
                            totalCost += itemCost;

                            if (!productStats[item.name]) {
                                productStats[item.name] = { qty: 0, revenue: 0, cost: 0 };
                            }
                            productStats[item.name].qty += item.qty;
                            productStats[item.name].revenue += (item.price * item.qty);
                            productStats[item.name].cost += itemCost;
                        });
                    });

                    const profit = totalRevenue - totalCost;

                    els.finRevenue.textContent = formatCurrency(totalRevenue);
                    els.finCost.textContent = formatCurrency(totalCost);
                    els.finProfit.textContent = formatCurrency(profit);
                    els.finProfit.style.color = profit >= 0 ? 'var(--success)' : 'var(--danger)';

                    const breakdownHtml = Object.keys(productStats).map(name => {
                        const s = productStats[name];
                        const p = s.revenue - s.cost;
                        return `<tr>
                            <td>${name}</td>
                            <td>${s.qty}</td>
                            <td>${formatCurrency(s.revenue)}</td>
                            <td>${formatCurrency(s.cost)}</td>
                            <td style="color:${p>=0?'var(--success)':'var(--danger)'}">${formatCurrency(p)}</td>
                        </tr>`;
                    }).join('');
                    els.finProductBreakdown.innerHTML = breakdownHtml || '<tr><td colspan="5" style="text-align:center">No sales data available.</td></tr>';
                }

                function renderAdmin() {
                    els.stockTable.innerHTML = state.products.map(p => `
                        <tr>
                            <td>${p.id}</td>
                            <td><img src="${p.img}" width="40" height="40" style="border-radius:8px;"></td>
                            <td>${p.name}</td>
                            <td>${p.category}</td>
                            <td>${formatCurrency(p.price)}</td>
                            <td>${formatCurrency(p.costPrice || 0)}</td>
                            <td><span class="${p.stock < 5 ? 'stock-low' : 'stock-ok'}">${p.stock}</span></td>
                            <td>
                                <button class="action-btn edit-btn" onclick="app.openProductModal(${p.id})">Edit</button>
                                <button class="action-btn delete-btn" onclick="app.deleteProduct(${p.id})">Delete</button>
                            </td>
                        </tr>
                    `).join('');

                    els.invoiceTable.innerHTML = state.invoices.map(inv => `
                        <tr>
                            <td><strong>${inv.id}</strong></td>
                            <td>${inv.customerName}</td>
                            <td>${inv.date}</td>
                            <td>${inv.items.length} items</td>
                            <td style="color: var(--primary); font-weight:bold;">${formatCurrency(inv.total)}</td>
                            <td>
                                <button class="action-btn view-btn" onclick="app.viewInvoiceDetails('${inv.id}')">View</button>
                                <button class="action-btn print-btn" onclick="app.printInvoice('${inv.id}')">Print</button>
                            </td>
                        </tr>
                    `).join('');

                    renderFinancials();
                }

                function deleteProduct(id) {
                    if(confirm('Delete this product?')) {
                        state.products = state.products.filter(p => p.id != id);
                        state.cart = state.cart.filter(c => c.id != id);
                        renderAdmin();
                        showToast('Product deleted.', 'success');
                    }
                }

                // --- PRODUCT MODAL WITH IMAGE PREVIEW ---
                const imgInput = document.getElementById('p-img');
                const imgPreview = document.getElementById('p-img-preview');
                const imgContainer = document.getElementById('p-img-preview-container');
                const imgPlaceholder = document.getElementById('p-img-placeholder');

                // Update preview when user types URL
                imgInput.addEventListener('input', (e) => {
                    const url = e.target.value.trim();
                    if (url) {
                        imgPreview.src = url;
                        imgContainer.classList.add('has-image');
                        imgPlaceholder.style.display = 'none';
                    } else {
                        imgContainer.classList.remove('has-image');
                        imgPlaceholder.style.display = 'flex';
                        imgPreview.src = '';
                    }
                });

                function openProductModal(id = null) {
                    const modalTitle = document.getElementById('modal-title');
                    const editIdInput = document.getElementById('edit-id');
                    const nameInput = document.getElementById('p-name');
                    const catInput = document.getElementById('p-category');
                    const priceInput = document.getElementById('p-price');
                    const costInput = document.getElementById('p-cost');
                    const stockInput = document.getElementById('p-stock');
                    const imgInput = document.getElementById('p-img');

                    if (id) {
                        const product = state.products.find(p => p.id == id);
                        modalTitle.textContent = "Edit Product";
                        editIdInput.value = product.id;
                        nameInput.value = product.name;
                        catInput.value = product.category;
                        priceInput.value = product.price;
                        costInput.value = product.costPrice || 0;
                        stockInput.value = product.stock;
                        document.getElementById('p-description').value = product.description || '';
                        document.getElementById('p-size').value = product.size || '';
                        document.getElementById('p-ingredients').value = product.ingredients || '';
                        document.getElementById('p-nutrition').value = product.nutrition || '';
                        document.getElementById('p-feeding').value = product.feedingGuide || '';
                        document.getElementById('p-delivery').value = product.deliveryInfo || '';
                        
                        // Populate Image Input and Preview
                        imgInput.value = product.img;
                        imgPreview.src = product.img;
                        imgContainer.classList.add('has-image');
                        imgPlaceholder.style.display = 'none';
                    } else {
                        modalTitle.textContent = "Add New Product";
                        editIdInput.value = "";
                        document.getElementById('product-form').reset();
                        
                        // Reset Image Preview
                        imgInput.value = "";
                        imgPreview.src = "";
                        imgContainer.classList.remove('has-image');
                        imgPlaceholder.style.display = 'flex';
                    }
                    document.getElementById('product-modal').classList.add('open');
                }

                function openInfoPage(page) {
                    const pages = {
                        contact: {
                            title: 'Contact & Customer Support',
                            body: '<p class="info-lead">We are here to help with product questions, order updates and general enquiries.</p><h3>Demo contact details</h3><p><strong>Email:</strong> demo@pawsandfeasts.example</p><p><strong>Support hours:</strong> Monday–Friday, 9:00 AM–5:00 PM (sample hours)</p><p><strong>Phone:</strong> To be provided by the store owner.</p><h3>Before launch</h3><p>Replace the example email and support hours with monitored, verified business contact details. The .example address is intentionally non-deliverable.</p>'
                        },
                        delivery: {
                            title: 'Delivery Information',
                            body: '<p class="info-lead">This sample page explains the delivery information customers should see before placing an order.</p><h3>Coverage area</h3><p>Delivery locations: To be confirmed by the store owner.</p><h3>Processing and delivery times</h3><p>Order processing time, delivery estimates and cut-off times must be confirmed before publication.</p><h3>Delivery fees</h3><p>Fees, free-delivery thresholds and any remote-area surcharges: To be confirmed.</p><h3>Order updates</h3><p>Explain how customers will receive order confirmation, dispatch notices and delivery updates once these processes are configured.</p>'
                        },
                        returns: {
                            title: 'Returns & Refunds',
                            body: '<p class="info-lead">Publish a clear, lawful returns policy that reflects the products sold and the consumer rules in the locations where the store operates.</p><h3>Damaged or incorrect orders</h3><p>Tell customers how quickly to report a damaged, missing or incorrect item, and what evidence may be needed.</p><h3>Food and hygiene products</h3><p>State the store policy for opened, used, perishable or incorrectly stored pet food. Do not imply that statutory consumer rights are waived.</p><h3>Refund method and timing</h3><p>Confirm the available refund methods, processing times and who pays return delivery costs before launch.</p><h3>Contact</h3><p>Use the verified customer support contact details shown on the Contact page.</p>'
                        },
                        faq: {
                            title: 'Frequently Asked Questions',
                            body: '<h3>How do I place an order?</h3><p>Browse the catalogue, add products to your cart and follow the checkout steps. This website currently demonstrates the storefront flow; live order processing is not connected.</p><h3>Can I change or cancel an order?</h3><p>Contact the store as soon as possible. The final cancellation window must be confirmed by the store owner.</p><h3>Are product ingredients and nutrition details verified?</h3><p>Check the product packaging and manufacturer information. Store listings should only contain verified product details.</p><h3>How can I track my delivery?</h3><p>Delivery tracking is not currently connected in this demo. Add the real tracking process when the fulfilment workflow is ready.</p><h3>How do I contact support?</h3><p>Open the Contact &amp; Customer Support page for the sample contact section.</p>'
                        },
                        privacy: {
                            title: 'Privacy Policy',
                            body: '<p class="info-lead">This is a structure preview, not a complete privacy notice or legal document.</p><h3>Information collected</h3><p>Document the exact customer information collected, such as name, email, phone number, delivery address and order history.</p><h3>How information is used</h3><p>Explain the purposes for processing customer data, including order fulfilment, support, account management and legally required records.</p><h3>Sharing and service providers</h3><p>Identify actual payment, hosting, analytics, delivery and messaging providers, and describe what data each receives.</p><h3>Retention and customer rights</h3><p>Specify retention periods, security practices, applicable customer rights and how privacy requests can be submitted.</p><h3>Owner action required</h3><p>Complete this notice for the actual business, systems and applicable privacy laws before collecting real customer data.</p>'
                        },
                        terms: {
                            title: 'Terms & Conditions',
                            body: '<p class="info-lead">This is a sample layout only. Have the final terms reviewed for the business and its operating jurisdiction.</p><h3>Orders and pricing</h3><p>Explain when an order is accepted, how pricing errors are handled, which currency applies and whether taxes are included.</p><h3>Product information</h3><p>Describe how product descriptions, pack sizes, availability and manufacturer information are maintained.</p><h3>Payments</h3><p>List only payment methods that are genuinely enabled. The current checkout is a demonstration and does not process real payments.</p><h3>Delivery, returns and liability</h3><p>Link to the final delivery and returns policies, and describe responsibilities without limiting rights that cannot legally be excluded.</p><h3>Business identity</h3><p>Add the legal business name, registered address and verified contact details before publication.</p>'
                        }
                    };
                    const selected = pages[page] || pages.faq;
                    document.getElementById('info-page-content').innerHTML = '<h2 id="info-page-title">' + selected.title + '</h2>' + selected.body;
                    document.getElementById('info-page-modal').classList.add('open');
                }

                function closeModal(modalId) { document.getElementById(modalId).classList.remove('open'); }

                function handleProductSubmit(e) {
                    e.preventDefault();
                    const id = document.getElementById('edit-id').value;
                    const name = document.getElementById('p-name').value;
                    const category = document.getElementById('p-category').value;
                    const price = parseFloat(document.getElementById('p-price').value);
                    const costPrice = parseFloat(document.getElementById('p-cost').value);
                    const stock = parseInt(document.getElementById('p-stock').value);
                    const description = document.getElementById('p-description').value.trim();
                    const size = document.getElementById('p-size').value.trim();
                    const ingredients = document.getElementById('p-ingredients').value.trim();
                    const nutrition = document.getElementById('p-nutrition').value.trim();
                    const feedingGuide = document.getElementById('p-feeding').value.trim();
                    const deliveryInfo = document.getElementById('p-delivery').value.trim();
                    
                    // Handle Image URL Logic
                    const inputImg = document.getElementById('p-img').value.trim();
                    let finalImg = inputImg;

                    if (id) {
                        // EDIT MODE
                        const product = state.products.find(p => p.id == id);
                        // If input is empty, keep the old image. Otherwise use new one.
                        if (!finalImg) {
                            finalImg = product.img; 
                        }
                        product.name = name; 
                        product.category = category; 
                        product.price = price; 
                        product.costPrice = costPrice; 
                        product.stock = stock; 
                        product.img = finalImg;
                        Object.assign(product, { description, size, ingredients, nutrition, feedingGuide, deliveryInfo });
                        showToast('Product updated', 'success');
                    } else {
                        // ADD MODE
                        const newId = state.products.length > 0 ? Math.max(...state.products.map(p => p.id)) + 1 : 1;
                        // If input is empty, generate random image. Otherwise use input.
                        if (!finalImg) {
                            finalImg = '';
                        }
                        state.products.push({ id: newId, name, category, price, costPrice, stock, img: finalImg, description, size, ingredients, nutrition, feedingGuide, deliveryInfo });
                        showToast('Product added', 'success');
                    }
                    closeModal('product-modal');
                    renderAdmin();
                }

                // --- CUSTOMER ACCOUNT ---
                function renderCustomerAccount() {
                    if (!state.currentUser) return;
                    document.getElementById('acc-name-display').textContent = state.currentUser.name;
                    const myInvoices = state.invoices.filter(inv => inv.userId == state.currentUser.id);
                    if (myInvoices.length === 0) {
                        els.customerInvoiceBody.innerHTML = '<tr><td colspan="5" style="text-align:center">No orders yet.</td></tr>';
                        return;
                    }
                    els.customerInvoiceBody.innerHTML = myInvoices.map(inv => `
                        <tr>
                            <td><strong>${inv.id}</strong></td>
                            <td>${inv.date}</td>
                            <td>${inv.items.length} items</td>
                            <td style="color: var(--primary); font-weight:bold;">${formatCurrency(inv.total)}</td>
                            <td><button class="action-btn print-btn" onclick="app.printInvoice('${inv.id}')">Print</button></td>
                        </tr>
                    `).join('');
                }

                // --- UTILS ---
                function showToast(message, type = 'success') {
                    const toast = document.createElement('div');
                    toast.className = `toast ${type}`;
                    toast.innerHTML = `<span>${type === 'success' ? '✔' : '✖'}</span><span>${message}</span>`;
                    els.toastContainer.appendChild(toast);
                    setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 3000);
                }

                const footerYear = document.getElementById('footer-year');
                if (footerYear) footerYear.textContent = new Date().getFullYear();

                updateNavUI();
                
                // Start the app
                navigate('shop');

                return {
                    navigate, filterProducts, searchProducts, addToCart, updateCartQty, 
                    startCheckout, selectPaymentMethod, processPayment,
                    switchAdminTab, deleteProduct, openProductModal, closeModal, handleProductSubmit, viewProductDetails,
                    handleAccountNav, switchAuthTab, customerLogin, customerRegister, customerLogout,
                    handleAdminLogin, adminLogout,
                    // Exposed Admin Functions
                    openCreateInvoiceModal, addLineItemToInvoice, removeTempInvoiceItem, finalizeManualInvoice, printInvoice, viewInvoiceDetails,
                    handlePasswordChange, handleCurrencyChange, openInfoPage
                };
            })();

            // Attach to window for HTML onclick access
            window.app = app;
            const productSearch = document.getElementById("product-search");
            if (productSearch) productSearch.addEventListener("input", event => app.searchProducts(event.target.value));
        });

"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";

type Product = {
  id: string;
  name: string;
  description: string | null;
  category: string;
  price: string;
  image_url: string | null;
  stock_quantity: number;
};

const categories = ["All", "Dogs", "Cats", "Birds"];

const peso = (value: string | number) =>
  new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(Number(value));

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [user, setUser] = useState<{ fullName: string; email: string; role: string } | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authPhone, setAuthPhone] = useState("");
  const [checkoutMessage, setCheckoutMessage] = useState("");
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState("");
  const [shipping, setShipping] = useState({
    recipientName: "", phone: "", region: "", province: "",
    cityMunicipality: "", barangay: "", streetAddress: "", postalCode: ""
  });

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then(response => response.json())
      .then(data => {
        if (data.user) {
          setUser(data.user);
          setShipping(current => ({ ...current, recipientName: data.user.fullName }));
        }
      })
      .catch(() => undefined);
    fetch("/api/products")
      .then(async (response) => {
        if (!response.ok) throw new Error("The product catalogue is not available yet.");
        return response.json();
      })
      .then((data: { products: Product[] }) => setProducts(data.products))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => products.filter((product) => {
    const matchesCategory = category === "All" || product.category.toLowerCase() === category.toLowerCase();
    const matchesSearch = `${product.name} ${product.description ?? ""}`.toLowerCase().includes(search.toLowerCase());
    return matchesCategory && matchesSearch;
  }), [products, category, search]);

  const cartCount = Object.values(cart).reduce((total, quantity) => total + quantity, 0);
  const cartLines = products.filter(product => (cart[product.id] ?? 0) > 0);
  const cartSubtotal = cartLines.reduce((sum, product) => sum + Math.round(Number(product.price) * 100) * cart[product.id], 0);

  function addToCart(product: Product) {
    setCart((current) => ({ ...current, [product.id]: Math.min((current[product.id] ?? 0) + 1, product.stock_quantity) }));
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCheckoutBusy(true); setCheckoutMessage("");
    try {
      const response = await fetch(authMode === "login" ? "/api/auth/login" : "/api/auth/register", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(authMode === "login"
          ? { email: authEmail, password: authPassword }
          : { fullName: authName, email: authEmail, password: authPassword, phone: authPhone })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Account request failed.");
      setUser(data.user);
      setShipping(current => ({ ...current, recipientName: current.recipientName || data.user.fullName, phone: current.phone || authPhone }));
      setAuthPassword("");
      setCheckoutMessage("You are signed in.");
    } catch (error) {
      setCheckoutMessage(error instanceof Error ? error.message : "Account request failed.");
    } finally { setCheckoutBusy(false); }
  }

  async function placeOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCheckoutBusy(true); setCheckoutMessage("");
    try {
      const response = await fetch("/api/orders", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cartLines.map(product => ({ productId: product.id, quantity: cart[product.id] })),
          shippingAddress: shipping, paymentMethod: "cod"
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to place order.");
      setOrderPlaced(String(data.order.order_number));
      setCart({});
      setCheckoutMessage(data.order.message || "Order received.");
      const refreshed = await fetch("/api/products").then(response => response.json());
      setProducts(refreshed.products || []);
    } catch (error) {
      setCheckoutMessage(error instanceof Error ? error.message : "Unable to place order.");
    } finally { setCheckoutBusy(false); }
  }

  return (
    <main>
      <header className="site-header">
        <Link className="brand" href="/" aria-label="Paws and Feasts home"><span className="brand-mark">P&F</span><span>Paws <b>&</b> Feasts</span></Link>
        <nav aria-label="Main navigation">
          <a className="nav-link active" href="#shop">Shop</a>
          <a className="nav-link" href="#about">About</a>
          <a className="cart-link" href="#cart">Cart <span>{cartCount}</span></a>
        </nav>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">GOOD FOOD. HAPPY PAWS.</p>
          <h1>Healthy meals for<br /><em>happy companions.</em></h1>
          <p className="hero-description">Thoughtfully selected food and everyday essentials for the pets who make your house a home.</p>
          <a className="primary-button" href="#shop">Explore the shop <span aria-hidden="true">→</span></a>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="sun-disc" />
          <div className="pet-emoji">🐶</div>
          <div className="floating-note">Made for<br />their best days</div>
        </div>
      </section>

      <section className="shop-section" id="shop">
        <div className="section-heading">
          <div><p className="eyebrow">THE STORE</p><h2>Find their favourites</h2></div>
          <p>Good nutrition starts with the right choice.</p>
        </div>
        <label className="search-box"><span aria-hidden="true">⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search pet food and treats..." /></label>
        <div className="filters" role="group" aria-label="Filter products">
          {categories.map((item) => <button key={item} className={category === item ? "filter active" : "filter"} onClick={() => setCategory(item)}>{item}</button>)}
        </div>

        {loading && <p className="notice">Loading the product catalogue…</p>}
        {!loading && error && <div className="notice warning">{error} Configure DATABASE_URL and run the database migration to connect the store.</div>}
        {!loading && !error && filtered.length === 0 && <div className="empty-state"><span>🐾</span><h3>Your next favourite is coming soon.</h3><p>There are no products in this category yet.</p></div>}
        <div className="product-grid">
          {filtered.map((product) => (
            <article className="product-card" key={product.id}>
              <div className="product-image">{product.image_url ? <img src={product.image_url} alt={product.name} /> : <span aria-hidden="true">🐾</span>}</div>
              <div className="product-details">
                <p className="product-category">{product.category}</p>
                <h3>{product.name}</h3>
                <p className="product-description">{product.description}</p>
                <div className="product-footer"><strong>{peso(product.price)}</strong><button onClick={() => addToCart(product)} disabled={product.stock_quantity < 1}>{product.stock_quantity > 0 ? "Add to cart +" : "Sold out"}</button></div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="shop-section" id="cart">
        <div className="section-heading"><div><p className="eyebrow">YOUR BASKET</p><h2>{cartCount} {cartCount === 1 ? "item" : "items"} selected</h2></div><strong>{peso(cartSubtotal / 100)}</strong></div>
        {orderPlaced && <div className="notice">Order #{orderPlaced} has been submitted. We will contact you to confirm delivery.</div>}
        {cartLines.length === 0 ? <div className="empty-state"><span>🛒</span><h3>Your basket is empty.</h3><p>Add products from the shop to begin checkout.</p></div> : <>
          <div className="product-grid">
            {cartLines.map(product => <article className="product-card" key={product.id}>
              <div className="product-image">{product.image_url ? <img src={product.image_url} alt={product.name} /> : <span>🐾</span>}</div>
              <div className="product-details"><p className="product-category">{product.category}</p><h3>{product.name}</h3>
                <div className="product-footer"><strong>{peso(Number(product.price) * cart[product.id])}</strong>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <button type="button" aria-label={"Remove one " + product.name} onClick={() => setCart(current => ({ ...current, [product.id]: Math.max(0, (current[product.id] ?? 0) - 1) }))}>−</button>
                    <span>{cart[product.id]}</span>
                    <button type="button" aria-label={"Add one " + product.name} onClick={() => addToCart(product)} disabled={cart[product.id] >= product.stock_quantity}>+</button>
                  </div>
                </div>
              </div>
            </article>)}
          </div>
          {!user ? <div style={{ maxWidth: 520, marginTop: 28, padding: 24, background: "#fff", borderRadius: 14 }}>
            <h3>{authMode === "login" ? "Sign in to continue" : "Create your customer account"}</h3>
            <div className="filters">
              <button type="button" className={authMode === "login" ? "filter active" : "filter"} onClick={() => setAuthMode("login")}>Sign in</button>
              <button type="button" className={authMode === "register" ? "filter active" : "filter"} onClick={() => setAuthMode("register")}>Register</button>
            </div>
            <form onSubmit={submitAuth} style={{ display: "grid", gap: 12 }}>
              {authMode === "register" && <><input required minLength={2} maxLength={160} placeholder="Full name" value={authName} onChange={e => setAuthName(e.target.value)} /><input required placeholder="Mobile number" value={authPhone} onChange={e => setAuthPhone(e.target.value)} /></>}
              <input required type="email" placeholder="Email address" value={authEmail} onChange={e => setAuthEmail(e.target.value)} />
              <input required type="password" minLength={authMode === "register" ? 12 : 1} placeholder={authMode === "register" ? "Password (minimum 12 characters)" : "Password"} value={authPassword} onChange={e => setAuthPassword(e.target.value)} />
              <button className="primary-button" disabled={checkoutBusy}>{checkoutBusy ? "Please wait…" : authMode === "login" ? "Sign in" : "Create account"}</button>
            </form>
          </div> : <form onSubmit={placeOrder} style={{ maxWidth: 720, marginTop: 28, padding: 24, background: "#fff", borderRadius: 14, display: "grid", gap: 12 }}>
            <h3>Delivery details</h3><p>Signed in as {user.email}</p>
            <div className="checkout-grid">
              <input required placeholder="Recipient name" value={shipping.recipientName} onChange={e => setShipping(v => ({ ...v, recipientName: e.target.value }))} />
              <input required placeholder="Mobile number" value={shipping.phone} onChange={e => setShipping(v => ({ ...v, phone: e.target.value }))} />
              <input required placeholder="Region" value={shipping.region} onChange={e => setShipping(v => ({ ...v, region: e.target.value }))} />
              <input required placeholder="Province" value={shipping.province} onChange={e => setShipping(v => ({ ...v, province: e.target.value }))} />
              <input required placeholder="City / Municipality" value={shipping.cityMunicipality} onChange={e => setShipping(v => ({ ...v, cityMunicipality: e.target.value }))} />
              <input required placeholder="Barangay" value={shipping.barangay} onChange={e => setShipping(v => ({ ...v, barangay: e.target.value }))} />
              <input required placeholder="House number, street, subdivision" value={shipping.streetAddress} onChange={e => setShipping(v => ({ ...v, streetAddress: e.target.value }))} />
              <input placeholder="Postal code" value={shipping.postalCode} onChange={e => setShipping(v => ({ ...v, postalCode: e.target.value }))} />
            </div>
            <h3>Payment method</h3><p>Cash on Delivery (COD). Online payments are not enabled yet.</p>
            <p><strong>Merchandise subtotal: {peso(cartSubtotal / 100)}</strong></p>
            <button className="primary-button" disabled={checkoutBusy}>{checkoutBusy ? "Submitting…" : "Place COD order"}</button>
          </form>}
          {checkoutMessage && <p className="notice" role="status">{checkoutMessage}</p>}
        </>}
      </section>
      <footer id="about"><Link className="brand footer-brand" href="/">Paws <b>&</b> Feasts</Link><p>Good food for the pets we love.</p><small>© {new Date().getFullYear()} Paws & Feasts. All rights reserved.</small></footer>
    </main>
  );
}

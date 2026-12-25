"use client";

import { useEffect, useMemo, useState } from "react";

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

  useEffect(() => {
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

  function addToCart(product: Product) {
    setCart((current) => ({ ...current, [product.id]: Math.min((current[product.id] ?? 0) + 1, product.stock_quantity) }));
  }

  return (
    <main>
      <header className="site-header">
        <a className="brand" href="/" aria-label="Paws and Feasts home"><span className="brand-mark">P&F</span><span>Paws <b>&</b> Feasts</span></a>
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

      <section className="cart-strip" id="cart"><div><p className="eyebrow">YOUR BASKET</p><h2>{cartCount} {cartCount === 1 ? "item" : "items"} selected</h2></div><p>Checkout and payment will be enabled after the secure order workflow is connected.</p></section>
      <footer id="about"><a className="brand footer-brand" href="/">Paws <b>&</b> Feasts</a><p>Good food for the pets we love.</p><small>© {new Date().getFullYear()} Paws & Feasts. All rights reserved.</small></footer>
    </main>
  );
}

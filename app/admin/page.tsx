"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";

type Product = {
  id: string; name: string; sku: string | null; category: string;
  price: string; stock_quantity: number; is_active: boolean;
};
type AdminOrder = {
  id: string; order_number: number; customer_name: string; customer_email: string;
  customer_phone: string;
  shipping_address: {
    recipientName: string; phone: string; region: string; province: string;
    cityMunicipality: string; barangay: string; streetAddress: string; postalCode?: string;
  };
  total: string; payment_method: string;
  payment_status: string; order_status: string; created_at: string;
  items: { productName: string; quantity: number; lineTotal: string }[];
};

const inputStyle = {
  width: "100%", padding: "12px 13px", border: "1px solid #d9e2dc",
  borderRadius: 8, background: "#fff", color: "#17231e", font: "inherit"
} as const;

export default function AdminPage() {
  const [user, setUser] = useState<{ fullName: string; email: string; role: string } | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadProducts() {
    const response = await fetch("/api/admin/products", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Unable to load products.");
    setProducts(data.products);
  }

  async function loadOrders() {
    const response = await fetch("/api/admin/orders", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Unable to load orders.");
    setOrders(data.orders);
  }

  async function updateOrder(orderId: string, update: { orderStatus?: string; paymentStatus?: string }) {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/orders", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, ...update })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update order.");
      setMessage("Order updated.");
      await loadOrders();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update order.");
      await loadOrders();
    } finally { setBusy(false); }
  }

  useEffect(() => {
    let cancelled = false;

    async function initializeDashboard() {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to verify administrator session.");

        if (data.user?.role !== "admin") {
          if (!cancelled) setUser(null);
          return;
        }

        const [productResponse, orderResponse] = await Promise.all([
          fetch("/api/admin/products", { cache: "no-store" }),
          fetch("/api/admin/orders", { cache: "no-store" })
        ]);
        const [productData, orderData] = await Promise.all([
          productResponse.json(),
          orderResponse.json()
        ]);
        if (!productResponse.ok) throw new Error(productData.error || "Unable to load products.");
        if (!orderResponse.ok) throw new Error(orderData.error || "Unable to load orders.");

        if (!cancelled) {
          setUser(data.user);
          setProducts(productData.products);
          setOrders(orderData.orders);
        }
      } catch (error) {
        if (!cancelled) setMessage(error instanceof Error ? error.message : "Unable to load the dashboard.");
      }
    }

    void initializeDashboard();
    return () => { cancelled = true; };
  }, []);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Sign-in failed.");
      if (data.user.role !== "admin") {
        await fetch("/api/auth/logout", { method: "POST" });
        throw new Error("This account does not have administrator access.");
      }
      setUser(data.user);
      setPassword("");
      await Promise.all([loadProducts(), loadOrders()]);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Sign-in failed.");
    } finally { setBusy(false); }
  }

  async function addProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/products", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"), sku: form.get("sku") || null,
          category: form.get("category"), price: form.get("price"),
          costPrice: form.get("costPrice") || 0,
          stockQuantity: form.get("stockQuantity") || 0,
          lowStockThreshold: form.get("lowStockThreshold") || 5,
          description: form.get("description") || null
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not add product.");
      formElement.reset();
      setMessage("Product added.");
      await loadProducts();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not add product.");
    } finally { setBusy(false); }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null); setProducts([]); setOrders([]); setMessage("Signed out.");
  }

  return (
    <main style={{ minHeight: "100vh", background: "#f7f5ef", color: "#17231e", padding: "36px 20px", fontFamily: "Arial, sans-serif" }}>
      <div style={{ maxWidth: 1040, margin: "0 auto" }}>
        <Link href="/" style={{ color: "#087b58", textDecoration: "none", fontWeight: 700 }}>← Paws & Feasts Store</Link>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, margin: "24px 0" }}>
          <div><p style={{ color: "#087b58", fontSize: 11, letterSpacing: 2, fontWeight: 700 }}>STORE OPERATIONS</p><h1 style={{ fontSize: 32, margin: "6px 0" }}>Admin dashboard</h1></div>
          {user && <button onClick={logout} style={{ border: "1px solid #d9e2dc", borderRadius: 8, padding: "10px 16px", background: "#fff", cursor: "pointer" }}>Sign out</button>}
        </header>

        {message && <p role="status" style={{ background: "#fff", border: "1px solid #d9e2dc", padding: 13, borderRadius: 8 }}>{message}</p>}

        {!user ? (
          <form onSubmit={login} style={{ maxWidth: 420, background: "#fff", padding: 26, borderRadius: 14, border: "1px solid #e8e7df", display: "grid", gap: 14 }}>
            <h2 style={{ margin: 0 }}>Administrator sign in</h2>
            <label>Email<input required type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} style={{ ...inputStyle, display: "block", marginTop: 6 }} /></label>
            <label>Password<input required type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} style={{ ...inputStyle, display: "block", marginTop: 6 }} /></label>
            <button disabled={busy} style={{ background: "#087b58", color: "#fff", border: 0, borderRadius: 8, padding: 13, fontWeight: 700, cursor: "pointer" }}>{busy ? "Please wait…" : "Sign in"}</button>
            <p style={{ color: "#78827c", fontSize: 12, lineHeight: 1.6, margin: 0 }}>Only accounts assigned the admin role in PostgreSQL can access this dashboard.</p>
          </form>
        ) : (
          <>
            <p style={{ color: "#647168" }}>Signed in as {user.fullName} · {user.email}</p>
            <section style={{ background: "#fff", border: "1px solid #e8e7df", borderRadius: 14, padding: 24, margin: "22px 0" }}>
              <h2 style={{ marginTop: 0 }}>Add a product</h2>
              <form onSubmit={addProduct} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 14 }}>
                <label>Product name<input name="name" required minLength={2} maxLength={180} style={{ ...inputStyle, display: "block", marginTop: 6 }} /></label>
                <label>SKU<input name="sku" maxLength={64} style={{ ...inputStyle, display: "block", marginTop: 6 }} /></label>
                <label>Category<select name="category" style={{ ...inputStyle, display: "block", marginTop: 6 }}><option>Dogs</option><option>Cats</option><option>Birds</option><option>Other</option></select></label>
                <label>Selling price (PHP)<input name="price" type="number" min="0" step="0.01" required style={{ ...inputStyle, display: "block", marginTop: 6 }} /></label>
                <label>Cost price (PHP)<input name="costPrice" type="number" min="0" step="0.01" defaultValue="0" style={{ ...inputStyle, display: "block", marginTop: 6 }} /></label>
                <label>Opening stock<input name="stockQuantity" type="number" min="0" step="1" defaultValue="0" style={{ ...inputStyle, display: "block", marginTop: 6 }} /></label>
                <label>Low-stock alert level<input name="lowStockThreshold" type="number" min="0" step="1" defaultValue="5" style={{ ...inputStyle, display: "block", marginTop: 6 }} /></label>
                <label style={{ gridColumn: "1 / -1" }}>Description<textarea name="description" rows={3} maxLength={5000} style={{ ...inputStyle, display: "block", marginTop: 6 }} /></label>
                <button disabled={busy} style={{ background: "#087b58", color: "#fff", border: 0, borderRadius: 8, padding: 13, fontWeight: 700, cursor: "pointer", gridColumn: "1 / -1" }}>{busy ? "Saving…" : "Save product"}</button>
              </form>
            </section>
            <section style={{ background: "#fff", border: "1px solid #e8e7df", borderRadius: 14, padding: 24, marginBottom: 22 }}>
              <h2 style={{ marginTop: 0 }}>Customer orders ({orders.length})</h2>
              {orders.length === 0 ? <p style={{ color: "#78827c" }}>No orders have been placed.</p> : <div style={{ display: "grid", gap: 14 }}>
                {orders.map(order => <article key={order.id} style={{ border: "1px solid #e8e7df", borderRadius: 10, padding: 16 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12 }}>
                    <div><strong>Order #{order.order_number}</strong><p style={{ margin: "5px 0", color: "#647168" }}>{order.customer_name} · {order.customer_email} · {order.customer_phone}</p><p style={{ margin: "5px 0", fontSize: 13, lineHeight: 1.5, color: "#647168" }}><strong>Deliver to:</strong> {order.shipping_address.recipientName} · {order.shipping_address.phone}<br />{order.shipping_address.streetAddress}, {order.shipping_address.barangay}, {order.shipping_address.cityMunicipality}, {order.shipping_address.province}, {order.shipping_address.region} {order.shipping_address.postalCode || ""}</p></div>
                    <strong>₱{Number(order.total).toFixed(2)}</strong>
                  </div>
                  <p style={{ fontSize: 13, color: "#647168" }}>{order.items.map(item => item.productName + " × " + item.quantity).join(" · ")}</p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
                    <label style={{ fontSize: 13 }}>Order status
                      <select disabled={busy || order.order_status === "cancelled"} value={order.order_status} onChange={e => updateOrder(order.id, { orderStatus: e.target.value })} style={{ ...inputStyle, display: "block", marginTop: 5 }}>
                        {["pending","confirmed","preparing","ready_to_ship","shipped","delivered","cancelled"].map(status => <option key={status} value={status}>{status.replace(/_/g, " ")}</option>)}
                      </select>
                    </label>
                    <label style={{ fontSize: 13 }}>Payment
                      <select disabled={busy || order.payment_status === "refunded" || order.payment_method !== "cod"} value={order.payment_status} onChange={e => updateOrder(order.id, { paymentStatus: e.target.value })} style={{ ...inputStyle, display: "block", marginTop: 5 }}>
                        {["pending","paid","failed"].map(status => <option key={status} value={status}>{status}</option>)}
                      </select>
                    </label>
                    <span style={{ fontSize: 12, color: "#647168" }}>Method: {order.payment_method.toUpperCase()} · {new Date(order.created_at).toLocaleString()}</span>
                  </div>
                </article>)}
              </div>}
            </section>
            <section style={{ background: "#fff", border: "1px solid #e8e7df", borderRadius: 14, padding: 24 }}>
              <h2 style={{ marginTop: 0 }}>Product inventory ({products.length})</h2>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 14 }}>
                  <thead><tr>{["Product", "SKU", "Category", "Price", "Stock", "Status"].map(label => <th key={label} style={{ padding: 10, borderBottom: "1px solid #e8e7df" }}>{label}</th>)}</tr></thead>
                  <tbody>{products.map(product => <tr key={product.id}>{[product.name, product.sku || "—", product.category, `₱${Number(product.price).toFixed(2)}`, product.stock_quantity, product.is_active ? "Active" : "Hidden"].map((value, index) => <td key={index} style={{ padding: 10, borderBottom: "1px solid #f0efe9" }}>{value}</td>)}</tr>)}</tbody>
                </table>
              </div>
              {products.length === 0 && <p style={{ color: "#78827c" }}>No products have been added yet.</p>}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

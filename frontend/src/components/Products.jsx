import { useCallback, useEffect, useState } from 'react';

function formatPrice(value) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 2 }).format(Number(value));
}

function formatDate(value) {
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(new Date(value));
}

export default function Products({ apiUrl, token, user, onChat, onLogout }) {
  const [products, setProducts] = useState([]);
  const [stats, setStats] = useState(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const headers = { authorization: `Bearer ${token}` };

  const loadProducts = useCallback(async () => {
    const response = await fetch(`${apiUrl}/api/products`, { headers });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'No se pudieron cargar los productos');
    setProducts(body.products || []);
  }, [apiUrl, token]);

  const loadStats = useCallback(async () => {
    const response = await fetch(`${apiUrl}/api/users/me/stats`, { headers });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'No se pudo cargar el contador');
    setStats(body);
  }, [apiUrl, token]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadProducts(), loadStats()]);
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [loadProducts, loadStats]);

  useEffect(() => { refresh(); }, [refresh]);

  async function createProduct(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const response = await fetch(`${apiUrl}/api/products`, {
        method: 'POST',
        headers: { ...headers, 'content-type': 'application/json' },
        body: JSON.stringify({ name, price }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'No se pudo crear el producto');
      setName('');
      setPrice('');
      // La lista y el contador vuelven a consultarse desde PostgreSQL después del POST.
      await Promise.all([loadProducts(), loadStats()]);
    } catch (createError) {
      setError(createError.message);
    } finally {
      setSaving(false);
    }
  }

  const count = stats?.product_count ?? 0;
  const displayUser = stats?.user?.username || user.username;

  return (
    <main className="products-shell">
      <header className="topbar">
        <div className="topbar-brand"><span className="mini-mark">EH</span><span>EcoHome <em>workspace</em></span></div>
        <div className="topbar-context"><span className="live-dot" /> Catálogo trazable</div>
        <div className="topbar-actions">
          <button className="nav-button active" onClick={() => {}}>Productos</button>
          <button className="nav-button" onClick={onChat}>Chat</button>
          <button className="logout-button" onClick={onLogout}>Cerrar sesión</button>
        </div>
      </header>
      <section className="products-layout">
        <div className="products-heading">
          <div>
            <p className="eyebrow">Actividad 3 · trazabilidad</p>
            <h1>Catálogo de productos</h1>
            <p>Consulta el origen de cada producto y mantén actualizado tu aporte.</p>
          </div>
          <div className="creator-count" data-testid="product-count"><strong>{displayUser} ({count})</strong><span>productos creados por ti</span></div>
        </div>
        <div className="products-grid">
          <section className="product-form-card">
            <p className="eyebrow">Nuevo registro</p>
            <h2>Crear producto</h2>
            <form onSubmit={createProduct} className="product-form">
              <label>Nombre<input data-testid="product-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required /></label>
              <label>Precio<input data-testid="product-price" value={price} onChange={(event) => setPrice(event.target.value)} type="number" min="0" step="0.01" required /></label>
              <button className="primary-button" type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar producto'}<span aria-hidden="true">→</span></button>
            </form>
            <p className="form-hint">El creador se obtiene del JWT autenticado; no se acepta desde el formulario.</p>
          </section>
          <section className="product-list-card">
            <div className="product-list-heading"><div><p className="eyebrow">Inventario compartido</p><h2>Productos</h2></div><button className="refresh-button" onClick={refresh} disabled={loading}>↻ Actualizar</button></div>
            {loading && <p className="product-empty">Cargando catálogo…</p>}
            {!loading && products.length === 0 && <p className="product-empty">Aún no hay productos registrados.</p>}
            {!loading && products.length > 0 && <div className="product-list">{products.map((product) => <article className="product-row" key={product.id} data-testid="product-row"><div className="product-icon">◇</div><div className="product-info"><strong>{product.name}</strong><span>{formatDate(product.created_at)}</span></div><div className="product-meta"><strong>{formatPrice(product.price)}</strong><span>Creado por <b>{product.creator_username}</b></span></div></article>)}</div>}
          </section>
        </div>
      </section>
      <footer className="user-strip"><span className="avatar avatar-own">{displayUser.slice(0, 2).toUpperCase()}</span><span>Sesión iniciada como <strong>{displayUser}</strong> · {user.role}</span></footer>
      {error && <button className="toast-error" onClick={() => setError('')} role="alert">{error} <span>×</span></button>}
    </main>
  );
}

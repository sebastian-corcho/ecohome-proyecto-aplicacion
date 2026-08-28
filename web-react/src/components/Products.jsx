import { useCallback, useEffect, useState } from 'react';

function formatPrice(value) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 2 }).format(Number(value));
}

function formatDate(value) {
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(new Date(value));
}

async function readResponse(response) {
  const text = await response.text();
  if (!text) return {};
  try { return JSON.parse(text); } catch { return {}; }
}

export default function Products({ apiUrl, token, user, onChat, onLogout, onUnauthorized }) {
  const [products, setProducts] = useState([]);
  const [stats, setStats] = useState(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const headers = { authorization: `Bearer ${token}` };

  const loadProducts = useCallback(async () => {
    const response = await fetch(`${apiUrl}/api/products`, { headers });
    const body = await readResponse(response);
    if (response.status === 401) onUnauthorized();
    if (!response.ok) throw new Error(body.error || 'No se pudieron cargar los productos');
    setProducts(body.products || []);
  }, [apiUrl, token, onUnauthorized]);

  const loadStats = useCallback(async () => {
    const response = await fetch(`${apiUrl}/api/users/me/stats`, { headers });
    const body = await readResponse(response);
    if (response.status === 401) onUnauthorized();
    if (!response.ok) throw new Error(body.error || 'No se pudo cargar el contador');
    setStats(body);
  }, [apiUrl, token, onUnauthorized]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setSuccess('');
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

  async function saveProduct(event) {
    event.preventDefault();
    const cleanName = name.trim();
    const numericPrice = Number(price);
    if (!cleanName || cleanName.length > 120 || !Number.isFinite(numericPrice) || numericPrice < 0) {
      setError('Indica un nombre válido y un precio mayor o igual a cero.');
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const isEditing = Boolean(editingProduct);
      const response = await fetch(`${apiUrl}/api/products${isEditing ? `/${editingProduct.id}` : ''}`, {
        method: isEditing ? 'PUT' : 'POST',
        headers: { ...headers, 'content-type': 'application/json' },
        body: JSON.stringify({ name, price }),
      });
      const body = await readResponse(response);
      if (response.status === 401) { onUnauthorized(); return; }
      if (!response.ok) throw new Error(body.error || 'No se pudo guardar el producto');
      setName('');
      setPrice('');
      setEditingProduct(null);
      await Promise.all([loadProducts(), loadStats()]);
      setSuccess(isEditing ? 'Producto actualizado correctamente.' : 'Producto creado correctamente.');
    } catch (createError) {
      setError(createError.message);
    } finally {
      setSaving(false);
    }
  }

  function editProduct(product) {
    setEditingProduct(product);
    setName(product.name);
    setPrice(String(product.price));
    setError('');
    setSuccess('');
  }

  function cancelEdit() {
    setEditingProduct(null);
    setName('');
    setPrice('');
  }

  async function removeProduct(product) {
    if (!window.confirm(`¿Eliminar “${product.name}”? Esta acción no se puede deshacer.`)) return;
    setDeletingId(product.id);
    setError('');
    setSuccess('');
    try {
      const response = await fetch(`${apiUrl}/api/products/${product.id}`, { method: 'DELETE', headers });
      const body = await readResponse(response);
      if (response.status === 401) { onUnauthorized(); return; }
      if (!response.ok) throw new Error(body.error || 'No se pudo eliminar el producto');
      if (editingProduct?.id === product.id) cancelEdit();
      await Promise.all([loadProducts(), loadStats()]);
      setSuccess('Producto eliminado correctamente.');
    } catch (removeError) {
      setError(removeError.message);
    } finally {
      setDeletingId(null);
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
          <button className="nav-button active" type="button" aria-current="page">Productos</button>
          <button className="nav-button" type="button" onClick={onChat}>Chat</button>
          <button className="logout-button" type="button" onClick={onLogout}>Cerrar sesión</button>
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
            <h2>{editingProduct ? 'Editar producto' : 'Crear producto'}</h2>
            <form onSubmit={saveProduct} className="product-form">
              <label>Nombre<input data-testid="product-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required /></label>
              <label>Precio<input data-testid="product-price" value={price} onChange={(event) => setPrice(event.target.value)} type="number" min="0" step="0.01" required /></label>
              <button className="primary-button" type="submit" disabled={saving}>{saving ? 'Guardando…' : editingProduct ? 'Actualizar producto' : 'Guardar producto'}<span aria-hidden="true">→</span></button>
              {editingProduct && <button className="secondary-button" type="button" onClick={cancelEdit} disabled={saving}>Cancelar edición</button>}
            </form>
            <p className="form-hint">El creador se obtiene del JWT autenticado; no se acepta desde el formulario.</p>
          </section>
          <section className="product-list-card">
            <div className="product-list-heading"><div><p className="eyebrow">Inventario compartido</p><h2>Productos</h2></div><button className="refresh-button" type="button" onClick={refresh} disabled={loading}>↻ Actualizar</button></div>
            {loading && <p className="product-empty">Cargando catálogo…</p>}
            {!loading && products.length === 0 && <p className="product-empty">Aún no hay productos registrados.</p>}
            {!loading && products.length > 0 && <div className="product-list">{products.map((product) => {
              const manageable = user.role === 'admin' || String(product.created_by) === String(user.id);
              return <article className="product-row" key={product.id} data-testid="product-row" data-product-id={product.id}>
                <div className="product-icon" aria-hidden="true">◇</div>
                <div className="product-info"><strong>{product.name}</strong><span>{formatDate(product.created_at)}</span></div>
                <div className="product-meta"><strong>{formatPrice(product.price)}</strong><span>Creado por <b>{product.creator_username}</b></span></div>
                <div className="product-actions">
                  {manageable ? <><button className="row-action" type="button" data-testid={`edit-product-${product.id}`} onClick={() => editProduct(product)}>Editar</button><button className="row-action danger" type="button" data-testid={`delete-product-${product.id}`} onClick={() => removeProduct(product)} disabled={deletingId === product.id}>{deletingId === product.id ? 'Eliminando…' : 'Eliminar'}</button></> : <span className="readonly-label">Solo lectura</span>}
                </div>
              </article>;
            })}</div>}
          </section>
        </div>
      </section>
      <footer className="user-strip"><span className="avatar avatar-own">{displayUser.slice(0, 2).toUpperCase()}</span><span>Sesión iniciada como <strong>{displayUser}</strong> · {user.role}</span></footer>
      {success && <div className="toast-success" role="status">{success}</div>}
      {error && <button className="toast-error" type="button" onClick={() => setError('')} role="alert">{error} <span>×</span></button>}
    </main>
  );
}

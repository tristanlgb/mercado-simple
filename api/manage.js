// server/manage.ts
import { createHmac, timingSafeEqual } from "node:crypto";

// shared/images.ts
var IMAGE_LIMITS = { product: 80 * 1024, hero: 140 * 1024, logo: 55 * 1024 };
var MAX_PUBLISH_BYTES = 39e5;
var IMAGE_RE = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
function parseImage(value, kind) {
  if (typeof value !== "string" || value.length > Math.ceil(IMAGE_LIMITS[kind] / 3) * 4 + 40) return null;
  const m = IMAGE_RE.exec(value);
  if (!m || m[2].length % 4 !== 0) return null;
  const padding = m[2].endsWith("==") ? 2 : m[2].endsWith("=") ? 1 : 0;
  const size = m[2].length / 4 * 3 - padding;
  if (size < 12 || size > IMAGE_LIMITS[kind]) return null;
  try {
    const head = atob(m[2].slice(0, 24));
    const bytes = Array.from(head, (c) => c.charCodeAt(0));
    const valid = m[1] === "png" ? bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10" : m[1] === "jpeg" ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 : head.slice(0, 4) === "RIFF" && head.slice(8, 12) === "WEBP";
    if (!valid) return null;
  } catch {
    return null;
  }
  return { mime: "image/" + m[1], ext: m[1] === "jpeg" ? "jpg" : m[1], data: m[2], size };
}
function validImage(value, kind) {
  if (value === "") return true;
  if (typeof value !== "string") return false;
  if (parseImage(value, kind)) return true;
  try {
    return value.length < 1800 && /^https:\/\//i.test(value) && new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}
function displayImage(value) {
  if (typeof value !== "string") return "";
  if (/^\/assets\/(?:logo|cover|product-[1-9][0-9]*)\.(?:jpg|png|webp)$/.test(value)) return value;
  return validImage(value, "hero") ? value : "";
}
function imagePayloadSize(value) {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

// shared/store.ts
function str(v, max, required = true) {
  return typeof v === "string" && v.length <= max && (!required || !!v.trim());
}
function validateStore(value) {
  const s = value;
  if (!s || typeof s !== "object") return ["Datos inv\xE1lidos."];
  const errors = [];
  if (!str(s.title, 65)) errors.push("Ingres\xE1 un nombre de tienda (hasta 65 caracteres).");
  if (typeof s.slug !== "string" || !/^[a-z0-9][a-z0-9-]{1,53}[a-z0-9]$/.test(s.slug) || s.slug.includes("--")) errors.push("La URL debe tener entre 3 y 55 caracteres, letras min\xFAsculas, n\xFAmeros y guiones simples.");
  if (!str(s.tagline, 100)) errors.push("Ingres\xE1 el t\xEDtulo principal.");
  if (!str(s.description, 500)) errors.push("Ingres\xE1 una descripci\xF3n de la tienda.");
  if (!str(s.about, 1e3, false)) errors.push("La informaci\xF3n adicional debe tener hasta 1000 caracteres.");
  if (typeof s.phone !== "string" || !/^\+?[0-9\s()-]{8,24}$/.test(s.phone) || s.phone.replace(/\D/g, "").length < 8 || s.phone.replace(/\D/g, "").length > 15) errors.push("Ingres\xE1 un n\xFAmero de WhatsApp v\xE1lido, con c\xF3digo de pa\xEDs.");
  if (!str(s.address, 200)) errors.push("Ingres\xE1 una direcci\xF3n o zona de entrega.");
  if (!str(s.email, 150, false) || s.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email)) errors.push("El correo electr\xF3nico no es v\xE1lido.");
  if (!["ARS", "USD", "EUR"].includes(s.currency)) errors.push("Moneda inv\xE1lida.");
  if (typeof s.color !== "string" || !/^#[0-9a-f]{6}$/i.test(s.color)) errors.push("Color inv\xE1lido.");
  if (!validImage(s.heroImage, "hero")) errors.push("La imagen de portada no tiene un formato o tama\xF1o v\xE1lido.");
  if (!validImage(s.logo ?? "", "logo")) errors.push("El logo no tiene un formato o tama\xF1o v\xE1lido.");
  if (!Array.isArray(s.products) || s.products.length < 1 || s.products.length > 30) errors.push("Agreg\xE1 entre 1 y 30 productos.");
  else {
    const ids = /* @__PURE__ */ new Set();
    s.products.forEach((p, i) => {
      if (!p || typeof p !== "object" || !str(p.id, 80) || ids.has(p.id) || !str(p.name, 100) || !str(p.description, 400) || !str(p.category, 50) || !Number.isFinite(p.price) || p.price < 0 || p.price > 1e9 || !Number.isInteger(p.stock) || p.stock < 0 || p.stock > 1e5 || !validImage(p.image, "product")) errors.push("Revis\xE1 el nombre, categor\xEDa, descripci\xF3n, precio, stock e imagen del producto " + (i + 1) + ".");
      if (p?.id) ids.add(p.id);
    });
  }
  if (imagePayloadSize({ action: "publish", store: s }) > MAX_PUBLISH_BYTES) errors.push("Las im\xE1genes superan el tama\xF1o total permitido. Reduc\xED o reemplaz\xE1 algunas fotos.");
  return errors;
}
var img = (id) => "https://images.unsplash.com/" + id + "?auto=format&fit=crop&w=1150&q=85";
var demoStore = { title: "Forma & Casa", slug: "forma-y-casa", tagline: "Peque\xF1os detalles. Grandes espacios.", description: "Objetos cotidianos para transformar tu casa en un lugar que se sienta tuyo. Eleg\xED tus favoritos y consultanos por WhatsApp.", about: "Una selecci\xF3n de objetos de dise\xF1o y materiales nobles para disfrutar cada d\xEDa.", phone: "", address: "Buenos Aires, Argentina", email: "", currency: "ARS", color: "#37634d", heroImage: img("photo-1600210492486-724fe5c67fb0"), products: [
  { id: "1", name: "Jarr\xF3n Nube", description: "Cer\xE1mica org\xE1nica de acabado mate.", category: "Decoraci\xF3n", price: 18500, stock: 8, image: img("photo-1578500494198-246f612d3b3d") },
  { id: "2", name: "L\xE1mpara Alba", description: "Luz c\xE1lida para tus rincones favoritos.", category: "Iluminaci\xF3n", price: 42500, stock: 5, image: img("photo-1507473885765-e6ed057f782c") },
  { id: "3", name: "Silla Oliva", description: "Dise\xF1o natural, c\xF3modo y atemporal.", category: "Muebles", price: 89e3, stock: 3, image: img("photo-1503602642458-232111445657") },
  { id: "4", name: "Textil Bruma", description: "Texturas suaves y tonos naturales.", category: "Textiles", price: 24e3, stock: 12, image: img("photo-1600369672770-985fd30004eb") }
] };

// server/community.ts
var COMMUNITY_MARKERS = /* @__PURE__ */ new Set(["public-v2", "community-v3"]);
var validProjectId = (value) => typeof value === "string" && /^prj_[A-Za-z0-9]+$/.test(value);
var validDeploymentId = (value) => typeof value === "string" && /^dpl_[A-Za-z0-9]+$/.test(value);
var validSlug = (value) => typeof value === "string" && /^[a-z0-9][a-z0-9-]{1,53}[a-z0-9]$/.test(value) && !value.includes("--");
var isMarker = (meta) => COMMUNITY_MARKERS.has(meta?.mercadoSimple);
function communityPublication(project, teamId) {
  if (!project || project.accountId !== teamId || !validProjectId(project.id) || !validSlug(project.name)) return null;
  const slug = project.name;
  const latest = Array.isArray(project.latestDeployments) ? project.latestDeployments : [];
  const production = project.targets?.production;
  let snapshot;
  if (production && validDeploymentId(production.id)) {
    const matching = latest.find((d) => d?.id === production.id);
    snapshot = { ...matching, ...production, meta: production.meta?.mercadoSimple ? production.meta : matching?.meta };
  } else {
    snapshot = latest.find((d) => d?.target === "production");
  }
  if (!snapshot || !validDeploymentId(snapshot.id) || !isMarker(snapshot.meta)) return null;
  if (snapshot.meta.mercadoSimple === "community-v3" && snapshot.meta.storeSlug !== slug) return null;
  if (snapshot.projectId && snapshot.projectId !== project.id) return null;
  const created = new Date(snapshot.createdAt ?? project.createdAt);
  if (!Number.isFinite(created.valueOf())) return null;
  const displayTitle = snapshot.meta.storeTitle;
  const title = typeof displayTitle === "string" && displayTitle.trim() && displayTitle.length <= 65 ? displayTitle : slug.split("-").map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(" ");
  const alias = slug + ".vercel.app";
  let state = typeof snapshot.readyState === "string" ? snapshot.readyState : "QUEUED";
  if (state === "READY" && !(Array.isArray(snapshot.alias) && snapshot.alias.includes(alias))) state = "DOMAIN_PENDING";
  return { projectId: project.id, deploymentId: snapshot.id, slug, title, createdAt: created.toISOString(), url: "https://" + alias, state };
}

// server/assets.ts
function prepareStoreAssets(input) {
  const files = [];
  function save(value, name, kind) {
    if (!value) return "";
    const image = parseImage(value, kind);
    if (!image) {
      if (value.startsWith("data:")) throw new Error("Imagen de archivo inv\xE1lida.");
      return value;
    }
    const file = "assets/" + name + "." + image.ext;
    files.push({ file, data: image.data, encoding: "base64" });
    return "/" + file;
  }
  const store = { ...input, logo: save(input.logo, "logo", "logo"), heroImage: save(input.heroImage, "cover", "hero"), products: input.products.map((p, i) => ({ ...p, image: save(p.image, "product-" + (i + 1), "product") })) };
  return { store, files };
}

// shared/render.ts
var e = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var safeImage = (url) => e(displayImage(url));
var money = (n, s) => new Intl.NumberFormat("es-AR", { style: "currency", currency: s.currency, maximumFractionDigits: 2 }).format(n);
var bag = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 7h16l1 14H3L4 7Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/></svg>';
var picture = (url, alt) => url && safeImage(url) ? '<img src="' + safeImage(url) + '" alt="' + e(alt) + `" loading="lazy" onerror="this.hidden=true;this.parentNode.classList.add('no-photo')">` : '<div class="placeholder">Sin imagen</div>';
function renderStore(s, demo = false) {
  const color = /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : "#37634d";
  const config = JSON.stringify({ products: s.products.map((p) => ({ id: p.id, name: p.name, price: p.price, stock: p.stock })), phone: s.phone.replace(/\D/g, ""), currency: s.currency, title: s.title, demo }).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
  const categories = [...new Set(s.products.map((p) => p.category).filter(Boolean))];
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${e(s.title || "Tu tienda")}</title><meta name="description" content="${e(s.description)}"><style>
 :root{--accent:${color};--paper:#fff;--ink:#202923;--muted:#68716a;--line:#e7ebe6}*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--paper);color:var(--ink);font-family:Arial,Helvetica,sans-serif;line-height:1.5}button,input{font:inherit}button,a{cursor:pointer}a{color:inherit;text-decoration:none}button:focus-visible,a:focus-visible,input:focus-visible{outline:3px solid #d7af60;outline-offset:3px}button{border:0;background:none;color:inherit}.container{max-width:1240px;margin:auto;padding:0 50px}.announcement{text-align:center;background:var(--accent);color:white;padding:9px 16px;font-size:12px;letter-spacing:.055em}.nav{display:flex;align-items:center;justify-content:space-between;gap:25px;height:80px}.logo{display:flex;align-items:center;gap:10px;min-width:0;font-family:Georgia,serif;font-size:28px;font-weight:bold;letter-spacing:-1px}.logo span{overflow-wrap:anywhere}.store-logo-img{width:auto;height:auto;max-width:100px;max-height:52px;object-fit:contain;flex-shrink:0}.nav-links{display:flex;gap:32px;font-size:14px;color:var(--muted)}.cart-btn{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600;border:1px solid var(--line);padding:9px 15px;border-radius:100px}.cart-btn svg{flex-shrink:0}.hero{display:grid;grid-template-columns:1fr 1.08fr;min-height:415px;border-radius:5px;overflow:hidden;background:#eef1eb}.hero-copy{padding:55px 45px;align-self:center}.kicker{color:var(--accent);font-size:12px;letter-spacing:.12em;text-transform:uppercase;font-weight:bold}.hero h1{font:normal clamp(36px,4.2vw,64px)/1.05 Georgia,serif;margin:17px 0 20px;letter-spacing:-1.8px}.hero p{max-width:430px;color:#57635a;font-size:16px;margin-bottom:28px}.hero-photo{min-height:340px;background:#dce6db;position:relative}.hero-photo img,.product-photo img{width:100%;height:100%;object-fit:cover;position:absolute;inset:0}.no-photo,.placeholder{display:grid;place-items:center;color:#718074;background:#edf0eb}.placeholder{width:100%;height:100%;min-height:100px}.primary{background:var(--accent);border-radius:5px;color:white;font-weight:600;display:inline-flex;align-items:center;justify-content:center;padding:13px 22px;gap:10px;font-size:14px}.section{padding:52px 0 60px}.section-head{display:flex;justify-content:space-between;align-items:end;gap:20px;margin-bottom:24px}.section-head h2,.about h2{font:normal 34px Georgia,serif;margin:5px 0}.section-head p,.about p{color:var(--muted);margin:5px 0}.search{border:1px solid var(--line);border-radius:5px;padding:11px 13px;width:220px;background:#fff}.categories{display:flex;gap:9px;flex-wrap:wrap;margin-bottom:22px}.tag{font-size:13px;border:1px solid var(--line);border-radius:100px;padding:7px 15px}.tag.active{background:var(--accent);color:white;border-color:var(--accent)}.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:21px}.product{min-width:0}.product-photo{height:216px;background:#eef0eb;position:relative;border-radius:5px;overflow:hidden}.product-photo img{transition:transform .3s}.product:hover img{transform:scale(1.035)}.product h3{margin:10px 0 3px;font-size:16px}.product p{color:var(--muted);font-size:13px;min-height:39px;margin:0 0 9px}.product small{font-size:11px;color:var(--accent);font-weight:bold;text-transform:uppercase;letter-spacing:.04em}.product-bottom{display:flex;align-items:center;justify-content:space-between;gap:8px}.price{font-weight:bold;font-size:17px}.add{border:1px solid var(--line);padding:7px 10px;display:grid;place-items:center;border-radius:5px}.add:hover{background:var(--accent);color:white}.add:disabled{opacity:.4;cursor:default}.about{border-top:1px solid var(--line);padding:35px 0;display:flex;justify-content:space-between;gap:30px;align-items:flex-start}.contact{display:grid;gap:8px;color:var(--muted);font-size:14px}.footer{background:#f6f7f4;border-top:1px solid var(--line);padding:22px 0;color:var(--muted);font-size:12px}.footrow{display:flex;justify-content:space-between;align-items:center;gap:10px}.hidden-create{border:0;background:transparent;color:#77827a;padding:8px;border-radius:5px}.hidden-create:hover{background:#dbe4dc;color:#1a4326}.hidden-create svg{width:17px;height:17px}.cart-modal{border:0;border-radius:12px;width:min(440px,95vw);padding:24px;box-shadow:0 20px 70px #172c2370}.cart-modal::backdrop{background:#18281d88}.cart-head{display:flex;align-items:center;justify-content:space-between}.cart-head h2{margin:0}.close{font-size:25px}.lineitem{display:flex;justify-content:space-between;align-items:center;gap:15px;padding:13px 0;border-bottom:1px solid var(--line)}.lineitem button{border:1px solid var(--line);border-radius:4px;padding:4px 8px}.qty{white-space:nowrap}.total{display:flex;justify-content:space-between;font-weight:bold;margin:18px 0}.wide{width:100%}.cart-note{font-size:13px;color:var(--muted)}[hidden]{display:none!important}#empty-search{padding:35px;text-align:center;color:var(--muted)}
 @media(max-width:880px){.container{padding:0 25px}.hero-copy{padding:32px}.hero{min-height:300px}.hero-photo{min-height:320px}.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.nav-links{gap:14px}.product-photo{height:230px}}
 @media(max-width:560px){.container{padding:0 16px}.nav{height:65px}.logo{font-size:21px}.store-logo-img{max-width:64px;max-height:42px}.nav-links{display:none}.hero{grid-template-columns:1fr}.hero-copy{padding:28px 24px}.hero h1{font-size:39px}.hero-photo{min-height:230px}.section{padding:33px 0}.section-head{align-items:start;flex-direction:column}.search{width:100%}.section-head h2{font-size:29px}.grid{gap:14px}.product-photo{height:158px}.product h3{font-size:15px}.product p{font-size:12px}.price{font-size:14px}.about{flex-direction:column}}
 </style></head><body><div class="announcement">${demo ? "CAT\xC1LOGO DE EJEMPLO \xB7 CRE\xC1 TU PROPIA TIENDA" : "Compr\xE1 directamente con " + e(s.title)}</div><div class="container"><header class="nav"><a class="logo" href="#">${s.logo && safeImage(s.logo) ? '<img class="store-logo-img" src="' + safeImage(s.logo) + '" alt="" onerror="this.hidden=true">' : ""}<span>${e(s.title || "Tu tienda")}</span></a><nav class="nav-links"><a href="#">Inicio</a><a href="#catalogo">Cat\xE1logo</a><a href="#contacto">Contacto</a></nav><button class="cart-btn" id="open-cart">${bag} <span>Carrito (<b id="count">0</b>)</span></button></header><main><section class="hero"><div class="hero-copy"><span class="kicker">${demo ? "Dise\xF1o para vivir mejor" : "Bienvenidos a " + e(s.title || "tu tienda")}</span><h1>${e(s.tagline || "El t\xEDtulo de tu tienda")}</h1><p>${e(s.description || "Tu descripci\xF3n aparecer\xE1 aqu\xED.")}</p><a class="primary" href="#catalogo">Explorar cat\xE1logo</a></div><div class="hero-photo">${picture(s.heroImage || s.products[0]?.image || "", s.title || "Portada")}</div></section>
 <section class="section" id="catalogo"><div class="section-head"><div><span class="kicker">Cat\xE1logo</span><h2>${demo ? "Favoritos para tu hogar" : "Nuestros productos"}</h2><p>${s.products.length} productos para descubrir</p></div><input class="search" id="search" type="search" placeholder="Buscar productos" aria-label="Buscar productos"></div><div class="categories"><button class="tag active" data-category="">Todos</button>${categories.map((c) => '<button class="tag" data-category="' + e(c) + '">' + e(c) + "</button>").join("")}</div><div class="grid">${s.products.map((p) => `<article class="product" data-name="${e(p.name.toLowerCase())}" data-category="${e(p.category)}"><div class="product-photo">${picture(p.image, p.name)}</div><h3>${e(p.name || "Nombre del producto")}</h3><p>${e(p.description || "Descripci\xF3n del producto")}</p><small>${e(p.category || "Categor\xEDa")} \xB7 ${p.stock > 0 ? "Disponible" : "Agotado"}</small><div class="product-bottom"><strong class="price">${money(Number(p.price) || 0, s)}</strong><button class="add" data-add="${e(p.id)}" aria-label="Agregar ${e(p.name)}" ${p.stock <= 0 ? "disabled" : ""}>${bag}</button></div></article>`).join("")}</div><p id="empty-search" hidden>No encontramos productos.</p></section><section class="about" id="contacto"><div><span class="kicker">Sobre nosotros</span><h2>${e(s.title || "Tu tienda")}</h2><p>${e(s.about || s.description)}</p></div><div class="contact"><strong>Contacto y entregas</strong><span>\u{1F4CD} ${e(s.address || "Tu direcci\xF3n")}</span>${s.phone ? '<a href="https://wa.me/' + e(s.phone.replace(/\D/g, "")) + '" target="_blank" rel="noopener noreferrer">WhatsApp: ' + e(s.phone) + "</a>" : ""}${s.email ? '<a href="mailto:' + e(s.email) + '">' + e(s.email) + "</a>" : ""}</div></section></main></div><footer class="footer"><div class="container footrow"><span>\xA9 ${(/* @__PURE__ */ new Date()).getFullYear()} ${e(s.title || "Tu tienda")}${demo ? " \xB7 Mercado Simple" : ""}</span>${demo ? '<button class="hidden-create" id="create" title="Crear o administrar tiendas" aria-label="Crear o administrar tiendas"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="3"/><path d="m10 2-1 3-3 1-3-1-2 4 3 2v3l-3 2 2 4 3-1 3 1 1 3h4l1-3 3-1 3 1 2-4-3-2v-3l3-2-2-4-3 1-3-1-1-3z"/></svg></button>' : ""}</div></footer>
 <dialog class="cart-modal" id="cart"><div class="cart-head"><h2>Tu carrito</h2><button id="close-cart" class="close" aria-label="Cerrar carrito">\xD7</button></div><div id="cart-lines"></div><div class="total"><span>Total estimado</span><span id="total"></span></div><button class="primary wide" id="order">Consultar pedido por WhatsApp</button><p class="cart-note">Coordin\xE1 el pago, la entrega y la disponibilidad directamente con el vendedor.</p></dialog><script>const config=${config};const cart=new Map();const qs=s=>document.querySelector(s);const fmt=n=>new Intl.NumberFormat('es-AR',{style:'currency',currency:config.currency}).format(n);let category='';const products=config.products;function render(){const root=qs('#cart-lines');root.replaceChildren();let total=0,count=0;for(const [id,qty] of cart){const p=products.find(x=>x.id===id);if(!p)continue;total+=p.price*qty;count+=qty;const line=document.createElement('div');line.className='lineitem';const info=document.createElement('div');info.textContent=p.name+' \xB7 '+fmt(p.price);const controls=document.createElement('div');controls.className='qty';for(const [label,delta] of [['\u2212',-1],['+',1]]){const b=document.createElement('button');b.textContent=label;b.onclick=()=>change(id,delta);controls.append(b);if(delta===-1)controls.append(document.createTextNode(' '+qty+' '));}line.append(info,controls);root.append(line);}if(!count){const text=document.createElement('p');text.textContent='Tu carrito est\xE1 vac\xEDo.';root.append(text);}qs('#total').textContent=fmt(total);qs('#count').textContent=count;qs('#order').disabled=!count;qs('#order').style.opacity=count?'1':'.5';}function change(id,delta){const p=products.find(x=>x.id===id);if(!p)return;const qty=Math.min(p.stock,(cart.get(id)||0)+delta);if(qty<=0)cart.delete(id);else cart.set(id,qty);render();}document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{change(b.dataset.add,1);qs('#cart').showModal();});qs('#open-cart').onclick=()=>{render();qs('#cart').showModal()};qs('#close-cart').onclick=()=>qs('#cart').close();function filter(){let n=0;document.querySelectorAll('.product').forEach(p=>{p.hidden=!(p.dataset.name.includes(qs('#search').value.toLowerCase())&&(!category||p.dataset.category===category));if(!p.hidden)n++});qs('#empty-search').hidden=n!==0}qs('#search').oninput=filter;document.querySelectorAll('.tag').forEach(b=>b.onclick=()=>{category=b.dataset.category;document.querySelectorAll('.tag').forEach(x=>x.classList.toggle('active',x===b));filter()});qs('#order').onclick=()=>{if(!config.phone){alert('Cat\xE1logo de ejemplo: configur\xE1 tu WhatsApp para recibir pedidos.');return;}let total=0,message='Hola '+config.title+'! Quisiera consultar por:';for(const [id,qty] of cart){const p=products.find(x=>x.id===id);total+=p.price*qty;message+='\\n'+qty+' \xD7 '+p.name+' \u2014 '+fmt(p.price*qty);}message+='\\nTotal estimado: '+fmt(total);window.open('https://wa.me/'+config.phone+'?text='+encodeURIComponent(message),'_blank','noopener,noreferrer')};if(qs('#create'))qs('#create').onclick=()=>parent.postMessage({type:'OPEN_CREATOR'},'*');render();</script></body></html>`;
  return html;
}

// server/manage.ts
var token = () => process.env.VERCEL_TOKEN || "";
var secret = () => process.env.RECEIPT_SECRET || "";
var configured = () => Boolean(token() && process.env.VERCEL_TEAM_ID && secret().length >= 32);
var safeEqual = (a, b) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};
function signReceipt(data, key = secret()) {
  const encoded = Buffer.from(JSON.stringify(data)).toString("base64url");
  return encoded + "." + createHmac("sha256", key).update(encoded).digest("base64url");
}
function verifyReceipt(value, key = secret()) {
  if (typeof value !== "string" || value.length > 3e3) throw new Error("Clave de gesti\xF3n inv\xE1lida.");
  const [encoded, sig, extra] = value.split(".");
  if (!encoded || !sig || extra || !safeEqual(sig, createHmac("sha256", key).update(encoded).digest("base64url"))) throw new Error("Clave de gesti\xF3n inv\xE1lida.");
  const data = JSON.parse(Buffer.from(encoded, "base64url").toString());
  if (!data.projectId?.startsWith("prj_") || !data.deploymentId?.startsWith("dpl_") || !/^[a-z0-9-]+$/.test(data.slug)) throw new Error("Clave de gesti\xF3n inv\xE1lida.");
  return data;
}
var VercelError = class extends Error {
  status;
  constructor(status, message) {
    super(message);
    this.status = status;
  }
};
async function vercel(path, method = "GET", body) {
  const url = new URL("https://api.vercel.com" + path);
  if (process.env.VERCEL_TEAM_ID) url.searchParams.set("teamId", process.env.VERCEL_TEAM_ID);
  const r = await fetch(url, { method, headers: { Authorization: "Bearer " + token(), "Content-Type": "application/json" }, ...body ? { body: JSON.stringify(body) } : {} });
  const raw = await r.text();
  let data = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
  }
  if (!r.ok) throw new VercelError(r.status, data.error?.message || "Vercel respondi\xF3 con un error (" + r.status + ").");
  return data;
}
var quotaLimit = () => {
  const n = Number(process.env.MAX_STORES_PER_DAY || 10);
  return Number.isInteger(n) && n >= 1 && n <= 100 ? n : 10;
};
var fingerprint = (req) => {
  const raw = req.headers?.["x-vercel-forwarded-for"] || req.headers?.["x-real-ip"] || "unknown";
  return createHmac("sha256", secret()).update(Array.isArray(raw) ? raw[0] : raw).digest("hex").slice(0, 32);
};
var attempts = /* @__PURE__ */ new Map();
var activePublications = 0;
async function checkQuota(req) {
  const now = Date.now(), ip = fingerprint(req);
  for (const [k, v] of attempts) if (now - v > 6e4) attempts.delete(k);
  if (attempts.has(ip)) throw new VercelError(429, "Esper\xE1 un minuto antes de publicar otra tienda.");
  attempts.set(ip, now);
  const since = now - 24 * 60 * 60 * 1e3;
  let cursor;
  const recent = /* @__PURE__ */ new Set(), seenCursors = /* @__PURE__ */ new Set();
  for (let i = 0; i < 20; i++) {
    const data = await vercel("/v9/projects?limit=100" + (cursor ? "&from=" + encodeURIComponent(cursor) : ""));
    const rows = data.projects;
    if (!Array.isArray(rows)) throw new VercelError(503, "No se pudo comprobar el l\xEDmite de publicaciones.");
    for (const row of rows) if (typeof row.id === "string" && Number(row.createdAt) >= since) recent.add(row.id);
    if (recent.size >= quotaLimit()) throw new VercelError(429, "Se alcanz\xF3 el l\xEDmite diario de creaci\xF3n de proyectos. Volv\xE9 a intentarlo ma\xF1ana.");
    const next = data.pagination?.next;
    if (!next || rows.length < 100) return ip;
    cursor = String(next);
    if (seenCursors.has(cursor)) throw new VercelError(503, "No se pudo comprobar el l\xEDmite de publicaciones.");
    seenCursors.add(cursor);
  }
  throw new VercelError(503, "No se pudo comprobar el l\xEDmite de publicaciones.");
}
var result = (d, state) => ({ ...d, token: signReceipt(d), url: "https://" + d.slug + ".vercel.app", state });
async function listCommunity() {
  const rows = [];
  let cursor;
  const seen = /* @__PURE__ */ new Set();
  for (let i = 0; i < 20; i++) {
    const page = await vercel("/v9/projects?limit=100" + (cursor ? "&from=" + encodeURIComponent(cursor) : ""));
    if (!Array.isArray(page.projects)) throw new VercelError(503, "No se pudo consultar el cat\xE1logo colectivo.");
    for (const project of page.projects) {
      const publication = communityPublication(project, process.env.VERCEL_TEAM_ID || "");
      if (publication && !rows.some((r) => r.projectId === publication.projectId)) rows.push(publication);
    }
    const next = page.pagination?.next;
    if (!next) return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    cursor = String(next);
    if (seen.has(cursor)) break;
    seen.add(cursor);
  }
  throw new VercelError(503, "No se pudo consultar el listado completo de la comunidad.");
}
async function currentCommunity(projectId) {
  try {
    const project = await vercel("/v9/projects/" + encodeURIComponent(projectId));
    return project.id === projectId ? communityPublication(project, process.env.VERCEL_TEAM_ID || "") : null;
  } catch (e2) {
    if (e2 instanceof VercelError && e2.status === 404) return null;
    throw e2;
  }
}
async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") return res.status(200).json({ configured: configured() });
  if (req.method !== "POST") return res.status(405).json({ error: "M\xE9todo no permitido." });
  if (!configured()) return res.status(503).json({ error: "El servicio de publicaci\xF3n todav\xEDa no est\xE1 habilitado. Contact\xE1 al administrador." });
  try {
    let body = req.body;
    if (typeof body === "string") body = JSON.parse(body);
    if (!body || typeof body !== "object" || imagePayloadSize(body) > MAX_PUBLISH_BYTES) return res.status(400).json({ error: "Solicitud inv\xE1lida o demasiado grande." });
    if (body.action === "listCommunity") {
      return res.status(200).json({ publications: await listCommunity() });
    }
    if (body.action === "deleteCommunity") {
      if (!validProjectId(body.projectId) || !validDeploymentId(body.deploymentId) || typeof body.slug !== "string")
        return res.status(400).json({ error: "Solicitud de eliminaci\xF3n inv\xE1lida." });
      const publication = await currentCommunity(body.projectId);
      if (!publication) return res.status(403).json({ error: "Este proyecto no pertenece a Mercado Simple o ya no existe." });
      if (publication.deploymentId !== body.deploymentId || publication.slug !== body.slug)
        return res.status(409).json({ error: "La publicaci\xF3n cambi\xF3. Actualiz\xE1 el listado antes de eliminar." });
      try {
        await vercel("/v9/projects/" + encodeURIComponent(publication.projectId), "DELETE");
      } catch (e2) {
        if (!(e2 instanceof VercelError && e2.status === 404)) throw e2;
      }
      console.info("Community publication deleted:", publication.projectId);
      return res.status(200).json({ deleted: true });
    }
    if (body.action === "publish") {
      const store = body.store, errors = validateStore(store);
      if (errors.length) return res.status(400).json({ error: errors.join(" ") });
      if (activePublications >= 1) return res.status(429).json({ error: "Hay una publicaci\xF3n en curso. Intent\xE1 de nuevo en unos segundos." });
      activePublications++;
      try {
        const ip = await checkQuota(req);
        let project;
        try {
          project = await vercel("/v10/projects", "POST", { name: store.slug, framework: null, ssoProtection: null, buildCommand: "", installCommand: "", outputDirectory: "." });
        } catch (e2) {
          if (e2 instanceof VercelError && e2.status === 409) return res.status(409).json({ error: "Ese nombre ya est\xE1 ocupado. Eleg\xED otro nombre de URL." });
          throw e2;
        }
        try {
          const prepared = prepareStoreAssets(store);
          const html = renderStore(prepared.store, false);
          const deployment = await vercel("/v13/deployments?forceNew=1&skipAutoDetectionConfirmation=1", "POST", {
            name: store.slug,
            project: project.id,
            target: "production",
            meta: { mercadoSimple: "community-v3", storeSlug: store.slug, storeTitle: store.title, publisherFingerprint: ip },
            files: [...prepared.files, { file: "index.html", data: html }, { file: "vercel.json", data: JSON.stringify({ framework: null, buildCommand: "", installCommand: "", outputDirectory: "." }) }],
            projectSettings: { framework: null, buildCommand: "", installCommand: "", outputDirectory: "." }
          });
          const data = { projectId: project.id, deploymentId: deployment.id, slug: store.slug, title: store.title, createdAt: (/* @__PURE__ */ new Date()).toISOString() };
          return res.status(201).json(result(data, "QUEUED"));
        } catch (e2) {
          try {
            await vercel("/v9/projects/" + encodeURIComponent(project.id), "DELETE");
          } catch {
          }
          throw e2;
        }
      } finally {
        activePublications--;
      }
    }
    if (body.action === "status" || body.action === "delete") {
      let data;
      try {
        data = verifyReceipt(body.token);
      } catch {
        return res.status(403).json({ error: "Clave de gesti\xF3n inv\xE1lida o caducada." });
      }
      if (body.action === "delete") {
        try {
          await vercel("/v9/projects/" + encodeURIComponent(data.projectId), "DELETE");
        } catch (e2) {
          if (!(e2 instanceof VercelError && e2.status === 404)) throw e2;
        }
        return res.status(200).json({ deleted: true });
      }
      const deployment = await vercel("/v13/deployments/" + encodeURIComponent(data.deploymentId));
      if (deployment.projectId && deployment.projectId !== data.projectId) return res.status(403).json({ error: "La publicaci\xF3n no corresponde a esta clave." });
      let state = deployment.readyState || "QUEUED";
      if (state === "READY") {
        const chosen = data.slug + ".vercel.app";
        let aliases = await vercel("/v2/deployments/" + encodeURIComponent(data.deploymentId) + "/aliases");
        if (!aliases.aliases?.some((x) => x.alias === chosen)) {
          try {
            try {
              await vercel("/v10/projects/" + encodeURIComponent(data.projectId) + "/domains", "POST", { name: chosen });
            } catch (e2) {
              if (!(e2 instanceof VercelError && e2.status === 409)) throw e2;
            }
            aliases = await vercel("/v2/deployments/" + encodeURIComponent(data.deploymentId) + "/aliases");
            state = aliases.aliases?.some((x) => x.alias === chosen) ? "READY" : "DOMAIN_PENDING";
          } catch (e2) {
            state = e2 instanceof VercelError && [400, 403, 409].includes(e2.status) ? "DOMAIN_UNAVAILABLE" : "DOMAIN_PENDING";
          }
        }
      }
      return res.status(200).json(result(data, state));
    }
    return res.status(400).json({ error: "Operaci\xF3n desconocida." });
  } catch (e2) {
    const status = e2 instanceof VercelError ? e2.status === 429 ? 429 : e2.status === 409 ? 409 : e2.status === 503 ? 503 : 502 : 500;
    console.error("Vercel deployment operation failed:", e2 instanceof VercelError ? e2.status : "internal");
    return res.status(status).json({ error: e2 instanceof VercelError && [429, 503].includes(e2.status) ? e2.message : "No se pudo completar la operaci\xF3n. El nombre puede estar ocupado o el servicio temporalmente no disponible." });
  }
}
export {
  handler as default,
  signReceipt,
  verifyReceipt
};

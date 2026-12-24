// Sree Shop frontend.
// Uses the same-origin /api backend when it is reachable (local server / Vercel).
// On static hosting (e.g. GitHub Pages) it automatically falls back to a
// localStorage demo database so products, login, cart, orders and admin work.
const API = '/api';
let apiAvailable = null; // null = unknown, true = backend, false = local demo mode
let products = [], cart = JSON.parse(localStorage.getItem('cart') || '[]'), wishlist = JSON.parse(localStorage.getItem('wishlist') || '[]');
const token = () => localStorage.getItem('token');
const user = () => JSON.parse(localStorage.getItem('user') || 'null');
const headers = () => ({'Content-Type':'application/json', Authorization:'Bearer '+token()});

const seedProducts = [
  {id:'p1', name:'Wireless Headphones', category:'Electronics', price:1499, stock:20, rating:4.5, image:'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600', description:'Comfortable wireless headphones with deep bass.'},
  {id:'p2', name:'Smart Watch', category:'Electronics', price:2299, stock:15, rating:4.7, image:'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600', description:'Fitness tracking smart watch.'},
  {id:'p3', name:'Running Shoes', category:'Fashion', price:1999, stock:30, rating:4.3, image:'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600', description:'Lightweight shoes for daily use.'},
  {id:'p4', name:'Backpack', category:'Bags', price:899, stock:25, rating:4.2, image:'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600', description:'Durable college and travel backpack.'}
];
function localDB(){
  let db = JSON.parse(localStorage.getItem('sreeShopDB') || 'null');
  if(!db){
    db = {
      users:[
        {id:'u-admin', name:'Admin', email:'admin@shop.com', password:'admin123', role:'admin'},
        {id:'u-user', name:'User', email:'user@shop.com', password:'user123', role:'user'}
      ],
      products: seedProducts,
      orders:[]
    };
    localStorage.setItem('sreeShopDB', JSON.stringify(db));
  }
  return db;
}
function saveLocalDB(db){ localStorage.setItem('sreeShopDB', JSON.stringify(db)); }
const uid = () => 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2,8);

// Local demo implementation of the same API the server provides.
function localRequest(method, path, body){
  const db = localDB();
  const [route, query] = path.split('?');
  const params = new URLSearchParams(query || '');
  const me = user();
  if(method==='POST' && route==='/auth/register'){
    if(!body.name || !body.email || !body.password) return {ok:false, data:{message:'All fields required'}};
    if(db.users.find(u=>u.email===body.email)) return {ok:false, data:{message:'Email already exists'}};
    db.users.push({id:uid(), name:body.name, email:body.email, password:body.password, role:'user'});
    saveLocalDB(db);
    return {ok:true, data:{message:'Registered successfully'}};
  }
  if(method==='POST' && route==='/auth/login'){
    const u = db.users.find(u=>u.email===body.email && u.password===body.password);
    if(!u) return {ok:false, data:{message:'Invalid login'}};
    return {ok:true, data:{token:'local-'+u.id, user:{id:u.id, name:u.name, email:u.email, role:u.role}}};
  }
  if(method==='GET' && route==='/products'){
    const search = (params.get('search')||'').toLowerCase(), category = params.get('category')||'';
    let list = db.products;
    if(search) list = list.filter(p=>p.name.toLowerCase().includes(search));
    if(category) list = list.filter(p=>p.category===category);
    return {ok:true, data:list};
  }
  if(method==='POST' && route==='/products'){
    if(me?.role!=='admin') return {ok:false, data:{message:'Admin only'}};
    const product = {id:uid(), ...body, price:Number(body.price), stock:Number(body.stock), rating:Number(body.rating||4)};
    db.products.push(product); saveLocalDB(db);
    return {ok:true, data:product};
  }
  const productMatch = route.match(/^\/products\/(.+)$/);
  if(productMatch && (method==='PUT' || method==='DELETE')){
    if(me?.role!=='admin') return {ok:false, data:{message:'Admin only'}};
    const i = db.products.findIndex(p=>p.id===productMatch[1]);
    if(i<0) return {ok:false, data:{message:'Product not found'}};
    if(method==='DELETE'){ db.products.splice(i,1); saveLocalDB(db); return {ok:true, data:{message:'Deleted'}}; }
    db.products[i] = {...db.products[i], ...body, price:Number(body.price), stock:Number(body.stock), rating:Number(body.rating||4)};
    saveLocalDB(db);
    return {ok:true, data:db.products[i]};
  }
  if(method==='POST' && route==='/orders'){
    if(!me) return {ok:false, data:{message:'Login first'}};
    const order = {id:uid(), userId:me.id, customer:body.customer, items:body.items, total:body.total, status:'Pending', createdAt:new Date().toISOString()};
    db.orders.push(order); saveLocalDB(db);
    return {ok:true, data:order};
  }
  if(method==='GET' && route==='/orders'){
    if(!me) return {ok:false, data:{message:'Login first'}};
    return {ok:true, data: me.role==='admin' ? db.orders : db.orders.filter(o=>o.userId===me.id)};
  }
  const statusMatch = route.match(/^\/orders\/(.+)\/status$/);
  if(method==='PUT' && statusMatch){
    if(me?.role!=='admin') return {ok:false, data:{message:'Admin only'}};
    const order = db.orders.find(o=>o.id===statusMatch[1]);
    if(!order) return {ok:false, data:{message:'Order not found'}};
    order.status = body.status; saveLocalDB(db);
    return {ok:true, data:order};
  }
  return {ok:false, data:{message:'Not found'}};
}

// Honest demo-mode banner: visible only when the localStorage fallback is
// active (apiAvailable === false); hidden while unknown and in real API mode.
function updateDemoBanner(){
  const banner = document.getElementById('demoBanner');
  if(banner) banner.hidden = apiAvailable !== false;
}
function setApiAvailable(value){ apiAvailable = value; updateDemoBanner(); }

async function request(method, path, body){
  if(apiAvailable !== false){
    try{
      const controller = new AbortController();
      const timer = setTimeout(()=>controller.abort(), 3000);
      const r = await fetch(API + path, {
        method,
        headers: headers(),
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal
      });
      clearTimeout(timer);
      const data = await r.json().catch(()=>null);
      if(data !== null && (r.ok || data.message)){
        // A JSON API answered (even with an auth/validation message).
        if(r.status !== 404 || path.startsWith('/products/') || path.startsWith('/orders/')){
          setApiAvailable(true);
          return {ok:r.ok, data};
        }
      }
      setApiAvailable(false); // static host: /api is not a real backend here
    }catch(e){
      setApiAvailable(false);
    }
  }
  updateDemoBanner();
  return localRequest(method, path, body || {});
}

function toast(msg){const t=document.getElementById('toast'); t.textContent=msg; t.style.display='block'; setTimeout(()=>t.style.display='none',2500)}
function save(){localStorage.setItem('cart',JSON.stringify(cart));localStorage.setItem('wishlist',JSON.stringify(wishlist));updateNav()}
function updateNav(){document.getElementById('cartCount').textContent=cart.reduce((s,i)=>s+i.qty,0); const u=user(); document.getElementById('adminBtn').style.display=u?.role==='admin'?'inline-block':'none'; document.getElementById('logoutBtn').style.display=u?'inline-block':'none'; document.getElementById('loginBtn').style.display=u?'none':'inline-block'}
function showPage(id){document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));document.getElementById(id).classList.add('active'); if(id==='cart') renderCart(); if(id==='orders') loadOrders(); if(id==='wishlist') renderWishlist(); if(id==='admin') loadAdmin()}
function toggleTheme(){document.body.classList.toggle('dark'); localStorage.setItem('theme',document.body.classList.contains('dark')?'dark':'light')}
if(localStorage.getItem('theme')==='dark') document.body.classList.add('dark');

async function register(){const {data} = await request('POST','/auth/register',{name:name.value,email:email.value,password:password.value}); toast(data.message||'Registered')}
async function login(){const {ok,data} = await request('POST','/auth/login',{email:email.value,password:password.value}); if(!ok) return toast(data.message); localStorage.setItem('token',data.token); localStorage.setItem('user',JSON.stringify(data.user)); updateNav(); showPage('home'); toast('Login success')}
function logout(){localStorage.removeItem('token');localStorage.removeItem('user');updateNav();showPage('login');toast('Logged out')}

async function loadProducts(){const s=document.getElementById('search').value, c=document.getElementById('category').value; const {data} = await request('GET',`/products?search=${encodeURIComponent(s)}&category=${encodeURIComponent(c)}`); products=Array.isArray(data)?data:[]; renderProducts()}
function renderProducts(){document.getElementById('products').innerHTML=products.map(p=>`<div class="card product"><img src="${p.image}"><h3>${p.name}</h3><p class="muted">${p.category} • Rating ${p.rating}</p><p>${p.description}</p><p class="price">₹${p.price}</p><div class="row"><button onclick="addCart('${p.id}')">Add Cart</button><button class="btn-secondary" onclick="addWish('${p.id}')">Wishlist</button></div></div>`).join('')}
function addCart(id){const p=products.find(x=>x.id===id)||wishlist.find(x=>x.id===id); if(!p) return; const item=cart.find(i=>i.id===id); item?item.qty++:cart.push({...p,qty:1}); save(); toast('Added to cart')}
function addWish(id){const p=products.find(x=>x.id===id); if(p && !wishlist.find(x=>x.id===id)) wishlist.push(p); save(); toast('Added to wishlist')}
function renderCart(){let total=cart.reduce((s,i)=>s+i.price*i.qty,0); document.getElementById('cartItems').innerHTML=cart.map(i=>`<div class="card row"><div><h3>${i.name}</h3><p>₹${i.price} × ${i.qty}</p></div><div><button onclick="qty('${i.id}',1)">+</button> <button onclick="qty('${i.id}',-1)">-</button> <button class="danger" onclick="removeCart('${i.id}')">Remove</button></div></div>`).join(''); document.getElementById('cartTotal').textContent='Total: ₹'+total}
function qty(id,n){let i=cart.find(x=>x.id===id); if(!i) return; i.qty+=n; if(i.qty<=0) removeCart(id); save(); renderCart()}
function removeCart(id){cart=cart.filter(i=>i.id!==id); save(); renderCart()}
function renderWishlist(){document.getElementById('wishlistItems').innerHTML=wishlist.map(p=>`<div class="card product"><img src="${p.image}"><h3>${p.name}</h3><p class="price">₹${p.price}</p><button onclick="addCart('${p.id}')">Add Cart</button></div>`).join('')}

async function placeOrder(){if(!token()) return toast('Login first'); if(!cart.length) return toast('Cart is empty'); const total=cart.reduce((s,i)=>s+i.price*i.qty,0); const body={customer:{name:custName.value,address:address.value,phone:phone.value},items:cart,total}; const {ok,data} = await request('POST','/orders',body); if(!ok) return toast(data.message); cart=[]; save(); toast('Order placed'); showPage('orders')}
async function loadOrders(){if(!token()) return toast('Login first'); const {data} = await request('GET','/orders'); const orders=Array.isArray(data)?data:[]; document.getElementById('ordersList').innerHTML=orders.map(o=>`<div class="card"><div class="row"><h3>Order #${o.id.slice(0,8)}</h3><span class="pill">${o.status}</span></div><p>Total: ₹${o.total}</p><p>${new Date(o.createdAt).toLocaleString()}</p></div>`).join('')}

async function loadAdmin(){if(user()?.role!=='admin') return toast('Admin only'); await loadProducts(); document.getElementById('adminProducts').innerHTML=products.map(p=>`<div class="card row"><b>${p.name} - ₹${p.price}</b><div><button onclick='editProduct(${JSON.stringify(p)})'>Edit</button><button class="danger" onclick="deleteProduct('${p.id}')">Delete</button></div></div>`).join(''); const {data} = await request('GET','/orders'); const orders=Array.isArray(data)?data:[]; document.getElementById('adminOrders').innerHTML=orders.map(o=>`<div class="card row"><div><b>#${o.id.slice(0,8)}</b><p>₹${o.total}</p></div><select onchange="updateStatus('${o.id}',this.value)"><option ${o.status==='Pending'?'selected':''}>Pending</option><option ${o.status==='Processing'?'selected':''}>Processing</option><option ${o.status==='Shipped'?'selected':''}>Shipped</option><option ${o.status==='Delivered'?'selected':''}>Delivered</option></select></div>`).join('')}
function editProduct(p){pid.value=p.id;pname.value=p.name;pcategory.value=p.category;pprice.value=p.price;pstock.value=p.stock;prating.value=p.rating;pimage.value=p.image;pdesc.value=p.description;window.scrollTo(0,0)}
async function saveProduct(){const body={name:pname.value,category:pcategory.value,price:pprice.value,stock:pstock.value,rating:prating.value,image:pimage.value,description:pdesc.value}; const id=pid.value; const {ok,data} = await request(id?'PUT':'POST','/products'+(id?'/'+id:''),body); if(!ok) return toast(data.message||'Save failed'); pid.value=''; toast('Product saved'); loadAdmin(); loadProducts()}
async function deleteProduct(id){const {ok,data} = await request('DELETE','/products/'+id); if(!ok) return toast(data.message||'Delete failed'); toast('Deleted'); loadAdmin(); loadProducts()}
async function updateStatus(id,status){const {ok,data} = await request('PUT','/orders/'+id+'/status',{status}); toast(ok?'Order updated':(data.message||'Update failed'))}

updateNav(); loadProducts();

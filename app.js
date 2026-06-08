const API = 'http://localhost:5000/api';
let products = [], cart = JSON.parse(localStorage.getItem('cart') || '[]'), wishlist = JSON.parse(localStorage.getItem('wishlist') || '[]');
const token = () => localStorage.getItem('token');
const user = () => JSON.parse(localStorage.getItem('user') || 'null');
const headers = () => ({'Content-Type':'application/json', Authorization:'Bearer '+token()});

function toast(msg){const t=document.getElementById('toast'); t.textContent=msg; t.style.display='block'; setTimeout(()=>t.style.display='none',2500)}
function save(){localStorage.setItem('cart',JSON.stringify(cart));localStorage.setItem('wishlist',JSON.stringify(wishlist));updateNav()}
function updateNav(){document.getElementById('cartCount').textContent=cart.reduce((s,i)=>s+i.qty,0); const u=user(); document.getElementById('adminBtn').style.display=u?.role==='admin'?'inline-block':'none'; document.getElementById('logoutBtn').style.display=u?'inline-block':'none'; document.getElementById('loginBtn').style.display=u?'none':'inline-block'}
function showPage(id){document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));document.getElementById(id).classList.add('active'); if(id==='cart') renderCart(); if(id==='orders') loadOrders(); if(id==='wishlist') renderWishlist(); if(id==='admin') loadAdmin()}
function toggleTheme(){document.body.classList.toggle('dark'); localStorage.setItem('theme',document.body.classList.contains('dark')?'dark':'light')}
if(localStorage.getItem('theme')==='dark') document.body.classList.add('dark');

async function register(){const body={name:name.value,email:email.value,password:password.value}; const r=await fetch(API+'/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}); const d=await r.json(); toast(d.message||'Registered')}
async function login(){const r=await fetch(API+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email.value,password:password.value})}); const d=await r.json(); if(!r.ok) return toast(d.message); localStorage.setItem('token',d.token); localStorage.setItem('user',JSON.stringify(d.user)); updateNav(); showPage('home'); toast('Login success')}
function logout(){localStorage.removeItem('token');localStorage.removeItem('user');updateNav();showPage('login');toast('Logged out')}

async function loadProducts(){const s=document.getElementById('search').value, c=document.getElementById('category').value; const r=await fetch(`${API}/products?search=${s}&category=${c}`); products=await r.json(); renderProducts()}
function renderProducts(){document.getElementById('products').innerHTML=products.map(p=>`<div class="card product"><img src="${p.image}"><h3>${p.name}</h3><p class="muted">${p.category} • ⭐ ${p.rating}</p><p>${p.description}</p><p class="price">₹${p.price}</p><div class="row"><button onclick="addCart('${p.id}')">Add Cart</button><button onclick="addWish('${p.id}')">❤️</button></div></div>`).join('')}
function addCart(id){const p=products.find(x=>x.id===id)||wishlist.find(x=>x.id===id); const item=cart.find(i=>i.id===id); item?item.qty++:cart.push({...p,qty:1}); save(); toast('Added to cart')}
function addWish(id){const p=products.find(x=>x.id===id); if(!wishlist.find(x=>x.id===id)) wishlist.push(p); save(); toast('Added to wishlist')}
function renderCart(){let total=cart.reduce((s,i)=>s+i.price*i.qty,0); document.getElementById('cartItems').innerHTML=cart.map(i=>`<div class="card row"><div><h3>${i.name}</h3><p>₹${i.price} × ${i.qty}</p></div><div><button onclick="qty('${i.id}',1)">+</button> <button onclick="qty('${i.id}',-1)">-</button> <button class="danger" onclick="removeCart('${i.id}')">Remove</button></div></div>`).join(''); document.getElementById('cartTotal').textContent='Total: ₹'+total}
function qty(id,n){let i=cart.find(x=>x.id===id); i.qty+=n; if(i.qty<=0) removeCart(id); save(); renderCart()}
function removeCart(id){cart=cart.filter(i=>i.id!==id); save(); renderCart()}
function renderWishlist(){document.getElementById('wishlistItems').innerHTML=wishlist.map(p=>`<div class="card product"><img src="${p.image}"><h3>${p.name}</h3><p class="price">₹${p.price}</p><button onclick="addCart('${p.id}')">Add Cart</button></div>`).join('')}

async function placeOrder(){if(!token()) return toast('Login first'); if(!cart.length) return toast('Cart is empty'); const total=cart.reduce((s,i)=>s+i.price*i.qty,0); const body={customer:{name:custName.value,address:address.value,phone:phone.value},items:cart,total}; const r=await fetch(API+'/orders',{method:'POST',headers:headers(),body:JSON.stringify(body)}); const d=await r.json(); if(!r.ok) return toast(d.message); cart=[]; save(); toast('Order placed'); showPage('orders')}
async function loadOrders(){if(!token()) return toast('Login first'); const r=await fetch(API+'/orders',{headers:headers()}); const orders=await r.json(); document.getElementById('ordersList').innerHTML=orders.map(o=>`<div class="card"><div class="row"><h3>Order #${o.id.slice(0,8)}</h3><span class="pill">${o.status}</span></div><p>Total: ₹${o.total}</p><p>${new Date(o.createdAt).toLocaleString()}</p></div>`).join('')}

async function loadAdmin(){if(user()?.role!=='admin') return toast('Admin only'); await loadProducts(); document.getElementById('adminProducts').innerHTML=products.map(p=>`<div class="card row"><b>${p.name} - ₹${p.price}</b><div><button onclick='editProduct(${JSON.stringify(p)})'>Edit</button><button class="danger" onclick="deleteProduct('${p.id}')">Delete</button></div></div>`).join(''); const r=await fetch(API+'/orders',{headers:headers()}); const orders=await r.json(); document.getElementById('adminOrders').innerHTML=orders.map(o=>`<div class="card row"><div><b>#${o.id.slice(0,8)}</b><p>₹${o.total}</p></div><select onchange="updateStatus('${o.id}',this.value)"><option ${o.status==='Pending'?'selected':''}>Pending</option><option ${o.status==='Processing'?'selected':''}>Processing</option><option ${o.status==='Shipped'?'selected':''}>Shipped</option><option ${o.status==='Delivered'?'selected':''}>Delivered</option></select></div>`).join('')}
function editProduct(p){pid.value=p.id;pname.value=p.name;pcategory.value=p.category;pprice.value=p.price;pstock.value=p.stock;prating.value=p.rating;pimage.value=p.image;pdesc.value=p.description;window.scrollTo(0,0)}
async function saveProduct(){const body={name:pname.value,category:pcategory.value,price:pprice.value,stock:pstock.value,rating:prating.value,image:pimage.value,description:pdesc.value}; const id=pid.value; await fetch(API+'/products'+(id?'/'+id:''),{method:id?'PUT':'POST',headers:headers(),body:JSON.stringify(body)}); pid.value=''; toast('Product saved'); loadAdmin(); loadProducts()}
async function deleteProduct(id){await fetch(API+'/products/'+id,{method:'DELETE',headers:headers()}); toast('Deleted'); loadAdmin(); loadProducts()}
async function updateStatus(id,status){await fetch(API+'/orders/'+id+'/status',{method:'PUT',headers:headers(),body:JSON.stringify({status})}); toast('Order updated')}

updateNav(); loadProducts();

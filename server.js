const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuid } = require('uuid');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;
const SECRET = process.env.JWT_SECRET || 'change-this-secret';
// Vercel's filesystem is read-only except /tmp; locally keep data inside the repo.
const DB = process.env.VERCEL ? '/tmp/sree-shop-db.json' : path.join(__dirname, 'data', 'db.json');

app.use(cors());
app.get('/health', (req,res)=>res.json({ok:true, service:'sree-shop'}));
app.use(express.json());
// Serve only the frontend files from the repo root (not server code/data).
app.get(['/', '/index.html'], (req,res)=>res.sendFile(path.join(__dirname, 'index.html')));
app.get('/app.js', (req,res)=>res.sendFile(path.join(__dirname, 'app.js')));
app.get('/style.css', (req,res)=>res.sendFile(path.join(__dirname, 'style.css')));

function seed(){
  fs.mkdirSync(path.dirname(DB), {recursive:true});
  if(!fs.existsSync(DB)){
    const adminPass = bcrypt.hashSync('admin123', 10);
    const userPass = bcrypt.hashSync('user123', 10);
    const data = {
      users:[
        {id:uuid(), name:'Admin', email:'admin@shop.com', password:adminPass, role:'admin'},
        {id:uuid(), name:'User', email:'user@shop.com', password:userPass, role:'user'}
      ],
      products:[
        {id:uuid(), name:'Wireless Headphones', category:'Electronics', price:1499, stock:20, rating:4.5, image:'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600', description:'Comfortable wireless headphones with deep bass.'},
        {id:uuid(), name:'Smart Watch', category:'Electronics', price:2299, stock:15, rating:4.7, image:'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600', description:'Fitness tracking smart watch.'},
        {id:uuid(), name:'Running Shoes', category:'Fashion', price:1999, stock:30, rating:4.3, image:'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600', description:'Lightweight shoes for daily use.'},
        {id:uuid(), name:'Backpack', category:'Bags', price:899, stock:25, rating:4.2, image:'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600', description:'Durable college and travel backpack.'}
      ],
      orders:[]
    };
    fs.writeFileSync(DB, JSON.stringify(data,null,2));
  }
}
function read(){ return JSON.parse(fs.readFileSync(DB)); }
function write(data){ fs.writeFileSync(DB, JSON.stringify(data,null,2)); }
seed();

function auth(req,res,next){
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  try{ req.user = jwt.verify(token, SECRET); next(); }
  catch{ res.status(401).json({message:'Unauthorized'}); }
}
function admin(req,res,next){ if(req.user.role !== 'admin') return res.status(403).json({message:'Admin only'}); next(); }

app.post('/api/auth/register', (req,res)=>{
  const {name,email,password} = req.body;
  const db = read();
  if(!name || !email || !password) return res.status(400).json({message:'All fields required'});
  if(db.users.find(u=>u.email===email)) return res.status(400).json({message:'Email already exists'});
  const user = {id:uuid(), name, email, password:bcrypt.hashSync(password,10), role:'user'};
  db.users.push(user); write(db);
  res.json({message:'Registered successfully'});
});

app.post('/api/auth/login', (req,res)=>{
  const {email,password} = req.body;
  const db = read();
  const user = db.users.find(u=>u.email===email);
  if(!user || !bcrypt.compareSync(password,user.password)) return res.status(400).json({message:'Invalid login'});
  const token = jwt.sign({id:user.id, name:user.name, email:user.email, role:user.role}, SECRET, {expiresIn:'2d'});
  res.json({token, user:{id:user.id,name:user.name,email:user.email,role:user.role}});
});

app.get('/api/products', (req,res)=>{
  const {search='', category=''} = req.query;
  let products = read().products;
  if(search) products = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
  if(category) products = products.filter(p => p.category === category);
  res.json(products);
});
app.post('/api/products', auth, admin, (req,res)=>{
  const db = read(); const product = {id:uuid(), ...req.body, price:Number(req.body.price), stock:Number(req.body.stock), rating:Number(req.body.rating||4)};
  db.products.push(product); write(db); res.json(product);
});
app.put('/api/products/:id', auth, admin, (req,res)=>{
  const db=read(); const i=db.products.findIndex(p=>p.id===req.params.id);
  if(i<0) return res.status(404).json({message:'Product not found'});
  db.products[i] = {...db.products[i], ...req.body, price:Number(req.body.price), stock:Number(req.body.stock), rating:Number(req.body.rating||4)};
  write(db); res.json(db.products[i]);
});
app.delete('/api/products/:id', auth, admin, (req,res)=>{
  const db=read(); db.products = db.products.filter(p=>p.id!==req.params.id); write(db); res.json({message:'Deleted'});
});

app.post('/api/orders', auth, (req,res)=>{
  const db=read();
  const order = {id:uuid(), userId:req.user.id, customer:req.body.customer, items:req.body.items, total:req.body.total, status:'Pending', createdAt:new Date().toISOString()};
  db.orders.push(order); write(db); res.json(order);
});
app.get('/api/orders', auth, (req,res)=>{
  const db=read();
  res.json(req.user.role === 'admin' ? db.orders : db.orders.filter(o=>o.userId===req.user.id));
});
app.put('/api/orders/:id/status', auth, admin, (req,res)=>{
  const db=read(); const order=db.orders.find(o=>o.id===req.params.id);
  if(!order) return res.status(404).json({message:'Order not found'});
  order.status = req.body.status; write(db); res.json(order);
});
app.use((req,res)=>{
  if(req.path.startsWith('/api/')) return res.status(404).json({message:'Not found'});
  res.sendFile(path.join(__dirname, 'index.html'));
});
if(require.main === module){
  app.listen(PORT, ()=>console.log(`Server running: http://localhost:${PORT}`));
}
module.exports = app;

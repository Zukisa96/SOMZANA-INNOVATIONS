require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const nodemailer = require('nodemailer');
const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'somzana123';
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));
function checkAdmin(req,res,next){
  if(req.headers['x-admin-password'] !== ADMIN_PASSWORD) return res.status(401).json({success:false, ok:false, error:'Unauthorized'});
  next();
}
const transporter = nodemailer.createTransport({ service:'gmail', auth:{ user:process.env.EMAIL_USER, pass:process.env.EMAIL_PASS } });
transporter.verify((err)=>{ if(err) console.log('❌ Email not configured:', err.message); else console.log('✅ Email ready'); });

async function sendQuoteEmail(quote){
  const cleanPhone = (quote.phone||'').replace(/\D/g,'').slice(-9);
  const mailOptions = {
    from: `"Somzana Innovations Website" <${process.env.EMAIL_USER}>`,
    to: process.env.NOTIFY_EMAIL || process.env.EMAIL_USER,
    subject: `🔥 NEW QUOTE: ${quote.service} - ${quote.name}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;border:1px solid #E5E7EB;border-radius:12px;overflow:hidden;background:#fff">
        <div style="background:linear-gradient(90deg,#0A0A5C,#0B6CB0);color:#fff;padding:20px;text-align:center">
          <h1 style="margin:0">SOMZANA INNOVATIONS</h1>
          <p style="margin:5px 0 0;opacity:.9;font-weight:700">Local Roots. Global Vision.</p>
        </div>
        <div style="padding:24px;color:#111827">
          <h2 style="color:#0B6CB0;margin-top:0">New Quote Request 🔥</h2>
          <p><strong>Name:</strong> ${quote.name}</p>
          <p><strong>Email:</strong> ${quote.email || 'Not provided'}</p>
          <p><strong>Phone:</strong> <a href="https://wa.me/27${cleanPhone}" style="color:#0B6CB0">${quote.phone}</a></p>
          <p><strong>Service:</strong> <strong style="color:#0B6CB0">${quote.service}</strong></p>
          <p><strong>Message:</strong> ${quote.message || 'No message'}</p>
          <p style="color:#6B7280;font-size:13px">Received: ${new Date(quote.date).toLocaleString('en-ZA')}</p>
          <a href="https://wa.me/27${cleanPhone}?text=${encodeURIComponent('Hi '+quote.name+'! This is Zukisa from Somzana Innovations. I saw your quote request for '+quote.service+'. Let me help you...')}" style="display:block;background:#25D366;color:#000;text-align:center;padding:14px;border-radius:100px;text-decoration:none;font-weight:800;margin-top:16px">Reply on WhatsApp Now →</a>
          <a href="tel:${quote.phone}" style="display:block;background:linear-gradient(90deg,#0A0A5C,#0B6CB0);color:#fff;text-align:center;padding:14px;border-radius:100px;text-decoration:none;font-weight:800;margin-top:10px">Call ${quote.name}</a>
        </div>
        <div style="background:#F5F7FB;padding:14px;text-align:center;font-size:12px;color:#6B7280">Somzana Innovations (Pty) Ltd | Flagstaff 4810, Eastern Cape</div>
      </div>`,
    text: `NEW QUOTE - Somzana Innovations\nName: ${quote.name}\nEmail: ${quote.email}\nPhone: ${quote.phone}\nService: ${quote.service}\nMessage: ${quote.message}`
  };
  await transporter.sendMail(mailOptions);
}
app.get('/api/health',(req,res)=>res.json({status:'ok',company:'Somzana Innovations'}));
app.post('/api/quote', async (req,res)=>{
  const {name,email,phone,service,budget,message,date}=req.body;
  if(!name||!phone||!service) return res.status(400).json({success:false,ok:false,error:'Name, phone and service are required'});
  if(phone.replace(/\D/g,'').length<10) return res.status(400).json({success:false,ok:false,error:'Please enter a valid phone number'});
  const newQuote={id:Date.now(),name,email:email||'',phone,service,budget:budget||'',message:message||'',date:date||new Date().toISOString(),status:'new',emailSent:false};
  const file=path.join(__dirname,'quotes.json');
  let quotes=[]; try{quotes=JSON.parse(fs.readFileSync(file,'utf8'))}catch(e){quotes=[]}
  quotes.push(newQuote); fs.writeFileSync(file,JSON.stringify(quotes,null,2));
  try{ await sendQuoteEmail(newQuote); newQuote.emailSent=true; const idx=quotes.findIndex(q=>q.id===newQuote.id); if(idx!==-1){quotes[idx].emailSent=true; fs.writeFileSync(file,JSON.stringify(quotes,null,2));} }catch(e){ console.log('⚠️ Email failed, but quote saved:',e.message); }
  res.json({success:true,ok:true,message:'Quote received',id:newQuote.id});
});
app.get('/api/quotes',checkAdmin,(req,res)=>{ const file=path.join(__dirname,'quotes.json'); try{const q=JSON.parse(fs.readFileSync(file,'utf8')); res.json({count:q.length,quotes:q});}catch(e){res.json({count:0,quotes:[]});} });
app.patch('/api/quotes/:id',checkAdmin,(req,res)=>{ const id=Number(req.params.id); const {status}=req.body; const file=path.join(__dirname,'quotes.json'); let quotes=[]; try{quotes=JSON.parse(fs.readFileSync(file,'utf8'))}catch(e){} const idx=quotes.findIndex(q=>q.id===id); if(idx===-1) return res.status(404).json({success:false,ok:false,error:'Not found'}); quotes[idx].status=status; quotes[idx].updatedAt=new Date().toISOString(); fs.writeFileSync(file,JSON.stringify(quotes,null,2)); res.json({success:true,ok:true,quote:quotes[idx]}); });
app.delete('/api/quotes/:id',checkAdmin,(req,res)=>{ const id=Number(req.params.id); const file=path.join(__dirname,'quotes.json'); let quotes=[]; try{quotes=JSON.parse(fs.readFileSync(file,'utf8'))}catch(e){} quotes=quotes.filter(q=>q.id!==id); fs.writeFileSync(file,JSON.stringify(quotes,null,2)); res.json({success:true,ok:true}); });
app.get('/api/test-email', async (req,res)=>{ try{ await sendQuoteEmail({name:'Test Client',email:'test@test.com',phone:'0730896475',service:'Website',message:'Test email from Somzana Innovations.',date:new Date().toISOString()}); res.json({success:true,ok:true,message:'Test email sent!'});}catch(e){res.status(500).json({success:false,ok:false,error:e.message});} });
app.listen(PORT,()=>console.log(`✅ Somzana Innovations running on http://localhost:${PORT}`));
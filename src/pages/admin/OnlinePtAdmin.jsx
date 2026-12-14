import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { onlinePTRequest as request, money, ist } from '../../api/onlinePT.api.js';
import { Header, Metrics, Status, Notice, Empty, SearchBox } from '../../components/onlinePT/OnlinePTUI.jsx';

const root = '/admin/online-pt';
const tabs = [['plans','Packages'],['subscriptions','Online members'],['sessions','Sessions'],['payments','Payments'],['referrals','Referrals']];
const blank = { title:'', description:'', price:'', sessions:12, duration:30, validityDays:30, enabled:false };
const matches = (query, ...values) => values.some(v => String(v ?? '').toLowerCase().includes(query.trim().toLowerCase()));

export default function OnlinePTAdmin() {
  const [params,setParams] = useSearchParams();
  const tab = tabs.some(([key]) => key === params.get('tab')) ? params.get('tab') : 'plans';
  const [data,setData] = useState(null), [loading,setLoading] = useState(true), [busy,setBusy] = useState(false), [error,setError] = useState('');
  const [form,setForm] = useState(blank), [editing,setEditing] = useState(null), [policy,setPolicy] = useState(null), [assigned,setAssigned] = useState({}), [orders,setOrders] = useState({}), [search,setSearch] = useState('');
  const lock = useRef(false);
  const load = useCallback(async () => {
    const next = await request(root);
    setData(next);
    setPolicy({ enabled:next.policy.enabled, referrerReward:next.policy.referrerReward/100, friendReward:next.policy.friendReward/100 });
  }, []);
  useEffect(() => { load().catch(e => setError(e.message)).finally(() => setLoading(false)); }, [load]);
  async function act(fn, success) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try { await fn(); if (success) toast.success(success); await load(); }
    catch(e) { setError(e.message); }
    finally { lock.current = false; setBusy(false); }
  }
  const field = (key,value) => setForm(f => ({...f,[key]:value}));
  function resetForm() { setForm(blank); setEditing(null); }
  const refresh = () => act(async () => {});
  function decide(r,decision) {
    const prompts = {approved:'Confirm that the first purchase is eligible and the refund window has passed. Approve both credits?',rejected:'Reject both referral rewards?',revoked:'Revoke both rewards? This requires sufficient unspent credit balances.'};
    if (window.confirm(prompts[decision])) act(() => request(`${root}/referrals/${r._id}/decision`,'POST',{decision}), 'Referral updated');
  }
  const rows = data ? (data[tab] || []).filter(r => matches(search,r.title,r.user?.username,r.user?.email,r.trainer?.fullName,r.status,r.snapshot?.title,r.referrer?.username,r.friend?.username,r.receipt,r.orderId,r.paymentId)) : [];
  // The API calls its packages "plans" and payments "purchases".
  const records = tab === 'payments' && data ? data.purchases.filter(r => matches(search,r.user?.username,r.snapshot?.title,r.status,r.receipt,r.orderId,r.paymentId)) : rows;
  return <div className="agpt">
    <Header role="Management" title="Online personal training" subtitle="Manage coaching packages, members, sessions, payments and referral rewards." onRefresh={refresh} busy={busy || loading} />
    <Notice error={error} loading={loading} data={data}/>
    {data && <>
      <Metrics items={[["Published packages",data.plans.filter(p=>p.enabled).length],["Awaiting trainer",data.subscriptions.filter(s=>s.status==='awaiting_trainer').length],["Referral reviews",data.referrals.filter(r=>r.status==='pending').length],["Recent paid packages",data.purchases.filter(p=>p.status==='paid').length]]}/>
      <nav className="agpt-tabs" aria-label="Online PT management sections">{tabs.map(([key,label]) => <button type="button" key={key} aria-pressed={tab===key} onClick={()=>{setParams({tab:key});setSearch('');}}>{label}</button>)}</nav>
      <p className="agpt-muted text-xs">Counts reflect the records returned by the backend, not necessarily lifetime totals.</p>
      {tab==='plans' && <section className="agpt-panel">
        <h2>{editing?'Edit':'Create'} coaching package</h2>
        <form onSubmit={e=>{e.preventDefault();act(async()=>{await request(root+'/plans'+(editing?'/'+editing:''),editing?'PUT':'POST',{...form,price:Math.round(Number(form.price)*100),sessions:Number(form.sessions),duration:Number(form.duration),validityDays:Number(form.validityDays)});resetForm();},'Package saved');}}>
          <div className="agpt-form">
            <label className="agpt-field">Package name<input required maxLength={80} value={form.title} onChange={e=>field('title',e.target.value)}/></label>
            <label className="agpt-field">Price (₹)<input required type="number" min="1" max="100000" step="0.01" value={form.price} onChange={e=>field('price',e.target.value)}/></label>
            <label className="agpt-field">Sessions<input required type="number" min="1" max="120" value={form.sessions} onChange={e=>field('sessions',e.target.value)}/></label>
            <label className="agpt-field">Minutes per session<input required type="number" min="15" max="90" value={form.duration} onChange={e=>field('duration',e.target.value)}/></label>
            <label className="agpt-field">Validity in days<input required type="number" min="1" max="365" value={form.validityDays} onChange={e=>field('validityDays',e.target.value)}/></label>
            <label className="agpt-field">Description<textarea maxLength={600} value={form.description} onChange={e=>field('description',e.target.value)}/></label>
            <label className="agpt-check"><input type="checkbox" checked={form.enabled} onChange={e=>field('enabled',e.target.checked)}/> Publish in mobile app</label>
          </div><div className="agpt-actions"><button className="agpt-button" disabled={busy}>Save package</button><button type="button" className="agpt-button agpt-secondary" onClick={resetForm}>Reset</button></div>
        </form>
      </section>}
      {tab==='referrals' && policy && <section className="agpt-panel"><h2>Referral reward policy</h2><p className="agpt-muted">Both rewards are non-withdrawable coaching credits, issued after the friend's first captured payment and admin approval.</p><form onSubmit={e=>{e.preventDefault();act(()=>request(root+'/referral-policy','PUT',{enabled:policy.enabled,referrerReward:Math.round(Number(policy.referrerReward)*100),friendReward:Math.round(Number(policy.friendReward)*100)}),'Policy saved');}}><div className="agpt-form">
        <label className="agpt-check"><input type="checkbox" checked={policy.enabled} onChange={e=>setPolicy(p=>({...p,enabled:e.target.checked}))}/> Enable new referrals</label>
        <label className="agpt-field">Referrer credit (₹)<input type="number" min="0" max="1000" step="0.01" required value={policy.referrerReward} onChange={e=>setPolicy(p=>({...p,referrerReward:e.target.value}))}/></label>
        <label className="agpt-field">Friend credit (₹)<input type="number" min="0" max="1000" step="0.01" required value={policy.friendReward} onChange={e=>setPolicy(p=>({...p,friendReward:e.target.value}))}/></label>
      </div><button className="agpt-button" disabled={busy}>Save reward policy</button></form></section>}
      <section className="agpt-panel">
        <div className="agpt-section-head"><h2>{tabs.find(([key])=>key===tab)?.[1]} · {records.length}</h2><SearchBox value={search} onChange={setSearch}/></div>
        {tab==='payments' && <p className="agpt-muted">Only captured payments enter the existing transaction ledger. Reconcile unresolved orders against Razorpay.</p>}
        {records.length===0 && <Empty>{search?'No matching records.':'No records yet.'}</Empty>}
        {tab==='plans' && <div className="agpt-grid">{records.map(p=><article className="agpt-card" key={p._id}><div className="agpt-actions"><Status value={p.enabled?'active':'draft'}/></div><h3>{p.title}</h3><div className="agpt-card-price">{money(p.price)}</div><p>{p.sessions} sessions · {p.duration} min · {p.validityDays} days</p><p className="agpt-muted">{p.description}</p><button className="agpt-button agpt-secondary" onClick={()=>{setEditing(p._id);setForm({title:p.title,description:p.description||'',price:p.price/100,sessions:p.sessions,duration:p.duration,validityDays:p.validityDays,enabled:p.enabled});window.scrollTo({top:0,behavior:'smooth'});}}>Edit package</button></article>)}</div>}
        {tab==='subscriptions' && records.map(s=><article className="agpt-row" key={s._id}><div><strong>{s.user?.username||'Member'} · {s.title}</strong><small>{s.user?.email}</small><small>{s.remaining}/{s.sessions} unbooked · Until {ist(s.endAt)}</small><small>Coach: {s.trainer?.fullName||'Unassigned'}</small></div><div className="agpt-actions"><Status value={s.status}/>{s.status==='awaiting_trainer' && <><select className="agpt-input" aria-label="Assign trainer" value={assigned[s._id]||''} onChange={e=>setAssigned(v=>({...v,[s._id]:e.target.value}))}><option value="">Select trainer</option>{data.trainers.map(t=><option key={t._id} value={t._id}>{t.fullName}</option>)}</select><button className="agpt-button" disabled={busy||!assigned[s._id]} onClick={()=>act(()=>request(`${root}/subscriptions/${s._id}/assign`,'POST',{trainer:assigned[s._id]}),'Trainer assigned')}>Assign</button></>}</div></article>)}
        {tab==='referrals' && records.map(r=><article className="agpt-row" key={r._id}><div><strong>{r.referrer?.username||'Referrer'} → {r.friend?.username||'Friend'}</strong><small>{money(r.referrerReward)} referrer · {money(r.friendReward)} friend</small></div><div className="agpt-actions"><Status value={r.status}/>{r.status==='pending' && <><button className="agpt-button" disabled={busy} onClick={()=>decide(r,'approved')}>Approve</button><button className="agpt-button agpt-secondary" disabled={busy} onClick={()=>decide(r,'rejected')}>Reject</button></>}{r.status==='approved' && <button className="agpt-button agpt-secondary" disabled={busy} onClick={()=>decide(r,'revoked')}>Revoke credits</button>}</div></article>)}
        {tab==='payments' && records.map(p=><article className="agpt-row" key={p._id}><div><strong>{p.user?.username||'Member'} · {p.snapshot?.title}</strong><small>Cash {money(p.amount)} · Credit {money(p.credit)} · {p.receipt}</small><small>{p.orderId||'Order not linked'} · {p.paymentId||'Payment not linked'}</small></div><div className="agpt-actions"><Status value={p.status}/>{['pending','review'].includes(p.status)&&<>{!p.orderId&&<input className="agpt-input" aria-label="Original order ID" placeholder="Original order ID" value={orders[p._id]||''} onChange={e=>setOrders(v=>({...v,[p._id]:e.target.value}))}/>}<button className="agpt-button" disabled={busy||(!p.orderId&&!orders[p._id]?.trim())} onClick={()=>act(()=>request(`${root}/purchases/${p._id}/reconcile`,'POST',{orderId:orders[p._id]}),'Reconciliation requested')}>Reconcile</button></>}</div></article>)}
        {tab==='sessions' && records.map(s=><article className="agpt-row" key={s._id}><div><strong>{s.title} · {s.user?.username||'Member'} / {s.trainer?.fullName||'Trainer'}</strong><small>{ist(s.startAt)} – {ist(s.endAt)}</small><small>Member access: {ist(s.memberAccessAt)} · Trainer access: {ist(s.trainerAccessAt)}</small>{s.notes&&<small>{s.notes}</small>}</div><div className="agpt-actions"><Status value={s.status}/>{s.status==='review'&&<button className="agpt-button" disabled={busy} onClick={()=>{if(window.confirm('Restore one session credit to this member?'))act(()=>request(`${root}/sessions/${s._id}/restore-credit`,'POST',{}),'Session credit restored');}}>Restore credit</button>}</div></article>)}
        {tab==='sessions' && <p className="agpt-disclaimer">Access timestamps indicate token issuance, not independently verified video attendance.</p>}
      </section>
    </>}
  </div>;
}

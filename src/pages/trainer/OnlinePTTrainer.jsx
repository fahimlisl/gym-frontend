import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Video, CalendarDays } from 'lucide-react';
import { StreamVideoClient, StreamVideo, StreamCall, StreamTheme, SpeakerLayout, CallControls } from '@stream-io/video-react-sdk';
import '@stream-io/video-react-sdk/dist/css/styles.css';
import { onlinePTRequest as request, ist } from '../../api/onlinePT.api.js';
import { Header, Metrics, Status, Notice, Empty, SearchBox } from '../../components/onlinePT/OnlinePTUI.jsx';

const root='/trainer/online-pt';
const pathFor=(id,action)=>`${root}/sessions/${id}/${action}`;
const canStart=(s,now)=>['scheduled','starting','live'].includes(s.status)&&now>=+new Date(s.startAt)-300000&&now<+new Date(s.endAt);
const localDate = date => { const d=new Date(date);return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16); };

function VideoRoom({ session, onExit, onStarted }) {
  const [room,setRoom]=useState(null),[error,setError]=useState('');
  useEffect(()=>{
    let disposed=false, client, call, joining;
    const clean=async()=>{
      try { await call?.leave(); } catch { /* already left */ }
      try { await client?.disconnectUser(); } catch { /* already disconnected */ }
    };
    // Deferring the request avoids a duplicate start from React StrictMode's effect probe.
    joining=Promise.resolve().then(async()=>{
      if(disposed)return;
      try {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new Error('Camera and microphone require HTTPS or a supported localhost origin.');
        const access=await request(pathFor(session._id,'start'),'POST');
        if(disposed)return;
        onStarted();
        client=new StreamVideoClient({apiKey:access.apiKey,user:{id:access.userId},tokenProvider:async()=>{
          const next=await request(pathFor(session._id,'join'),'POST');return next.token;
        }});
        call=client.call(access.callType,access.callId);
        await call.join({create:false});
        if(!disposed)setRoom({client,call});
      } catch(e) { await clean(); if(!disposed)setError(e.message||'Could not join the call'); }
    });
    return()=>{disposed=true;void joining.finally(clean);};
  },[session._id,onStarted]);
  return <section className="agpt-panel">
    <div className="agpt-call-head"><div><div className="agpt-eyebrow"><Video size={16}/> PRIVATE COACHING ROOM</div><h2 className="mt-2">{session.title} · {session.user?.username||'Member'}</h2><small>{ist(session.startAt)} — {ist(session.endAt)}</small></div><button className="agpt-button agpt-secondary" onClick={onExit}>Leave room</button></div>
    {error?<div className="agpt-error" role="alert">{error}<p>Check browser permissions and connection, then leave and try again.</p></div>:!room?<Empty>Connecting to your private session…</Empty>:<StreamVideo client={room.client}><StreamCall call={room.call}><StreamTheme><div className="agpt-call-stage"><SpeakerLayout participantsBarPosition="right"/></div><CallControls onLeave={err=>{if(err)setError(err.message);else onExit();}}/></StreamTheme></StreamCall></StreamVideo>}
    <p className="agpt-disclaimer">Leaving your room is not the same as marking the coaching session completed. Use the completion action below after training has been delivered.</p>
  </section>;
}

export default function OnlinePTTrainer() {
  const [data,setData]=useState(null),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const [sub,setSub]=useState(''),[date,setDate]=useState(''),[title,setTitle]=useState('Personal training'),[room,setRoom]=useState(null),[notes,setNotes]=useState({}),[search,setSearch]=useState(''),[tab,setTab]=useState('upcoming'),[now,setNow]=useState(Date.now());
  const lock=useRef(false);
  const load=useCallback(async()=>setData(await request(root)),[]);
  useEffect(()=>{load().catch(e=>setError(e.message)).finally(()=>setLoading(false));},[load]);
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),5000);return()=>clearInterval(timer);},[]);
  async function act(fn,message){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn();if(message)toast.success(message);await load();}catch(e){setError(e.message);}finally{lock.current=false;setBusy(false);}}
  const refreshAfterStart=useCallback(()=>{void load().catch(e=>setError(e.message));},[load]);
  const exit=()=>{setRoom(null);refreshAfterStart();};
  const sessions=data?.sessions||[];
  const open=sessions.filter(s=>['scheduled','starting','live','ending'].includes(s.status));
  const history=sessions.filter(s=>!['scheduled','starting','live','ending'].includes(s.status));
  const shown=(tab==='upcoming'?[...open].sort((a,b)=>+new Date(a.startAt)-+new Date(b.startAt)):history).filter(s=>[s.title,s.user?.username,s.status].some(v=>String(v||'').toLowerCase().includes(search.trim().toLowerCase())));
  return <div className="agpt">
    <Header role="Trainer" title="Your coaching studio" subtitle="Your online clients, schedule and private one-to-one video sessions." onRefresh={()=>act(async()=>{})} busy={busy||loading}/>
    <Notice error={error} loading={loading} data={data}/>
    {room&&<VideoRoom key={room._id} session={room} onExit={exit} onStarted={refreshAfterStart}/>}
    {data&&<>
      <Metrics items={[["Active packages",data.subscriptions.length],["Upcoming / live",open.length],["Unbooked sessions",data.subscriptions.reduce((sum,s)=>sum+s.remaining,0)],["Recent completed",history.filter(s=>s.status==='completed').length]]}/>
      <section className="agpt-panel"><h2>Schedule a session</h2><p className="agpt-muted">Select an assigned package. A booking reserves one session credit; the backend validates overlapping sessions and package validity.</p>
        <form onSubmit={e=>{e.preventDefault();act(async()=>{await request(root+'/sessions','POST',{subscription:sub,startAt:new Date(date).toISOString(),title});setDate('');setSub('');},'Session scheduled');}}><div className="agpt-form">
          <label className="agpt-field">Member and package<select required value={sub} onChange={e=>setSub(e.target.value)}><option value="">Choose package</option>{data.subscriptions.filter(s=>s.remaining>0).map(s=><option key={s._id} value={s._id}>{s.user?.username||'Member'} · {s.title} ({s.remaining} unbooked)</option>)}</select></label>
          <label className="agpt-field">Date & time ({Intl.DateTimeFormat().resolvedOptions().timeZone})<input required type="datetime-local" min={localDate(now)} value={date} onChange={e=>setDate(e.target.value)}/></label>
          <label className="agpt-field">Session title<input maxLength={100} required value={title} onChange={e=>setTitle(e.target.value)}/></label>
        </div><button className="agpt-button" disabled={busy||!!room||!data.subscriptions.some(s=>s.remaining>0)}><CalendarDays size={16}/> Schedule session</button></form>
      </section>
      <section className="agpt-panel"><h2>Assigned online members</h2>{!data.subscriptions.length&&<Empty>No active online packages assigned yet.</Empty>}<div className="agpt-grid">{data.subscriptions.map(s=><article className="agpt-card" key={s._id}><h3>{s.user?.username||'Member'}</h3><p>{s.title}</p><small>{s.remaining}/{s.sessions} unbooked · {s.duration} minutes per session</small><small>Valid until {ist(s.endAt)}</small><button className="agpt-button agpt-secondary" disabled={!s.remaining||!!room} onClick={()=>{setSub(s._id);window.scrollTo({top:0,behavior:'smooth'});}}>Book session</button></article>)}</div></section>
      <section className="agpt-panel"><div className="agpt-section-head"><h2>Training sessions</h2><SearchBox value={search} onChange={setSearch}/></div><nav className="agpt-tabs" aria-label="Session history filter"><button type="button" aria-pressed={tab==='upcoming'} onClick={()=>setTab('upcoming')}>Upcoming / live</button><button type="button" aria-pressed={tab==='history'} onClick={()=>setTab('history')}>History / review</button></nav>
        {!shown.length&&<Empty>No matching sessions.</Empty>}
        {shown.map(s=><article className="agpt-row" key={s._id}><div><strong>{s.title} · {s.user?.username||'Member'}</strong><small>{ist(s.startAt)} · ends {ist(s.endAt)}</small><small>Member access token: {s.memberAccessAt?'Issued':'Not issued'}</small>{s.notes&&<small>{s.notes}</small>}</div><div className="agpt-actions"><Status value={s.status}/>
          {['scheduled','starting','live'].includes(s.status)&&<button className="agpt-button" disabled={busy||!!room||!canStart(s,now)} onClick={()=>setRoom(s)}><Video size={16}/>{s.status==='live'?'Rejoin':'Start / join'}</button>}
          {s.status==='scheduled'&&<button className="agpt-button agpt-secondary" disabled={busy||!!room} onClick={()=>{if(window.confirm('Cancel this session and return its credit?'))act(()=>request(pathFor(s._id,'cancel'),'POST',{}),'Session cancelled');}}>Cancel</button>}
          {['live','ending','review'].includes(s.status)&&<><input className="agpt-input" aria-label="Coaching notes" placeholder="Coaching notes (optional)" maxLength={500} value={notes[s._id]||''} onChange={e=>setNotes(v=>({...v,[s._id]:e.target.value}))}/><button className="agpt-button" disabled={busy|| (!!room&&room._id!==s._id)} onClick={()=>{if(window.confirm('Confirm that the member attended and coaching was delivered. Completing ends the call for everyone.'))act(async()=>{await request(pathFor(s._id,'complete'),'POST',{attended:true,notes:notes[s._id]||''});setRoom(null);},'Session completed');}}>Mark completed</button></>}
        </div></article>)}
        <p className="agpt-disclaimer">Join opens five minutes before the session and closes at its scheduled end. Completion is your attendance attestation, not an automatic video attendance record.</p>
      </section>
    </>}
  </div>;
}

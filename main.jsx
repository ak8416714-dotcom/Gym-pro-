import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import {
  Activity, Users, Wallet, CalendarCheck, Dumbbell, LayoutDashboard,
  LogOut, Plus, Search, Pencil, Trash2, Check, X, Menu, RefreshCw,
  UserRound, Mail, Lock, Phone, ClipboardList, TrendingUp
} from 'lucide-react';
import './styles.css';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
const today = new Date().toISOString().slice(0, 10);
const monthNow = today.slice(0, 7);
const money = n => `Rs. ${Number(n || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 })}`;
const getWhatsAppReminderUrl = m => {
  let ph = String(m.phone || '').replace(/\D/g, '');
  if (!ph) return null;
  if (ph.startsWith('0')) ph = '92' + ph.slice(1);
  else if (!ph.startsWith('92')) ph = '92' + ph;
  return `https://wa.me/${ph}?text=${encodeURIComponent(`Assalam-o-Alaikum ${m.full_name}, aapki ${m.membership_type} fee (${money(m.monthly_fee)}) due hai.`)}`;
};
function App() {
  const [session, setSession] = useState(null);
  const [authMode, setAuthMode] = useState('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [section, setSection] = useState('dashboard');
  const [members, setMembers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [memberModal, setMemberModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [memberForm, setMemberForm] = useState(emptyMember());
  const [paymentForm, setPaymentForm] = useState({ member_id: '', amount: '', paid_on: today, month_for: monthNow, note: '' });
  const [planForm, setPlanForm] = useState({ member_id: '', title: '', details: '' });
  const [mobileNav, setMobileNav] = useState(false);

  function emptyMember() {
    return { full_name: '', phone: '', email: '', membership_type: 'Monthly', monthly_fee: '', joined_on: today, status: 'Active' };
  }

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (session) loadAll(); }, [session]);

  async function authenticate(e) {
    e.preventDefault(); setAuthBusy(true); setAuthError('');
    try {
      if (authMode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email: authEmail, password: authPassword,
          options: { data: { full_name: authName } }
        });
        if (error) throw error;
        setAuthError('Account created. If email confirmation is enabled, verify your email, then sign in.');
        setAuthMode('login');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: authEmail, password: authPassword });
        if (error) throw error;
      }
    } catch (err) { setAuthError(err.message || 'Authentication failed.'); }
    finally { setAuthBusy(false); }
  }

  async function loadAll() {
    setLoading(true); setNotice('');
    const tables = ['gym_members', 'gym_payments', 'gym_attendance', 'gym_workout_plans'];
    const results = await Promise.all(tables.map(t => supabase.from(t).select('*').order('created_at', { ascending: false })));
    const err = results.find(r => r.error)?.error;
    if (err) setNotice(err.message.includes('does not exist') ? 'Database tables missing. Run supabase.sql in Supabase SQL Editor.' : err.message);
    setMembers(results[0].data || []); setPayments(results[1].data || []);
    setAttendance(results[2].data || []); setPlans(results[3].data || []);
    setLoading(false);
  }

  async function saveMember(e) {
    e.preventDefault();
    const payload = { ...memberForm, monthly_fee: Number(memberForm.monthly_fee || 0), owner_id: session.user.id };
    const query = editing
      ? supabase.from('gym_members').update(payload).eq('id', editing.id)
      : supabase.from('gym_members').insert(payload);
    const { error } = await query;
    if (error) return setNotice(error.message);
    setMemberModal(false); setEditing(null); setMemberForm(emptyMember()); setNotice('Member saved successfully.'); loadAll();
  }

  function openEdit(member) {
    setEditing(member); setMemberForm({ ...member, monthly_fee: String(member.monthly_fee) }); setMemberModal(true);
  }

  async function deleteMember(member) {
    if (!confirm(`Delete ${member.full_name}? Their payments, attendance and linked plans will also be deleted.`)) return;
    const { error } = await supabase.from('gym_members').delete().eq('id', member.id);
    if (error) setNotice(error.message); else { setNotice('Member deleted.'); loadAll(); }
  }

  async function addPayment(e) {
    e.preventDefault();
    if (!paymentForm.member_id) return setNotice('Please select a member.');
    const { error } = await supabase.from('gym_payments').insert({
      ...paymentForm, amount: Number(paymentForm.amount), owner_id: session.user.id
    });
    if (error) setNotice(error.message);
    else { setPaymentForm({ member_id: '', amount: '', paid_on: today, month_for: monthNow, note: '' }); setNotice('Payment recorded.'); loadAll(); }
  }

  async function markAttendance(memberId) {
    const { error } = await supabase.from('gym_attendance').insert({
      member_id: memberId, attendance_date: today, owner_id: session.user.id
    });
    if (error) setNotice(error.code === '23505' ? 'Attendance already marked for today.' : error.message);
    else { setNotice('Attendance marked.'); loadAll(); }
  }

  async function savePlan(e) {
    e.preventDefault();
    const { error } = await supabase.from('gym_workout_plans').insert({
      ...planForm, member_id: planForm.member_id || null, owner_id: session.user.id
    });
    if (error) setNotice(error.message);
    else { setPlanForm({ member_id: '', title: '', details: '' }); setNotice('Workout plan created.'); loadAll(); }
  }

  async function deletePlan(id) {
    const { error } = await supabase.from('gym_workout_plans').delete().eq('id', id);
    if (error) setNotice(error.message); else loadAll();
  }

  async function signOut() { await supabase.auth.signOut(); }

  const revenue = useMemo(() => payments.filter(p => p.month_for === monthNow).reduce((sum, p) => sum + Number(p.amount), 0), [payments]);
  const todayAttendance = attendance.filter(a => a.attendance_date === today).length;
  const activeMembers = members.filter(m => m.status === 'Active').length;
  const filteredMembers = members.filter(m => `${m.full_name} ${m.phone || ''} ${m.email || ''}`.toLowerCase().includes(search.toLowerCase()));
  const memberName = id => members.find(m => m.id === id)?.full_name || 'Deleted member';

  if (!supabase) return <SetupScreen />;
  if (!session) return <AuthScreen {...{ authMode, setAuthMode, authEmail, setAuthEmail, authPassword, setAuthPassword, authName, setAuthName, authBusy, authError, authenticate }} />;

  const nav = [
    ['dashboard', 'Dashboard', LayoutDashboard], ['members', 'Members', Users],
    ['payments', 'Payments', Wallet], ['attendance', 'Attendance', CalendarCheck],
    ['workouts', 'Workout plans', Dumbbell]
  ];

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'open' : ''}`}>
      <div className="brand"><span className="brand-mark"><Activity size={21}/></span><span>GYM <b>PRO</b></span></div>
      <div className="side-label">WORKSPACE</div>
      <nav>{nav.map(([id, label, Icon]) => <button key={id} className={`nav-item ${section === id ? 'active' : ''}`} onClick={() => { setSection(id); setMobileNav(false); }}><Icon size={18}/>{label}</button>)}</nav>
      <div className="sidebar-bottom"><div className="admin-chip"><span className="avatar">{(session.user.email || 'A')[0].toUpperCase()}</span><span className="admin-email">{session.user.email}</span></div><button className="nav-item logout" onClick={signOut}><LogOut size={18}/>Sign out</button></div>
    </aside>

    <main className="main-area">
      <header className="topbar"><button className="icon-btn mobile-menu" onClick={() => setMobileNav(!mobileNav)}><Menu/></button><div><div className="eyebrow">GYM MANAGEMENT</div><h1>{nav.find(n => n[0] === section)?.[1]}</h1></div><div className="top-actions"><span className="live-dot"/> <span className="today-label">{new Date().toLocaleDateString('en-PK', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span><button className="icon-btn" onClick={loadAll} title="Refresh"><RefreshCw size={17}/></button></div></header>
      <div className="content">
        {notice && <div className="notice"><span>{notice}</span><button onClick={() => setNotice('')}><X size={16}/></button></div>}
        {loading && <div className="loading-line">Refreshing gym data…</div>}
        {section === 'dashboard' && <Dashboard {...{ members, activeMembers, revenue, todayAttendance, payments, plans, memberName, setSection }}/>}
        {section === 'members' && <MembersView {...{ filteredMembers, search, setSearch, openEdit, deleteMember, setMemberForm, setEditing, setMemberModal }}/>}
        {section === 'payments' && <PaymentsView {...{ members, payments, paymentForm, setPaymentForm, addPayment, memberName }}/>}
        {section === 'attendance' && <AttendanceView {...{ members, attendance, markAttendance }}/>}
        {section === 'workouts' && <WorkoutsView {...{ members, plans, planForm, setPlanForm, savePlan, deletePlan, memberName }}/>}
      </div>
      {memberModal && <MemberModal {...{ memberForm, setMemberForm, editing, saveMember, close: () => { setMemberModal(false); setEditing(null); setMemberForm(emptyMember()); } }}/>}
    </main>
  </div>;
}

function SetupScreen() {
  return <div className="center-screen"><div className="auth-card"><div className="brand centered"><span className="brand-mark"><Activity/></span>GYM <b>PRO</b></div><h1>Connect your gym workspace</h1><p className="muted">Add your Supabase project details to start using GYM PRO.</p><ol className="setup-list"><li>Create a project at <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">supabase.com</a>.</li><li>Copy <b>Project URL</b> and the public <b>anon/publishable key</b>.</li><li>Create a <code>.env</code> file using <code>.env.example</code> and paste the two values.</li><li>Run <code>supabase.sql</code> in Supabase SQL Editor.</li><li>Restart the app with <code>npm run dev</code>.</li></ol><div className="security-note">Use only the public anon/publishable key in this browser app. Never use your service-role secret key.</div></div></div>;
}

function AuthScreen(p) {
  return <div className="center-screen"><form className="auth-card" onSubmit={p.authenticate}><div className="brand centered"><span className="brand-mark"><Activity/></span>GYM <b>PRO</b></div><div className="eyebrow center">YOUR GYM. YOUR BUSINESS.</div><h1>{p.authMode === 'login' ? 'Welcome back' : 'Create admin account'}</h1><p className="muted center">{p.authMode === 'login' ? 'Sign in to manage your gym.' : 'Set up your private gym workspace.'}</p>
    {p.authMode === 'signup' && <label>Full name<div className="input-wrap"><UserRound size={17}/><input required value={p.authName} onChange={e => p.setAuthName(e.target.value)} placeholder="Your name"/></div></label>}
    <label>Email address<div className="input-wrap"><Mail size={17}/><input type="email" required value={p.authEmail} onChange={e => p.setAuthEmail(e.target.value)} placeholder="admin@example.com"/></div></label>
    <label>Password<div className="input-wrap"><Lock size={17}/><input type="password" required minLength={6} value={p.authPassword} onChange={e => p.setAuthPassword(e.target.value)} placeholder="At least 6 characters"/></div></label>
    {p.authError && <div className="auth-message">{p.authError}</div>}
    <button className="primary-btn full" disabled={p.authBusy}>{p.authBusy ? 'Please wait…' : p.authMode === 'login' ? 'Sign in' : 'Create account'}</button>
    <p className="switch-auth">{p.authMode === 'login' ? "Don't have an account?" : 'Already registered?'} <button type="button" onClick={() => { p.setAuthMode(p.authMode === 'login' ? 'signup' : 'login'); }}>{p.authMode === 'login' ? 'Create account' : 'Sign in'}</button></p>
  </form></div>;
}

function Dashboard(p) {
  const recent = [...p.payments].slice(0, 5);
  return <><div className="welcome-row"><div><h2>Good work. Let's grow your gym.</h2><p className="muted">Here is what's happening at your gym today.</p></div><span className="status-pill"><span className="live-dot"/> SYSTEM ACTIVE</span></div>
    <div className="stats-grid">
      <Stat icon={Users} label="Total members" value={p.members.length} hint={`${p.activeMembers} active members`}/>
      <Stat icon={Wallet} label="Revenue this month" value={money(p.revenue)} hint="Payments recorded this month"/>
      <Stat icon={CalendarCheck} label="Today's attendance" value={p.todayAttendance} hint="Members checked in today"/>
      <Stat icon={Dumbbell} label="Workout plans" value={p.plans.length} hint="Plans created"/>
    </div>
    <div className="dashboard-grid"><section className="panel"><div className="panel-heading"><div><h3>Recent payments</h3><p className="muted small">Latest membership payments</p></div><button className="text-btn" onClick={() => p.setSection('payments')}>View all</button></div>
      {recent.length ? <div className="table-wrap"><table><thead><tr><th>MEMBER</th><th>DATE</th><th>AMOUNT</th></tr></thead><tbody>{recent.map(x => <tr key={x.id}><td>{p.memberName(x.member_id)}</td><td>{x.paid_on}</td><td className="amount">{money(x.amount)}</td></tr>)}</tbody></table></div> : <Empty icon={Wallet} text="No payments recorded yet."/>}</section>
      <section className="panel quick-panel"><div className="panel-heading"><div><h3>Quick actions</h3><p className="muted small">Manage your daily operations</p></div></div><button className="quick-action" onClick={() => p.setSection('members')}><span><Users/></span><div><b>Manage members</b><small>Add or update gym members</small></div><span className="arrow">↗</span></button><button className="quick-action" onClick={() => p.setSection('attendance')}><span><CalendarCheck/></span><div><b>Mark attendance</b><small>Record today's check-ins</small></div><span className="arrow">↗</span></button><button className="quick-action" onClick={() => p.setSection('workouts')}><span><Dumbbell/></span><div><b>Create workout plan</b><small>Assign training programs</small></div><span className="arrow">↗</span></button></section></div>
  </>;
}

function Stat({ icon: Icon, label, value, hint }) { return <div className="stat-card"><div className="stat-top"><span>{label}</span><span className="stat-icon"><Icon size={19}/></span></div><div className="stat-value">{value}</div><div className="stat-hint"><TrendingUp size={13}/>{hint}</div></div>; }
function Empty({ icon: Icon, text }) { return <div className="empty"><Icon size={25}/><p>{text}</p></div>; }

function MembersView(p) {
  return <><div className="section-toolbar"><div><h2>Member directory</h2><p className="muted">Manage your gym's membership records.</p></div><button className="primary-btn" onClick={() => { p.setEditing(null); p.setMemberForm({ full_name:'', phone:'', email:'', membership_type:'Monthly', monthly_fee:'', joined_on:today, status:'Active' }); p.setMemberModal(true); }}><Plus size={17}/> Add member</button></div>
    <div className="panel"><div className="search-wrap"><Search size={17}/><input value={p.search} onChange={e => p.setSearch(e.target.value)} placeholder="Search by name, phone or email…"/></div>
      {p.filteredMembers.length ? <div className="table-wrap"><table><thead><tr><th>MEMBER</th><th>PHONE</th><th>PLAN</th><th>MONTHLY FEE</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>{p.filteredMembers.map(m => <tr key={m.id}><td><div className="member-cell"><span className="member-avatar">{m.full_name[0]?.toUpperCase()}</span><b>{m.full_name}</b></div></td><td>{m.phone || '—'}</td><td>{m.membership_type}</td><td className="amount">{money(m.monthly_fee)}</td><td><span className={`tag ${m.status === 'Active' ? 'green' : 'grey'}`}>{m.status}</span></td><td><div className="action-group">{getWhatsAppReminderUrl(m) ? <a href={getWhatsAppReminderUrl(m)} target="_blank" rel="noreferrer" className="icon-btn" title="WhatsApp reminder" style={{color:'#22c55e'}}><Phone size={16}/></a> : <button type="button" className="icon-btn" title="No phone number" disabled style={{opacity:0.4,cursor:'not-allowed'}}><Phone size={16}/></button>}<button className="icon-btn" title="Edit" onClick={() => p.openEdit(m)}><Pencil size={16}/></button><button className="icon-btn danger" title="Delete" onClick={() => p.deleteMember(m)}><Trash2 size={16}/></button></div></td></tr>)}</tbody></table></div> : <Empty icon={Users} text="No members found."/>}</div></>;
}

      
function MemberModal(p) {
  const set = (key, value) => p.setMemberForm(old => ({ ...old, [key]: value }));
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && p.close()}><form className="modal" onSubmit={p.saveMember}><div className="modal-head"><div><h2>{p.editing ? 'Edit member' : 'Add new member'}</h2><p className="muted small">Enter the member's information below.</p></div><button type="button" className="icon-btn" onClick={p.close}><X/></button></div>
    <div className="form-grid"><label className="wide">Full name<input required value={p.memberForm.full_name} onChange={e => set('full_name', e.target.value)} placeholder="Member name"/></label><label>Phone<input value={p.memberForm.phone} onChange={e => set('phone', e.target.value)} placeholder="+92…"/></label><label>Email<input type="email" value={p.memberForm.email} onChange={e => set('email', e.target.value)} placeholder="Optional"/></label><label>Membership type<select value={p.memberForm.membership_type} onChange={e => set('membership_type', e.target.value)}><option>Monthly</option><option>Quarterly</option><option>Yearly</option><option>Daily</option></select></label><label>Monthly fee (Rs.)<input type="number" min="0" required value={p.memberForm.monthly_fee} onChange={e => set('monthly_fee', e.target.value)} placeholder="3000"/></label><label>Join date<input type="date" value={p.memberForm.joined_on} onChange={e => set('joined_on', e.target.value)}/></label><label>Status<select value={p.memberForm.status} onChange={e => set('status', e.target.value)}><option>Active</option><option>Inactive</option></select></label></div>
    <div className="modal-actions"><button type="button" className="secondary-btn" onClick={p.close}>Cancel</button><button className="primary-btn"><Check size={16}/>{p.editing ? 'Save changes' : 'Add member'}</button></div>
  </form></div>;
}

function PaymentsView(p) {
  return <><div className="section-toolbar"><div><h2>Membership payments</h2><p className="muted">Record payments and track monthly revenue.</p></div></div><div className="panel form-panel"><h3>Record a payment</h3><form className="form-grid" onSubmit={p.addPayment}><label>Member<select required value={p.paymentForm.member_id} onChange={e => p.setPaymentForm({ ...p.paymentForm, member_id:e.target.value })}><option value="">Select member</option>{p.members.map(m => <option key={m.id} value={m.id}>{m.full_name}</option>)}</select></label><label>Amount (Rs.)<input type="number" min="1" required value={p.paymentForm.amount} onChange={e => p.setPaymentForm({ ...p.paymentForm, amount:e.target.value })} placeholder="3000"/></label><label>Payment date<input type="date" required value={p.paymentForm.paid_on} onChange={e => p.setPaymentForm({ ...p.paymentForm, paid_on:e.target.value })}/></label><label>For month<input type="month" required value={p.paymentForm.month_for} onChange={e => p.setPaymentForm({ ...p.paymentForm, month_for:e.target.value })}/></label><label className="wide">Note (optional)<input value={p.paymentForm.note} onChange={e => p.setPaymentForm({ ...p.paymentForm, note:e.target.value })} placeholder="Cash, bank transfer…"/></label><div className="wide"><button className="primary-btn"><Plus size={16}/> Save payment</button></div></form></div>
    <div className="panel"><div className="panel-heading"><h3>Payment history</h3><span className="tag green">{p.payments.length} records</span></div>{p.payments.length ? <div className="table-wrap"><table><thead><tr><th>MEMBER</th><th>FOR MONTH</th><th>PAID ON</th><th>AMOUNT</th><th>NOTE</th></tr></thead><tbody>{p.payments.map(x=><tr key={x.id}><td>{p.memberName(x.member_id)}</td><td>{x.month_for}</td><td>{x.paid_on}</td><td className="amount">{money(x.amount)}</td><td>{x.note || '—'}</td></tr>)}</tbody></table></div> : <Empty icon={Wallet} text="No payments recorded yet."/>}</div></>;
}

function AttendanceView(p) {
  const marked = new Set(p.attendance.filter(a => a.attendance_date === today).map(a => a.member_id));
  return <><div className="section-toolbar"><div><h2>Daily attendance</h2><p className="muted">Check members in for {today}.</p></div><span className="tag green">{marked.size} checked in today</span></div><div className="panel">{p.members.filter(m=>m.status==='Active').length ? <div className="attendance-list">{p.members.filter(m=>m.status==='Active').map(m=><div className="attendance-row" key={m.id}><div className="member-cell"><span className="member-avatar">{m.full_name[0]?.toUpperCase()}</span><div><b>{m.full_name}</b><small>{m.phone || 'No phone added'}</small></div></div>{marked.has(m.id) ? <span className="tag green"><Check size={13}/> Present</span> : <button className="secondary-btn small-btn" onClick={()=>p.markAttendance(m.id)}><Plus size={15}/> Check in</button>}</div>)}</div> : <Empty icon={CalendarCheck} text="Add active members to start taking attendance."/>}</div></>;
}

function WorkoutsView(p) {
  return <><div className="section-toolbar"><div><h2>Workout plans</h2><p className="muted">Create and assign training programs.</p></div></div><div className="panel form-panel"><h3>Create a workout plan</h3><form className="form-grid" onSubmit={p.savePlan}><label>Plan title<input required value={p.planForm.title} onChange={e=>p.setPlanForm({...p.planForm,title:e.target.value})} placeholder="e.g. Beginner strength plan"/></label><label>Assign to member<select value={p.planForm.member_id} onChange={e=>p.setPlanForm({...p.planForm,member_id:e.target.value})}><option value="">General plan (not assigned)</option>{p.members.map(m=><option key={m.id} value={m.id}>{m.full_name}</option>)}</select></label><label className="wide">Workout details<textarea required rows="5" value={p.planForm.details} onChange={e=>p.setPlanForm({...p.planForm,details:e.target.value})} placeholder={"Day 1: Chest + Triceps\nBench press – 3 × 10\nPush-ups – 3 × 12"}/></label><div className="wide"><button className="primary-btn"><Plus size={16}/> Create plan</button></div></form></div>
    <div className="plans-grid">{p.plans.map(plan=><article className="plan-card" key={plan.id}><div className="plan-icon"><ClipboardList/></div><div className="plan-card-top"><span className="tag green">{plan.member_id ? p.memberName(plan.member_id) : 'General plan'}</span><button className="icon-btn danger" onClick={()=>p.deletePlan(plan.id)}><Trash2 size={16}/></button></div><h3>{plan.title}</h3><p>{plan.details}</p><small>Created {new Date(plan.created_at).toLocaleDateString()}</small></article>)}</div>
    {!p.plans.length && <div className="panel"><Empty icon={Dumbbell} text="No workout plans yet. Create your first plan above."/></div>}
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);

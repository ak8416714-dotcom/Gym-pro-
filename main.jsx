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

function getWhatsAppReminderUrl(member) {
  let phone = String(member.phone || '').replace(/\D/g, '');
  if (phone.startsWith('0')) phone = '92' + phone.slice(1);
  const msg = `Assalam-o-Alaikum ${member.full_name}, aapki Flex Fit / GYM PRO ${member.membership_type} fee (${money(member.monthly_fee)}) due hai. Baraye meherbani payment clear karwa dein. Shukriya!`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
}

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
  return <><div className="welcome-row"><div><h2>

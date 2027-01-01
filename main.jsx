import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import {
  Activity, Users, Wallet, CalendarCheck, Dumbbell, LayoutDashboard,
  LogOut, Plus, Search, Pencil, Trash2, Check, X, Menu, RefreshCw,
  UserRound, Mail, Lock, TrendingUp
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
    if (error) return setNotice(error.

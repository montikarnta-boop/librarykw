import { useEffect, useMemo, useState } from 'react'
import { BarChart3, BookOpen, CalendarDays, CheckCircle2, ChevronRight, CircleHelp, Clock3, Download, FileSpreadsheet, GraduationCap, LayoutDashboard, LogOut, Menu, Search, Settings, ShieldCheck, Users, Volume2, VolumeX, X } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { configured, supabase, thDate, type Profile, type Student } from './lib'

type Checkin = { id: string; checkin_at: string; status: 'ACTIVE'|'VOIDED'; student: Pick<Student,'student_code'|'first_name'|'last_name'|'grade_level'|'classroom'|'student_number'> }
const welcome = 'ยินดีต้อนรับสู่ดินแดนแห่งความรู้และความสร้างสรรค์'

export default function App() {
  const [lang, setLang] = useState<'th'|'en'>('th')
  const [screen, setScreen] = useState<'checkin'|'login'|'dashboard'>('checkin')
  const [code, setCode] = useState('')
  const [student, setStudent] = useState<Student|null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [profile, setProfile] = useState<Profile|null>(null)
  const [muted, setMuted] = useState(false)
  const [sound, setSound] = useState(true)
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [page, setPage] = useState('overview')
  const [records, setRecords] = useState<Checkin[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [query, setQuery] = useState('')
  const [totalToday, setTotalToday] = useState(0)
  const [monthTotal, setMonthTotal] = useState(0)
  const [settings, setSettings] = useState({ school_name: 'โรงเรียน', library_name: 'ห้องสมุด', welcome_text: welcome })

  const t = (th: string, en: string) => lang === 'th' ? th : en
  const playTone = () => {
    if (muted) return
    try {
      const ctx = new AudioContext(), osc = ctx.createOscillator(), gain = ctx.createGain()
      osc.type = 'sine'; osc.frequency.value = 740; gain.gain.value = 0.07
      osc.connect(gain); gain.connect(ctx.destination); osc.start()
      osc.stop(ctx.currentTime + 0.16); osc.onended = () => void ctx.close()
    } catch { /* Audio may be disabled by the browser. */ }
  }

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) await loadProfile()
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) { setProfile(null); setScreen('checkin') }
      else void loadProfile()
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  async function loadProfile() {
    if (!supabase) return
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data } = await supabase.from('profiles').select('user_id,full_name,role,is_active').eq('user_id', user.id).maybeSingle()
    if (!data || !data.is_active) { await supabase.auth.signOut(); setLoginError('บัญชีนี้ยังไม่ได้รับสิทธิ์เข้าใช้งาน'); return }
    setProfile(data as Profile); setScreen('dashboard')
    await loadDashboard()
  }

  async function loadDashboard() {
    if (!supabase) return
    const [checkins, studentRows, settingRows] = await Promise.all([
      supabase.from('checkins').select('id,checkin_at,status,students(student_code,first_name,last_name,grade_level,classroom,student_number)').order('checkin_at', { ascending: false }).limit(500),
      supabase.from('students').select('*').order('grade_level').order('classroom').order('student_number'),
      supabase.from('school_settings').select('school_name,library_name,welcome_text').eq('id',1).maybeSingle()
    ])
    if (!checkins.error && checkins.data) {
      const rows = checkins.data.map((r:any) => ({...r, student: Array.isArray(r.students) ? r.students[0] : r.students})) as Checkin[]
      setRecords(rows)
      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })
      const month = today.slice(0,7)
      setTotalToday(rows.filter(r => r.status==='ACTIVE' && new Date(r.checkin_at).toLocaleDateString('en-CA',{timeZone:'Asia/Bangkok'})===today).length)
      setMonthTotal(rows.filter(r => r.status==='ACTIVE' && new Date(r.checkin_at).toLocaleDateString('en-CA',{timeZone:'Asia/Bangkok'}).startsWith(month)).length)
    }
    if (!studentRows.error && studentRows.data) setStudents(studentRows.data as Student[])
    if (settingRows.data) setSettings(settingRows.data)
  }

  async function submitCheckin() {
    if (!supabase || !code.trim()) return
    setBusy(true); setStudent(null); setMessage('')
    const { data, error } = await supabase.rpc('check_in_student', { p_student_code: code.trim() })
    setBusy(false)
    if (error) { setMessage(t('ระบบขัดข้อง กรุณาลองใหม่','System error. Please try again.')); return }
    const result = data as any
    if (result.status === 'SUCCESS') {
      setStudent(result.student); setMessage(t('เช็กอินสำเร็จ','Check-in successful')); if (sound) playTone()
      window.setTimeout(() => { setCode(''); setStudent(null); setMessage('') }, 5000)
    } else {
      const messages: Record<string,[string,string]> = {
        NOT_FOUND:['ไม่พบรหัสนักเรียนนี้','Student ID not found'],
        ALREADY_CHECKED_IN:['วันนี้คุณเช็กอินแล้ว','You have already checked in today'],
        CLOSED:['ขณะนี้ห้องสมุดปิดให้บริการ','The library is currently closed'],
        DISABLED:['ระบบเช็กอินปิดให้บริการชั่วคราว','Check-in is temporarily disabled'],
        INVALID_CODE:['กรุณาตรวจสอบรหัสนักเรียน','Please check your student ID']
      }
      setMessage(messages[result.status]?.[lang==='th'?0:1] ?? t('ไม่สามารถเช็กอินได้','Unable to check in'))
    }
  }

  async function login(e: React.FormEvent) {
    e.preventDefault(); if (!supabase) return
    setLoginError('')
    const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password: loginPassword })
    if (error) setLoginError(t('อีเมลหรือรหัสผ่านไม่ถูกต้อง','Invalid email or password'))
  }

  async function signOut() {
    await supabase?.auth.signOut(); setProfile(null); setScreen('checkin')
  }

  async function addStudent(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!supabase || profile?.role !== 'ADMIN') return
    const fd = new FormData(e.currentTarget)
    const payload = Object.fromEntries(fd.entries())
    const { error } = await supabase.from('students').insert({
      student_code: String(payload.student_code).trim(), first_name: String(payload.first_name).trim(),
      last_name: String(payload.last_name).trim(), grade_level: String(payload.grade_level).trim(),
      classroom: String(payload.classroom).trim(), student_number: payload.student_number ? Number(payload.student_number) : null
    })
    if (error) alert('บันทึกไม่สำเร็จ: ' + error.message)
    else { e.currentTarget.reset(); await loadDashboard(); alert('เพิ่มข้อมูลนักเรียนแล้ว') }
  }

  async function toggleStudent(s: Student) {
    if (!supabase || profile?.role !== 'ADMIN') return
    const { error } = await supabase.from('students').update({is_active:!s.is_active}).eq('id',s.id)
    if (error) alert(error.message); else await loadDashboard()
  }

  async function voidCheckin(id: string) {
    if (!supabase || profile?.role !== 'ADMIN') return
    const reason = prompt('ระบุเหตุผลที่ยกเลิกรายการ')
    if (!reason?.trim()) return
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('checkins').update({status:'VOIDED',void_reason:reason.trim(),voided_at:new Date().toISOString(),voided_by:user?.id}).eq('id',id)
    if (error) alert('ยกเลิกไม่สำเร็จ: '+error.message); else await loadDashboard()
  }

  const filteredStudents = useMemo(() => students.filter(s => `${s.student_code} ${s.first_name} ${s.last_name} ${s.grade_level}/${s.classroom}`.toLowerCase().includes(query.toLowerCase())), [students,query])
  const chartData = useMemo(() => {
    const days = Array.from({length:7},(_,i)=>{const d=new Date(); d.setDate(d.getDate()-(6-i)); return d.toLocaleDateString('en-CA',{timeZone:'Asia/Bangkok'})})
    return days.map(day => ({day: new Intl.DateTimeFormat(lang==='th'?'th-TH':'en-US',{weekday:'short',timeZone:'Asia/Bangkok'}).format(new Date(day+'T12:00:00+07:00')), count:records.filter(r=>r.status==='ACTIVE' && new Date(r.checkin_at).toLocaleDateString('en-CA',{timeZone:'Asia/Bangkok'})===day).length}))
  },[records,lang])

  if (!configured) return <div className="setup"><div className="brand-icon"><BookOpen/></div><h1>Library Check-in</h1><p>ยังไม่ได้ตั้งค่าการเชื่อมต่อฐานข้อมูล</p><p>คัดลอกไฟล์ .env.example เป็น .env แล้วกรอก Supabase URL และ Publishable Key</p></div>

  if (screen === 'checkin') return <main className="kiosk">
    <header className="kiosk-top"><div className="brand"><div className="brand-icon"><BookOpen/></div><div><b>{settings.school_name}</b><small>{settings.library_name}</small></div></div><div className="top-actions"><button className="icon-btn" onClick={()=>setLang(lang==='th'?'en':'th')}>{lang==='th'?'EN':'TH'}</button><button className="icon-btn" title="เสียง" onClick={()=>setSound(!sound)}>{sound?<Volume2/>:<VolumeX/>}</button><button className="text-btn" onClick={()=>setScreen('login')}>{t('สำหรับเจ้าหน้าที่','Staff login')}</button></div></header>
    <section className="kiosk-card"><div className="hero-icon"><BookOpen size={38}/></div><span className="eyebrow">{t('ยินดีต้อนรับสู่ห้องสมุด','WELCOME TO THE LIBRARY')}</span><h1>{settings.welcome_text || welcome}</h1><p>{t('กรอกรหัสนักเรียนเพื่อบันทึกการเข้าใช้ห้องสมุด','Enter your student ID to check in')}</p>
      <form onSubmit={e=>{e.preventDefault();void submitCheckin()}} className="check-form"><label htmlFor="student-code">{t('รหัสประจำตัวนักเรียน','Student ID')}</label><input id="student-code" autoFocus inputMode="numeric" value={code} onChange={e=>setCode(e.target.value)} placeholder={t('กรอกรหัสนักเรียนที่นี่','Enter your student ID')} maxLength={50}/><button className="primary-btn" disabled={busy||!code.trim()}>{busy?'กำลังตรวจสอบ…':t('ยืนยันการเช็กอิน','Check in')}<ChevronRight size={18}/></button></form>
      {message && <div className={`result ${student?'success':'error'}`}>{student?<CheckCircle2/>:<CircleHelp/>}<div><b>{message}</b>{student&&<p>{student.first_name} {student.last_name} · {student.grade_level}/{student.classroom} · {thDate(new Date())}</p>}</div></div>}
      <div className="kiosk-foot"><ShieldCheck size={15}/>{t('ข้อมูลการเข้าใช้จะถูกบันทึกอย่างปลอดภัย','Your visit will be recorded securely')}</div>
    </section><footer>© {new Date().getFullYear()+543} {settings.school_name} · Library Check-in</footer>
  </main>

  if (screen === 'login') return <main className="login-wrap"><button className="back-link" onClick={()=>setScreen('checkin')}>← {t('กลับหน้าเช็กอิน','Back to check-in')}</button><form className="login-card" onSubmit={login}><div className="brand-icon"><ShieldCheck/></div><h1>{t('เข้าสู่ระบบเจ้าหน้าที่','Staff sign in')}</h1><p>{t('สำหรับผู้ดูแลระบบและคุณครู','Administrator and teacher access')}</p><label>อีเมล</label><input type="email" required value={loginEmail} onChange={e=>setLoginEmail(e.target.value)}/><label>{t('รหัสผ่าน','Password')}</label><input type="password" required value={loginPassword} onChange={e=>setLoginPassword(e.target.value)}/>{loginError&&<div className="inline-error">{loginError}</div>}<button className="primary-btn">เข้าสู่ระบบ <ChevronRight size={18}/></button></form></main>

  return <div className="app-shell"><aside className="sidebar"><div className="side-brand"><div className="brand-icon"><BookOpen/></div><div><b>Library</b><small>Check-in system</small></div></div><div className="profile-chip"><div className="avatar">{profile?.full_name?.slice(0,1)||'S'}</div><div><b>{profile?.full_name}</b><small>{profile?.role==='ADMIN'?'ผู้ดูแลระบบ':'คุณครู'}</small></div></div><nav>
    <button className={page==='overview'?'active':''} onClick={()=>setPage('overview')}><LayoutDashboard/>ภาพรวม</button>
    <button className={page==='students'?'active':''} onClick={()=>setPage('students')}><Users/>ข้อมูลนักเรียน</button>
    <button className={page==='records'?'active':''} onClick={()=>setPage('records')}><CalendarDays/>ประวัติเช็กอิน</button>
    {profile?.role==='ADMIN'&&<button className={page==='settings'?'active':''} onClick={()=>setPage('settings')}><Settings/>ตั้งค่าห้องสมุด</button>}
  </nav><div className="side-bottom"><button onClick={()=>setLang(lang==='th'?'en':'th')}>{lang==='th'?'Switch to English':'เปลี่ยนเป็นภาษาไทย'}</button><button onClick={signOut}><LogOut/>ออกจากระบบ</button></div></aside>
  <main className="main"><header className="main-header"><div><span className="eyebrow">{settings.school_name}</span><h1>{page==='overview'?'ภาพรวมการเข้าใช้':page==='students'?'จัดการข้อมูลนักเรียน':page==='records'?'ประวัติการเข้าใช้':'ตั้งค่าห้องสมุด'}</h1></div><div className="header-right"><span className="live-dot"/> ข้อมูลจากฐานข้อมูลจริง <button className="icon-btn" onClick={()=>void loadDashboard()}><Clock3/></button></div></header>
    {page==='overview'&&<><div className="stats"><div className="stat-card"><div className="stat-label">เช็กอินวันนี้</div><strong>{totalToday.toLocaleString('th-TH')}</strong><small>รายการที่ยังใช้งาน</small></div><div className="stat-card"><div className="stat-label">เดือนนี้</div><strong>{monthTotal.toLocaleString('th-TH')}</strong><small>รายการที่ยังใช้งาน</small></div><div className="stat-card"><div className="stat-label">นักเรียนทั้งหมด</div><strong>{students.length.toLocaleString('th-TH')}</strong><small>รวมบัญชีที่ปิดใช้งาน</small></div><div className="stat-card"><div className="stat-label">นักเรียนที่ใช้งาน</div><strong>{students.filter(s=>s.is_active).length.toLocaleString('th-TH')}</strong><small>พร้อมเช็กอิน</small></div></div>
      <div className="panel-grid"><section className="panel chart-panel"><div className="panel-head"><div><h2>สถิติ 7 วันล่าสุด</h2><p>จำนวนเช็กอินรายวัน</p></div><BarChart3/></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="day"/><YAxis allowDecimals={false}/><Tooltip/><Bar dataKey="count" fill="#7c3aed" radius={[7,7,0,0]}/></BarChart></ResponsiveContainer></div></section><section className="panel"><div className="panel-head"><div><h2>รายการล่าสุด</h2><p>10 รายการล่าสุด</p></div><Clock3/></div><div className="recent-list">{records.filter(r=>r.status==='ACTIVE').slice(0,10).map(r=><div className="recent-row" key={r.id}><div className="mini-avatar">{r.student?.first_name?.slice(0,1)||'?'}</div><div className="recent-name"><b>{r.student?.first_name} {r.student?.last_name}</b><small>{r.student?.grade_level}/{r.student?.classroom}</small></div><time>{new Date(r.checkin_at).toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Bangkok'})}</time></div>)}</div></section></div></>}
    {page==='students'&&<section className="panel"><div className="panel-head"><div><h2>รายชื่อนักเรียน</h2><p>จัดการข้อมูลและสถานะนักเรียน · {profile?.role==='TEACHER'?'ดูได้อย่างเดียว':'เพิ่มและปิดใช้งานได้'}</p></div><div className="search"><Search/><input placeholder="ค้นหาชื่อหรือรหัสนักเรียน" value={query} onChange={e=>setQuery(e.target.value)}/></div></div>
      {profile?.role==='ADMIN'&&<form className="student-form" onSubmit={e=>void addStudent(e)}><input name="student_code" required placeholder="รหัสนักเรียน"/><input name="first_name" required placeholder="ชื่อ"/><input name="last_name" required placeholder="นามสกุล"/><input name="grade_level" required placeholder="ระดับชั้น เช่น ม.2"/><input name="classroom" required placeholder="ห้อง"/><input name="student_number" type="number" placeholder="เลขที่"/><button className="primary-btn">เพิ่มนักเรียน</button></form>}
      <div className="table-wrap"><table><thead><tr><th>รหัส</th><th>ชื่อ-นามสกุล</th><th>ชั้น/ห้อง</th><th>เลขที่</th><th>สถานะ</th>{profile?.role==='ADMIN'&&<th>จัดการ</th>}</tr></thead><tbody>{filteredStudents.map(s=><tr key={s.id}><td>{s.student_code}</td><td>{s.first_name} {s.last_name}</td><td>{s.grade_level}/{s.classroom}</td><td>{s.student_number??'-'}</td><td><span className={`status ${s.is_active?'on':'off'}`}>{s.is_active?'ใช้งาน':'ปิดใช้งาน'}</span></td>{profile?.role==='ADMIN'&&<td><button className="small-btn" onClick={()=>void toggleStudent(s)}>{s.is_active?'ปิดใช้งาน':'เปิดใช้งาน'}</button></td>}</tr>)}</tbody></table></div></section>}
    {page==='records'&&<section className="panel"><div className="panel-head"><div><h2>ประวัติการเช็กอิน</h2><p>รายการล่าสุดสูงสุด 500 รายการ · ยกเลิกแล้วจะไม่ถูกลบ</p></div><button className="small-btn" onClick={()=>{const csv=['เวลา,รหัส,ชื่อ,ชั้น,ห้อง,สถานะ',...records.map(r=>[thDate(r.checkin_at),r.student?.student_code,`${r.student?.first_name} ${r.student?.last_name}`,r.student?.grade_level,r.student?.classroom,r.status].join(','))].join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download='library-checkins.csv';a.click();URL.revokeObjectURL(a.href)}}><Download/> ส่งออก CSV</button></div><div className="table-wrap"><table><thead><tr><th>วันและเวลา</th><th>รหัสนักเรียน</th><th>ชื่อ</th><th>ชั้น/ห้อง</th><th>สถานะ</th>{profile?.role==='ADMIN'&&<th>จัดการ</th>}</tr></thead><tbody>{records.map(r=><tr key={r.id}><td>{thDate(r.checkin_at)}</td><td>{r.student?.student_code}</td><td>{r.student?.first_name} {r.student?.last_name}</td><td>{r.student?.grade_level}/{r.student?.classroom}</td><td><span className={`status ${r.status==='ACTIVE'?'on':'off'}`}>{r.status==='ACTIVE'?'ปกติ':'ยกเลิก'}</span></td>{profile?.role==='ADMIN'&&<td>{r.status==='ACTIVE'&&<button className="small-btn danger" onClick={()=>void voidCheckin(r.id)}>ยกเลิก</button>}</td>}</tr>)}</tbody></table></div></section>}
    {page==='settings'&&profile?.role==='ADMIN'&&<section className="panel settings-panel"><h2>ตั้งค่าห้องสมุด</h2><p>ชื่อและข้อความต้อนรับที่แสดงหน้าเช็กอิน</p><label>ชื่อโรงเรียน</label><input id="school" defaultValue={settings.school_name}/><label>ชื่อห้องสมุด</label><input id="library" defaultValue={settings.library_name}/><label>ข้อความต้อนรับ</label><textarea id="welcome" defaultValue={settings.welcome_text}/><button className="primary-btn" onClick={async()=>{if(!supabase)return;const payload={school_name:(document.getElementById('school') as HTMLInputElement).value,library_name:(document.getElementById('library') as HTMLInputElement).value,welcome_text:(document.getElementById('welcome') as HTMLTextAreaElement).value};const {error}=await supabase.from('school_settings').update(payload).eq('id',1);if(error)alert(error.message);else{await loadDashboard();alert('บันทึกการตั้งค่าแล้ว')}}}>บันทึกการตั้งค่า</button><div className="note">ค่าเริ่มต้นเวลาเปิดห้องสมุดคือวันจันทร์–ศุกร์ 08:00–16:30 น. สามารถปรับวันหยุดและเวลาได้ในตารางฐานข้อมูล library_hours และ library_holidays</div></section>}
    <footer className="dashboard-footer">Library Check-in · Asia/Bangkok (UTC+7)</footer>
  </main></div>
}

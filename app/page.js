'use client'
import { useState, useEffect, useMemo } from 'react'
import dynamic from 'next/dynamic'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { toast } from 'sonner'
import {
  Home, PlusCircle, ListChecks, Users, LogOut, MapPin, Camera, Locate,
  AlertTriangle, Lightbulb, Trash2, Droplets, Trees, Signpost, HelpCircle,
  TrendingUp, CheckCircle2, Clock, Loader2, Search, Menu, Trophy, Shield
} from 'lucide-react'

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false, loading: () => <div className="h-full w-full bg-muted animate-pulse rounded-2xl" /> })
const LocationPicker = dynamic(() => import('@/components/LocationPicker'), { ssr: false, loading: () => <div className="h-[300px] w-full bg-muted animate-pulse rounded-xl" /> })

const CATEGORIES = [
  { value: 'buraco', label: 'Buraco na via', icon: AlertTriangle, color: 'text-red-500 bg-red-50' },
  { value: 'iluminacao', label: 'Iluminação', icon: Lightbulb, color: 'text-amber-500 bg-amber-50' },
  { value: 'lixo', label: 'Lixo / Entulho', icon: Trash2, color: 'text-lime-600 bg-lime-50' },
  { value: 'vazamento', label: 'Vazamento', icon: Droplets, color: 'text-sky-500 bg-sky-50' },
  { value: 'arvore', label: 'Árvore caída', icon: Trees, color: 'text-emerald-500 bg-emerald-50' },
  { value: 'sinalizacao', label: 'Sinalização', icon: Signpost, color: 'text-violet-500 bg-violet-50' },
  { value: 'outro', label: 'Outro', icon: HelpCircle, color: 'text-gray-500 bg-gray-50' },
]
const CAT_MAP = Object.fromEntries(CATEGORIES.map(c => [c.value, c]))

const STATUS_STYLE = {
  'Em análise': 'bg-amber-100 text-amber-800 border-amber-200',
  'Em andamento': 'bg-blue-100 text-blue-800 border-blue-200',
  'Resolvido': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Cancelado': 'bg-gray-100 text-gray-700 border-gray-200',
}

function api(path, opts = {}) {
  return fetch('/api' + path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  }).then(async r => {
    const data = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(data.error || 'Erro')
    return data
  })
}

// ---------------- AUTH SCREEN ----------------
function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState('login')
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({ email: '', password: '', name: '', phone: '', city: '', state: '' })

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register'
      const { user } = await api(endpoint, { method: 'POST', body: form })
      localStorage.setItem('civu_user', JSON.stringify(user))
      toast.success(mode === 'login' ? 'Bem-vindo de volta!' : 'Cadastro realizado com sucesso!')
      onAuth(user)
    } catch (e) { toast.error(e.message) }
    finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <div className="civu-gradient md:w-1/2 p-8 md:p-12 flex flex-col justify-between text-white relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center gap-2 text-2xl font-bold">
            <div className="h-10 w-10 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center">
              <MapPin className="h-6 w-6" />
            </div>
            CIVU
          </div>
        </div>
        <div className="relative z-10 space-y-6 my-auto py-12">
          <h1 className="text-4xl md:text-5xl font-bold leading-tight">
            Sua cidade,<br/>sua voz,<br/><span className="text-emerald-200">sua mudança.</span>
          </h1>
          <p className="text-lg text-white/90 max-w-md">
            Registre ocorrências urbanas, acompanhe o progresso e ajude a transformar sua comunidade.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            {['Buracos', 'Iluminação', 'Lixo', 'Sinalização'].map(t => (
              <span key={t} className="px-3 py-1 rounded-full bg-white/20 backdrop-blur text-sm">{t}</span>
            ))}
          </div>
        </div>
        <div className="relative z-10 text-sm text-white/70">© CIVU · Cidadania Urbana Colaborativa</div>
        <div className="absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute top-10 -left-20 h-64 w-64 rounded-full bg-emerald-300/20 blur-3xl" />
      </div>

      <div className="md:w-1/2 flex items-center justify-center p-6 md:p-12 bg-background">
        <Card className="w-full max-w-md border-0 shadow-none">
          <CardHeader>
            <CardTitle className="text-2xl">{mode === 'login' ? 'Entrar' : 'Criar conta'}</CardTitle>
            <CardDescription>
              {mode === 'login' ? 'Acesse sua conta para continuar' : 'Preencha seus dados para se juntar à comunidade'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <Label>Nome completo</Label>
                    <Input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Telefone</Label>
                      <Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="(11) 99999-9999" />
                    </div>
                    <div>
                      <Label>Estado</Label>
                      <Input value={form.state} onChange={e => setForm({ ...form, state: e.target.value })} placeholder="SP" maxLength={2} />
                    </div>
                  </div>
                  <div>
                    <Label>Cidade</Label>
                    <Input value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} placeholder="São Paulo" />
                  </div>
                </>
              )}
              <div>
                <Label>E-mail</Label>
                <Input type="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </div>
              <div>
                <Label>Senha</Label>
                <Input type="password" required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} minLength={4} />
              </div>
              <Button type="submit" className="w-full h-11 text-base" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {mode === 'login' ? 'Entrar' : 'Cadastrar'}
              </Button>
              <div className="text-center text-sm text-muted-foreground">
                {mode === 'login' ? 'Não tem conta?' : 'Já tem conta?'}{' '}
                <button type="button" className="text-primary font-semibold hover:underline" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
                  {mode === 'login' ? 'Cadastre-se' : 'Entrar'}
                </button>
              </div>
              <div className="text-xs text-center text-muted-foreground pt-2">
                Login social (Google, Microsoft, Apple) chega na próxima atualização 🚀
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ---------------- NEW ISSUE FORM ----------------
function NewIssueForm({ user, onCreated }) {
  const [form, setForm] = useState({
    title: '', description: '', category: 'buraco', address: '',
    city: user.city || '', state: user.state || '',
  })
  const [pos, setPos] = useState([-23.5505, -46.6333])
  const [photo, setPhoto] = useState(null)
  const [loading, setLoading] = useState(false)

  const useGPS = () => {
    if (!navigator.geolocation) return toast.error('GPS não disponível')
    navigator.geolocation.getCurrentPosition(
      (p) => { setPos([p.coords.latitude, p.coords.longitude]); toast.success('Localização capturada!') },
      () => toast.error('Não foi possível obter GPS')
    )
  }

  const onPhoto = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 3 * 1024 * 1024) return toast.error('Foto muito grande (máx. 3MB)')
    const reader = new FileReader()
    reader.onload = () => setPhoto(reader.result)
    reader.readAsDataURL(file)
  }

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { issue } = await api('/issues', {
        method: 'POST',
        body: { ...form, userId: user.id, userName: user.name, lat: pos[0], lng: pos[1], photo }
      })
      toast.success('Ocorrência registrada! +10 pontos 🎉')
      setForm({ title: '', description: '', category: 'buraco', address: '', city: user.city || '', state: user.state || '' })
      setPhoto(null)
      onCreated(issue)
    } catch (e) { toast.error(e.message) }
    finally { setLoading(false) }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl flex items-center gap-2"><PlusCircle className="text-primary" /> Nova Ocorrência</CardTitle>
        <CardDescription>Relate um problema urbano em segundos. Sua contribuição vale +10 pontos.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <Label>Categoria</Label>
              <Select value={form.category} onValueChange={v => setForm({ ...form, category: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map(c => (
                    <SelectItem key={c.value} value={c.value}>
                      <div className="flex items-center gap-2"><c.icon className="h-4 w-4" /> {c.label}</div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Título</Label>
              <Input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Ex: Buraco grande na Av. Paulista" />
            </div>
            <div>
              <Label>Descrição</Label>
              <Textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Detalhe o problema..." rows={3} />
            </div>
            <div>
              <Label>Endereço</Label>
              <Input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="Rua, nº, bairro" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Cidade</Label>
                <Input value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} />
              </div>
              <div>
                <Label>Estado</Label>
                <Input value={form.state} onChange={e => setForm({ ...form, state: e.target.value })} maxLength={2} />
              </div>
            </div>
            <div>
              <Label className="mb-2 block">Foto</Label>
              <div className="flex items-center gap-3">
                <label className="flex-1 cursor-pointer border-2 border-dashed rounded-lg p-4 flex items-center gap-2 hover:bg-accent transition">
                  <Camera className="h-5 w-5 text-primary" />
                  <span className="text-sm">{photo ? 'Foto adicionada ✓' : 'Adicionar foto'}</span>
                  <input type="file" accept="image/*" className="hidden" onChange={onPhoto} />
                </label>
              </div>
              {photo && <img src={photo} alt="preview" className="mt-3 rounded-lg max-h-40 object-cover" />}
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Localização no mapa</Label>
              <Button type="button" variant="outline" size="sm" onClick={useGPS}><Locate className="mr-1 h-4 w-4" /> Usar GPS</Button>
            </div>
            <LocationPicker value={pos} onChange={setPos} />
            <p className="text-xs text-muted-foreground">📍 Clique no mapa para ajustar. Coordenadas: {pos[0].toFixed(4)}, {pos[1].toFixed(4)}</p>
            <Button type="submit" className="w-full h-12 text-base mt-4" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Registrar ocorrência
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

// ---------------- DASHBOARD ----------------
function Dashboard({ user, onLogout }) {
  const [view, setView] = useState('home')
  const [issues, setIssues] = useState([])
  const [myIssues, setMyIssues] = useState([])
  const [stats, setStats] = useState({ total: 0, resolved: 0, inProgress: 0, analysis: 0, mine: { total: 0, resolved: 0 } })
  const [search, setSearch] = useState('')
  const [filterCat, setFilterCat] = useState('all')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const load = async () => {
    try {
      const [a, b, c] = await Promise.all([
        api('/issues'),
        api('/issues/mine?userId=' + user.id),
        api('/stats?userId=' + user.id),
      ])
      setIssues(a.issues); setMyIssues(b.issues); setStats(c)
    } catch (e) { toast.error(e.message) }
  }
  useEffect(() => { load() }, [])

  const filtered = useMemo(() => issues.filter(i => {
    if (filterCat !== 'all' && i.category !== filterCat) return false
    if (search && !(`${i.title} ${i.description} ${i.address} ${i.city}`.toLowerCase().includes(search.toLowerCase()))) return false
    return true
  }), [issues, filterCat, search])

  const updateStatus = async (id, status) => {
    try {
      await api(`/issues/${id}/status`, { method: 'PATCH', body: { status, note: 'Atualizado pelo cidadão (demo)' } })
      toast.success('Status atualizado')
      load()
    } catch (e) { toast.error(e.message) }
  }

  const navItems = [
    { id: 'home', label: 'Início', icon: Home },
    { id: 'new', label: 'Nova Ocorrência', icon: PlusCircle },
    { id: 'mine', label: 'Minhas Ocorrências', icon: ListChecks },
    { id: 'feed', label: 'Feed da Comunidade', icon: Users },
  ]

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 civu-gradient text-white transform transition-transform md:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-6">
          <div className="flex items-center gap-2 text-2xl font-bold mb-8">
            <div className="h-10 w-10 rounded-xl bg-white/20 flex items-center justify-center"><MapPin className="h-6 w-6" /></div>
            CIVU
          </div>
          <nav className="space-y-1">
            {navItems.map(n => (
              <button key={n.id} onClick={() => { setView(n.id); setSidebarOpen(false) }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition text-left ${view === n.id ? 'bg-white/20 font-semibold' : 'hover:bg-white/10'}`}>
                <n.icon className="h-5 w-5" /> {n.label}
              </button>
            ))}
          </nav>
        </div>
        <div className="absolute bottom-0 left-0 right-0 p-6 border-t border-white/20">
          <div className="flex items-center gap-3 mb-3">
            <Avatar><AvatarFallback className="bg-white/20 text-white">{user.name?.[0]?.toUpperCase()}</AvatarFallback></Avatar>
            <div className="min-w-0">
              <div className="font-semibold truncate">{user.name}</div>
              <div className="text-xs text-white/70 flex items-center gap-1"><Trophy className="h-3 w-3" /> {user.points || 0} pts</div>
            </div>
          </div>
          <Button variant="ghost" onClick={onLogout} className="w-full text-white hover:bg-white/20 justify-start">
            <LogOut className="mr-2 h-4 w-4" /> Sair
          </Button>
        </div>
      </aside>

      {/* Main */}
      <div className="md:ml-64">
        <header className="bg-white border-b sticky top-0 z-30 px-4 md:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setSidebarOpen(!sidebarOpen)}><Menu /></Button>
            <h1 className="text-xl font-bold">
              {view === 'home' && 'Início'}
              {view === 'new' && 'Nova Ocorrência'}
              {view === 'mine' && 'Minhas Ocorrências'}
              {view === 'feed' && 'Feed da Comunidade'}
            </h1>
          </div>
          <Badge variant="outline" className="hidden sm:flex gap-1"><Shield className="h-3 w-3" /> {user.city || 'Cidadão'}</Badge>
        </header>

        <main className="p-4 md:p-8">
          {view === 'home' && <HomeView stats={stats} issues={issues} user={user} onQuickAction={setView} />}
          {view === 'new' && <NewIssueForm user={user} onCreated={() => { load(); setView('mine') }} />}
          {view === 'mine' && <MyIssuesView issues={myIssues} onStatusChange={updateStatus} />}
          {view === 'feed' && (
            <FeedView
              issues={filtered}
              search={search} setSearch={setSearch}
              filterCat={filterCat} setFilterCat={setFilterCat}
            />
          )}
        </main>
      </div>
    </div>
  )
}

// --------------- HOME VIEW ---------------
function HomeView({ stats, issues, user, onQuickAction }) {
  return (
    <div className="space-y-6">
      <div className="civu-gradient rounded-2xl p-6 md:p-8 text-white shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="text-white/80 text-sm">Olá,</div>
            <div className="text-2xl md:text-3xl font-bold">{user.name} 👋</div>
            <div className="mt-2 text-white/90">Você tem <b>{user.points || 0} pontos</b> — {stats.mine?.total || 0} ocorrência(s) registrada(s).</div>
          </div>
          <Button size="lg" onClick={() => onQuickAction('new')} className="bg-white text-primary hover:bg-white/90">
            <PlusCircle className="mr-2 h-5 w-5" /> Registrar ocorrência
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total" value={stats.total} icon={TrendingUp} color="text-primary bg-primary/10" />
        <StatCard label="Em análise" value={stats.analysis} icon={Clock} color="text-amber-600 bg-amber-100" />
        <StatCard label="Em andamento" value={stats.inProgress} icon={Loader2} color="text-blue-600 bg-blue-100" />
        <StatCard label="Resolvidos" value={stats.resolved} icon={CheckCircle2} color="text-emerald-600 bg-emerald-100" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Mapa da comunidade</CardTitle>
          <CardDescription>Todas as ocorrências ativas da sua região</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[500px]">
            <MapView issues={issues} />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function StatCard({ label, value, icon: Icon, color }) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className={`h-11 w-11 rounded-xl flex items-center justify-center ${color}`}><Icon className="h-5 w-5" /></div>
        <div>
          <div className="text-2xl font-bold">{value ?? 0}</div>
          <div className="text-xs text-muted-foreground">{label}</div>
        </div>
      </CardContent>
    </Card>
  )
}

// --------------- MY ISSUES VIEW ---------------
function MyIssuesView({ issues, onStatusChange }) {
  if (!issues.length) return (
    <Card>
      <CardContent className="py-16 text-center">
        <ListChecks className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
        <p className="text-muted-foreground">Você ainda não registrou ocorrências. Comece agora!</p>
      </CardContent>
    </Card>
  )
  return (
    <div className="grid md:grid-cols-2 gap-4">
      {issues.map(i => <IssueCard key={i.id} issue={i} onStatusChange={onStatusChange} owner />)}
    </div>
  )
}

// --------------- FEED VIEW ---------------
function FeedView({ issues, search, setSearch, filterCat, setFilterCat }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por título, endereço, cidade..." className="pl-9" />
        </div>
        <Select value={filterCat} onValueChange={setFilterCat}>
          <SelectTrigger className="md:w-64"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as categorias</SelectItem>
            {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <Tabs defaultValue="list">
        <TabsList>
          <TabsTrigger value="list">Lista</TabsTrigger>
          <TabsTrigger value="map">Mapa</TabsTrigger>
        </TabsList>
        <TabsContent value="list" className="mt-4">
          {issues.length === 0 ? (
            <Card><CardContent className="py-12 text-center text-muted-foreground">Nenhuma ocorrência encontrada.</CardContent></Card>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {issues.map(i => <IssueCard key={i.id} issue={i} />)}
            </div>
          )}
        </TabsContent>
        <TabsContent value="map" className="mt-4">
          <div className="h-[600px]"><MapView issues={issues} /></div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

// --------------- ISSUE CARD ---------------
function IssueCard({ issue, owner = false, onStatusChange }) {
  const cat = CAT_MAP[issue.category] || CAT_MAP.outro
  const Icon = cat.icon
  return (
    <Card className="overflow-hidden hover:shadow-lg transition">
      {issue.photo ? (
        <img src={issue.photo} alt={issue.title} className="w-full h-48 object-cover" />
      ) : (
        <div className={`h-48 flex items-center justify-center ${cat.color}`}><Icon className="h-16 w-16 opacity-40" /></div>
      )}
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <div className={`px-2 py-0.5 rounded-full text-xs font-medium ${cat.color}`}>{cat.label}</div>
            </div>
            <h3 className="font-semibold leading-tight">{issue.title}</h3>
          </div>
          <Badge variant="outline" className={STATUS_STYLE[issue.status]}>{issue.status}</Badge>
        </div>
        {issue.description && <p className="text-sm text-muted-foreground line-clamp-2">{issue.description}</p>}
        <div className="text-xs text-muted-foreground flex items-center gap-1">
          <MapPin className="h-3 w-3" /> {issue.address || `${issue.city || 'Local'}`} {issue.city && `· ${issue.city}`}
        </div>
        <div className="flex items-center justify-between pt-2 border-t">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Avatar className="h-6 w-6"><AvatarFallback className="text-[10px] bg-primary/10 text-primary">{issue.userName?.[0]?.toUpperCase() || 'C'}</AvatarFallback></Avatar>
            {issue.userName}
          </div>
          <div className="text-xs text-muted-foreground">{new Date(issue.createdAt).toLocaleDateString('pt-BR')}</div>
        </div>
        {owner && onStatusChange && issue.status !== 'Resolvido' && issue.status !== 'Cancelado' && (
          <div className="flex gap-2 pt-2">
            {issue.status === 'Em análise' && (
              <Button size="sm" variant="outline" className="flex-1" onClick={() => onStatusChange(issue.id, 'Em andamento')}>Marcar em andamento</Button>
            )}
            <Button size="sm" className="flex-1" onClick={() => onStatusChange(issue.id, 'Resolvido')}>Marcar resolvido</Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// --------------- APP ---------------
function App() {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const stored = localStorage.getItem('civu_user')
    if (stored) try { setUser(JSON.parse(stored)) } catch {}
    setReady(true)
  }, [])

  const logout = () => { localStorage.removeItem('civu_user'); setUser(null) }

  if (!ready) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
  if (!user) return <AuthScreen onAuth={setUser} />
  return <Dashboard user={user} onLogout={logout} />
}

export default App

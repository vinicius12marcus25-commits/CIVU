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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Progress } from '@/components/ui/progress'
import { toast } from 'sonner'
import {
  Home, PlusCircle, ListChecks, Users, LogOut, MapPin, Camera, Locate,
  AlertTriangle, Lightbulb, Trash2, Droplets, Trees, Signpost, HelpCircle,
  TrendingUp, CheckCircle2, Clock, Loader2, Search, Menu, Trophy, Shield,
  Heart, MessageCircle, Send, Bell, User, Sparkles, Award, X, ImagePlus, Building2,
  Eye, EyeOff, Settings, Gift, Ticket, Copy, Check, Sun, Moon, Trash, Download, BarChart3,
  ThumbsUp, Edit, FileText, Filter
} from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { useTheme } from 'next-themes'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, CartesianGrid, Legend, Area, AreaChart } from 'recharts'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'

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
    headers: { 'Content-Type': 'application/json' }, ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  }).then(async r => {
    const data = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(data.error || 'Erro')
    return data
  })
}

async function fileToDataUrl(file) {
  return new Promise((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(r.result); r.onerror = rej
    r.readAsDataURL(file)
  })
}

// Floriano - PI, Brasil (padrão da cidade)
const DEFAULT_CENTER = [-6.7669, -43.0231]

async function reverseGeocode(lat, lng) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1&accept-language=pt-BR`, {
      headers: { 'Accept': 'application/json' }
    })
    if (!r.ok) return null
    const d = await r.json()
    const a = d.address || {}
    const addressParts = [a.road, a.house_number, a.suburb || a.neighbourhood || a.city_district].filter(Boolean).join(', ')
    return {
      address: addressParts || d.display_name?.split(',').slice(0, 3).join(',') || '',
      city: a.city || a.town || a.village || a.municipality || '',
      state: (a.state_code || a.state || '').slice(0, 2).toUpperCase(),
    }
  } catch { return null }
}

const fmtDate = (s) => new Date(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
const fmtDateTime = (s) => new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

// ================= AUTH =================
function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState('login') // 'login' | 'register' | 'forgot-request' | 'forgot-verify'
  const [loading, setLoading] = useState(false)
  const [showPwd, setShowPwd] = useState(false)
  const [showNewPwd, setShowNewPwd] = useState(false)
  const [form, setForm] = useState({ email: '', password: '', name: '', phone: '', city: '', state: '', code: '', newPassword: '' })
  const [mockCode, setMockCode] = useState(null)

  const pwdStrength = (p) => {
    if (!p) return { score: 0, label: '', color: 'bg-muted' }
    let s = 0
    if (p.length >= 6) s++
    if (p.length >= 8) s++
    if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++
    if (/[0-9]/.test(p)) s++
    if (/[^a-zA-Z0-9]/.test(p)) s++
    const labels = ['Muito fraca', 'Fraca', 'Média', 'Forte', 'Muito forte', 'Excelente']
    const colors = ['bg-red-500', 'bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-emerald-500', 'bg-emerald-600']
    return { score: s, label: labels[s], color: colors[s] }
  }
  const strength = pwdStrength(mode === 'forgot-verify' ? form.newPassword : form.password)

  const submit = async (e) => {
    e.preventDefault(); setLoading(true)
    try {
      if (mode === 'forgot-request') {
        const res = await api('/auth/forgot-password', { method: 'POST', body: { email: form.email } })
        setMockCode(res.mockCode || null)
        toast.success('Código enviado! Verifique seu e-mail.')
        setMode('forgot-verify')
      } else if (mode === 'forgot-verify') {
        await api('/auth/reset-password', { method: 'POST', body: { email: form.email, code: form.code, newPassword: form.newPassword } })
        toast.success('Senha atualizada! Entre com a nova senha.')
        setMode('login')
        setForm(f => ({ ...f, password: '', newPassword: '', code: '' }))
        setMockCode(null)
      } else {
        const endpoint = mode === 'login' ? '/auth/login' : '/auth/register'
        const { user } = await api(endpoint, { method: 'POST', body: form })
        localStorage.setItem('civu_user', JSON.stringify(user))
        toast.success(mode === 'login' ? 'Bem-vindo de volta!' : 'Cadastro realizado!')
        onAuth(user)
      }
    } catch (e) { toast.error(e.message) }
    finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <div className="civu-gradient md:w-1/2 p-8 md:p-12 flex flex-col justify-between text-white relative overflow-hidden">
        <div className="relative z-10">
          <img src="/civu-logo.jpg" alt="CIVU" className="h-16 w-16 rounded-2xl bg-white object-cover shadow-lg" />
        </div>
        <div className="relative z-10 space-y-4 my-auto py-12 max-w-md">
          <div className="text-5xl md:text-6xl font-black tracking-tight">CIVU</div>
          <p className="text-lg text-white/95 leading-relaxed">
            Uma plataforma colaborativa de cidadania digital: cidadãos e órgãos públicos trabalhando juntos para transformar a cidade — mapeando problemas, acompanhando soluções em tempo real e reconhecendo quem contribui.
          </p>
          <p className="text-base text-white/90 leading-relaxed">
            Registre ocorrências, acompanhe melhorias, participe da sua comunidade e acumule pontos.
          </p>
        </div>
        <div className="relative z-10 text-sm text-white/70">© CIVU · Cidadania Inteligente para a Vida Urbana</div>
        <div className="absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute top-10 -left-20 h-64 w-64 rounded-full bg-emerald-300/20 blur-3xl" />
      </div>
      <div className="md:w-1/2 flex items-center justify-center p-6 md:p-12 bg-background">
        <Card className="w-full max-w-md border-0 shadow-none">
          <CardHeader>
            <CardTitle className="text-2xl">
              {mode === 'login' && 'Entrar'}
              {mode === 'register' && 'Criar conta'}
              {mode === 'forgot-request' && 'Recuperar senha'}
              {mode === 'forgot-verify' && 'Confirmar código'}
            </CardTitle>
            <CardDescription>
              {mode === 'login' && 'Acesse sua conta para continuar'}
              {mode === 'register' && 'Junte-se à sua comunidade'}
              {mode === 'forgot-request' && 'Vamos enviar um código de verificação para seu e-mail'}
              {mode === 'forgot-verify' && 'Insira o código de 6 dígitos e crie uma nova senha'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div><Label>Nome completo</Label><Input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Telefone</Label><Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="(89) 99999-9999" /></div>
                    <div><Label>Estado</Label><Input value={form.state} onChange={e => setForm({ ...form, state: e.target.value })} placeholder="PI" maxLength={2} /></div>
                  </div>
                  <div><Label>Cidade</Label><Input value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} placeholder="Floriano" /></div>
                </>
              )}
              {mode !== 'forgot-verify' && (
                <div><Label>E-mail</Label><Input type="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
              )}
              {(mode === 'login' || mode === 'register') && (
                <div>
                  <Label>Senha {mode === 'register' && <span className="text-xs text-muted-foreground font-normal">(mín. 6 caracteres, com letra e número)</span>}</Label>
                  <div className="relative">
                    <Input type={showPwd ? 'text' : 'password'} required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} minLength={mode === 'register' ? 6 : 4} className="pr-10" />
                    <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1" aria-label={showPwd ? 'Ocultar senha' : 'Mostrar senha'}>
                      {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {mode === 'register' && form.password && (
                    <div className="mt-1.5">
                      <div className="flex gap-1 h-1">
                        {[1, 2, 3, 4, 5].map(i => (
                          <div key={i} className={`flex-1 rounded-full transition ${i <= strength.score ? strength.color : 'bg-muted'}`} />
                        ))}
                      </div>
                      <div className="text-xs mt-1 text-muted-foreground">Força: <span className="font-semibold">{strength.label}</span></div>
                    </div>
                  )}
                </div>
              )}
              {mode === 'forgot-verify' && (
                <>
                  <div className="p-3 bg-primary/10 border border-primary/20 rounded-lg text-sm">
                    <div className="flex items-center gap-2 mb-1"><Bell className="h-4 w-4 text-primary" /> <b>Código enviado para:</b></div>
                    <div className="text-primary font-mono">{form.email}</div>
                    {mockCode && (
                      <div className="mt-3 p-2 bg-amber-100 border border-amber-300 rounded text-amber-900 text-xs">
                        ⚠️ <b>MODO DEMO:</b> Envio de e-mail simulado. Seu código: <code className="font-bold text-base">{mockCode}</code>
                      </div>
                    )}
                  </div>
                  <div>
                    <Label>Código de 6 dígitos</Label>
                    <Input required value={form.code} onChange={e => setForm({ ...form, code: e.target.value.replace(/\D/g, '').slice(0, 6) })} placeholder="000000" maxLength={6} className="text-center text-2xl tracking-widest font-mono" />
                  </div>
                  <div>
                    <Label>Nova senha <span className="text-xs text-muted-foreground font-normal">(mín. 6 caracteres, com letra e número)</span></Label>
                    <div className="relative">
                      <Input type={showNewPwd ? 'text' : 'password'} required value={form.newPassword} onChange={e => setForm({ ...form, newPassword: e.target.value })} minLength={6} className="pr-10" />
                      <button type="button" onClick={() => setShowNewPwd(!showNewPwd)} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1">
                        {showNewPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {form.newPassword && (
                      <div className="mt-1.5">
                        <div className="flex gap-1 h-1">
                          {[1, 2, 3, 4, 5].map(i => (
                            <div key={i} className={`flex-1 rounded-full transition ${i <= strength.score ? strength.color : 'bg-muted'}`} />
                          ))}
                        </div>
                        <div className="text-xs mt-1 text-muted-foreground">Força: <span className="font-semibold">{strength.label}</span></div>
                      </div>
                    )}
                  </div>
                </>
              )}
              {mode === 'login' && (
                <div className="text-right">
                  <button type="button" onClick={() => setMode('forgot-request')} className="text-xs text-primary hover:underline">
                    Esqueceu a senha?
                  </button>
                </div>
              )}
              <Button type="submit" className="w-full h-11 text-base" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {mode === 'login' && 'Entrar'}
                {mode === 'register' && 'Cadastrar'}
                {mode === 'forgot-request' && 'Enviar código'}
                {mode === 'forgot-verify' && 'Redefinir senha'}
              </Button>
              {(mode === 'forgot-request' || mode === 'forgot-verify') ? (
                <div className="text-center text-sm">
                  <button type="button" className="text-primary font-semibold hover:underline" onClick={() => { setMode('login'); setMockCode(null); }}>
                    ← Voltar para o login
                  </button>
                </div>
              ) : (
                <div className="text-center text-sm text-muted-foreground">
                  {mode === 'login' ? 'Não tem conta?' : 'Já tem conta?'}{' '}
                  <button type="button" className="text-primary font-semibold hover:underline" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
                    {mode === 'login' ? 'Cadastre-se' : 'Entrar'}
                  </button>
                </div>
              )}
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ================= NEW ISSUE (multi-photo) =================
function NewIssueForm({ user, onCreated }) {
  const [form, setForm] = useState({ title: '', description: '', category: 'buraco', address: '', neighborhood: '', city: user.city || 'Floriano', state: user.state || 'PI' })
  const [pos, setPos] = useState(DEFAULT_CENTER)
  const [photos, setPhotos] = useState([])
  const [loading, setLoading] = useState(false)
  const [gpsLoading, setGpsLoading] = useState(false)
  const [dupCheck, setDupCheck] = useState(null) // { matches: [...] }
  const [confirming, setConfirming] = useState(null)

  const useGPS = () => {
    if (!navigator.geolocation) return toast.error('GPS não disponível')
    setGpsLoading(true)
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        const lat = p.coords.latitude, lng = p.coords.longitude
        setPos([lat, lng])
        toast.success('Localização capturada! Buscando endereço...')
        const geo = await reverseGeocode(lat, lng)
        if (geo) {
          setForm(f => ({ ...f, address: geo.address || f.address, city: geo.city || f.city, state: geo.state || f.state }))
          toast.success('Endereço preenchido automaticamente 📍')
        }
        setGpsLoading(false)
      },
      () => { setGpsLoading(false); toast.error('Não foi possível obter GPS') },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  useEffect(() => {
    let cancelled = false
    const t = setTimeout(async () => {
      if (pos && (pos[0] !== DEFAULT_CENTER[0] || pos[1] !== DEFAULT_CENTER[1])) {
        const geo = await reverseGeocode(pos[0], pos[1])
        if (!cancelled && geo) {
          setForm(f => ({ ...f, address: geo.address || f.address, city: geo.city || f.city, state: geo.state || f.state }))
        }
      }
    }, 800)
    return () => { cancelled = true; clearTimeout(t) }
  }, [pos])

  const onPhotos = async (e) => {
    const files = Array.from(e.target.files || [])
    if (photos.length + files.length > 5) return toast.error('Máx. 5 fotos')
    const oversize = files.find(f => f.size > 3 * 1024 * 1024)
    if (oversize) return toast.error('Foto muito grande (máx. 3MB cada)')
    const dataUrls = await Promise.all(files.map(fileToDataUrl))
    setPhotos([...photos, ...dataUrls])
  }
  const removePhoto = (i) => setPhotos(photos.filter((_, idx) => idx !== i))

  const doCreate = async () => {
    setLoading(true)
    try {
      await api('/issues', { method: 'POST', body: { ...form, userId: user.id, userName: user.name, lat: pos[0], lng: pos[1], photos } })
      toast.success('Ocorrência registrada! ✅')
      setForm({ title: '', description: '', category: 'buraco', address: '', neighborhood: '', city: user.city || 'Floriano', state: user.state || 'PI' })
      setPhotos([]); setDupCheck(null)
      onCreated()
    } catch (e) { toast.error(e.message) }
    finally { setLoading(false) }
  }

  const confirmExisting = async (issueId) => {
    setConfirming(issueId)
    try {
      const r = await api(`/issues/${issueId}/like`, { method: 'POST', body: { userId: user.id } })
      toast.success(`Você confirmou este problema! Total: ${r.likes} confirmação(ões) 👍`)
      setDupCheck(null); onCreated()
    } catch (e) { toast.error(e.message) }
    finally { setConfirming(null) }
  }

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      // Detecta duplicatas próximas (mesma categoria, 100m de raio)
      const { matches } = await api('/issues/nearby', { method: 'POST', body: { lat: pos[0], lng: pos[1], category: form.category, radius: 100 } })
      // Ignora ocorrências do próprio usuário
      const others = matches.filter(m => m.userId !== user.id)
      if (others.length > 0) {
        setDupCheck({ matches: others })
        setLoading(false)
        return
      }
      await doCreate()
    } catch (e) { toast.error(e.message); setLoading(false) }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl flex items-center gap-2"><PlusCircle className="text-primary" /> Nova Ocorrência</CardTitle>
        <CardDescription>Relate um problema urbano. Até 5 fotos, +10 pontos por registro.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <Label>Categoria</Label>
              <Select value={form.category} onValueChange={v => setForm({ ...form, category: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}><div className="flex items-center gap-2"><c.icon className="h-4 w-4" /> {c.label}</div></SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div><Label>Título</Label><Input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Ex: Buraco na Av. Paulista" /></div>
            <div><Label>Descrição</Label><Textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={3} /></div>
            <div><Label>Endereço</Label><Input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="Rua, nº" /></div>
            <div><Label>Bairro</Label><Input value={form.neighborhood} onChange={e => setForm({ ...form, neighborhood: e.target.value })} placeholder="Ex: Centro, Bairro São José" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Cidade</Label><Input value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} /></div>
              <div><Label>Estado</Label><Input value={form.state} onChange={e => setForm({ ...form, state: e.target.value })} maxLength={2} /></div>
            </div>
            <div>
              <Label className="mb-2 block">Fotos ({photos.length}/5)</Label>
              <div className="grid grid-cols-3 gap-2 mb-2">
                {photos.map((p, i) => (
                  <div key={i} className="relative aspect-square">
                    <img src={p} alt="" className="w-full h-full object-cover rounded-lg" />
                    <button type="button" onClick={() => removePhoto(i)} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5"><X className="h-3 w-3" /></button>
                  </div>
                ))}
                {photos.length < 5 && (
                  <label className="aspect-square cursor-pointer border-2 border-dashed rounded-lg flex flex-col items-center justify-center hover:bg-accent transition">
                    <ImagePlus className="h-6 w-6 text-primary" />
                    <span className="text-[10px] mt-1">Adicionar</span>
                    <input type="file" accept="image/*" multiple className="hidden" onChange={onPhotos} />
                  </label>
                )}
              </div>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Localização no mapa</Label>
              <Button type="button" variant="outline" size="sm" onClick={useGPS} disabled={gpsLoading}>
                {gpsLoading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Locate className="mr-1 h-4 w-4" />} Usar GPS
              </Button>
            </div>
            <LocationPicker value={pos} onChange={setPos} />
            <p className="text-xs text-muted-foreground">📍 Clique no mapa para ajustar. Coords: {pos[0].toFixed(4)}, {pos[1].toFixed(4)}</p>
            <Button type="submit" className="w-full h-12 text-base mt-4" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Registrar ocorrência
            </Button>
          </div>
        </form>
      </CardContent>

      <Dialog open={!!dupCheck} onOpenChange={(o) => !o && setDupCheck(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-amber-500" /> Ocorrência parecida detectada</DialogTitle>
            <DialogDescription>
              Encontramos {dupCheck?.matches?.length === 1 ? '1 ocorrência similar' : `${dupCheck?.matches?.length} ocorrências similares`} muito próximas do local que você marcou. Você pode <b>confirmar</b> uma delas em vez de criar uma duplicata.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {dupCheck?.matches?.map(m => {
              const cat = CAT_MAP[m.category] || CAT_MAP.outro
              const cover = (m.photos && m.photos[0]) || m.photo
              const confirmed = m.likedBy?.includes(user.id)
              return (
                <Card key={m.id} className="border-2 border-amber-200 bg-amber-50/40">
                  <CardContent className="p-3 space-y-2">
                    <div className="text-sm text-amber-800 font-semibold">Encontramos uma ocorrência parecida a <span className="text-lg">{m.distance}</span> metros deste local.</div>
                    <div className="flex gap-3 items-start">
                      {cover ? <img src={cover} alt="" className="h-20 w-20 rounded object-cover shrink-0" /> :
                        <div className={`h-20 w-20 rounded flex items-center justify-center shrink-0 ${cat.color}`}><cat.icon className="h-8 w-8 opacity-60" /></div>}
                      <div className="flex-1 min-w-0">
                        <div className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium ${cat.color} mb-1`}>{cat.label}</div>
                        <div className="font-semibold text-sm leading-tight">"{m.title}"</div>
                        <div className="text-xs text-muted-foreground truncate">{m.address}{m.neighborhood && ` — ${m.neighborhood}`}</div>
                        <div className="text-xs text-primary font-semibold mt-1">👍 {m.likes || 0} cidadão(s) já confirmaram este problema.</div>
                      </div>
                    </div>
                    <Button size="sm" className="w-full" disabled={confirming === m.id || confirmed} onClick={() => confirmExisting(m.id)}>
                      {confirming === m.id ? <Loader2 className="h-4 w-4 animate-spin" /> : (confirmed ? '✓ Você já confirmou' : '👍 Confirmar esta ocorrência')}
                    </Button>
                  </CardContent>
                </Card>
              )
            })}
            <div className="border-t pt-3">
              <p className="text-xs text-muted-foreground mb-2">Não é o mesmo problema?</p>
              <Button variant="outline" className="w-full" onClick={doCreate} disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Registrar uma nova mesmo assim
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  )
}

// ================= ISSUE DETAIL DIALOG =================
function IssueDetail({ issue, user, onClose, onChanged }) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [current, setCurrent] = useState(issue)
  useEffect(() => { setCurrent(issue) }, [issue])
  if (!current) return null
  const cat = CAT_MAP[current.category] || CAT_MAP.outro
  const liked = current.likedBy?.includes(user.id)
  const photos = current.photos && current.photos.length ? current.photos : (current.photo ? [current.photo] : [])

  const toggleLike = async () => {
    try {
      const r = await api(`/issues/${current.id}/like`, { method: 'POST', body: { userId: user.id } })
      setCurrent({ ...current, likes: r.likes, likedBy: r.liked ? [...(current.likedBy || []), user.id] : (current.likedBy || []).filter(u => u !== user.id) })
      onChanged?.()
    } catch (e) { toast.error(e.message) }
  }
  const sendComment = async (e) => {
    e.preventDefault(); if (!text.trim()) return
    setSending(true)
    try {
      const r = await api(`/issues/${current.id}/comment`, { method: 'POST', body: { userId: user.id, userName: user.name, text: text.trim() } })
      setCurrent({ ...current, comments: [...(current.comments || []), r.comment] })
      setText(''); onChanged?.()
    } catch (e) { toast.error(e.message) }
    finally { setSending(false) }
  }

  const deleteComment = async (commentId) => {
    try {
      await api(`/issues/${current.id}/comment/${commentId}?userId=${user.id}`, { method: 'DELETE' })
      setCurrent({ ...current, comments: (current.comments || []).filter(c => c.id !== commentId) })
      toast.success('Comentário excluído')
      onChanged?.()
    } catch (e) { toast.error(e.message) }
  }

  const isGov = user.role === 'gov'

  return (
    <Dialog open={!!issue} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2 mb-1">
            <div className={`px-2 py-0.5 rounded-full text-xs font-medium ${cat.color}`}>{cat.label}</div>
            <Badge variant="outline" className={STATUS_STYLE[current.status]}>{current.status}</Badge>
          </div>
          <DialogTitle>{current.title}</DialogTitle>
          <DialogDescription className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {current.address || current.city} · {fmtDate(current.createdAt)}</DialogDescription>
        </DialogHeader>

        {photos.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            {photos.map((p, i) => <img key={i} src={p} alt="" className="rounded-lg object-cover w-full h-40" />)}
          </div>
        )}
        {current.description && <p className="text-sm text-muted-foreground">{current.description}</p>}

        {current.status === 'Resolvido' && current.photosAfter?.length > 0 && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
            <div className="text-sm font-semibold text-emerald-800 mb-2 flex items-center gap-1"><CheckCircle2 className="h-4 w-4" /> Resolvido {current.resolvedBy && `por ${current.resolvedBy}`}</div>
            <div className="grid grid-cols-2 gap-2">
              {current.photosAfter.map((p, i) => <img key={i} src={p} alt="" className="rounded-lg object-cover w-full h-32" />)}
            </div>
          </div>
        )}

        <div className="flex items-center gap-3 border-t pt-3">
          <Button variant={liked ? 'default' : 'outline'} size="sm" onClick={toggleLike}>
            <ThumbsUp className={`h-4 w-4 mr-1 ${liked ? 'fill-current' : ''}`} /> {liked ? 'Você confirmou' : 'Confirmo este problema'} · {current.likes || 0}
          </Button>
          <div className="text-sm text-muted-foreground flex items-center gap-1"><MessageCircle className="h-4 w-4" /> {(current.comments || []).length}</div>
        </div>

        {current.history?.length > 0 && (
          <div className="space-y-2 border-t pt-3">
            <div className="text-sm font-semibold">Histórico</div>
            {current.history.map((h, i) => (
              <div key={i} className="flex items-start gap-2 text-xs">
                <div className="mt-1 h-2 w-2 rounded-full bg-primary shrink-0" />
                <div><span className="font-semibold">{h.status}</span> · {fmtDateTime(h.at)} {h.note && `— ${h.note}`}</div>
              </div>
            ))}
          </div>
        )}

        <div className="border-t pt-3 space-y-3">
          <div className="text-sm font-semibold">Comentários ({(current.comments || []).length})</div>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {(current.comments || []).map(c => {
              const canDelete = c.userId === user.id || current.userId === user.id || isGov
              return (
                <div key={c.id} className="flex items-start gap-2 group">
                  <Avatar className="h-7 w-7"><AvatarFallback className="text-xs bg-primary/10 text-primary">{c.userName?.[0]?.toUpperCase()}</AvatarFallback></Avatar>
                  <div className="flex-1 bg-muted/50 rounded-lg p-2 relative">
                    <div className="text-xs font-semibold">{c.userName} · <span className="font-normal text-muted-foreground">{fmtDateTime(c.at)}</span></div>
                    <div className="text-sm break-words">{c.text}</div>
                    {canDelete && (
                      <button onClick={() => deleteComment(c.id)} title="Excluir comentário" className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition text-destructive hover:bg-destructive/10 rounded p-1">
                        <Trash className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
            {(!current.comments || current.comments.length === 0) && <div className="text-xs text-muted-foreground italic">Seja o primeiro a comentar.</div>}
          </div>
          <form onSubmit={sendComment} className="flex gap-2">
            <Input value={text} onChange={e => setText(e.target.value)} placeholder="Deixe um comentário..." />
            <Button type="submit" disabled={sending || !text.trim()}><Send className="h-4 w-4" /></Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ================= RESOLVE DIALOG =================
function ResolveDialog({ issue, onClose, onResolved }) {
  const [photos, setPhotos] = useState([])
  const [org, setOrg] = useState('')
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(false)
  if (!issue) return null

  const onFiles = async (e) => {
    const files = Array.from(e.target.files || [])
    if (photos.length + files.length > 5) return toast.error('Máx. 5 fotos')
    const arr = await Promise.all(files.map(fileToDataUrl))
    setPhotos([...photos, ...arr])
  }

  const submit = async (e) => {
    e.preventDefault()
    if (photos.length === 0) return toast.error('Adicione ao menos 1 foto do "depois"')
    setLoading(true)
    try {
      await api(`/issues/${issue.id}/resolve`, { method: 'POST', body: { photosAfter: photos, resolvedBy: org, note } })
      toast.success('Ocorrência resolvida! +25 pts 🎉')
      onResolved()
    } catch (e) { toast.error(e.message) }
    finally { setLoading(false) }
  }

  return (
    <Dialog open={!!issue} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Marcar como Resolvida</DialogTitle>
          <DialogDescription>Envie foto(s) do "depois" para entrar na galeria de Melhorias.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <Label>Órgão / Responsável (opcional)</Label>
            <Input value={org} onChange={e => setOrg(e.target.value)} placeholder="Ex: Prefeitura, CET, etc." />
          </div>
          <div>
            <Label>Observação</Label>
            <Textarea value={note} onChange={e => setNote(e.target.value)} rows={2} placeholder="Detalhes..." />
          </div>
          <div>
            <Label className="mb-2 block">Fotos do depois ({photos.length}/5)</Label>
            <div className="grid grid-cols-3 gap-2">
              {photos.map((p, i) => (
                <div key={i} className="relative aspect-square">
                  <img src={p} className="w-full h-full object-cover rounded-lg" />
                  <button type="button" onClick={() => setPhotos(photos.filter((_, x) => x !== i))} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5"><X className="h-3 w-3" /></button>
                </div>
              ))}
              {photos.length < 5 && (
                <label className="aspect-square cursor-pointer border-2 border-dashed rounded-lg flex items-center justify-center hover:bg-accent">
                  <ImagePlus className="h-6 w-6 text-primary" />
                  <input type="file" accept="image/*" multiple className="hidden" onChange={onFiles} />
                </label>
              )}
            </div>
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Confirmar resolução
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ================= PROFILE VIEW =================
function ProfileView({ user, onUpdated }) {
  const [data, setData] = useState(null)
  const [edit, setEdit] = useState({ name: user.name, phone: user.phone || '', city: user.city || '', state: user.state || '' })
  const [pwd, setPwd] = useState('')
  const [saving, setSaving] = useState(false)

  const load = async () => {
    try { const r = await api(`/users/${user.id}`); setData(r) } catch (e) { toast.error(e.message) }
  }
  useEffect(() => { load() }, [user.points, user.id, user.avatar])

  const onAvatar = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) return toast.error('Foto muito grande (máx. 2MB)')
    try {
      const dataUrl = await fileToDataUrl(file)
      const { user: updated } = await api(`/users/${user.id}`, { method: 'PATCH', body: { avatar: dataUrl } })
      onUpdated(updated)
      toast.success('Foto de perfil atualizada!')
      load()
    } catch (err) { toast.error(err.message) }
  }

  const save = async (e) => {
    e.preventDefault(); setSaving(true)
    try {
      const body = { ...edit }; if (pwd) body.password = pwd
      const { user: updated } = await api(`/users/${user.id}`, { method: 'PATCH', body })
      localStorage.setItem('civu_user', JSON.stringify(updated))
      onUpdated(updated); setPwd(''); toast.success('Perfil atualizado')
      load()
    } catch (e) { toast.error(e.message) }
    finally { setSaving(false) }
  }

  if (!data) return <Card><CardContent className="py-12 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" /></CardContent></Card>
  const { user: u, achievements, stats } = data
  const nextThreshold = u.level.tier === 4 ? 500 : (u.level.tier === 3 ? 500 : u.level.tier === 2 ? 200 : 50)
  const prevThreshold = u.level.tier === 1 ? 0 : (u.level.tier === 2 ? 50 : u.level.tier === 3 ? 200 : 500)
  const progress = u.level.tier === 4 ? 100 : Math.min(100, ((u.points - prevThreshold) / (nextThreshold - prevThreshold)) * 100)

  return (
    <div className="grid md:grid-cols-3 gap-6">
      <Card className="md:col-span-1">
        <CardContent className="pt-6 text-center">
          <div className="relative mx-auto h-24 w-24 group">
            {u.avatar ? (
              <img src={u.avatar} alt={u.name} className="h-24 w-24 rounded-full object-cover shadow-lg border-4 border-primary/20" />
            ) : (
              <div className="h-24 w-24 rounded-full civu-gradient flex items-center justify-center text-white text-4xl font-bold shadow-lg">
                {u.name?.[0]?.toUpperCase()}
              </div>
            )}
            <label className="absolute bottom-0 right-0 h-8 w-8 rounded-full bg-primary text-white flex items-center justify-center cursor-pointer shadow-md hover:bg-primary/90 transition" title="Alterar foto">
              <Camera className="h-4 w-4" />
              <input type="file" accept="image/*" className="hidden" onChange={onAvatar} />
            </label>
          </div>
          <h2 className="text-xl font-bold mt-4">{u.name}</h2>
          <div className="text-sm text-muted-foreground">{u.city}{u.state && `, ${u.state}`}</div>
          <div className="mt-4 p-3 rounded-lg" style={{ background: u.level.color + '15' }}>
            <div className="flex items-center justify-center gap-2 font-semibold" style={{ color: u.level.color }}>
              <Sparkles className="h-4 w-4" /> {u.level.name}
            </div>
            <div className="text-2xl font-bold mt-1" style={{ color: u.level.color }}>{u.points} pts</div>
            {u.level.tier < 4 && (
              <>
                <Progress value={progress} className="mt-2 h-2" />
                <div className="text-[11px] text-muted-foreground mt-1">{nextThreshold - u.points} pts para o próximo nível</div>
              </>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 mt-4 text-center">
            <div className="p-2 bg-muted rounded"><div className="text-lg font-bold">{stats.total}</div><div className="text-[10px] text-muted-foreground">Ocorrências</div></div>
            <div className="p-2 bg-muted rounded"><div className="text-lg font-bold">{stats.resolved}</div><div className="text-[10px] text-muted-foreground">Resolvidas</div></div>
            <div className="p-2 bg-muted rounded"><div className="text-lg font-bold">{stats.likesReceived}</div><div className="text-[10px] text-muted-foreground">Curtidas</div></div>
          </div>
        </CardContent>
      </Card>

      <div className="md:col-span-2 space-y-6">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Award className="text-amber-500" /> Conquistas</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {achievements.map(a => (
                <div key={a.id} className={`p-3 rounded-lg border text-center transition ${a.unlocked ? 'bg-amber-50 border-amber-200' : 'bg-muted/50 opacity-50'}`}>
                  <div className={`text-3xl ${a.unlocked ? 'animate-float' : 'grayscale'}`}>{a.emoji}</div>
                  <div className="text-xs font-semibold mt-1">{a.label}</div>
                  <div className="text-[10px] text-muted-foreground">{a.desc}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Editar dados</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={save} className="grid sm:grid-cols-2 gap-3">
              <div><Label>Nome</Label><Input value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} /></div>
              <div><Label>Telefone</Label><Input value={edit.phone} onChange={e => setEdit({ ...edit, phone: e.target.value })} /></div>
              <div><Label>Cidade</Label><Input value={edit.city} onChange={e => setEdit({ ...edit, city: e.target.value })} /></div>
              <div><Label>Estado</Label><Input value={edit.state} onChange={e => setEdit({ ...edit, state: e.target.value })} maxLength={2} /></div>
              <div className="sm:col-span-2"><Label>Nova senha (opcional)</Label><Input type="password" value={pwd} onChange={e => setPwd(e.target.value)} placeholder="Deixe em branco para manter" /></div>
              <Button type="submit" disabled={saving} className="sm:col-span-2">
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Salvar alterações
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ================= IMPROVEMENTS VIEW (before/after) =================
function ImprovementsView({ onOpen }) {
  const [items, setItems] = useState(null)
  useEffect(() => {
    api('/issues?status=Resolvido').then(r => setItems(r.issues)).catch(() => setItems([]))
  }, [])
  if (!items) return <Card><CardContent className="py-12 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" /></CardContent></Card>
  if (items.length === 0) return <Card><CardContent className="py-16 text-center text-muted-foreground"><Sparkles className="h-12 w-12 mx-auto mb-3 opacity-50" /><p>Nenhuma melhoria ainda. Vamos transformar a cidade juntos!</p></CardContent></Card>
  return (
    <div className="space-y-4">
      <Card className="civu-gradient text-white border-0">
        <CardContent className="pt-6">
          <div className="flex items-center gap-3">
            <Sparkles className="h-8 w-8" />
            <div>
              <div className="text-2xl font-bold">{items.length} melhorias na sua cidade</div>
              <div className="text-sm text-white/80">Veja o antes e o depois de cada transformação</div>
            </div>
          </div>
        </CardContent>
      </Card>
      <div className="grid md:grid-cols-2 gap-4">
        {items.map(i => {
          const beforePhotos = (i.photos && i.photos.length > 0) ? i.photos : (i.photo ? [i.photo] : [])
          const before = beforePhotos[0]
          const afterPhotos = i.photosAfter || []
          const after = afterPhotos[0]
          const cat = CAT_MAP[i.category] || CAT_MAP.outro
          return (
            <Card key={i.id} className="overflow-hidden hover:shadow-lg transition cursor-pointer" onClick={() => onOpen(i)}>
              <div className="grid grid-cols-2">
                <div className="relative">
                  {before ? <img src={before} alt="antes" className="w-full h-48 object-cover" /> : <div className={`h-48 flex items-center justify-center ${cat.color}`}><cat.icon className="h-12 w-12 opacity-40" /></div>}
                  <div className="absolute top-2 left-2 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded">ANTES</div>
                  {beforePhotos.length > 1 && <div className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded-full flex items-center gap-0.5"><Camera className="h-2.5 w-2.5" />{beforePhotos.length}</div>}
                </div>
                <div className="relative">
                  {after ? <img src={after} alt="depois" className="w-full h-48 object-cover" /> : <div className="h-48 flex items-center justify-center bg-emerald-50 dark:bg-emerald-950"><CheckCircle2 className="h-12 w-12 text-emerald-500" /></div>}
                  <div className="absolute top-2 left-2 bg-emerald-500 text-white text-xs font-bold px-2 py-1 rounded">DEPOIS</div>
                  {afterPhotos.length > 1 && <div className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded-full flex items-center gap-0.5"><Camera className="h-2.5 w-2.5" />{afterPhotos.length}</div>}
                </div>
              </div>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <div className={`px-2 py-0.5 rounded-full text-xs font-medium ${cat.color}`}>{cat.label}</div>
                  <Badge variant="outline" className={STATUS_STYLE['Resolvido']}>Resolvido</Badge>
                </div>
                <h3 className="font-semibold">{i.title}</h3>
                <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1"><MapPin className="h-3 w-3" /> {i.address || i.city}</div>
                {i.resolvedBy && <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1"><Building2 className="h-3 w-3" /> {i.resolvedBy}</div>}
                {i.resolvedAt && <div className="text-xs text-muted-foreground">Concluído em {fmtDate(i.resolvedAt)}</div>}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}

// ================= ISSUE CARD =================
function IssueCard({ issue, user, owner = false, onOpen, onResolveClick, onStatusChange, onDelete, onEdit }) {
  const cat = CAT_MAP[issue.category] || CAT_MAP.outro
  const Icon = cat.icon
  const photos = (issue.photos && issue.photos.length > 0) ? issue.photos : (issue.photo ? [issue.photo] : [])
  const cover = photos[0]
  const liked = issue.likedBy?.includes(user.id)
  return (
    <Card className="overflow-hidden hover:shadow-lg transition cursor-pointer" onClick={() => onOpen(issue)}>
      {cover ? (
        <div className="relative">
          <img src={cover} alt={issue.title} className="w-full h-48 object-cover" />
          {photos.length > 1 && (
            <div className="absolute bottom-2 right-2 bg-black/60 text-white text-xs px-2 py-0.5 rounded-full flex items-center gap-1">
              <Camera className="h-3 w-3" /> {photos.length}
            </div>
          )}
        </div>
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
        <div className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" /> {issue.address || issue.city}</div>
        <div className="flex items-center justify-between pt-2 border-t">
          <div className="flex items-center gap-3 text-xs">
            <span className={`flex items-center gap-1 ${liked ? 'text-primary font-semibold' : 'text-muted-foreground'}`} title="Cidadãos que confirmaram este problema"><ThumbsUp className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} /> {issue.likes || 0}</span>
            <span className="flex items-center gap-1 text-muted-foreground"><MessageCircle className="h-3.5 w-3.5" /> {(issue.comments || []).length}</span>
          </div>
          <div className="text-xs text-muted-foreground">{fmtDate(issue.createdAt)}</div>
        </div>
        {owner && (
          <div className="flex gap-2 pt-2" onClick={e => e.stopPropagation()}>
            {issue.status !== 'Resolvido' && issue.status !== 'Cancelado' && onEdit && (
              <Button size="sm" variant="outline" className="flex-1" onClick={() => onEdit(issue)}><Edit className="h-4 w-4 mr-1" /> Editar</Button>
            )}
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="outline" className="flex-1 text-destructive hover:bg-destructive/10 border-destructive/40"><Trash className="h-4 w-4 mr-1" /> Excluir</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Excluir ocorrência?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Esta ação não pode ser desfeita. A ocorrência "{issue.title}" será removida permanentemente junto com seus comentários e curtidas.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={() => onDelete(issue.id)} className="bg-destructive hover:bg-destructive/90">Excluir</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ================= REWARDS =================
const REWARD_CATEGORIES = [
  { value: 'all', label: 'Todas', emoji: '🎁' },
  { value: 'supermercado', label: 'Supermercado', emoji: '🛒' },
  { value: 'viagens', label: 'Viagens', emoji: '✈️' },
  { value: 'alimentacao', label: 'Alimentação', emoji: '🍔' },
  { value: 'lazer', label: 'Lazer', emoji: '🎬' },
  { value: 'farmacia', label: 'Farmácia', emoji: '💊' },
  { value: 'transporte', label: 'Transporte', emoji: '🚗' },
  { value: 'compras', label: 'Compras', emoji: '📦' },
]

function RewardsView({ user, onUpdated, onChange }) {
  const [rewards, setRewards] = useState([])
  const [redemptions, setRedemptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [cat, setCat] = useState('all')
  const [redeeming, setRedeeming] = useState(null)
  const [justRedeemed, setJustRedeemed] = useState(null)
  const [copied, setCopied] = useState(false)

  const load = async () => {
    try {
      const [a, b] = await Promise.all([api('/rewards'), api('/redemptions?userId=' + user.id)])
      setRewards(a.rewards); setRedemptions(b.redemptions)
    } catch (e) { toast.error(e.message) }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [user.points])

  const redeem = async (r) => {
    if ((user.points || 0) < r.cost) return toast.error('Pontos insuficientes')
    setRedeeming(r.id)
    try {
      const res = await api('/rewards/redeem', { method: 'POST', body: { userId: user.id, rewardId: r.id } })
      onUpdated({ ...user, points: res.points })
      onChange?.()
      setJustRedeemed(res.redemption)
      load()
      toast.success('Recompensa resgatada! 🎉')
    } catch (e) { toast.error(e.message) }
    finally { setRedeeming(null) }
  }

  const filtered = cat === 'all' ? rewards : rewards.filter(r => r.category === cat)
  const points = user.points || 0

  if (loading) return <Card><CardContent className="py-12 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" /></CardContent></Card>

  return (
    <div className="space-y-6">
      <div className="civu-gradient rounded-2xl p-6 md:p-8 text-white shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="text-white/80 text-sm flex items-center gap-1"><Gift className="h-4 w-4" /> Sua carteira CIVU</div>
            <div className="text-4xl md:text-5xl font-bold mt-1">{points} <span className="text-2xl font-normal">pts</span></div>
            <div className="text-white/90 mt-1 text-sm">Ao resgatar, você recebe um código no formato <span className="font-mono bg-white/20 px-1.5 py-0.5 rounded">CIVU-XXXX-XXXX</span> para validar no parceiro.</div>
          </div>
          <div className="text-right">
            <div className="text-white/80 text-sm">Recompensas resgatadas</div>
            <div className="text-3xl font-bold">{redemptions.length}</div>
          </div>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2">
        {REWARD_CATEGORIES.map(c => (
          <button key={c.value} onClick={() => setCat(c.value)}
            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition ${cat === c.value ? 'bg-primary text-white' : 'bg-muted text-foreground hover:bg-accent'}`}>
            <span className="mr-1">{c.emoji}</span> {c.label}
          </button>
        ))}
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map(r => {
          const canRedeem = points >= r.cost
          return (
            <Card key={r.id} className={`overflow-hidden transition ${canRedeem ? 'hover:shadow-lg' : 'opacity-70'}`}>
              <div className="h-32 flex items-center justify-center text-6xl" style={{ background: `linear-gradient(135deg, ${r.color}22, ${r.color}44)` }}>
                {r.icon}
              </div>
              <CardContent className="p-4 space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: r.color }}>{r.partner}</div>
                <h3 className="font-semibold leading-tight">{r.title}</h3>
                <p className="text-xs text-muted-foreground line-clamp-2">{r.description}</p>
                <div className="flex items-center justify-between pt-2 border-t">
                  <div className="flex items-center gap-1 font-bold text-primary"><Trophy className="h-4 w-4" /> {r.cost} pts</div>
                  <Button size="sm" disabled={!canRedeem || redeeming === r.id} onClick={() => redeem(r)}>
                    {redeeming === r.id ? <Loader2 className="h-4 w-4 animate-spin" /> : (canRedeem ? 'Resgatar' : 'Insuficiente')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {redemptions.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Ticket className="h-5 w-5 text-primary" /> Meus Cupons</CardTitle><CardDescription>Códigos resgatados — use nos parceiros</CardDescription></CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 gap-3">
              {redemptions.map(r => (
                <div key={r.id} className="p-3 border rounded-lg bg-emerald-50 border-emerald-200">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-2xl">{r.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm truncate">{r.title}</div>
                      <div className="text-xs text-muted-foreground">{r.partner} · {fmtDate(r.redeemedAt)}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 bg-white p-2 rounded border border-emerald-300">
                    <code className="text-sm font-mono font-bold flex-1">{r.code}</code>
                    <button onClick={() => { navigator.clipboard.writeText(r.code); toast.success('Código copiado!') }} className="text-primary hover:text-primary/80 p-1">
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={!!justRedeemed} onOpenChange={(o) => !o && setJustRedeemed(null)}>
        <DialogContent className="max-w-sm">
          <div className="text-center py-4">
            <div className="text-6xl mb-3 animate-float">{justRedeemed?.icon}</div>
            <DialogTitle className="text-2xl">Parabéns! 🎉</DialogTitle>
            <DialogDescription className="mt-2">Você resgatou <b>{justRedeemed?.title}</b></DialogDescription>
            <div className="mt-4 p-4 bg-emerald-50 border-2 border-dashed border-emerald-400 rounded-lg">
              <div className="text-xs text-muted-foreground mb-1">Seu código:</div>
              <div className="text-2xl font-mono font-bold text-emerald-700">{justRedeemed?.code}</div>
            </div>
            <Button className="mt-4 w-full" onClick={() => { navigator.clipboard.writeText(justRedeemed?.code || ''); setCopied(true); setTimeout(() => setCopied(false), 2000) }}>
              {copied ? <><Check className="h-4 w-4 mr-1" /> Copiado!</> : <><Copy className="h-4 w-4 mr-1" /> Copiar código</>}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ================= SETTINGS =================
function SettingsView({ user, onLogout, onUserUpdated }) {
  const { theme, setTheme } = useTheme()
  const { canInstall, installed, install } = useInstallPWA()
  const [orgName, setOrgName] = useState(user.orgName || '')
  const [savingOrg, setSavingOrg] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(null) // 'terms' | 'privacy' | 'help' | 'account'  const [downloading, setDownloading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [prefs, setPrefs] = useState(() => {
    if (typeof window === 'undefined') return {}
    try { return JSON.parse(localStorage.getItem('civu_prefs') || '{}') } catch { return {} }
  })
  const set = (k, v) => {
    const next = { ...prefs, [k]: v }
    setPrefs(next)
    localStorage.setItem('civu_prefs', JSON.stringify(next))
    toast.success('Preferência salva')
  }

  const toggleGov = async (enable) => {
    setSavingOrg(true)
    try {
      const body = { role: enable ? 'gov' : 'citizen' }
      if (enable && orgName) body.orgName = orgName
      const { user: updated } = await api(`/users/${user.id}`, { method: 'PATCH', body })
      onUserUpdated(updated)
      toast.success(enable ? 'Modo Órgão ativado!' : 'Modo cidadão restaurado')
    } catch (e) { toast.error(e.message) }
    finally { setSavingOrg(false) }
  }

  const saveOrgName = async () => {
    if (!orgName.trim()) return
    setSavingOrg(true)
    try {
      const { user: updated } = await api(`/users/${user.id}`, { method: 'PATCH', body: { orgName } })
      onUserUpdated(updated); toast.success('Nome do órgão salvo')
    } catch (e) { toast.error(e.message) }
    finally { setSavingOrg(false) }
  }

  const downloadData = async () => {
    setDownloading(true)
    try {
      const data = await api(`/users/${user.id}/export`)
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url; a.download = `civu-meus-dados-${user.id.slice(0, 8)}-${new Date().toISOString().slice(0, 10)}.json`
      a.click(); URL.revokeObjectURL(url)
      toast.success('Seus dados foram baixados 📥')
    } catch (e) { toast.error(e.message) }
    finally { setDownloading(false) }
  }

  const deleteAccount = async () => {
    setDeleting(true)
    try {
      await api(`/users/${user.id}`, { method: 'DELETE' })
      toast.success('Conta excluída permanentemente')
      onLogout()
    } catch (e) { toast.error(e.message); setDeleting(false) }
  }

  const isGov = user.role === 'gov'
  const isIOS = typeof window !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent)

  return (
    <div className="max-w-3xl space-y-6">
      {/* MINHA CONTA */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><User className="h-5 w-5 text-primary" /> Minha conta</CardTitle><CardDescription>Informações e edição do seu perfil</CardDescription></CardHeader>
        <CardContent className="space-y-2">
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div><div className="text-xs text-muted-foreground">Nome</div><div className="font-medium">{user.name}</div></div>
            <div><div className="text-xs text-muted-foreground">E-mail</div><div className="font-medium">{user.email}</div></div>
            <div><div className="text-xs text-muted-foreground">Cidade</div><div className="font-medium">{user.city || '—'} {user.state && `/ ${user.state}`}</div></div>
            <div><div className="text-xs text-muted-foreground">Pontuação</div><div className="font-medium">{user.points || 0} pts</div></div>
          </div>
          <p className="text-xs text-muted-foreground pt-2">Vá para a aba <b>Perfil</b> para editar seus dados e senha.</p>
        </CardContent>
      </Card>

      {/* APARÊNCIA */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Sun className="h-5 w-5 text-primary" /> Aparência</CardTitle><CardDescription>Personalize o visual do CIVU</CardDescription></CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-sm">Modo escuro</div>
              <div className="text-xs text-muted-foreground">Reduz o brilho da tela e economiza bateria</div>
            </div>
            <div className="flex gap-1 p-1 bg-muted rounded-lg">
              <button onClick={() => setTheme('light')} className={`px-3 py-1.5 rounded-md text-sm flex items-center gap-1 transition ${theme === 'light' ? 'bg-background shadow' : ''}`}><Sun className="h-4 w-4" /> Claro</button>
              <button onClick={() => setTheme('dark')} className={`px-3 py-1.5 rounded-md text-sm flex items-center gap-1 transition ${theme === 'dark' ? 'bg-background shadow' : ''}`}><Moon className="h-4 w-4" /> Escuro</button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* INSTALAR APP */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Download className="h-5 w-5 text-primary" /> Instalar aplicativo</CardTitle><CardDescription>Use o CIVU offline e receba notificações no dispositivo</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          {installed ? (
            <div className="flex items-center gap-2 text-emerald-600"><CheckCircle2 className="h-5 w-5" /> App instalado no dispositivo</div>
          ) : (
            <>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="p-3 border rounded-lg">
                  <div className="flex items-center gap-2 mb-2"><span className="text-lg">🤖</span> <b className="text-sm">Android</b></div>
                  <p className="text-xs text-muted-foreground mb-2">Chrome/Edge/Samsung Browser: toque no botão abaixo ou no menu ⋮ → "Instalar app / Adicionar à tela inicial".</p>
                  <Button size="sm" onClick={install} className="w-full"><Download className="h-3 w-3 mr-1" /> Instalar</Button>
                </div>
                <div className="p-3 border rounded-lg">
                  <div className="flex items-center gap-2 mb-2"><span className="text-lg">🍎</span> <b className="text-sm">iPhone/iPad</b></div>
                  <p className="text-xs text-muted-foreground">Safari: toque em <b>Compartilhar</b> <span className="inline-block px-1.5 py-0.5 bg-muted rounded">⎋</span> → <b>"Adicionar à Tela de Início"</b>.</p>
                  {isIOS && <div className="mt-2 text-[11px] text-primary">✓ Você está no iOS — siga as instruções acima.</div>}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* MODO ÓRGÃO */}
      {user.isMaster && (
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Building2 className="h-5 w-5 text-primary" /> Modo Órgão Público</CardTitle><CardDescription>Ative para gerenciar ocorrências como representante de um órgão público</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          {isGov && (
            <div className="flex gap-2">
              <Input value={orgName} onChange={e => setOrgName(e.target.value)} placeholder="Nome do órgão (ex: Prefeitura de Floriano)" />
              <Button onClick={saveOrgName} disabled={savingOrg}>Salvar</Button>
            </div>
          )}
          <SettingRow
            label={isGov ? 'Modo Órgão ativo' : 'Ativar Modo Órgão'}
            desc={isGov ? 'Você pode acessar o painel do órgão e gerenciar todas as ocorrências' : 'Desbloqueia o painel de gestão para atualizar status de ocorrências'}
            checked={isGov}
            onChange={toggleGov}
          />
          {isGov && <p className="text-xs text-muted-foreground">💡 Cheque o item "Painel do Órgão" no menu lateral para gerenciar ocorrências.</p>}
        </CardContent>
      </Card>
      )}

      {/* NOTIFICAÇÕES */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Bell className="h-5 w-5 text-primary" /> Notificações</CardTitle><CardDescription>Escolha o que quer receber</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <SettingRow label="Mudanças de status" desc="Ser avisado quando o status da sua ocorrência mudar" checked={prefs.notifStatus !== false} onChange={v => set('notifStatus', v)} />
          <SettingRow label="Novos comentários" desc="Receber notificação quando comentarem em suas ocorrências" checked={prefs.notifComments !== false} onChange={v => set('notifComments', v)} />
          <SettingRow label="Recompensas e promoções" desc="Novas ofertas de parceiros" checked={prefs.notifRewards !== false} onChange={v => set('notifRewards', v)} />
        </CardContent>
      </Card>

      {/* SEGURANÇA */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Shield className="h-5 w-5 text-primary" /> Segurança</CardTitle><CardDescription>Proteja sua conta</CardDescription></CardHeader>
        <CardContent className="space-y-2">
          <div className="text-sm space-y-1">
            <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> E-mail confirmado: <b>{user.email}</b></div>
            <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Senha com no mínimo 6 caracteres, letra + número</div>
            <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Recuperação de senha por código de 6 dígitos</div>
          </div>
          <p className="text-xs text-muted-foreground pt-2">Para trocar sua senha, use "Esqueceu a senha?" na tela de login ou vá em <b>Perfil</b>.</p>
        </CardContent>
      </Card>

      {/* PRIVACIDADE E DADOS (LGPD) */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Shield className="h-5 w-5 text-primary" /> Privacidade e dados <Badge variant="outline" className="text-[10px]">LGPD</Badge></CardTitle><CardDescription>Conforme Lei Geral de Proteção de Dados (Lei nº 13.709/2018)</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <SettingRow label="Perfil público" desc="Permitir que outros cidadãos vejam seu nome nas ocorrências" checked={prefs.publicProfile !== false} onChange={v => set('publicProfile', v)} />
          <SettingRow label="Mostrar localização exata" desc="Exibir coordenadas precisas ou apenas região" checked={prefs.showLocation !== false} onChange={v => set('showLocation', v)} />
          <SettingRow label="Análise de uso anônima" desc="Ajudar a melhorar o CIVU com métricas anônimas" checked={prefs.analytics !== false} onChange={v => set('analytics', v)} />
          <div className="pt-2 space-y-2">
            <Button variant="outline" onClick={downloadData} disabled={downloading} className="w-full justify-start">
              {downloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
              Baixar meus dados (JSON)
            </Button>
            <p className="text-xs text-muted-foreground">Exporta em JSON: perfil, ocorrências, comentários e resgates.</p>
          </div>
        </CardContent>
      </Card>

      {/* TERMOS DE USO */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5 text-primary" /> Termos de uso</CardTitle></CardHeader>
        <CardContent>
          <Button variant="outline" className="w-full justify-start" onClick={() => setDialogOpen('terms')}>Ler os Termos de Uso</Button>
        </CardContent>
      </Card>

      {/* POLÍTICA DE PRIVACIDADE */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Shield className="h-5 w-5 text-primary" /> Política de Privacidade</CardTitle><CardDescription>Como tratamos seus dados pessoais</CardDescription></CardHeader>
        <CardContent>
          <Button variant="outline" className="w-full justify-start" onClick={() => setDialogOpen('privacy')}>Ler Política de Privacidade</Button>
        </CardContent>
      </Card>

      {/* CENTRAL DE AJUDA */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><HelpCircle className="h-5 w-5 text-primary" /> Central de ajuda</CardTitle><CardDescription>Perguntas frequentes e suporte</CardDescription></CardHeader>
        <CardContent>
          <Button variant="outline" className="w-full justify-start" onClick={() => setDialogOpen('help')}>Abrir Central de Ajuda</Button>
        </CardContent>
      </Card>

      {/* IDIOMA */}
      <Card>
        <CardHeader><CardTitle>Idioma</CardTitle></CardHeader>
        <CardContent>
          <Select value={prefs.language || 'pt-BR'} onValueChange={v => set('language', v)}>
            <SelectTrigger className="max-w-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="pt-BR">🇧🇷 Português (Brasil)</SelectItem>
              <SelectItem value="en-US">🇺🇸 English (US)</SelectItem>
              <SelectItem value="es">🇪🇸 Español</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground mt-2">Tradução completa disponível em breve.</p>
        </CardContent>
      </Card>

      {/* SOBRE */}
      <Card>
        <CardHeader><CardTitle>Sobre</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-1">
          <p><b>CIVU</b> · Cidadania Inteligente para a Vida Urbana</p>
          <p>Versão 3.0.0</p>
        </CardContent>
      </Card>

      {/* ZONA DE PERIGO */}
      <Card className="border-destructive/40">
        <CardHeader><CardTitle className="text-destructive">Zona de perigo</CardTitle><CardDescription>Ações irreversíveis</CardDescription></CardHeader>
        <CardContent className="space-y-2">
          <Button variant="outline" onClick={onLogout} className="w-full justify-start"><LogOut className="h-4 w-4 mr-2" /> Sair da conta</Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" className="w-full justify-start"><Trash className="h-4 w-4 mr-2" /> Excluir minha conta permanentemente</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir sua conta?</AlertDialogTitle>
                <AlertDialogDescription>
                  Esta ação é <b>irreversível</b>. Ao continuar:
                  <ul className="list-disc ml-5 mt-2 space-y-1 text-sm">
                    <li>Seu perfil, e-mail e senha serão apagados</li>
                    <li>Suas ocorrências permanecem públicas mas ficam anônimas ("Cidadão")</li>
                    <li>Seus comentários serão removidos</li>
                    <li>Seus pontos e recompensas serão perdidos</li>
                  </ul>
                  <p className="mt-2 text-xs">Conforme a LGPD, você tem o direito de solicitar a exclusão dos seus dados a qualquer momento.</p>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={deleteAccount} disabled={deleting} className="bg-destructive hover:bg-destructive/90">
                  {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Sim, excluir tudo
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>

      {/* TERMS DIALOG */}
      <Dialog open={dialogOpen === 'terms'} onOpenChange={o => !o && setDialogOpen(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Termos de Uso — CIVU</DialogTitle><DialogDescription>Última atualização: {new Date().toLocaleDateString('pt-BR')}</DialogDescription></DialogHeader>
          <div className="text-sm space-y-3 leading-relaxed">
            <p><b>1. Aceitação.</b> Ao usar o CIVU, você concorda com estes Termos e com nossa Política de Privacidade.</p>
            <p><b>2. Finalidade.</b> O CIVU é uma plataforma colaborativa para registro, acompanhamento e resolução de ocorrências urbanas.</p>
            <p><b>3. Cadastro.</b> Você deve fornecer informações verdadeiras. É proibido criar contas falsas ou se passar por terceiros.</p>
            <p><b>4. Conduta.</b> É proibido publicar conteúdo ilegal, ofensivo, discriminatório, difamatório ou que viole direitos autorais.</p>
            <p><b>5. Fotos.</b> Ao enviar imagens, você declara ter direitos sobre elas e concede ao CIVU licença de uso para exibi-las na plataforma.</p>
            <p><b>6. Pontos e Recompensas.</b> Os pontos não têm valor monetário e não podem ser convertidos em dinheiro. Recompensas dependem de parceiros e podem ser alteradas.</p>
            <p><b>7. Órgãos Públicos.</b> O status de "Modo Órgão" é atribuído mediante verificação. Uso indevido resulta em revogação.</p>
            <p><b>8. Responsabilidades.</b> O CIVU não se responsabiliza por prazos de execução dos órgãos públicos parceiros.</p>
            <p><b>9. LGPD.</b> Seus dados pessoais são tratados conforme a Lei nº 13.709/2018 (Lei Geral de Proteção de Dados).</p>
            <p><b>10. Alterações.</b> Estes Termos podem ser atualizados. Continuar usando o CIVU após alterações implica aceite.</p>
          </div>
        </DialogContent>
      </Dialog>

      {/* PRIVACY POLICY DIALOG */}
      <Dialog open={dialogOpen === 'privacy'} onOpenChange={o => !o && setDialogOpen(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Política de Privacidade — CIVU</DialogTitle><DialogDescription>Em conformidade com a LGPD (Lei nº 13.709/2018). Última atualização: {new Date().toLocaleDateString('pt-BR')}</DialogDescription></DialogHeader>
          <div className="text-sm space-y-3 leading-relaxed">
            <p><b>1. Quem somos.</b> O CIVU é uma plataforma colaborativa de cidadania digital que conecta cidadãos e órgãos públicos para melhorar o espaço urbano.</p>
            <p><b>2. Dados coletados.</b> Coletamos: nome, e-mail, telefone (opcional), cidade, estado, foto de perfil (opcional), localização das ocorrências, fotos e conteúdo publicado. Não coletamos dados sensíveis (raça, religião, saúde).</p>
            <p><b>3. Finalidade do tratamento.</b> Os dados são usados para: (a) identificar o autor de cada registro; (b) permitir o acompanhamento pelos órgãos públicos; (c) computar pontuação e recompensas; (d) enviar notificações; (e) melhorar o serviço.</p>
            <p><b>4. Base legal.</b> Consentimento (art. 7º, I da LGPD) para dados de perfil e legítimo interesse (art. 7º, IX) para dados públicos das ocorrências.</p>
            <p><b>5. Compartilhamento.</b> Suas ocorrências (título, foto, localização, categoria) são públicas e podem ser vistas por qualquer cidadão e pelos órgãos parceiros. Dados de contato (telefone, e-mail) nunca são publicados.</p>
            <p><b>6. Retenção.</b> Mantemos seus dados enquanto sua conta estiver ativa. Você pode solicitar exclusão a qualquer momento em Configurações → Zona de perigo.</p>
            <p><b>7. Seus direitos (art. 18 LGPD).</b> Você tem direito a: confirmar o tratamento, acessar seus dados, corrigi-los, anonimizá-los, portá-los (baixar em JSON), eliminá-los, revogar consentimento e apresentar reclamação à ANPD.</p>
            <p><b>8. Segurança.</b> Adotamos medidas técnicas e organizacionais: senhas com hash, código de verificação para reset, TLS na comunicação, controle de acesso por papel (cidadão/órgão).</p>
            <p><b>9. Cookies.</b> Usamos apenas armazenamento local do navegador para manter você logado e salvar preferências (tema, notificações). Não usamos cookies de rastreamento de terceiros.</p>
            <p><b>10. Menores de idade.</b> O CIVU é destinado a maiores de 18 anos ou menores com autorização dos responsáveis.</p>
            <p><b>11. Alterações.</b> Podemos atualizar esta política; alterações serão comunicadas na plataforma.</p>
            <p><b>12. Encarregado (DPO).</b> Contato para dúvidas de privacidade: <b>privacidade@civu.app</b> (fictício em modo demo).</p>
          </div>
        </DialogContent>
      </Dialog>

      {/* HELP DIALOG */}
      <Dialog open={dialogOpen === 'help'} onOpenChange={o => !o && setDialogOpen(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Central de Ajuda</DialogTitle><DialogDescription>Perguntas mais frequentes</DialogDescription></DialogHeader>
          <div className="text-sm space-y-3">
            <div><b>Como registro uma ocorrência?</b><p className="text-muted-foreground">Vá em "Nova Ocorrência", escolha a categoria, adicione até 5 fotos, informe o bairro, defina o local no mapa (ou use o GPS) e envie.</p></div>
            <div><b>Como o CIVU evita ocorrências duplicadas?</b><p className="text-muted-foreground">Ao registrar, o sistema verifica em um raio de 100 metros se já existe uma ocorrência ativa na mesma categoria. Se encontrar, você pode <b>👍 Confirmar</b> a existente em vez de duplicar.</p></div>
            <div className="p-3 bg-primary/10 border border-primary/30 rounded-lg">
              <b className="text-primary">Como funciona a pontuação?</b>
              <p className="text-muted-foreground mt-1">Os pontos só são contabilizados <b>após confirmação pelo órgão competente</b>. Ou seja:</p>
              <ul className="list-disc ml-5 mt-1 text-muted-foreground space-y-0.5">
                <li>Ao registrar uma ocorrência: <b>0 pontos</b> (aguardando análise).</li>
                <li>Quando o órgão público marca sua ocorrência como <b>Resolvida</b>: você recebe <b>+25 pontos</b>.</li>
                <li>Ocorrências não resolvidas ou canceladas não geram pontos.</li>
                <li>Comentar e confirmar ocorrências alheias não geram pontos — mas ajudam a comunidade.</li>
              </ul>
            </div>
            <div><b>O que significa "Confirmo este problema" 👍?</b><p className="text-muted-foreground">É um voto de apoio: quanto mais cidadãos confirmam, maior a prioridade percebida pelo órgão público para atendimento.</p></div>
            <div><b>Como resgato prêmios?</b><p className="text-muted-foreground">Em "Resgatar Pontos", escolha uma oferta compatível com seus pontos. Você recebe um código único no formato <span className="font-mono bg-muted px-1.5 py-0.5 rounded">CIVU-XXXX-XXXX</span>. Apresente esse código no parceiro (loja/site) para validar o desconto.</p></div>
            <div><b>Posso editar uma ocorrência?</b><p className="text-muted-foreground">Sim. Em "Minhas Ocorrências", enquanto o status for "Em análise" ou "Em andamento", você pode editar título, descrição, endereço, bairro e categoria.</p></div>
            <div><b>Não estou recebendo notificações</b><p className="text-muted-foreground">Verifique as configurações do navegador ou do dispositivo se instalou o app.</p></div>
            <div><b>Suporte</b><p className="text-muted-foreground">Envie e-mail para <b>contato@civu.app</b> (fictício em modo demo).</p></div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SettingRow({ label, desc, checked, onChange }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex-1">
        <div className="font-medium text-sm">{label}</div>
        <div className="text-xs text-muted-foreground">{desc}</div>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

// ================= THEME + PWA HELPERS =================
function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!mounted) return null
  const isDark = theme === 'dark'
  return (
    <Button variant="ghost" size="icon" onClick={() => setTheme(isDark ? 'light' : 'dark')} title={isDark ? 'Modo claro' : 'Modo escuro'}>
      {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </Button>
  )
}

function useInstallPWA() {
  const [prompt, setPrompt] = useState(null)
  const [installed, setInstalled] = useState(false)
  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); setPrompt(e) }
    const onInstalled = () => { setInstalled(true); setPrompt(null) }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    if (window.matchMedia('(display-mode: standalone)').matches) setInstalled(true)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])
  const install = async () => {
    if (!prompt) return toast.info('Use o menu do navegador para instalar (Chrome: ⋮ → Instalar CIVU)')
    prompt.prompt(); const r = await prompt.userChoice
    if (r.outcome === 'accepted') { setInstalled(true); setPrompt(null) }
  }
  return { canInstall: !!prompt, installed, install }
}

// ================= TREND CHART =================
function TrendChart() {
  const [data, setData] = useState(null)
  useEffect(() => { api('/trend?days=30').then(setData).catch(() => setData({ series: [], byCategory: [] })) }, [])
  if (!data) return <div className="h-[300px] flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
  const catData = data.byCategory.map(c => ({ ...c, label: CAT_MAP[c.category]?.label || c.category }))
  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div>
        <div className="text-sm font-semibold mb-2 flex items-center gap-1"><TrendingUp className="h-4 w-4 text-primary" /> Últimos 30 dias</div>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={data.series}>
            <defs>
              <linearGradient id="gCriadas" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity={0.4} />
                <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gResolvidas" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.4} />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
            <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} fontSize={10} />
            <YAxis fontSize={10} allowDecimals={false} />
            <Tooltip labelFormatter={(v) => fmtDate(v)} />
            <Area type="monotone" dataKey="criadas" stroke="#10b981" strokeWidth={2} fill="url(#gCriadas)" />
            <Area type="monotone" dataKey="resolvidas" stroke="#3b82f6" strokeWidth={2} fill="url(#gResolvidas)" />
            <Legend />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div>
        <div className="text-sm font-semibold mb-2 flex items-center gap-1"><BarChart3 className="h-4 w-4 text-primary" /> Por categoria</div>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={catData}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
            <XAxis dataKey="label" fontSize={10} angle={-15} textAnchor="end" height={60} />
            <YAxis fontSize={10} allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="count" fill="#10b981" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

// ================= GOV PANEL =================
function GovPanel({ user, onOpen, onResolveClick, refreshTick }) {
  const [issues, setIssues] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('open')
  const [cat, setCat] = useState('all')

  const load = async () => {
    setLoading(true)
    try {
      const { issues } = await api('/issues')
      setIssues(issues)
    } catch (e) { toast.error(e.message) }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [refreshTick])

  const updateStatus = async (id, status) => {
    try {
      await api(`/issues/${id}/status`, { method: 'PATCH', body: { status, note: `Atualizado pelo órgão ${user.orgName || user.name}` } })
      toast.success('Status atualizado'); load()
    } catch (e) { toast.error(e.message) }
  }

  const openResolve = (issue) => {
    onResolveClick(issue)
  }

  const filtered = issues.filter(i => {
    if (filter === 'open' && (i.status === 'Resolvido' || i.status === 'Cancelado')) return false
    if (filter === 'resolved' && i.status !== 'Resolvido') return false
    if (cat !== 'all' && i.category !== cat) return false
    return true
  })

  const counters = {
    analise: issues.filter(i => i.status === 'Em análise').length,
    andamento: issues.filter(i => i.status === 'Em andamento').length,
    resolvidos: issues.filter(i => i.status === 'Resolvido').length,
    total: issues.length,
  }

  return (
    <div className="space-y-4">
      <div className="civu-gradient text-white rounded-2xl p-6 flex items-center justify-between shadow-lg">
        <div>
          <div className="flex items-center gap-2"><Building2 className="h-5 w-5" /><span className="text-sm text-white/80">Painel do Órgão</span></div>
          <div className="text-2xl font-bold mt-1">{user.orgName || user.name}</div>
          <div className="text-sm text-white/80">Gestão de ocorrências urbanas</div>
        </div>
        <div className="text-right">
          <div className="text-3xl font-bold">{counters.total}</div>
          <div className="text-xs text-white/80">Ocorrências totais</div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Card><CardContent className="p-4 text-center"><div className="text-2xl font-bold text-amber-600">{counters.analise}</div><div className="text-xs text-muted-foreground">Em análise</div></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><div className="text-2xl font-bold text-blue-600">{counters.andamento}</div><div className="text-xs text-muted-foreground">Em andamento</div></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><div className="text-2xl font-bold text-emerald-600">{counters.resolvidos}</div><div className="text-xs text-muted-foreground">Resolvidos</div></CardContent></Card>
      </div>

      <div className="flex flex-wrap gap-2">
        {[{ v: 'open', l: 'Abertas' }, { v: 'resolved', l: 'Resolvidas' }, { v: 'all', l: 'Todas' }].map(f => (
          <button key={f.v} onClick={() => setFilter(f.v)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition ${filter === f.v ? 'bg-primary text-white' : 'bg-muted hover:bg-accent'}`}>
            {f.l}
          </button>
        ))}
        <Select value={cat} onValueChange={setCat}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as categorias</SelectItem>
            {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {loading ? <div className="text-center py-12"><Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" /></div>
        : filtered.length === 0 ? <Card><CardContent className="py-12 text-center text-muted-foreground">Nenhuma ocorrência</CardContent></Card>
        : (
          <div className="space-y-2">
            {filtered.map(i => {
              const catInfo = CAT_MAP[i.category] || CAT_MAP.outro
              const cover = (i.photos && i.photos[0]) || i.photo
              return (
                <Card key={i.id} className="hover:shadow-md transition">
                  <CardContent className="p-3 flex items-center gap-3">
                    {cover ? <img src={cover} className="h-16 w-16 rounded-lg object-cover shrink-0" /> :
                      <div className={`h-16 w-16 rounded-lg flex items-center justify-center shrink-0 ${catInfo.color}`}><catInfo.icon className="h-6 w-6" /></div>}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <div className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${catInfo.color}`}>{catInfo.label}</div>
                        <Badge variant="outline" className={STATUS_STYLE[i.status] + ' text-[10px]'}>{i.status}</Badge>
                      </div>
                      <div className="font-semibold text-sm truncate">{i.title}</div>
                      <div className="text-xs text-muted-foreground flex items-center gap-1 truncate"><MapPin className="h-3 w-3 shrink-0" />{i.address || i.city} · {i.userName}</div>
                    </div>
                    <div className="flex flex-col gap-1 shrink-0">
                      <Button size="sm" variant="outline" onClick={() => onOpen(i)}>Ver detalhes</Button>
                      {i.status !== 'Resolvido' && i.status !== 'Cancelado' && (
                        <div className="flex gap-1">
                          {i.status === 'Em análise' && (
                            <Button size="sm" variant="outline" className="h-8 text-xs bg-blue-50 hover:bg-blue-100 border-blue-200 text-blue-700" onClick={() => updateStatus(i.id, 'Em andamento')}>Em andamento</Button>
                          )}
                          <Button size="sm" className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700" onClick={() => openResolve(i)}>Resolver + fotos</Button>
                          <Button size="sm" variant="outline" className="h-8 text-xs text-destructive border-destructive/40" onClick={() => updateStatus(i.id, 'Cancelado')}>Cancelar</Button>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
    </div>
  )
}

// ================= DASHBOARD =================
function Dashboard({ user, onLogout, onUserUpdated }) {
  const [view, setView] = useState('home')
  const [issues, setIssues] = useState([])
  const [myIssues, setMyIssues] = useState([])
  const [stats, setStats] = useState({ total: 0, resolved: 0, inProgress: 0, analysis: 0, mine: { total: 0, resolved: 0 } })
  const [notifs, setNotifs] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [search, setSearch] = useState('')
  const [filterCat, setFilterCat] = useState('all')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [detail, setDetail] = useState(null)
  const [resolveTarget, setResolveTarget] = useState(null)
  const [editTarget, setEditTarget] = useState(null)
  const [refreshTick, setRefreshTick] = useState(0)

  const load = async () => {
    try {
      const [a, b, c, d, u] = await Promise.all([
        api('/issues'), api('/issues/mine?userId=' + user.id),
        api('/stats?userId=' + user.id), api('/notifications?userId=' + user.id),
        api('/users/' + user.id).catch(() => null),
      ])
      setIssues(a.issues); setMyIssues(b.issues); setStats(c); setNotifs(d.notifications); setUnreadCount(d.unread ?? 0)
      // Keep global user object (points/level) in sync
      if (u?.user && (u.user.points !== user.points || u.user.role !== user.role)) {
        onUserUpdated(u.user)
      }
    } catch (e) { toast.error(e.message) }
  }
  useEffect(() => { load() }, [refreshTick])

  const bumpRefresh = () => setRefreshTick(t => t + 1)

  const filtered = useMemo(() => issues.filter(i => {
    if (filterCat !== 'all' && i.category !== filterCat) return false
    if (search && !`${i.title} ${i.description} ${i.address} ${i.city}`.toLowerCase().includes(search.toLowerCase())) return false
    return true
  }), [issues, filterCat, search])

  const updateStatus = async (id, status) => {
    try { await api(`/issues/${id}/status`, { method: 'PATCH', body: { status } }); toast.success('Status atualizado'); bumpRefresh() }
    catch (e) { toast.error(e.message) }
  }

  const deleteIssue = async (id) => {
    try { await api(`/issues/${id}?userId=${user.id}`, { method: 'DELETE' }); toast.success('Ocorrência excluída'); bumpRefresh() }
    catch (e) { toast.error(e.message) }
  }

  const markAllRead = async () => {
    const ids = notifs.filter(n => !n.read).map(n => n.id)
    if (ids.length === 0) return
    try {
      await api('/notifications/mark-read', { method: 'POST', body: { userId: user.id, ids } })
      setNotifs(notifs.map(n => ({ ...n, read: true }))); setUnreadCount(0)
    } catch (e) { toast.error(e.message) }
  }

  const markOneRead = async (id) => {
    try {
      await api('/notifications/mark-read', { method: 'POST', body: { userId: user.id, ids: [id] } })
      setNotifs(notifs.map(n => n.id === id ? { ...n, read: true } : n))
      setUnreadCount(prev => Math.max(0, prev - 1))
    } catch (e) {}
  }

  const isGov = user.role === 'gov'
  const navItems = [
    { id: 'home', label: 'Início', icon: Home },
    { id: 'new', label: 'Nova Ocorrência', icon: PlusCircle },
    { id: 'mine', label: 'Minhas Ocorrências', icon: ListChecks },
    { id: 'feed', label: 'Feed da Comunidade', icon: Users },
    { id: 'improvements', label: 'Melhorias', icon: Sparkles },
    ...(isGov ? [{ id: 'gov', label: 'Painel do Órgão', icon: Building2 }] : []),
    { id: 'rewards', label: 'Resgatar Pontos', icon: Gift },
    { id: 'profile', label: 'Perfil', icon: User },
    { id: 'settings', label: 'Configurações', icon: Settings },
  ]
  const level = user.level || { name: 'Cidadão', color: '#3b82f6', tier: 1 }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 civu-gradient text-white transform transition-transform md:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-6">
          <div className="flex items-center gap-2 text-2xl font-bold mb-8">
            <img src="/civu-logo.jpg" alt="CIVU" className="h-10 w-10 rounded-xl bg-white object-cover shadow" />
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
          <Button variant="ghost" onClick={onLogout} className="w-full text-white hover:bg-white/20 justify-start">
            <LogOut className="mr-2 h-4 w-4" /> Sair
          </Button>
        </div>
      </aside>

      <div className="md:ml-64">
        <header className="bg-card border-b sticky top-0 z-30 px-4 md:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setSidebarOpen(!sidebarOpen)}><Menu /></Button>
            <h1 className="text-xl font-bold">{navItems.find(n => n.id === view)?.label}</h1>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className="relative">
                  <Bell className="h-5 w-5" />
                  {unreadCount > 0 && <span className="absolute top-1 right-1 h-4 w-4 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center">{unreadCount > 9 ? '9+' : unreadCount}</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80 p-0" align="end">
                <div className="p-3 border-b flex items-center justify-between">
                  <div className="font-semibold">Notificações</div>
                  {unreadCount > 0 && <button onClick={markAllRead} className="text-xs text-primary hover:underline font-medium">Marcar todas como lidas</button>}
                </div>
                <div className="max-h-96 overflow-y-auto">
                  {notifs.length === 0 ? <div className="p-6 text-center text-sm text-muted-foreground">Sem notificações</div> :
                    notifs.map(n => {
                      const issue = [...issues, ...myIssues].find(i => i.id === n.issueId)
                      return (
                        <button key={n.id} onClick={() => { markOneRead(n.id); if (issue) setDetail(issue) }}
                          className={`w-full text-left p-3 border-b hover:bg-accent transition ${n.read ? 'opacity-60' : 'bg-primary/5'}`}>
                          <div className="flex items-start gap-2">
                            <div className={`mt-1 h-2 w-2 rounded-full shrink-0 ${n.read ? 'bg-muted-foreground' : (n.type === 'status' ? 'bg-blue-500' : 'bg-emerald-500')}`} />
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-medium truncate flex items-center gap-1">
                                {!n.read && <span className="text-[10px] font-bold text-primary">•</span>}
                                {n.issueTitle}
                              </div>
                              <div className="text-xs text-muted-foreground line-clamp-2">{n.text}</div>
                              <div className="text-[10px] text-muted-foreground">{fmtDateTime(n.at)}</div>
                            </div>
                          </div>
                        </button>
                      )
                    })
                  }
                </div>
              </PopoverContent>
            </Popover>
            <Badge variant="outline" className="hidden sm:flex gap-1"><Shield className="h-3 w-3" /> {user.city || 'Cidadão'}</Badge>
          </div>
        </header>

        <main className="p-4 md:p-8">
          {view === 'home' && <HomeView stats={stats} issues={issues} user={user} onQuickAction={setView} onOpen={setDetail} />}
          {view === 'new' && <NewIssueForm user={user} onCreated={() => { load(); setView('mine') }} />}
          {view === 'mine' && <MyIssuesView issues={myIssues} user={user} onOpen={setDetail} onResolveClick={setResolveTarget} onStatusChange={updateStatus} onDelete={deleteIssue} onEdit={setEditTarget} />}
          {view === 'feed' && <FeedView issues={filtered} user={user} search={search} setSearch={setSearch} filterCat={filterCat} setFilterCat={setFilterCat} onOpen={setDetail} />}
          {view === 'improvements' && <ImprovementsView onOpen={setDetail} />}
          {view === 'gov' && isGov && <GovPanel user={user} onOpen={setDetail} onResolveClick={setResolveTarget} refreshTick={refreshTick} />}
          {view === 'rewards' && <RewardsView user={user} onUpdated={onUserUpdated} onChange={bumpRefresh} />}
          {view === 'profile' && <ProfileView user={user} onUpdated={onUserUpdated} />}
          {view === 'settings' && <SettingsView user={user} onLogout={onLogout} onUserUpdated={onUserUpdated} />}
        </main>
      </div>

      <IssueDetail issue={detail} user={user} onClose={() => setDetail(null)} onChanged={bumpRefresh} />
      <ResolveDialog issue={resolveTarget} onClose={() => setResolveTarget(null)} onResolved={() => { setResolveTarget(null); bumpRefresh() }} />
      <EditIssueDialog issue={editTarget} user={user} onClose={() => setEditTarget(null)} onSaved={() => { setEditTarget(null); bumpRefresh() }} />
    </div>
  )
}

function HomeView({ stats, issues, user, onQuickAction, onOpen }) {
  const level = user.level || { name: 'Cidadão', tier: 1 }
  return (
    <div className="space-y-6">
      <div className="civu-gradient rounded-2xl p-6 md:p-8 text-white shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="text-white/80 text-sm">Olá,</div>
            <div className="text-2xl md:text-3xl font-bold">{user.name} 👋</div>
            <div className="mt-2 text-white/90 flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-full bg-white/20 text-xs font-semibold">{level.name}</span>
              <span>· <b>{user.points || 0} pontos</b></span>
              <span>· {stats.mine?.total || 0} ocorrência(s)</span>
            </div>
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
        <CardHeader><CardTitle className="flex items-center gap-2"><TrendingUp className="h-5 w-5 text-primary" /> Tendência da cidade</CardTitle><CardDescription>Últimos 30 dias · criadas vs resolvidas + distribuição por categoria</CardDescription></CardHeader>
        <CardContent><TrendChart /></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Mapa da comunidade</CardTitle><CardDescription>Todas as ocorrências ativas</CardDescription></CardHeader>
        <CardContent><div className="h-[500px]"><MapView issues={issues} /></div></CardContent>
      </Card>
    </div>
  )
}
function StatCard({ label, value, icon: Icon, color }) {
  return (
    <Card><CardContent className="p-4 flex items-center gap-3">
      <div className={`h-11 w-11 rounded-xl flex items-center justify-center ${color}`}><Icon className="h-5 w-5" /></div>
      <div><div className="text-2xl font-bold">{value ?? 0}</div><div className="text-xs text-muted-foreground">{label}</div></div>
    </CardContent></Card>
  )
}
function MyIssuesView({ issues, user, onOpen, onResolveClick, onStatusChange, onDelete, onEdit }) {
  const [statusFilter, setStatusFilter] = useState('all')
  const filtered = useMemo(() => {
    if (statusFilter === 'all') return issues
    return issues.filter(i => i.status === statusFilter)
  }, [issues, statusFilter])

  const counts = useMemo(() => ({
    all: issues.length,
    'Em análise': issues.filter(i => i.status === 'Em análise').length,
    'Em andamento': issues.filter(i => i.status === 'Em andamento').length,
    'Resolvido': issues.filter(i => i.status === 'Resolvido').length,
    'Cancelado': issues.filter(i => i.status === 'Cancelado').length,
  }), [issues])

  const filterOptions = [
    { v: 'all', l: 'Todas', c: counts.all },
    { v: 'Em análise', l: 'Em análise', c: counts['Em análise'] },
    { v: 'Em andamento', l: 'Em andamento', c: counts['Em andamento'] },
    { v: 'Resolvido', l: 'Resolvidas', c: counts['Resolvido'] },
    { v: 'Cancelado', l: 'Canceladas', c: counts['Cancelado'] },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {filterOptions.map(f => (
          <button key={f.v} onClick={() => setStatusFilter(f.v)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition flex items-center gap-1.5 ${statusFilter === f.v ? 'bg-primary text-white' : 'bg-muted hover:bg-accent text-foreground'}`}>
            {f.l} <span className={`text-xs px-1.5 py-0.5 rounded-full ${statusFilter === f.v ? 'bg-white/25' : 'bg-background/70'}`}>{f.c}</span>
          </button>
        ))}
      </div>
      {filtered.length === 0 ? (
        <Card><CardContent className="py-16 text-center"><ListChecks className="h-12 w-12 mx-auto text-muted-foreground mb-3" /><p className="text-muted-foreground">{issues.length === 0 ? 'Nenhuma ocorrência ainda' : 'Nenhuma ocorrência com esse status'}</p></CardContent></Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map(i => <IssueCard key={i.id} issue={i} user={user} owner onOpen={onOpen} onResolveClick={onResolveClick} onStatusChange={onStatusChange} onDelete={onDelete} onEdit={onEdit} />)}
        </div>
      )}
    </div>
  )
}

// ================= EDIT ISSUE DIALOG =================
function EditIssueDialog({ issue, user, onClose, onSaved }) {
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (issue) {
      setForm({
        title: issue.title || '',
        description: issue.description || '',
        category: issue.category || 'buraco',
        address: issue.address || '',
        neighborhood: issue.neighborhood || '',
        city: issue.city || '',
        state: issue.state || '',
      })
    }
  }, [issue])

  if (!issue || !form) return null

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await api(`/issues/${issue.id}/edit`, { method: 'PATCH', body: { ...form, userId: user.id } })
      toast.success('Ocorrência atualizada')
      onSaved()
    } catch (e) { toast.error(e.message) }
    finally { setSaving(false) }
  }

  return (
    <Dialog open={!!issue} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Editar ocorrência</DialogTitle><DialogDescription>Atualize os dados. Localização e status permanecem inalterados.</DialogDescription></DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <div><Label>Categoria</Label>
            <Select value={form.category} onValueChange={v => setForm({ ...form, category: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}><div className="flex items-center gap-2"><c.icon className="h-4 w-4" /> {c.label}</div></SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div><Label>Título</Label><Input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
          <div><Label>Descrição</Label><Textarea rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
          <div><Label>Endereço</Label><Input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} /></div>
          <div><Label>Bairro</Label><Input value={form.neighborhood} onChange={e => setForm({ ...form, neighborhood: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Cidade</Label><Input value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} /></div>
            <div><Label>Estado</Label><Input value={form.state} onChange={e => setForm({ ...form, state: e.target.value })} maxLength={2} /></div>
          </div>
          <Button type="submit" className="w-full" disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar alterações
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
function FeedView({ issues, user, search, setSearch, filterCat, setFilterCat, onOpen }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar..." className="pl-9" />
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
        <TabsList><TabsTrigger value="list">Lista</TabsTrigger><TabsTrigger value="map">Mapa</TabsTrigger></TabsList>
        <TabsContent value="list" className="mt-4">
          {issues.length === 0 ? <Card><CardContent className="py-12 text-center text-muted-foreground">Nenhuma ocorrência</CardContent></Card>
            : <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">{issues.map(i => <IssueCard key={i.id} issue={i} user={user} onOpen={onOpen} />)}</div>}
        </TabsContent>
        <TabsContent value="map" className="mt-4"><div className="h-[600px]"><MapView issues={issues} /></div></TabsContent>
      </Tabs>
    </div>
  )
}

function App() {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const stored = localStorage.getItem('civu_user')
    if (stored) try { setUser(JSON.parse(stored)) } catch {}
    setReady(true)
  }, [])
  const logout = () => { localStorage.removeItem('civu_user'); setUser(null) }
  const updateUser = async (u) => {
    // Merge and refetch from server to keep points/level in sync
    setUser(u)
    localStorage.setItem('civu_user', JSON.stringify(u))
    try {
      const r = await api(`/users/${u.id}`)
      if (r.user) {
        setUser(r.user)
        localStorage.setItem('civu_user', JSON.stringify(r.user))
      }
    } catch {}
  }
  if (!ready) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
  if (!user) return <AuthScreen onAuth={updateUser} />
  return <Dashboard user={user} onLogout={logout} onUserUpdated={updateUser} />
}
export default App

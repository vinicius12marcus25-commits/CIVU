import { NextResponse } from 'next/server'
import { MongoClient } from 'mongodb'
import { v4 as uuidv4 } from 'uuid'

const MONGO_URL = process.env.MONGO_URL
const DB_NAME = process.env.DB_NAME || 'civu_db'

let cachedClient = null
async function getDb() {
  if (!cachedClient) {
    cachedClient = new MongoClient(MONGO_URL)
    await cachedClient.connect()
  }
  return cachedClient.db(DB_NAME)
}

const ok = (data, status = 200) => NextResponse.json(data, { status })
const err = (msg, status = 400) => NextResponse.json({ error: msg }, { status })
async function readBody(request) { try { return await request.json() } catch { return {} } }

// ---------- helpers ----------
function levelFromPoints(p) {
  if (p >= 500) return { name: 'Herói Urbano', tier: 4, color: '#f59e0b' }
  if (p >= 200) return { name: 'Cidadão Engajado', tier: 3, color: '#8b5cf6' }
  if (p >= 50)  return { name: 'Cidadão Ativo', tier: 2, color: '#10b981' }
  return { name: 'Cidadão Iniciante', tier: 1, color: '#3b82f6' }
}

async function computeAchievements(db, user) {
  const total = await db.collection('issues').countDocuments({ userId: user.id })
  const resolved = await db.collection('issues').countDocuments({ userId: user.id, status: 'Resolvido' })
  const commentAgg = await db.collection('issues').aggregate([
    { $match: { 'comments.userId': user.id } },
    { $unwind: '$comments' },
    { $match: { 'comments.userId': user.id } },
    { $count: 'n' },
  ]).toArray()
  const commentsMade = commentAgg[0]?.n || 0
  const likesReceivedAgg = await db.collection('issues').aggregate([
    { $match: { userId: user.id } },
    { $group: { _id: null, sum: { $sum: '$likes' } } },
  ]).toArray()
  const likesReceived = likesReceivedAgg[0]?.sum || 0

  const defs = [
    { id: 'first', label: 'Primeiro Passo', emoji: '🌱', desc: 'Registrou 1 ocorrência', unlocked: total >= 1 },
    { id: 'active', label: 'Cidadão Ativo', emoji: '🔥', desc: '5 ocorrências registradas', unlocked: total >= 5 },
    { id: 'activist', label: 'Ativista Urbano', emoji: '🌟', desc: '15 ocorrências registradas', unlocked: total >= 15 },
    { id: 'transform', label: 'Transformador', emoji: '✅', desc: '1 ocorrência resolvida', unlocked: resolved >= 1 },
    { id: 'chat', label: 'Comunicador', emoji: '💬', desc: '5 comentários feitos', unlocked: commentsMade >= 5 },
    { id: 'popular', label: 'Voz da Comunidade', emoji: '❤️', desc: '10 curtidas recebidas', unlocked: likesReceived >= 10 },
    { id: 'hero', label: 'Herói Urbano', emoji: '🏆', desc: '500 pontos acumulados', unlocked: (user.points || 0) >= 500 },
  ]
  return { achievements: defs, stats: { total, resolved, commentsMade, likesReceived } }
}

// ---------- REWARDS CATALOG ----------
const REWARDS = [
  { id: 'r1', title: 'R$ 20 OFF no Supermercado Extra', category: 'supermercado', cost: 100, icon: '🛒', partner: 'Extra', description: 'Cupom de R$20 em compras acima de R$100', color: '#ef4444' },
  { id: 'r2', title: 'R$ 50 OFF no Carrefour', category: 'supermercado', cost: 250, icon: '🛒', partner: 'Carrefour', description: 'Cupom de R$50 em compras acima de R$200', color: '#dc2626' },
  { id: 'r3', title: '10% OFF em passagens LATAM', category: 'viagens', cost: 400, icon: '✈️', partner: 'LATAM', description: 'Desconto de 10% em passagens nacionais', color: '#0ea5e9' },
  { id: 'r4', title: 'Diária grátis em pousadas', category: 'viagens', cost: 800, icon: '🏨', partner: 'Booking Local', description: '1 diária em pousadas parceiras', color: '#0891b2' },
  { id: 'r5', title: 'Combo iFood R$ 30 OFF', category: 'alimentacao', cost: 150, icon: '🍔', partner: 'iFood', description: 'Desconto de R$30 em pedidos acima de R$60', color: '#f59e0b' },
  { id: 'r6', title: 'Ingresso Cinemark 50% OFF', category: 'lazer', cost: 120, icon: '🎬', partner: 'Cinemark', description: 'Meia entrada em qualquer sessão', color: '#8b5cf6' },
  { id: 'r7', title: 'R$ 40 OFF na Drogaria SP', category: 'farmacia', cost: 180, icon: '💊', partner: 'Drogaria SP', description: 'Desconto em medicamentos e cosméticos', color: '#10b981' },
  { id: 'r8', title: 'Uber R$ 25 OFF (3 corridas)', category: 'transporte', cost: 90, icon: '🚗', partner: 'Uber', description: 'R$25 dividido em 3 corridas', color: '#111827' },
  { id: 'r9', title: 'Netflix 1 mês grátis', category: 'lazer', cost: 300, icon: '🎥', partner: 'Netflix', description: 'Plano Padrão por 1 mês', color: '#dc2626' },
  { id: 'r10', title: 'Amazon R$ 100 OFF', category: 'compras', cost: 500, icon: '📦', partner: 'Amazon', description: 'Desconto em compras acima de R$300', color: '#f97316' },
  { id: 'r11', title: 'Spotify Premium 3 meses', category: 'lazer', cost: 200, icon: '🎵', partner: 'Spotify', description: 'Premium por 3 meses', color: '#059669' },
  { id: 'r12', title: 'Livraria Cultura R$ 30 OFF', category: 'compras', cost: 130, icon: '📚', partner: 'Cultura', description: 'Desconto em livros e ebooks', color: '#a16207' },
]

// ---------------- ROUTES ----------------
async function handleRoute(request, method, segments) {
  const db = await getDb()
  const path = '/' + segments.join('/')

  if (path === '/' || path === '/health') return ok({ ok: true, service: 'CIVU API' })

  // ---------- REWARDS ----------
  if (path === '/rewards' && method === 'GET') {
    return ok({ rewards: REWARDS })
  }
  if (path === '/rewards/redeem' && method === 'POST') {
    const { userId, rewardId } = await readBody(request)
    if (!userId || !rewardId) return err('Dados incompletos')
    const reward = REWARDS.find(r => r.id === rewardId)
    if (!reward) return err('Recompensa não encontrada', 404)
    const user = await db.collection('users').findOne({ id: userId })
    if (!user) return err('Usuário não encontrado', 404)
    if ((user.points || 0) < reward.cost) return err('Pontos insuficientes', 400)
    const code = 'CIVU-' + uuidv4().slice(0, 8).toUpperCase()
    const redemption = {
      id: uuidv4(), userId, rewardId, code,
      title: reward.title, partner: reward.partner, icon: reward.icon,
      cost: reward.cost, category: reward.category,
      redeemedAt: new Date().toISOString(),
    }
    await db.collection('redemptions').insertOne(redemption)
    await db.collection('users').updateOne({ id: userId }, { $inc: { points: -reward.cost } })
    const { _id, ...safe } = redemption
    const newUser = await db.collection('users').findOne({ id: userId })
    return ok({ redemption: safe, points: newUser.points })
  }
  if (path === '/redemptions' && method === 'GET') {
    const url = new URL(request.url)
    const userId = url.searchParams.get('userId')
    if (!userId) return err('userId obrigatório')
    const list = await db.collection('redemptions').find({ userId }).sort({ redeemedAt: -1 }).toArray()
    return ok({ redemptions: list.map(({ _id, ...r }) => r) })
  }

  // ---------- AUTH ----------
  if (path === '/auth/register' && method === 'POST') {
    const body = await readBody(request)
    const { name, email, phone, city, state, password } = body
    if (!name || !email || !password) return err('Nome, e-mail e senha são obrigatórios')
    const existing = await db.collection('users').findOne({ email: email.toLowerCase() })
    if (existing) return err('E-mail já cadastrado', 409)
    const user = {
      id: uuidv4(), name, email: email.toLowerCase(), phone: phone || '',
      city: city || '', state: state || '', password, avatarSeed: name.charAt(0).toUpperCase(),
      points: 0, createdAt: new Date().toISOString(),
    }
    await db.collection('users').insertOne(user)
    const { password: _, _id, ...safe } = user
    return ok({ user: { ...safe, level: levelFromPoints(safe.points) } })
  }

  if (path === '/auth/login' && method === 'POST') {
    const { email, password } = await readBody(request)
    if (!email || !password) return err('E-mail e senha obrigatórios')
    const user = await db.collection('users').findOne({ email: email.toLowerCase(), password })
    if (!user) return err('Credenciais inválidas', 401)
    const { password: _, _id, ...safe } = user
    return ok({ user: { ...safe, level: levelFromPoints(safe.points) } })
  }

  // ---------- USERS ----------
  const userMatch = path.match(/^\/users\/([^\/]+)$/)
  if (userMatch && method === 'GET') {
    const id = userMatch[1]
    const user = await db.collection('users').findOne({ id })
    if (!user) return err('Não encontrado', 404)
    const { password: _, _id, ...safe } = user
    const ach = await computeAchievements(db, user)
    return ok({ user: { ...safe, level: levelFromPoints(safe.points) }, ...ach })
  }
  if (userMatch && method === 'PATCH') {
    const id = userMatch[1]
    const body = await readBody(request)
    const allowed = ['name', 'phone', 'city', 'state', 'password', 'role', 'orgName']
    const $set = {}
    for (const k of allowed) if (body[k] !== undefined && body[k] !== '') $set[k] = body[k]
    if (Object.keys($set).length === 0) return err('Nada para atualizar')
    await db.collection('users').updateOne({ id }, { $set })
    const user = await db.collection('users').findOne({ id })
    const { password: _, _id, ...safe } = user
    return ok({ user: { ...safe, level: levelFromPoints(safe.points) } })
  }

  // ---------- ISSUES LIST/CREATE ----------
  if (path === '/issues' && method === 'GET') {
    const url = new URL(request.url)
    const category = url.searchParams.get('category')
    const city = url.searchParams.get('city')
    const status = url.searchParams.get('status')
    const q = url.searchParams.get('q')
    const filter = {}
    if (category && category !== 'all') filter.category = category
    if (city) filter.city = { $regex: city, $options: 'i' }
    if (status) filter.status = status
    if (q) filter.$or = [
      { title: { $regex: q, $options: 'i' } },
      { description: { $regex: q, $options: 'i' } },
      { address: { $regex: q, $options: 'i' } },
    ]
    const list = await db.collection('issues').find(filter).sort({ createdAt: -1 }).limit(200).toArray()
    return ok({ issues: list.map(({ _id, ...r }) => r) })
  }

  if (path === '/issues' && method === 'POST') {
    const body = await readBody(request)
    const { userId, userName, title, description, category, address, city, state, lat, lng, photos, photo } = body
    if (!userId || !title || !category || lat == null || lng == null) return err('Dados incompletos')
    const photoList = Array.isArray(photos) && photos.length ? photos.slice(0, 5) : (photo ? [photo] : [])
    const issue = {
      id: uuidv4(), userId, userName: userName || 'Cidadão',
      title, description: description || '', category,
      address: address || '', city: city || '', state: state || '',
      lat: Number(lat), lng: Number(lng),
      photos: photoList, photo: photoList[0] || null,
      photosAfter: [], resolvedBy: '', resolvedAt: null,
      status: 'Em análise',
      likes: 0, likedBy: [], comments: [],
      history: [{ status: 'Em análise', at: new Date().toISOString(), note: 'Ocorrência registrada' }],
      createdAt: new Date().toISOString(),
    }
    await db.collection('issues').insertOne(issue)
    await db.collection('users').updateOne({ id: userId }, { $inc: { points: 10 } })
    const { _id, ...safe } = issue
    return ok({ issue: safe })
  }

  if (path.startsWith('/issues/mine') && method === 'GET') {
    const url = new URL(request.url)
    const userId = url.searchParams.get('userId')
    if (!userId) return err('userId obrigatório')
    const list = await db.collection('issues').find({ userId }).sort({ createdAt: -1 }).toArray()
    return ok({ issues: list.map(({ _id, ...r }) => r) })
  }

  // ---------- ISSUE ACTIONS ----------
  const statusMatch = path.match(/^\/issues\/([^\/]+)\/status$/)
  if (statusMatch && method === 'PATCH') {
    const id = statusMatch[1]
    const { status, note } = await readBody(request)
    if (!['Em análise', 'Em andamento', 'Resolvido', 'Cancelado'].includes(status)) return err('Status inválido')
    const entry = { status, at: new Date().toISOString(), note: note || '' }
    await db.collection('issues').updateOne({ id }, { $set: { status }, $push: { history: entry } })
    const issue = await db.collection('issues').findOne({ id })
    if (!issue) return err('Não encontrado', 404)
    const { _id, ...safe } = issue
    return ok({ issue: safe })
  }

  const resolveMatch = path.match(/^\/issues\/([^\/]+)\/resolve$/)
  if (resolveMatch && method === 'POST') {
    const id = resolveMatch[1]
    const { photosAfter, resolvedBy, note } = await readBody(request)
    const after = Array.isArray(photosAfter) ? photosAfter.slice(0, 5) : []
    const entry = { status: 'Resolvido', at: new Date().toISOString(), note: note || `Resolvido por ${resolvedBy || 'órgão responsável'}` }
    await db.collection('issues').updateOne({ id }, {
      $set: { status: 'Resolvido', photosAfter: after, resolvedBy: resolvedBy || '', resolvedAt: new Date().toISOString() },
      $push: { history: entry }
    })
    const issue = await db.collection('issues').findOne({ id })
    if (!issue) return err('Não encontrado', 404)
    // reward the original reporter with +25 points
    await db.collection('users').updateOne({ id: issue.userId }, { $inc: { points: 25 } })
    const { _id, ...safe } = issue
    return ok({ issue: safe })
  }

  const likeMatch = path.match(/^\/issues\/([^\/]+)\/like$/)
  if (likeMatch && method === 'POST') {
    const id = likeMatch[1]
    const { userId } = await readBody(request)
    if (!userId) return err('userId obrigatório')
    const issue = await db.collection('issues').findOne({ id })
    if (!issue) return err('Não encontrado', 404)
    const likedBy = issue.likedBy || []
    const already = likedBy.includes(userId)
    const newLikedBy = already ? likedBy.filter(u => u !== userId) : [...likedBy, userId]
    await db.collection('issues').updateOne({ id }, { $set: { likedBy: newLikedBy, likes: newLikedBy.length } })
    return ok({ liked: !already, likes: newLikedBy.length })
  }

  const commentMatch = path.match(/^\/issues\/([^\/]+)\/comment$/)
  if (commentMatch && method === 'POST') {
    const id = commentMatch[1]
    const { userId, userName, text } = await readBody(request)
    if (!userId || !text) return err('Comentário vazio')
    const comment = { id: uuidv4(), userId, userName: userName || 'Cidadão', text, at: new Date().toISOString() }
    await db.collection('issues').updateOne({ id }, { $push: { comments: comment } })
    // reward +2 pts for commenter
    await db.collection('users').updateOne({ id: userId }, { $inc: { points: 2 } })
    return ok({ comment })
  }

  const detailMatch = path.match(/^\/issues\/([^\/]+)$/)
  if (detailMatch && method === 'GET') {
    const id = detailMatch[1]
    const issue = await db.collection('issues').findOne({ id })
    if (!issue) return err('Não encontrado', 404)
    const { _id, ...safe } = issue
    return ok({ issue: safe })
  }
  if (detailMatch && method === 'DELETE') {
    const id = detailMatch[1]
    const url = new URL(request.url)
    const userId = url.searchParams.get('userId')
    if (!userId) return err('userId obrigatório')
    const issue = await db.collection('issues').findOne({ id })
    if (!issue) return err('Não encontrado', 404)
    const user = await db.collection('users').findOne({ id: userId })
    if (issue.userId !== userId && user?.role !== 'gov') return err('Sem permissão', 403)
    await db.collection('issues').deleteOne({ id })
    return ok({ deleted: true })
  }

  // ---------- NOTIFICATIONS READ ----------
  if (path === '/notifications/mark-read' && method === 'POST') {
    const { userId, ids } = await readBody(request)
    if (!userId) return err('userId obrigatório')
    const arr = Array.isArray(ids) ? ids : []
    await db.collection('users').updateOne(
      { id: userId },
      { $addToSet: { readNotifs: { $each: arr } } }
    )
    return ok({ ok: true })
  }

  // ---------- NOTIFICATIONS ----------
  if (path === '/notifications' && method === 'GET') {
    const url = new URL(request.url)
    const userId = url.searchParams.get('userId')
    if (!userId) return err('userId obrigatório')
    const currentUser = await db.collection('users').findOne({ id: userId })
    const readSet = new Set(currentUser?.readNotifs || [])
    const mine = await db.collection('issues').find({ userId }).sort({ createdAt: -1 }).limit(50).toArray()
    const items = []
    for (const it of mine) {
      const hist = (it.history || []).slice(1)
      for (const h of hist) {
        const nid = `${it.id}-s-${h.at}`
        items.push({ id: nid, type: 'status', issueId: it.id, issueTitle: it.title, text: `Status alterado para "${h.status}"`, at: h.at, status: h.status, read: readSet.has(nid) })
      }
      for (const c of (it.comments || [])) {
        if (c.userId === userId) continue
        const nid = `${it.id}-c-${c.id}`
        items.push({ id: nid, type: 'comment', issueId: it.id, issueTitle: it.title, text: `${c.userName} comentou: "${(c.text || '').slice(0, 60)}"`, at: c.at, read: readSet.has(nid) })
      }
    }
    items.sort((a, b) => (b.at || '').localeCompare(a.at || ''))
    return ok({ notifications: items.slice(0, 40), unread: items.filter(i => !i.read).length })
  }

  // ---------- TREND ----------
  if (path === '/trend' && method === 'GET') {
    const url = new URL(request.url)
    const days = parseInt(url.searchParams.get('days') || '30')
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
    const all = await db.collection('issues').find({ createdAt: { $gte: since.toISOString() } }).toArray()
    // series by day
    const byDay = {}
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000)
      const k = d.toISOString().slice(0, 10)
      byDay[k] = { date: k, criadas: 0, resolvidas: 0 }
    }
    for (const it of all) {
      const k = (it.createdAt || '').slice(0, 10)
      if (byDay[k]) byDay[k].criadas++
      if (it.status === 'Resolvido' && it.resolvedAt) {
        const rk = it.resolvedAt.slice(0, 10)
        if (byDay[rk]) byDay[rk].resolvidas++
      }
    }
    const byCategory = {}
    for (const it of all) {
      byCategory[it.category] = (byCategory[it.category] || 0) + 1
    }
    return ok({
      series: Object.values(byDay),
      byCategory: Object.entries(byCategory).map(([k, v]) => ({ category: k, count: v })),
    })
  }

  // ---------- STATS ----------
  if (path === '/stats' && method === 'GET') {
    const url = new URL(request.url)
    const userId = url.searchParams.get('userId')
    const total = await db.collection('issues').countDocuments()
    const resolved = await db.collection('issues').countDocuments({ status: 'Resolvido' })
    const inProgress = await db.collection('issues').countDocuments({ status: 'Em andamento' })
    const analysis = await db.collection('issues').countDocuments({ status: 'Em análise' })
    let mine = null
    if (userId) {
      mine = {
        total: await db.collection('issues').countDocuments({ userId }),
        resolved: await db.collection('issues').countDocuments({ userId, status: 'Resolvido' }),
      }
    }
    return ok({ total, resolved, inProgress, analysis, mine })
  }

  return err('Rota não encontrada: ' + path, 404)
}

export async function GET(request, { params }) {
  const { path = [] } = await params
  try { return await handleRoute(request, 'GET', path) } catch (e) { console.error(e); return err(e.message, 500) }
}
export async function POST(request, { params }) {
  const { path = [] } = await params
  try { return await handleRoute(request, 'POST', path) } catch (e) { console.error(e); return err(e.message, 500) }
}
export async function PATCH(request, { params }) {
  const { path = [] } = await params
  try { return await handleRoute(request, 'PATCH', path) } catch (e) { console.error(e); return err(e.message, 500) }
}
export async function DELETE(request, { params }) {
  const { path = [] } = await params
  try { return await handleRoute(request, 'DELETE', path) } catch (e) { console.error(e); return err(e.message, 500) }
}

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

// ---------------- ROUTES ----------------
async function handleRoute(request, method, segments) {
  const db = await getDb()
  const path = '/' + segments.join('/')

  if (path === '/' || path === '/health') return ok({ ok: true, service: 'CIVU API' })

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
    const allowed = ['name', 'phone', 'city', 'state', 'password']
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

  // ---------- NOTIFICATIONS ----------
  if (path === '/notifications' && method === 'GET') {
    const url = new URL(request.url)
    const userId = url.searchParams.get('userId')
    if (!userId) return err('userId obrigatório')
    const mine = await db.collection('issues').find({ userId }).sort({ createdAt: -1 }).limit(50).toArray()
    const items = []
    for (const it of mine) {
      // status changes (skip the very first "Em análise" registration)
      const hist = (it.history || []).slice(1)
      for (const h of hist) {
        items.push({
          id: `${it.id}-s-${h.at}`,
          type: 'status', issueId: it.id, issueTitle: it.title,
          text: `Status alterado para "${h.status}"`,
          at: h.at, status: h.status,
        })
      }
      // new comments (not from me)
      for (const c of (it.comments || [])) {
        if (c.userId === userId) continue
        items.push({
          id: `${it.id}-c-${c.id}`,
          type: 'comment', issueId: it.id, issueTitle: it.title,
          text: `${c.userName} comentou: "${(c.text || '').slice(0, 60)}"`,
          at: c.at,
        })
      }
    }
    items.sort((a, b) => (b.at || '').localeCompare(a.at || ''))
    return ok({ notifications: items.slice(0, 40) })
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

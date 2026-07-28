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

async function readBody(request) {
  try { return await request.json() } catch { return {} }
}

// ---------------- ROUTE HANDLERS ----------------
async function handleRoute(request, method, segments) {
  const db = await getDb()
  const path = '/' + segments.join('/')

  // Health
  if (path === '/' || path === '/health') return ok({ ok: true, service: 'CIVU API' })

  // ---------- AUTH ----------
  if (path === '/auth/register' && method === 'POST') {
    const body = await readBody(request)
    const { name, email, phone, city, state, password } = body
    if (!name || !email || !password) return err('Nome, e-mail e senha são obrigatórios')
    const existing = await db.collection('users').findOne({ email: email.toLowerCase() })
    if (existing) return err('E-mail já cadastrado', 409)
    const user = {
      id: uuidv4(),
      name, email: email.toLowerCase(), phone: phone || '', city: city || '', state: state || '',
      password, // MVP: plaintext. Fase 2: bcrypt/Firebase
      points: 0, level: 'Cidadão Iniciante',
      createdAt: new Date().toISOString(),
    }
    await db.collection('users').insertOne(user)
    const { password: _, _id, ...safe } = user
    return ok({ user: safe })
  }

  if (path === '/auth/login' && method === 'POST') {
    const { email, password } = await readBody(request)
    if (!email || !password) return err('E-mail e senha obrigatórios')
    const user = await db.collection('users').findOne({ email: email.toLowerCase(), password })
    if (!user) return err('Credenciais inválidas', 401)
    const { password: _, _id, ...safe } = user
    return ok({ user: safe })
  }

  // ---------- ISSUES ----------
  if (path === '/issues' && method === 'GET') {
    const url = new URL(request.url)
    const category = url.searchParams.get('category')
    const city = url.searchParams.get('city')
    const q = url.searchParams.get('q')
    const filter = {}
    if (category && category !== 'all') filter.category = category
    if (city) filter.city = { $regex: city, $options: 'i' }
    if (q) filter.$or = [
      { title: { $regex: q, $options: 'i' } },
      { description: { $regex: q, $options: 'i' } },
    ]
    const list = await db.collection('issues').find(filter).sort({ createdAt: -1 }).limit(200).toArray()
    return ok({ issues: list.map(({ _id, ...r }) => r) })
  }

  if (path === '/issues' && method === 'POST') {
    const body = await readBody(request)
    const { userId, userName, title, description, category, address, city, state, lat, lng, photo } = body
    if (!userId || !title || !category || lat == null || lng == null) return err('Dados incompletos')
    const issue = {
      id: uuidv4(),
      userId, userName: userName || 'Cidadão',
      title, description: description || '', category,
      address: address || '', city: city || '', state: state || '',
      lat: Number(lat), lng: Number(lng),
      photo: photo || null,
      status: 'Em análise',
      likes: 0,
      history: [{ status: 'Em análise', at: new Date().toISOString(), note: 'Ocorrência registrada' }],
      createdAt: new Date().toISOString(),
    }
    await db.collection('issues').insertOne(issue)
    // add points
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

  // Update status: /issues/:id/status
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

  // Stats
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

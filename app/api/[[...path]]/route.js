import { NextResponse } from 'next/server'
import { MongoClient } from 'mongodb'
import { v4 as uuidv4 } from 'uuid'

const MONGO_URL = process.env.MONGO_URL
const DB_NAME = process.env.DB_NAME || 'civu_db'

// E-mails autorizados a ativar o Modo Órgão Público
const MASTER_EMAILS = ['vinicius12marcus25@gmail.com', 'annaalycefranco@gmail.com']
const isMaster = (email) => MASTER_EMAILS.includes((email || '').toLowerCase())

// Categorias válidas
const VALID_CATEGORIES = ['buraco', 'iluminacao', 'lixo', 'vazamento', 'arvore', 'sinalizacao', 'outro']
const MIN_PASSWORD_LEN = 6

function validatePassword(pwd) {
  if (!pwd || pwd.length < MIN_PASSWORD_LEN) return `Senha deve ter no mínimo ${MIN_PASSWORD_LEN} caracteres`
  if (!/[a-zA-Z]/.test(pwd)) return 'Senha deve conter ao menos uma letra'
  if (!/[0-9]/.test(pwd)) return 'Senha deve conter ao menos um número'
  return null
}

// Distância entre dois pontos geográficos (fórmula de Haversine) em metros
function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371e3
  const toRad = (v) => v * Math.PI / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

// Gera código no formato CIVU-XXXX-XXXX
function generateRedemptionCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // sem I,O,0,1 para evitar confusão
  const seg = () => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
  return `CIVU-${seg()}-${seg()}`
}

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
  // Supermercados
  { id: 'sm1', title: 'R$ 15 OFF no São Jorge Batista', category: 'supermercado', cost: 80, icon: '🛒', partner: 'São Jorge Batista', description: 'Desconto em compras acima de R$80', color: '#ef4444' },
  { id: 'sm2', title: 'R$ 20 OFF no Quaresma', category: 'supermercado', cost: 100, icon: '🛒', partner: 'Quaresma', description: 'Cupom em compras acima de R$100', color: '#dc2626' },
  { id: 'sm3', title: 'R$ 25 OFF no Carvalho', category: 'supermercado', cost: 130, icon: '🛒', partner: 'Carvalho', description: 'Desconto em compras acima de R$120', color: '#f43f5e' },
  { id: 'sm4', title: 'R$ 30 OFF no Mix Mateus', category: 'supermercado', cost: 150, icon: '🛒', partner: 'Mix Mateus', description: 'Cupom em compras acima de R$150', color: '#e11d48' },
  { id: 'sm5', title: 'R$ 20 OFF no Garoto', category: 'supermercado', cost: 100, icon: '🛒', partner: 'Garoto', description: 'Cupom em compras acima de R$100', color: '#be123c' },
  // Viagens (pousadas)
  { id: 'v1', title: 'Diária no Hotel Rio Parnaíba', category: 'viagens', cost: 500, icon: '🏨', partner: 'Hotel Rio Parnaíba', description: '1 diária padrão em Floriano/PI', color: '#0891b2' },
  { id: 'v2', title: 'Diária no Garoto Park Hotel', category: 'viagens', cost: 600, icon: '🏨', partner: 'Garoto Park Hotel', description: '1 diária padrão com café da manhã', color: '#0e7490' },
  // Alimentação
  { id: 'a1', title: 'R$ 25 OFF no Aí que Fome', category: 'alimentacao', cost: 130, icon: '🍔', partner: 'Aí que Fome', description: 'Desconto em pedidos acima de R$50', color: '#f59e0b' },
  { id: 'a2', title: 'R$ 30 OFF no iFood', category: 'alimentacao', cost: 150, icon: '🍔', partner: 'iFood', description: 'Desconto em pedidos acima de R$60', color: '#ea580c' },
  // Lazer
  { id: 'l1', title: 'Ingresso AABB', category: 'lazer', cost: 200, icon: '🏊', partner: 'AABB', description: 'Diária no clube AABB Floriano', color: '#8b5cf6' },
  { id: 'l2', title: 'Ingresso Flori Park', category: 'lazer', cost: 180, icon: '🎢', partner: 'Flori Park', description: 'Entrada no parque aquático', color: '#7c3aed' },
  // Farmácia
  { id: 'f1', title: 'R$ 30 OFF na Farmácia Globo', category: 'farmacia', cost: 150, icon: '💊', partner: 'Farmácia Globo', description: 'Desconto em medicamentos e cosméticos', color: '#10b981' },
  { id: 'f2', title: 'R$ 40 OFF na Pague Menos', category: 'farmacia', cost: 200, icon: '💊', partner: 'Pague Menos', description: 'Desconto em toda a loja', color: '#059669' },
  // Transporte
  { id: 't1', title: 'R$ 25 OFF em corridas 99', category: 'transporte', cost: 90, icon: '🚗', partner: '99', description: 'R$25 dividido em corridas', color: '#f97316' },
  { id: 't2', title: 'Passagem de ônibus grátis', category: 'transporte', cost: 250, icon: '🚌', partner: 'Rodoviária Floriano', description: 'Passagem intermunicipal a escolher', color: '#0ea5e9' },
  // Compras online
  { id: 'c1', title: 'R$ 40 OFF no Mercado Livre', category: 'compras', cost: 200, icon: '📦', partner: 'Mercado Livre', description: 'Desconto em compras acima de R$150', color: '#facc15' },
  { id: 'c2', title: 'R$ 30 OFF na Shopee', category: 'compras', cost: 150, icon: '🛍️', partner: 'Shopee', description: 'Desconto em compras acima de R$100', color: '#f97316' },
  { id: 'c3', title: 'R$ 100 OFF na Amazon', category: 'compras', cost: 500, icon: '📦', partner: 'Amazon', description: 'Desconto em compras acima de R$300', color: '#f59e0b' },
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
    const code = generateRedemptionCode()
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
    const pwdErr = validatePassword(password)
    if (pwdErr) return err(pwdErr)
    const emailLower = (email || '').toLowerCase().trim()
    const existing = await db.collection('users').findOne({ email: emailLower })
    if (existing) return err('E-mail já cadastrado', 409)
    const user = {
      id: uuidv4(), name, email: emailLower, phone: phone || '',
      city: city || '', state: state || '', password, avatarSeed: name.charAt(0).toUpperCase(),
      points: 0, createdAt: new Date().toISOString(),
    }
    await db.collection('users').insertOne(user)
    const { password: _, _id, ...safe } = user
    return ok({ user: { ...safe, level: levelFromPoints(safe.points), isMaster: isMaster(safe.email) } })
  }

  if (path === '/auth/login' && method === 'POST') {
    const { email, password } = await readBody(request)
    if (!email || !password) return err('E-mail e senha obrigatórios')
    const emailLower = (email || '').toLowerCase().trim()
    const existing = await db.collection('users').findOne({ email: emailLower })
    if (!existing) return err('E-mail não cadastrado. Faça o cadastro primeiro.', 404)
    if (existing.password !== password) return err('Senha incorreta. Use "Esqueceu a senha?" para redefinir.', 401)
    const { password: _, _id, ...safe } = existing
    return ok({ user: { ...safe, level: levelFromPoints(safe.points), isMaster: isMaster(safe.email) } })
  }

  // ---------- PASSWORD RESET (2 STEPS with code) ----------
  // Step 1: request code
  if (path === '/auth/forgot-password' && method === 'POST') {
    const { email } = await readBody(request)
    if (!email) return err('E-mail obrigatório')
    const emailLower = email.toLowerCase().trim()
    const user = await db.collection('users').findOne({ email: emailLower })
    if (!user) return err('E-mail não encontrado', 404)
    const code = String(Math.floor(100000 + Math.random() * 900000))
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString() // 10 min
    await db.collection('password_resets').deleteMany({ email: emailLower })
    await db.collection('password_resets').insertOne({ id: uuidv4(), email: emailLower, code, expiresAt, used: false, createdAt: new Date().toISOString() })
    console.log(`[CIVU] Password reset code for ${emailLower}: ${code}`)
    // MOCKED: return code in response so user can see it (in production this would be emailed only)
    return ok({ success: true, message: 'Código gerado. Verifique seu e-mail.', mockCode: code, mocked: true })
  }

  // Step 2: verify code + set new password
  if (path === '/auth/reset-password' && method === 'POST') {
    const { email, code, newPassword } = await readBody(request)
    if (!email || !newPassword) return err('E-mail e nova senha obrigatórios')
    const pwdErr = validatePassword(newPassword)
    if (pwdErr) return err(pwdErr)
    const emailLower = email.toLowerCase().trim()
    if (code) {
      // With code (recommended flow)
      const record = await db.collection('password_resets').findOne({ email: emailLower, code, used: false })
      if (!record) return err('Código inválido', 400)
      if (new Date(record.expiresAt) < new Date()) return err('Código expirado. Solicite outro.', 400)
      const user = await db.collection('users').findOne({ email: emailLower })
      if (!user) return err('E-mail não encontrado', 404)
      await db.collection('users').updateOne({ id: user.id }, { $set: { password: newPassword } })
      await db.collection('password_resets').updateOne({ id: record.id }, { $set: { used: true } })
      return ok({ success: true, message: 'Senha atualizada com sucesso.' })
    }
    // Legacy fallback without code (kept for backwards-compat with earlier UI)
    const user = await db.collection('users').findOne({ email: emailLower })
    if (!user) return err('E-mail não encontrado', 404)
    await db.collection('users').updateOne({ id: user.id }, { $set: { password: newPassword } })
    return ok({ success: true, message: 'Senha atualizada.' })
  }

  if (path === '/auth/check-email' && method === 'POST') {
    const { email } = await readBody(request)
    if (!email) return err('E-mail obrigatório')
    const user = await db.collection('users').findOne({ email: email.toLowerCase() })
    return ok({ exists: !!user })
  }

  // ---------- USERS ----------
  const userMatch = path.match(/^\/users\/([^\/]+)$/)
  if (userMatch && method === 'GET') {
    const id = userMatch[1]
    const user = await db.collection('users').findOne({ id })
    if (!user) return err('Não encontrado', 404)
    const { password: _, _id, ...safe } = user
    const ach = await computeAchievements(db, user)
    return ok({ user: { ...safe, level: levelFromPoints(safe.points), isMaster: isMaster(safe.email) }, ...ach })
  }
  if (userMatch && method === 'PATCH') {
    const id = userMatch[1]
    const body = await readBody(request)
    const target = await db.collection('users').findOne({ id })
    if (!target) return err('Não encontrado', 404)
    // Only master emails may become 'gov'
    if (body.role === 'gov' && !isMaster(target.email)) {
      return err('Sem permissão para ativar Modo Órgão nesta conta', 403)
    }
    const allowed = ['name', 'phone', 'city', 'state', 'password', 'role', 'orgName', 'avatar']
    const $set = {}
    for (const k of allowed) if (body[k] !== undefined && body[k] !== '') $set[k] = body[k]
    if (Object.keys($set).length === 0) return err('Nada para atualizar')
    await db.collection('users').updateOne({ id }, { $set })
    const user = await db.collection('users').findOne({ id })
    const { password: _, _id, ...safe } = user
    return ok({ user: { ...safe, level: levelFromPoints(safe.points), isMaster: isMaster(safe.email) } })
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
    const { userId, userName, title, description, category, address, neighborhood, city, state, lat, lng, photos, photo } = body
    if (!userId || !title || !category || lat == null || lng == null) return err('Dados incompletos')
    if (!VALID_CATEGORIES.includes(category)) return err('Categoria inválida', 400)
    const photoList = Array.isArray(photos) && photos.length ? photos.slice(0, 5) : (photo ? [photo] : [])
    const issue = {
      id: uuidv4(), userId, userName: userName || 'Cidadão',
      title, description: description || '', category,
      address: address || '', neighborhood: neighborhood || '', city: city || '', state: state || '',
      lat: Number(lat), lng: Number(lng),
      photos: photoList, photo: photoList[0] || null,
      photosAfter: [], resolvedBy: '', resolvedAt: null,
      status: 'Em análise',
      likes: 0, likedBy: [], comments: [],
      history: [{ status: 'Em análise', at: new Date().toISOString(), note: 'Ocorrência registrada' }],
      createdAt: new Date().toISOString(),
    }
    await db.collection('issues').insertOne(issue)
    const { _id, ...safe } = issue
    return ok({ issue: safe })
  }

  // NEARBY duplicate detection
  if (path === '/issues/nearby' && method === 'POST') {
    const { lat, lng, category, radius } = await readBody(request)
    if (lat == null || lng == null) return err('lat/lng obrigatórios')
    const rad = Number(radius) || 100 // metros
    const filter = { status: { $nin: ['Resolvido', 'Cancelado'] } }
    if (category) filter.category = category
    const all = await db.collection('issues').find(filter).toArray()
    const matches = all
      .map(i => ({ ...i, distance: distanceMeters(Number(lat), Number(lng), i.lat, i.lng) }))
      .filter(i => i.distance <= rad)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 5)
      .map(({ _id, distance, ...r }) => ({ ...r, distance: Math.round(distance) }))
    return ok({ matches, radius: rad })
  }

  // EDIT own issue
  const editIssueMatch = path.match(/^\/issues\/([^\/]+)\/edit$/)
  if (editIssueMatch && method === 'PATCH') {
    const id = editIssueMatch[1]
    const body = await readBody(request)
    const { userId } = body
    if (!userId) return err('userId obrigatório')
    const issue = await db.collection('issues').findOne({ id })
    if (!issue) return err('Não encontrado', 404)
    const user = await db.collection('users').findOne({ id: userId })
    if (issue.userId !== userId && user?.role !== 'gov') return err('Sem permissão', 403)
    const allowed = ['title', 'description', 'category', 'address', 'neighborhood', 'city', 'state']
    const $set = {}
    for (const k of allowed) if (body[k] !== undefined) $set[k] = body[k]
    if (Array.isArray(body.photos)) { $set.photos = body.photos.slice(0, 5); $set.photo = body.photos[0] || null }
    if ($set.category && !VALID_CATEGORIES.includes($set.category)) return err('Categoria inválida')
    if (Object.keys($set).length === 0) return err('Nada para atualizar')
    $set.editedAt = new Date().toISOString()
    await db.collection('issues').updateOne({ id }, { $set })
    const updated = await db.collection('issues').findOne({ id })
    const { _id, ...safe } = updated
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
    // Points on comment removed - user only earns points when gov resolves their issue
    return ok({ comment })
  }

  const commentDeleteMatch = path.match(/^\/issues\/([^\/]+)\/comment\/([^\/]+)$/)
  if (commentDeleteMatch && method === 'DELETE') {
    const issueId = commentDeleteMatch[1]
    const commentId = commentDeleteMatch[2]
    const url = new URL(request.url)
    const userId = url.searchParams.get('userId')
    if (!userId) return err('userId obrigatório')
    const issue = await db.collection('issues').findOne({ id: issueId })
    if (!issue) return err('Ocorrência não encontrada', 404)
    const comment = (issue.comments || []).find(c => c.id === commentId)
    if (!comment) return err('Comentário não encontrado', 404)
    const user = await db.collection('users').findOne({ id: userId })
    // Owner do comment OR dono da issue OR gov can delete
    const canDelete = comment.userId === userId || issue.userId === userId || user?.role === 'gov'
    if (!canDelete) return err('Sem permissão', 403)
    await db.collection('issues').updateOne({ id: issueId }, { $pull: { comments: { id: commentId } } })
    return ok({ deleted: true })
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
      if (!VALID_CATEGORIES.includes(it.category)) continue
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
    const resolved = await db.collection('issues').countDocuments({ status: 'Resolvido' })
    const inProgress = await db.collection('issues').countDocuments({ status: 'Em andamento' })
    const analysis = await db.collection('issues').countDocuments({ status: 'Em análise' })
    // Total = only active/relevant statuses (Em análise + Em andamento + Resolvido), excludes Cancelado
    const total = analysis + inProgress + resolved
    let mine = null
    if (userId) {
      mine = {
        total: await db.collection('issues').countDocuments({ userId, status: { $ne: 'Cancelado' } }),
        resolved: await db.collection('issues').countDocuments({ userId, status: 'Resolvido' }),
      }
    }
    return ok({ total, resolved, inProgress, analysis, mine })
  }

  // ---------- LGPD: EXPORT DATA ----------
  if (path.match(/^\/users\/[^\/]+\/export$/) && method === 'GET') {
    const id = path.split('/')[2]
    const user = await db.collection('users').findOne({ id })
    if (!user) return err('Não encontrado', 404)
    const issues = await db.collection('issues').find({ userId: id }).toArray()
    const redemptions = await db.collection('redemptions').find({ userId: id }).toArray()
    const { password: _, _id: __, ...safeUser } = user
    return ok({
      exportedAt: new Date().toISOString(),
      user: safeUser,
      issues: issues.map(({ _id, ...r }) => r),
      redemptions: redemptions.map(({ _id, ...r }) => r),
    })
  }

  // ---------- LGPD: DELETE ACCOUNT ----------
  if (path.match(/^\/users\/[^\/]+$/) && method === 'DELETE') {
    const id = path.split('/')[2]
    const user = await db.collection('users').findOne({ id })
    if (!user) return err('Não encontrado', 404)
    // Anonymize user's issues (keep them public but remove personal info)
    await db.collection('issues').updateMany({ userId: id }, { $set: { userName: 'Cidadão (conta excluída)' } })
    // Remove user's comments across all issues
    await db.collection('issues').updateMany({}, { $pull: { comments: { userId: id } } })
    // Delete user
    await db.collection('users').deleteOne({ id })
    // Delete redemptions
    await db.collection('redemptions').deleteMany({ userId: id })
    return ok({ deleted: true, message: 'Conta e dados pessoais removidos permanentemente.' })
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

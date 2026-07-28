'use client'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import { useEffect, useState, useRef } from 'react'

const categoryColors = {
  buraco: '#ef4444', iluminacao: '#f59e0b', lixo: '#84cc16',
  vazamento: '#0ea5e9', arvore: '#10b981', sinalizacao: '#8b5cf6', outro: '#6b7280',
}
const statusRing = {
  'Em análise': '#f59e0b', 'Em andamento': '#3b82f6',
  'Resolvido': '#10b981', 'Cancelado': '#6b7280',
}

function makeIcon(category, status) {
  const bg = categoryColors[category] || '#6b7280'
  const ring = statusRing[status] || '#f59e0b'
  const html = `<div style="position:relative;width:36px;height:36px;"><div style="width:36px;height:36px;border-radius:50% 50% 50% 0;background:${bg};transform:rotate(-45deg);box-shadow:0 4px 12px rgba(0,0,0,.3);border:3px solid ${ring};"></div><div style="position:absolute;top:8px;left:8px;width:14px;height:14px;background:white;border-radius:50%;"></div></div>`
  return L.divIcon({ html, className: 'civu-marker', iconSize: [36, 36], iconAnchor: [18, 36] })
}

function FlyTo({ center }) {
  const map = useMap()
  useEffect(() => { if (center) map.flyTo(center, 14, { duration: 1 }) }, [center, map])
  return null
}

export default function MapView({ issues = [], center = [-23.5505, -46.6333], zoom = 12, height = '500px', focusIssue = null }) {
  const [mounted, setMounted] = useState(false)
  const [mapKey] = useState(() => 'm-' + Math.random().toString(36).slice(2))
  const mapRef = useRef(null)

  useEffect(() => {
    setMounted(true)
    return () => {
      if (mapRef.current) {
        try { mapRef.current.remove() } catch (e) {}
        mapRef.current = null
      }
    }
  }, [])

  if (!mounted) return <div style={{ height, width: '100%', borderRadius: 16, background: '#f1f5f9' }} />

  return (
    <div style={{ height, width: '100%', borderRadius: 16, overflow: 'hidden' }}>
      <MapContainer
        key={mapKey}
        ref={mapRef}
        center={center}
        zoom={zoom}
        scrollWheelZoom={true}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; OpenStreetMap'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {focusIssue && <FlyTo center={[focusIssue.lat, focusIssue.lng]} />}
        {issues.map((i) => (
          <Marker key={i.id} position={[i.lat, i.lng]} icon={makeIcon(i.category, i.status)}>
            <Popup>
              <div style={{ minWidth: 200 }}>
                <div style={{ fontWeight: 700, marginBottom: 4 }}>{i.title}</div>
                <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 6 }}>{i.address}</div>
                {i.photo && <img src={i.photo} alt="foto" style={{ width: '100%', borderRadius: 6, marginBottom: 6, maxHeight: 120, objectFit: 'cover' }} />}
                <div style={{ display: 'inline-block', fontSize: 11, padding: '2px 8px', borderRadius: 999, background: statusRing[i.status] + '22', color: statusRing[i.status], fontWeight: 600 }}>{i.status}</div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
}

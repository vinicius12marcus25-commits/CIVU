'use client'
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet'
import L from 'leaflet'
import { useState, useEffect, useRef } from 'react'

const pinIcon = L.divIcon({
  html: `<div style="position:relative;width:36px;height:36px;"><div style="width:36px;height:36px;border-radius:50% 50% 50% 0;background:#2563eb;transform:rotate(-45deg);box-shadow:0 4px 12px rgba(0,0,0,.4);border:3px solid white;"></div><div style="position:absolute;top:8px;left:8px;width:14px;height:14px;background:white;border-radius:50%;"></div></div>`,
  className: 'civu-marker',
  iconSize: [36, 36],
  iconAnchor: [18, 36],
})

function Recenter({ pos }) {
  const map = useMap()
  useEffect(() => { if (pos) map.setView(pos, 15) }, [pos, map])
  return null
}

function ClickHandler({ onPick }) {
  useMapEvents({ click(e) { onPick([e.latlng.lat, e.latlng.lng]) } })
  return null
}

export default function LocationPicker({ value, onChange }) {
  const [pos, setPos] = useState(value || [-23.5505, -46.6333])
  const [mounted, setMounted] = useState(false)
  const [mapKey] = useState(() => 'lp-' + Math.random().toString(36).slice(2))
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
  useEffect(() => { if (value) setPos(value) }, [value])

  const handlePick = (p) => { setPos(p); onChange(p) }

  if (!mounted) return <div style={{ height: 300, borderRadius: 12, background: '#f1f5f9' }} />

  return (
    <div style={{ height: 300, width: '100%', borderRadius: 12, overflow: 'hidden', border: '1px solid #e5e7eb' }}>
      <MapContainer
        key={mapKey}
        ref={mapRef}
        center={pos}
        zoom={14}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; OpenStreetMap' />
        <Recenter pos={pos} />
        <ClickHandler onPick={handlePick} />
        <Marker position={pos} icon={pinIcon} />
      </MapContainer>
    </div>
  )
}

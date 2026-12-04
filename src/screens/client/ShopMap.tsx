import { useEffect, useRef } from 'react'
import {
  circleMarker,
  latLngBounds,
  map as createMap,
  tileLayer,
  type CircleMarker,
  type Map as LeafletMap,
} from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { ClientLocation, DirectoryShop } from '../../types'

export function ShopMap({
  here,
  shops,
  activeId,
  onPick,
}: {
  here: ClientLocation
  shops: DirectoryShop[]
  activeId: string | null
  onPick: (id: string) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const markersRef = useRef<{ id: string; live: boolean; marker: CircleMarker }[]>([])
  const pickRef = useRef(onPick)
  const activeRef = useRef(activeId)
  pickRef.current = onPick
  activeRef.current = activeId

  useEffect(() => {
    const node = host.current
    if (!node) return
    const map = createMap(node, { scrollWheelZoom: false }).setView(
      [here.lat, here.lng],
      14,
    )
    tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map)
    mapRef.current = map
    const frame = requestAnimationFrame(() => map.invalidateSize())
    return () => {
      cancelAnimationFrame(frame)
      map.remove()
      mapRef.current = null
    }
    // The map is created once; later effects move it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const you = circleMarker([here.lat, here.lng], {
      radius: 9,
      color: '#111111',
      weight: 2,
      fillColor: '#e10600',
      fillOpacity: 1,
    }).addTo(map)
    you.bindTooltip('Vous')
    const bounds = latLngBounds([[here.lat, here.lng]])
    const markers = shops.map((shop) => {
      const on = shop.id === activeRef.current
      const marker = circleMarker([shop.lat, shop.lng], {
        radius: on ? 12 : 8,
        color: on ? '#e10600' : '#111111',
        weight: on ? 3 : 2,
        fillColor: on || shop.live ? '#e10600' : '#ffffff',
        fillOpacity: 1,
      }).addTo(map)
      marker.bindTooltip(shop.name, { direction: 'top' })
      marker.on('click', () => pickRef.current(shop.id))
      bounds.extend([shop.lat, shop.lng])
      return { id: shop.id, live: shop.live, marker }
    })
    markersRef.current = markers
    map.fitBounds(bounds.pad(0.3), { maxZoom: 15, animate: false })
    map.invalidateSize()
    return () => {
      you.remove()
      markers.forEach((item) => item.marker.remove())
      markersRef.current = []
    }
  }, [here.lat, here.lng, shops])

  useEffect(() => {
    const map = mapRef.current
    for (const item of markersRef.current) {
      const on = item.id === activeId
      item.marker.setStyle({
        radius: on ? 12 : 8,
        color: on ? '#e10600' : '#111111',
        weight: on ? 3 : 2,
        fillColor: on || item.live ? '#e10600' : '#ffffff',
        fillOpacity: 1,
      })
      if (on) item.marker.bringToFront()
    }
    if (!map || !activeId) return
    const shop = shops.find((item) => item.id === activeId)
    if (!shop) return
    map.flyTo([shop.lat, shop.lng], 16, { duration: 0.4 })
  }, [activeId, shops])

  const external = `https://www.openstreetmap.org/?mlat=${here.lat}&mlon=${here.lng}#map=15/${here.lat}/${here.lng}`

  return (
    <div className="shop-map-wrap">
      <div className="shop-map-bar">
        <strong>Carte</strong>
        <a href={external} target="_blank" rel="noreferrer">
          Ouvrir en grand
        </a>
      </div>
      <div ref={host} className="shop-map" role="region" aria-label="Carte des salons" />
    </div>
  )
}

'use client';
/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-require-imports -- code repris tel quel de l'admin Daymond (QR Commerces) */

import { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';
import { Commerce } from '@/lib/qrCommerces';

let L: any;
if (typeof window !== 'undefined') {
  L = require('leaflet');
  delete (L.Icon.Default.prototype as any)._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
    iconUrl:       'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
    shadowUrl:     'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  });
}

const STATUS_COLORS: Record<string, string> = {
  actif:    '#10b981',
  inactif:  '#9ca3af',
  suspendu: '#ef4444',
};

const ACTIVITY_LABELS: Record<string, string> = {
  boutique:      'Boutique',
  magasin:       'Magasin',
  restaurant:    'Restaurant',
  mobile_money:  'Mobile Money',
  cybercafe:     'Cybercafé',
  pharmacie:     'Pharmacie',
  salon:         'Salon',
  librairie:     'Librairie',
  autres:        'Autres',
};

interface Props {
  commerces: Commerce[];
}

export default function CommerceMap({ commerces }: Props) {
  const mapRef   = useRef<any>(null);
  const divRef   = useRef<HTMLDivElement>(null);
  const layerRef = useRef<any>(null);

  const located = commerces.filter(c => c.latitude != null && c.longitude != null);

  useEffect(() => {
    if (!divRef.current || !L) return;
    if (mapRef.current) return;

    // Default center: Abidjan
    mapRef.current = L.map(divRef.current, { zoomControl: true }).setView([5.3485, -4.0062], 12);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(mapRef.current);

    layerRef.current = L.layerGroup().addTo(mapRef.current);

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !L || !layerRef.current) return;

    layerRef.current.clearLayers();

    const bounds: [number, number][] = [];

    located.forEach(c => {
      const lat = c.latitude as number;
      const lng = c.longitude as number;
      const color = STATUS_COLORS[c.status] ?? STATUS_COLORS.inactif;

      const icon = L.divIcon({
        className: '',
        html: `<div style="
          width:30px;height:30px;border-radius:50% 50% 50% 0;
          background:${color};border:3px solid white;
          box-shadow:0 2px 8px rgba(0,0,0,0.3);
          transform:rotate(-45deg);
        "></div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 30],
        popupAnchor: [0, -32],
      });

      const facade = c.photos?.find(p => p.type === 'facade');
      const popup = `
        <div style="min-width:180px;font-family:system-ui,sans-serif">
          ${facade ? `<img src="${facade.url}" style="width:100%;height:90px;object-fit:cover;border-radius:6px;margin-bottom:8px">` : ''}
          <strong style="font-size:13px;color:#111">${c.name}</strong>
          <p style="font-size:11px;color:#666;margin:2px 0">${ACTIVITY_LABELS[c.activity] ?? c.activity}</p>
          <p style="font-size:11px;color:#666;margin:2px 0">📞 ${c.phone}</p>
          <span style="display:inline-block;margin-top:4px;padding:2px 8px;border-radius:99px;font-size:10px;font-weight:600;background:${color}20;color:${color}">
            ${c.status}
          </span>
        </div>
      `;

      L.marker([lat, lng], { icon })
        .bindPopup(popup)
        .addTo(layerRef.current);

      bounds.push([lat, lng]);
    });

    if (bounds.length > 0) {
      mapRef.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
    }
  }, [located.length]);

  if (located.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-gray-50 rounded-xl border border-gray-100 text-center">
        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
          <svg className="w-8 h-8 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
          </svg>
        </div>
        <p className="text-gray-500 font-medium">Aucun commerce géolocalisé</p>
        <p className="text-gray-400 text-sm mt-1">
          Les commerces recrutés après la mise à jour PWA incluront leurs coordonnées GPS
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <p className="text-sm text-gray-500">
          <span className="font-semibold text-gray-800">{located.length}</span> commerce(s) géolocalisé(s)
          {commerces.length > located.length && (
            <span className="text-gray-400"> sur {commerces.length}</span>
          )}
        </p>
        <div className="flex items-center gap-3 text-xs">
          {Object.entries(STATUS_COLORS).map(([s, c]) => (
            <span key={s} className="flex items-center gap-1">
              <span style={{ background: c }} className="w-2.5 h-2.5 rounded-full inline-block" />
              {s}
            </span>
          ))}
        </div>
      </div>
      <div ref={divRef} className="rounded-xl overflow-hidden border border-gray-200 shadow-sm" style={{ height: 480 }} />
    </div>
  );
}
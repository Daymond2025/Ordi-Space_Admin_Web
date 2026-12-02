'use client';
/* eslint-disable @typescript-eslint/no-explicit-any -- code repris tel quel de l'admin Daymond (QR Commerces) */

import { useState, useEffect, useRef } from 'react';
import { qrCommercesService, QrTemplate } from '@/lib/qrCommerces';

const defaultForm = {
  name: '',
  qr_x: 100,
  qr_y: 100,
  qr_width: 300,
  qr_height: 300,
  font_size: 24,
  text_color: '#000000',
};

type FormData = typeof defaultForm;
type ImageMode = 'upload' | 'existing' | 'preset';

// Formats prédéfinis Ordi’Space — l'admin choisit un format, l'image est générée
const PRESET_FORMATS = [
  {
    key: 'ordispace_original',
    label: 'Affiche Ordi’Space officielle',
    desc: '800 × 1067px — affiche de marque avec modèle',
    qr_x: 210, qr_y: 440, qr_width: 370, qr_height: 370,
    font_size: 16,
    color: '#0077FF',
    isOfficial: true,
    icon: (
      <svg viewBox="0 0 60 80" className="w-10 h-14" fill="none">
        <rect width="60" height="80" rx="6" fill="#fff3e0" stroke="#0077FF" strokeWidth="2"/>
        <rect x="5" y="5" width="50" height="70" rx="4" fill="#0077FF" opacity="0.08"/>
        {/* Header bar */}
        <rect x="0" y="0" width="60" height="14" rx="6" fill="#0077FF"/>
        <rect x="10" y="4" width="8" height="6" rx="1" fill="white" opacity="0.9"/>
        <rect x="22" y="5.5" width="20" height="3" rx="1.5" fill="white" opacity="0.8"/>
        {/* QR zone */}
        <rect x="15" y="38" width="30" height="30" rx="3" fill="white" stroke="#0077FF" strokeWidth="1.5"/>
        <rect x="18" y="41" width="8" height="8" rx="1" fill="#0077FF" opacity="0.7"/>
        <rect x="28" y="41" width="8" height="8" rx="1" fill="#0077FF" opacity="0.7"/>
        <rect x="18" y="51" width="8" height="8" rx="1" fill="#0077FF" opacity="0.7"/>
        <rect x="28" y="51" width="3" height="3" rx="0.5" fill="#0077FF"/>
        <rect x="33" y="51" width="3" height="3" rx="0.5" fill="#0077FF"/>
        <rect x="33" y="56" width="3" height="3" rx="0.5" fill="#0077FF"/>
        {/* Person silhouette */}
        <ellipse cx="30" cy="22" rx="5" ry="5" fill="#0077FF" opacity="0.5"/>
        <rect x="24" y="28" width="12" height="9" rx="2" fill="#0077FF" opacity="0.4"/>
      </svg>
    ),
  },
  {
    key: 'a4_portrait',
    label: 'Format A4 Portrait',
    desc: '210 × 297 mm — standard impression',
    qr_x: 120, qr_y: 80, qr_width: 300, qr_height: 300,
    text_x: 270, text_y: 400, font_size: 22,
    color: '#6d28d9',
    icon: (
      <svg viewBox="0 0 60 84" className="w-10 h-14" fill="none">
        <rect width="60" height="84" rx="4" fill="#f3f0ff" stroke="#6d28d9" strokeWidth="1.5"/>
        <rect x="15" y="14" width="30" height="30" rx="3" fill="#ddd6fe" stroke="#6d28d9" strokeWidth="1"/>
        <rect x="18" y="17" width="8" height="8" rx="1" fill="#6d28d9" opacity="0.5"/>
        <rect x="29" y="17" width="8" height="8" rx="1" fill="#6d28d9" opacity="0.5"/>
        <rect x="18" y="28" width="8" height="8" rx="1" fill="#6d28d9" opacity="0.5"/>
        <rect x="29" y="28" width="3" height="3" rx="0.5" fill="#6d28d9"/>
        <rect x="34" y="28" width="3" height="3" rx="0.5" fill="#6d28d9"/>
        <rect x="34" y="33" width="3" height="3" rx="0.5" fill="#6d28d9"/>
        <line x1="12" y1="52" x2="48" y2="52" stroke="#6d28d9" strokeWidth="1" opacity="0.4"/>
        <line x1="18" y1="58" x2="42" y2="58" stroke="#6d28d9" strokeWidth="1" opacity="0.3"/>
        <line x1="22" y1="64" x2="38" y2="64" stroke="#6d28d9" strokeWidth="1" opacity="0.2"/>
      </svg>
    ),
  },
  {
    key: 'square_boutique',
    label: 'Format Carré Boutique',
    desc: '200 × 200 mm — vitrine / caisse',
    qr_x: 50, qr_y: 50, qr_width: 200, qr_height: 200,
    text_x: 150, text_y: 270, font_size: 20,
    color: '#0891b2',
    icon: (
      <svg viewBox="0 0 70 70" className="w-12 h-12" fill="none">
        <rect width="70" height="70" rx="4" fill="#ecfeff" stroke="#0891b2" strokeWidth="1.5"/>
        <rect x="18" y="18" width="34" height="34" rx="3" fill="#cffafe" stroke="#0891b2" strokeWidth="1"/>
        <rect x="21" y="21" width="9" height="9" rx="1" fill="#0891b2" opacity="0.6"/>
        <rect x="33" y="21" width="9" height="9" rx="1" fill="#0891b2" opacity="0.6"/>
        <rect x="21" y="33" width="9" height="9" rx="1" fill="#0891b2" opacity="0.6"/>
        <rect x="33" y="33" width="4" height="4" rx="0.5" fill="#0891b2"/>
        <rect x="39" y="33" width="4" height="4" rx="0.5" fill="#0891b2"/>
        <rect x="39" y="39" width="4" height="4" rx="0.5" fill="#0891b2"/>
      </svg>
    ),
  },
  {
    key: 'a5_compact',
    label: 'Format A5 Compact',
    desc: '148 × 210 mm — table / comptoir',
    qr_x: 80, qr_y: 60, qr_width: 200, qr_height: 200,
    text_x: 180, text_y: 280, font_size: 18,
    color: '#059669',
    icon: (
      <svg viewBox="0 0 50 70" className="w-8 h-12" fill="none">
        <rect width="50" height="70" rx="4" fill="#ecfdf5" stroke="#059669" strokeWidth="1.5"/>
        <rect x="12" y="12" width="26" height="26" rx="3" fill="#d1fae5" stroke="#059669" strokeWidth="1"/>
        <rect x="15" y="15" width="7" height="7" rx="1" fill="#059669" opacity="0.5"/>
        <rect x="24" y="15" width="7" height="7" rx="1" fill="#059669" opacity="0.5"/>
        <rect x="15" y="24" width="7" height="7" rx="1" fill="#059669" opacity="0.5"/>
        <rect x="24" y="24" width="3" height="3" rx="0.5" fill="#059669"/>
        <rect x="28" y="24" width="3" height="3" rx="0.5" fill="#059669"/>
        <rect x="28" y="28" width="3" height="3" rx="0.5" fill="#059669"/>
        <line x1="8" y1="46" x2="42" y2="46" stroke="#059669" strokeWidth="1" opacity="0.4"/>
        <line x1="12" y1="52" x2="38" y2="52" stroke="#059669" strokeWidth="1" opacity="0.3"/>
      </svg>
    ),
  },
  {
    key: 'banner_horizontal',
    label: 'Bannière horizontale',
    desc: '297 × 105 mm — affichage mural',
    qr_x: 20, qr_y: 20, qr_width: 120, qr_height: 120,
    text_x: 80, text_y: 150, font_size: 16,
    color: '#d97706',
    icon: (
      <svg viewBox="0 0 84 30" className="w-16 h-6" fill="none">
        <rect width="84" height="30" rx="4" fill="#fffbeb" stroke="#d97706" strokeWidth="1.5"/>
        <rect x="6" y="6" width="18" height="18" rx="2" fill="#fef3c7" stroke="#d97706" strokeWidth="1"/>
        <rect x="9" y="9" width="5" height="5" rx="0.5" fill="#d97706" opacity="0.6"/>
        <rect x="15" y="9" width="5" height="5" rx="0.5" fill="#d97706" opacity="0.6"/>
        <rect x="9" y="15" width="5" height="5" rx="0.5" fill="#d97706" opacity="0.6"/>
        <rect x="15" y="15" width="2" height="2" rx="0.3" fill="#d97706"/>
        <line x1="30" y1="10" x2="76" y2="10" stroke="#d97706" strokeWidth="1" opacity="0.4"/>
        <line x1="30" y1="15" x2="70" y2="15" stroke="#d97706" strokeWidth="1" opacity="0.3"/>
        <line x1="30" y1="20" x2="60" y2="20" stroke="#d97706" strokeWidth="1" opacity="0.2"/>
      </svg>
    ),
  },
];

export default function QrTemplatesPage() {
  const [templates, setTemplates] = useState<QrTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<QrTemplate | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<QrTemplate | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<QrTemplate | null>(null);

  const [form, setForm] = useState<FormData>(defaultForm);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageMode, setImageMode] = useState<ImageMode>('upload');
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [loadingExistingImage, setLoadingExistingImage] = useState(false);
  const [imageDimensions, setImageDimensions] = useState<{ w: number; h: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Coordonnées officielles — mesurées sur batch_7/QR-ABJ-000104.jpg (800×1067px)
  const OFFICIAL = { qr_x: 210, qr_y: 440, qr_width: 370, qr_height: 370, font_size: 16 };

  /**
   * Applique les coordonnées officielles, proportionnellement à l'image uploadée.
   * - Position (qr_x, qr_y) scalée selon W/H de l'image réelle
   * - Taille QR scalée par Math.min(sx, sy) pour rester carrée et ne pas déborder la carte
   * - 800×1067 → valeurs exactes ; autre dimension → proportionnel
   */
  const applyOfficialCoords = () => {
    if (!imageDimensions) {
      setForm(prev => ({ ...prev, ...OFFICIAL }));
      return;
    }
    const sx = imageDimensions.w / 800;
    const sy = imageDimensions.h / 1067;
    const sc = Math.min(sx, sy); // garde le QR carré et dans la carte
    setForm(prev => ({
      ...prev,
      qr_x:      Math.round(OFFICIAL.qr_x      * sx),
      qr_y:      Math.round(OFFICIAL.qr_y      * sy),
      qr_width:  Math.round(OFFICIAL.qr_width  * sc),
      qr_height: Math.round(OFFICIAL.qr_height * sc),
      font_size: Math.min(200, Math.round(OFFICIAL.font_size * sc)),
    }));
  };

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    loadTemplates();
  }, [currentPage]);

  async function loadTemplates() {
    setLoading(true);
    try {
      const res = await qrCommercesService.getTemplates({ page: currentPage });
      setTemplates(res.data);
      setTotalPages(res.meta.last_page);
    } catch (e: any) {
      setError('Impossible de charger les templates');
    } finally {
      setLoading(false);
    }
  };

  const resetImageState = () => {
    setImageFile(null);
    setImagePreview(null);
    setImageMode('upload');
    setSelectedPreset(null);
    setImageDimensions(null);
  };

  const openCreateModal = () => {
    setEditingTemplate(null);
    setForm(defaultForm);
    resetImageState();
    setShowModal(true);
  };

  const openEditModal = (tpl: QrTemplate) => {
    setEditingTemplate(tpl);
    setForm({
      name: tpl.name,
      qr_x: tpl.qr_x,
      qr_y: tpl.qr_y,
      qr_width: tpl.qr_width,
      qr_height: tpl.qr_height,
      font_size: tpl.font_size,
      text_color: tpl.text_color,
    });
    resetImageState();
    setShowModal(true);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setSelectedPreset(null);
    setImageDimensions(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setImagePreview(dataUrl);
      const img = new window.Image();
      img.onload = () => setImageDimensions({ w: img.width, h: img.height });
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  // Utilise l'image d'un template existant via fetch → Blob → File
  const selectExistingTemplateImage = async (tpl: QrTemplate) => {
    if (!tpl.file_url) return;
    setLoadingExistingImage(true);
    try {
      const response = await fetch(tpl.file_url);
      const blob = await response.blob();
      const ext = tpl.file_url.split('.').pop()?.split('?')[0] || 'jpg';
      const file = new File([blob], `template_${tpl.id}.${ext}`, { type: blob.type || 'image/jpeg' });
      setImageFile(file);
      setImagePreview(tpl.file_url);
      // Auto-remplir les dimensions du template source
      setForm(prev => ({
        ...prev,
        qr_x: tpl.qr_x, qr_y: tpl.qr_y,
        qr_width: tpl.qr_width, qr_height: tpl.qr_height,
        font_size: tpl.font_size, text_color: tpl.text_color,
      }));
    } catch (e) {
      setError('Impossible de récupérer l\'image. Vérifiez la politique CORS du serveur.');
    } finally {
      setLoadingExistingImage(false);
    }
  };

  // Applique un preset de format (pré-remplit le formulaire, image fictive générée côté serveur)
  const applyPreset = (preset: typeof PRESET_FORMATS[0]) => {
    setSelectedPreset(preset.key);
    setForm(prev => ({
      ...prev,
      qr_x: preset.qr_x, qr_y: preset.qr_y,
      qr_width: preset.qr_width, qr_height: preset.qr_height,
      font_size: preset.font_size,
    }));
    setImageFile(null);
    setImagePreview(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTemplate) {
      if (imageMode === 'upload' && !imageFile) {
        setError('Veuillez sélectionner une image à uploader');
        return;
      }
      if (imageMode === 'existing' && !imageFile) {
        setError('Veuillez sélectionner un template existant dans la liste');
        return;
      }
      if (imageMode === 'preset' && !selectedPreset) {
        setError('Veuillez sélectionner un format prédéfini');
        return;
      }
    }
    setSubmitting(true);
    setError(null);
    try {
      const payload: any = {
        ...form,
        ...(imageFile ? { image: imageFile } : {}),
        ...(imageMode === 'preset' && selectedPreset ? { default_format: selectedPreset } : {}),
      };
      if (editingTemplate) {
        await qrCommercesService.updateTemplate(editingTemplate.id, payload);
        setSuccessMsg('Template mis à jour avec succès');
      } else {
        await qrCommercesService.createTemplate(payload);
        setSuccessMsg('Template créé avec succès');
      }
      setShowModal(false);
      loadTemplates();
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (e: any) {
      const errors = e?.response?.data?.data;
      if (errors && typeof errors === 'object') {
        const details = Object.entries(errors).map(([field, msgs]) =>
          `${field}: ${Array.isArray(msgs) ? msgs[0] : msgs}`
        ).join(' | ');
        setError(`${e?.response?.data?.message || 'Erreur'} — ${details}`);
      } else {
        setError(e?.response?.data?.message || 'Erreur lors de la sauvegarde');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      await qrCommercesService.deleteTemplate(deleteConfirm.id);
      setDeleteConfirm(null);
      setSuccessMsg('Template supprimé');
      loadTemplates();
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Erreur lors de la suppression');
      setDeleteConfirm(null);
    }
  };

  const numField = (key: keyof FormData, label: string, min = 0) => (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
      <input
        type="number"
        min={min}
        value={form[key] as number}
        onChange={(e) => setForm(prev => ({ ...prev, [key]: Number(e.target.value) }))}
        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
      />
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-violet-600 to-purple-700 rounded-2xl shadow-lg">
        <div className="absolute inset-0 bg-black/10" />
        <div className="relative px-8 py-7 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center border border-white/20">
              <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">Templates d’affiches</h1>
              <p className="text-violet-200 text-sm mt-0.5">Gérez les modèles d’affiches QR Ordi’Space</p>
            </div>
          </div>
          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 bg-white text-violet-700 font-semibold px-5 py-2.5 rounded-xl hover:bg-violet-50 transition-colors shadow-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Nouveau template
          </button>
        </div>
      </div>

      {/* Messages */}
      {successMsg && (
        <div className="flex items-center gap-2 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700">
          <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          {successMsg}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700">
          <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          {error}
          <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-600">✕</button>
        </div>
      )}

      {/* Liste */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-gray-100 overflow-hidden animate-pulse">
              <div className="h-48 bg-gray-200" />
              <div className="p-4 space-y-2">
                <div className="h-4 bg-gray-200 rounded w-2/3" />
                <div className="h-3 bg-gray-100 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : templates.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <p className="text-gray-500 font-medium">Aucun template créé</p>
          <p className="text-gray-400 text-sm mt-1">Créez votre premier template d’affiche QR</p>
          <button onClick={openCreateModal} className="mt-4 px-5 py-2 bg-violet-600 text-white rounded-lg text-sm font-medium hover:bg-violet-700 transition-colors">
            Créer un template
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {templates.map((tpl) => (
              <div key={tpl.id} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition-shadow">
                <div
                  className="relative h-48 bg-gray-100 cursor-pointer overflow-hidden"
                  onClick={() => setPreviewTemplate(tpl)}
                >
                  {tpl.file_url ? (
                    <img
                      src={tpl.file_url}
                      alt={tpl.name}
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="flex items-center justify-center h-full text-gray-300">
                      <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                  )}
                  <div className="absolute top-2 right-2">
                    <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${tpl.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
                      {tpl.is_active ? 'Actif' : 'Inactif'}
                    </span>
                  </div>
                  <div className="absolute inset-0 bg-black/0 hover:bg-black/10 flex items-center justify-center opacity-0 hover:opacity-100 transition-all">
                    <span className="bg-black/50 text-white text-xs px-3 py-1.5 rounded-lg">Voir en grand</span>
                  </div>
                </div>
                <div className="p-4">
                  <h3 className="font-semibold text-gray-900 truncate">{tpl.name}</h3>
                  <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-gray-500">
                    <span>QR: {tpl.qr_width}×{tpl.qr_height}px</span>
                    <span>Position: ({tpl.qr_x}, {tpl.qr_y})</span>
                    <span>Police: {tpl.font_size}px</span>
                    <span className="flex items-center gap-1">
                      Couleur:
                      <span className="inline-block w-3 h-3 rounded-full border border-gray-200" style={{ backgroundColor: tpl.text_color }} />
                    </span>
                  </div>
                  {tpl.batches_count !== undefined && (
                    <p className="text-xs text-gray-400 mt-2">{tpl.batches_count} lot(s) généré(s)</p>
                  )}
                  <div className="flex gap-2 mt-3 pt-3 border-t border-gray-100">
                    <button
                      onClick={() => openEditModal(tpl)}
                      className="flex-1 text-xs font-medium px-3 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-gray-700"
                    >
                      Modifier
                    </button>
                    <button
                      onClick={() => setDeleteConfirm(tpl)}
                      className="flex-1 text-xs font-medium px-3 py-2 border border-red-100 rounded-lg hover:bg-red-50 transition-colors text-red-500"
                    >
                      Supprimer
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex justify-center gap-2">
              {[...Array(totalPages)].map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentPage(i + 1)}
                  className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${currentPage === i + 1 ? 'bg-violet-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* ──────────────────────────────────────────────────────────────────────────
          Modal Créer / Modifier
      ────────────────────────────────────────────────────────────────────────── */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-gray-100 flex items-center justify-between rounded-t-2xl">
              <h2 className="text-lg font-semibold text-gray-900">
                {editingTemplate ? 'Modifier le template' : 'Nouveau template'}
              </h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600 transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              {/* Nom */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nom du template *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="ex: Affiche A4 standard"
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                />
              </div>

              {/* Section image avec 3 modes */}
              <div className="space-y-3">
                <label className="block text-sm font-medium text-gray-700">
                  Image de l’affiche {!editingTemplate && '*'}
                </label>

                {/* Toggle modes */}
                <div className="flex gap-1 p-1 bg-gray-100 rounded-xl">
                  {([
                    { key: 'upload',   label: 'Uploader',                icon: '⬆️' },
                    { key: 'existing', label: 'Depuis le système',        icon: '📂' },
                    { key: 'preset',   label: 'Format prédéfini',         icon: '📐' },
                  ] as { key: ImageMode; label: string; icon: string }[]).map(mode => (
                    <button
                      key={mode.key}
                      type="button"
                      onClick={() => { setImageMode(mode.key); setImageFile(null); setImagePreview(null); setSelectedPreset(null); }}
                      className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                        imageMode === mode.key
                          ? 'bg-white shadow text-violet-700'
                          : 'text-gray-500 hover:text-gray-700'
                      }`}
                    >
                      <span>{mode.icon}</span>
                      {mode.label}
                    </button>
                  ))}
                </div>

                {/* Mode 1 : Upload */}
                {imageMode === 'upload' && (
                  <div>
                    <div
                      className="border-2 border-dashed border-gray-200 rounded-xl p-6 text-center cursor-pointer hover:border-violet-300 hover:bg-violet-50/30 transition-colors"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {imagePreview ? (
                        <img src={imagePreview} alt="preview" className="max-h-40 mx-auto rounded-lg object-contain" />
                      ) : (
                        <div>
                          <svg className="w-10 h-10 text-gray-300 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          <p className="text-sm text-gray-500">Cliquez pour sélectionner une image</p>
                          <p className="text-xs text-gray-400 mt-1">JPG, PNG — recommandé: 800×1200px</p>
                        </div>
                      )}
                    </div>
                    <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
                    {imageFile && <p className="text-xs text-violet-600 mt-1.5">✓ {imageFile.name}</p>}
                    {imageDimensions && (
                      <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                        <div className="flex items-center gap-2 text-xs text-slate-600">
                          <span className="font-semibold">{imageDimensions.w} × {imageDimensions.h} px</span>
                          {imageDimensions.w === 800 && imageDimensions.h === 1067
                            ? <span className="text-emerald-600">— Format standard Ordi’Space ✓</span>
                            : <span className="text-amber-600">— Dimensions différentes de l’affiche officielle (800×1067)</span>}
                        </div>
                        <div className="flex gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={applyOfficialCoords}
                            className="text-xs bg-blue-500 text-white px-3 py-1.5 rounded-lg hover:bg-blue-600 transition-colors font-semibold"
                          >
                            Appliquer coordonnées Ordi’Space
                          </button>
                        </div>
                        <p className="text-xs text-slate-400">
                          Positionne le QR code proportionnellement à la carte blanche officielle
                          {imageDimensions && imageDimensions.w !== 800
                            ? ` (scale ×${(imageDimensions.w / 800).toFixed(2)})`
                            : ' (coordonnées exactes 800×1067)'}
                          .
                        </p>
                      </div>
                    )}
                    {editingTemplate && !imageFile && (
                      <p className="text-xs text-gray-400 mt-1.5">Laissez vide pour conserver l’image actuelle</p>
                    )}
                  </div>
                )}

                {/* Mode 2 : Depuis le système (templates existants) */}
                {imageMode === 'existing' && (
                  <div>
                    {templates.length === 0 ? (
                      <div className="border border-gray-200 rounded-xl p-6 text-center text-gray-400">
                        <p className="text-sm">Aucun template existant dans le système.</p>
                        <p className="text-xs mt-1">Créez d’abord un template avec une image uploadée.</p>
                      </div>
                    ) : (
                      <>
                        <p className="text-xs text-gray-500 mb-2">
                          Sélectionnez l’image d’un template existant. Les dimensions QR seront aussi copiées.
                        </p>
                        <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                          {templates
                            .filter(t => t.file_url && (!editingTemplate || t.id !== editingTemplate.id))
                            .map(tpl => (
                              <button
                                key={tpl.id}
                                type="button"
                                onClick={() => selectExistingTemplateImage(tpl)}
                                disabled={loadingExistingImage}
                                className={`relative rounded-xl overflow-hidden border-2 transition-all ${
                                  imagePreview === tpl.file_url
                                    ? 'border-violet-500 shadow-md shadow-violet-200'
                                    : 'border-gray-200 hover:border-violet-300'
                                }`}
                              >
                                <img src={tpl.file_url} alt={tpl.name} className="w-full h-20 object-cover" />
                                <div className="absolute inset-0 bg-black/0 hover:bg-black/10 transition-colors" />
                                <p className="text-xs text-gray-600 px-2 py-1.5 bg-white truncate border-t border-gray-100">
                                  {tpl.name}
                                </p>
                                {imagePreview === tpl.file_url && (
                                  <div className="absolute top-1 right-1 w-5 h-5 bg-violet-600 rounded-full flex items-center justify-center">
                                    <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                                  </div>
                                )}
                              </button>
                            ))}
                        </div>
                        {loadingExistingImage && (
                          <p className="text-xs text-violet-600 mt-2 flex items-center gap-1.5">
                            <svg className="w-3 h-3 animate-spin" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
                            Récupération de l’image...
                          </p>
                        )}
                        {imageFile && !loadingExistingImage && (
                          <p className="text-xs text-violet-600 mt-2">✓ Image sélectionnée et prête à l’envoi</p>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* Mode 3 : Format prédéfini */}
                {imageMode === 'preset' && (
                  <div>
                    <p className="text-xs text-gray-500 mb-2">
                      Choisissez un format standard. Les dimensions QR sont pré-configurées.
                      Le serveur génèrera une affiche de base avec logo Ordi’Space.
                    </p>
                    <div className="space-y-2">
                      {PRESET_FORMATS.map(preset => {
                        const isOfficial = (preset as any).isOfficial === true;
                        const isSelected = selectedPreset === preset.key;
                        return (
                          <button
                            key={preset.key}
                            type="button"
                            onClick={() => applyPreset(preset)}
                            className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 text-left transition-all ${
                              isSelected
                                ? isOfficial
                                  ? 'border-blue-400 bg-blue-50'
                                  : 'border-violet-500 bg-violet-50'
                                : isOfficial
                                  ? 'border-blue-200 hover:border-blue-400 hover:bg-blue-50/50 bg-gradient-to-r from-blue-50/60 to-transparent'
                                  : 'border-gray-200 hover:border-violet-200 hover:bg-gray-50'
                            }`}
                          >
                            <div className="flex-shrink-0">{preset.icon}</div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <p className={`text-xs font-semibold truncate ${isOfficial ? 'text-blue-700' : 'text-gray-800'}`}>{preset.label}</p>
                                {isOfficial && (
                                  <span className="text-[9px] font-bold bg-blue-500 text-white px-1.5 py-0.5 rounded-full uppercase tracking-wide flex-shrink-0">Officielle</span>
                                )}
                              </div>
                              <p className="text-xs text-gray-500 truncate">{preset.desc}</p>
                            </div>
                            {isSelected && (
                              <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${isOfficial ? 'bg-blue-500' : 'bg-violet-600'}`}>
                                <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {selectedPreset && (() => {
                      const sel = PRESET_FORMATS.find(p => p.key === selectedPreset);
                      const isOff = (sel as any)?.isOfficial === true;
                      return (
                        <p className={`text-xs mt-2 px-3 py-2 rounded-lg ${isOff ? 'text-blue-700 bg-blue-50 border border-blue-200' : 'text-violet-600 bg-violet-50'}`}>
                          {isOff
                            ? <>🖼️ <strong>Affiche Ordi’Space officielle</strong> sélectionnée — dimensions pré-remplies ci-dessous</>
                            : <>✓ Format <strong>{sel?.label}</strong> sélectionné — dimensions pré-remplies ci-dessous</>
                          }
                        </p>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* Position QR */}
              <div>
                <p className="text-sm font-medium text-gray-700 mb-3">Position et taille du QR code</p>
                <div className="grid grid-cols-2 gap-3">
                  {numField('qr_x', 'Position X (px)')}
                  {numField('qr_y', 'Position Y (px)')}
                  {numField('qr_width', 'Largeur (px)', 50)}
                  {numField('qr_height', 'Hauteur (px)', 50)}
                </div>
              </div>

              {/* Style du texte */}
              <div>
                <p className="text-sm font-medium text-gray-700 mb-3">Style du texte QR-ID</p>

                {/* Info : position automatique */}
                <div className="flex items-start gap-2 p-3 bg-blue-50 border border-blue-200 rounded-xl mb-3">
                  <svg className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div className="text-xs text-blue-700">
                    <span className="font-semibold">Position automatique</span> — le texte QR-ID est placé juste sous le code QR,
                    centré horizontalement.
                    {form.qr_x > 0 || form.qr_y > 0 ? (
                      <span className="block mt-0.5 text-blue-600 font-mono">
                        x = {Math.round(form.qr_x + form.qr_width / 2)} px &nbsp;|&nbsp;
                        y = {form.qr_y + form.qr_height + form.font_size + 2} px (baseline)
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {numField('font_size', 'Taille police (px)', 8)}
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Couleur du texte</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={form.text_color}
                        onChange={(e) => setForm(prev => ({ ...prev, text_color: e.target.value }))}
                        className="w-10 h-10 rounded-lg border border-gray-200 cursor-pointer"
                      />
                      <input
                        value={form.text_color}
                        onChange={(e) => setForm(prev => ({ ...prev, text_color: e.target.value }))}
                        className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-violet-400"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {error && (
                <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">{error}</div>
              )}

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 px-4 py-2.5 bg-violet-600 text-white rounded-xl text-sm font-semibold hover:bg-violet-700 transition-colors disabled:opacity-60"
                >
                  {submitting ? 'Enregistrement...' : editingTemplate ? 'Mettre à jour' : 'Créer le template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Prévisualisation */}
      {previewTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setPreviewTemplate(null)}>
          <div className="relative max-w-2xl w-full" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setPreviewTemplate(null)} className="absolute -top-10 right-0 text-white/70 hover:text-white transition-colors">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
            {previewTemplate.file_url && (
              <img src={previewTemplate.file_url} alt={previewTemplate.name} className="w-full rounded-xl shadow-2xl object-contain max-h-[80vh]" />
            )}
            <p className="text-center text-white/80 text-sm mt-3">{previewTemplate.name}</p>
          </div>
        </div>
      )}

      {/* Modal Confirmation Suppression */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
            </div>
            <h3 className="text-center font-semibold text-gray-900 mb-2">Supprimer le template ?</h3>
            <p className="text-center text-sm text-gray-500 mb-6">
              Le template <strong>{deleteConfirm.name}</strong> sera supprimé définitivement.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteConfirm(null)} className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">
                Annuler
              </button>
              <button onClick={handleDelete} className="flex-1 px-4 py-2.5 bg-red-500 text-white rounded-xl text-sm font-semibold hover:bg-red-600 transition-colors">
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
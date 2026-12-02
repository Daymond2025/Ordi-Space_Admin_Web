/**
 * Recruteurs & QR Commerces — service repris de l'admin Daymond
 * (lib/api/qr-commerces.ts) : mêmes méthodes et mêmes formes de réponse
 * ({ data, meta } / { data }), au-dessus de l'API Ordi'Space (/admin/qr/*).
 * Les erreurs gardent la forme axios attendue par les écrans repris
 * (err.response.data.message). « Agent » = Recruteur, « seller » = commerçant.
 */
import { ApiRequestError, apiFetchAvecMeta } from "@/lib/api";

const STOCKAGE_SESSION = "ordispace.admin.session";

const E = {
  QR_TEMPLATES: "/admin/qr/templates",
  QR_BATCHES: "/admin/qr/batches",
  QR_CODES: "/admin/qr/codes",
  QR_CODES_STATS: "/admin/qr/codes/stats",
  QR_AGENTS: "/admin/qr/agents",
  QR_AGENTS_STATS: "/admin/qr/agents/stats",
  QR_COMMERCES: "/admin/qr/commerces",
  QR_COMMERCES_STATS: "/admin/qr/commerces/stats",
  QR_AGENT_WITHDRAWALS: "/admin/qr/agent-withdrawals",
};

function jeton(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const brut = localStorage.getItem(STOCKAGE_SESSION);
    return brut ? ((JSON.parse(brut) as { token?: string }).token ?? undefined) : undefined;
  } catch {
    return undefined;
  }
}

type Options = { method?: string; body?: unknown; params?: Record<string, string | number | undefined> };

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- forme libre : chaque méthode du service annonce son type de retour
async function appel(chemin: string, options: Options = {}): Promise<any> {
  const recherche = new URLSearchParams();
  Object.entries(options.params ?? {}).forEach(([cle, valeur]) => {
    if (valeur !== undefined && valeur !== "") recherche.set(cle, String(valeur));
  });
  const url = recherche.toString() ? `${chemin}?${recherche}` : chemin;

  try {
    const { data, meta } = await apiFetchAvecMeta<unknown>(url, { method: options.method, body: options.body, token: jeton() });
    return Object.keys(meta ?? {}).length ? { data, meta } : { data };
  } catch (e) {
    if (e instanceof ApiRequestError) {
      throw { response: { status: e.status, data: { message: e.message, errors: e.fields } } };
    }
    throw e;
  }
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface QrTemplate {
  id: number;
  name: string;
  file_path: string;
  file_url: string;
  qr_x: number;
  qr_y: number;
  qr_width: number;
  qr_height: number;
  text_x: number;
  text_y: number;
  font_size: number;
  text_color: string;
  is_active: boolean;
  batches_count?: number;
  created_at: string;
  created_at_fr?: string;
}

export interface QrBatch {
  id: number;
  template_id: number;
  template?: QrTemplate;
  quantity: number;
  prefix: string;
  status: 'pending' | 'processing' | 'done' | 'failed';
  zip_path: string | null;
  zip_url: string | null;
  generated_count: number;
  error_message: string | null;
  created_at: string;
  created_at_fr?: string;
}

export interface QrCode {
  id: number;
  batch_id: number;
  qr_identifier: string;
  status: 'non_configure' | 'configure' | 'actif' | 'desactive';
  seller_id: number | null;
  seller?: { id: number; first_name: string; last_name: string; nom_boutique?: string } | null;
  agent_id: number | null;
  agent?: { id: number; name: string; phone: string } | null;
  affiliate_link: string | null;
  scan_count: number;
  public_url: string;
  created_at: string;
  created_at_fr?: string;
}

export interface AgentTerrain {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  city: string | null;
  status: 'active' | 'suspended';
  commerces_count?: number;
  wallet?: {
    instant_balance: number;
    weekly_balance: number;
    total_earned: number;
  };
  current_week?: {
    total_commerces: number;
    payment_amount: number;
    status: string;
  } | null;
  created_at: string;
  created_at_fr?: string;
}

export interface Commerce {
  id: number;
  agent_id: number;
  agent?: { id: number; name: string; phone: string } | null;
  qr_code_id: number;
  qr_code?: { id: number; qr_identifier: string; scan_count: number } | null;
  seller_id: number;
  seller?: { id: number; first_name: string; last_name: string; nom_boutique?: string } | null;
  name: string;
  manager_name: string;
  phone: string;
  activity: string;
  status: 'actif' | 'inactif' | 'suspendu';
  scan_count?: number;
  latitude?: number | null;
  longitude?: number | null;
  photos?: { id: number; type: 'facade' | 'interior'; file_path: string; url: string }[];
  created_at: string;
  created_at_fr?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export interface QrCodeStats {
  total: number;
  non_configure: number;
  configure: number;
  actif: number;
  desactive: number;
  total_scans: number;
}

export interface AgentStats {
  total: number;
  active: number;
  suspended: number;
  total_commerces: number;
  total_paid: number;
}

export interface CommerceStats {
  total: number;
  actif: number;
  inactif: number;
  suspendu: number;
  total_scans: number;
}

export interface AgentWithdrawal {
  id: number;
  amount: number;
  method: string;
  details: string;
  reference: string | null;
  status: 'enattente' | 'valide' | 'refuse' | 'annule';
  remarque: string | null;
  date: string;
  agent?: {
    id: number;
    name: string;
    phone: string;
    email: string | null;
    city: string | null;
  };
  admin?: {
    id: number;
    first_name: string;
    last_name: string;
  } | null;
}

export interface QrBatchStatus {
  id: number;
  status: 'pending' | 'processing' | 'done' | 'failed';
  generated_count: number;
  quantity: number;
  zip_url: string | null;
  error_message: string | null;
  progress_pct: number;
}

export interface QrTemplateFormData {
  name: string;
  qr_x: number;
  qr_y: number;
  qr_width: number;
  qr_height: number;
  text_x: number;
  text_y: number;
  font_size: number;
  text_color: string;
  image?: File;
  default_format?: string;
}

export interface QrBatchFormData {
  template_id: number;
  quantity: number;
  prefix: string;
}

// ─── Service ──────────────────────────────────────────────────────────────────

class QrCommercesService {
  // ── Templates ───────────────────────────────────────────────────────────────

  async getTemplates(params?: { page?: number; search?: string }): Promise<PaginatedResponse<QrTemplate>> {
    return appel(E.QR_TEMPLATES, { params });
  }

  async getTemplate(id: number): Promise<{ data: QrTemplate }> {
    return appel(`${E.QR_TEMPLATES}/${id}`);
  }

  async createTemplate(data: QrTemplateFormData): Promise<{ data: QrTemplate }> {
    const form = new FormData();
    Object.entries(data).forEach(([key, val]) => {
      if (val !== undefined && val !== null) {
        form.append(key, val instanceof File ? val : String(val));
      }
    });
    return appel(E.QR_TEMPLATES, { method: 'POST', body: form });
  }

  async updateTemplate(id: number, data: Partial<QrTemplateFormData>): Promise<{ data: QrTemplate }> {
    const form = new FormData();
    Object.entries(data).forEach(([key, val]) => {
      if (val !== undefined && val !== null) {
        form.append(key, val instanceof File ? val : String(val));
      }
    });
    return appel(`${E.QR_TEMPLATES}/${id}`, { method: 'POST', body: form });
  }

  async deleteTemplate(id: number): Promise<void> {
    await appel(`${E.QR_TEMPLATES}/${id}`, { method: 'DELETE' });
  }

  // ── Batches ──────────────────────────────────────────────────────────────────

  async getBatches(params?: { page?: number; status?: string }): Promise<PaginatedResponse<QrBatch>> {
    return appel(E.QR_BATCHES, { params });
  }

  async getBatch(id: number): Promise<{ data: QrBatch }> {
    return appel(`${E.QR_BATCHES}/${id}`);
  }

  async createBatch(data: QrBatchFormData): Promise<{ data: QrBatch }> {
    return appel(E.QR_BATCHES, { method: 'POST', body: data });
  }

  async getBatchStatus(id: number): Promise<{ data: QrBatchStatus }> {
    return appel(`${E.QR_BATCHES}/${id}/status`);
  }

  // ── QR Codes ─────────────────────────────────────────────────────────────────

  async getCodes(params?: { page?: number; status?: string; batch_id?: number; search?: string }): Promise<PaginatedResponse<QrCode>> {
    return appel(E.QR_CODES, { params });
  }

  async getCodeStats(): Promise<{ data: QrCodeStats }> {
    return appel(E.QR_CODES_STATS);
  }

  async getCode(id: number): Promise<{ data: QrCode }> {
    return appel(`${E.QR_CODES}/${id}`);
  }

  async toggleCodeStatus(id: number): Promise<{ data: QrCode }> {
    return appel(`${E.QR_CODES}/${id}/toggle`, { method: 'POST' });
  }

  // ── Agents Terrain ────────────────────────────────────────────────────────────

  async getAgents(params?: { page?: number; status?: string; search?: string }): Promise<PaginatedResponse<AgentTerrain>> {
    return appel(E.QR_AGENTS, { params });
  }

  async getAgentStats(): Promise<{ data: AgentStats }> {
    return appel(E.QR_AGENTS_STATS);
  }

  async getAgent(id: number): Promise<{ data: AgentTerrain }> {
    return appel(`${E.QR_AGENTS}/${id}`);
  }

  async toggleAgentStatus(id: number): Promise<{ data: AgentTerrain }> {
    return appel(`${E.QR_AGENTS}/${id}/toggle`, { method: 'POST' });
  }

  // ── Commerces ─────────────────────────────────────────────────────────────────

  async getCommerces(params?: { page?: number; status?: string; search?: string; agent_id?: number }): Promise<PaginatedResponse<Commerce>> {
    return appel(E.QR_COMMERCES, { params });
  }

  async getCommerceStats(): Promise<{ data: CommerceStats }> {
    return appel(E.QR_COMMERCES_STATS);
  }

  async getCommerce(id: number): Promise<{ data: Commerce }> {
    return appel(`${E.QR_COMMERCES}/${id}`);
  }

  async toggleCommerceStatus(id: number): Promise<{ data: Commerce }> {
    return appel(`${E.QR_COMMERCES}/${id}/toggle`, { method: 'POST' });
  }

  // ── Retraits Agents ───────────────────────────────────────────────────────────

  async getAgentWithdrawals(params?: { page?: number; status?: string; agent_id?: number }): Promise<PaginatedResponse<AgentWithdrawal>> {
    return appel(E.QR_AGENT_WITHDRAWALS, { params });
  }

  async validateAgentWithdrawal(id: number, reference: string): Promise<{ data: AgentWithdrawal }> {
    return appel(`${E.QR_AGENT_WITHDRAWALS}/${id}/valider`, { method: 'PUT', body: { reference } });
  }

  async refuseAgentWithdrawal(id: number, remarque: string): Promise<{ data: AgentWithdrawal }> {
    return appel(`${E.QR_AGENT_WITHDRAWALS}/${id}/refuser`, { method: 'PUT', body: { remarque } });
  }
}

export const qrCommercesService = new QrCommercesService();
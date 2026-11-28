"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { ArrowLeft, Download, ExternalLink, FilePlus2, LogOut, Search } from "lucide-react"
import * as api from "@/lib/certificates-api"
import "./panel.css"

const today = () => {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date())
  const value = Object.fromEntries(parts.map(p => [p.type, p.value]))
  return `${value.year}-${value.month}-${value.day}`
}
const emptyCertificate = () => ({ certificate_number: "", certificate_type: "", issued_on: today(), expires_on: "", notes: "" })
const message = (error: unknown) => error instanceof Error ? error.message : "Ocurrió un error. Intenta de nuevo."
const status = (certificate: api.Certificate) => certificate.archived_at ? "Archivado" : certificate.expires_on && certificate.expires_on < today() ? "Vencido" : "Vigente"

export default function Panel() {
  const [profile, setProfile] = useState<api.Profile | null>(null)
  const [people, setPeople] = useState<api.Profile[]>([])
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState("")
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<api.Client[]>([])
  const [client, setClient] = useState<api.Client | null>(null)
  const [history, setHistory] = useState<api.Certificate[]>([])
  const [mode, setMode] = useState<"home" | "new" | "history">("home")
  const [step, setStep] = useState(1)
  const [kind, setKind] = useState<"existing" | "new">("existing")
  const [newClient, setNewClient] = useState({ full_name: "", document_number: "", phone: "" })
  const [duplicate, setDuplicate] = useState<api.Client | null>(null)
  const [certificate, setCertificate] = useState(emptyCertificate)
  const [file, setFile] = useState<File | null>(null)
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [typeFilter, setTypeFilter] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [editingClient, setEditingClient] = useState(false)
  const [editingCertificate, setEditingCertificate] = useState<string | null>(null)

  const loadClients = useCallback(async (term: string) => {
    try { setResults(await api.searchClients(term)) } catch (error) { setNotice(message(error)) }
  }, [])

  useEffect(() => {
    if (!api.configured()) { setLoading(false); return }
    api.currentProfile().then(setProfile).catch(error => setNotice(message(error))).finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!profile) return
    api.profiles().then(setPeople).catch(error => setNotice(message(error)))
    const timer = setTimeout(() => { void loadClients(query) }, 250)
    return () => clearTimeout(timer)
  }, [query, profile, loadClients])

  useEffect(() => {
    if (!profile || kind !== "new" || api.normalizeDocument(newClient.document_number).length < 5) { setDuplicate(null); return }
    const timer = setTimeout(() => {
      api.findDocument(newClient.document_number).then(setDuplicate).catch(error => setNotice(message(error)))
    }, 300)
    return () => clearTimeout(timer)
  }, [newClient.document_number, kind, profile])

  const openClient = async (selected: api.Client) => {
    setClient(selected)
    setNewClient({ full_name: selected.full_name, document_number: selected.document_number, phone: selected.phone })
    setMode("history")
    setNotice("")
    try { setHistory(await api.certificates(selected.id)) } catch (error) { setNotice(message(error)) }
  }

  const start = (selected?: api.Client) => {
    setClient(selected || null)
    setKind("existing")
    setStep(selected ? 2 : 1)
    setCertificate(emptyCertificate())
    setFile(null)
    setDuplicate(null)
    setMode("new")
    setNotice("")
  }

  const validateFile = async (selected: File | null) => {
    if (!selected) return "Selecciona un archivo PDF."
    if (selected.size > 20 * 1024 * 1024) return "El PDF no puede superar 20 MB."
    if (selected.type !== "application/pdf" || await selected.slice(0, 5).text() !== "%PDF-") return "Selecciona un PDF válido."
    return ""
  }

  const next = async () => {
    setNotice("")
    if (step === 1) {
      if (kind === "existing") {
        if (!client) { setNotice("Selecciona un cliente."); return }
      } else {
        if (newClient.full_name.trim().length < 3 || api.normalizeDocument(newClient.document_number).length < 5 || newClient.phone.replace(/\D/g, "").length < 7) {
          setNotice("Completa nombre, cédula y celular válidos."); return
        }
        const found = await api.findDocument(newClient.document_number).catch(error => { setNotice(message(error)); return undefined })
        if (found === undefined) return
        if (found) { setDuplicate(found); setNotice("La cédula ya está registrada. Selecciona ese cliente."); return }
      }
    }
    if (step === 2) {
      if (!certificate.certificate_number.trim() || !certificate.certificate_type.trim() || !certificate.issued_on || (certificate.expires_on && certificate.expires_on < certificate.issued_on)) {
        setNotice("Revisa número, tipo y fechas del certificado."); return
      }
      const error = await validateFile(file)
      if (error) { setNotice(error); return }
    }
    setStep(step + 1)
  }

  const confirm = async () => {
    if (!profile || profile.role !== "admin" || !file) return
    setBusy(true)
    setNotice("")
    try {
      const fileError = await validateFile(file)
      if (fileError) throw new Error(fileError)
      let selected = client
      if (!selected) {
        selected = await api.findDocument(newClient.document_number)
        if (selected) {
          setDuplicate(selected)
          setStep(1)
          setNotice("La cédula ya está registrada. Selecciona ese cliente para continuar.")
          return
        }
        if (!selected) {
          try { selected = await api.createClient(newClient) }
          catch (error) {
            if ((error as { code?: string }).code !== "23505") throw error
            selected = await api.findDocument(newClient.document_number)
            if (!selected) throw error
            setDuplicate(selected)
            setStep(1)
            setNotice("Otro administrador registró esta cédula. Selecciona el cliente existente.")
            return
          }
        }
      }
      await api.createCertificate(selected.id, { ...certificate, expires_on: certificate.expires_on || null, notes: certificate.notes || null }, file)
      await openClient(selected)
      await loadClients(query)
      setNotice("Certificado registrado correctamente. Puedes agregar otro a este cliente.")
    } catch (error) { setNotice(message(error)) } finally { setBusy(false) }
  }

  const saveClient = async () => {
    if (!client) return
    setBusy(true)
    try {
      await api.updateClient(client.id, newClient)
      const updated = { ...client, ...newClient }
      setClient(updated)
      setEditingClient(false)
      await loadClients(query)
      setNotice("Datos del cliente actualizados.")
    } catch (error) { setNotice(message(error)) } finally { setBusy(false) }
  }

  const saveCertificate = async (item: api.Certificate, archived: string | null = item.archived_at) => {
    setBusy(true)
    try {
      await api.updateCertificate(item.id, { ...certificate, expires_on: certificate.expires_on || null, notes: certificate.notes || null, archived_at: archived })
      setHistory(await api.certificates(item.client_id))
      setEditingCertificate(null)
      setNotice("Certificado actualizado.")
    } catch (error) { setNotice(message(error)) } finally { setBusy(false) }
  }

  const visibleHistory = useMemo(() => history.filter(item =>
    (!from || item.issued_on >= from) && (!to || item.issued_on <= to) &&
    (!typeFilter || item.certificate_type === typeFilter) && (!statusFilter || status(item) === statusFilter)
  ), [history, from, to, typeFilter, statusFilter])

  if (loading) return <main className="cn-shell"><p>Cargando…</p></main>
  if (!api.configured()) return <main className="cn-shell"><div className="cn-card"><h1>Panel pendiente de conexión</h1><p>Configura NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY en Vercel.</p></div></main>

  if (!profile) return <main className="cn-shell cn-login"><form className="cn-card" onSubmit={async event => {
    event.preventDefault(); setBusy(true); setNotice("")
    try { setProfile(await api.signIn(username, password)) } catch (error) { setNotice(message(error)) } finally { setBusy(false) }
  }}>
    <img src="/images/certificar-20norte-20logo.png" alt="Certificar Norte" className="cn-logo" />
    <p className="cn-eyebrow">Acceso institucional</p><h1>Certificados</h1>
    <label>Usuario<input type="text" autoComplete="username" required value={username} onChange={event => setUsername(event.target.value)} placeholder="admin, indumil o sanidad" /></label>
    <label>Contraseña<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} /></label>
    {notice && <p className="cn-notice" role="alert">{notice}</p>}
    <button className="cn-primary" disabled={busy}>Ingresar</button>
  </form></main>

  return <main className="cn-shell">
    <header className="cn-header"><div className="cn-brand"><img src="/images/certificar-20norte-20logo.png" alt="Certificar Norte" /><span>Gestión de certificados</span></div><div className="cn-user"><span>{profile.display_name} · {profile.role === "admin" ? "Administración" : profile.role.toUpperCase()}</span><button className="cn-quiet" onClick={() => { api.signOut(); setProfile(null); setMode("home") }}><LogOut size={17} /> Salir</button></div></header>
    <div className="cn-content">
      <div className="cn-topline"><div><p className="cn-eyebrow">Certificar Norte / {mode === "home" ? "Clientes" : mode === "new" ? "Nuevo certificado" : "Ficha de cliente"}</p><h1>{mode === "home" ? "Clientes y certificados" : mode === "new" ? "Agregar certificado" : client?.full_name}</h1></div>{mode !== "home" && <button className="cn-quiet" onClick={() => { setMode(mode === "new" && client ? "history" : "home"); setNotice("") }}><ArrowLeft size={17} /> Volver</button>}</div>
      {notice && <p className="cn-notice" role="status">{notice}</p>}

      {mode === "home" && <><div className="cn-actions"><label className="cn-search"><Search size={19} /><input aria-label="Buscar por nombre o cédula" placeholder="Buscar por nombre completo o cédula" value={query} onChange={event => setQuery(event.target.value)} /></label>{profile.role === "admin" && <button className="cn-primary" onClick={() => start()}><FilePlus2 size={18} /> Agregar certificado</button>}</div><div className="cn-card cn-list"><h2>Clientes</h2>{results.length ? results.map(item => <button className="cn-row" key={item.id} onClick={() => void openClient(item)}><span><strong>{item.full_name}</strong><small>CC {item.document_number} · {item.phone}</small></span><span>{item.cn_certificates?.[0]?.count ?? 0} certificados →</span></button>) : <p className="cn-empty">No hay clientes que coincidan.</p>}</div></>}

      {mode === "new" && <div className="cn-card cn-form"><div className="cn-steps"><span className={step >= 1 ? "active" : ""}>1. Cliente</span><span className={step >= 2 ? "active" : ""}>2. Certificado</span><span className={step >= 3 ? "active" : ""}>3. Confirmar</span></div>
        {step === 1 && <><h2>Seleccionar cliente</h2><div className="cn-choice"><button className={kind === "existing" ? "selected" : ""} onClick={() => { setKind("existing"); setClient(null) }}>Cliente existente</button><button className={kind === "new" ? "selected" : ""} onClick={() => { setKind("new"); setClient(null) }}>Cliente nuevo</button></div>
          {kind === "existing" ? <><label>Nombre completo o cédula<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Escribe para buscar" /></label><div className="cn-results">{results.map(item => <button key={item.id} className={client?.id === item.id ? "cn-result selected" : "cn-result"} onClick={() => setClient(item)}><strong>{item.full_name}</strong><small>CC {item.document_number} · {item.phone} · {item.cn_certificates?.[0]?.count ?? 0} certificados</small></button>)}</div></> : <><div className="cn-grid"><label>Nombre completo<input required value={newClient.full_name} onChange={event => setNewClient({ ...newClient, full_name: event.target.value })} /></label><label>Número de cédula<input required inputMode="numeric" value={newClient.document_number} onChange={event => setNewClient({ ...newClient, document_number: event.target.value })} /></label><label>Número de celular<input required type="tel" value={newClient.phone} onChange={event => setNewClient({ ...newClient, phone: event.target.value })} /></label></div>{duplicate && <div className="cn-duplicate" role="alert">Esta cédula ya pertenece a <strong>{duplicate.full_name}</strong>. <button onClick={() => { setClient(duplicate); setKind("existing"); setStep(2); setNotice("") }}>Seleccionar cliente existente</button></div>}</>}
        </>}
        {step === 2 && <><h2>Registrar certificado</h2><p className="cn-muted">Cliente: {client?.full_name || newClient.full_name}</p><div className="cn-grid"><label>Número de certificado<input required value={certificate.certificate_number} onChange={event => setCertificate({ ...certificate, certificate_number: event.target.value })} /></label><label>Tipo de certificado<input required value={certificate.certificate_type} onChange={event => setCertificate({ ...certificate, certificate_type: event.target.value })} /></label><label>Fecha de emisión<input required type="date" value={certificate.issued_on} onChange={event => setCertificate({ ...certificate, issued_on: event.target.value })} /></label><label>Fecha de vencimiento <small>Opcional</small><input type="date" min={certificate.issued_on} value={certificate.expires_on} onChange={event => setCertificate({ ...certificate, expires_on: event.target.value })} /></label></div><label>Observaciones <small>Opcional</small><textarea maxLength={2000} value={certificate.notes} onChange={event => setCertificate({ ...certificate, notes: event.target.value })} /></label><label>Archivo PDF · máximo 20 MB<input type="file" accept="application/pdf,.pdf" onChange={event => setFile(event.target.files?.[0] || null)} /></label></>}
        {step === 3 && <><h2>Revisar y confirmar</h2><div className="cn-summary"><div><h3>Cliente</h3><p>{client?.full_name || newClient.full_name}</p><p>CC {client?.document_number || newClient.document_number}</p><p>{client?.phone || newClient.phone}</p></div><div><h3>Certificado</h3><p>#{certificate.certificate_number}</p><p>{certificate.certificate_type}</p><p>Emisión: {certificate.issued_on}</p><p>Vencimiento: {certificate.expires_on || "Sin fecha"}</p><p>PDF: {file?.name}</p>{certificate.notes && <p>{certificate.notes}</p>}</div></div></>}
        <div className="cn-form-actions">{step > 1 && <button className="cn-secondary" onClick={() => setStep(step - 1)} disabled={busy}>Anterior</button>}{step < 3 ? <button className="cn-primary" onClick={() => void next()}>Continuar</button> : <button className="cn-primary" onClick={() => void confirm()} disabled={busy}>{busy ? "Guardando…" : "Confirmar y registrar"}</button>}</div>
      </div>}

      {mode === "history" && client && <><div className="cn-card cn-client"><div><p className="cn-eyebrow">Ficha del cliente</p>{editingClient ? <div className="cn-grid"><label>Nombre completo<input value={newClient.full_name} onChange={event => setNewClient({ ...newClient, full_name: event.target.value })} /></label><label>Cédula<input value={newClient.document_number} onChange={event => setNewClient({ ...newClient, document_number: event.target.value })} /></label><label>Celular<input value={newClient.phone} onChange={event => setNewClient({ ...newClient, phone: event.target.value })} /></label><div className="cn-inline"><button className="cn-primary" disabled={busy} onClick={() => void saveClient()}>Guardar</button><button className="cn-secondary" onClick={() => setEditingClient(false)}>Cancelar</button></div></div> : <><h2>{client.full_name}</h2><p>CC {client.document_number} · {client.phone}</p></>}</div><div className="cn-inline">{profile.role === "admin" && !editingClient && <><button className="cn-secondary" onClick={() => setEditingClient(true)}>Editar cliente</button><button className="cn-primary" onClick={() => start(client)}><FilePlus2 size={17} /> Agregar otro certificado</button></>}</div></div>
        <div className="cn-card"><h2>Historial de certificados <small>({history.length})</small></h2><div className="cn-filters"><label>Desde<input type="date" value={from} onChange={event => setFrom(event.target.value)} /></label><label>Hasta<input type="date" value={to} onChange={event => setTo(event.target.value)} /></label><label>Tipo<select value={typeFilter} onChange={event => setTypeFilter(event.target.value)}><option value="">Todos</option>{[...new Set(history.map(item => item.certificate_type))].map(type => <option key={type}>{type}</option>)}</select></label><label>Estado<select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="">Todos</option><option>Vigente</option><option>Vencido</option><option>Archivado</option></select></label></div>
          {visibleHistory.length ? visibleHistory.map(item => <article className="cn-certificate" key={item.id}><div className="cn-certificate-main"><span className={`cn-badge ${status(item).toLowerCase()}`}>{status(item)}</span><h3>{item.certificate_type} <small>#{item.certificate_number}</small></h3><p>Emitido el {item.issued_on} · Vence: {item.expires_on || "Sin vencimiento"}</p><p>Registrado: {new Date(item.created_at).toLocaleString("es-CO", { timeZone: "America/Bogota" })} · Responsable: {people.find(person => person.id === item.created_by)?.display_name || "Administrador"}</p>{item.notes && <p>{item.notes}</p>}</div><div className="cn-inline"><button className="cn-secondary" onClick={() => void api.downloadCertificate(item.file_path, `${item.certificate_number}.pdf`, true).catch(error => setNotice(message(error)))}><ExternalLink size={16} /> Abrir</button><button className="cn-secondary" onClick={() => void api.downloadCertificate(item.file_path, `${item.certificate_number}.pdf`).catch(error => setNotice(message(error)))}><Download size={16} /> Descargar</button>{profile.role === "admin" && <button className="cn-quiet" onClick={() => { setEditingCertificate(editingCertificate === item.id ? null : item.id); setCertificate({ certificate_number: item.certificate_number, certificate_type: item.certificate_type, issued_on: item.issued_on, expires_on: item.expires_on || "", notes: item.notes || "" }) }}>Editar</button>}</div>{editingCertificate === item.id && <div className="cn-edit"><div className="cn-grid"><label>Número<input value={certificate.certificate_number} onChange={event => setCertificate({ ...certificate, certificate_number: event.target.value })} /></label><label>Tipo<input value={certificate.certificate_type} onChange={event => setCertificate({ ...certificate, certificate_type: event.target.value })} /></label><label>Emisión<input type="date" value={certificate.issued_on} onChange={event => setCertificate({ ...certificate, issued_on: event.target.value })} /></label><label>Vencimiento<input type="date" value={certificate.expires_on} onChange={event => setCertificate({ ...certificate, expires_on: event.target.value })} /></label></div><label>Observaciones<textarea maxLength={2000} value={certificate.notes} onChange={event => setCertificate({ ...certificate, notes: event.target.value })} /></label><div className="cn-inline"><button className="cn-primary" disabled={busy} onClick={() => void saveCertificate(item)}>Guardar cambios</button><button className="cn-secondary" disabled={busy} onClick={() => void saveCertificate(item, item.archived_at ? null : new Date().toISOString())}>{item.archived_at ? "Restaurar" : "Archivar"}</button></div></div>}</article>) : <p className="cn-empty">No hay certificados para estos filtros.</p>}
        </div></>}
    </div>
  </main>
}

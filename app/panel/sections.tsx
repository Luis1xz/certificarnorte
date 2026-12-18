"use client"

import { useEffect, useState } from "react"
import * as api from "@/lib/certificates-api"
import { validity } from "@/lib/certificate-dates"

const errorText = (error: unknown) => error instanceof Error ? error.message : "No se pudo completar la operación."
const dateTime = (date: string) => new Date(date).toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "short" })
const carryName = (carry: api.CarryType | null) => carry === "porte_civil" ? "Porte civil" : carry === "seguridad_privada" ? "Seguridad privada" : "Pendiente"

export function Dashboard({ notice }: { notice: (value: string) => void }) {
  const [data, setData] = useState<api.Summary | null>(null)
  useEffect(() => { void api.summary().then(setData).catch(error => notice(errorText(error))) }, [notice])
  if (!data) return <p>Cargando estadísticas…</p>
  const values = [["Clientes", data.clients], ["Certificados", data.certificates], ["Vigentes", data.current], ["Próximos a vencer", data.soon], ["Vencidos", data.expired], ["APTO", data.apt], ["NO APTO", data.unfit], ["Porte civil", data.civil], ["Seguridad privada", data.private], ["Registrados este mes", data.month]] as const
  return <><div className="cn-stats">{values.map(([name, value]) => <div className="cn-card cn-stat" key={name}><small>{name}</small><strong>{value}</strong></div>)}</div><div className="cn-card"><h2>Certificados registrados por mes</h2><div className="cn-month-chart">{data.months?.map(item => <div key={item.month}><strong>{item.count}</strong><div className="cn-chart-column"><i style={{ height: `${Math.max(3, item.count / Math.max(1, ...data.months.map(m => m.count)) * 100)}%` }} /></div><span>{item.month}</span></div>)}</div><h2>Distribución por tipo de porte</h2><div className="cn-chart"><span>Porte civil</span><div><i style={{ width: `${data.civil / Math.max(1, data.civil + data.private) * 100}%` }} /></div><b>{data.civil}</b><span>Seguridad privada</span><div><i style={{ width: `${data.private / Math.max(1, data.civil + data.private) * 100}%` }} /></div><b>{data.private}</b></div><h2>Resultados de aptitud</h2><div className="cn-chart"><span>APTO</span><div><i style={{ width: `${data.apt / Math.max(1, data.apt + data.unfit) * 100}%` }} /></div><b>{data.apt}</b><span>NO APTO</span><div><i className="red" style={{ width: `${data.unfit / Math.max(1, data.apt + data.unfit) * 100}%` }} /></div><b>{data.unfit}</b></div></div><div className="cn-card"><h2>Registros recientes</h2>{data.recent.map(item => <p key={item.id}>#{item.certificate_number} · {item.cn_clients?.full_name} · {dateTime(item.created_at)}</p>)}{!data.recent.length && <p className="cn-empty">Aún no hay certificados registrados.</p>}</div></>
}

function MobileRecordCards({ rows, admin, onClient }: { rows: api.Certificate[]; admin: boolean; onClient: (client: api.Client) => void }) {
  return <div className="cn-mobile-records">{rows.map(item => <article className="cn-mobile-record" key={item.id}>
    <div className="cn-mobile-record-head"><strong>#{item.certificate_number}</strong><span className="cn-badge">{validity(item.expires_on, !!item.archived_at)}</span></div>
    <h3>{item.cn_clients?.full_name}</h3>
    <p>CC {item.cn_clients?.document_number} · {item.cn_clients?.phone}</p>
    <p>{carryName(item.carry_type)} · {item.aptitude_result || "Resultado pendiente"}</p>
    <p>Emisión: {item.issued_on} · Vencimiento: {item.expires_on || "Pendiente"}</p>
    <div className="cn-mobile-record-actions">
      <a className="cn-secondary" href={api.certificateFileUrl(item.file_path, "open")} target="_blank" rel="noopener noreferrer">Abrir PDF</a>
      <a className="cn-secondary" href={api.certificateFileUrl(item.file_path, "download")} target="_blank" rel="noopener noreferrer">Descargar PDF</a>
      {admin && item.cn_clients && <button className="cn-quiet" onClick={() => onClient({ ...item.cn_clients!, id: item.client_id })}>Gestionar cliente</button>}
    </div>
  </article>)}</div>
}

const initialFilters = { q: "", number: "", carry: "", result: "", state: "", issuedFrom: "", issuedTo: "", expiryFrom: "", expiryTo: "", sort: "created_at.desc" }
export function Records({ admin, onClient, notice }: { admin: boolean; onClient: (client: api.Client) => void; notice: (value: string) => void }) {
  const [filters, setFilters] = useState(initialFilters)
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<api.Certificate[]>([])
  const [total, setTotal] = useState(0)
  const change = (name: keyof typeof filters, value: string) => { setFilters(old => ({ ...old, [name]: value })); setPage(1) }
  useEffect(() => {
    let active = true
    const timer = setTimeout(() => { void api.listCertificates(filters, page).then(result => { if (active) { setRows(result.items); setTotal(result.total) } }).catch(error => { if (active) notice(errorText(error)) }) }, 250)
    return () => { active = false; clearTimeout(timer) }
  }, [filters, page, notice])
  return <div className="cn-card"><div className="cn-filters cn-record-filters"><label>Nombre o cédula<input value={filters.q} onChange={e => change("q", e.target.value)} /></label><label>Número<input value={filters.number} onChange={e => change("number", e.target.value)} /></label><label>Tipo de porte<select value={filters.carry} onChange={e => change("carry", e.target.value)}><option value="">Todos</option><option value="porte_civil">Porte civil</option><option value="seguridad_privada">Seguridad privada</option></select></label><label>Resultado<select value={filters.result} onChange={e => change("result", e.target.value)}><option value="">Todos</option><option>APTO</option><option>NO APTO</option></select></label><label>Vigencia<select value={filters.state} onChange={e => change("state", e.target.value)}><option value="">Todas</option><option>Vigente</option><option>Próximo a vencer</option><option>Vencido</option></select></label><label>Emisión desde<input type="date" value={filters.issuedFrom} onChange={e => change("issuedFrom", e.target.value)} /></label><label>Emisión hasta<input type="date" value={filters.issuedTo} onChange={e => change("issuedTo", e.target.value)} /></label><label>Vencimiento desde<input type="date" value={filters.expiryFrom} onChange={e => change("expiryFrom", e.target.value)} /></label><label>Vencimiento hasta<input type="date" value={filters.expiryTo} onChange={e => change("expiryTo", e.target.value)} /></label><label>Orden<select value={filters.sort} onChange={e => change("sort", e.target.value)}><option value="created_at.desc">Registro reciente</option><option value="created_at.asc">Registro antiguo</option><option value="issued_on.desc">Emisión reciente</option><option value="issued_on.asc">Emisión antigua</option><option value="expires_on.asc">Próximo vencimiento</option></select></label></div><p className="cn-muted">{total} certificados</p><MobileRecordCards rows={rows} admin={admin} onClient={onClient} /><div className="cn-table-wrap cn-desktop-records"><table className="cn-table"><thead><tr>{["Número", "Registro", "Nombre", "Cédula", "Celular", "Tipo de porte", "Resultado", "Emisión", "Vencimiento", "Vigencia", "Acciones"].map(name => <th key={name}>{name}</th>)}</tr></thead><tbody>{rows.map(item => <tr key={item.id}><td>{item.certificate_number}</td><td>{dateTime(item.created_at)}</td><td>{item.cn_clients?.full_name}</td><td>{item.cn_clients?.document_number}</td><td>{item.cn_clients?.phone}</td><td>{carryName(item.carry_type)}</td><td><span className={`cn-badge ${item.aptitude_result === "NO APTO" ? "no-apto" : ""}`}>{item.aptitude_result || "Pendiente"}</span></td><td>{item.issued_on}</td><td>{item.expires_on || "Pendiente"}</td><td>{validity(item.expires_on, !!item.archived_at)}</td><td><div className="cn-inline"><a className="cn-secondary" href={api.certificateFileUrl(item.file_path, "open")} target="_blank" rel="noopener noreferrer">Abrir</a><a className="cn-secondary" href={api.certificateFileUrl(item.file_path, "download")} target="_blank" rel="noopener noreferrer">Descargar</a>{admin && item.cn_clients && <button className="cn-quiet" onClick={() => onClient({ ...item.cn_clients!, id: item.client_id })}>Gestionar</button>}</div></td></tr>)}</tbody></table></div>{!rows.length && <p className="cn-empty">No hay certificados para estos filtros.</p>}<div className="cn-pagination"><button className="cn-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button><span>Página {page} de {Math.max(1, Math.ceil(total / 20))}</span><button className="cn-secondary" disabled={page * 20 >= total} onClick={() => setPage(page + 1)}>Siguiente</button></div></div>
}

export function Settings({ notice }: { notice: (value: string) => void }) {
  const [accounts, setAccounts] = useState<api.Staff[]>([])
  const [busy, setBusy] = useState(false)
  const [reset, setReset] = useState("")
  const [password, setPassword] = useState("")
  useEffect(() => { void api.staff().then(setAccounts).catch(e => notice(errorText(e))) }, [notice])
  async function change(id: string, data: { is_active?: boolean; unlock?: boolean; password?: string }) {
    setBusy(true)
    try { await api.changeStaff(id, data); setAccounts(await api.staff()); setReset(""); setPassword(""); notice("Cuenta actualizada.") }
    catch (e) { notice(errorText(e)) } finally { setBusy(false) }
  }
  return <div className="cn-card"><h2>Cuentas institucionales</h2>{accounts.map(item => <div className="cn-account" key={item.id}><div><strong>{item.username}</strong> · {item.display_name} · {item.role}<p>Estado: {item.is_active ? "Activa" : "Inactiva"} · Último ingreso: {item.last_login_at ? dateTime(item.last_login_at) : "Nunca"} · Intentos fallidos: {item.failed_attempts}</p></div>{item.role !== "admin" && <div className="cn-inline"><button className="cn-secondary" disabled={busy} onClick={() => void change(item.id, { is_active: !item.is_active })}>{item.is_active ? "Desactivar" : "Activar"}</button><button className="cn-secondary" disabled={busy || !item.blocked_until} onClick={() => void change(item.id, { unlock: true })}>Desbloquear</button><button className="cn-secondary" onClick={() => setReset(reset === item.id ? "" : item.id)}>Restablecer contraseña</button></div>}{reset === item.id && <div className="cn-inline cn-reset"><label>Nueva contraseña<input type="password" minLength={12} maxLength={128} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></label><button className="cn-primary" disabled={busy || password.length < 12} onClick={() => void change(item.id, { password })}>Guardar</button></div>}</div>)}</div>
}

export function Audit({ people, notice }: { people: api.Profile[]; notice: (value: string) => void }) {
  const [logs, setLogs] = useState<api.Audit[]>([])
  useEffect(() => { void api.audit().then(setLogs).catch(e => notice(errorText(e))) }, [notice])
  return <div className="cn-card"><h2>Últimas operaciones</h2>{logs.map(item => <p className="cn-audit" key={item.id}>{dateTime(item.created_at)} · {people.find(person => person.id === item.actor_id)?.display_name || "Sistema"} · {item.action} · {item.entity} · {item.changed_fields.join(", ")}</p>)}{!logs.length && <p className="cn-empty">Sin operaciones registradas.</p>}</div>
}

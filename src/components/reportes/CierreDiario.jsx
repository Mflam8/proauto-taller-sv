import React,{useEffect,useRef,useState} from "react";
import DemoCierreProtegido from "./DemoCierreProtegido";
import {base44} from "@/api/base44Client";
import {localDay,nextDay,snapshot,storedDay,reportHtml,usd} from "./cierreDiario.mjs";
const LIMIT=500;
async function fetchDay(day){
  const scope={$gte:day,$lt:nextDay(day,2)};
  const [invoices,payments]=await Promise.all([
    base44.entities.Factura.filter({fecha_emision:scope},"fecha_emision",LIMIT),
    base44.entities.Pago.filter({fecha_pago:scope},"fecha_pago",LIMIT)
  ]);
  if (!Array.isArray(invoices)||!Array.isArray(payments)||invoices.length>=LIMIT||payments.length>=LIMIT)
    throw new Error("No fue posible verificar todos los movimientos.");
  const ids=[...new Set(payments.filter(p=>storedDay(p.fecha_pago)===day).map(p=>p.factura_id).filter(id=>id&&!invoices.some(f=>f.id===id)))];
  const linked=[];
  for(let i=0;i<ids.length;i+=50){
    const result=await base44.entities.Factura.filter({id:{$in:ids.slice(i,i+50)}},"fecha_emision",50);
    if(!Array.isArray(result)) throw new Error("No se pudieron verificar los folios.");
    linked.push(...result);
  }
  return snapshot(day,invoices,payments,linked);
}
export default function CierreDiario(){
  const [day,setDay]=useState(()=>localDay(Date.now()));
  const [online,setOnline]=useState(()=>navigator.onLine);
  const [busy,setBusy]=useState(false),[report,setReport]=useState(null),[error,setError]=useState("");
  const action=useRef(0),lock=useRef(false);
  useEffect(()=>{
    const update=()=>setOnline(navigator.onLine);
    window.addEventListener("online",update);window.addEventListener("offline",update);
    return ()=>{++action.current;window.removeEventListener("online",update);window.removeEventListener("offline",update);};
  },[]);
  async function generate(){
    if(lock.current||!navigator.onLine||!day)return;
    lock.current=true;const id=++action.current;setBusy(true);setError("");
    try{const r=await fetchDay(day);if(id===action.current)setReport(r);}
    catch{if(id===action.current)setError("No se pudo actualizar el cierre. No se generó un reporte nuevo. Volvé a intentar cuando haya conexión.");}
    finally{lock.current=false;if(id===action.current)setBusy(false);}
  }
  const r=report?.day===day ? report:null;
  const name=r?"PROAUTO-cierre-"+r.day+".html":"";
  const canExport=Boolean(r&&!busy);
  const file=()=>new File([reportHtml(r)],name,{type:"text/html"});
  function download(){
    if(!canExport)return;
    const url=URL.createObjectURL(file());
    const anchor=document.createElement("a");anchor.href=url;anchor.download=name;
    document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);
  }
  async function share(){
    if(!canExport)return;
    const f=file();
    if(!navigator.canShare?.({files:[f]})){download();return;}
    try{await navigator.share({files:[f],title:"PROAUTO · Cierre diario",text:"Copia para revisión"});}
    catch(e){if(e.name!=="AbortError")download();}
  }
  return <><DemoCierreProtegido/><section aria-labelledby="cierre-diario" className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div className="bg-slate-950 px-5 py-5 text-white">
      <p className="text-xs font-semibold uppercase tracking-widest text-red-300">PROAUTO · Caja</p>
      <h2 id="cierre-diario" className="mt-1 text-2xl font-bold">Cierre diario</h2>
      <p className="mt-1 text-sm text-slate-300">Ventas y cobros del día, separados. Horario de El Salvador.</p>
    </div>
    <div className="p-5">
      <div className="flex flex-wrap items-end gap-3">
        <label className="w-full text-sm font-medium sm:w-auto">Fecha del cierre
          <input type="date" className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 p-2" value={day} max={localDay(Date.now())} disabled={busy} onChange={e=>{setDay(e.target.value);setError("");}} />
        </label>
        <button className="min-h-11 w-full rounded-lg bg-red-700 px-4 font-semibold text-white disabled:opacity-50 sm:w-auto" onClick={generate} disabled={!online||busy||!day||day>localDay(Date.now())}>{busy?"Consultando…":r?"Actualizar cierre":"Ver cierre del día"}</button>
      </div>
      {!online && <p role="status" className="mt-4 rounded-lg bg-amber-100 p-3 text-sm">Sin internet. No podés consultar movimientos nuevos. Si ya descargaste un cierre, se puede abrir sin conexión.</p>}
      {error&&<p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-900">{error}</p>}
      {r&&<div className="mt-4" aria-live="polite">
        <p className="text-sm text-slate-600">{!online||error?"Última copia consultada: ":"Datos consultados: "}{new Date(r.at).toLocaleString("es-SV",{timeZone:"America/El_Salvador",dateStyle:"medium",timeStyle:"short"})} · Solo movimientos sincronizados</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {[["Facturado",r.billed,r.invoiceRows.length+" facturas"],["Cobrado",r.received,r.rows.length+" cobros"]].map(([label,amount,sub])=><div key={label} className="rounded-xl bg-slate-100 p-3"><p className="text-sm">{label}</p><p className="text-xl font-bold">{usd(amount)}</p><p className="text-xs text-slate-600">{sub}</p></div>)}
        </div>
        <h3 className="mt-4 font-semibold">Cobros por forma de pago</h3>
        {r.methods.length===0?<p className="text-sm text-slate-600">No hay cobros registrados ese día.</p>:<dl className="mt-1 text-sm">{r.methods.map(([m,v])=><div key={m} className="flex justify-between border-b py-2"><dt>{m}</dt><dd className="font-semibold">{usd(v)}</dd></div>)}</dl>}
        {r.withoutRemittance>0&&<p className="mt-3 text-sm text-slate-700">Cobros sin fecha de remesa: {r.withoutRemittance}.</p>}
        {r.withoutInvoice>0&&<p className="mt-1 text-sm text-amber-800">Cobros sin folio visible: {r.withoutInvoice}. Revisalos antes de dar el cierre por conciliado.</p>}
        <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold">Ver folios y movimientos</summary>
          <ul className="mt-2 divide-y">{r.invoiceRows.map(x=><li className="py-2" key={"f"+x.id}>Factura {x.folio} · {usd(x.amount)}</li>)}{r.rows.map(x=><li className="py-2" key={"p"+x.id}>Cobro {x.folio} · {x.method} · {usd(x.amount)}{x.date&&x.date!==r.day?" · Factura del "+x.date:""}</li>)}</ul>
        </details>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-semibold disabled:opacity-50" onClick={download} disabled={!canExport}>Descargar reporte</button>
          <button className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-semibold disabled:opacity-50" onClick={share} disabled={!canExport||!online}>Compartir archivo</button>
        </div>
        <p className="mt-2 text-xs text-slate-600">La copia se abre sin internet. Compartir abre las opciones de tu equipo; vos elegís a quién enviarlo. Si no admite compartir, descarga el archivo.</p>
      </div>}
    </div>
  </section></>;
}
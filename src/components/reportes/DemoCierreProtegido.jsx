import React,{useState} from "react";
import {nextDay} from "./cierreDiario.mjs";
const formatDate = day => new Intl.DateTimeFormat("es-SV",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(day+"T12:00:00Z"));
import {LockKeyhole,ClipboardList,PackageOpen,Wallet,History} from "lucide-react";
const cards=[
 {title:"Qué se hizo",icon:ClipboardList,summary:"2 trabajos",items:[["T-014 · Cambio de aceite","Terminado"],["T-015 · Revisión de frenos","En taller"]]},
 {title:"Qué se compró",icon:PackageOpen,summary:"$52.00 en compras",items:[["Filtro de aceite · T-014","$20.00 pagado"],["Pastillas de freno · T-015","$32.00 · Compra al crédito",{label:"Fecha estimada de pago", date:nextDay("2026-12-18",30)}]]},
 {title:"Qué entró y salió",icon:Wallet,summary:"$105.00 cobrados",items:[["Facturado hoy","$95.00"],["Cobrado hoy · efectivo","$105.00"],["Incluye cotización sin vehículo","$10.00"],["Pagado a proveedores hoy","$20.00"]]},
];
export default function DemoCierreProtegido(){
 const [closed,setClosed]=useState(false),[corrected,setCorrected]=useState(false),[view,setView]=useState(1);
 return <details className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
   <summary className="min-h-12 cursor-pointer px-5 py-4 font-bold text-slate-900">Probar el nuevo diseño del cierre protegido</summary>
   <div className="space-y-5 border-t border-slate-200 p-4 sm:p-6">
    <div className="rounded-2xl bg-slate-950 p-5 text-white">
     <p className="text-xs font-bold uppercase tracking-widest text-red-200">PROAUTO · Demostración con datos inventados</p>
     <h3 className="mt-2 text-2xl font-bold">Así quedó el día</h3>
     <p className="mt-1 text-sm text-slate-300">No usa expedientes reales, no guarda cierres y no envía nada.</p>
     <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-semibold text-slate-950">{closed?<LockKeyhole size={16}/>:null}{closed?"Cerrado en la demo":"Borrador de ejemplo"}</div>
    </div>
    <div className="grid gap-3 md:grid-cols-3">{cards.map(({title,icon:Icon,summary,items})=>
     <article key={title} className="min-w-0 rounded-xl border border-slate-200 p-4">
      <div className="flex items-center gap-2"><Icon size={19} className="text-red-700"/><h4 className="font-semibold">{title}</h4></div>
      <p className="my-2 text-lg font-bold">{summary}</p>
      <ul className="divide-y divide-slate-100">{items.map(([label,val,due])=><li key={label} className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 py-2 text-sm"><span>{label}</span><strong>{val}</strong>{due&&<p className="w-full text-sm text-slate-700">{due.label}: <time dateTime={due.date}>{formatDate(due.date)}</time> (a 30 días)</p>}</li>)}</ul>
     </article>)}</div>
    <article className="rounded-xl bg-slate-50 p-4">
     <h4 className="flex items-center gap-2 font-semibold"><History size={19}/>Cómo quedó reportado</h4>
     {!closed?<p className="my-2 text-sm">Mientras está en borrador, Yanira revisa los movimientos. Al cerrar, se conserva la versión original.</p>:<>
      <p role="status" className="my-2 text-sm font-semibold">{view===1?"Cierre de ejemplo · versión 1 · Yanira · 5:05 p. m.":"Ajuste de ejemplo · versión 2 · Gerencia · 5:12 p. m."}</p>
      <p className="my-2 text-sm">{view===1?"Versión original, sin ediciones. No se ha enviado.":"Motivo: se corrigió el número del comprobante del filtro. El monto de la compra no cambió y la versión original se conserva."}</p>
      <p className="my-2 text-sm">{view===1?"Comprobante del filtro: REP-104.":"Comprobante del filtro: REP-140 (antes REP-104)."}</p>
     </>}
     <div className="mt-3 flex flex-wrap gap-2">
      {!closed?<button type="button" className="min-h-11 rounded-lg bg-red-700 px-4 text-sm font-bold text-white" onClick={()=>setClosed(true)}>Simular cierre</button>:!corrected?<button type="button" className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold" onClick={()=>{setCorrected(true);setView(2);}}>Simular ajuste con motivo</button>:<><button type="button" aria-pressed={view===1} className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm" onClick={()=>setView(1)}>Ver original</button><button type="button" aria-pressed={view===2} className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm" onClick={()=>setView(2)}>Ver ajuste</button></>}
     </div>
    </article>
   </div>
 </details>;
}

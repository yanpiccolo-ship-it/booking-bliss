import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plug, Trash2, ShieldCheck, Search } from 'lucide-react';

type Provider = 'apify' | 'notion' | 'smtp';
interface Connection { provider: Provider; public_info: Record<string, unknown>; }
const definitions: {id:Provider;name:string;fields:{key:string;label:string;secret?:boolean}[]}[] = [
 {id:'apify',name:'Apify',fields:[{key:'api_key',label:'API token',secret:true}]},
 {id:'notion',name:'Notion',fields:[{key:'api_key',label:'Integration token',secret:true}]},
 {id:'smtp',name:'Email · SMTP',fields:[{key:'host',label:'Server hostname'},{key:'port',label:'Port (465 or 587)'},{key:'user',label:'Username'},{key:'pass',label:'Password',secret:true},{key:'from_email',label:'Sender email'},{key:'from_name',label:'Sender name'}]},
];
export default function BusinessConnections({businessId}:{businessId:string}) {
 const [items,setItems]=useState<Connection[]>([]);
 const [form,setForm]=useState<Record<string,Record<string,string>>>({smtp:{port:'587'}});
 const [busy,setBusy]=useState<string|null>(null);
 const [query,setQuery]=useState('');
 const [pages,setPages]=useState<{id:string;title:string;url:string}[]>([]);
 const {toast}=useToast();
 async function call(body:Record<string,unknown>) {
  const {data,error}=await supabase.functions.invoke('business-integrations',{body:{business_id:businessId,...body}});
  if(error || data?.error) throw new Error(data?.error || 'Connection unavailable. Please try again.');
  return data;
 }
 async function refresh() {
  try { const data=await call({action:'status'}); setItems(data.items || []); }
  catch(e) {toast({variant:'destructive',title:'Connections unavailable',description:e instanceof Error ? e.message : ''});}
 }
 useEffect(()=>{setItems([]);setForm({smtp:{port:'587'}});void refresh();},[businessId]);
 async function perform(action:string,provider:Provider) {
  if(action==='remove' && !window.confirm(`Disconnect ${provider}?`)) return;
  setBusy(`${provider}:${action}`);
  try {
   const data=await call({action,provider,...(action==='save'?{config:form[provider] || {}}:{})});
   if(data.ok===false) throw new Error(data.detail || 'Connection failed');
   if(action==='save') setForm(prev=>({...prev,[provider]:provider==='smtp'?{port:'587'}:{}}));
   toast({title:action==='test'?'Connection verified':action==='save'?'Credentials saved':'Disconnected'});
   await refresh();
  } catch(e) {toast({variant:'destructive',title:'Connection error',description:e instanceof Error ? e.message : ''});}
  finally {setBusy(null);}
 }
 async function searchNotion() {
  setBusy('notion:search');
  try {const data=await call({action:'notion_search',query});setPages(data.pages || []);}
  catch(e) {toast({variant:'destructive',title:'Notion search failed',description:e instanceof Error?e.message:''});}
  finally {setBusy(null);}
 }
 return <section className="space-y-5 border-b border-border pb-6">
  <h3 className="font-semibold flex items-center gap-2"><Plug className="h-4 w-4"/>Business connections</h3>
  {definitions.map(d=>{
   const connected=items.find(i=>i.provider===d.id);
   return <div key={d.id} className="space-y-3 border-b border-border pb-5">
    <div className="flex items-center justify-between gap-2"><h4 className="font-semibold">{d.name}</h4><Badge variant={connected?'default':'secondary'}>{connected?'Connected':'Not connected'}</Badge></div>
    <form onSubmit={e=>{e.preventDefault();void perform('save',d.id);}} className="space-y-3">
     <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{d.fields.map(f=><div key={f.key} className="space-y-1"><Label htmlFor={`${d.id}-${f.key}`}>{f.label}</Label><Input id={`${d.id}-${f.key}`} type={f.secret?'password':f.key==='port'?'number':'text'} autoComplete="off" required={f.key!=='from_name'} value={form[d.id]?.[f.key] || ''} onChange={e=>setForm(prev=>({...prev,[d.id]:{...prev[d.id],[f.key]:e.target.value}}))}/></div>)}</div>
     <div className="flex gap-2 flex-wrap"><Button type="submit" disabled={!!busy}>{busy===`${d.id}:save`&&<Loader2 className="w-4 h-4 animate-spin mr-2"/>}{connected?'Replace credentials':'Connect'}</Button>{connected&&<><Button type="button" variant="outline" disabled={!!busy} onClick={()=>perform('test',d.id)}><ShieldCheck className="h-4 w-4 mr-2"/>Test</Button><Button type="button" variant="ghost" size="icon" aria-label={`Disconnect ${d.name}`} title={`Disconnect ${d.name}`} disabled={!!busy} onClick={()=>perform('remove',d.id)}><Trash2 className="h-4 w-4"/></Button></>}</div>
    </form>
   </div>;
  })}
  {items.some(i=>i.provider==='notion')&&<div className="space-y-3"><Label htmlFor="notion-query">Notion pages</Label><div className="flex gap-2"><Input id="notion-query" value={query} onChange={e=>setQuery(e.target.value)}/><Button variant="outline" size="icon" aria-label="Search Notion" disabled={!!busy} onClick={searchNotion}><Search className="h-4 w-4"/></Button></div>{pages.map(p=><a key={p.id} href={p.url} target="_blank" rel="noreferrer" className="block text-sm text-primary underline">{p.title}</a>)}</div>}
 </section>;
}

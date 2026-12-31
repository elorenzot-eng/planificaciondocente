// Keep server errors visible at the generation control, including non-JSON failures.
export type PlanningRequestResult = {ok:true;planning:any}|{ok:false;error:string;entitlementBlocked:boolean};
export async function requestPlanning(payload:Record<string,unknown>,request:typeof fetch=fetch):Promise<PlanningRequestResult>{
 try {
  const response=await request("/api/ai-planning",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
  const data=await response.json().catch(()=>null);
  if(!response.ok) {
   const error=typeof data?.error==="string"&&data.error.trim()?data.error:response.status===402?"Tu plan no tiene generaciones IA disponibles o no está vigente.":"No fue posible generar la planificación. Intenta nuevamente.";
   return {ok:false,error,entitlementBlocked:response.status===402};
  }
  if(!data?.planning?.id||!data.planning.content)return {ok:false,error:"No se recibió una planificación completa. Revisa Mi carpeta antes de volver a generar.",entitlementBlocked:false};
  return {ok:true,planning:data.planning};
 } catch {
  return {ok:false,error:"No fue posible conectar con EducAntay. Comprueba tu conexión y revisa Mi carpeta antes de volver a generar.",entitlementBlocked:false};
 }
}

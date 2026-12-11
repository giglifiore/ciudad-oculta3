import { getAdmin } from "./firebase-admin.js";

export function send(res,status,body){return res.status(status).json(body);}
export function method(req,res,allowed){
  // La interfaz puede abrirse desde file:// (Chrome envía Origin: null).
  // No se usan cookies: las API exigen un Firebase ID token Bearer.
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", [...new Set([...allowed,"OPTIONS"])].join(", "));
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.setHeader("Access-Control-Max-Age", "86400");
  if(req.method === "OPTIONS") { res.status(204).end(); return false; }
  if(!allowed.includes(req.method)) { send(res,405,{error:"Método no permitido."}); return false; }
  return true;
}
export async function requireUser(req,res){
  const header=req.headers.authorization||"";
  if(!header.startsWith("Bearer ")) { send(res,401,{error:"Debes iniciar sesión."}); return null; }
  try {
    const admin=getAdmin();
    const decoded=await admin.auth().verifyIdToken(header.slice(7));
    return {admin,uid:decoded.uid,db:admin.firestore()};
  
  } catch(e) {
    console.error("VERIFY ID TOKEN ERROR:", {
      code: e.code,
      message: e.message
    });

    send(res,401,{error:"Sesión inválida o vencida."});
    return null;
  }

}
export function cleanString(v,max=40){return typeof v==="string"?v.trim().slice(0,max):"";}

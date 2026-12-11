import {method,requireUser,send} from "../../http.js";
export default async function handler(req,res){
 if(!method(req,res,["GET"]))return; const ctx=await requireUser(req,res);if(!ctx)return;
 return send(res,200,{skills:[
  {id:"discrecion",name:"Discreción",description:"Manejo de exposición y presión."},
  {id:"investigacion",name:"Investigación",description:"Relacionar pistas y reconstruir casos."},
  {id:"observacion",name:"Observación",description:"Detectar detalles en los distritos."},
  {id:"persuasion",name:"Persuasión",description:"Conversaciones y negociaciones."},
  {id:"oficio",name:"Oficio",description:"Mejorar el rendimiento de trabajos."},
  {id:"estrategia",name:"Estrategia",description:"Planificar y resolver objetivos."},
  {id:"contactos",name:"Contactos",description:"Construir relaciones en la ciudad."}
 ],activities:[
  {id:"market_shift",name:"Turno en comercio",kind:"legal",description:"Ayuda en un comercio local.",reward:35,xp:8,skill:"oficio",minutes:15},
  {id:"repair_service",name:"Servicio de reparación",kind:"legal",description:"Completa un encargo técnico ficticio.",reward:48,xp:10,skill:"oficio",minutes:20},
  {id:"community_task",name:"Tarea comunitaria",kind:"legal",description:"Colabora con el distrito.",reward:25,xp:7,skill:"contactos",minutes:10},
  {id:"secret_contract",name:"Encargo clandestino",kind:"illegal",description:"Operación narrativa ficticia con riesgo de investigación.",reward:95,xp:14,skill:"estrategia",minutes:30},
  {id:"black_market",name:"Intercambio clandestino",kind:"illegal",description:"Actividad secreta dentro de la simulación.",reward:75,xp:12,skill:"discrecion",minutes:25}
 ]});
}

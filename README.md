# CIUDAD OCULTA — MVP ampliado

Aplicación web de mundo persistente con HTML/CSS/JavaScript, Vercel Functions y Firebase Authentication + Cloud Firestore.

## Funciones incluidas
- Registro e inicio de sesión con Firebase Authentication.
- Creación de personaje y selección de distrito.
- Trabajos existentes, jornada de cuatro horas con temporizador, pago automático al regresar, historial de pagos, saldo, XP y nivel.
- Siete destrezas que evolucionan con las actividades.
- Actividades legales y clandestinas ficticias.
- Las actividades clandestinas crean un expediente privado del servidor y pistas compartidas.
- Ocultar una evidencia secundaria cuesta $20 y crea un nuevo rastro; la pista residual no puede borrarse.
- Investigación por distrito y descubrimiento de pistas de otros jugadores.
- Acusaciones validadas en el servidor, con premio o penalización de reputación.
- La verdad de los casos y la identidad del responsable nunca se envían en las respuestas públicas.

## 1. Configuración Firebase
1. En Firebase Console, habilita Authentication → Sign-in method → Email/Password.
2. Crea Firestore Database.
3. En `public/firebase-config.js`, coloca la configuración de tu aplicación web Firebase. Puedes copiar `public/firebase-config.example.js` como base.
4. No pongas la clave privada de Firebase Admin en el frontend.
5. Publica `firestore.rules` en Firebase. Las API utilizan Firebase Admin y las escrituras directas del navegador quedan bloqueadas.

## 2. Configuración Vercel
En Project → Settings → Environment Variables agrega:
- `FIREBASE_SERVICE_ACCOUNT_JSON`: contenido JSON completo de una cuenta de servicio de Firebase con permisos de Firestore.

No subas ese JSON al repositorio ni lo incluyas en el ZIP. La configuración web de Firebase no sustituye esta variable secreta.

## 3. Subir a GitHub y Vercel
1. Descarga y descomprime el ZIP.
2. Conserva tu `public/firebase-config.js` actual si ya contiene la configuración correcta. Si no existe, copia el archivo example y complétalo.
3. Sube el contenido de la carpeta `ciudad-oculta` al repositorio `ciudad-oculta` (no subas una carpeta anidada accidentalmente).
4. En GitHub usa Add file → Upload files, arrastra todos los archivos y confirma el commit.
5. Vercel, conectado al repositorio, realizará un nuevo deployment automáticamente.
6. Verifica que `FIREBASE_SERVICE_ACCOUNT_JSON` siga configurada en Vercel.

## 4. Prueba funcional recomendada
Usa dos cuentas distintas:
1. Crea un personaje con la primera cuenta.
2. Realiza una actividad clandestina y anota el distrito.
3. Cierra sesión e ingresa con la segunda cuenta.
4. Selecciona ese mismo distrito como distrito inicial (o crea el segundo personaje allí) y pulsa Investigar mi distrito.
5. Reúne al menos dos pistas del mismo expediente e intenta acusar al personaje responsable usando su nombre exacto.
6. Prueba una actividad legal y confirma que suben las destrezas correspondientes.

## Notas de diseño y limitaciones del MVP
- El juego es ficticio; las actividades clandestinas son acciones abstractas de simulación, no instrucciones para actividades reales.
- El tiempo de actividad se representa como requisito de juego y cooldown simplificado. No hay GPS ni geolocalización: los distritos son virtuales.
- Esta versión crea casos y pistas, pero aún no implementa chat, comercio entre jugadores, negocios comprables, defensa judicial ni temporadas competitivas.
- El descubrimiento de pistas está limitado a 50 por búsqueda y cada pista se entrega una sola vez a cada investigador.
- Firestore requiere que estén habilitados índices automáticos para las consultas usadas; si Firebase solicita un índice, sigue el enlace del error para crearlo.

## Estructura
- `public/`: interfaz estática.
- `api/index.js`: router único publicado como Serverless Function.
- `api/_lib/routes/`: controladores de cada endpoint (no se publican como funciones independientes).
- `api/_lib/`: autenticación, Firebase Admin y lógica compartida.
- `vercel.json`: configuración de rutas.


## Nota de despliegue Hobby
Las rutas originales `/api/...` se conservan mediante rewrites de Vercel, pero todas se atienden desde `api/index.js` para respetar el límite de 12 funciones del plan Hobby.

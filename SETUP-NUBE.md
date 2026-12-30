# Activar la nube de Dolce.vida (≈10 minutos, gratis)

La app funciona sin nube (los datos viven en el teléfono), pero con la nube:
- Nunca pierdes datos aunque cambies o pierdas el iPhone.
- Puedes usarla en varios dispositivos a la vez y todo se sincroniza.
- Sigue funcionando sin internet y sube los cambios al volver la señal.

Usamos **Firebase** (de Google). El plan gratuito sobra para una pastelería.

## 1. Crear el proyecto
1. Entra a <https://console.firebase.google.com> con tu cuenta de Google.
2. **Crear proyecto** → nombre: `dolce-vida` → puedes desactivar Google Analytics → Crear.

## 2. Activar el inicio de sesión
1. Menú izquierdo: **Compilación → Authentication → Comenzar**.
2. Pestaña **Método de acceso** → **Correo electrónico/contraseña** → Habilitar → Guardar.
3. Pestaña **Usuarios** → **Agregar usuario**: escribe el correo y una contraseña para Ilse
   (y otra cuenta si alguien más ayuda).
4. Pestaña **Configuración → Dominios autorizados**: agrega el dominio donde vive la app
   (por ejemplo `tu-usuario.github.io` o `dolce-vida.vercel.app`).

## 3. Crear la base de datos
1. Menú: **Compilación → Firestore Database → Crear base de datos**.
2. Ubicación: `nam5 (United States)` o la más cercana → modo **producción** → Crear.
3. Pestaña **Reglas**: borra lo que hay, pega el contenido del archivo `firestore.rules`
   de este proyecto, **cambia los correos de ejemplo por los reales** y pulsa **Publicar**.

## 4. Conectar la app
1. Engrane ⚙️ junto a "Descripción general del proyecto" → **Configuración del proyecto**.
2. Abajo, en "Tus apps", pulsa el ícono **`</>`** (Web) → apodo `dolce-vida` → Registrar.
3. Copia el bloque `const firebaseConfig = { ... }` que aparece.
4. Tienes dos opciones:
   - **Fácil:** en la app ve a **Ajustes → Nube**, pégalo y pulsa *Activar nube*
     (hay que hacerlo en cada dispositivo).
   - **Para todos los dispositivos:** pega el objeto en `js/firebase-config.js`
     (en lugar de `null`) y sube el cambio a GitHub.
     Estos datos no son secretos: la seguridad la dan las reglas del paso 3.

## 5. Primer inicio
Inicia sesión con el correo del paso 2. Si la nube está vacía, la app sube automáticamente
todo lo que ya tenías en el teléfono. A partir de ahí, cada cambio se guarda solo.

> Consejo: antes de activar la nube, descarga un respaldo en **Ajustes → Respaldo**.

## 6. Catálogo para clientes (opcional)
Con la nube activa, en **Recetas → Catálogo** pulsa *Publicar catálogo* y comparte el enlace.
Tus clientes ven fotos y precios, arman su pedido y te llega a la app como solicitud
(en Inicio aparece un aviso verde). Las reglas de `firestore.rules` ya permiten que
cualquiera **vea** el catálogo y **envíe** una solicitud, pero solo tú puedes leerlas o borrarlas.
Los precios siempre se toman de tus recetas, no de lo que mande el cliente.

## 7. Página de clientes: avance y visitas
La página de `menu/` usa dos apartados nuevos de la nube. Para activarlos hay que volver a publicar
`firestore.rules` completo (paso 3 de "Crear la base de datos"):
- **seguimiento**: en qué va cada solicitud. No lleva nombre, teléfono ni dirección, y solo la abre quien tiene su clave.
- **visitas**: hasta qué paso llega cada visita. El visitante solo puede anotar la suya; leerlas, solo tú (Análisis → Página).

Sin las reglas nuevas las solicitudes siguen llegando, pero el cliente no ve el avance y no se cuentan visitas.

## 8. Abrir o cerrar la página al público
En **Mi página** hay un interruptor. Cerrada, los clientes ven "Estamos haciendo ajustes" y solo entra quien abra
el **Enlace de prueba**. Si ese enlace llega a quien no debía, "Cambiar enlace" deja sin efecto el anterior.

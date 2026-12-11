# Aadi Discord Voice Bot — Gameplay Live ke liye

Ye bot tumhare Discord voice channel me baithta hai, sab doston ki
awaaz sunta hai, aur wo awaaz internet par tumhare phone ki
**Gameplay Live** app ko bhejta hai. App us awaaz ko tumhari mic +
game sound + music ke saath mila kar live stream me daal deta hai.

Matlab: dost Discord par bolenge, awaaz seedha tumhari YouTube live
me jayegi. Phone par Discord app kholne ki zaroorat nahi.

Setup ek baar ka hai, ~15 minute. Step by step karo:

---

## Step 1 — Discord par bot banao (Developer Portal)

1. Browser me kholo: https://discord.com/developers/applications
2. Apne Discord account se login karo.
3. Upar right me **New Application** dabao, naam do
   (jaise `Aadi Live Voice`), **Create**.
4. Left side **Bot** par click karo → **Add Bot** → **Yes, do it!**
5. Wahi page par neeche **Privileged Gateway Intents** me
   **MESSAGE CONTENT INTENT** aur **SERVER MEMBERS INTENT**
   dono **ON** karo → **Save Changes**.
   (Message Content ON nahi kiya to `!join` wala command nahi
   chalega, slash `/join` phir bhi chalega. Server Members
   ON nahi kiya to **welcome message nahi jayega** — bot ko
   naye member ke aane ki khabar hi nahi milegi.)

## Step 2 — Bot token lo (ye password jaisa hai!)

1. Usi **Bot** page par **Reset Token** dabao → **Yes, do it!**
2. Jo lamba token dikhe, use copy karke kahin safe rakho.
3. **Token kisi ko mat bhejo, chat me mat daalo, code me mat likho.**
   Token sirf hosting ke environment variable me jayega (Step 4).
   Galti se leak ho jaye to wapas yahi aakar Reset Token kar dena,
   purana token band ho jayega.

## Step 3 — Bot ko apne server me invite karo

1. Left side **OAuth2 → URL Generator** kholo.
2. **Scopes** me tick karo: `bot` aur `applications.commands`
3. Neeche **Bot Permissions** me tick karo:
   **Connect**, **Speak** (speak asal me chahiye nahi, par kuch
   server bina iske voice me ghusne nahi dete), **Send Messages**,
   **Read Message History**, **View Channels**.
4. Neeche jo **Generated URL** bane, use copy karke browser me
   kholo, apna server chuno, **Authorize** karo.
5. Bot tumhare server ki member list me dikhne lagega (offline
   dikhega jab tak hosting par deploy nahi karte — normal hai).

## Step 4 — Bot ko free hosting par deploy karo

Bot ko 24 ghante chalne wali jagah chahiye. Do asaan free option:

### Option A — Railway (railway.app)

1. https://railway.app par GitHub se login karo.
2. **New Project → Deploy from GitHub repo** — is bot ka code
   pehle apne GitHub par ek repo bana kar daal do
   (zip ki saari files, `node_modules` nahi).
   GitHub nahi hai to **Empty Project → New Service** karke
   Railway CLI se bhi bhej sakte ho, par GitHub wala tareeka
   sabse asaan hai.
3. Service khulne par **Variables** tab me ye daalo:
   - `DISCORD_TOKEN` = Step 2 wala token
   - `ACCESS_KEY` = apna banaya hua koi password
     (jaise `aadi12345`) — isse bina key wala koi tumhari
     voice ki awaaz nahi sun sakta. **Ye zaroor lagana.**
4. **Settings → Networking → Generate Domain** dabao.
   Ek URL milega, jaise `aadi-bot.up.railway.app`.
5. Deploy hone do. Logs me `Bot online:` dikhe to ho gaya.

### Option B — Render (render.com)

1. https://render.com par GitHub se login karo.
2. **New → Web Service**, bot wala GitHub repo chuno.
3. Settings: **Runtime** Node, **Build Command** `npm install`,
   **Start Command** `npm start`, **Instance Type** Free.
4. **Environment** me `DISCORD_TOKEN` aur `ACCESS_KEY` daalo
   (upar wale jaise).
5. **Create Web Service**. URL milega, jaise
   `aadi-bot.onrender.com`.
6. Dhyaan do: Render ka free plan 15 minute khali rehne par
   so jata hai; pehli baar jagane me ~1 minute lag sakta hai.
   Live se pehle ek baar `/status` karke jaga lena.

> PORT wala variable khud mat daalna — hosting khud deti hai,
> bot use padh leta hai.

## Step 5 — Gameplay Live app me URL daalo

1. App kholo → setup me **Mixer** section → **Discord Voice**.
2. **Server URL** me apna hosting wala URL is tarah likho:
   - Railway: `wss://aadi-bot.up.railway.app/?key=aadi12345`
   - Render: `wss://aadi-bot.onrender.com/?key=aadi12345`
   (`key=` ke baad wahi ACCESS_KEY jo Step 4 me dala tha.
   ACCESS_KEY nahi lagaya tha to sirf `wss://...` wala hissa.)
3. **Discord Voice** toggle **ON** karo.
4. **Discord volume** slider se doston ki awaaz kitni tez jaye,
   ye set karo (80% se shuru karo).

## Step 6 — Live me use karo

1. Discord me apne voice channel me jao, doston ko bhi bulao.
2. Wahi channel me chat me `/join` likho (ya `!join`).
   Bot channel me aa jayega.
3. Gameplay Live se live shuru karo — doston ki awaaz stream
   me aayegi. Toggle OFF rakha to bilkul purana behaviour,
   koi extra load nahi.
4. Khatam ho to `/leave` (ya `!leave`) se bot hata do.
5. Haalat dekhni ho to `/status` — voice juda hai ya nahi,
   phone app juda hai ya nahi, sab dikhega.

---

## Welcome message (naya member join kare to)

Bot apne aap welcome message bhejta hai — naya member server
join kare to uske naam (mention) ke saath, jaise:
*Welcome @Rahul! **joblesshuyaar** me tumhara swagat hai.
Tum hamare 150ve member ho. Live me milte hain!*

- **Channel kaun sa?** Bot khud chunta hai: pehle server ka
  system channel (Server Settings → Overview → System Messages
  Channel), warna `welcome` ya `general` naam wala pehla text
  channel. Apna pakka channel chahiye to hosting ke Variables
  me `WELCOME_CHANNEL_ID` daalo — channel ID lene ke liye
  Discord Settings → Advanced → **Developer Mode ON** karo,
  phir channel par right-click → **Copy Channel ID**.
  Us channel me bot ko **Send Messages** permission honi chahiye.
- **Apna message likhna ho** to hosting par `WELCOME_MESSAGE`
  variable daalo. Usme `{user}` = naye member ka naam/mention,
  `{server}` = server ka naam, `{count}` = kul members.
  Jaise: `WELCOME_MESSAGE=Yo {user}, {server} family me welcome!`
- **Welcome band karna ho** to `WELCOME_MESSAGE=off` daal do.
- Dusre bots ke join par welcome nahi jata, sirf asli logo par.
- Welcome nahi aa raha? Check karo: Portal me **SERVER
  MEMBERS INTENT ON** hai (Step 1), bot us channel me likh
  sakta hai, aur hosting logs me `Welcome bheja:` ya wajah
  wali line dikhegi.

---

## Dhyaan dene wali baatein

- **Doston ko bata kar rakho** ki unki awaaz live stream me
  ja rahi hai. Bina bataye kisi ki awaaz stream karna sahi nahi.
- Awaaz me **~1 second ke aas-paas delay** aa sakta hai
  (Discord → hosting → phone ka safar hai). Baat-cheet ke liye
  theek hai, gaana saath gaane ke liye nahi.
- Jab dost bolte hain tab awaaz ka data ~768 kbps phone par
  aata hai. Chup rehne par kuch nahi aata. Mobile data par ho
  to ye kharcha dhyaan me rakho.
- Bot sirf **ek voice channel** me ek time par rehta hai
  (ek server me). Dusre channel me `/join` karoge to waha
  chala jayega.
- Awaaz nahi aa rahi? Check karo: bot channel me hai (`/status`),
  app me toggle ON hai, URL me `wss://` aur sahi `key=` hai,
  hosting par bot online hai (logs me `Bot online:`).
  App ke session log me `discord:` wali line bhi batati hai
  connection bana ya nahi.
- Token kabhi code/zip me nahi hota — sirf hosting ke
  environment variable me rehta hai. Isi liye ye zip kisi ko
  bhej bhi do to tumhara bot safe hai.

## Files

- `index.js` — bot ka main code (Discord + WebSocket server)
- `mixer.js` — sabki awaaz milane wala hissa
- `package.json` — libraries ki list (`npm install` se aati hain)
- `.env.example` — kaun se environment variable chahiye
- `test-mixer.js` — mixer ka chhota test (`npm test`)

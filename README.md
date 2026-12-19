# Badge salle de sport — partage sans serveur

Application web (PWA, installable sur Android et iPhone) pour partager le QR
code fixe de ton abonnement de salle avec ton père et des amis, avec un
verrou de 3h après chaque utilisation.

## Comment ça marche (sans serveur)

- **Hébergement** : fichiers statiques sur GitHub Pages (gratuit).
- **Notifications** : [ntfy.sh](https://ntfy.sh), un service gratuit de
  notifications push par sujet ("topic"), sans compte. L'app **lit**
  l'historique directement sur ntfy.sh depuis le navigateur.
- **Relais d'envoi (obligatoire depuis décembre 2026)** : ntfy.sh refuse
  désormais les messages publiés depuis une page web d'un autre site
  (anti-abus, voir « Publishing from a website » dans la doc ntfy). Les
  envois passent donc par un petit **Cloudflare Worker gratuit** (aucune
  machine à gérer) : `relay-template.js`. L'appli génère le code avec ton
  canal déjà rempli (⚙️ Réglages → Relais d'envoi → « Copier le code du
  relais »), tu le colles dans Cloudflare, puis tu colles l'adresse du
  Worker dans l'appli et « Enregistrer et tester ». Le relais n'accepte que
  ton canal et que ton appli. Son adresse est ajoutée aux nouveaux liens et
  diffusée automatiquement aux anciens liens via le canal. Le quota ntfy.sh
  (250 messages/jour) est compté par adresse IP, même avec un compte
  gratuit (vérifié : un jeton gratuit reçoit aussi « daily message quota
  reached ») ; seul un abonnement payant ntfy donne un quota personnel. Si
  tu en prends un, mets le jeton en variable secrète `NTFY_TOKEN` du Worker.
- **Le relais garde l'historique** (qui a le badge, planning, accès) dans
  un stockage Cloudflare KV gratuit, lié au Worker sous le nom `STATE`.
  Ainsi l'appli ne dépend plus du quota de ntfy.sh, qui ne sert plus qu'aux
  alertes sur les téléphones (au mieux). Sans cette liaison, le relais
  fonctionne comme avant (historique lu sur ntfy.sh, 12 h).
- **L'entrée ne dépend jamais du réseau** : quand on appuie sur « Utiliser
  le QR », le QR s'affiche tout de suite. Si la notification ne peut pas
  partir (quota, relais ou ntfy.sh en panne, pas de réseau), elle est
  renvoyée automatiquement dès que possible. Si l'état ne peut même pas
  être vérifié, l'appli propose « Afficher quand même ». Une fois affiché,
  le QR reste visible même si l'appli est relancée sans connexion.
- **"Libre dans 3h" programmé à l'avance** : quand quelqu'un utilise le
  badge, l'app envoie *immédiatement* une notification "X utilise le
  badge", et publie *en même temps* un deuxième message sur ntfy.sh avec un
  délai de 3h (fonctionnalité native de ntfy : `Delay: 3h`). C'est le
  serveur de ntfy.sh qui garde ce message en attente et l'envoie plus tard
  — l'application n'a pas besoin de rester ouverte.
- **Qui est "libre" / "pris"** : chaque appareil qui a l'app ouverte
  interroge l'historique du topic ntfy pour savoir si quelqu'un a un verrou
  actif (comparaison d'horodatages), donc même sans la notification
  programmée, l'état affiché est toujours correct.
- **Le QR code n'est jamais dans le dépôt GitHub.** Il est stocké :
  - sur ton téléphone uniquement, dans le stockage local du navigateur
    (`localStorage`), pour ton usage normal ;
  - dans la partie du lien de partage **après le `#`** (le "fragment"
    d'URL), qui n'est **jamais envoyée à aucun serveur** (ni GitHub Pages,
    ni ntfy.sh) — elle reste uniquement dans le navigateur du destinataire.

## Ce que tu dois faire toi-même

### 1. Créer le dépôt GitHub et activer les Pages

Je n'ai pas accès à ton compte GitHub depuis cette session. Deux options :

**Option A — tu me connectes GitHub** (le plus simple) : va dans les
réglages de Claude (claude.ai → Settings → Connectors / Intégrations) et
connecte ton compte GitHub, puis dis-moi de continuer. Je créerai le dépôt
(public — requis pour les Pages gratuites) et j'activerai GitHub Pages
automatiquement.

**Option B — tu le fais toi-même** : je t'ai préparé tous les fichiers.
Pour les mettre en ligne :

```bash
cd gym-qr-share
git init   # si pas déjà fait
git add .
git commit -m "Badge salle de sport"
git branch -M main
git remote add origin https://github.com/<ton-compte>/<nom-du-depot>.git
git push -u origin main
```

Puis, sur GitHub : **Settings → Pages → Source : Deploy from a branch →
Branch : `main` / `(root)`**. Ton site sera en ligne à l'adresse
`https://<ton-compte>.github.io/<nom-du-depot>/` après 1-2 minutes.

### 2. Installer l'app ntfy (toi, ton père, tes amis)

Pour recevoir les notifications même quand l'appli n'est pas ouverte :

1. Installe l'app gratuite **ntfy** :
   [Android (Play Store)](https://play.google.com/store/apps/details?id=io.heckel.ntfy)
   ou [iPhone (App Store)](https://apps.apple.com/app/ntfy/id1625396347).
2. Ouvre l'application web (lien ci-dessous), fais le réglage initial, puis
   va dans **⚙️ Réglages** : tu y trouveras le **nom du canal** (une longue
   chaîne aléatoire du type `salle-badge-xxxxxxxx...`).
3. Dans l'app ntfy, appuie sur **+** et colle ce nom de canal pour t'y
   abonner.
4. Donne ce même nom de canal à ton père / tes amis pour qu'ils fassent
   pareil dans l'app ntfy — ils recevront alors, eux aussi, les
   notifications "X utilise le badge" et "C'est libre".

Ce n'est pas obligatoire : l'application fonctionne même sans l'app ntfy
installée (l'état "libre / occupé" s'affiche toujours dans la page), mais
sans elle, personne ne reçoit de notification en arrière-plan.

### 3. Installer l'application sur l'écran d'accueil

- **Android (Chrome)** : ouvre le lien, menu ⋮ → "Ajouter à l'écran
  d'accueil" (ou bannière automatique qui propose "Installer").
- **iPhone (Safari)** : ouvre le lien, bouton Partager (le carré avec une
  flèche) → "Sur l'écran d'accueil".

## Premier réglage (sur ton téléphone, en tant que propriétaire)

1. Ouvre l'app. Elle te demande une **capture d'écran de ton QR code**
   d'abonnement (depuis ta galerie) — choisis-la.
2. Indique ton **prénom** (affiché dans les notifications).
3. C'est prêt : le bouton **"Utiliser le QR"** apparaît.

## Utilisation au quotidien

- **Utiliser le QR** : affiche ton code, prévient les autres (avec ton
  prénom et l'heure de libération), et programme la notification "C'est
  libre" pour 3h plus tard.
- **Compte à rebours** : affiché en direct tant que le badge est "pris"
  par toi.
- **Déjà pris** : si quelqu'un d'autre l'utilise, un bandeau orange/rouge
  l'indique avec son prénom et l'heure de libération ; le bouton est
  désactivé.
- **Annuler** : en cas d'erreur (clic accidentel), annule immédiatement —
  cela republie "libre" et tente d'annuler la notification programmée.
  (Il est possible que la notification "C'est libre" programmée arrive
  quand même 3h après par sécurité technique de ntfy — ce n'est pas gênant
  puisque l'état affiché dans l'app redevient correct tout de suite.)
- **Onglet 🛡️ Accès** (propriétaire uniquement) : tape un prénom puis
  « Créer son lien personnel ». Le lien contient ton QR code (après le `#`,
  jamais transmis à un serveur), le canal de notifications et le prénom de
  la personne. Envoyable par WhatsApp en un clic, ou copiable. La personne
  qui l'ouvre n'a rien à télécharger ni à saisir : le QR est déjà dedans,
  elle appuie juste sur « Afficher le code ». Tu reçois une notification
  discrète quand elle ouvre son lien, puis à chaque entrée.
- **Liste des personnes** (même onglet) : pour chacune, lien pas encore
  ouvert / ouvert le… / dernière entrée le…, avec les boutons « 🔗 Lien »
  (le renvoyer) et « 🚫 Bannir ». Bannir efface le QR de son téléphone et
  bloque l'appli dès qu'elle se connecte. La liste des bannis est relayée
  à chaque entrée et rediffusée automatiquement par ton appli (ntfy.sh
  oublie les messages après ~12 h). Pour redonner l'accès : nouveau lien.
  Les anciens liens sans prénom marchent toujours mais ne sont pas dans la
  liste et ne peuvent pas être bannis.

### Onglet 📅 Planning

Pour prévenir les autres d'un passage à venir (sans forcément utiliser le
badge tout de suite) : choisis une date/heure et une note facultative, puis
« Prévenir les autres » — ça envoie une notification et ajoute l'entrée à la
liste « À venir », visible par tout le monde. Chacun ne peut supprimer que
ses propres prévisions.

Limite technique à connaître : ntfy.sh (gratuit) ne garde l'historique des
messages que 12h. Au-delà, une prévision reste dans la liste sur les
appareils qui étaient déjà ouverts pendant ces 12h (elle est mémorisée
localement), mais un appareil qui se connecte pour la première fois après
coup ne la verra plus dans la liste — la notification, elle, a quand même
bien été reçue au moment de l'annonce.

### Onglet 👥 Invité

Si ta salle te fournit un **second QR code distinct pour tes invités**,
valable seulement dans les minutes qui suivent une entrée avec le badge
principal (règle courante dans beaucoup de salles) : importe sa capture
d'écran une fois dans cet onglet (propriétaire uniquement, jamais visible
par quelqu'un qui n'a que le lien de partage). Le QR invité ne s'affiche
que dans les **15 minutes** qui suivent la dernière utilisation du QR
principal (par toi ou quelqu'un à qui tu l'as prêté), avec un compte à
rebours ; passé ce délai, utilise à nouveau le QR principal pour réactiver
la fenêtre.

## Protection du QR code

- **Filigrane** : le prénom de la personne qui affiche le QR, avec la date et l'heure à la seconde, est écrit au-dessus et en dessous du code (jamais dessus, il reste scannable). Une capture d'écran qui circule montre qui l'a faite et quand.
- **Masqué en arrière-plan** : dès qu'on quitte l'appli (aperçu des applis récentes, changement d'appli), le QR disparaît ; il revient quand on revient.
- **2 minutes pour les invités** : avec le lien de partage, le QR se masque tout seul après 2 minutes (bouton « Réafficher » possible). Le propriétaire n'est pas limité.
- **Lien à usage unique** (onglet Accès → « Créer un lien à usage unique ») : pour un ami ponctuel. Le QR ne s'affiche qu'une fois, pendant 2 minutes, après confirmation ; le lien est ensuite refusé, y compris sur un autre téléphone. Il expire au bout de 24 h s'il n'a pas servi. Tu reçois une notification « 🎟️ Lien à usage unique utilisé ».

Limites : une appli web ne peut pas bloquer les captures d'écran (seules les applis natives, comme les banques, le peuvent). Ces protections dissuadent un ami normal, pas quelqu'un qui décortique le lien. Le refus « déjà utilisé » sur un autre téléphone repose sur l'historique ntfy.sh, gardé environ 12 h.

## Limites à connaître

- **Pas de verrou "atomique"** : sans serveur, si deux personnes appuient
  à la même seconde, il peut (rarement) y avoir un conflit. L'app
  revérifie l'état juste avant de publier pour limiter le risque, mais
  reste un outil de confiance entre proches, pas un vrai système de
  réservation.
- **Quota gratuit de ntfy.sh** : 250 messages par jour et par adresse IP,
  largement suffisant pour cet usage (quelques messages par utilisation).
- **Régénérer le canal** (dans Réglages) coupe les notifications et le
  suivi des anciens liens, mais ne retire pas le QR déjà reçu par
  quelqu'un : pour ça, utilise « Bannir ». À faire uniquement si besoin.
- **Bannir est une protection douce** : sans serveur, le QR voyage dans le
  lien. Un ami normal est bloqué, mais quelqu'un qui a copié l'image du QR
  avant d'être banni la garde.

## Fichiers du projet

- `index.html`, `style.css`, `app.js` — l'application.
- `ntfy.js` — la petite couche d'appel à l'API ntfy.sh (publication,
  programmation différée, annulation, lecture d'état).
- `manifest.webmanifest`, `sw.js`, `icons/` — rendent l'app installable
  (PWA).

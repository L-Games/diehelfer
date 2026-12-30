# Klötzchenland online stellen

Du brauchst nur GitHub und Render, beides kostenlos. Einmal einrichten dauert etwa 10 Minuten.

## 1. Dateien zu GitHub

1. Auf github.com ein neues Repository anlegen, zum Beispiel `kloetzchenland`, und auf **Public** stellen.
2. **Add file**, dann **Upload files**: alle Dateien und den Ordner `server` aus diesem Paket hineinziehen und speichern.
3. **Settings**, dann **Pages**: bei „Branch“ `main` und `/ (root)` wählen und speichern.

Nach ein paar Minuten läuft das Spiel unter `https://DEINNAME.github.io/kloetzchenland/`.

## 2. Server bei Render

1. Auf render.com mit GitHub anmelden.
2. **New**, dann **Blueprint**: dein Repository auswählen und bestätigen. Render liest alles aus `render.yaml`. Der Tarif steht auf Free.
3. Warten, bis „Live“ erscheint. Oben steht dann die Adresse, zum Beispiel `https://kloetzchenland.onrender.com`.

## 3. Adresse vergleichen

Im Spiel ist `https://kloetzchenland.onrender.com` schon eingetragen. Zeigt Render genau diese Adresse, bist du fertig.

Steht dort eine andere, öffne `kloetzchenland.html` auf GitHub, such nach `KL_SERVER` und trag deine Adresse ein.

## 4. Zu zweit spielen

1. Einer tippt im Startbild auf **2 Spieler** und dann auf **Freund einladen**.
2. E-Mail-Adresse eingeben und **E-Mail öffnen** drücken, oder den Link teilen.
3. Der andere tippt auf den Link, gibt seinen Namen ein und drückt **Mitspielen**.

Der Code gilt 5 Minuten. War der Server im Schlaf, dauert der erste Schritt bis zu einer Minute.

## Kosten

- Render berechnet nichts, solange keine Zahlungsart hinterlegt ist. Sind die 5 GB im Monat verbraucht, pausiert der Server bis zum nächsten Monat.
- Der Server schaltet Video nach 500 MB je Treffen ab, Sprache und Video zusammen nach 3.500 MB. Die Zähler beginnen nach jedem Neustart des Servers von vorn. Den genauen Verbrauch zeigt Render unter „Billing“.

## Eigene Domain

`diehelfer.xyz` und alle `github.io`-Seiten sind freigeschaltet. Für eine weitere Adresse bei Render unter **Environment** die Variable `SEITEN` anlegen, zum Beispiel `meinespiele.de`.

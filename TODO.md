# TODO - innen folytatjuk (frissitve: 2026-12-08)

Avraham ekezet nelkul ir, ezert itt is. Ferfi megszolitas az app szovegeiben.
SZABALY MAGAMNAK: uj lista/otlet elott EL KELL OLVASNI a regi chatjeinket (conversation_search) es ezt a fajlt. Amit Avraham mar eldontott, azt nem hozom fel ujra.

## Eldontott (ne hozd fel ujra)
- Nincs onallo foglalas (a paciens nem foglal maga).
- Szamlazas/nyugta: parkolva, amig nincs kesz minden es nem jonnek paciensek. Osek patur. (Automatikus nyugta jo otlet, majd.)
- AppSheet fut parhuzamosan, amig Avraham nem mondja, hogy mehet. En nem nyulok hozza.
- Nincs PIN kod az appban.
- Nyomtatas/laminalas, hirdetes, honlap, WhatsApp uzleti fiok: nem ennek a projektnek a resze most (Avraham intezi).
- Gemini kulcs: Avraham szerint van rajta penz (fizetos szint) - nincs teendo.
- Anatomy Trains: Dror Zeira kurzus-PDF-je alapjan (9 vonal, heber nevekkel, tesztekkel), amit mar feldolgoztunk (poszter-PDF + tablet-oldal egy masik chatben, 2026-11-02). MEG NEM epitjuk az appba, Avraham nem tudja, kell-e.

## Kesz (2026-12-08)
- Kerdoiv valaszok megjelenitese a paciens adatlapjan ("Mutasd a valaszokat") - app 22. verzio, script 32. verzio.
- Arva eredmeny-sorok torolve (kezeles ee5acd29), ejszakai ellenorzes lefuttatva.

## Hatra van
1. Szovegek atnezese (kovetes uzenet, kerdoiv uzenet, emlekezteto, gombok) - mind ferfi nemben.
2. Jelszo-probalgatas elleni vedelem (hibas probalkozasok utan zarolas).
3. Beleegyezo nyilatkozat a kerdoivben megvan (fenykep, hangfelvetel, AI); kerdes: kell-e meg adatvedelmi szoveg / megorzesi szabaly (jogasz). Hangfelvetel: a resztvevo felvehet, de irasos beleegyezes mindig legyen.
4. Google hiba-ertesito email: a processRecordings/tick 8 percnel megakad idonkent (Google oldali; 7 nap alatt 33 futas ~14 000-bol). Javaslat: heti osszesitore allitani a Google ertesitest (a sajat watchdog ugyis jelez). Avraham valaszara var.
5. Valodi telefon teszt: mikrofon, kamera, Gemini ertelmezi-e az appbol jovo AAC felvetelt, az uj hangfajlnev a Drive-ban, szombati/unnepi emlekezteto es kovetes futas, emlekezteto email, WhatsApp/email valasztas.
6. AppSheet paritas: izom/ideg katalogus nezet (kereses) - ellenorizni, kell-e. Minden mas megvan (idopontok, javitasok, "meg nem vizsgalt" lista, felvetelek).
7. Szines parbeszed: Gemini-tol szo szerinti idezet kerese, hogy minden talalat szines legyen.
8. Eredmenyek kepernyo offline.
9. Automata ertesitesek: sikertelen feldolgozas riasztas, kerdoiv emlekezteto.
10. Idopont extrak: Google Naptar szinkron, athelyezes, "nem jelent meg", idopontbol kezeles inditasa, "mai nap" kepernyo.
11. Ketlepcsos belepes a Google fiokra (Avraham szerint megvan, ellenorizni).
12. Regi felvetelek atnevezese az uj nevformara (nem kotelezo).
13. Klinikai otletek (csak ha Avraham kerte): fejlodes grafikon, elozo kezeles gyors nezete, ujratesztelesi lista, paciens osszefoglalo/hazi feladat, fajdalom-skala.
14. Mentes visszaallitasi proba, adatexport/torles paciens kerelmere.

## Anatomy Trains (PDF alapjan) - csak ha Avraham dont
- A tartalom mar megvan (9 vonal: SFL, SBL, LL, DFL, SL + 4 kar-vonal; heber nevek, tesztek, indikator izmok, allomasok). Nem keszitunk uj, 12 vonalas valtozatot.
- Ha mehet: vonal-nezet az eredmenyek kepernyon (az izom-eredmenyek vonalankent szinezve), a kovetkezo tesztelendo allomas kiemelese. Heber vonal-nevek a PDF-bol.

## Forrasok (2026-12-07 kutatas)
- Gemini feltetelek: https://ai.google.dev/terms
- Izrael 13. modositas: https://www.gov.il/he/service/notice-obligation
- Megorzes: https://www.kolzchut.org.il/he/שמירת_הרשומה_הרפואית
- Hangfelvetel: https://www.kikar.co.il/israel-news/recording-conversations-guide

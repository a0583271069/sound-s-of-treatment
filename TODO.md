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
- Google hiba-ertesites: tick es processRecordings heti osszesitore allitva.
- Kerdoiv valaszok offline: a megnyitott valaszok maradnak a keszuleken (nk-health-v1), a kovetkezo 7 napban idopontos paciensek valaszait a szinkron elore letolti. App 23. verzio. (Valodi offline modban nem probaltam ki.)
- FORM.gs onFormSubmit: a fuggveny egy kommentsorba csusztatva elveszett, ezert az urlap-trigger 100%-ban hibazott (a paciens ettol meg letrejott a tick backfill reven). Javitva, elo urlap-kitoltessel meg nem tesztelve.
- Kerdoiv valaszok megjelenitese a paciens adatlapjan ("Mutasd a valaszokat") - app 22. verzio, script 32. verzio.
- Arva eredmeny-sorok torolve (kezeles ee5acd29), ejszakai ellenorzes lefuttatva.

## Hatra van
1. Szovegek atnezese (kovetes uzenet, kerdoiv uzenet, emlekezteto, gombok) - mind ferfi nemben.
2. Jelszo-probalgatas elleni vedelem (hibas probalkozasok utan zarolas).
3. Beleegyezo nyilatkozat a kerdoivben megvan (fenykep, hangfelvetel, AI); kerdes: kell-e meg adatvedelmi szoveg / megorzesi szabaly (jogasz). Hangfelvetel: a resztvevo felvehet, de irasos beleegyezes mindig legyen.
4. Triggerek: a duplikalt processRecordings (popovicsmate fiok) TOROLVE 2026-12-08, mar 9 trigger van, mind a0583271069 fioke. A tick percenkent fut (kb. 10 000 futas/het); ritkitani lehet, ha nem kell percen belul alkalmazni a diktalast (nem surgos).
5. Valodi teszt (mikrofon, kamera, Gemini az AAC felvetellel, uj hangfajlnev, urlap-trigger) az ELSO IGAZI KEZELESNEL lesz - Avraham donotte (2026-12-08), kulon teszt nincs. Szombati/unnepi futas es emlekezteto email kesobb.
6. AppSheet paritas: izom/ideg katalogus nezet (kereses) - ellenorizni, kell-e. Minden mas megvan (idopontok, javitasok, "meg nem vizsgalt" lista, felvetelek).
7. Szines parbeszed: Gemini-tol szo szerinti idezet kerese, hogy minden talalat szines legyen.
8. Eredmenyek kepernyo offline.
9. Automata ertesitesek: sikertelen feldolgozas riasztas, kerdoiv emlekezteto.
10. Idopont extrak: Google Naptar szinkron, athelyezes, "nem jelent meg", idopontbol kezeles inditasa, "mai nap" kepernyo.
11. Ketlepcsos belepes a Google fiokra (Avraham szerint megvan, ellenorizni).
12. Regi felvetelek atnevezese az uj nevformara (nem kotelezo).
13. Klinikai otletek (csak ha Avraham kerte): fejlodes grafikon, elozo kezeles gyors nezete, ujratesztelesi lista, paciens osszefoglalo/hazi feladat, fajdalom-skala.
14. Mentes visszaallitasi proba, adatexport/torles paciens kerelmere.

## Gemini-chat atnezve (2026-12-22, "Tervezes - rehab app", 2026-10-14, 144 fordulo)
Az eredeti 10 pontbol az appban MEGVAN: uj/meglevo paciens, paciens mappa a Drive-on, egeszsegugyi kerdoiv gating, 4 irany foto (F/B/R/L), kotelezo az 1. es minden 5. kezelesnel, szinek (zold/piros/lila), "tokan / nem tokan", kezeles lezaras (szoros sor), WhatsApp/mail kerdoiv kuldes, kerdoiv hozzaadas-nelkuli szemelyes link.
HIANYZIK / ellenorizni:
1. Uj kezelesnel a paciens FO PROBLEMAI (10. pont): a script 'prev' akcioja megvan (az elozo kezeles piros, nem javitott elemei), de a PWA nem hivja; csak a "szoruos sor" latszik. A paciens oldalon sincs osszefoglalo, csak szam + datum.
2. Izom/ideg adatlap felugro (7. pont): kep, beidegzes, eredes-tapadas, amikor valami piros. Az adat nincs ellenorizve (Excel), a Schooler kepekhez engedely kell.
3. Teszt-kepek a neuro vizsgalatnal (6. pont): ugyanaz a kerdes (kep-forras).
4. Kezeles-soronkenti osszefoglalo a paciens oldalon (9. pont: mi nem mukodott / tokan / feloldva).
5. Kerdoiv masolat emailben a paciensnek ("Send respondents a copy") es "valasz szerkesztese" - a Form beallitasaiban kell ellenorizni.
Nem kell: lepesrol-lepesre felugro varazslo (helyette diktalas).

## Anatomy Trains (PDF alapjan) - csak ha Avraham dont
- A tartalom mar megvan (9 vonal: SFL, SBL, LL, DFL, SL + 4 kar-vonal; heber nevek, tesztek, indikator izmok, allomasok). Nem keszitunk uj, 12 vonalas valtozatot.
- Ha mehet: vonal-nezet az eredmenyek kepernyon (az izom-eredmenyek vonalankent szinezve), a kovetkezo tesztelendo allomas kiemelese. Heber vonal-nevek a PDF-bol.

## Forrasok (2026-12-07 kutatas)
- Gemini feltetelek: https://ai.google.dev/terms
- Izrael 13. modositas: https://www.gov.il/he/service/notice-obligation
- Megorzes: https://www.kolzchut.org.il/he/שמירת_הרשומה_הרפואית
- Hangfelvetel: https://www.kikar.co.il/israel-news/recording-conversations-guide


## 2026-12-23: app v24
- Uj kezeles kepernyon megjelenik az elozo kezeles fo problemai (piros = nem tokan, lila = tokan).
- Betegoldalon minden kezeles alatt osszefoglalo sor (nyitott / tokan).
- Script nem valtozott (a meglevo 'results' akciot hasznalja), cache: nk-app-v11.

## Kivetitos elkepzeles (Avraham, 2026-12-23) - MEG NEM DONTOTT
- Tablet/laptop kivetitore, az app kezeles alatt folyamatosan latszik. Ha mondja, mi nem jo: azonnal felugro ablak kep + izom eredes/tapadas + beidegzes + neurovaszkularis es neurolimfas pontok (+ szerv), kesobb anatomiai vonatok.
- Cel: ne kelljen "pillanat, megnezem". Hatrany: kezeles alatt online kell (Petah Tikva otthon nincs net).
- Elofeltetel: ellenorzott izom-adatok (eredes, tapadas, beidegzes, NV/NL pontok) + kepek engedellyel. Gemini-tablak nincsenek klinikailag ellenorizve.
- Javasolt lepcsok: 1) MUSCLE_INFO tabla + kartya az appban (offline cache), 2) nagy kijelzo mod, 3) hang/valos ideju (csak ha kell).

## Kivetitos elkepzeles - kutatas eredmenye (2026-12-23)
- Hang: Chrome beepitett felismero Androidon folyamatos modban nem megbizhato, es nem kaphat kozos hangfolyamot (felvetel + felismeres egyszerre gond). Gemini streaming (gemini-3.5-transcribe-live, AI Studio dokumentacio): elo, heber, sajat szolista (max 1000, jo ~100), 10 perces munkamenet, elo modban nincs beszelo-szetvalasztas, ar nem hivatalos forras szerint ~0.009 USD/perc. Mostani elemzo: gemini-4-carbon (AI Studio kulcs), egesz felvetel utan.
- Dontes tesztel: ugyanazt a mintafelvetelt a mostani modellel rovid darabokban ES a streaminggel lefuttatni, osszevetni. Nem elore dontunk.
- Kulcs nem kerulhet az oldalba: rovid eletu token kell (ellenorizni).
- Kijelzo: P30T-nek nincs ismert video-kimenete -> laptop+HDMI vagy vezetek nelkuli kivetites. Tablet kepernyoido (30 perc) < kezeles.
- Adat: elso feltoltes a MTRSM_muscles_52_merged.xlsx (eredes, tapadas, beidegzes, NV/NL, szerv) - ellenorizetlen. Kepek: Z-Anatomy (CC BY-SA) / BodyParts3D (CC BY 4.0), vagy sajat. A M.T.R.S.M. PDF tanari anyag, csak szemelyes hasznalatra (Avraham jegyzete).
- Tervezesi elv: az adatstruktura legyen modszersemleges (lepes / elem / kartya tablak), hogy kesobb mas modszerre (pl. oszteopatia) is raepitheto legyen. Kereskedelmi valtozat: nem a kozeljovoben.
- Sorrend: 1) kivetitett kezelesi lap kezi bevitellel, 2) hang ra.

## Piackutatas: van-e hasonlo (2026-12-23, ~25 kereses)
- Legkozelebbi TARTALOMBAN: Touch For Health - Animated (iPad, 30 USD): 42 teszt 3D-ben, izomkep + eredes/tapadas, korrekciok megjelenitese; bevitel urlap/koppintas, NINCS hang, NINCS paciens-nyilvantartas, nincs kulso kijelzo emlitve. PKP "Kinesiology" app: NL/NV pont-tablak belso vasarlassal (referencia).
- Legkozelebbi MUKODESBEN: fogaszati voice perio charting (Dentrix Ascend, Planet DDS, CareStack, Overjet, DentScribe, PerioVoice Pro): hang -> kitoltott vizsgalati lap kezek nelkul, elo uzemben, hangos javitassal. Nincs kartya/protokoll-vezetes.
- Kiropraktikus/oszteopata/fizio/masszazs AI scribe-ok (ChiroTouch Rheo, ChiroUp, Pabau, Heidi, PatientNotes...): jegyzetet irnak, nem vezetik elo a vizsgalatot; Mayo: nem ertik a szobeli parancsot.
- Nem talaltam olyat, ami hang + lepesvezetes + azonnali kartya + nagy kijelzo egyutt. Vak foltok: szabadalom, Google Play, nemet/magyar piac, zart (kurzus-) szoftverek.
- Labpedal tartalek: bluetooth page-turner pedal (pl. PageFlip Firefly ~100 USD), billentyut kuld; hazi ESP32 valtozat ~6 USD. Csak ha a hang kihagy.
